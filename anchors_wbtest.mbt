///|
/// Non-musical deterministic noise with a changing envelope.
fn noise(n : Int32, seed : Int32) -> FixedArray[Int32] {
  let mut state = seed
  FixedArray::makei(n, i => {
    state = state * 1664525 + 1013904223
    let level = (i / 173 * 13 + i / 311 * 7) % 23 + 2
    (state >> 20) % 512 * level
  })
}

///|
test "recovers a non-grid displacement and gain from PCM" {
  let x = noise(40000, 91)
  let a = Audio::{ pcm: pack(x), }
  let b = Audio::{
    pcm: pack(FixedArray::makei(20000, i => x[7113 + i] / 2 + 51)),
  }
  let e = a.index().evidence(b)
  assert_true(e.anchors.length() >= e.probes * 3 / 4)
  for hit in e.anchors {
    assert_eq(hit.source_sample - hit.output_sample, 7113)
    assert_true(hit.score >= 998)
  }
}

///|
test "two identical source takes cannot be distinguished from audio alone" {
  let x = noise(16000, 72)
  let a = Audio::{ pcm: pack(x + x), }
  let b = Audio::{ pcm: pack(x), }
  let e = a.index().evidence(b)
  assert_eq(e.anchors.length(), 0)
  assert_true(e.ambiguous > 22)
}

///|
test "silence, unrelated signals, and undersized windows cannot vote" {
  let a = Audio::{ pcm: pack(noise(18000, 2)), }
  let b = Audio::{ pcm: pack(noise(27000, 3)), }
  let silent = Audio::{ pcm: Bytes::make(15000, 0), }
  let short = Audio::{ pcm: Bytes::make(3838, 0), }
  let index = a.index()
  assert_eq(index.evidence(short).probes, 0)
  assert_eq(short.index().evidence(a).anchors.length(), 0)
  assert_eq(index.evidence(b).anchors.length(), 0)
  assert_eq(silent.index().evidence(silent).anchors.length(), 0)
  assert_eq(index.evidence(silent).anchors.length(), 0)
}
