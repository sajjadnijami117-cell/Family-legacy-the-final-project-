import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('out',{recursive:true});
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const errs=[]; const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
async function mk(name,tut=true,xp=300000){const ctx=await b.newContext({viewport:{width:844,height:390}});if(tut)await ctx.addInitScript(x=>{try{if(!localStorage.getItem('cd_save'))localStorage.setItem('cd_save',JSON.stringify({tut:true,xp:x}))}catch(e){}},xp);const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+' PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+' CONSOLE '+m.text())});
  await p.goto('http://localhost:4173/game/');await p.waitForSelector('#title.on',{timeout:45000});return p}
// ---- phase H2 (runs first, right after setup): touch controls - fire-drag aim, joystick + fire + look together, release/cancel (reason: new fire-drag aiming; real in-game handlers driven by synthetic multi-touch)
{const tp=await mk('TOUCH');await tp.click('#go');await tp.waitForFunction(()=>__game.playing,null,{timeout:30000}).catch(()=>{});
 await tp.evaluate(()=>{__game.land();document.body.classList.add('touch')});await tp.waitForTimeout(400);
 await tp.evaluate(()=>{window.T=(sel,type,id,x,y)=>{const el=document.querySelector(sel);const t=new Touch({identifier:id,target:el,clientX:x,clientY:y});el.dispatchEvent(new TouchEvent(type,{touches:type==='touchend'||type==='touchcancel'?[]:[t],targetTouches:[t],changedTouches:[t],bubbles:true,cancelable:true}))};
  window.C=id=>{const r=document.querySelector(id).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.width/2]};
  window.PP=()=>[__game.P.x,__game.P.z]});
 const st=()=>tp.evaluate(()=>({f:__game.S.firing,y:__game.yaw,p:window.PP(),am:__game.S.ammo}));
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const frames=n=>tp.evaluate(n=>new Promise(r=>{let i=0;const f=()=>{if(++i>=n)r();else requestAnimationFrame(f)};requestAnimationFrame(f)}),n);
 const until=(fn,arg)=>tp.waitForFunction(fn,arg,{timeout:10000,polling:100}).catch(()=>{});
 const a0=await st();
 // joystick (finger 1) pushed up, fire (finger 2) held, then dragged to aim
 await tp.evaluate(()=>{const[x,y,r]=C('#joy');T('#joy','touchstart',1,x,y);T('#joy','touchmove',1,x,y-r*.8);const[fx,fy]=C('#bFire');T('#bFire','touchstart',2,fx,fy)});
 await frames(3);
 const y0=(await st()).y;
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchmove',2,fx+40,fy);T('#bFire','touchmove',2,fx+80,fy)});
 await until(([am,x,z])=>__game.S.ammo<am&&Math.hypot(__game.P.x-x,__game.P.z-z)>0.3,[a0.am,a0.p[0],a0.p[1]]);
 const a1=await st();
 ok(a1.f===true,'touch: Fire stays on while the finger is dragged');
 ok(a1.am<a0.am,'touch: bullets are really fired while dragging (ammo '+a0.am+' -> '+a1.am+')');
 ok(Math.abs(a1.y-y0)>1e-4,'touch: dragging on the Fire button turns the camera');
 ok(dist(a1.p,a0.p)>0.3,'touch: joystick keeps moving the player while Fire is held and dragged');
 const dFire=a1.y-y0;
 // another finger moving over Fire must not aim
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchmove',99,fx+200,fy)});
 ok(Math.abs((await st()).y-a1.y)<1e-9,'touch: a different finger id does not aim through Fire');
 // third finger: camera look on empty canvas, equal sensitivity for the same distance
 const y1=(await st()).y;
 await tp.evaluate(()=>{T('canvas','touchstart',3,420,150);T('canvas','touchmove',3,500,150)});
 const a2=await st();
 await until(([am,x,z])=>__game.S.ammo<am&&Math.hypot(__game.P.x-x,__game.P.z-z)>0.3,[a2.am,a2.p[0],a2.p[1]]);
 const a3=await st();
 ok(Math.abs((a2.y-y1)-dFire)<1e-6,'touch: Fire-drag and canvas look use the same sensitivity for the same distance');
 ok(a3.f===true&&a3.am<a2.am&&dist(a3.p,a2.p)>0.3,'touch: with the camera finger down, Fire still shoots (ammo '+a2.am+' -> '+a3.am+') and the joystick still moves the player ('+dist(a3.p,a2.p).toFixed(2)+' m)');
 await tp.evaluate(()=>{T('canvas','touchend',3,500,150)});
 // second finger on Fire is ignored, first one owns it
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchstart',5,fx,fy);T('#bFire','touchend',5,fx,fy)});
 ok((await st()).f===true,'touch: a second finger lifting off Fire does not stop shooting');
 // release Fire: shooting stops, joystick keeps going
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchend',2,fx+80,fy)});
 const b0=await st();await until(([x,z])=>Math.hypot(__game.P.x-x,__game.P.z-z)>0.2,[b0.p[0],b0.p[1]]);const b1=await st();
 ok(b0.f===false,'touch: releasing Fire stops shooting');
 ok(dist(b1.p,b0.p)>0.2,'touch: joystick still moves after Fire is released');
 const yb=b1.y;
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchmove',2,fx+300,fy)});
 ok(Math.abs((await st()).y-yb)<1e-9,'touch: no aiming after Fire is released (no stuck aim)');
 // joystick release stops movement
 await tp.evaluate(()=>{const[x,y]=C('#joy');T('#joy','touchend',1,x,y)});
 await frames(4);const c0=await st();await frames(8);const c1=await st();
 ok(dist(c1.p,c0.p)<0.05,'touch: releasing the joystick stops movement');
 // cancel
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchstart',7,fx,fy)});
 ok((await st()).f===true,'touch: Fire starts again');
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchcancel',7,fx,fy)});
 ok((await st()).f===false,'touch: touchcancel stops shooting (no stuck fire)');
 await tp.evaluate(()=>{const[x,y,r]=C('#joy');T('#joy','touchstart',8,x,y);T('#joy','touchmove',8,x,y-r*.8)});
 await frames(4);
 await tp.evaluate(()=>{const[x,y]=C('#joy');T('#joy','touchcancel',8,x,y)});
 await frames(4);const d0=await st();await frames(8);const d1=await st();
 ok(dist(d1.p,d0.p)<0.05,'touch: joystick touchcancel stops movement');
 // hidden page releases fire
 await tp.evaluate(()=>{const[fx,fy]=C('#bFire');T('#bFire','touchstart',9,fx,fy)});
 await tp.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});
 ok((await st()).f===false,'touch: hiding the page releases Fire');
 await tp.evaluate(()=>{delete document.hidden;const[fx,fy]=C('#bFire');T('#bFire','touchend',9,fx,fy)});
 // desktop mouse drag still turns the camera and does not shoot
 const ym=(await st()).y;
 await tp.mouse.move(420,150);await tp.mouse.down();await tp.mouse.move(470,150,{steps:5});await tp.mouse.up();
 const dm=await st();
 ok(Math.abs(dm.y-ym)>1e-4,'desktop: mouse drag still turns the camera');
 ok(dm.f===false,'desktop: mouse drag does not fire without pointer lock');
 await tp.context().close();
}
// ---- offline deathmatch weapons
let p=await mk('DM'); await p.click('#go'); await p.waitForTimeout(1000);
ok(await p.evaluate(()=>__game.S.w==='rifle'&&!__game.BR),'DM starts with rifle');
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.P.vy=0;g.yaw=0;g.bots[0].x=0.8;g.bots[0].z=2;for(const o of g.bots.slice(1)){o.x=60;o.z=60}});
await p.keyboard.press('Digit1'); await p.waitForTimeout(900);
ok(await p.evaluate(()=>__game.S.w==='pistol'),'switch to pistol');
let pst;for(let i=0;i<12;i++){await p.evaluate(()=>{const g=__game;g.bots[0].y=0;g.bots[0].x=.8;g.bots[0].z=2;g.bots[0].hp=100;g.S.hp=100;g.S.alive=true;g.S.reload=0;g.S.fireT=0;g.fire()}); await p.waitForTimeout(600);
 pst=await p.evaluate(()=>({hp:__game.bots[0].hp,a:__game.S.alive,am:__game.S.ammo,py:__game.P.y,yaw:__game.yaw}));if(pst.hp<100)break}
console.log('pistol hp',JSON.stringify(pst));
ok(pst.hp<=82,'pistol damage 18');
// ---- phase B: fist, grenade, crouch, scope
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.P.vy=0;g.yaw=0;g.bots[0].x=0.8;g.bots[0].z=8.6;g.bots[0].hp=100;for(const o of g.bots.slice(1)){o.x=60;o.z=60}});
await p.keyboard.press('Digit5'); await p.waitForTimeout(900);
ok(await p.evaluate(()=>__game.S.w==='fist'),'switch to fist');
await p.evaluate(()=>{__game.S.fireT=0;__game.fire()}); await p.waitForTimeout(300);
ok(await p.evaluate(()=>__game.bots[0].hp)===75,'fist damage 25');
await p.evaluate(()=>{const g=__game;g.bots[0].hp=100;g.bots[0].x=0.8;g.bots[0].z=2});
await p.evaluate(()=>{__game.S.fireT=0;__game.fire()}); await p.waitForTimeout(300);
ok(await p.evaluate(()=>__game.bots[0].hp)===100,'fist has short reach');
await p.evaluate(()=>{const g=__game;g.bots[0].x=-20;g.bots[0].z=-20;g.bots[0].hp=100;g.S.gren=2;for(const o of g.bots)o.gren=0;g.throwGren()});
const g1=await p.evaluate(()=>({n:__game.gl.length,g:__game.S.gren})); ok(g1.n===1&&g1.g===1,'grenade thrown');
await p.evaluate(()=>{const g=__game,b=g.bots[0],q=g.gl[0];q.x=b.x;q.z=b.z;q.y=.3;q.vx=q.vy=q.vz=0;q.t=.1});
await p.waitForTimeout(2500);
const gb=await p.evaluate(()=>({hp:__game.bots[0].hp,alive:__game.bots[0].alive,n:__game.gl.length}));console.log('boom',JSON.stringify(gb));
ok(gb.n===0&&(!gb.alive||gb.hp<=10),'grenade explodes and kills');
await p.keyboard.press('KeyC');
try{await p.waitForFunction(()=>__game.P.cr>.9,null,{timeout:12000})}catch(e){}
ok(await p.evaluate(()=>__game.P.cr>.9),'crouch');
await p.evaluate(()=>{const g=__game;g.S.inv.sniper={ammo:5,reserve:10};g.setADS(false)});
await p.keyboard.press('Digit4'); await p.waitForTimeout(600);
await p.evaluate(()=>__game.setADS(true));
try{await p.waitForFunction(()=>__game.P.adsT>.9,null,{timeout:12000})}catch(e){}
await p.waitForTimeout(500);
const sc=await p.evaluate(()=>({fov:__game.camera.fov,disp:getComputedStyle(document.getElementById('scope')).display,vis:__game.P.adsT}));console.log('scope',JSON.stringify(sc));
ok(sc.fov<25&&sc.disp==='block','sniper scope zoom + overlay');
await p.screenshot({path:'out/09-scope.png'});
await p.evaluate(()=>{__game.setADS(false);__game.toggleCrouch()});
// ---- phase C: big map, hills, tower
const hh2=await p.evaluate(()=>{const g=__game;const h=g.groundY(-62,-50);const t=g.terrainT(-100,1.5,-50,1,0,0,100);const gy=g.groundY(-30,-72),f0=g.floorAt(-30,-72,gy),f1=g.floorAt(-30,-72,gy+5);return {h,t,f0,f1}});
console.log('terrain',JSON.stringify(hh2));
ok(hh2.h>5,'hill height '+hh2.h.toFixed(1)); ok(hh2.t<60,'hill blocks bullets t='+hh2.t.toFixed(1)); ok(hh2.f1-hh2.f0>3.5&&hh2.f0<.5,'tower deck only reachable from above/ramp');
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.P.x=-62;g.P.z=-40;g.P.y=20;g.yaw=0;g.pitch=.2});
await p.waitForFunction(()=>{const g=__game;return g.P.y-g.groundY(g.P.x,g.P.z)<.2},null,{timeout:30000}).catch(()=>{});await p.waitForTimeout(300);
const onh=await p.evaluate(()=>({y:__game.P.y,g:__game.groundY(__game.P.x,__game.P.z)}));ok(Math.abs(onh.y-onh.g)<.2&&onh.y>2,'player stands on hill y='+onh.y.toFixed(1));
await p.screenshot({path:'out/20-hill.png'});
await p.evaluate(()=>{const g=__game;g.P.x=-30;g.P.z=-72;g.P.y=14;g.yaw=1.2});
await p.waitForTimeout(2500);
const tw=await p.evaluate(()=>({y:__game.P.y,g:__game.groundY(-30,-72)}));ok(tw.y-tw.g>3.8,'player lands on tower deck +'+(tw.y-tw.g).toFixed(1));
await p.screenshot({path:'out/21-tower.png'});
await p.evaluate(()=>{const g=__game;g.P.x=40;g.P.z=10;g.P.y=1;g.yaw=2.4});await p.waitForTimeout(1500);
await p.screenshot({path:'out/22-containers.png'});
await p.evaluate(()=>{const g=__game;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.P.vy=0;g.yaw=0;g.S.freeze=false});
// ---- phase D: characters & guns
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.P.vy=0;g.yaw=0;g.S.inv.sniper={ammo:5,reserve:10};g.S.inv.shotgun={ammo:6,reserve:12};
 g.bots.forEach((b,i)=>{b.x=-9+i*3;b.z=10-9-(i%2)*3;b.y=g.groundY(b.x,b.z);b.hp=100;b.alive=true;b.g.rotation.x=0})});
await p.keyboard.press('Digit2');await p.waitForTimeout(1200);
await p.screenshot({path:'out/30-chars.png'});
for(const [k,w] of [['Digit1','pistol'],['Digit3','shotgun'],['Digit4','sniper']]){await p.keyboard.press(k);await p.waitForTimeout(900);
  ok(await p.evaluate(w=>__game.S.w===w,w),'gun '+w);await p.screenshot({path:'out/31-gun-'+w+'.png'})}
const gm=await p.evaluate(()=>{const u=__game.scene.children.filter(o=>o.userData&&o.userData.setGun).map(o=>o.userData.w);return u});console.log('guns',JSON.stringify(gm));
ok(gm.length>=8,'characters built ('+gm.length+')');
await p.keyboard.press('Digit2');await p.evaluate(()=>{__game.S.freeze=false});
// ---- phase E: shop and settings
{const sp=await mk('S');await sp.evaluate(()=>{__game.SV.coins=500});
 await sp.screenshot({path:'out/40-title.png'});
 await sp.click('#shopBtn');await sp.click('.it[data-k="shirt"][data-i="1"]');await sp.click('.it[data-k="chute"][data-i="2"]');
 const sh=await sp.evaluate(()=>({c:__game.SV.coins,n:__game.SV.own.shirt.length,eq:__game.SV.eq.shirt,ch:__game.SV.eq.chute}));console.log('shop',JSON.stringify(sh));
 ok(sh.c===400&&sh.n===2&&sh.eq==='#2e86c1'&&sh.ch==='#2e86c1','shop buys and equips');
 await sp.screenshot({path:'out/41-shop.png'});await sp.click('#shopx');
 await sp.click('#setBtn');await sp.check('#sLeft');await sp.screenshot({path:'out/42-set.png'});
 ok(await sp.evaluate(()=>document.getElementById('joy').style.right!==''&&__game.SV.lefty),'left-hand mode');
 await sp.fill('#sSens','150');ok(await sp.evaluate(()=>Math.abs(__game.SV.sens-1.5)<.01),'sensitivity setting');
 await sp.context().close()}
// ---- offline battle royale
p=await mk('BR'); await p.click('#goBR'); await p.waitForTimeout(1200);
const st=await p.evaluate(()=>({br:__game.BR,w:__game.S.w,loot:__game.loot.length,vis:__game.loot.filter(l=>l.on).length}));
console.log(JSON.stringify(st)); ok(st.br&&st.w==='pistol'&&st.loot===40,'BR started: pistol + 24 loot');
const dr=await p.evaluate(()=>({d:__game.P.drop,y:__game.P.y,nb:__game.activeBots().length}));console.log('drop',JSON.stringify(dr));
ok(dr.d&&dr.y>50,'parachute drop starts high');ok(dr.nb===15,'BR has 15 bots');
await p.evaluate(()=>{__game.P.y=8});try{await p.waitForFunction(()=>!__game.P.drop,null,{timeout:15000})}catch(e){}
ok(await p.evaluate(()=>!__game.P.drop&&__game.P.y<__game.groundY(__game.P.x,__game.P.z)+6),'lands on ground');
// ---- HUD v2 checks
await p.screenshot({path:'out/10-hud.png'});
const mm=await p.evaluate(()=>{const c=document.getElementById('mm');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=16)if(d[i+3]>0&&(d[i]>150||d[i+1]>120))n++;return n});
ok(mm>200,'minimap drawn ('+mm+')');
const wt=await p.evaluate(()=>document.getElementById('wammo').textContent+'|'+document.getElementById('wname').textContent+'|'+document.querySelectorAll('.ws').length);
console.log('wpanel',wt); ok(wt.split('|')[2]==='2'&&wt.length>6,'weapon panel shows pistol+fist slots');
ok(await p.evaluate(()=>document.getElementById('badge').textContent.length>3),'badge text');
await p.evaluate(()=>{const g=__game;g.toggleFull()});await p.waitForTimeout(700);
ok(await p.evaluate(()=>document.getElementById('fmapw').classList.contains('on')),'full map opens');
const fmPx=await p.evaluate(()=>{const c=document.getElementById('fmap');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=40)if(d[i+3]>0)n++;return n});ok(fmPx>5000,'full map drawn ('+fmPx+')');
await p.screenshot({path:'out/50-fullmap.png'});await p.evaluate(()=>__game.toggleFull());
ok(await p.evaluate(()=>!document.getElementById('fmapw').classList.contains('on')),'full map closes');
const lang=await p.evaluate(()=>document.body.innerText);ok(!/[\u0980-\u09FF]/.test(lang),'no Bengali text on screen');
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.S.hp=50;g.S.med=2});
await p.keyboard.press('KeyH'); try{await p.waitForFunction(()=>__game.S.med===1,null,{timeout:12000})}catch(e){}
const hh=await p.evaluate(()=>({hp:__game.S.hp,med:__game.S.med})); console.log('heal',JSON.stringify(hh)); ok(hh.hp>=95&&hh.med===1,'heal works');
await p.evaluate(()=>{const g=__game;g.S.armor=50;g.S.hp=100;g.damage(g.me,20,{id:'x',name:'t',kills:0,x:10,z:10})});
const ah=await p.evaluate(()=>({hp:__game.S.hp,ar:__game.S.armor})); console.log('armor',JSON.stringify(ah)); ok(ah.hp>=87&&ah.hp<=93&&ah.ar<50,'armor absorbs damage');
await p.screenshot({path:'out/10b-hud-hit.png'});
// teleport onto a shotgun
await p.evaluate(()=>{const g=__game;const L=g.loot.find(l=>l.t==='shotgun'&&l.on);window.__SL=L;g.S.freeze=true;g.P.x=L.x;g.P.z=L.z});
await p.waitForTimeout(500);
ok(await p.evaluate(()=>__game.S.w==='shotgun'&&!window.__SL.on),'picked up shotgun');
await p.screenshot({path:'out/11-br-loot.png'});
// shotgun close range kills? place bot 4m ahead
await p.evaluate(()=>{const g=__game;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.P.vy=0;g.yaw=0;g.bots[0].x=0.8;g.bots[0].z=6;g.bots[0].hp=100;for(const o of g.bots.slice(1)){o.x=60;o.z=60}});
await p.waitForTimeout(900);
let sh;for(let i=0;i<8;i++){await p.evaluate(()=>{const g=__game,e=g.bots[0];e.carCool=999;if(e.car)g.leaveBotCar(e);e.x=0.8;e.z=6;g.P.x=0;g.P.z=10;g.yaw=0;g.S.fireT=0;g.S.reload=0;g.S.ammo=6;g.fire()}); await p.waitForTimeout(350);
 sh=await p.evaluate(()=>({hp:__game.bots[0].hp,alive:__game.bots[0].alive}));if(sh.hp<85||!sh.alive)break}
console.log('shotgun',JSON.stringify(sh)); ok(sh.hp<85||!sh.alive,'shotgun heavy damage close');
// zone damage: fast-forward clock, stand outside
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.setZone(200);g.P.x=60;g.P.z=0;g.S.hp=100;});
await p.waitForTimeout(3500);
const hz=await p.evaluate(()=>({hp:__game.S.hp,r:__game.zoneR})); console.log('zone',JSON.stringify(hz)); ok(hz.hp<100&&hz.r<=13,'zone shrinks and damages outside');
// zone radius small only after time; verify zone shrinks by running BR clock
await p.screenshot({path:'out/12-br.png'});
ok(true,'br screenshot');
// ---- online battle royale
const A=await mk('A'),B=await mk('B'); const code=String(Math.floor(100000+Math.random()*899999)).slice(0,5);
async function join(pg,name){await pg.click('#goOnline');await pg.selectOption('#omode','br');await pg.fill('#oname',name);await pg.fill('#ocode',code);await pg.click('#ojoin');
  try{await pg.waitForFunction(()=>window.__game&&__game.playing&&__game.ONLINE,null,{timeout:30000});return true}catch(e){console.log('joinmsg',await pg.textContent('#omsg'));return false}}
ok(await join(A,'Ann'),'A joined BR'); ok(await join(B,'Bob'),'B joined BR'); await A.waitForTimeout(2500);await A.evaluate(()=>__game.land());await B.evaluate(()=>__game.land());await A.waitForTimeout(1200);
ok(await A.evaluate(()=>__game.BR&&__game.loot.length===40),'A BR loot');
const same=await Promise.all([A,B].map(x=>x.evaluate(()=>__game.loot.map(l=>l.t+Math.round(l.x)).join(','))));
ok(same[0]===same[1],'loot layout identical on both');
await A.evaluate(()=>{__game.S.gren=2;__game.S.fireT=0;__game.throwGren()});
try{await B.waitForFunction(()=>__game.gl.length>=1||false,null,{timeout:8000})}catch(e){}
ok(await B.evaluate(()=>__game.gl.length>=1),'B sees A grenade');
await A.waitForTimeout(4000);
// A picks a med loot; B should see it gone
const idx=await A.evaluate(()=>{const g=__game;const L=g.loot.find(l=>l.t==='rifle');g.P.x=L.x;g.P.z=L.z;return L.id});
try{await B.waitForFunction(i=>!__game.loot.find(l=>l.id===i).on,idx,{timeout:12000})}catch(e){}
ok(await B.evaluate(i=>!__game.loot.find(l=>l.id===i).on,idx),'pickup synced to B');
await A.evaluate(()=>{__game.S.inv.sniper={ammo:5,reserve:10}});await A.keyboard.press('Digit4');
try{await B.waitForFunction(()=>[...__game.remotes.values()].some(r=>r.g.userData.w==='sniper'),null,{timeout:12000})}catch(e){}
ok(await B.evaluate(()=>[...__game.remotes.values()].some(r=>r.g.userData.w==='sniper')),'B sees A sniper model');
await A.keyboard.press('Digit2');await A.waitForTimeout(1500);
// A kills B (A has rifle now)
await A.evaluate(()=>{const g=__game;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.P.vy=0;g.yaw=0}); await B.evaluate(()=>{const g=__game;g.P.x=0.8;g.P.z=2;g.P.y=g.groundY(0.8,2);g.P.vy=0;g.P.vx=g.P.vz=0});
await A.waitForTimeout(3500);
for(let i=0;i<90;i++){await A.evaluate(()=>__game.fire());await A.waitForTimeout(300);if(await B.evaluate(()=>!__game.S.alive))break}
await A.waitForTimeout(2500);
console.log('dbg A',JSON.stringify(await A.evaluate(()=>({w:__game.S.w,ammo:__game.S.ammo,res:__game.S.reserve,hp:__game.S.hp,x:__game.P.x,z:__game.P.z,r:[...__game.remotes.values()].map(r=>[r.x,r.z,r.alive])}))));console.log('dbg B',JSON.stringify(await B.evaluate(()=>({hp:__game.S.hp,alive:__game.S.alive,x:__game.P.x,z:__game.P.z,r:[...__game.remotes.values()].map(r=>[r.x,r.z,r.alive])}))));
try{await A.waitForFunction(()=>__game.S.over,null,{timeout:30000})}catch(e){}
try{await B.waitForFunction(()=>__game.S.over,null,{timeout:20000})}catch(e){}
const ea=await A.evaluate(()=>({over:__game.S.over,t:document.getElementById('endt').textContent}));
const eb=await B.evaluate(()=>({over:__game.S.over,t:document.getElementById('endt').textContent}));
console.log('A',JSON.stringify(ea),'B',JSON.stringify(eb));
ok(ea.over&&ea.t.includes('champion'),'A wins BR'); ok(eb.over,'B sees match over');
await A.screenshot({path:'out/13-br-end.png'});
// ---- phase F: tutorial, pause, difficulty, smart bots, scoreboard
{
for(const c of b.contexts())await c.close().catch(()=>{});
let q=await mk('TUT',false); await q.click('#go'); await q.waitForTimeout(800);
ok(await q.evaluate(()=>document.getElementById('tut').classList.contains('on')&&__game.paused),'tutorial shows on first play and pauses');
await q.screenshot({path:'out/50-tutorial.png'});
await q.click('#tutok'); await q.waitForTimeout(300);
ok(await q.evaluate(()=>!document.getElementById('tut').classList.contains('on')&&!__game.paused&&__game.SV.tut===true),'tutorial dismissed and remembered');
await q.evaluate(()=>__game.setPause(true)); await q.waitForTimeout(300);
const pz=await q.evaluate(()=>({p:__game.paused,on:document.getElementById('pause').classList.contains('on'),x:__game.bots[0].x,z:__game.bots[0].z}));
await q.screenshot({path:'out/51-pause.png'});
await q.waitForTimeout(1200);
const pz2=await q.evaluate(()=>({x:__game.bots[0].x,z:__game.bots[0].z}));
ok(pz.p&&pz.on&&pz.x===pz2.x&&pz.z===pz2.z,'pause menu freezes the game');
await q.click('#resume'); await q.waitForTimeout(300);
ok(await q.evaluate(()=>!__game.paused),'resume works');
await q.evaluate(()=>{__game.S.freeze=false;__game.S.alive=true;const g=__game;g.P.x=0;g.P.z=0;g.P.y=g.groundY(0,0);g.S.hp=100;g.S.freeze=true;const b0=g.bots[0];b0.x=-15;b0.z=0;b0.y=g.groundY(-15,0);b0.alive=true;b0.gren=1;b0.grT=0;g.botGren(b0,g.me,15);g.S.freeze=false;for(const o of g.bots.slice(1)){o.x=90;o.z=90}});
try{await q.waitForFunction(()=>__game.gl.length===0,null,{timeout:25000})}catch(e){}
await q.waitForTimeout(300);
const gr=await q.evaluate(()=>({hp:__game.S.hp,n:__game.gl.length,g:__game.bots[0].gren}));console.log('botgren',JSON.stringify(gr));
ok(gr.g===0&&gr.n===0,'bot throws a grenade and it explodes');
await q.evaluate(()=>{const g=__game;g.S.freeze=true;g.S.hp=100;g.P.x=0;g.P.z=0;g.P.y=g.groundY(0,0);const b=g.bots[0];b.alive=true;b.hp=30;b.med=1;b.target=null;b.wp='pistol';b.x=50;b.z=-50;b.heal=0;g.S.freeze=false;for(const o of g.bots.slice(1)){o.x=-90;o.z=90}});
try{await q.waitForFunction(()=>__game.bots[0].med===0,null,{timeout:25000})}catch(e){}
await q.waitForTimeout(300);
const he=await q.evaluate(()=>({hp:__game.bots[0].hp,med:__game.bots[0].med}));console.log('botheal',JSON.stringify(he));
ok(he.hp>=60&&he.med===0,'bot heals itself with a medkit');
await q.evaluate(()=>__game.endMatch());await q.waitForTimeout(500);
const sb=await q.evaluate(()=>({rows:document.querySelectorAll('#sb tr').length,me:!!document.querySelector('#sb tr.me'),txt:document.getElementById('end').innerText}));console.log('scoreboard',JSON.stringify(sb));
ok(sb.rows>=3&&sb.me&&!/[\u0980-\u09FF]/.test(sb.txt),'end scoreboard shows players');
await q.screenshot({path:'out/52-scoreboard.png'});
const lx=await q.evaluate(()=>({xp:__game.SV.xp,t:document.getElementById('endb').innerText}));console.log('xpend',JSON.stringify(lx));
ok(lx.xp>0&&/XP/.test(lx.t),'match end shows XP');
const lv=await q.evaluate(()=>{const g=__game,c=g.SV.coins,a=g.lvInfo(g.SV.xp).L;g.gainXP(1000);return{a,b:g.lvInfo(g.SV.xp).L,dc:g.SV.coins-c}});console.log('lvl',JSON.stringify(lv));
ok(lv.b>lv.a&&lv.dc>0,'level up gives coins');

let r=await mk('DIFF');await r.evaluate(()=>{__game.SV.xp=0});await r.click('#setBtn');ok(await r.evaluate(()=>document.querySelector('#sDiff option[value=hard]').disabled),'Hard locked below level 5');await r.click('#setx');await r.evaluate(()=>{__game.SV.xp=5000});await r.click('#setBtn');await r.selectOption('#sDiff','hard');
ok(await r.evaluate(()=>__game.SV.diff==='hard'),'difficulty setting saved');
await r.screenshot({path:'out/53-settings.png'});
await r.click('#setx');await r.click('#goBR');await r.waitForTimeout(800);
await r.evaluate(()=>{const g=__game;g.land();g.S.freeze=true;g.P.x=0;g.P.z=0;g.P.y=g.groundY(0,0);const b=g.bots[0];const L=g.loot.find(l=>l.t==='rifle');L.on=true;L.m.visible=true;b.alive=true;b.wp='pistol';b.target=null;b.x=L.x+12;b.z=L.z;b.y=g.groundY(b.x,b.z);b.lt=L;b.tt=5;b.carCool=999;for(const o of g.bots.slice(1)){o.x=-90;o.z=90}g.S.freeze=false;window.__L=L});
try{await r.waitForFunction(()=>__game.bots[0].wp==='rifle',null,{timeout:60000})}catch(e){}
const lt=await r.evaluate(()=>({wp:__game.bots[0].wp,on:window.__L.on}));console.log('botloot',JSON.stringify(lt));
ok(lt.wp==='rifle'&&!lt.on,'bot walks to a crate and picks up a better weapon');
await r.evaluate(()=>__game.endMatch(5));await r.waitForTimeout(400);
ok(await r.evaluate(()=>document.querySelectorAll('#sb tr').length>=3),'BR scoreboard shows');
await r.screenshot({path:'out/54-br-score.png'});
}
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
try{await q.waitForFunction(()=>__game.bots[0].hp<100,null,{timeout:15000})}catch(e){}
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
try{await q.waitForFunction(()=>!!__game.bots[0].car,null,{timeout:60000})}catch(e){}
console.log('walkcar',JSON.stringify(await q.evaluate(()=>{const e=__game.bots[0];return{car:!!e.car,same:e.car===window.__C2,gc:!!e.goCar,cc:e.carCool,tg:!!e.target,hp:e.hp,al:e.alive,x:e.x,z:e.z}})));
ok(await q.evaluate(()=>!!__game.bots[0].car),'a bot walks to a free car and gets in on its own');
}
// ---- phase J: 100 levels, level-based bots, shop upgrades and cars
{
for(const c of b.contexts())await c.close().catch(()=>{});
const q=await mk('LVL',true,0);await q.waitForTimeout(500);
const lv=await q.evaluate(()=>({a:__game.lvInfo(45).L,b:__game.lvInfo(46).L,c:__game.lvInfo(1e9).L}));console.log('lvl',JSON.stringify(lv));
ok(lv.a===1&&lv.b===2&&lv.c===100,'level curve: easy start, 100 levels');
await q.click('#go');await q.waitForTimeout(1200);
ok(await q.evaluate(()=>__game.bots.filter(x=>x.on).length)===3,'level 1 Deathmatch has only 3 bots');
await q.evaluate(()=>{const g=__game;g.SV.coins=6000;g.SV.xp=300000;});
const q2=await mk('SHOP2');await q2.evaluate(()=>{__game.SV.coins=6000});
await q2.click('#shopBtn');await q2.click('.it[data-k="wu"][data-i="3"]');await q2.click('.it[data-k="car"][data-i="1"]');
const sh=await q2.evaluate(()=>({d:__game.W.rifle.dmg,n:__game.W.rifle.n,eq:__game.SV.eq.car,c:__game.SV.coins}));console.log('shop',JSON.stringify(sh));
ok(sh.d===28&&sh.n==='Rifle II'&&sh.eq==='sport'&&sh.c===6000-200-800,'buy rifle upgrade and a car');
await q2.screenshot({path:'out/95-shop2.png'});
await q2.click('#shopx');await q2.click('#go');await q2.waitForTimeout(1500);
const mc=await q2.evaluate(()=>{const g=__game,c=g.MYCAR;return c?{id:c.id,mine:c.mine,d:Math.hypot(c.x-g.P.x,c.z-g.P.z)}:null});console.log('mycar',JSON.stringify(mc));
ok(mc&&mc.id==='sport'&&mc.d<12,'your bought car waits near you at the match start');
await q2.evaluate(()=>{const g=__game,c=g.MYCAR;g.P.x=c.x+2.5;g.P.z=c.z;g.P.y=g.groundY(g.P.x,g.P.z)});await q2.waitForTimeout(800);
await q2.keyboard.press('f');await q2.waitForTimeout(600);
ok(await q2.evaluate(()=>__game.DR&&__game.DR.spec&&__game.DR.spec.maxV===25),'you can drive the bought car');
await q2.screenshot({path:'out/96-mycar.png'});
}
// ---- phase K: boats
{
for(const c of b.contexts())await c.close().catch(()=>{});
const q=await mk('BOAT');await q.evaluate(()=>{__game.SV.coins=6000});
await q.click('#shopBtn');await q.click('.it[data-k="boat"][data-i="2"]');
const bs=await q.evaluate(()=>({eq:__game.SV.eq.boat,c:__game.SV.coins}));console.log('boatshop',JSON.stringify(bs));
ok(bs.eq==='speed'&&bs.c===6000-1800,'buy a speedboat in the shop');
await q.screenshot({path:'out/97-shop-boat.png'});
await q.click('#shopx');await q.click('#go');await q.waitForTimeout(1500);
const mb=await q.evaluate(()=>{const g=__game,c=g.MYBOAT;return c?{id:c.id,x:c.x,z:c.z,w:g.groundY(c.x,c.z)}:null});console.log('myboat',JSON.stringify(mb));
ok(mb&&mb.id==='speed'&&mb.w<-.8,'your boat is moored at the dock, on water');
await q.evaluate(()=>{const g=__game;g.P.x=103;g.P.z=1.5;g.P.y=g.groundY(103,1.5)});await q.waitForTimeout(800);
await q.keyboard.press('f');await q.waitForTimeout(600);
ok(await q.evaluate(()=>!!(__game.DR&&__game.DR.boat)),'F gets you into the boat');
await q.keyboard.down('w');
await q.waitForFunction(()=>__game.DR&&__game.DR.x>125,null,{timeout:30000}).catch(()=>{});
await q.screenshot({path:'out/98-boat.png'});
const sail=await q.evaluate(()=>{const g=__game,c=g.DR;return c?{x:c.x,z:c.z,w:g.groundY(c.x,c.z),px:g.P.x,py:g.P.y}:null});console.log('sail',JSON.stringify(sail));
ok(sail&&sail.x>125&&sail.w<-.8&&Math.abs(sail.px-sail.x)<1,'the boat sails out to sea');
await q.keyboard.up('w');
await q.evaluate(()=>{const c=__game.DR;c.x=-100;c.z=100;c.v=0});
await q.keyboard.down('w');await q.waitForTimeout(3000);await q.keyboard.up('w');
ok(await q.evaluate(()=>{const g=__game,c=g.DR;return !!c&&g.groundY(c.x,c.z)<-.8}),'the boat cannot sail onto land');
await q.keyboard.press('f');await q.waitForTimeout(600);
const ex=await q.evaluate(()=>{const g=__game;return{dr:!!g.DR,d:Math.hypot(g.P.x,g.P.z),y:g.P.y}});console.log('exit',JSON.stringify(ex));
ok(!ex.dr&&ex.d<105&&ex.y>-1,'leaving the boat puts you on shore');
}
// ---- phase L: helicopter
{
for(const c of b.contexts())await c.close().catch(()=>{});
const q=await mk('HELI');await q.evaluate(()=>{__game.SV.coins=6000});
await q.click('#shopBtn');await q.click('.it[data-k="heli"][data-i="1"]');
const hs=await q.evaluate(()=>({eq:__game.SV.eq.heli,c:__game.SV.coins}));console.log('helishop',JSON.stringify(hs));
ok(hs.eq==='scout'&&hs.c===6000-2500,'buy a helicopter in the shop');
await q.screenshot({path:'out/99-shop-heli.png'});
await q.click('#shopx');await q.click('#go');await q.waitForTimeout(1500);
const mh=await q.evaluate(()=>{const g=__game,c=g.MYHELI;return c?{id:c.id,x:c.x,z:c.z,pad:g.PAD,gy:g.groundY(c.x,c.z),y:c.y}:null});console.log('myheli',JSON.stringify(mh));
ok(mh&&mh.id==='scout'&&Math.abs(mh.y-mh.gy)<.5,'your helicopter waits on the helipad');
await q.evaluate(()=>{const g=__game,c=g.MYHELI;g.P.x=c.x+3;g.P.z=c.z;g.P.y=g.groundY(c.x+3,c.z)});await q.waitForTimeout(800);
await q.keyboard.press('f');await q.waitForTimeout(600);
ok(await q.evaluate(()=>!!(__game.DR&&__game.DR.heli)),'F gets you into the helicopter');
await q.keyboard.down('Space');
await q.waitForFunction(()=>__game.DR&&__game.DR.y-__game.groundY(__game.DR.x,__game.DR.z)>9,null,{timeout:30000}).catch(()=>{});
await q.keyboard.up('Space');
await q.keyboard.down('w');await q.waitForTimeout(3500);await q.keyboard.up('w');
await q.screenshot({path:'out/100-heli.png'});
const fl=await q.evaluate(()=>{const g=__game,c=g.DR;return c?{alt:c.y-g.groundY(c.x,c.z),d:Math.hypot(c.x-g.PAD[0],c.z-g.PAD[1]),py:g.P.y,cy:c.y}:null});console.log('fly',JSON.stringify(fl));
ok(fl&&fl.alt>6&&fl.d>10&&Math.abs(fl.py-fl.cy)<.5,'the helicopter climbs and flies');
await q.keyboard.press('f');await q.waitForTimeout(500);
ok(await q.evaluate(()=>!!__game.DR),'you cannot exit in the air');
await q.evaluate(()=>{const g=__game,c=g.DR;c.v=0;c.x=g.PAD[0]+8;c.z=g.PAD[1]-8});
await q.keyboard.press('c');
await q.waitForFunction(()=>__game.DR&&__game.DR.y-__game.groundY(__game.DR.x,__game.DR.z)<1,null,{timeout:30000}).catch(()=>{});
await q.keyboard.press('f');await q.waitForTimeout(700);
const ld=await q.evaluate(()=>{const g=__game;return{dr:!!g.DR,y:g.P.y,gy:g.groundY(g.P.x,g.P.z)}});console.log('land',JSON.stringify(ld));
ok(!ld.dr&&Math.abs(ld.y-ld.gy)<1.5,'land and get out');
}
// ---- phase M: car handling
{
for(const c of b.contexts())await c.close().catch(()=>{});
const q=await mk('HANDLE');await q.waitForTimeout(500);await q.click('#go');await q.waitForTimeout(1200);
await q.evaluate(()=>{const g=__game;const c=g.CARS.find(x=>!x.mine&&!x.police);window.__HC=c;g.P.x=c.x+2.5;g.P.z=c.z;g.P.y=g.groundY(g.P.x,g.P.z);for(const o of g.bots)o.hp=1e9});await q.waitForTimeout(700);
await q.keyboard.press('f');await q.waitForTimeout(500);
ok(await q.evaluate(()=>!!__game.DR),'handling: got into a car');
await q.evaluate(()=>{const g=__game,c=g.DR;c.x=0.4;c.z=6;c.ry=0;c.v=15;c.st=0;g.colliders.push({x:1.7,z:16,r:1});window.__W=g.colliders[g.colliders.length-1]});
await q.keyboard.down('w');
await q.waitForFunction(()=>__game.DR&&__game.DR.z>22,null,{timeout:20000}).catch(()=>{});
const gl=await q.evaluate(()=>{const c=__game.DR;return{z:c.z,x:c.x,v:c.v}});console.log('glance',JSON.stringify(gl));
ok(gl.z>22&&gl.v>12,'a glancing hit on an obstacle does not stop the car');
await q.evaluate(()=>{const g=__game,i=g.colliders.indexOf(window.__W);if(i>=0)g.colliders.splice(i,1);const c=g.DR;c.x=0;c.z=10;c.ry=0;c.v=14;c.st=0;window.__R0=c.ry});
await q.keyboard.down('d');await q.waitForFunction(()=>__game.DR&&__game.DR.ry-window.__R0<-.8,null,{timeout:30000}).catch(()=>{});
const tr=await q.evaluate(()=>{const c=__game.DR;return{dry:c.ry-window.__R0}});await q.keyboard.up('d');await q.keyboard.up('w');console.log('turn',JSON.stringify(tr));
ok(tr.dry<-.8,'the car turns right when you press D');
await q.screenshot({path:'out/101-handling.png'});
}
// ---- phase S1: shop redesign (tabs, cards, status, weapon rows, loadout link)
{const sp=await mk('SHOP');
 const snap=()=>sp.evaluate(()=>JSON.stringify(__game.SV));
 await sp.evaluate(()=>{__game.SV.coins=100000});
 await sp.click('#shopBtn');
 await sp.screenshot({path:'out/111-shop.png'});
 const tabs=await sp.evaluate(()=>[...document.querySelectorAll('#shtabs .lo-tab')].map(t=>t.textContent));
 console.log('shop tabs',JSON.stringify(tabs));
 ok(JSON.stringify(tabs)===JSON.stringify(['Weapons','Outfits','Vehicles','Boats','Helicopters','Parachutes']),'shop has the 6 category tabs');
 const cnt=await sp.evaluate(()=>{const o={};document.querySelectorAll('#shopl .sh-sec').forEach(s=>{const c=[...s.querySelectorAll('.it')];o[s.dataset.sec]=c.length+(c.every(x=>x.dataset.k===s.dataset.sec)?'':'!')});o.total=document.querySelectorAll('#shopl .it').length;return o});
 console.log('shop counts',JSON.stringify(cnt));
 ok(cnt.wu==='12'&&cnt.shirt==='12'&&cnt.car==='5'&&cnt.boat==='4'&&cnt.heli==='3'&&cnt.chute==='8'&&cnt.total===44,'all 44 items are in their own category');
 await sp.click('#shtabs [data-sec="car"]');
 ok(await sp.evaluate(()=>{const g=document.getElementById('shopl'),t=g.querySelector('[data-sec="car"]').getBoundingClientRect().top-g.getBoundingClientRect().top;return(Math.abs(t)<=8||g.scrollTop+g.clientHeight>=g.scrollHeight-2)&&document.querySelector('#shtabs .on').textContent==='Vehicles'}),'category tab scrolls to its section');
 // status at level 1: locked / available / equipped, and locked clicks change nothing
 await sp.evaluate(()=>{__game.SV.xp=0;__game.SV.own.wu=[];__game.applyUpgrades()});
 await sp.click('#shopx');await sp.click('#shopBtn');
 const st=await sp.evaluate(()=>{const f=(k,i)=>document.querySelector('.it[data-k="'+k+'"][data-i="'+i+'"]').dataset.s;return{wuLock:f('wu',0),wuPrev:f('wu',1),shirtAvail:f('shirt',1),shirtDef:f('shirt',0),carLock:f('car',1),carNone:f('car',0)}});
 console.log('shop status',JSON.stringify(st));
 ok(st.wuLock==='locked'&&st.wuPrev==='locked'&&st.shirtAvail==='available'&&st.shirtDef==='equipped'&&st.carLock==='locked'&&st.carNone==='equipped','locked, available and equipped status shown');
 const s1=await snap();
 await sp.click('.it[data-k="wu"][data-i="0"]');await sp.click('.it[data-k="car"][data-i="1"]');await sp.click('.it[data-k="wu"][data-i="1"]');
 ok(await snap()===s1,'clicking locked items does not change SV');
 // buy + upgrade with real values
 await sp.evaluate(()=>{__game.SV.xp=300000;__game.SV.coins=1000});
 await sp.click('#shopx');await sp.click('#shopBtn');
 ok(await sp.evaluate(()=>document.querySelector('.it[data-k="wu"][data-i="0"]').dataset.s==='available'&&document.querySelector('.it[data-k="wu"][data-i="1"]').dataset.s==='locked'),'upgrade is available only in order');
 await sp.click('.it[data-k="wu"][data-i="0"]');
 const up=await sp.evaluate(()=>({c:__game.SV.coins,own:__game.SV.own.wu.join(','),d:__game.W.pistol.dmg,s0:document.querySelector('.it[data-k="wu"][data-i="0"]').dataset.s,s1:document.querySelector('.it[data-k="wu"][data-i="1"]').dataset.s}));
 console.log('shop upgrade',JSON.stringify(up));
 ok(up.c===900&&up.own==='pistol1'&&up.d===21&&up.s0==='owned'&&up.s1==='available','weapon upgrade buys, applies and unlocks the next tier');
 await sp.click('.it[data-k="shirt"][data-i="1"]');
 ok(await sp.evaluate(()=>__game.SV.coins===840&&__game.SV.eq.shirt==='#2e86c1'&&document.querySelector('.it[data-k="shirt"][data-i="1"]').dataset.s==='equipped'),'outfit buys and shows as equipped');
 await sp.evaluate(()=>{__game.SV.coins=5});await sp.click('#shopx');await sp.click('#shopBtn');
 const s2=await snap();await sp.click('.it[data-k="shirt"][data-i="3"]');
 ok(await snap()===s2,'not enough coins: SV unchanged');
 // weapon rows show real values
 await sp.evaluate(()=>{__game.SV.coins=100000;__game.SV.own.wu=['rifle1','rifle2','shotgun1','sniper1','sniper2','sniper3'];__game.applyUpgrades()});
 await sp.click('#shopx');await sp.click('#shopBtn');
 const bad=await sp.evaluate(()=>{const o=[];for(const k of['pistol','rifle','shotgun','sniper']){const w=__game.W[k],r=document.querySelector('.sh-wr[data-w="'+k+'"]'),g=x=>r.querySelector('[data-st="'+x+'"] .c').textContent,pel=w.pellets||1;const exp={dmg:String(w.dmg)+(pel>1?'\u00d7'+pel:''),head:String(w.head),rate:(1/w.rate).toFixed(1)+'/s',mag:String(w.mag)};for(const x in exp)if(g(x)!==exp[x])o.push(k+' '+x+' '+g(x)+' vs '+exp[x])}return o});
 console.log('shop weapon stat mismatches',JSON.stringify(bad));
 ok(bad.length===0,'shop weapon rows show the real live Damage, Headshot, Fire rate and Magazine');
 // shop -> loadout -> shop
 const s3=await snap();
 await sp.click('.sh-lo[data-lo="rifle"]');
 ok(await sp.evaluate(()=>document.getElementById('loadout').classList.contains('on')&&!document.getElementById('shop').classList.contains('on')&&document.querySelector('#lotabs .on').textContent==='Rifle'),'Preview in Loadout opens the matching weapon');
 await sp.click('#loadshop');
 ok(await sp.evaluate(()=>document.getElementById('shop').classList.contains('on')&&!document.getElementById('loadout').classList.contains('on')),'Loadout returns to the shop');
 ok(await snap()===s3,'SV unchanged by Shop to Loadout to Shop');
 await sp.click('#shopx');
 ok(await sp.evaluate(()=>document.getElementById('title').classList.contains('on')),'shop Back returns to the menu');
}
// ---- phase G1: vehicle garage (read-only view)
{const gp=await mk('GARAGE');
 const snap=()=>gp.evaluate(()=>JSON.stringify(__game.SV)+'|'+localStorage.getItem('cd_save')+'|'+Object.keys(localStorage).sort().join(','));
 const veh=()=>gp.evaluate(()=>[__game.CARS.length,__game.colliders.length,!!__game.MYCAR,!!__game.MYBOAT,!!__game.MYHELI].join(','));
 await gp.evaluate(()=>{__game.SV.coins=5000;__game.SV.xp=0;if(!__game.SV.own.car.includes('sport'))__game.SV.own.car.push('sport');__game.SV.eq.car='none'});
 const s0=await snap(),v0=await veh();
 await gp.click('#shopBtn');await gp.click('#shopgr');
 ok(await gp.evaluate(()=>document.getElementById('garage').classList.contains('on')&&!document.getElementById('shop').classList.contains('on')),'garage opens from the shop');
 const tabs=await gp.evaluate(()=>[...document.querySelectorAll('#grtabs .lo-tab')].map(t=>t.textContent));
 ok(JSON.stringify(tabs)===JSON.stringify(['Cars','Boats','Helicopters']),'garage has the 3 category tabs');
 const cnt={};
 for(const [c,t] of [['car','Cars'],['boat','Boats'],['heli','Helicopters']]){await gp.click('#grtabs [data-g="'+c+'"]');cnt[c]=await gp.evaluate(()=>document.querySelectorAll('#grlist .gr-card').length)}
 console.log('garage cards',JSON.stringify(cnt));
 ok(cnt.car===5&&cnt.boat===4&&cnt.heli===3,'garage shows all 12 shop vehicles (5 cars, 4 boats, 3 helicopters)');
 await gp.click('#grtabs [data-g="car"]');
 const st=await gp.evaluate(()=>[...document.querySelectorAll('#grlist .gr-card')].map(x=>x.dataset.s));
 console.log('garage car status',st.join(','));
 ok(st[0]==='equipped'&&st[1]==='owned'&&st[2]==='locked'&&st[3]==='locked'&&st[4]==='locked','equipped, owned and locked cars show correctly');
 const nones=[];
 for(const [c,m] of [['car','No vehicle: you start on foot.'],['boat','No vehicle: you start on foot.'],['heli','No vehicle: you start on foot.']]){await gp.click('#grtabs [data-g="'+c+'"]');await gp.click('#grlist .gr-card[data-i="0"]');nones.push(await gp.evaluate(m=>document.getElementById('grdet').innerText.includes(m),m))}
 console.log('garage none message visible',JSON.stringify(nones));
 ok(nones.every(Boolean),'no car / no boat / no helicopter message is visible on a short screen');
 await gp.click('#grtabs [data-g="car"]');
 await gp.screenshot({path:'out/113-garage.png'});
 const rows=async i=>{await gp.click('#grlist .gr-card[data-i="'+i+'"]');return gp.evaluate(()=>{const o={};document.querySelectorAll('#grdet .lo-r').forEach(r=>o[r.children[0].textContent]=r.children[2].textContent);return o})};
 const truck=await rows(3),ex=await gp.evaluate(()=>{const c=__game.CARSPEC.truck;return{Speed:String(c.maxV),Acceleration:String(c.acc),Durability:Math.round((1-c.armor)*100)+'%','Run-over':'\u00d7'+c.run}});
 console.log('truck stats',JSON.stringify(truck));
 ok(JSON.stringify(truck)===JSON.stringify(ex),'car stats come from the real vehicle specs');
 await gp.click('#grtabs [data-g="heli"]');const gun=await rows(2);
 ok(gun.Speed==='32'&&gun.Durability==='70%'&&gun.Acceleration===undefined,'helicopter stats show speed and durability only');
 await gp.click('#grtabs [data-g="boat"]');const spd=await rows(2);
 ok(spd.Speed==='22'&&spd.Durability==='45%','boat stats come from the real vehicle specs');
 ok(await snap()===s0&&await veh()===v0,'browsing the garage does not change SV, saves, CARS or colliders');
 await gp.click('#grshop');
 ok(await gp.evaluate(()=>document.getElementById('shop').classList.contains('on')&&!document.getElementById('garage').classList.contains('on')&&document.querySelector('#shtabs .on').textContent==='Boats'),'Open Shop returns to the matching shop section');
 // existing shop purchase still works and the garage reflects it
 await gp.evaluate(()=>{__game.SV.xp=300000});await gp.click('#shopx');await gp.click('#shopBtn');
 await gp.click('.it[data-k="car"][data-i="1"]');
 ok(await gp.evaluate(()=>__game.SV.eq.car==='sport'),'shop still equips a vehicle');
 await gp.click('#shopgr');await gp.click('#grtabs [data-g="car"]');
 const eqc=await gp.evaluate(()=>({tab:document.querySelector('#grtabs .on').textContent,n1:document.querySelector('#grlist .gr-card[data-i="1"] b').textContent,s1:document.querySelector('#grlist .gr-card[data-i="1"]').dataset.s,s0:document.querySelector('#grlist .gr-card[data-i="0"]').dataset.s,eq:__game.SV.eq.car}));
 console.log('garage equipped car',JSON.stringify(eqc));
 ok(eqc.tab==='Cars'&&eqc.eq==='sport'&&eqc.n1==='Sports Coupe'&&eqc.s1==='equipped'&&eqc.s0==='owned','garage shows the newly equipped car');
 await gp.click('#grx');
 ok(await gp.evaluate(()=>document.getElementById('title').classList.contains('on')&&!document.getElementById('garage').classList.contains('on')),'garage Back returns to the menu');
 ok((await gp.evaluate(()=>Object.keys(localStorage).filter(k=>k!=='cd_save'&&k!=='cd_name'))).length===0,'no new save keys');
 ok(await veh()===v0,'CARS and colliders still unchanged after the shop round trip');
}
// ---- phase S2: outfit locker (preview only)
{const lp=await mk('LOCKER');
 const snap=()=>lp.evaluate(()=>JSON.stringify(__game.SV)+'|'+localStorage.getItem('cd_save')+'|'+Object.keys(localStorage).sort().join(','));
 const col=()=>lp.evaluate(()=>{const g=__game,o=g.scene.children.find(o=>o.userData&&o.userData.shirt&&Math.abs(o.position.x-g.P.x)<1e-6&&Math.abs(o.position.z-g.P.z)<1e-6);return o?'#'+o.userData.shirt.color.getHexString():null});
 const eqc=()=>lp.evaluate(()=>__game.SV.eq.shirt);
 await lp.evaluate(()=>{__game.SV.coins=1000;__game.SV.xp=0;if(!__game.SV.own.shirt.includes('#1e8449'))__game.SV.own.shirt.push('#1e8449')});
 await lp.click('#shopBtn');await lp.click('#shoplk');
 ok(await lp.evaluate(()=>document.getElementById('locker').classList.contains('on')&&!document.getElementById('shop').classList.contains('on')),'locker opens from the shop');
 ok(await lp.evaluate(()=>document.querySelectorAll('#lkgrid .lk-sw').length)===12,'locker shows all 12 outfits');
 const sts=await lp.evaluate(()=>[...document.querySelectorAll('.lk-sw')].map(x=>x.dataset.s));
 console.log('locker status',sts.join(','));
 ok(sts[0]==='equipped'&&sts[1]==='available'&&sts[2]==='owned'&&sts[4]==='locked','owned, locked, available and equipped outfits show correctly');
 ok(await col()===await eqc(),'locker starts on the equipped outfit');
 const s0=await snap();
 await lp.click('.lk-sw[data-i="1"]');
 console.log('preview colour',await col());
 ok(await col()==='#2e86c1'&&await lp.evaluate(()=>document.querySelector('.lk-sw[data-i="1"]').classList.contains('sel')&&document.getElementById('lkdet').innerText.includes('Blue')),'selecting an outfit previews it on the 3D character');
 await lp.click('.lk-sw[data-i="4"]');
 ok(await col()==='#d4a017'&&await lp.evaluate(()=>document.querySelector('.lk-sw[data-i="4"]').dataset.s==='locked'),'a locked outfit can be previewed and is marked locked');
 await lp.screenshot({path:'out/112-locker.png'});
 ok(await snap()===s0,'previewing does not change SV or localStorage');
 await lp.click('#lkx');
 ok(await col()===await eqc()&&await lp.evaluate(()=>document.getElementById('title').classList.contains('on')&&!document.getElementById('locker').classList.contains('on')),'Back restores the equipped outfit colour and returns to the menu');
 ok(await snap()===s0,'SV and localStorage unchanged after Back');
 await lp.click('#shopBtn');await lp.click('#shoplk');await lp.click('.lk-sw[data-i="3"]');await lp.click('#lkshop');
 ok(await col()===await eqc()&&await lp.evaluate(()=>document.getElementById('shop').classList.contains('on')&&!document.getElementById('locker').classList.contains('on')&&document.querySelector('#shtabs .on').textContent==='Outfits'),'Open Shop restores the colour and shows the Outfits section');
 ok(await snap()===s0,'SV and localStorage unchanged after Open Shop');
 // the existing shop purchase still works, and the locker reflects it
 await lp.click('.it[data-k="shirt"][data-i="1"]');
 ok(await eqc()==='#2e86c1'&&await col()==='#2e86c1','shop purchase still equips the outfit');
 await lp.click('#shoplk');
 ok(await lp.evaluate(()=>document.querySelector('.lk-sw[data-i="1"]').dataset.s==='equipped'&&document.querySelector('.lk-sw[data-i="0"]').dataset.s==='owned'),'locker shows the new equipped and owned state');
 await lp.click('.lk-sw[data-i="6"]');await lp.click('#lkx');
 ok(await col()==='#2e86c1','equipped outfit is restored after leaving the locker');
 const ks=await lp.evaluate(()=>Object.keys(localStorage).filter(k=>k!=='cd_save'&&k!=='cd_name'));
 console.log('extra localStorage keys',JSON.stringify(ks));
 ok(ks.length===0,'no new save keys');
 await lp.click('#loadBtn');ok(await lp.evaluate(()=>document.getElementById('loadout').classList.contains('on')),'loadout still opens');await lp.click('#loadx');
 await lp.click('#shopBtn');await lp.click('#shoplk');await lp.click('.lk-sw[data-i="5"]');await lp.click('#lkx');
 // identify the real player model once, in the menu (it is the first model in the scene and sits at P), then keep that object reference
 const pl=await lp.evaluate(()=>{const g=__game,a=g.scene.children.filter(o=>o.userData&&o.userData.shirt),o=a[0];window.__pl=o;return{atP:!!o&&Math.abs(o.position.x-g.P.x)<1e-6&&Math.abs(o.position.z-g.P.z)<1e-6,col:'#'+o.userData.shirt.color.getHexString(),eq:g.SV.eq.shirt}});
 console.log('player model in menu',JSON.stringify(pl));
 ok(pl.atP&&pl.col===pl.eq,'real player model identified in the menu and wears the equipped outfit');
 await lp.click('#go');await lp.waitForFunction(()=>__game.playing,null,{timeout:30000}).catch(()=>{});
 const gs=await lp.evaluate(()=>({playing:!!__game.playing,inScene:window.__pl.parent===__game.scene,col:'#'+window.__pl.userData.shirt.color.getHexString(),eq:__game.SV.eq.shirt}));
 console.log('player model in game',JSON.stringify(gs));
 ok(gs.playing&&gs.inScene&&gs.eq==='#2e86c1'&&gs.col===gs.eq,'game starts with the equipped outfit after using the locker');
}
// ---- phase L1: weapon loadout (read-only view)
{const lp=await mk('LOADOUT');
 const snap=()=>lp.evaluate(()=>JSON.stringify(__game.SV));
 const s0=await snap();
 await lp.click('#loadBtn');
 ok(await lp.evaluate(()=>document.getElementById('loadout').classList.contains('on')&&!document.getElementById('title').classList.contains('on')),'loadout opens from the menu');
 await lp.screenshot({path:'out/110-loadout.png'});
 const orig=await lp.evaluate(()=>JSON.stringify(__game.SV.own.wu));
 const rows=()=>lp.evaluate(()=>{const o={};document.querySelectorAll('#lodet .lo-r').forEach(r=>{o[r.children[0].textContent]=r.children[2].textContent});return o});
 let bad=[];
 for(const k of ['pistol','rifle','shotgun','sniper'])for(let t=0;t<4;t++){
  await lp.evaluate(([k,t])=>{const wu=[];for(let i=1;i<=t;i++)wu.push(k+i);__game.SV.own.wu=wu;__game.applyUpgrades()},[k,t]);
  await lp.click('#loadx');await lp.click('#loadBtn');
  await lp.click('#lotabs [data-c="'+k+'"]');await lp.click('#lodet .lo-t[data-t="'+t+'"]');
  const r=await rows();
  const w=await lp.evaluate(k=>{const x=__game.W[k];return{dmg:x.dmg,head:x.head,rate:x.rate,mag:x.mag,pel:x.pellets||1}},k);
  const exp={Damage:String(Math.round(w.dmg)),Headshot:String(Math.round(w.head)),'Fire rate':(1/w.rate).toFixed(1)+'/s',Magazine:String(w.mag)};
  for(const q in exp)if(r[q]!==exp[q])bad.push(k+t+' '+q+' shown '+r[q]+' live '+exp[q]);
  if(w.pel>1){const tk=Object.keys(r).find(x=>x.startsWith('Total'));if(r[tk]!==String(Math.round(w.dmg)*w.pel))bad.push(k+t+' total '+r[tk])}
 }
 console.log('loadout stats mismatches',JSON.stringify(bad));
 ok(bad.length===0,'loadout stats match applyUpgrades for 4 weapons x 4 tiers');
 await lp.evaluate(o=>{__game.SV.own.wu=JSON.parse(o);__game.applyUpgrades()},orig);
 await lp.click('#lotabs [data-c="melee"]');
 ok(await lp.evaluate(()=>document.getElementById('lodet').innerText.includes('No upgrades')&&document.querySelectorAll('#lodet .lo-t').length===0),'melee has no upgrade tiers');
 await lp.click('#loadx');await lp.click('#loadBtn');await lp.click('#lotabs [data-c="rifle"]');await lp.click('#lodet .lo-t[data-t="3"]');await lp.click('#loadx');
 ok(await lp.evaluate(()=>document.getElementById('title').classList.contains('on')&&!document.getElementById('loadout').classList.contains('on')),'back returns to the menu');
 ok(await snap()===s0,'SV unchanged by opening, browsing and closing the loadout');
 await lp.click('#loadBtn');await lp.click('#loadshop');
 ok(await lp.evaluate(()=>document.getElementById('shop').classList.contains('on')&&!document.getElementById('loadout').classList.contains('on')),'upgrade in shop opens the shop');
 await lp.click('#shopx');
 ok(await lp.evaluate(()=>document.getElementById('title').classList.contains('on')),'shop returns to the menu');
 ok(await snap()===s0,'SV unchanged after the shop round trip');
 await lp.click('#go');await lp.waitForFunction(()=>__game.playing,null,{timeout:30000}).catch(()=>{});
 ok(await lp.evaluate(()=>!!__game.playing),'classic mode still starts after using the loadout');
}
// ---- phase H1: mobile HUD layout (reason: HUD redesign; checks geometry of the real in-game HUD, no existing test changed)
{const hp=await mk('HUD');await hp.click('#go');await hp.waitForFunction(()=>__game.playing,null,{timeout:30000}).catch(()=>{});
 for(const [w,h] of [[640,360],[844,390],[930,420]]){
  await hp.setViewportSize({width:w,height:h});
  const r=await hp.evaluate(()=>{document.body.classList.add('touch');document.getElementById('bCar').classList.add('show');
   const ids=['joy','bFire','bJump','bADS','bCrouch','bGren','bReload','bSwap','bHeal','bCar'];const R={};
   for(const id of ids){const e=document.getElementById(id);const c=getComputedStyle(e);const q=e.getBoundingClientRect();R[id]={v:c.display!=='none',x:q.left,y:q.top,r:q.right,b:q.bottom,w:q.width}}
   return R});
  const ids=Object.keys(r);let ov=[],off=[];
  for(let i=0;i<ids.length;i++){const a=r[ids[i]];if(a.x<0||a.y<0||a.r>w||a.b>h)off.push(ids[i]);
   for(let j=i+1;j<ids.length;j++){const c=r[ids[j]];if(a.r>c.x&&c.r>a.x&&a.b>c.y&&c.b>a.y)ov.push(ids[i]+'x'+ids[j])}}
  ok(ids.every(k=>r[k].v),'HUD '+w+'x'+h+': all touch controls visible');
  ok(ov.length===0,'HUD '+w+'x'+h+': no control overlaps another '+ov.join(','));
  ok(off.length===0,'HUD '+w+'x'+h+': all controls inside the screen '+off.join(','));
  ok(ids.filter(k=>k!=='joy').every(k=>r[k].w>=42),'HUD '+w+'x'+h+': touch targets at least 42px');
  ok(r.bFire.w>=Math.max(...ids.filter(k=>k!=='joy'&&k!=='bFire').map(k=>r[k].w)),'HUD '+w+'x'+h+': Fire is the biggest button');
 }
}
console.log('ERRORS',JSON.stringify(errs));ok(errs.length===0,'no errors');
await b.close();process.exit(0);
