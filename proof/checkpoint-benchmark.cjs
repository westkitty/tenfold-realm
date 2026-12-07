const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const files=process.argv.slice(2);if(files.length!==2)throw Error('Usage: node proof/checkpoint-benchmark.cjs BEFORE.html AFTER.html');
 const browser=await chromium.launch({...(process.env.TENFOLD_CHROMIUM?{executablePath:process.env.TENFOLD_CHROMIUM}:{}),headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{for(const [j,file] of files.entries()){
  const context=await browser.newContext({viewport:{width:800,height:500},deviceScaleFactor:1});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(file)).href+'?qa=1',{timeout:90000});
  await p.getByRole('button',{name:'Begin the journey'}).click({timeout:90000});
  for(const [scene,anchor] of [['Vale','0-mechanism'],['Elderwood','1-mechanism'],['Crystal Deep','5-mechanism'],['Astral Reach','9-star']]){
   const data=await p.evaluate(async id=>{
    tenfoldQA.near(id);tenfoldQA.settle(8);
    const tick=()=>new Promise(r=>requestAnimationFrame(r));
    for(let j=0;j<4;j++)await tick();
    const times=[];let last=await tick();for(let i=0;i<12;i++){const now=await tick();times.push(now-last);last=now;}
    times.sort((a,b)=>a-b);return {pose:tenfoldQA.pose(),counts:tenfoldQA.counts,medianMs:Math.round((times[5]+times[6])/2),p95Ms:Math.round(times[11]),n:12};
   },anchor);
   console.log(JSON.stringify({edition:j?'checkpoint':'previous',scene,...data}));
  }
  if(errors.length)throw Error(JSON.stringify(errors));await context.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
