///|
/// Details that help an editor audit a conform. File names, reel names and
/// arbitrary comment text stay out of the exported report.
#derive(Eq, ToJson)
pub struct EdlInfo {
  fps : String
  drop_frame : Bool
  source_start : String
  record_start : String
  output_ms : Int32
  video_events : Int32
  selected_events : Int32
  black_events : Int32
  audio_events : Int32
}

///|
/// Same-speed video spans for one source, in record order.
#derive(Eq, ToJson)
pub struct EditList {
  spans : Array[Span]
  info : EdlInfo
}

///|
priv struct EdlEvent {
  line : Int32
  reel : String
  mut name : String
  mut file : String
  src_in : Int32
  src_out : Int32
  rec_in : Int32
  rec_out : Int32
}

///|
fn EdlEvent::is_black(self : EdlEvent) -> Bool {
  self.reel == "BL" || self.reel == "BLACK"
}

///|
fn EdlEvent::source_name(self : EdlEvent) -> String {
  if self.name.is_empty() {
    self.file
  } else {
    self.name
  }
}

///|
/// CMX event fields are separated by horizontal whitespace. Keep spaces in
/// the rest of a comment, especially multi-word and non-ASCII clip names.
fn edl_fields(line : StringView) -> Array[StringView] {
  let words = []
  for word in line.split(" ") {
    if !word.is_empty() {
      words.push(word)
      if words.length() > 8 {
        break
      }
    }
  }
  words
}

///|
fn edl_comment(event : EdlEvent, line : StringView, no : Int32) -> String? {
  guard line.split_once(":") is Some((tag, value)) else { return None }
  let key = tag.trim().to_upper()
  let text = value.trim().to_owned()
  if key == "FROM CLIP NAME" {
    if text.is_empty() || (!event.name.is_empty() && event.name != text) {
      return Some("missing or conflicting clip name on line \{no}")
    }
    event.name = text
  } else if key == "SOURCE FILE" {
    if text.is_empty() || (!event.file.is_empty() && event.file != text) {
      return Some("missing or conflicting source file on line \{no}")
    }
    event.file = text
  }
  None
}

///|
fn edl_select(
  events : Array[EdlEvent],
  reel : String,
  clip : String,
) -> Result[Array[EdlEvent], String] {
  let selected = []
  let mut seen_file = ""
  for e in events {
    if e.is_black() ||
      (!reel.is_empty() && e.reel != reel) ||
      (!clip.is_empty() && e.source_name() != clip) {
      continue
    }
    if selected.length() > 0 {
      let first : EdlEvent = selected[0]
      if first.reel != e.reel {
        return Err("multiple source reels, select one reel for this SRT")
      }
      if first.source_name() != e.source_name() {
        return Err(
          "different or missing clip names, select a clip for this SRT",
        )
      }
    }
    if !e.file.is_empty() {
      if !seen_file.is_empty() && seen_file != e.file {
        return Err(
          "different source files use the same selection, split the EDL",
        )
      }
      seen_file = e.file
    }
    selected.push(e)
  }
  if selected.is_empty() {
    Err("no matching video cuts, check the reel and clip name")
  } else {
    Ok(selected)
  }
}

///|
/// Join adjacent pieces of the same take in frame space. Such an edit
/// boundary must not split a sentence. Real cuts, gaps and replays remain.
fn edl_spans(
  rate : CutRate,
  selected : Array[EdlEvent],
  origin : Int32,
  start : Int32,
) -> Result[Array[Span], String] {
  let spans = []
  let mut i = 0
  while i < selected.length() {
    let head = selected[i]
    if head.src_in < origin {
      return Err("source precedes source start on line \{head.line}")
    }
    let mut tail = head
    i += 1
    while i < selected.length() &&
          tail.src_out == selected[i].src_in &&
          tail.rec_out == selected[i].rec_in {
      tail = selected[i]
      i += 1
    }
    let output_ms = rate.ms(head.rec_in - start)
    let source_ms = rate.ms(head.src_in - origin)
    let length_ms = rate.ms(tail.rec_out - start) - output_ms
    spans.push(Span::{ source_ms, output_ms, length_ms, })
  }
  if validate_spans(spans) is Some(e) {
    return Err(e)
  }
  Ok(spans)
}

///|
/// Import a one-video-track CMX 3600 hard-cut list. Supply the frame rate
/// explicitly, e.g. "25", "29.97" or "24000/1001". An FCM header selects
/// drop-frame numbering. Without it, ';' on the first video event selects
/// DF and all video event labels must then use the same separator.
///
/// The SRT starts at source_start (default zero). Output zero defaults
/// to the first video event, including black or an unselected source.
/// Select a single source with exact reel and/or clip names. The clip
/// selector uses FROM CLIP NAME, falling back to SOURCE FILE. A reel
/// without identifying comments must refer to just one source.
pub fn parse_edl(
  text : String,
  fps~ : String,
  reel~ : String = "",
  clip~ : String = "",
  source_start~ : String = "",
  record_start~ : String = "",
) -> Result[EditList, String] {
  guard cut_rate(fps) is Some(rate) else {
    return Err("unsupported EDL frame rate")
  }
  if text.length() > 8388608 {
    return Err("EDL exceeds 8 Mi UTF-16 code units")
  }
  let doc = text
    .replace_all(old="\r\n", new="\n")
    .replace_all(old="\r", new="\n")
    .replace_all(old="\t", new=" ")
  let mut no = 0
  let mut header = false
  let mut drop = false
  let mut first_stamp = ""
  let mut black = 0
  let mut audio_only = 0
  let mut previous_end = 0
  let mut read_note = false
  let events : Array[EdlEvent] = []
  for raw in doc.trim_start(chars="\uFEFF").split("\n") {
    no += 1
    if no > 500000 || raw.length() > 32768 {
      return Err("too many EDL lines or line too long at line \{no}")
    }
    let line = raw.trim()
    if line.is_empty() {
      continue
    }
    if line.has_prefix("*") {
      let note = line[1:].trim()
      let upper = note.to_upper()
      if upper.has_prefix("MOTION EFFECT") ||
        upper.has_prefix("TIMEWARP") ||
        upper.has_prefix("FREEZE FRAME") {
        return Err("speed effects are not supported on line \{no}")
      }
      if read_note &&
        edl_comment(events[events.length() - 1], note, no) is Some(err) {
        return Err(err)
      }
      continue
    }
    if line.has_prefix("TITLE:") && events.is_empty() && audio_only == 0 {
      continue
    }
    if line.has_prefix("FCM:") {
      if header || !events.is_empty() || audio_only > 0 {
        return Err("late or duplicate FCM on line \{no}")
      }
      header = true
      let field = edl_fields(line[4:].trim()).join(" ")
      if field == "DROP FRAME" {
        drop = true
      } else if field != "NON-DROP FRAME" {
        return Err("invalid FCM on line \{no}")
      }
      continue
    }
    if line.has_prefix("M2 ") {
      return Err("speed effects are not supported on line \{no}")
    }
    let parts = edl_fields(line)
    guard parts.length() >= 4 && digits(parts[0]) is Some(_) else {
      return Err("unsupported EDL directive on line \{no}")
    }
    if parts[3] != "C" {
      return Err("only hard cuts are supported on line \{no}")
    }
    if parts.length() != 8 {
      return Err("expected four timecodes on line \{no}")
    }
    if events.length() + audio_only >= 50000 {
      return Err("EDL exceeds 50000 events")
    }
    let track = parts[2]
    if track == "A" || track == "AA" || track == "A1" || track == "A2" {
      read_note = false
      audio_only += 1
      continue
    }
    if track != "V" && track != "A/V" && track != "AA/V" {
      return Err("unsupported track on line \{no}")
    }
    if events.is_empty() {
      first_stamp = parts[6].to_owned()
      if !header {
        drop = parts[4].contains(";")
      }
    }
    if drop && !rate.allows_drop() {
      return Err("drop-frame numbering requires 29.97 or 59.94 fps")
    }
    let stamps = []
    for j in 4..<8 {
      if !header && parts[j].contains(";") != drop {
        return Err("inconsistent timecode separators on line \{no}")
      }
      guard rate.frame(parts[j], drop) is Some(value) else {
        return Err("invalid timecode \{j - 3} on line \{no}")
      }
      stamps.push(value)
    }
    let e : EdlEvent = {
      line: no,
      reel: parts[1].to_owned(),
      name: "",
      file: "",
      src_in: stamps[0],
      src_out: stamps[1],
      rec_in: stamps[2],
      rec_out: stamps[3],
    }
    if e.rec_in < previous_end || e.rec_out <= e.rec_in {
      return Err("overlapping, reversed or empty record on line \{no}")
    }
    if e.is_black() {
      black += 1
    } else if e.src_out - e.src_in != e.rec_out - e.rec_in {
      return Err("source and record durations differ on line \{no}")
    }
    events.push(e)
    previous_end = e.rec_out
    read_note = true
  }
  if events.is_empty() {
    return Err("no video events in EDL")
  }
  let src = if source_start.is_empty() { "00:00:00:00" } else { source_start }
  let rec = if record_start.is_empty() { first_stamp } else { record_start }
  guard rate.frame(src[:], drop) is Some(origin) else {
    return Err("invalid source start timecode")
  }
  guard rate.frame(rec[:], drop) is Some(start) else {
    return Err("invalid record start timecode")
  }
  if start > events[0].rec_in {
    return Err("record start is after the first video event")
  }
  let selected = match edl_select(events, reel, clip) {
    Ok(rows) => rows
    Err(e) => return Err(e)
  }
  let spans = match edl_spans(rate, selected, origin, start) {
    Ok(rows) => rows
    Err(e) => return Err(e)
  }
  Ok({
    spans,
    info: {
      fps,
      drop_frame: drop,
      source_start: src,
      record_start: rec,
      output_ms: rate.ms(previous_end - start),
      video_events: events.length(),
      selected_events: selected.length(),
      black_events: black,
      audio_events: audio_only,
    },
  })
}
