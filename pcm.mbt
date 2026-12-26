///|
/// Four samples per millisecond. Raw little-endian PCM keeps the wire
/// format identical on JS, Wasm and native targets.
const SPM : Int32 = 4

///|
const HOP : Int32 = 20

///|
const WINDOW : Int32 = 1920

///|
const MAX_BYTES : Int32 = 28800000

///|
/// Zero-copy view over mono signed 16-bit PCM. The caller supplies 4 kHz
/// data (for instance FFmpeg -ac 1 -ar 4000 -f s16le).
struct Audio {
  pcm : Bytes
}

///|
/// Accept at most one hour per track. Truncated 16-bit samples are errors.
pub fn audio(pcm : Bytes) -> Result[Audio, String] {
  if pcm.length() == 0 || pcm.length() % 2 != 0 {
    return Err("expected nonempty signed 16-bit little-endian PCM")
  }
  if pcm.length() > MAX_BYTES {
    return Err("audio exceeds one hour at 4 kHz")
  }
  Ok({ pcm, })
}

///|
/// Whole milliseconds representable in a SubRip cue.
pub fn Audio::duration_ms(self : Audio) -> Int32 {
  self.pcm.length() / (SPM * 2)
}

///|
fn Audio::samples(self : Audio) -> Int32 {
  self.pcm.length() / 2
}

///|
fn Audio::value(self : Audio, i : Int32) -> Int32 {
  let j = i * 2
  let lo = self.pcm[j].to_int()
  let hi = self.pcm[j + 1].to_int()
  (hi - (if hi >= 128 { 256 } else { 0 })) * 256 + lo
}

///|
/// Centered, normalized waveform correlation. Removing each mean handles
/// DC offsets. Low-information windows cannot vote for a match.
fn correlate(
  a : Audio,
  i : Int32,
  b : Audio,
  j : Int32,
  count : Int32,
  stride : Int32,
) -> Double {
  let mut sx = 0.0
  let mut sy = 0.0
  let mut xx = 0.0
  let mut yy = 0.0
  let mut xy = 0.0
  for k = 0; k < count; k = k + stride {
    let x = a.value(i + k).to_double()
    let y = b.value(j + k).to_double()
    sx += x
    sy += y
    xx += x * x
    yy += y * y
    xy += x * y
  }
  let n = ((count + stride - 1) / stride).to_double()
  let vx = xx - sx * sx / n
  let vy = yy - sy * sy / n
  if vx <= 64.0 * n || vy <= 64.0 * n {
    return 0.0
  }
  (xy - sx * sy / n) / (vx * vy).sqrt()
}

///|
/// Build two gain-independent comparison channels. The first measures
/// local variation, the second measures first differences. Both use a
/// 20 ms rolling window, sampled every 5 ms.
priv struct Features {
  energy : FixedArray[Double]
  edge : FixedArray[Double]
}

///|
fn features(track : Audio) -> Features {
  let count = track.samples() / HOP
  let energy = FixedArray::make(count, 0.0)
  let edge = FixedArray::make(count, 0.0)
  let sums = FixedArray::make(4, 0.0)
  let squares = FixedArray::make(4, 0.0)
  let slopes = FixedArray::make(4, 0.0)
  let mut sum = 0.0
  let mut sq = 0.0
  let mut diff = 0.0
  for i in 0..<count {
    let slot = i % 4
    let start = i * HOP
    let mut x = 0.0
    let mut xx = 0.0
    let mut dx = 0.0
    let mut last = track.value(start).to_double()
    for j in start..<(start + HOP) {
      let sample = track.value(j).to_double()
      x += sample
      xx += sample * sample
      dx += (sample - last) * (sample - last)
      last = sample
    }
    sum += x - sums[slot]
    sq += xx - squares[slot]
    diff += dx - slopes[slot]
    sums[slot] = x
    squares[slot] = xx
    slopes[slot] = dx
    if i >= 3 {
      energy[i - 3] = (sq - sum * sum / 80.0).max(0.0).sqrt()
      edge[i - 3] = diff.sqrt()
    }
  }
  { energy, edge, }
}
