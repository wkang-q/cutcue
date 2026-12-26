// Construct the worker in the single-file build. Never send user data over the network.
self.onmessage=({data})=>{
  try {
    if (Object.hasOwn(data,'timeline')) {
      self.postMessage(JSON.parse(api.remap(data.srt,data.timeline)));
      return;
    }
    const [a,b]=data.samples ?? data.tracks.map(decimate);
    self.postMessage(JSON.parse(api.conform(a,b,data.srt,data.bridge)));
  } catch (error) {
    self.postMessage({error:String(error.message ?? error)});
  }
};
