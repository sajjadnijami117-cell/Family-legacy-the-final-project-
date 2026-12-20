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
// ---- phase I: bots drive
{
for(const c of b.contexts())await c.close().catch(()=>{});
const q=await mk('BOTCAR');await q.click('#go');await q.waitForTimeout(1500);
await q.evaluate(()=>{const g=__game,c=g.CARS.find(c=>!c.police&&Math.abs(c.ry-1.57)<.01&&Math.abs(c.z)<4);window.__C=c;c.x=-14;c.z=0;c.ry=1.57;c.g.position.set(-14,g.groundY(-14,0),0);c.y=g.groundY(-14,0);
 const e=g.bots[0];e.alive=true;e.hp=100;e.x=-14;e.z=3;for(const o of g.bots.slice(1)){o.x=90;o.z=90}
 g.P.x=-60;g.P.z=60;g.P.y=g.groundY(-60,60);g.S.freeze=false;g.enterBotCar(e,c);e.dest=[60,0];e.dt=999;e.target=null;e.tt=999});
try{await q.waitForFunction(()=>window.__C.x>-4,null,{timeout:30000})}catch(e){}
const bd=await q.evaluate(()=>({x:window.__C.x,z:window.__C.z,v:window.__C.v,d:!!__game.bots[0].car}));console.log('botdrive',JSON.stringify(bd));
ok(bd.x>-4&&bd.d,'a bot drives a car');
await q.screenshot({path:'out/92-botcar.png'});
await q.evaluate(()=>{const g=__game,c=window.__C;g.S.hp=100;g.S.alive=true;g.S.armor=0;g.P.x=c.x+Math.sin(c.ry)*10;g.P.z=c.z+Math.cos(c.ry)*10;g.P.y=g.groundY(g.P.x,g.P.z);g.bots[0].dest=[c.x+60,0];g.bots[0].dt=999;c.v=11});
try{await q.waitForFunction(()=>__game.S.hp<100,null,{timeout:30000})}catch(e){}
ok(await q.evaluate(()=>__game.S.hp<100),'a bot car runs over the player');
await q.evaluate(()=>{const g=__game;g.S.hp=100;g.damage(g.bots[0],900,g.me)});await q.waitForTimeout(500);
ok(await q.evaluate(()=>!__game.bots[0].car&&!window.__C.driver),'driver killed: car is released');
}
{
const q=await mk('BOTWALK');await q.click('#go');await q.waitForTimeout(1500);
await q.evaluate(()=>{const g=__game,c=g.CARS.find(c=>!c.police&&Math.abs(c.ry-1.57)<.01&&Math.abs(c.z)<4);window.__C2=c;
 const e=g.bots[0];e.alive=true;e.hp=100;e.x=c.x+6;e.z=c.z+6;e.carCool=0;e.target=null;e.y=g.groundY(e.x,e.z);for(const o of g.bots.slice(1)){o.x=90;o.z=-90;o.carCool=99}
 g.P.x=-60;g.P.z=60;g.P.y=g.groundY(-60,60);g.S.freeze=false});
try{await q.waitForFunction(()=>__game.bots[0].car===window.__C2,null,{timeout:60000})}catch(e){}
ok(await q.evaluate(()=>__game.bots[0].car===window.__C2),'a bot walks to a free car and gets in on its own');
}
console.log('ERRORS',JSON.stringify(errs));ok(errs.length===0,'no errors');
await b.close();process.exit(0);
