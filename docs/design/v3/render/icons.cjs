const sharp=require('sharp'),fs=require('fs'),R=process.cwd()+'/'; // run from the folder with assets/ and nm/
(async()=>{for(const n of ['plane','train-front','sailboat','cable-car','clock']){let s=fs.readFileSync(R+`nm/node_modules/lucide-static/icons/${n}.svg`,'utf8').replace(/currentColor/g,'#fff').replace(/stroke-width="2"/,'stroke-width="2.4"');
await sharp({create:{width:512,height:512,channels:3,background:'#000'}}).composite([{input:await sharp(Buffer.from(s),{density:600}).resize(400,400).toBuffer(),gravity:'center'}]).blur(5).png().toFile(R+`assets/own/ic_${n}.png`)}})()
