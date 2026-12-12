import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {flyOpponent,rotatePatrolPass,newPatrolContact} from '../dist/opponents.js';
import {flareVolley,drawFlareVolley} from '../dist/flare-art.js';
import {bailout} from '../dist/ejection.js';
import {drawEscape,drawFallingContact,drawBreakup,escapeView} from '../dist/rescue-art.js';
import {missileStations} from '../dist/missile-stores.js';
import {contactAxes,mountedMissilePoint} from '../dist/intercept-art.js';
import {chaseView} from '../dist/chase-camera.js';

const v=viewFor(900,480),idle=new Set(),events=[];
const p=new Flight((type,data)=>events.push({type,data}),()=>.44);
const tick=n=>{for(let i=0;i<n;i++)p.step(1/120,idle,v);};
function launch(id='dogfight'){events.length=0;p.start(id);}
const hit=(damage=1,cause='missile')=>p.receiveHit({x:p.x+2,z:p.z},damage,cause);
const count=type=>events.filter(x=>x.type===type).length;

for(const id of ['patrol','intercept']){
  launch(id);assert.equal(p.canEject,false);assert.equal(p.eject(),false);
}
for(const id of ['dogfight','night','desert']){
  launch(id);assert.equal(p.canEject,true);hit();hit();
  assert.equal(p.hull,0);assert.equal(count('breakup'),1);assert.equal(count('lost'),1);
  assert.equal(p.escape,null);assert.equal(p.mode,'lost');assert.equal(p.deathCause,'missile');
  for(let i=0;i<400;i++){assert.equal(p.eject(),false);tick(1);}
  assert.equal(count('rescued'),0);
  launch(id);assert.deepEqual(p.scars,[0,0]);assert.equal(p.escape,null);assert.equal(p.hull,100);
  hit(99,'airGun');assert.equal(p.hull,1);
  // The first action wins even if both actions occur between frames.
  assert.equal(p.eject(),true);assert.equal(p.eject(),false);hit();
  assert.equal(p.missile(v),false);assert.equal(p.deployFlares(),false);
  tick(119);p.pause();const at=p.escape.age;tick(360);assert.equal(p.escape.age,at);
  assert.equal(p.eject(),false);p.resume();tick(245);assert.equal(count('chute'),0);
  tick(10);assert.equal(count('chute'),1);assert.equal(count('lost'),0);
  p.pause();tick(700);assert.equal(p.mode,'paused');p.resume();tick(Math.round(bailout.safe*120)-374);
  assert.equal(p.mode,'rescued');assert.equal(p.deathCause,'');
  const sequence=['eject','seatLaunch','seatRelease','pilotChute','chuteFill','chute','rescued'];
  assert.deepEqual(events.map(e=>e.type).filter(t=>sequence.includes(t)),sequence);
  assert.equal(count('lost')+count('won'),0);
}
launch('night');assert.ok(p.eject());tick(720);assert.equal(p.mode,'rescued');
assert.equal(p.hull,100);assert.equal(count('breakup'),0);
launch();p.wingLoss={side:1,age:0};assert.equal(p.eject(),false);
launch();p.hull=0;assert.equal(p.eject(),false);
launch();p.receiveHit({training:true},100,'missile');assert.equal(p.hull,100);
hit(25,'airGun');assert.equal(p.hull,75);assert.deepEqual(p.scars,[0,25]);
hit(60,'tracers');assert.equal(p.hull,15);assert.ok(!p.escape);
hit(25,'airGun');assert.equal(p.deathCause,'airGun');assert.equal(p.hull,0);
assert.equal(p.eject(),false);assert.equal(p.mode,'lost');

launch();const rival=p.bots[0];rival.range=220;
p.inSight=()=>rival;
p.gun(v);assert.equal(rival.hp,75);assert.equal(rival.scars[0]+rival.scars[1],25);
flyOpponent(p,rival,.01);assert.ok(rival.recoverUntil>0);assert.equal(rival.state,'extend');
for(let i=0;i<3;i++){p.gunWait=0;p.gun(v);}
assert.equal(count('kill'),1);const wreck=events.find(x=>x.type==='kill').data;
assert.equal(wreck.weapon,'gun');assert.equal(wreck.model,'su27');assert.equal(p.bots.length,0);
delete p.inSight;
launch('patrol');p.bots=[0,1,2].map(i=>newPatrolContact(p,i));
rotatePatrolPass(p);const lead=p.bots.find(b=>b.patrolLead);
lead.hp=25;lead.hitAt=p.time;flyOpponent(p,lead,.01);rotatePatrolPass(p);
assert.equal(lead.patrolLead,false);assert.equal(p.bots.filter(b=>b.patrolLead).length,1);

// Exercise the actual mesh projection, animated poses and particle paths.
globalThis.OffscreenCanvas=class{
  constructor(width,height){Object.assign(this,{width,height});}
  getContext(){return {createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData(){},fillRect:finite};}
};
let draws=0;
function finite(...xs){for(const x of xs)if(typeof x==='number')assert.ok(Number.isFinite(x));draws++;}
const c=new Proxy({canvas:{width:v.w,height:v.h},globalAlpha:1,createLinearGradient(...xs){finite(...xs);return {addColorStop(){}};},createRadialGradient(...xs){finite(...xs);return {addColorStop(){}};}},{get:(obj,key)=>obj[key]??finite});
const jet={x:450,y:260,span:150,wingFlex:.083,viewAxes:[[1,0,0,.5],[0,-.9,.3,.5],[0,-.3,-.9,.2]]};
for(const [id,slots] of Object.entries(missileStations)){
  for(let i=0;i<slots.length;i+=2){
    const a=slots[i],b=slots[i+1];
    assert.equal(a.x,-b.x);assert.equal(a.y,b.y);assert.equal(a.z,b.z);
    assert.ok(a.type.length>0&&a.type.radius>0);
    const at=mountedMissilePoint(jet,id,a),bt=mountedMissilePoint(jet,id,b);
    assert.ok(Math.abs(at.x+bt.x-2*jet.x)<1e-6&&at.y===bt.y);
  }
}
launch();const cam=chaseView(p,v,p.cameraHeightAt,true).camera;
const plume=flareVolley(p,true);plume.age=.12;
drawFlareVolley(c,v,cam,plume,true,false,false,false);
const saved=plume.pairs[0].x;p.x+=10;plume.age=.57;
drawFlareVolley(c,v,cam,plume,true,false,true,false);
assert.equal(saved,plume.pairs[0].x);assert.notEqual(plume.pairs.at(-1).x,saved);
drawFlareVolley(c,v,cam,plume,false,false,true,true);
for(const age of [.1,.42,1.1,2.9])drawFallingContact(c,cam,v,{anchor:wreck,age,ttl:3.15,seed:8},p.heightAt,false,false);
hit();
for(const age of [.03,.25,.62,1.2,1.59]){
  drawBreakup(c,v,jet,p,{side:1,cause:'missile'},age,false,false,false);
}
globalThis.document={createElement:()=>({getContext:()=>c})};
for(const id of Object.keys(missileStations).filter(id=>id!=='escort')){
  p.briefing();assert.ok(p.selectReconAircraft(id));launch('night');
  p.bank=Math.PI*.88;p.pitch=.84;
  assert.ok(p.eject());
  for(const t of [0,.22,.6,1.26,1.93,2.37,2.84,3.36,5.83]){
    p.escape.age=t;
    const view=escapeView(p,v,false,false);
    view.jet.viewAxes=contactAxes(view.subject,view.modelCamera);
    drawEscape(c,v,view.jet,p,false,false,false);
    drawEscape(c,v,view.jet,p,true,true,true);
  }
  tick(4);assert.equal(p.mode,'rescued');
}
assert.ok(draws>100);
console.log('Pre-loss ejection, immediate loss, pause, cue timing, AI, damage, all pilot and aircraft poses OK');
