import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('out',{recursive:true});
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx=await b.newContext({viewport:{width:844,height:390}});await ctx.addInitScript(()=>localStorage.setItem('cd_save',JSON.stringify({tut:true})));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://localhost:4173/game/');await p.waitForSelector('#title.on',{timeout:45000});
await p.click('#go');await p.waitForTimeout(1000);
await p.evaluate(()=>{const g=__game;g.S.freeze=true;g.P.x=0;g.P.z=10;g.P.y=g.groundY(0,10);g.yaw=0;g.pitch=.1;for(const o of g.bots){o.x=90;o.z=90}
 const m=g.makePlayer(null,2,false,true);m.position.set(1.2,g.groundY(1.2,6),6);m.rotation.y=3.4;g.scene.add(m);
 const m2=g.makePlayer('#1e8449',3,false,true);m2.position.set(-1.4,g.groundY(-1.4,5),5);m2.rotation.y=2.6;g.scene.add(m2)});
await p.waitForTimeout(2500);await p.screenshot({path:'out/80-tac-front.png'});
await p.evaluate(()=>{__game.yaw=3.14;__game.P.z=14});await p.waitForTimeout(2000);await p.screenshot({path:'out/81-tac-self.png'});
console.log('ERRORS',JSON.stringify(errs));await b.close();process.exit(0);
