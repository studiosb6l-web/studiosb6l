// Isolated building block; it does not grant access or open the file picker.
// Pass the same eleven chart renderers that draw the measured analysis on screen.
export const RAIO_X_VIDEO_CHARTS=Object.freeze([
 'waveform','listening-guide','true-peak','spectrum','spectrogram',
 'dynamics','stereo-balance','pulse','channel-level','loudness','stereo-field',
]);
const groups=[[4,44],[4,271],[3,498]];
const durationLabel=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

export function composeAnalysisVideoFrame({charts,duration,title='STUDIOSB6L RAIO-X'}={}) {
 if (!Array.isArray(charts)||charts.length!==RAIO_X_VIDEO_CHARTS.length||
     !Number.isFinite(duration)||duration<=0) throw new TypeError('invalid_full_analysis');
 const ordered=RAIO_X_VIDEO_CHARTS.map(id=>{
  const chart=charts.find(x=>x?.id===id);
  if(typeof chart?.draw!=='function'||typeof chart.label!=='string'||!chart.label.trim()) throw new TypeError('missing_analysis_chart');
  return {draw:chart.draw,label:chart.label};
 });
 return (time,canvas)=>{
  if(!Number.isFinite(time)||typeof canvas?.getContext!=='function'||!canvas.width||!canvas.height) throw new TypeError('invalid_frame');
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) throw new TypeError('canvas_unavailable');
  const t=Math.max(0,Math.min(time,duration));
  ctx.save();
  try {
   ctx.scale(canvas.width/1280,canvas.height/720);
   ctx.fillStyle='#0b1525';ctx.fillRect(0,0,1280,720);
   ctx.font='bold 20px system-ui';ctx.fillStyle='#f3cc83';
   ctx.fillText(title,18,30,980);
   ctx.font='16px system-ui';ctx.textAlign='right';
   ctx.fillText(durationLabel(t)+' / '+durationLabel(duration),1262,30);
   ctx.textAlign='left';
   let index=0;
   for(const [count,y] of groups) {
    const w=(1244-(count-1)*12)/count;
    for(let i=0;i<count;i++){
     const x=18+i*(w+12),chart=ordered[index];
     ctx.fillStyle='#19283c';ctx.fillRect(x,y,w,208);
     ctx.font='bold 17px system-ui';ctx.fillStyle='#f8eedc';
     ctx.fillText((index+1)+' · '+chart.label,x+10,y+24,w-20);
     ctx.save();
     try {
      ctx.translate(x+10,y+36);ctx.beginPath();ctx.rect(0,0,w-20,160);ctx.clip();
      ctx.fillStyle='#0d1622';ctx.fillRect(0,0,w-20,160);
      chart.draw({ctx,width:w-20,height:160,time:t,duration});
     } finally {ctx.restore();}
     index++;
    }
   }
  } finally {ctx.restore();}
 };
}
