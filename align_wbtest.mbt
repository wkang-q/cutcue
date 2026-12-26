///|
test "reordered audio, an unknown insert and replay" {
  let x = noise(64000, 15)
  let y = FixedArray::makei(27200, i => {
    if i < 8000 {
      x[38000 + i]
    } else if i < 11200 {
      0
    } else if i < 19200 {
      x[i - 11200]
    } else {
      x[38000 + i - 19200]
    }
  })
  let original = Audio::{ pcm: pack(x), }
  let cut = Audio::{ pcm: pack(y), }
  let a = original.index().align(cut)
  assert_eq(a.source_ms, 16000)
  assert_eq(a.output_ms, 6800)
  assert_eq(a.matched_ms, 6000)
  assert_eq(a.spans.length(), 3)
  assert_eq(a.spans[0].source_ms, 9500)
  assert_eq(a.spans[1].source_ms, 0)
  assert_eq(a.spans[2].source_ms, 9500)
  assert_eq(a.gaps.length(), 1)
  assert_eq(a.gaps[0].start_ms, 2000)
  assert_eq(a.gaps[0].end_ms, 2800)
  assert_eq(a.bridged_ms, 0)
}

///|
test "bridge is optional and never fills replaced dialogue" {
  let x = noise(30000, 17)
  x.fill(0, start=4000, end=4800)
  let y = x.copy()
  y.fill(12000, start=17000, end=17800)
  let original = Audio::{ pcm: pack(x), }
  let cut = Audio::{ pcm: pack(y), }
  let index = original.index()
  let loose = index.align(cut)
  let strict = index.align(cut, bridge_pauses=false)
  assert_eq(loose.bridged_ms, 200)
  assert_eq(strict.bridged_ms, 0)
  assert_eq(loose.matched_ms, 7300)
  assert_eq(strict.matched_ms, 7100)
  assert_eq(loose.gaps.length(), 1)
  assert_eq(loose.gaps[0].start_ms, 4250)
}

///|
test "ambiguous material has no automatic placements" {
  let x = noise(8000, 8)
  let original = Audio::{ pcm: pack(x + x), }
  let edited = Audio::{ pcm: pack(x), }
  let r = original.index().align(edited)
  assert_eq(r.gaps.length(), 1)
  assert_eq(r.gaps[0].end_ms, 2000)
  assert_eq(r.matched_ms, 0)
  assert_eq(r.spans.length(), 0)
}

///|
test "non-grid offset and last incomplete block stay within both tracks" {
  let x = noise(20003, 103)
  let y = FixedArray::makei(20003 - 4131, i => x[4131 + i])
  let original = Audio::{ pcm: pack(x), }
  let edited = Audio::{ pcm: pack(y), }
  let r = original.index().align(edited)
  assert_eq(r.spans.length(), 1)
  assert_eq(r.spans[0].source_ms, 1033)
  assert_true(r.matched_ms >= r.output_ms - 10)
  assert_true(r.matched_ms + r.spans[0].source_ms <= r.source_ms)
}

///|
test "speech-sized pauses are traceable, long silences are withheld" {
  let x = noise(36000, 55)
  x.fill(0, start=4000, end=7200)
  x.fill(0, start=16000, end=22000)
  let a = Audio::{ pcm: pack(x), }
  let r = a.index().align(a)
  assert_eq(r.bridged_ms, 800)
  assert_eq(r.pauses.length(), 1)
  assert_eq(r.pauses[0].start_ms, 1000)
  assert_eq(r.pauses[0].end_ms, 1800)
  assert_eq(r.gaps.length(), 1)
  assert_eq(r.gaps[0].start_ms, 4000)
  assert_eq(r.gaps[0].end_ms, 5500)
  assert_eq(r.matched_ms, 7500)
}

///|
test "infer one weak correlated block, withhold an uncorrelated or loud one" {
  // Orthogonal sign patterns yield 0.707 correlation after mixing.
  let x = FixedArray::makei(20000, i => if i % 2 == 0 { 64 } else { -64 })
  let z = FixedArray::makei(20000, i => if i % 4 < 2 { 64 } else { -64 })
  let source = Audio::{ pcm: pack(x), }
  for factor in [0, 1, 2] {
    let y = FixedArray::makei(20000, i => x[i] * factor + z[i])
    let edited = Audio::{ pcm: pack(y), }
    let offsets = FixedArray::make(500, 0)
    offsets[201] = UNSEEN
    let filled = bridge(source, edited, offsets)
    if factor == 1 {
      assert_eq(filled.length(), 1)
      assert_eq(filled[0].start_ms, 2010)
      assert_eq(filled[0].end_ms, 2020)
    } else {
      assert_eq(filled.length(), 0)
    }
  }
}

///|
test "do not average a brief sound away inside a long pause" {
  let x = FixedArray::make(20000, 0)
  let source = Audio::{ pcm: pack(x), }
  x.fill(250, start=8500, end=8540)
  let edited = Audio::{ pcm: pack(x), }
  let offsets = FixedArray::make(500, 0)
  offsets.fill(UNSEEN, start=200, end=300)
  assert_eq(bridge(source, edited, offsets).length(), 0)
}
