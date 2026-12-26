// Keep human edits separate from the reproducible, unmodified match report.
export const clockTime = ms => {
  const nn = n => String(n).padStart(2,'0');
  return nn(Math.floor(ms/3600000))+':'+nn(Math.floor(ms/60000)%60)+':'+
    nn(Math.floor(ms/1000)%60)+','+String(ms%1000).padStart(3,'0');
};

export function reviewText(rows, decisions) {
  let index = 0, lines = [];
  rows.forEach(({cue,trimmed}, i) => {
    const decision = decisions.get(i);
    if (!(decision?.include ?? !trimmed)) return;
    const text = (decision?.text ?? cue.text).replace(/\r\n?/g,'\n');
    if (text.split('\n').some(line => !line.trim() ||
      /^\s*\d\d:\d\d:\d\d[,.]\d\d\d\s*-->\s*\d\d:\d\d:\d\d[,.]\d\d\d\s*$/.test(line))) {
      throw new RangeError(String(i+1));
    }
    lines.push(String(++index),clockTime(cue.start_ms)+' --> '+clockTime(cue.end_ms),text,'');
  });
  return lines.length ? lines.join('\n')+'\n' : '';
}

export function shownRows(report, filter, text) {
  const needle = text.trim().toLowerCase();
  const isMissing = filter === 'missing';
  const positions = [];
  const list = isMissing ? report.unplaced : report.rows;
  list.forEach((entry,index) => {
    if (filter==='partial' && !entry.trimmed) return;
    if (filter==='whole' && entry.trimmed) return;
    const cue = isMissing ? report.source[entry] : entry.cue;
    if (needle && !cue.text.toLowerCase().includes(needle)) return;
    positions.push(index);
  });
  return positions;
}
