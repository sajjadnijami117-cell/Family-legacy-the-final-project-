import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('out',{recursive:true});
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const errs=[]; const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
async function mk(name,tut=true){const ctx=await b.newContext({viewport:{width:844,height:390}});if(tut)await ctx.addInitScript(()=>{try{if(!localStorage.getItem('cd_save'))localStorage.setItem('cd_save',JSON.stringify({tut:true}))}catch(e){}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+' PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+' CONSOLE '+m.text())});
  await p.goto('http://localhost:4173/game/');await p.waitForSelector('#title.on',{timeout:45000});return p}
// ---- offline deathmatch weapons
// ---- phase H: driving
{
for(const c of b.contexts())await c.close().catch(()=>{});
const q=await mk('CAR');await q.click('#go');await q.waitForTimeout(800);
const info=await q.evaluate(()=>{const g=__game,c=g.CARS.find(c=>!c.police&&Math.abs(c.ry-1.57)<.01&&Math.abs(c.z)<4);g.S.freeze=true;for(const o of g.bots){o.x=90;o.z=90}
 g.P.x=c.x;g.P.z=c.z+3.2;g.P.y=g.groundY(g.P.x,g.P.z);g.P.vy=0;g.yaw=0;return{x:c.x,z:c.z,n:g.CARS.length}});console.log('cars',JSON.stringify(info));
try{await q.waitForFunction(()=>document.getElementById('carHint').classList.contains('show'),null,{timeout:20000})}catch(e){}
console.log('near',JSON.stringify(await q.evaluate(()=>({px:__game.P.x,pz:__game.P.z,hint:document.getElementById('carHint').className,dr:!!__game.DR}))));
ok(await q.evaluate(()=>document.getElementById('carHint').classList.contains('show')),'car prompt appears near a car');
await q.keyboard.press('f');await q.waitForTimeout(500);
ok(await q.evaluate(()=>!!__game.DR),'press F to get in the car');
await q.keyboard.down('w');await q.waitForTimeout(3500);await q.screenshot({path:'out/90-driving.png'});
const m1=await q.evaluate(()=>({x:__game.DR.x,z:__game.DR.z,v:__game.DR.v,px:__game.P.x}));console.log('drive',JSON.stringify(m1));
await q.keyboard.up('w');
ok(Math.hypot(m1.x-info.x,m1.z-info.z)>4&&Math.abs(m1.px-m1.x)<.01,'car drives and the player follows');
// run over a bot
await q.evaluate(()=>{const g=__game,c=g.DR,e=g.bots[0];c.x=-14;c.z=0;c.ry=1.57;g.P.x=-14;g.P.z=0;e.alive=true;e.hp=100;e.x=c.x+Math.sin(c.ry)*4.5;e.z=c.z+Math.cos(c.ry)*4.5;e.y=g.groundY(e.x,e.z);c.v=16;});
await q.keyboard.down('w');
for(let k=0;k<12;k++){await q.waitForTimeout(500);console.log('ro',JSON.stringify(await q.evaluate(()=>{const g=__game,c=g.DR,e=g.bots[0];return{hp:e.hp,alive:e.alive,on:e.on,bx:e.x,bz:e.z,cx:c&&c.x,cz:c&&c.z,v:c&&c.v,ry:c&&c.ry,fr:g.S.freeze}})));if(await q.evaluate(()=>__game.bots[0].hp<100))break}
await q.keyboard.up('w');
ok(await q.evaluate(()=>__game.bots[0].hp<100),'car runs over an enemy');
await q.keyboard.press('f');await q.waitForTimeout(500);
ok(await q.evaluate(()=>!__game.DR&&document.getElementById('carHint')!==null),'press F to get out');
await q.screenshot({path:'out/91-exit.png'});
}
console.log('ERRORS',JSON.stringify(errs));ok(errs.length===0,'no errors');
await b.close();process.exit(0);
