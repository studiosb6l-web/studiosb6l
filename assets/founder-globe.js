(()=>{const c=document.getElementById('b6l-global-globe');if(!c)return;const x=c.getContext('2d');if(!x)return;const R=178,X=300,Y=210,rad=Math.PI/180;const land=[[[-168,66],[-157,71],[-141,69],[-130,71],[-112,72],[-95,74],[-82,69],[-65,62],[-60,52],[-53,48],[-67,45],[-75,36],[-81,25],[-89,29],[-97,25],[-86,16],[-83,9],[-91,15],[-105,20],[-117,32],[-125,49],[-134,58],[-151,59],[-168,66]],[[-80,9],[-72,12],[-60,8],[-51,4],[-35,-6],[-39,-15],[-48,-28],[-54,-34],[-65,-47],[-68,-55],[-74,-48],[-73,-35],[-70,-19],[-79,-6]],[[-73,60],[-52,60],[-43,66],[-20,75],[-30,83],[-60,82]],[[-10,36],[-9,43],[-5,48],[8,54],[10,58],[5,62],[20,71],[32,70],[42,60],[60,56],[45,45],[30,42],[28,36],[15,38],[12,45],[5,43]],[[-17,15],[-17,28],[-6,35],[12,37],[32,31],[35,22],[43,12],[51,11],[42,-12],[35,-24],[19,-35],[12,-34],[5,-18],[9,0],[-5,5]],[[30,42],[40,55],[60,68],[85,74],[110,76],[145,72],[179,66],[165,59],[150,59],[142,48],[130,42],[122,30],[120,22],[108,19],[105,9],[100,2],[96,16],[88,22],[80,8],[73,19],[68,24],[57,26],[51,13],[43,13],[36,29]],[[113,-22],[115,-34],[132,-35],[146,-39],[153,-28],[151,-23],[143,-11],[137,-16],[125,-14]],[[130,32],[136,35],[142,42],[145,44],[143,35],[135,32]],[[47,-13],[50,-16],[47,-25],[44,-22]],[[166,-35],[178,-38],[174,-46],[167,-46]],[[95,5],[105,-6],[114,-8],[119,-5],[108,1]],[[120,1],[125,8],[126,18],[121,17]]];const hubs=[[-74,41],[-118,34],[-99,19],[-46,-23],[-58,-34],[-3,40],[2,49],[13,52],[31,30],[28,-26],[55,25],[77,29],[104,1],[121,31],[139,36],[151,-34],[-79,43],[37,-1],[127,38]];const inside=(a,b,p)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [u,v]=p[i],[w,z]=p[j];if((v>b)!=(z>b)&&a<(w-u)*(b-v)/(z-v)+u)hit=!hit}return hit};const dots=[];for(let lat=-58;lat<=82;lat+=2.1)for(let lon=-180;lon<180;lon+=2.5/Math.max(.25,Math.cos(lat*rad)))if(land.some(p=>inside(lon,lat,p)))dots.push([lon,lat]);const links=[[0,5],[1,14],[2,4],[3,6],[5,10],[6,13],[7,11],[8,17],[9,15],[10,12],[11,14],[12,15],[13,18],[16,7],[4,9]];function vec(p){let a=p[0]*rad,b=p[1]*rad;return [Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a)]}function proj(v,t,h=1){let a=v[0]*Math.cos(t)+v[2]*Math.sin(t),z=v[2]*Math.cos(t)-v[0]*Math.sin(t),b=v[1];return [X+R*a*h,Y-R*(b*.97-z*.243)*h,z*.97+b*.243]}const vs=hubs.map(vec),ds=dots.map(vec);// Surface: NASA Earth Observatory, Blue Marble Next Generation (July 2004).
// https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/
const TW=1024, TH=512, D=320;
const surface=document.createElement('canvas');
surface.width=surface.height=D;
const sc=surface.getContext('2d');
const pixels=sc.createImageData(D,D);
const coords=[];
let tex=null,last=-Infinity,earth=null,origin=null;
function loadTexture(){
  if(earth)return;
  earth=new Image();
  earth.decoding='async';
  earth.onload=()=>{
    try{
      const q=document.createElement('canvas');
      q.width=TW;q.height=TH;
      const p=q.getContext('2d',{willReadFrequently:true});
      p.drawImage(earth,0,0,TW,TH);
      tex=p.getImageData(0,0,TW,TH).data;
      c.dataset.globeTexture='ready';
      schedule();
    }catch{c.dataset.globeTexture='fallback'}
  };
  earth.onerror=()=>{c.dataset.globeTexture='fallback'};
  earth.src='/assets/founder-earth-blue-marble.webp';
}
function paintEarth(t,ms){
  if(!tex)return false;
  if(ms-last>40){
    last=ms;
    const d=pixels.data;
    if(!coords.length){
      for(let j=0;j<D;j++)for(let i=0;i<D;i++){
        const u=(i-(D-1)/2)/((D-1)/2),v=((D-1)/2-j)/((D-1)/2),r=u*u+v*v;
        if(r>1)continue;
        const z=Math.sqrt(1-r),lat=Math.asin(v*.97+z*.243);
        const lon=Math.atan2(u,z*.97-v*.243);
        const row=Math.min(TH-1,Math.max(0,Math.floor((.5-lat/Math.PI)*TH)))*TW;
        const day=Math.max(0,-.52*u+.37*v+.77*z);
        coords.push(4*(j*D+i),(lon/(2*Math.PI)+.5)*TW,row,.30+.88*day,Math.pow(1-z,3));
      }
    }
    const offset=(t/(2*Math.PI))*TW;
    for(let n=0;n<coords.length;n+=5){
      const k=coords[n],tx=Math.floor(coords[n+1]-offset)&(TW-1);
      const p=4*(coords[n+2]+tx),shade=coords[n+3],rim=coords[n+4];
      d[k]=tex[p]*shade+11*rim;d[k+1]=tex[p+1]*shade+35*rim;
      d[k+2]=tex[p+2]*shade+75*rim;d[k+3]=255;
    }
    sc.putImageData(pixels,0,0);
  }
  x.drawImage(surface,X-R,Y-R,R*2,R*2);
  return true;
}

/* Editorial listenership markers, based on the audience map supplied by the founder.
 * Points sit approximately inside countries; they do not represent listener locations. */
const listeningCountries=[["CA",-106,58],["US",-99,39],["MX",-102,23],["CO",-73,4],["BR",-53,-13],["AR",-64,-35],["GB",-2,54],["ES",-4,40],["FR",2.5,46.6],["DE",10.4,51],["IT",12.5,42],["NO",10,62],["PL",19,52],["UA",31,49],["RU",85,61],["TR",35,39],["EG",30,27],["SA",45,24],["PK",69,30],["TH",101,15],["VN",107,16],["PH",122,13],["ID",115,-3],["KR",128,36],["JP",138,37],["AU",134,-25],["NZ",173,-42]];
const listeningPanel=document.getElementById('b6l-listening-country');
const listeningName=document.getElementById('b6l-listening-country-name');
const listeningPoints=listeningCountries.map(([code,lon,lat])=>({code,v:vec([lon,lat])}));
const countryNames=new Intl.DisplayNames([document.documentElement.lang||'en'],{type:'region'});
let featured=null,nextFeature=0;
const seenCountries=new Set();
function paintListeningCountry(t,elapsed){
  if(!listeningPanel||!listeningName)return;
  const facing=listeningPoints.map(p=>({p,xy:proj(p.v,t)}));
  if(!featured||elapsed>=nextFeature){
    if(seenCountries.size===listeningPoints.length)seenCountries.clear();
    const available=facing.filter(({p,xy})=>xy[2]>.34&&!seenCountries.has(p.code));
    available.sort((a,b)=>a.xy[2]-b.xy[2]);
    const pick=reduced?available.at(-1):available[0];
    if(pick){
      featured=pick.p;
      seenCountries.add(featured.code);
      nextFeature=elapsed+2600;
      listeningName.textContent=countryNames.of(featured.code);
      listeningPanel.classList.add('is-active');
    }else nextFeature=elapsed+240;
  }
  if(!featured)return;
  const [a,b,z]=proj(featured.v,t);
  if(z<=.2){featured=null;listeningPanel.classList.remove('is-active');return}
  x.save();
  x.shadowColor='#f6ba50';x.shadowBlur=12;
  x.strokeStyle='#ffdc85';x.lineWidth=2;
  x.beginPath();x.arc(a,b,9,0,Math.PI*2);x.stroke();
  x.shadowBlur=0;x.fillStyle='#fff4c4';
  x.beginPath();x.arc(a,b,3.8,0,Math.PI*2);x.fill();
  x.restore();
}

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let visible=!('IntersectionObserver' in window),frame=0;function schedule(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw)}function stop(){if(frame)cancelAnimationFrame(frame);frame=0}if('IntersectionObserver' in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)schedule();else stop()}).observe(c);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else schedule()});function draw(ms){frame=0;if(!visible||document.hidden)return;loadTexture();if(origin===null)origin=ms;const elapsed=ms-origin;let t=-.22+(reduced?0:(elapsed%103000)/103000*2*Math.PI);x.clearRect(0,0,c.width,c.height);let g=x.createRadialGradient(X-65,Y-65,8,X,Y,R);g.addColorStop(0,'#365b79');g.addColorStop(.48,'#173750');g.addColorStop(.86,'#0a1c30');g.addColorStop(1,'#315774');x.shadowColor='#315d85';x.shadowBlur=22;x.fillStyle=g;x.beginPath();x.arc(X,Y,R,0,7);x.fill();x.shadowBlur=0;const realistic=paintEarth(t,ms);x.save();x.clip();if(!realistic)for(const v of ds){let [a,b,z]=proj(v,t);if(z>0){x.fillStyle='rgba(224,188,112,'+(.18+.65*z)+')';x.fillRect(a,b,1.65,1.65)}}x.restore();x.beginPath();x.arc(X,Y,R,0,Math.PI*2);x.strokeStyle='#7db9e477';x.lineWidth=1.5;x.shadowColor='#69b4ff';x.shadowBlur=12;x.stroke();x.shadowBlur=0;links.forEach(([a,b],i)=>{let u=vs[a],v=vs[b],omega=Math.acos(Math.max(-1,Math.min(1,u.reduce((n,k,j)=>n+k*v[j],0)))),sin=Math.sin(omega);function point(k){let q=u.map((n,j)=>(n*Math.sin((1-k)*omega)+v[j]*Math.sin(k*omega))/sin);return proj(q,t,1+.25*Math.sin(Math.PI*k))}x.beginPath();let prev=false;for(let j=0;j<=60;j++){let [p,q,z]=point(j/60);if(z>0){prev?x.lineTo(p,q):x.moveTo(p,q);prev=true}else prev=false}x.strokeStyle='#edc275a6';x.lineWidth=1.25;x.stroke();for(let d=0;d<2;d++){let k=((reduced?0:elapsed)/3500+i*.137+d*.5)%1;if(d)k=1-k;let [p,q,z]=point(k);if(z>0){x.shadowColor='#ffd477';x.shadowBlur=15;x.fillStyle='#fff0bb';x.beginPath();x.arc(p,q,2.6,0,7);x.fill();x.shadowBlur=0}}});vs.forEach((v,i)=>{let [a,b,z]=proj(v,t);if(z>0){x.shadowColor='#ffcb66';x.shadowBlur=14;x.fillStyle='#ffe2a0';x.beginPath();x.arc(a,b,2.1+1.4*(1+Math.sin((reduced?0:elapsed)/430+i)),0,7);x.fill();x.shadowBlur=0}});paintListeningCountry(t,elapsed);if(!reduced)schedule()}schedule()})();
