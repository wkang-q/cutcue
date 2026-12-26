///|
fn digits(s : StringView) -> Int32? {
  if s.is_empty() || s.length() > 9 {
    return None
  }
  let mut n = 0
  for i in 0..<s.length() {
    let d = s[i].to_int() - 48
    if d < 0 || d > 9 {
      return None
    }
    n = n * 10 + d
  }
  Some(n)
}

///|
fn read_stamp(t : StringView) -> Int32? {
  if t.length() != 12 || t[2] != 58 || t[5] != 58 || (t[8] != 44 && t[8] != 46) {
    return None
  }
  guard digits(t[0:2]) is Some(h) else { return None }
  guard digits(t[3:5]) is Some(m) else { return None }
  guard digits(t[6:8]) is Some(s) else { return None }
  guard digits(t[9:12]) is Some(f) else { return None }
  if m >= 60 || s >= 60 {
    return None
  }
  Some(((h * 60 + m) * 60 + s) * 1000 + f)
}

///|
fn timing(line : StringView) -> (Int32, Int32)? {
  guard line.split_once("-->") is Some((left, right)) else { return None }
  guard read_stamp(left.trim()) is Some(start) else { return None }
  guard read_stamp(right.trim()) is Some(end) else { return None }
  Some((start, end))
}

///|
/// Read plain UTF-8 SubRip text with numeric or omitted cue identifiers.
/// Reject damaged blocks as a unit rather than silently losing a line.
pub fn parse_srt(text : String) -> Result[Array[Cue], String] {
  if text.length() > 8388608 {
    return Err("SRT exceeds 8 Mi UTF-16 code units")
  }
  let doc = text
    .replace_all(old="\r\n", new="\n")
    .replace_all(old="\r", new="\n")
  let lines : Array[StringView] = []
  for line in doc.trim_start(chars="\uFEFF").split("\n") {
    if lines.length() >= 500000 {
      return Err("SRT exceeds 500000 lines")
    }
    lines.push(line)
  }
  let cues : Array[Cue] = []
  let mut at = 0
  while at < lines.length() {
    if lines[at].trim().is_empty() {
      at += 1
      continue
    }
    if digits(lines[at].trim()) is Some(_) {
      at += 1
    }
    if at >= lines.length() {
      return Err("missing timing after line \{at}")
    }
    guard timing(lines[at]) is Some((start, end)) else {
      return Err("invalid SRT timing on line \{at + 1}")
    }
    if start >= end {
      return Err("non-positive duration on line \{at + 1}")
    }
    at += 1
    let body = []
    while at < lines.length() && !lines[at].trim().is_empty() {
      if timing(lines[at]) is Some(_) {
        return Err("missing blank line before timestamp on line \{at + 1}")
      }
      body.push(lines[at])
      at += 1
    }
    if body.is_empty() {
      return Err("missing caption after line \{at}")
    }
    cues.push({ start_ms: start, end_ms: end, text: body.join("\n"), })
  }
  if cues.is_empty() {
    return Err("no subtitles found")
  }
  Ok(cues)
}

///|
fn two(n : Int32) -> String {
  if n < 10 {
    "0\{n}"
  } else {
    n.to_string()
  }
}

///|
fn stamp(ms : Int32) -> String {
  let h = two(ms / 3600000)
  let m = two(ms / 60000 % 60)
  let s = two(ms / 1000 % 60)
  let f = ms / 100 % 10
  let tail = two(ms % 100)
  "\{h}:\{m}:\{s},\{f}\{tail}"
}

///|
/// Render a projection in playback order, leaving partial sentences out
/// unless the caller explicitly requests a review draft.
pub fn Report::srt(self : Report, include_trimmed~ : Bool = false) -> String {
  let buf = StringBuilder()
  let mut index = 0
  for r in self.rows {
    if r.trimmed && !include_trimmed {
      continue
    }
    let c = r.cue
    index += 1
    buf.write_string("\{index}\n\{stamp(c.start_ms)} --> \{stamp(c.end_ms)}\n")
    buf.write_string(c.text)
    buf.write_string("\n\n")
  }
  buf.to_string()
}
