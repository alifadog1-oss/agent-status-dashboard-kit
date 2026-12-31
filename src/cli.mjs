import { createDashboardServer } from './server.mjs';
import { localFileProvider } from './provider.mjs';

const usage='Usage: node src/cli.mjs [--port 8787] [--snapshot ./examples/snapshot.json]';
let port=8787, filename;
try {
  const seen=new Set();
  const args=process.argv.slice(2);
  for (let i=0;i<args.length;i++) {
    const arg=args[i];
    if (seen.has(arg)) throw Error('Duplicate option');
    seen.add(arg);
    if (arg==='--help') {console.log(usage);process.exit(0);}
    if (arg==='--port' && /^\d{1,5}$/.test(args[i+1]??'')) port=Number(args[++i]);
    else if (arg==='--snapshot' && args[i+1] && !args[i+1].startsWith('--')) filename=args[++i];
    else throw Error('Invalid option');
  }
  if (port<1024 || port>65535) throw Error('Use an unprivileged port');
  const server=await createDashboardServer(filename ? {mode:'local-file',snapshotProvider:localFileProvider(filename)} : {});
  server.on('error',()=>{console.error('Could not start local dashboard. Check that the port is available.');process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port+'/ (local only). Press Ctrl+C to stop.'));
} catch { console.error(usage); process.exitCode=1; }
