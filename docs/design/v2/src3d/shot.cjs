const {chromium}=require('/Users/petrstastny/Documents/Projekty/hry/postcard-trail/node_modules/playwright');
const D='/Users/petrstastny/Documents/Projekty/hry/postcard-trail/.worktrees/dv2/docs/design/v2/';
(async()=>{const [vs,ss,ds='dm',extra='']=process.argv.slice(2);const b=await chromium.launch();
for(const v of vs)for(const s of ss.split(','))for(const d of ds){const [w,h,f]=d==='d'?[1440,900,1]:[390,844,2];
const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:f,reducedMotion:'reduce'});p.on('pageerror',e=>console.log(e.message));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));
await p.goto(`http://127.0.0.1:43541/docs/design/v2/index.html?v=${v}&s=${s}${extra}`,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);
const iss=await p.evaluate(()=>{const o=[];const W=innerWidth,H=innerHeight;for(const e of document.querySelectorAll('.screen *')){const r=e.getBoundingClientRect();if(!r.width||e.closest('svg')||e.matches('.needle,.dial'))continue;if(r.right>W+1||r.left<-1||r.bottom>H+1||r.top<-1)o.push('OUT '+e.className+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));if((e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+3)&&e.clientWidth&&getComputedStyle(e).display!=='inline')o.push('OVER '+e.tagName+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth+' '+e.scrollHeight+'>'+e.clientHeight);if(e.matches('button')&&(r.width<44||r.height<44))o.push('SMALL '+e.className+' '+r.width+'x'+r.height)}
const im=document.querySelector('.scene img');if(im){const r=im.getBoundingClientRect();o.push('scene '+Math.round(r.width)+'x'+Math.round(r.height))}return [...new Set(o)].slice(0,14)});
console.log(v,s,d,iss.join(' | '));
await p.screenshot({path:extra?`${__dirname}/out/${v}-${s}-x-${d}.png`:`${D}${v}-${s}.cs.${w}x${h}.png`});await p.close()}await b.close()})()
