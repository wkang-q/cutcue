///|
test "a named reel can be replayed around black, tab, CRLF and a separate audio edit" {
  let doc = "\uFEFFTITLE: Test\r\nFCM:   NON-DROP   FRAME\r\n" +
    "001\tR01\tV\tC\t00:00:04:00 00:00:05:00 01:00:00:00 01:00:01:00\r\n" +
    "* FROM CLIP NAME: 码头 1.mov\r\n" +
    "001 R01 AA C 00:00:04:00 00:00:05:00 01:00:00:00 01:00:01:00\r\n" +
    "* FROM CLIP NAME: Alternate.wav\r\n" +
    "002  BL   V  C  00:00:00:00 00:00:00:12 01:00:01:00 01:00:01:12\r\n" +
    "003 R01 AA/V C 00:00:04:00 00:00:05:00 01:00:01:12 01:00:02:12\r\n" +
    "* FROM CLIP NAME: 码头 1.mov\r\n"
  guard @cutcue.parse_edl(doc, fps="24") is Ok(x) else { fail("valid EDL") }
  assert_eq(x.info.video_events, 3)
  assert_eq(x.info.audio_events, 1)
  assert_eq(x.info.black_events, 1)
  assert_eq(x.info.selected_events, 2)
  assert_eq(x.info.record_start, "01:00:00:00")
  assert_eq(x.spans.length(), 2)
  assert_eq(x.spans[0].source_ms, 4000)
  assert_eq(x.spans[0].output_ms, 0)
  assert_eq(x.spans[1].output_ms, 1500)
  assert_eq(x.spans[1].length_ms, 1000)
  assert_true(@cutcue.parse_edl(doc, fps="24", clip="Alternate.wav") is Err(_))
}

///|
test "preserve leading holes, underlying media timecode and omitted reels" {
  let doc =
    #|001 BL V C 00:00:00:00 00:00:01:00 01:00:01:00 01:00:02:00
    #|002 B V C 00:00:00:00 00:00:02:00 01:00:02:00 01:00:04:00
    #|003 A V C 09:12:45:24 09:12:46:00 01:00:05:02 01:00:05:03
    #|* SOURCE FILE: tape.mov
  assert_true(@cutcue.parse_edl(doc, fps="25") is Err(_))
  let result = @cutcue.parse_edl(
    doc,
    fps="25",
    reel="A",
    source_start="09:12:45:00",
    record_start="01:00:00:00",
    clip="tape.mov",
  )
  guard result is Ok(x) else { fail("valid filter") }
  assert_eq(x.spans.length(), 1)
  assert_eq(x.spans[0].source_ms, 960)
  assert_eq(x.spans[0].output_ms, 5080)
  assert_eq(x.spans[0].length_ms, 40)
  assert_true(
    @cutcue.parse_edl(doc, fps="25", reel="A", source_start="09:12:46:00")
    is Err(_),
  )
  assert_true(
    @cutcue.parse_edl(doc, fps="25", reel="B", record_start="01:00:02:00")
    is Err(_),
  )
  assert_true(@cutcue.parse_edl(doc, fps="25", reel="unknown") is Err(_))
}

///|
test "clip tags distinguish two files even when an exporter calls both AX" {
  let doc =
    #|001 AX V C 00:00:00:00 00:00:01:00 01:00:00:00 01:00:01:00
    #|* FROM CLIP NAME: river: one
    #|* SOURCE FILE: media/one.mov
    #|002 AX V C 00:00:00:00 00:00:01:00 01:00:01:00 01:00:02:00
    #|* FROM CLIP NAME: river: two
    #|* SOURCE FILE: media/two.mov
  assert_true(@cutcue.parse_edl(doc, fps="30", reel="AX") is Err(_))
  guard @cutcue.parse_edl(doc, fps="30", clip="river: two") is Ok(x) else {
    fail("named source could not be selected")
  }
  assert_eq(x.spans.length(), 1)
  assert_eq(x.spans[0].output_ms, 1000)
  let dup = doc.replace_all(old="river: two", new="river: one")
  assert_true(@cutcue.parse_edl(dup, fps="30") is Err(_))
  let missing = doc.replace_all(old="* FROM CLIP NAME: river: two", new="")
  assert_true(@cutcue.parse_edl(missing, fps="30") is Err(_))
}

///|
test "razor cuts do not split a subtitle or accumulate fractional rounding errors" {
  let doc =
    #|001 A V C 00:00:00:00 00:00:00:01 00:00:00:00 00:00:00:01
    #|002 A V C 00:00:00:01 00:00:00:02 00:00:00:01 00:00:00:02
    #|003 A V C 00:00:00:02 00:00:01:00 00:00:00:02 00:00:01:00
    #|004 A V C 00:01:00:00 00:01:00:01 00:00:01:00 00:00:01:01
  guard @cutcue.parse_edl(doc, fps="23.976") is Ok(x) else { fail("rate") }
  assert_eq(x.spans.length(), 2)
  assert_eq(x.spans[0].length_ms, 1001)
  assert_eq(x.spans[1].source_ms, 60060)
  assert_eq(x.spans[1].output_ms, 1001)
  guard @cutcue.project(
      [{ start_ms: 20, end_ms: 1001, text: "across the cut", }],
      x.spans,
    )
    is Ok(y) else {
    fail("project")
  }
  assert_eq(y.rows.length(), 1)
  assert_false(y.rows[0].trimmed)
}

///|
test "drop-frame minute boundary and source offset are applied before rounding" {
  let doc =
    #|FCM: DROP FRAME
    #|001 A V C 10:00:59:29 10:01:00:03 01:00:00:00 01:00:00:02
  guard @cutcue.parse_edl(doc, fps="30000/1001", source_start="10:00:59;28")
    is Ok(x) else {
    fail("drop-frame edit")
  }
  assert_true(x.info.drop_frame)
  assert_eq(x.spans[0].source_ms, 33)
  assert_eq(x.spans[0].length_ms, 67)
  let no_fcm = "001 A V C 10:00:59;29 10:01:00;03 01:00:00;00 01:00:00;02"
  assert_true(@cutcue.parse_edl(no_fcm, fps="29.97") is Ok(_))
  assert_true(
    @cutcue.parse_edl("FCM: NON-DROP FRAME\n" + no_fcm, fps="29.97") is Err(_),
  )
  assert_true(@cutcue.parse_edl(no_fcm, fps="30") is Err(_))
  assert_true(@cutcue.parse_edl(doc, fps="24") is Err(_))
}

///|
test "no lossy import of effects or ambiguous timelines" {
  let good = "001 A V C 00:00:00:00 00:00:01:00 01:00:00:00 01:00:01:00"
  for
    bad in [
      "",
      "TITLE: empty",
      "not an edl",
      good + "\n" + good,
      "FCM: DROP FRAME\nFCM: NON-DROP FRAME\n" + good,
      good + "\nFCM: NON-DROP FRAME",
      good + " 00",
      good + "\nM2 A 048.0 00:00:00:00",
      good + "\n* MOTION EFFECT",
      good + "\n* FROM CLIP NAME: a\n* FROM CLIP NAME: b",
      good.replace_all(old="V C", new="V D 012"),
      good.replace_all(old="V C", new="V2 C"),
      good.replace_all(old="V C", new="AA C"),
      good.replace_all(old="00:00:01:00", new="00:00:02:00"),
      good.replace_all(old="00:00:01:00", new="00:00:00:30"),
      good.replace_all(old="00:00:00:00", new="00:00:00;00"),
      good.replace_all(old=" A ", new=" BL "),
      good + "\nUNKNOWN EXTENSION",
    ] {
    assert_true(@cutcue.parse_edl(bad, fps="29.97") is Err(_))
  }
  assert_true(@cutcue.parse_edl(good, fps="120") is Err(_))
  assert_true(@cutcue.parse_edl(good, fps="24", source_start="-1") is Err(_))
  assert_true(@cutcue.parse_edl(good, fps="24", record_start="1234") is Err(_))
}
