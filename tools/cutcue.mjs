#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { join, resolve } from 'node:path';
import { conform, remap, reconform } from '../_build/js/release/build/bridge/bridge.js';

const usage = `CutCue · retime UTF-8 SubRip captions after hard cuts
  node tools/cutcue.mjs SOURCE EDIT SOURCE.srt --out NEW_FOLDER [--strict]
  node tools/cutcue.mjs --map SPANS.json SOURCE.srt --out NEW_FOLDER
  node tools/cutcue.mjs --edl CUTS.edl --fps RATE SOURCE.srt --out NEW_FOLDER
    [--reel ID] [--clip NAME] [--source-start TIMECODE] [--record-start TIMECODE]

Use a single video track of same-speed cuts. Select one source for this SRT.
Frame rates: 23.976, 24, 25, 29.97, 30, 50, 59.94, 60. Set origins as HH:MM:SS:FF.

Audio mode reads the first audio stream with FFmpeg (on PATH).
--strict disables short quiet-gap interpolation. Supply local files.
The output folder must not exist. Review all edits before delivery.`;

function localFile(input) {
  const path = resolve(input);
  if (!statSync(path).isFile()) throw Error('Expected a regular file: ' + path);
  return path;
}

function utf8(input) {
  const path = localFile(input);
  if (statSync(path).size > 8 * 1024 * 1024) throw Error('Text file exceeds 8 MiB');
  return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
}

function pcm(input) {
  const limit = 3600 * 4000 * 2;
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin',
    '-protocol_whitelist', 'file,pipe', '-i', localFile(input), '-map', '0:a:0',
    '-vn', '-sn', '-dn', '-ac', '1', '-ar', '4000', '-t', '3601', '-f', 's16le', 'pipe:1'];
  const r = spawnSync('ffmpeg', args, { windowsHide: true, maxBuffer: limit + 1024 * 128, timeout: 180000 });
  if (r.error?.code === 'ENOENT') throw Error('FFmpeg was not found on PATH');
  if (r.error) throw r.error;
  if (r.status !== 0 || !r.stdout.length) throw Error('Audio decode failed: ' + r.stderr.toString().trim().slice(-500));
  if (r.stdout.length > limit) throw Error('Tracks are limited to one hour each');
  return r.stdout;
}

function main() {
  const { values, positionals: files } = parseArgs({
    options: {
      out: {type: 'string'}, map: {type: 'string'}, strict: {type: 'boolean'}, help: {type: 'boolean'},
      edl: {type: 'string'}, fps: {type: 'string'}, reel: {type: 'string'}, clip: {type: 'string'},
      'source-start': {type: 'string'}, 'record-start': {type: 'string'},
    },
    allowPositionals: true,
  });
  if (values.help) return console.log(usage);
  const {map, edl, fps, reel='', clip='', 'source-start':src='', 'record-start':rec=''} = values;
  const edlOnly = ['fps','reel','clip','source-start','record-start'];
  if (!values.out || Object.values(values).includes('') || (map && edl) ||
      files.length !== (map || edl ? 1 : 3) || ((map || edl) && values.strict) ||
      (edl ? !fps : edlOnly.some(k => Object.hasOwn(values,k)))) throw Error(usage);
  const source = utf8(files.at(-1));
  let raw;
  if (edl) raw = reconform(source,utf8(edl),fps,reel,clip,src,rec);
  else if (map) raw = remap(source,utf8(map));
  else raw = conform(pcm(files[0]), pcm(files[1]), source, !values.strict);
  const { srt, draft, ...report } = JSON.parse(raw);
  if (report.error) throw Error(report.error);
  const path = resolve(values.out);
  mkdirSync(path);
  const save = (name, data) => writeFileSync(join(path, name), data, { flag: 'wx' });
  save('full-lines.srt', srt);
  save('review-draft.srt', draft);
  save('spans.json', JSON.stringify(report.spans, null, 2) + '\n');
  save('report.json', JSON.stringify(report, null, 2) + '\n');
  const held = report.rows.filter(r => r.trimmed).length;
  console.log('Full lines: %d | Partial placements: %d | Unplaced input rows: %d',
    report.rows.length - held, held, report.unplaced.length);
  if (report.alignment) console.log('Mapped: %d of %d ms (including %d ms of inferred pauses)',
    report.alignment.matched_ms, report.alignment.output_ms, report.alignment.bridged_ms);
  if (report.edl) {
    const info = report.edl;
    console.log('EDL: %d/%d video events at %s fps %s | Source zero %s | Record zero %s',
      info.selected_events, info.video_events, info.fps, info.drop_frame ? 'DF' : 'NDF',
      info.source_start, info.record_start);
  }
  if (!report.rows.length) {
    console.warn('No captions could be placed. Check the source, cut positions and time origins.');
    process.exitCode = 2;
  }
}

try { main(); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
