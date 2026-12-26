///|
test "drop frame at one, ten and sixty minutes" {
  let r = cut_rate("29.97").unwrap()
  assert_eq(r.frame("00:00:59;29", true), Some(1799))
  assert_eq(r.frame("00:01:00;00", true), None)
  assert_eq(r.frame("00:01:00;01", true), None)
  assert_eq(r.frame("00:01:00;02", true), Some(1800))
  assert_eq(r.frame("00:01:00:02", true), Some(1800))
  assert_eq(r.frame("00:01:00;02", false), None)
  assert_eq(r.frame("00:10:00;00", true), Some(17982))
  assert_eq(r.frame("01:00:00;00", true), Some(107892))
  assert_eq(r.frame("01:00:00:00", false), Some(108000))
  assert_eq(r.ms(107892), 3599996)
  assert_eq(r.ms(108000), 3603600)
}

///|
test "60 nominal DF skips four labels, not four frames" {
  let r = cut_rate("60000/1001").unwrap()
  assert_eq(r.frame("00:00:59;59", true), Some(3599))
  assert_eq(r.frame("00:01:00;03", true), None)
  assert_eq(r.frame("00:01:00;04", true), Some(3600))
  assert_eq(r.frame("00:10:00;00", true), Some(35964))
  assert_eq(r.ms(35964), 599999)
  assert_eq(r.ms(5183999), 86486383)
}

///|
test "exact rational rates and damaged timecodes" {
  let r = cut_rate("24000/1001").unwrap()
  assert_eq(r.ms(24), 1001)
  assert_eq(r.ms(12), 501)
  assert_eq(r.frame("00:00:00:00", true), None)
  for
    bad in [
      "01:00:00:24", "00:60:00:00", "00:00:60:00", "24:00:00:00", "xx:00:00:01",
      "00:00:09.01", "00:00:0:05", "00:00:10:03a",
    ] {
    assert_eq(r.frame(bad[:], false), None)
  }
  assert_true(cut_rate("23.98") is None)
}
