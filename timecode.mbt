///|
/// Timecode labels count at a nominal rate. For a fractional frame rate
/// one frame is 1001 / nominal milliseconds, not 1000 / a rounded decimal.
priv struct CutRate {
  nominal : Int32
  fractional : Bool
}

///|
fn cut_rate(fps : String) -> CutRate? {
  match fps {
    "23.976" | "24000/1001" => Some({ nominal: 24, fractional: true, })
    "24" => Some({ nominal: 24, fractional: false, })
    "25" => Some({ nominal: 25, fractional: false, })
    "29.97" | "30000/1001" => Some({ nominal: 30, fractional: true, })
    "30" => Some({ nominal: 30, fractional: false, })
    "50" => Some({ nominal: 50, fractional: false, })
    "59.94" | "60000/1001" => Some({ nominal: 60, fractional: true, })
    "60" => Some({ nominal: 60, fractional: false, })
    _ => None
  }
}

///|
fn CutRate::allows_drop(self : CutRate) -> Bool {
  self.fractional && (self.nominal == 30 || self.nominal == 60)
}

///|
/// Convert a label to a zero-based frame index. A DROP FRAME header can
/// use colon-separated event fields. A semicolon must never mean NDF.
fn CutRate::frame(self : CutRate, tc : StringView, drop : Bool) -> Int32? {
  if tc.length() != 11 ||
    tc[2] != 58 ||
    tc[5] != 58 ||
    (tc[8] != 58 && !(drop && tc[8] == 59)) {
    return None
  }
  guard digits(tc[0:2]) is Some(h) else { return None }
  guard digits(tc[3:5]) is Some(m) else { return None }
  guard digits(tc[6:8]) is Some(s) else { return None }
  guard digits(tc[9:11]) is Some(f) else { return None }
  if h >= 24 || m >= 60 || s >= 60 || f >= self.nominal {
    return None
  }
  let minute = h * 60 + m
  let raw = (minute * 60 + s) * self.nominal + f
  if !drop {
    return Some(raw)
  }
  if !self.allows_drop() {
    return None
  }
  let skip = if self.nominal == 60 { 4 } else { 2 }
  // The first two (four at 59.94) labels do not exist at the start of
  // most minutes. Every tenth minute is numbered without skipping.
  if m % 10 != 0 && s == 0 && f < skip {
    return None
  }
  Some(raw - (minute - minute / 10) * skip)
}

///|
/// Round a nonnegative relative frame index to the nearest millisecond.
/// Convert boundaries once. Adding rounded per-shot durations drifts.
fn CutRate::ms(self : CutRate, frames : Int32) -> Int32 {
  let scale : Int64 = if self.fractional { 1001 } else { 1000 }
  let denominator = self.nominal.to_int64()
  ((frames.to_int64() * scale + denominator / 2) / denominator).to_int()
}
