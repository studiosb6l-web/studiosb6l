import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../music-store.html',import.meta.url),'utf8');
test('Spotify destinations are explicit exact-track matches with unmapped works still eligible for SoundCloud',()=>{
 const tracks=JSON.parse(html.match(/const tracks = (\[.*?\]);\s*const copy/s)[1]);
 const mapped=tracks.filter(t=>Object.hasOwn(t,'spotifyId'));
 assert.ok(mapped.length>0&&mapped.length<tracks.length);
 assert.equal(new Set(mapped.map(t=>t.spotifyId)).size,mapped.length);
 assert.ok(mapped.every(t=>/^[A-Za-z0-9]{22}$/.test(t.spotifyId)));
 assert.equal(tracks.find(t=>t.title==='The Price of True Love').spotifyId,'2FKOmqfbbpHYVu68ACoUhN');
 assert.equal(tracks.find(t=>t.title==='Theatrical Vicious Circle').spotifyId,undefined);
});
test('a verified Spotify track is a direct link and an unmapped track keeps the existing local player',()=>{
 const code=html.match(/  const spotifyId = validSpotifyTrackId\(track.spotifyId\);[\s\S]+?(?=  const add =)/)[0];
 const validate=html.match(/function validSpotifyTrackId\(value\) \{[\s\S]+?\n\}/)[0];
 for(const [id,dest] of [['2FKOmqfbbpHYVu68ACoUhN','spotify'],[undefined,'fallback'],['invalid:link','fallback']]){
  const context={track:{spotifyId:id},makeElement:tag=>({tag}),makeButton:()=>({tag:'button',setAttribute(){},addEventListener(){this.fallback=true;}})};
  const button=runInNewContext(validate+'\n'+code+'\nlisten',context);
  if(dest==='spotify'){
   const u=new URL(button.href);
   assert.equal(u.origin,'https://open.spotify.com');
   assert.equal(u.pathname,'/track/'+id);
   assert.equal(button.rel,'noopener noreferrer');
   assert.equal(button.tag,'a');
  }else{
   assert.equal(button.tag,'button');
   assert.equal(button.fallback,true);
   assert.equal(button.href,undefined);
  }
 }
});
