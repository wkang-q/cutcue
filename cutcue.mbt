///|
/// A source or output caption. Times in ms use [start_ms, end_ms).
#derive(Eq, ToJson)
pub(all) struct Cue {
  start_ms : Int32
  end_ms : Int32
  text : String
}

///|
/// A same-speed section of source audio on the new timeline.
#derive(Eq, ToJson)
pub(all) struct Span {
  source_ms : Int32
  output_ms : Int32
  length_ms : Int32
}

///|
/// Indices are zero-based. A trimmed line still carries the original text.
#derive(Eq, ToJson)
pub struct Placement {
  cue : Cue
  source_index : Int32
  span_index : Int32
  trimmed : Bool
}

///|
/// Unplaced cues did not intersect any supported span.
#derive(Eq, ToJson)
pub struct Report {
  rows : Array[Placement]
  unplaced : Array[Int32]
}

///|
const MAX_MS : Int32 = 359999999

///|
/// Validate the output order before doing any additions. The source may
/// appear twice or in reverse edit order, but output spans cannot overlap.
fn validate_spans(spans : Array[Span]) -> String? {
  let mut cursor = 0
  for i, s in spans {
    if s.length_ms <= 0 ||
      s.source_ms < 0 ||
      s.output_ms < cursor ||
      s.source_ms > MAX_MS - s.length_ms ||
      s.output_ms > MAX_MS - s.length_ms {
      return Some("invalid or overlapping span at index \{i}")
    }
    cursor = s.output_ms + s.length_ms
  }
  None
}

///|
/// Remap every intersection in playback order. Reuse the start-sorted cue
/// index across spans. Prefix maxima keep long, overlapping lines visible.
pub fn project(
  cues : Array[Cue],
  spans : Array[Span],
) -> Result[Report, String] {
  if validate_spans(spans) is Some(problem) {
    return Err(problem)
  }
  for i, c in cues {
    if c.start_ms < 0 ||
      c.end_ms > MAX_MS ||
      c.start_ms >= c.end_ms ||
      c.text.trim().is_empty() {
      return Err("invalid source cue at index \{i}")
    }
  }
  let order = Array::makei(cues.length(), i => i)
  order.sort_by((a, b) => {
    let diff = cues[a].start_ms - cues[b].start_ms
    if diff == 0 {
      a - b
    } else {
      diff
    }
  })
  let prefix : Array[Int32] = []
  let mut last_end = 0
  for i in order {
    last_end = last_end.max(cues[i].end_ms)
    prefix.push(last_end)
  }
  let used = FixedArray::make(cues.length(), false)
  let rows : Array[Placement] = []
  let mut scans = 0
  // A single long cue may be replayed thousands of times. Bound the text
  // in the expanded report as well as the number of placements.
  let mut remaining = 8388608
  for k, s in spans {
    let mut lo = 0
    let mut hi = order.length()
    while lo < hi {
      let middle = lo + (hi - lo) / 2
      if prefix[middle] <= s.source_ms {
        lo = middle + 1
      } else {
        hi = middle
      }
    }
    let end = s.source_ms + s.length_ms
    let shift = s.output_ms - s.source_ms
    for j = lo; j < order.length(); j = j + 1 {
      let i = order[j]
      let c = cues[i]
      if c.start_ms >= end {
        break
      }
      scans += 1
      if scans > 10000000 {
        return Err("timeline is too complex; split at an edit boundary")
      }
      let a = c.start_ms.max(s.source_ms)
      let b = c.end_ms.min(end)
      if a >= b {
        continue
      }
      if rows.length() >= 200000 || c.text.length() > remaining {
        return Err("caption output is too large; split at an edit boundary")
      }
      remaining -= c.text.length()
      used[i] = true
      rows.push({
        cue: { start_ms: a + shift, end_ms: b + shift, text: c.text, },
        source_index: i,
        span_index: k,
        trimmed: a != c.start_ms || b != c.end_ms,
      })
    }
  }
  let unplaced = []
  for i, seen in used {
    if !seen {
      unplaced.push(i)
    }
  }
  Ok({ rows, unplaced, })
}
