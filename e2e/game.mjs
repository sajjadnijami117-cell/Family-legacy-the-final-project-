import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('out',{recursive:true});
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport:{width:844,height:390} });
const p = await ctx.newPage(); const errs=[];
p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text()); });
await p.goto('http://localhost:4173/game/');
try { await p.waitForSelector('#title.on',{timeout:45000}); console.log('PASS title'); } catch(e){ console.log('FAIL title', errs.join('|')); process.exit(1); }
await p.click('#go'); await p.waitForTimeout(1200);
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.P.x=0;g.P.z=10;g.yaw=0;const b=g.bots[0];b.x=0.8;b.z=2;b.hp=100;b.alive=true;for(const o of g.bots.slice(1)){o.x=60;o.z=60}});
await p.waitForTimeout(800);
await p.screenshot({path:'out/5-aim.png'});
for(let i=0;i<8;i++){ await p.evaluate(()=>__game.fire()); await p.waitForTimeout(140); }
await p.screenshot({path:'out/6-fire.png'});
const r=await p.evaluate(()=>({hp:__game.bots[0].hp,alive:__game.bots[0].alive,kills:__game.S.kills,ammo:__game.S.ammo}));
console.log(JSON.stringify(r));
ok(r.hp<100||!r.alive,'bullet damages bot'); ok(r.ammo<30,'ammo used'); ok(r.kills>=1,'kill counted');
// bots shoot back + free AI
await p.evaluate(()=>{const g=__game;g.S.freeze=false;g.S.kills=0;g.S.hp=100;g.S.alive=true;for(const b of g.bots){b.alive=true;b.hp=100;b.x=g.P.x+8;b.z=g.P.z-6}});
await p.waitForTimeout(6000);
await p.screenshot({path:'out/7-bots.png'});
const q=await p.evaluate(()=>({hp:__game.S.hp,d:__game.S.deaths,alive:__game.S.alive}));
console.log('bots vs me',JSON.stringify(q)); ok(q.hp<100||q.d>0,'bots shoot player');
// reload + end match
await p.evaluate(()=>{const g=__game;g.S.hp=100;g.S.alive=true;g.S.reload=0;g.S.ammo=5;});
await p.keyboard.press('KeyR'); await p.waitForTimeout(2200);
ok((await p.evaluate(()=>__game.S.ammo))===30,'reload to 30');
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.S.kills=9;g.P.x=0;g.P.z=10;g.yaw=0;const b=g.bots[1];b.x=0.8;b.z=2;b.hp=1;b.alive=true;for(const o of g.bots){if(o!==b){o.x=60;o.z=60}}});
await p.waitForTimeout(700);
for(let i=0;i<4;i++){ await p.evaluate(()=>__game.fire()); await p.waitForTimeout(140); }
await p.waitForTimeout(300); await p.screenshot({path:'out/8-end.png'});
ok(await p.evaluate(()=>document.getElementById('end').classList.contains('on')),'match end screen');
await p.click('#again'); await p.waitForTimeout(300);
ok(await p.evaluate(()=>!__game.S.over&&__game.S.kills===0),'restart works');
console.log('ERRORS',JSON.stringify(errs)); ok(errs.length===0,'no errors');
await b.close(); process.exit(0);
