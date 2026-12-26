///|
test "SubRip round trip keeps markup, punctuation, whitespace and Unicode" {
  let sample = "\uFEFF24\r\n00:00:00.013 --> 00:00:01,203\r\n <i>开始</i> \r\n🎬\r\n\r\n00:01:01,001 --> 99:59:59,999\n42"
  guard @cutcue.parse_srt(sample) is Ok(lines) else { fail("valid input") }
  assert_eq(lines.length(), 2)
  assert_eq(lines[0].text, " <i>开始</i> \n🎬")
  assert_eq(lines[1].start_ms, 61001)
  guard @cutcue.project(lines, [
      { source_ms: 0, output_ms: 0, length_ms: 359999999, },
    ])
    is Ok(report) else {
    fail("identity")
  }
  guard @cutcue.parse_srt(report.srt()) is Ok(back) else { fail("round trip") }
  assert_true(back == lines)
}

///|
test "export withholds cut sentences until draft is requested" {
  let block = "00:00:01,000 --> 00:00:02,000\nbridge"
  guard @cutcue.parse_srt(block) is Ok(cues) else { fail("parse") }
  guard @cutcue.project(cues, [
      { source_ms: 1200, output_ms: 50, length_ms: 2000, },
    ])
    is Ok(r) else {
    fail("span")
  }
  assert_eq(r.srt(), "")
  assert_eq(
    r.srt(include_trimmed=true),
    "1\n00:00:00,050 --> 00:00:00,850\nbridge\n\n",
  )
}

///|
test "malformed or merged blocks fail as a unit" {
  for
    bad in [
      "", "1", "WEBVTT", "00:00:00,999 --> 00:00:00,222\nbackwards", "00:60:01,000 --> 02:00:02,000\nminutes",
      "00:00:01,000 --> 00:00:02,000\n ", "00:00:0a,123 --> 00:00:55,000\nbad digit",
      "00:00:00,000 --> 00:00:02,000\none\n2\n00:00:03,000 --> 00:00:04,000\ntwo",
    ] {
    assert_true(@cutcue.parse_srt(bad) is Err(_))
  }
}
