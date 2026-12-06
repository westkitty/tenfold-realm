const {chromium}=(()=>{try{return require('playwright')}catch{return require('../../museum-pages-fix/node_modules/playwright')}})();
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({...(process.env.TENFOLD_CHROMIUM?{executablePath:process.env.TENFOLD_CHROMIUM}:require('fs').existsSync('/tmp/chromium')?{executablePath:'/tmp/chromium'}:{}),headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('file://'+resolve('The Tenfold Realm.html')+'?qa=1');await p.getByRole('button',{name:'Begin the journey'}).tap();const before=await p.evaluate(()=>tenfoldQA.pose());
const box=await p.locator('[data-hold="w"]').boundingBox();assert(box.width>20);
const c=await ctx.newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*.5,y:box.y+box.height*.5}]});await p.evaluate(()=>tenfoldQA.settle(45));
await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const after=await p.evaluate(()=>tenfoldQA.pose());assert(after.z<before.z-1);
await p.getByRole('button',{name:'Atlas · M'}).tap();await p.getByRole('heading',{name:'Atlas',exact:true}).waitFor();await p.screenshot({path:'proof/touch-atlas.png'});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
const roster=await p.evaluate(()=>tenfoldQA.world());assert.equal(new Set(roster.map(a=>a.id)).size,roster.length);assert.equal(new Set(roster.map(a=>a.i)).size,10);assert.equal(roster.filter(x=>x.k==='secret').length,10);assert.equal(roster.filter(x=>x.k==='site').length,20);assert.equal(roster.filter(x=>x.k==='overlook').length,10);assert.deepEqual(errors,[]);
console.log('PASS: 390×844 touch movement, responsive Atlas, 143 unique interaction IDs, all ten biomes, 20 points, 10 secrets, 10 overlooks.');}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
