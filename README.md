# CutCue

[中文说明](https://github.com/wkang-q/cutcue/blob/main/README.zh-CN.md) · [Download the offline editor](https://github.com/wkang-q/cutcue/releases/latest/download/CutCue.html) · [CI](https://github.com/wkang-q/cutcue/actions)

A video editor sends a shorter cut of an interview. The final answer has moved to the opening and the same sentence comes back at the end. Which captions still fit?

CutCue looks for matching audio in the original and the edit, then projects existing SubRip captions onto the recovered timeline. A repeated passage can produce two placements. A line cut in half keeps its wording and goes to review. If you have a cut list, you can skip the audio step.

### Try the editor

1. Save **CutCue.html** from [Releases](https://github.com/wkang-q/cutcue/releases) and open it in a recent desktop browser. Choose **English** in the header.
2. Run the built-in example. It matches deterministic wind-like noise, with captions used as interval labels. The results should show three whole placements, one partial placement and one unplaced source line.
3. Choose a source recording, an edited recording and the source UTF-8 SRT. Use the same audio mix where possible. WAV is a good fallback when the browser cannot decode a video.
4. Listen at a placement, correct the words and check the rows you want to export. A partial line starts unchecked. Save the reviewed SRT before clearing or closing the page. The draft and JSON report always reflect the original calculation.

The single file includes the MoonBit JavaScript build and a local worker. Media stays in this tab. No server, account or speech service is involved. The JSON report includes the original captions, so treat the report as private too. Browser limits are 15 minutes and 120 MiB per recording, with 8 MiB per text file.

### An example you can check by hand

The [source](https://github.com/wkang-q/cutcue/blob/main/examples/source.srt) and [timeline](https://github.com/wkang-q/cutcue/blob/main/examples/spans.json) reproduce the demo without any media.

| Source interval | Placement in the edit | Result |
| --- | --- | --- |
| 0.100–1.600 s | 3.100–4.600 s | Complete |
| 2.700–4.600 s | 5.700–6.500 s | Review the surviving words |
| 5.100–6.200 s | — | Unplaced |
| 8.100–9.400 s | 0.100–1.400 s and 6.600–7.900 s | Repeated |

Each span is a same-speed interval in integer milliseconds. Intervals use the convention `[start, end)`. Put spans in output order without overlaps. Source order can change freely. A hole in the output is allowed.

```json
[
  { "source_ms": 8000, "output_ms": 0, "length_ms": 2000 },
  { "source_ms": 0, "output_ms": 3000, "length_ms": 3500 },
  { "source_ms": 8000, "output_ms": 6500, "length_ms": 2000 }
]
```

### Import an edit decision list

Choose **Import EDL** and **Try an EDL** to run the [24 fps harbor example](https://github.com/wkang-q/cutcue/blob/main/examples/harbor.edl). Its first video event starts at 01:00:00:00. The one-second black interval stays empty, and the same final shot plays twice. Both subtitle files match the hand-made map above.

To use a real cut, export a single video track as UTF-8 CMX 3600 with clip names. Choose the EDL and original SRT. Select the **timeline frame rate** explicitly, including the fractional part. No audio files are needed.

- Use one frame rate throughout. Supported rates are 23.976, 24, 25, 29.97, 30, 50, 59.94 and 60. The fractional options use 24000/1001, 30000/1001 and 60000/1001. The CLI and library also accept those fractions as strings.
- Each SRT belongs to one source. In a multi-source edit use `--reel BOAT` or `--clip "Ferry.mov"`, or both. These are exact matches. Clip names come from `* FROM CLIP NAME:`, falling back to `* SOURCE FILE:`. If several unnamed files share the same reel, split the list first. CutCue cannot distinguish them.
- Set `--source-start 10:00:00:00` if that is the source timecode at SRT zero. The default is midnight. The first video event, including black or another reel, starts the output clock. Set `--record-start 01:00:00:00` to keep an earlier sequence start.
- The FCM header controls drop-frame numbering at 29.97 and 59.94. Without a header, use a consistent separator in every video timecode, e.g. `00:01:00;02` for 29.97 DF. Out points are exclusive. Rounding record boundaries relative to a single origin avoids cumulative drift. At fractional-millisecond cuts, source and record rounding can differ by 1 ms.
- Only normal-speed video cuts on V, A/V or AA/V are mapped. BL and BLACK reserve gaps. Separate A, AA, A1 and A2 cut rows are counted but ignored. Adjacent pieces of the same uninterrupted take are rejoined automatically. Check the audio separately for split edits. Flatten overlays, speed effects and transitions before export. Resolve midnight rollovers and mixed rates first.

The library call `@cc.parse_edl(edl, fps="24", reel="BOAT")` returns `Ok(list)` or a descriptive error. Pass `list.spans` to `@cc.project`. Optional arguments are `reel`, `clip`, `source_start` and `record_start`. The `edl` section in the report contains time origins, rate, total output duration and event counts. File names and reel labels are excluded. Limits are 50,000 events, 500,000 lines and 32,768 UTF-16 units per line.

### MoonBit library

Add the module with `moon add wkang-q/cutcue` in your project. In your package's `moon.pkg`, include the import below.

```moonbit
import {
  "wkang-q/cutcue" @cc,
}
```

The following is also a runnable [example](https://github.com/wkang-q/cutcue/tree/main/examples/retime). From a checkout run `moon run examples/retime`.

```moonbit
fn main {
  let captions = "1\n00:00:08,100 --> 00:00:09,400\n你听，船来了。\n"
  guard @cc.parse_srt(captions) is Ok(lines) else { abort("bad source") }
  let cuts : Array[@cc.Span] = [
    { source_ms: 8000, output_ms: 0, length_ms: 2000, },
    { source_ms: 8000, output_ms: 6500, length_ms: 2000, },
  ]
  guard @cc.project(lines, cuts) is Ok(report) else { abort("bad cuts") }
  println(report.srt())
}
```

For audio alignment pass **raw mono 4,000 Hz signed 16-bit little-endian PCM** to `@cc.audio` for each recording. Decode container formats first. On success, call `source.index()` once and reuse `index.align(edit)` for each new cut. Feed `alignment.spans` into `@cc.project`. `report.srt()` skips trimmed placements. `report.srt(include_trimmed=true)` includes every placement. The [public API](https://github.com/wkang-q/cutcue/blob/main/pkg.generated.mbti) lists the result fields.

### Command line and tests

Install [MoonBit](https://www.moonbitlang.com/download/) and Node.js 22 or newer. The local tools have no npm dependencies. Audio mode also requires FFmpeg on PATH. Choose new output directories each time.

```sh
git clone https://github.com/wkang-q/cutcue.git
cd cutcue
npm test
node tools/cutcue.mjs --map examples/spans.json examples/source.srt --out example-result
node tools/cutcue.mjs --edl examples/harbor.edl --fps 24 examples/source.srt --out edl-result
node tools/cutcue.mjs original.wav edit.m4a original.srt --out audio-result
```

- `full-lines.srt` contains complete intervals only. `review-draft.srt` adds clipped lines with their original text.
- `spans.json` is editable. Load it again with `--map`. `report.json` contains zero-based indices into the source captions and spans, unplaced rows and, in audio mode, matching evidence.
- An empty result still writes the report and exits with status 2. Invalid input or a processing error exits with status 1.
- `npm run site` rebuilds `dist/CutCue.html`. `npm test` checks the library, builds the page and tests its worker, review logic, CLI and alignment. The seeded tests compare 300 timelines with a separate millisecond-by-millisecond implementation and try 24 noisy edits with known cuts. A separate timecode counter walks 12,500 generated edits across hour boundaries under ten rate and numbering combinations.

### What the evidence means

The matcher indexes changes in energy and first differences. Every 120 ms it probes a 480 ms window, checks candidate lags against the waveform and rejects competing matches. Anchor scores express correlation in thousandths. They are **not confidence percentages**. The matcher checks audio in 10 ms blocks and keeps continuous runs of at least 160 ms.

By default a quiet interval of up to one second may be inferred when measured offsets agree on both sides. A single low-level 10 ms block can also qualify with supporting waveform correlation. The report lists these intervals under `pauses`. The duration `matched_ms` includes `bridged_ms`. For measured blocks only, use `--strict`, uncheck the pause option or call `index.align(edit, bridge_pauses=false)`.

Check the first and last word at every cut. Repeated material **in the source**, very short clips, a different soundtrack, speed changes, crossfades and long silences can give missing or incorrect matches. The matcher cannot identify surviving words, create a transcript or translate. Library and CLI audio inputs are limited to one hour each. Split unusually complex timelines at cut boundaries.

### Development and license

[MIT](https://github.com/wkang-q/cutcue/blob/main/LICENSE). OpenAI Codex provided substantial AI assistance in the design, implementation, tests and documentation. The fixtures in the repository are synthetic. No user recordings or service credentials are needed to run the checks.
