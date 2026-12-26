///|
test "cut, insert, rearrange and replay preserve row provenance" {
  let cues : Array[@cutcue.Cue] = [
    { start_ms: 2400, end_ms: 3100, text: "下一站", },
    { start_ms: 1000, end_ms: 1600, text: "cut", },
    { start_ms: 100, end_ms: 1000, text: "open", },
    { start_ms: 120, end_ms: 5000, text: "overlap", },
  ]
  let spans : Array[@cutcue.Span] = [
    { source_ms: 2600, output_ms: 0, length_ms: 1200, },
    { source_ms: 0, output_ms: 2000, length_ms: 1000, },
    { source_ms: 2600, output_ms: 3000, length_ms: 1200, },
  ]
  guard @cutcue.project(cues, spans) is Ok(r) else { fail("rejected timeline") }
  assert_eq(r.rows.length(), 6)
  assert_eq(r.unplaced, [1])
  assert_eq(r.rows[0].source_index, 3)
  assert_eq(r.rows[1].cue.start_ms, 0)
  assert_eq(r.rows[1].cue.end_ms, 500)
  assert_true(r.rows[1].trimmed)
  assert_false(r.rows[2].trimmed)
  assert_eq(r.rows[2].cue.start_ms, 2100)
  assert_eq(r.rows[5].cue.start_ms, 3000)
  assert_eq(r.rows[5].span_index, 2)
  assert_eq(cues[0].start_ms, 2400)
}

///|
test "bad coordinates cannot wrap or move backwards" {
  let s : @cutcue.Span = { source_ms: 0, output_ms: 0, length_ms: 8, }
  assert_true(@cutcue.project([], [s, s]) is Err(_))
  assert_true(@cutcue.project([], [{ ..s, length_ms: 2147483647, }]) is Err(_))
  assert_true(@cutcue.project([], [{ ..s, source_ms: -1, }]) is Err(_))
  assert_true(
    @cutcue.project([{ start_ms: 1, end_ms: 1, text: "x", }], []) is Err(_),
  )
}

///|
test "no supporting audio leaves every source row available for review" {
  guard @cutcue.project([{ start_ms: 5, end_ms: 40, text: "x", }], []) is Ok(r) else {
    fail("empty timeline is valid")
  }
  assert_eq(r.rows.length(), 0)
  assert_eq(r.unplaced, [0])
}
