// Builds watch/pool.json: Spanish videos from the open PeerTube network that play and have working Spanish subtitles.
// Only titles and addresses are stored; the video and its subtitles are loaded from their own site.
import fs from 'node:fs';
const UA={'User-Agent':'habla-pool/1.0 (+https://github.com/CLACLYN/spanish-numbers)','Origin':'https://claclyn.github.io'};
const zz=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u,o={},n=3){for(let i=0;i<n;i++){try{const r=await fetch(u,{...o,headers:{...UA,...(o.headers||{})},signal:AbortSignal.timeout(20000)});if(r.ok)return r;if(r.status!==429&&r.status<500)return null;}catch(e){}await zz(3000*(i+1));}return null;}
const SKIP=/kolektiva\.media|liberta\.vip|casually\.cat|testimonia/,NOTIT=/lyric|official video|videoclip|\bcover\b|karaoke|feat\.|gameplay \[|atc sessions|\(live\)|trailer|tr[áa]iler|doblad[oa]|doblaje/i;
const ES=new Set('que de la el en los una por es se no un lo con para más pero como las del'.split(' ')),NO=new Set('the of and to is you that it le les des et est une pour dans der die und das ist'.split(' '));
// university coursework, German news and other channels that make poor listening practice
const NOCH=/UCA$|^SUAyED|^taz$|^ACA-|^Grupo-04|^Calculo|^angeldaniel|Pel Debat|Pronkiewicz|^SGC$|Educación y Tecnología|^LEADR$/;
const all=new Map();
for(let s=0,t=1;s<t&&s<=9900;s+=100){
  const r=await get(`https://sepiasearch.org/api/v1/search/videos?languageOneOf[]=es&nsfw=false&durationMin=120&durationMax=2700&sort=publishedAt&count=100&start=${s}`);
  if(!r)break;const d=await r.json();t=d.total;if(!d.data.length)break;
  for(const v of d.data)if(String(v.language?.id).startsWith('es')&&(v.captionLanguages||[]).some(c=>String(c.id||c).startsWith('es'))&&!v.isLive&&v.category?.id!==1&&(v.aiUsage?.id||0)<3&&!SKIP.test(v.account.host)&&!NOTIT.test(v.name)&&!NOCH.test(v.channel.displayName))all.set(v.uuid,v);
  await zz(250);
}
console.log('candidates',all.size);
// at most 40 per channel, spread evenly, so one channel can't fill the list
const by={};for(const v of all.values())(by[v.account.host+'/'+v.channel.name]??=[]).push(v);
const todo=Object.values(by).flatMap(a=>{const n=Math.min(40,a.length);return Array.from({length:n},(_,i)=>a[Math.floor(i*a.length/n)]);});
const why={},out=[],no=k=>{why[k]=(why[k]||0)+1;};
async function check(v){
  const H='https://'+v.account.host,A=H+'/api/v1/videos/'+v.uuid;
  const a=await get(A);if(!a)return no('video');const d=await a.json();
  const c=await get(A+'/captions');if(!c)return no('captions');
  const cap=((await c.json()).data||[]).find(x=>String(x.language.id).startsWith('es'));if(!cap)return no('no es');
  const x=cap.fileUrl||H+cap.captionPath,r=await get(x);if(!r)return no('vtt');
  const co=r.headers.get('access-control-allow-origin');if(co!=='*'&&co!==UA.Origin)return no('cors');
  const w=(await r.text()).split(/\r?\n/).filter(l=>l&&!/-->|^WEBVTT|^\d+$/.test(l)).join(' ').toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const es=w.filter(k=>ES.has(k)).length,ot=w.filter(k=>NO.has(k)).length;
  if(w.length/(v.duration/60)<60)return no('little speech');if(es/w.length<.2||ot>es/3)return no('not spanish');
  if(new Set(w).size/w.length<.12)return no('garbled');
  const hls=d.streamingPlaylists?.[0];const fs_=[...(d.files||[]),...(hls?.files||[])].filter(f=>f.fileUrl&&/\.mp4/.test(f.fileUrl)&&f.hasAudio!==false&&f.resolution.id>0).sort((p,q)=>q.resolution.id-p.resolution.id);
  // a single file with picture and sound; if the site only has separate tracks, its HLS playlist
  const f=fs_.filter(f=>f.hasVideo!==false&&f.resolution.id<=720)[0]||fs_.at(-1);if(!f)return no(hls?'only hls':'no file');
  const m=await get(f.fileUrl,{headers:{Range:'bytes=0-99'}},2);if(!m||m.status!==206)return no('media');await m.body?.cancel();
  const th=(d.thumbnails||[]).filter(t=>t.fileUrl&&t.width>=280&&t.width<=900)[0]?.fileUrl||H+(d.previewPath||d.thumbnailPath||'');
  out.push({id:v.uuid,t:v.name.trim(),ch:v.channel.displayName.replace(/^Main (\S+) chann\w*$/,(_,n)=>'PeerTube').slice(0,40),c:v.category?.id?v.category.label:'',d:v.duration,p:th,x,m:f.fileUrl,u:v.url});
}
const q=todo.sort(()=>Math.random()-.5);let done=0;
await Promise.all(Array.from({length:8},async()=>{while(q.length){const v=q.pop();try{await check(v);}catch(e){no('error');}if(++done%50===0)console.log(done,out.length);await zz(300);}}));
console.log('checked',done,'kept',out.length,JSON.stringify(why));
if(out.length<50)process.exit(1);
out.sort((a,b)=>a.id<b.id?-1:1);
fs.writeFileSync('watch/pool.json','[\n'+out.map(v=>JSON.stringify(v)).join(',\n')+'\n]\n');
