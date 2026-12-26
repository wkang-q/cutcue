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
