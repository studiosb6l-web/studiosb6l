'use strict';
importScripts('./true-peak.js');
self.onmessage=({data})=>{
 const {channels,rate}=data;
 try{
  if(![44100,48000].includes(rate)||!Array.isArray(channels)||channels.length!==2||
     !channels.every(a=>a instanceof Float32Array&&a.length&&a.length<=rate*360&&a.length===channels[0].length))
   throw Error('Invalid stereo PCM for export');
  const peak=self.B6LTruePeakExport.measure(channels);
  self.postMessage({peak,channels},[...new Set(channels.map(a=>a.buffer))]);
 }catch{self.postMessage({error:true});}
};
