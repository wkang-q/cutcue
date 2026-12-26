///|
/// An unverified range of the output. Indistinguishable repeats, inserts,
/// quiet audio, speed changes and unsupported edits can all create gaps.
#derive(Eq, ToJson)
pub struct Gap {
  start_ms : Int32
  end_ms : Int32
}

///|
/// Evidence and a non-overlapping, output-ordered timeline in milliseconds.
#derive(Eq, ToJson)
pub struct Alignment {
  source_ms : Int32
  output_ms : Int32
  evidence : Evidence
  spans : Array[Span]
  gaps : Array[Gap]
  matched_ms : Int32
  pauses : Array[Gap]
  bridged_ms : Int32
}

///|
const BLOCK : Int32 = 40

///|
const UNSEEN : Int32 = -100000000

///|
fn rounded_ms(samples : Int32) -> Int32 {
  if samples < 0 {
    -((-samples + 2) / SPM)
  } else {
    (samples + 2) / SPM
  }
}

///|
/// Score the actual output in 10 ms pieces around each verified anchor.
/// Multiple nearby probes usually nominate the same offset. Only score
/// it once per piece. Independent offset choices permit jumps both ways.
fn assign(
  source : Audio,
  output : Audio,
  hits : Array[Anchor],
) -> FixedArray[Int32] {
  let n = (output.duration_ms() + 9) / 10
  let offsets = FixedArray::make(n, UNSEEN)
  let strengths = FixedArray::make(n, 0.0)
  let runners = FixedArray::make(n, 0.0)
  let recent : Map[Int32, Int32] = Map([])
  for a in hits {
    let d = a.source_sample - a.output_sample
    let first = ((a.output_sample - 1120) / BLOCK).max(0)
    let last = ((a.output_sample + WINDOW + 1120) / BLOCK).min(n)
    let start = first.max(recent.get_or_default(d, 0))
    recent[d] = last
    for b in start..<last {
      let j = b * BLOCK
      let i = j + d
      let count = BLOCK.min(output.samples() - j)
      if i < 0 || i + count > source.samples() || count < 12 {
        continue
      }
      let score = correlate(source, i, output, j, count, 1)
      if score <= 0.65 {
        continue
      }
      if score > strengths[b] {
        if (offsets[b] - d).abs() >= 8 {
          runners[b] = strengths[b]
        }
        strengths[b] = score
        offsets[b] = d
      } else if (offsets[b] - d).abs() >= 8 {
        runners[b] = runners[b].max(score)
      }
    }
  }
  for b in 0..<n {
    if strengths[b] < 0.74 || strengths[b] - runners[b] < 0.06 {
      offsets[b] = UNSEEN
    }
  }
  offsets
}

///|
/// A short interior pause can be spanned only when both sides agree on
/// the same lag and both signals are quiet throughout. Never bridge an
/// unmatched active insert, even when it is shorter than the pause limit.
fn quiet(track : Audio, start : Int32, stop : Int32) -> Bool {
  if start < 0 || stop > track.samples() {
    return false
  }
  // Test each block. Averaging a whole second can hide a short insert.
  for pos = start; pos < stop; pos = pos + BLOCK {
    let end = (pos + BLOCK).min(stop)
    if rms_squared(track, pos, end) > 2304.0 {
      return false
    }
  }
  true
}

///|
fn rms_squared(track : Audio, start : Int32, stop : Int32) -> Double {
  let mut energy = 0.0
  for k in start..<stop {
    let x = track.value(k).to_double()
    energy += x * x
  }
  energy / (stop - start).to_double()
}

///|
/// A lossy codec can perturb a single low-level breath enough to split a
/// sentence. Require similar waveforms inside the missed block itself.
/// The caller also checks equal lags on either side and records inference.
fn weak_breath(
  source : Audio,
  output : Audio,
  l : Int32,
  r : Int32,
  d : Int32,
) -> Bool {
  r - l == BLOCK &&
  l + d >= 0 &&
  r + d <= source.samples() &&
  rms_squared(output, l, r) <= 9216.0 &&
  rms_squared(source, l + d, r + d) <= 9216.0 &&
  correlate(source, l + d, output, l, BLOCK, 1) >= 0.60
}

///|
fn bridge(
  source : Audio,
  output : Audio,
  offsets : FixedArray[Int32],
) -> Array[Gap] {
  let bridged = []
  let mut i = 0
  let n = offsets.length()
  while i < n {
    if offsets[i] != UNSEEN {
      i += 1
      continue
    }
    let first = i
    while i < n && offsets[i] == UNSEEN {
      i += 1
    }
    if first == 0 || i == n || i - first > 100 {
      continue
    }
    let d = offsets[i]
    if d != offsets[first - 1] {
      continue
    }
    let l = first * BLOCK
    let r = i * BLOCK
    if (quiet(output, l, r) && quiet(source, l + d, r + d)) ||
      weak_breath(source, output, l, r, d) {
      offsets.fill(d, start=first, end=i)
      bridged.push(Gap::{ start_ms: l / SPM, end_ms: r / SPM, })
    }
  }
  bridged
}

///|
/// Round sample offsets once. While crossing a splice, carve out blocks
/// with weak or competing evidence rather than extrapolating captions.
fn collect_spans(
  offsets : FixedArray[Int32],
  source_ms : Int32,
  output_ms : Int32,
) -> Array[Span] {
  let spans = []
  let mut i = 0
  while i < offsets.length() {
    let first = i
    let d = offsets[i]
    i += 1
    while i < offsets.length() &&
          offsets[i] != UNSEEN &&
          d != UNSEEN &&
          (offsets[i] - d).abs() <= 1 {
      i += 1
    }
    if d == UNSEEN || i - first < 16 {
      continue
    }
    let shift = rounded_ms(d)
    let start = (first * 10).max(-shift)
    let stop = (i * 10).min(output_ms).min(source_ms - shift)
    if stop - start >= 160 {
      spans.push(Span::{
        source_ms: start + shift,
        output_ms: start,
        length_ms: stop - start,
      })
    }
  }
  spans
}

///|
/// Match a new edit against the indexed source. The default permits brief
/// enclosed pauses. Set bridge_pauses=false for only measured blocks.
pub fn SourceIndex::align(
  self : SourceIndex,
  output : Audio,
  bridge_pauses~ : Bool = true,
) -> Alignment {
  let evidence = self.evidence(output)
  let source_ms = self.source.duration_ms()
  let output_ms = output.duration_ms()
  let offsets = assign(self.source, output, evidence.anchors)
  let filled = if bridge_pauses {
    bridge(self.source, output, offsets)
  } else {
    []
  }
  let spans = collect_spans(offsets, source_ms, output_ms)
  let mut cursor = 0
  let mut matched_ms = 0
  let gaps = []
  let mut bridged_ms = 0
  let mut next = 0
  let pauses = []
  for s in spans {
    if cursor < s.output_ms {
      gaps.push(Gap::{ start_ms: cursor, end_ms: s.output_ms, })
    }
    cursor = s.output_ms + s.length_ms
    matched_ms += s.length_ms
    while next < filled.length() && filled[next].end_ms <= cursor {
      let gap = filled[next]
      if gap.start_ms >= s.output_ms {
        pauses.push(gap)
        bridged_ms += gap.end_ms - gap.start_ms
      }
      next += 1
    }
  }
  if cursor < output_ms {
    gaps.push(Gap::{ start_ms: cursor, end_ms: output_ms, })
  }
  {
    source_ms,
    output_ms,
    evidence,
    spans,
    gaps,
    pauses,
    matched_ms,
    bridged_ms,
  }
}
