export const config = { runtime: "edge" };
const EPISODES = {"genesis-7-11-job-1": {"total": 6811106, "chunks": 10}, "genesis-1-6": {"total": 6638180, "chunks": 10}, "preview": {"total": 6586494, "chunks": 10}};
const CHUNK = 700000;
function decodeB64(text){const bin=atob(text.trim());const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return bytes;}
export default async function handler(req){
  const url=new URL(req.url); const slug=url.searchParams.get("slug"); const ep=EPISODES[slug];
  if(!ep) return new Response("Not found",{status:404});
  const TOTAL=ep.total; let start=0,end=TOTAL-1,partial=false;
  const range=req.headers.get("range");
  if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if(m&&(m[1]!==""||m[2]!=="")){
      if(m[1]===""){start=Math.max(0,TOTAL-parseInt(m[2],10));}
      else{start=parseInt(m[1],10); if(m[2]!=="") end=Math.min(TOTAL-1,parseInt(m[2],10));}
      if(start>end||start>=TOTAL) return new Response(null,{status:416,headers:{"Content-Range":`bytes */${TOTAL}`}});
      partial=true;}}
  const headers={"Content-Type":"audio/mpeg","Content-Length":String(end-start+1),"Accept-Ranges":"bytes","Cache-Control":"public, max-age=86400, immutable"};
  if(partial) headers["Content-Range"]=`bytes ${start}-${end}/${TOTAL}`;
  if(req.method==="HEAD") return new Response(null,{status:partial?206:200,headers});
  const origin=url.origin; const first=Math.floor(start/CHUNK), last=Math.floor(end/CHUNK);
  const stream=new ReadableStream({async start(controller){try{
    for(let c=first;c<=last;c++){const name=String(c).padStart(2,"0");
      const res=await fetch(`${origin}/the-second-reading-special/data/${slug}-${name}.b64`);
      if(!res.ok) throw new Error(`chunk ${name}: ${res.status}`);
      const bytes=decodeB64(await res.text()); const cs=c*CHUNK;
      controller.enqueue(bytes.subarray(Math.max(0,start-cs),Math.min(bytes.length,end-cs+1)));}
    controller.close();}catch(err){controller.error(err);}}});
  return new Response(stream,{status:partial?206:200,headers});
}
