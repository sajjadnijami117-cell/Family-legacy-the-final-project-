import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('out',{recursive:true});
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx=await b.newContext({viewport:{width:844,height:390}});await ctx.addInitScript(()=>localStorage.setItem('cd_save',JSON.stringify({tut:true})));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://localhost:4173/game/');await p.waitForSelector('#title.on',{timeout:45000});
await p.click('#go');await p.waitForTimeout(1000);
const shots=[['70-street-a',0,8,0],['71-street-b',-40,3,1.57],['72-street-c',-40,3,3.14],['73-street-d',50,-3,-1.57],['74-quad',45,45,.8]];
for(const[n,x,z,yw]of shots){await p.evaluate(([x,z,yw])=>{const g=__game;g.S.freeze=true;g.P.x=x;g.P.z=z;g.P.y=g.groundY(x,z)+1;g.P.vy=0;g.yaw=yw;g.pitch=.12;for(const o of g.bots){o.x=90;o.z=90}},[x,z,yw]);
 await p.waitForTimeout(2200);await p.screenshot({path:'out/'+n+'.png'})}
await p.evaluate(()=>__game.toggleFull());await p.waitForTimeout(600);await p.screenshot({path:'out/75-fullmap.png'});
console.log('calls',await p.evaluate(()=>__game.gl&&0));
console.log('ERRORS',JSON.stringify(errs));await b.close();process.exit(0);
