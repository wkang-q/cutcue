///|
/// Run from the checkout with "moon run examples/retime".
fn main {
  let captions = "1\n00:00:08,100 --> 00:00:09,400\n你听，船来了。\n"
  guard @cc.parse_srt(captions) is Ok(lines) else { abort("bad source") }
  let cuts : Array[@cc.Span] = [
    { source_ms: 8000, output_ms: 0, length_ms: 2000, },
    { source_ms: 8000, output_ms: 6500, length_ms: 2000, },
  ]
  guard @cc.project(lines, cuts) is Ok(report) else { abort("bad cuts") }
  println(report.srt())
}
