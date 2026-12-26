///|
fn problem(message : String) -> String {
  let error : Json = { "error": message }
  error.stringify()
}

///|
fn render(
  text : String,
  spans : Array[@cc.Span],
  match_info : Json,
  edl~ : @cc.EdlInfo? = None,
) -> String {
  let cues = match @cc.parse_srt(text) {
    Err(e) => return problem(e)
    Ok(c) => c
  }
  let report = match @cc.project(cues, spans) {
    Err(e) => return problem(e)
    Ok(r) => r
  }
  let result : Json = {
    "version": 1,
    "alignment": match_info,
    "source": @json.to_json(cues),
    "spans": @json.to_json(spans),
    "rows": @json.to_json(report.rows),
    "unplaced": @json.to_json(report.unplaced),
    "srt": report.srt(),
    "draft": report.srt(include_trimmed=true),
  }
  if edl is Some(info) && result is Object(fields) {
    fields["edl"] = @json.to_json(info)
  }
  result.stringify()
}

///|
/// Minimal JSON boundary for browsers and Node. Both inputs must be
/// little-endian signed 16-bit mono PCM at exactly 4 kHz.
#export_name("conform")
pub fn conform(
  source : Bytes,
  output : Bytes,
  text : String,
  bridge_pauses : Bool,
) -> String {
  let a = match @cc.audio(source) {
    Err(e) => return problem("source: \{e}")
    Ok(track) => track
  }
  let b = match @cc.audio(output) {
    Err(e) => return problem("output: \{e}")
    Ok(track) => track
  }
  let alignment = a.index().align(b, bridge_pauses~)
  render(text, alignment.spans, @json.to_json(alignment))
}

///|
/// Reapply an edited timeline without decoding or re-matching audio.
#export_name("remap")
pub fn remap(text : String, timeline : String) -> String {
  if timeline.length() > 8388608 {
    return problem("timeline exceeds 8 Mi UTF-16 code units")
  }
  let data = @json.parse(timeline, reject_duplicate_keys=true) catch {
    _ => return problem("expected a JSON array of spans")
  }
  let entries : Array[Map[String, Int32]] = @json.from_json(data) catch {
    _ => return problem("expected integer millisecond coordinates")
  }
  let spans : Array[@cc.Span] = []
  for i, row in entries {
    guard row.length() == 3 &&
      row.get("source_ms") is Some(source_ms) &&
      row.get("output_ms") is Some(output_ms) &&
      row.get("length_ms") is Some(length_ms) else {
      return problem("invalid fields in span \{i}")
    }
    spans.push({ source_ms, output_ms, length_ms, })
  }
  render(text, spans, Json::null())
}

///|
/// Retime one source directly from a CMX cut list without decoding audio.
/// Empty selectors and origins use the library defaults.
#export_name("reconform")
pub fn reconform(
  text : String,
  edl : String,
  fps : String,
  reel : String,
  clip : String,
  source_start : String,
  record_start : String,
) -> String {
  match @cc.parse_edl(edl, fps~, reel~, clip~, source_start~, record_start~) {
    Err(message) => problem(message)
    Ok(cuts) => render(text, cuts.spans, Json::null(), edl=Some(cuts.info))
  }
}
