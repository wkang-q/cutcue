# CutCue

Carry subtitles from a source recording to a new edit. The mapping is made of
equal-duration spans. They can move, repeat or leave gaps. Each output cue
points back to its source row, including when only part of a line survives.

The first milestone implements the timeline transform. Next comes recovering
the spans from audio so an editor without the original project can use it.

Run `moon test` in this folder with the [MoonBit toolchain](https://www.moonbitlang.com/download/).
All times are integers in milliseconds. Endpoints use half-open intervals.
A trimmed sentence needs a human check because time alone cannot identify
the words that survived.

MIT · Developed with substantial AI assistance (OpenAI Codex). Tests use
original, generated fixtures. No private media is needed.
