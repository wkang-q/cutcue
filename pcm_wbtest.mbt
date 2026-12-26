///|
fn pack(values : FixedArray[Int32]) -> Bytes {
  Bytes::makei(values.length() * 2, i => {
    let x = values[i / 2]
    if i % 2 == 0 {
      x.to_byte()
    } else {
      (x >> 8).to_byte()
    }
  })
}

///|
test "signed boundaries and incomplete samples" {
  let values : FixedArray[Int32] = [-32768, -32767, -1, 0, 1, 250, 32767, 129]
  guard audio(pack(values)) is Ok(a) else { fail("valid PCM") }
  for i, v in values {
    assert_eq(a.value(i), v)
  }
  assert_eq(a.duration_ms(), 2)
  assert_true(audio(b"\x00") is Err(_))
  assert_true(audio(b"") is Err(_))
}

///|
test "gain and DC offset leave waveform evidence unchanged" {
  let x = FixedArray::makei(2000, i => i * i % 107 * 40 - 2000)
  let a = Audio::{ pcm: pack(x), }
  let b = Audio::{ pcm: pack(FixedArray::makei(2000, i => 2 * x[i] + 170)), }
  let silence = Audio::{ pcm: Bytes::make(4000, 0), }
  assert_true(correlate(a, 0, b, 0, WINDOW, 1) > 0.99999)
  assert_eq(correlate(silence, 0, silence, 0, WINDOW, 1), 0.0)
  assert_true(correlate(a, 0, a, 31, WINDOW, 5) < 0.8)
  let f = features(a)
  let g = features(b)
  assert_eq(f.energy.length(), 100)
  for i in 0..<97 {
    assert_true((g.energy[i] - f.energy[i] * 2.0).abs() < 0.0001)
    assert_true((g.edge[i] - f.edge[i] * 2.0).abs() < 0.0001)
  }
}
