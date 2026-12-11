const {chromium}=require('/Users/petrstastny/Documents/Projekty/hry/postcard-trail/node_modules/playwright');const fs=require('fs');
const IMG='/Users/petrstastny/Documents/Projekty/hry/postcard-trail/.worktrees/dv2/docs/design/v2/img/';fs.mkdirSync(IMG,{recursive:true});
(async()=>{for(const m of process.argv.slice(2)){const b=await chromium.launch({args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1400,height:900}});
p.on('console',e=>{if(e.type()==='error'||e.text().startsWith('!'))console.log(e.text().slice(0,600))});p.on('pageerror',e=>(console.log('ERR',e.stack.slice(0,500)),process.exit(1)));
await p.goto('http://127.0.0.1:43541/_s/bake.html?m='+m);await p.waitForFunction('window.__done',null,{timeout:180000}).catch(e=>console.log('timeout'));
const o=await p.evaluate(()=>window.__out||{});for(const[k,v]of Object.entries(o)){const d=Buffer.from(v.split(',')[1],'base64');fs.writeFileSync(IMG+k+'.webp',d);console.log(k,(d.length/1024|0)+'kB')}
await p.waitForTimeout(300);await p.screenshot({path:__dirname+'/out/'+m+'.png',fullPage:true});await b.close()}})()
