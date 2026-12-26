// Decode at 16 kHz in Web Audio, downmix, then filter before decimating by 4.
// A symmetric kernel keeps the centre of output sample i on input sample 4*i.
const taps = 32;
const lowpass = Array.from({length: 2*taps+1}, (_, i) => {
  const n = i - taps;
  const f = 1750 / 16000;
  const hann = 0.5 + 0.5 * Math.cos(Math.PI * n / taps);
  return (n ? Math.sin(2 * Math.PI * f * n)/(Math.PI*n) : 2*f) * hann;
});
const gain = lowpass.reduce((x,y) => x+y, 0);
export function decimate(channels) {
  if (!channels.length || !channels[0].length) throw Error('No audio');
  const n = channels[0].length, mono = new Float32Array(n);
  for (const channel of channels) {
    if (channel.length !== n) throw Error('Unequal audio channel lengths');
    for (let i=0; i<n; i++) mono[i] += channel[i]/channels.length;
  }
  const output = new Uint8Array(2 * Math.floor(n / 4));
  const view = new DataView(output.buffer);
  for (let i=0; i<output.length/2; i++) {
    const start = i*4 - taps;
    const stop = Math.min(n-start, lowpass.length);
    let value = 0;
    for (let k=Math.max(0,-start); k<stop; k++) value += mono[start+k]*lowpass[k];
    view.setInt16(i*2, Math.max(-32768, Math.min(32767, Math.round(32768 * value/gain))), true);
  }
  return output;
}

// The built-in example has no recordings. Four labels mark regions of
// deterministic wind-like noise. Edits include a gap, a replay and a trim.
export function demoAudio() {
  let seed = 171;
  const rand = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
  const src = new Uint8Array(10 * 8000);
  const view = new DataView(src.buffer);
  let x = 0, amp = .15;
  for (let i=0; i<src.length/2; ++i) {
    if (i%113 === 0) amp = 0.02 + rand()**2*.30;
    x = x*.69+(rand()-.5)*.55;
    view.setInt16(2*i, Math.round(30000 * amp * x), true);
  }
  const out = new Uint8Array(8500*8);
  out.set(src.subarray(8000*8),0);
  out.set(src.subarray(0,3500*8),3000*8);
  out.set(src.subarray(8000*8),6500*8);
  return [src, out];
}

export function wavBytes(pcm) {
  // 8 kHz playback for browsers whose minimum playback rate is above 4 kHz.
  const bytes = new Uint8Array(44+2*pcm.length);
  const view = new DataView(bytes.buffer);
  const mark = (i,s) => bytes.set(new TextEncoder().encode(s), i);
  const u32 = (i,n) => view.setUint32(i,n,true);
  const u16 = (i,n) => view.setUint16(i,n,true);
  mark(0,'RIFF'); u32(4,bytes.length-8); mark(8,'WAVEfmt '); u32(16,16);
  u16(20,1); u16(22,1); u32(24,8000); u32(28,16000); u16(32,2); u16(34,16);
  mark(36,'data'); u32(40,bytes.length-44);
  const src = new DataView(pcm.buffer,pcm.byteOffset,pcm.byteLength);
  for (let i=0; i<pcm.length; i+=2) {
    const a = src.getInt16(i,true);
    const b = src.getInt16(Math.min(i+2,pcm.length-2),true);
    view.setInt16(44+2*i,a,true);
    view.setInt16(46+2*i,Math.round((a+b)/2),true);
  }
  return bytes;
}
