const sharp=require('sharp');const D='/Users/petrstastny/Documents/Projekty/hry/postcard-trail/.worktrees/dv2/docs/design/v2/';
const [v]=process.argv.slice(2);(async()=>{const c=[];let x=0;for(const s of ['game','result','shop']){c.push({input:await sharp(`${D}${v}-${s}.cs.390x844.png`).resize({height:1300}).toBuffer(),left:x,top:0});x+=612}
await sharp({create:{width:x-12,height:1300,channels:3,background:'#888'}}).composite(c).png().toFile(`out/${v}-m.png`)})()
