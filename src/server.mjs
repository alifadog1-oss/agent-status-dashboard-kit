import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createDemoSnapshot, projectSnapshot } from './model.mjs';

const SECURITY=Object.freeze({
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'",
  'X-Frame-Options':'DENY',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Cross-Origin-Opener-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
  'Cache-Control':'private, no-store'
});

async function assets() {
  const files=[['/','index.html','text/html; charset=utf-8'],['/app.mjs','app.mjs','text/javascript; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8']];
  return new Map(await Promise.all(files.map(async ([route,file,type])=>[
    route,{type,body:await readFile(new URL('../web/'+file,import.meta.url))}
  ])));
}

function send(req,res,status,body,type='text/plain; charset=utf-8',extra={}) {
  res.writeHead(status,{...SECURITY,'Content-Type':type,...extra});
  res.end(req.method==='HEAD' || status===304 ? undefined : body);
}

function trusted(req,server) {
  const port=server.address()?.port;
  if (!port || req.socket.remoteAddress!=='127.0.0.1') return false;
  // Require one Host header to prevent DNS rebinding and ambiguous requests.
  const hostHeaders=req.headersDistinct.host;
  if (!hostHeaders || hostHeaders.length!==1) return false;
  const expected=new Set([('127.0.0.1:'+port),('localhost:'+port)]);
  if (port===80) {expected.add('127.0.0.1');expected.add('localhost');}
  const host=req.headers.host;
  if (!expected.has(host)) return false;
  // Browser cross-origin access is rejected even if it uses a qualified local host.
  if (req.headers.origin!==undefined && req.headers.origin!=='http://'+host) return false;
  const site=req.headers['sec-fetch-site'];
  if (site!==undefined && !['same-origin','none'].includes(site)) return false;
  return true;
}

/** The CLI always binds 127.0.0.1. Never use this server as a public service. */
export async function createDashboardServer({now=Date.now,mode='demo',snapshotProvider}={}) {
  if (!['demo','local-file'].includes(mode)) throw new Error('Invalid mode');
  if (mode==='local-file' && typeof snapshotProvider!=='function') throw new Error('Local-file mode requires a provider');
  const initial=mode==='demo' && !snapshotProvider ? createDemoSnapshot(now()) : null;
  const provide=snapshotProvider ?? (()=>initial);
  const staticFiles=await assets();
  let reading=null;
  // Coalesce concurrent status requests. File contents never escape strict projection.
  const snapshot=()=> {
    if (!reading) reading=Promise.resolve().then(()=>provide()).then(value=>projectSnapshot(value,mode,now())).finally(()=>{reading=null;});
    return reading;
  };
  const server=createServer({maxHeaderSize:8192,requestTimeout:10_000,headersTimeout:5_000},async (req,res)=>{
    if (!trusted(req,server)) return send(req,res,403,'Forbidden');
    if (!['GET','HEAD'].includes(req.method)) {
      // Close rejected body-bearing connections rather than processing their bodies.
      return send(req,res,405,'Method not allowed','text/plain; charset=utf-8',{'Allow':'GET, HEAD','Connection':'close'});
    }
    if ((req.headers['content-length']!==undefined && req.headers['content-length']!=='0') || req.headers['transfer-encoding']!==undefined) {
      return send(req,res,400,'Unexpected request body','text/plain; charset=utf-8',{'Connection':'close'});
    }
    const asset=staticFiles.get(req.url);
    if (asset) return send(req,res,200,asset.body,asset.type);
    if (req.url!=='/api/snapshot') return send(req,res,404,'Not found');
    try {
      const body=JSON.stringify(await snapshot());
      const etag='"'+createHash('sha256').update(body).digest('hex')+'"';
      const conditional=req.headers['if-none-match'];
      const match=typeof conditional==='string' && conditional.split(',').map(x=>x.trim()).some(x=>x==='*'||x.replace(/^W\//,'')===etag);
      return send(req,res,match?304:200,body,'application/json; charset=utf-8',{'ETag':etag});
    } catch {
      return send(req,res,503,JSON.stringify({error:'snapshot-unavailable'}),'application/json; charset=utf-8');
    }
  });
  server.keepAliveTimeout=2500;
  return server;
}
