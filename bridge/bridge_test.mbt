///|
test "reject invalid manual input before making an export" {
  for
    bad in [
      "{", "null", "[{}]", "[{\"length_ms\":3,\"output_ms\":0,\"source_ms\":-1}]",
      "[{\"n\":1,\"n\":2}]",
    ] {
    assert_true(
      @bridge.remap("00:00:00,000 --> 00:00:00,200\nA", bad).contains(
        "\"error\"",
      ),
    )
  }
}

///|
test "manual projection and malformed audio responses" {
  let text = "00:00:00,000 --> 00:00:00,200\n词"
  let timeline = "[{\"length_ms\":200,\"output_ms\":300,\"source_ms\":0}]"
  assert_true(
    @bridge.remap(text, timeline).contains("00:00:00,300 --> 00:00:00,500"),
  )
  assert_true(@bridge.conform(b"", b"", text, true).contains("source:"))
  assert_true(@bridge.conform(b"00", b"", text, true).contains("output:"))
}

///|
test "EDL metadata is numeric and time-based, without file or reel names" {
  let srt = "00:00:00,000 --> 00:00:00,200\n词"
  let edl =
    #|001 TAPE11 V C 00:00:00:00 00:00:01:00 01:00:04:00 01:00:05:00
    #|* FROM CLIP NAME: Private.mov
  let report = @bridge.reconform(
    srt, edl, "25", "TAPE11", "Private.mov", "", "01:00:00:00",
  )
  assert_true(report.contains("00:00:04,000 --> 00:00:04,200"))
  assert_true(report.contains("\"edl\""))
  assert_false(report.contains("TAPE11"))
  assert_false(report.contains("Private.mov"))
  assert_true(
    @bridge.reconform(srt, edl, "", "", "", "", "").contains("\"error\""),
  )
}
