///|
/// Reusable index for one recording and any number of derivative edits.
struct SourceIndex {
  source : Audio
  signal : Features
  lists : Map[Int32, Array[Int32]]
}

///|
/// A unique matched 480 ms window, expressed at sample precision (4 kHz).
/// Score is Pearson correlation in thousandths, not a probability.
#derive(Eq, ToJson)
pub struct Anchor {
  source_sample : Int32
  output_sample : Int32
  score : Int32
}

///|
/// Only unique waveform matches are returned as anchors. Counts refer to
/// probe windows, which overlap each other.
#derive(Eq, ToJson)
pub struct Evidence {
  anchors : Array[Anchor]
  ambiguous : Int32
  probes : Int32
}

///|
const STEP : Int32 = 480

///|
const BUCKET_LIMIT : Int32 = 48

///|
/// Compare pairs of 20 ms windows in four interleaved patterns. Encode
/// relative levels so a constant change of volume preserves the keys.
fn signature(f : Features, i : Int32, table : Int32) -> Int32 {
  let mut bits = table
  for k in 0..<16 {
    let p = (k * 29 + 13 * table) % 93
    let q = (p + 9 + (k * 17 + 23 * table) % 73) % 93
    let data = if (k + table) % 3 == 0 { f.edge } else { f.energy }
    bits = bits * 2 + (data[i + p] > data[i + q]).to_int()
  }
  bits
}

///|
/// Suppress saturated keys in their entirety. Truncating to the first
/// few source times would bias matches toward the opening of the file.
pub fn Audio::index(self : Audio) -> SourceIndex {
  let f = features(self)
  let lists : Map[Int32, Array[Int32]] = Map([])
  let last = (self.samples() - WINDOW) / HOP
  if self.samples() >= WINDOW {
    for i in 0..<=last {
      if f.energy[i] + f.energy[i + 46] + f.energy[i + 92] < 180.0 {
        continue
      }
      for table in 0..<4 {
        let key = signature(f, i, table)
        let list = lists.get_or_init(key, () => [])
        if list.length() <= BUCKET_LIMIT {
          list.push(i)
        }
      }
    }
  }
  { source: self, signal: f, lists, }
}

///|
/// Unit-vector comparison of the two local activity profiles.
fn similarity(a : Features, i : Int32, b : Features, j : Int32) -> Double {
  let mut xx = 0.0
  let mut yy = 0.0
  let mut xy = 0.0
  for k = 0; k <= 92; k = k + 4 {
    let u = a.energy[i + k]
    let v = b.energy[j + k]
    let du = a.edge[i + k]
    let dv = b.edge[j + k]
    xx += u * u + du * du
    yy += v * v + dv * dv
    xy += u * v + du * dv
  }
  if xx <= 0.0 || yy <= 0.0 {
    return 0.0
  }
  xy / (xx * yy).sqrt()
}

///|
fn candidates(index : SourceIndex, f : Features, j : Int32) -> Array[Int32] {
  let hits : Map[Int32, Double] = Map([])
  for t in 0..<4 {
    let code = signature(f, j, t)
    guard index.lists.get(code) is Some(list) else { continue }
    if list.length() > BUCKET_LIMIT {
      continue
    }
    for i in list {
      if hits.contains(i) {
        continue
      }
      let fit = similarity(index.signal, i, f, j)
      if fit >= 0.945 {
        hits[i] = fit
      }
    }
  }
  let sorted = hits.to_array()
  sorted.sort_by((a, b) => {
    let c = b.1.compare(a.1)
    if c == 0 {
      a.0 - b.0
    } else {
      c
    }
  })
  let shortlist : Array[Int32] = []
  for pair in sorted {
    if shortlist.length() >= 9 {
      break
    }
    if !shortlist.any(i => (i - pair.0).abs() <= 1) {
      shortlist.push(pair.0)
    }
  }
  shortlist
}

///|
priv enum Probe {
  Unique(Anchor)
  Ambiguous
  Missing
}

///|
/// Re-evaluate shortlisted offsets using the actual samples. Search both
/// sides of the 5 ms grid, then verify the winning lag at full resolution.
fn probe(index : SourceIndex, out : Audio, f : Features, j : Int32) -> Probe {
  let start = j * HOP
  let source = index.source
  let mut best = 0.0
  let mut runner = 0.0
  let mut position = -1
  for i in candidates(index, f, j) {
    let center = i * HOP
    let mut score = 0.0
    let mut location = center
    let lo = (center - 16).max(0)
    let hi = (center + 16).min(source.samples() - WINDOW)
    for s in lo..<=hi {
      let quick = correlate(source, s, out, start, WINDOW, 11)
      if quick > score {
        score = quick
        location = s
      }
    }
    if score < 0.68 {
      continue
    }
    let exact = correlate(source, location, out, start, WINDOW, 1)
    if exact > best {
      if (location - position).abs() >= 80 {
        runner = best
      }
      best = exact
      position = location
    } else if (location - position).abs() >= 80 {
      runner = runner.max(exact)
    }
  }
  if best < 0.8 {
    return Missing
  }
  if best - runner < 0.06 {
    return Ambiguous
  }
  Unique({
    source_sample: position,
    output_sample: start,
    score: (best * 1000.0 + 0.5).to_int().min(1000),
  })
}

///|
/// Probe every 120 ms and include the trailing complete window.
pub fn SourceIndex::evidence(self : SourceIndex, output : Audio) -> Evidence {
  let f = features(output)
  let anchors = []
  let mut ambiguous = 0
  let mut probes = 0
  if output.samples() >= WINDOW {
    let last = (output.samples() - WINDOW) / HOP
    let mut j = 0
    while true {
      probes += 1
      match probe(self, output, f, j) {
        Unique(a) => anchors.push(a)
        Ambiguous => ambiguous += 1
        Missing => ()
      }
      if j == last {
        break
      }
      j = (j + STEP / HOP).min(last)
    }
  }
  { anchors, ambiguous, probes, }
}
