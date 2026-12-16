import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('out',{recursive:true});
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const errs=[];
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
async function mk(name){
  const ctx=await b.newContext({viewport:{width:844,height:390}}); const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+' PAGEERR '+e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(name+' CONSOLE '+m.text()); });
  await p.goto('http://localhost:4173/game/'); await p.waitForSelector('#title.on',{timeout:45000});
  return p;
}
const A=await mk('A'), B=await mk('B');
const code=String(Math.floor(100000+Math.random()*899999)).slice(0,5);
async function join(p,name){ await p.click('#goOnline'); await p.fill('#oname',name); await p.fill('#ocode',code); await p.click('#ojoin');
  try{ await p.waitForFunction(()=>window.__game&&__game.playing&&__game.ONLINE,null,{timeout:30000}); return true }catch(e){ console.log('joinmsg', await p.textContent('#omsg')); return false } }
ok(await join(A,'আলফা'),'A joined online'); ok(await join(B,'বেটা'),'B joined online');
await A.waitForTimeout(3000);
ok(await A.evaluate(()=>__game.remotes.size)===1,'A sees B'); ok(await B.evaluate(()=>__game.remotes.size)===1,'B sees A');
// position: A at (0,10) aiming -z, B at (0.8,2)
await A.evaluate(()=>{const g=__game;g.P.x=0;g.P.z=10;g.yaw=0}); await B.evaluate(()=>{const g=__game;g.P.x=0.8;g.P.z=2;g.P.vx=0;g.P.vz=0});
await A.waitForTimeout(2500);
const rb=await A.evaluate(()=>{const r=[...__game.remotes.values()][0];return {x:r.x,z:r.z,name:r.name}});
console.log('A sees B at',JSON.stringify(rb)); ok(Math.abs(rb.x-0.8)<0.5&&Math.abs(rb.z-2)<0.5,'remote position synced');
await A.screenshot({path:'out/9-online-A.png'});
for(let i=0;i<10;i++){ await A.evaluate(()=>__game.fire()); await A.waitForTimeout(150); }
await A.waitForTimeout(1500);
const bs=await B.evaluate(()=>({hp:__game.S.hp,d:__game.S.deaths,alive:__game.S.alive}));
const as=await A.evaluate(()=>({k:__game.S.kills}));
console.log('B',JSON.stringify(bs),'A',JSON.stringify(as));
ok(bs.hp<100||bs.d>0,'B took damage from A over network'); ok(as.k>=1,'A kill credited');
await B.screenshot({path:'out/10-online-B.png'});
await A.waitForTimeout(1500);
ok(await B.evaluate(()=>[...__game.remotes.values()][0].kills)>=1,'B sees A kill count');
console.log('ERRORS',JSON.stringify(errs)); ok(errs.length===0,'no errors');
await b.close(); process.exit(0);
