import assert from 'node:assert/strict';
import {Flight,viewFor,relativeTo,project} from '../dist/flight.js';
import {Display} from '../dist/display.js';
import {drawRocket,missilePose,MissileWakes,releaseTempo} from '../dist/missile-effects.js';
import {missileStations,missileStation,launchPhase} from '../dist/missile-stores.js';
import {drawContact,drawConnectingTrace,drawIncomingStrike} from '../dist/spark-art.js';
import {chaseView} from '../dist/chase-camera.js';
import {contactAxes,mountedMissilePoint} from '../dist/intercept-art.js';

const screen=viewFor(934,492),small=viewFor(550,246);
const empty=new Set(),step=1/120;
function ink(){
  const draws=[],stack=[];
  const mark=(...args)=>{assert.ok(args.every(Number.isFinite));draws.push(args);};
  return {globalAlpha:1,draws,stack,fillRect:mark,moveTo:mark,lineTo:mark,rect:mark,translate:mark,rotate:mark,
    fill(){},stroke(){},beginPath(){},clip(){},save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();}};
}
const display=Object.assign(Object.create(Display.prototype),{
  fx:[],trails:{clear(){}},wakes:new MissileWakes(),scenery:{steep:{}},budget:{reset(){},level:0},reduce:false
});
const game=new Flight((type,data)=>display.event(type,data,game),()=>.45);
const start=(model,mode='night')=>{
  game.mode='ready';game.selectReconAircraft(model);game.selectDuelAircraft(model);
  game.setReconSettings({altitude:2300,weather:'clear'});game.start(mode);
};
const frame=(v=screen,angle=0)=>{
  const {jet,camera}=chaseView(game,v,()=>0,false,0,angle);
  jet.viewAxes=contactAxes({...game,heading:game.yaw},camera);
  return {jet,camera};
};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,a+' vs '+b);
for(const id of Object.keys(missileStations).filter(id=>id!=='escort')){
  start(id);
  assert.ok(game.missile(screen));
  const m=game.lastLaunch;
  for(const v of [screen,small]){
    for(const angle of [0,Math.PI/2,-Math.PI/2,Math.PI]){
      const {jet,camera}=frame(v,angle);
      const phase=launchPhase(0,m.station.internal),out=phase.ignition+.28;
      const pose=(t,external=true)=>missilePose({...m,age:t},game,external?camera:game,v,external?jet:null);
      const begin=pose(0);
      if(m.station.internal)assert.ok(begin.hidden);
      else{
        const mount=mountedMissilePoint(jet,id,m.station);
        close(begin.p.x,mount.x);close(begin.p.y,mount.y);
      }
      assert.ok(pose(phase.ignition-.001).hot<0&&pose(phase.ignition+.001).hot>0);
      for(const ext of [false,true]){
        const last=pose(out-.000001,ext),now=pose(out+.000001,ext);
        assert.ok(last.foreground&&!now.foreground);
        close(last.p.x,now.p.x);close(last.p.y,now.p.y);close(last.scale,now.scale);
        const world=project(m,ext?camera:game,v);
        close(now.p.x,world.x);close(now.p.y,world.y);
      }
    }
  }
}
console.log('Single rocket, every airframe, external slots, internal release, cockpit and orbit handoff passed.');

start('su57');
game.missile(screen);
const shot=game.lastLaunch,wakes=display.wakes;
assert.ok(releaseTempo({range:36},shot)>1);assert.equal(releaseTempo(null,shot),1);
let c=ink();
for(let i=0;i<314;i++){
  game.step(step,empty,screen);
  const {jet,camera}=frame(),poses=game.missiles.map(m=>missilePose(m,game,camera,screen,jet));
  const shots=structuredClone(game.missiles);
  wakes.sample(poses,camera,screen,game.time);
  if(i===24)assert.equal(wakes.paths.size,0);
  if(i===84){
    assert.equal(wakes.paths.size,1);
    game.pause();const state=structuredClone([...wakes.paths.values()]);
    for(let j=0;j<6;j++)wakes.sample(poses,camera,screen,game.time);
    assert.deepEqual([...wakes.paths.values()],state);
    game.resume();
  }
  if(i%10===0){
    for(const compact of [true,false])wakes.draw(c,camera,screen,poses,game.time,{windX:.5,windZ:1},true,compact,compact);
  }
  for(const path of wakes.paths.values())assert.ok(path.knots.length<=48);
  assert.deepEqual(game.missiles,shots);
  if(i===130)assert.ok(game.missile(screen));
}
assert.equal(wakes.paths.size,2);
const {camera}=frame();
wakes.sample([],camera,screen,game.time+.18);
assert.equal(wakes.paths.size,2);
wakes.sample([],camera,screen,game.time+1.75);
assert.equal(wakes.paths.size,0);
assert.ok(c.draws.length>0);assert.equal(c.stack.length,0);assert.equal(c.globalAlpha,1);
const far={...shot,z:game.z+720,x:game.x+6,alt:game.alt,age:2};
drawRocket(c,screen,missilePose(far,game,camera,screen,null),true,true,false);
const enemy={...far,sourceId:3,heading:Math.PI,station:missileStation('f16',1)};
drawRocket(c,screen,missilePose(enemy,game,camera,screen,null),false,false,true);
assert.equal(c.stack.length,0);assert.equal(c.globalAlpha,1);
console.log('Pausing, multiple wakes, detached smoke, cleanup, reduced motion and simulation isolation passed.');

start('f18','dogfight');
const b=game.bots[0];
Object.assign(b,{x:game.x,z:game.z+655,alt:game.alt+16});
Object.assign(b,relativeTo(b,game));
game.gun(screen);
assert.deepEqual(display.fx.map(f=>f.type),['gun']);
assert.ok(!display.fx[0].contact);
b.z=game.z+165;b.alt=game.alt+4;Object.assign(b,relativeTo(b,game));
game.gunWait=0;game.gun(screen);
const trace=display.fx.at(-2),spark=display.fx.at(-1);
assert.equal(trace.contact,spark);assert.equal(spark.target,b);assert.ok(!spark.ground);
const chase=frame();
c=ink();spark.age=spark.delay-.001;
drawContact(c,spark,chase.camera,screen,false,false);assert.equal(c.draws.length,0);
trace.age=spark.delay*.6;
drawConnectingTrace(c,trace,chase.camera,screen,chase.jet,'f18',false);
assert.ok(c.draws.length>0);
spark.age=spark.delay+.075;
const replay=()=>{const ctx=ink();drawContact(ctx,spark,chase.camera,screen,false,false);return ctx.draws;};
const marks=replay();assert.ok(marks.length>30);assert.deepEqual(replay(),marks);
b.x+=5;assert.notDeepEqual(replay(),marks);
for(let i=0;i<3;i++){game.gunWait=0;game.gun(screen);}
const wreck=display.fx.at(-1);
assert.equal(wreck.type,'fallingJet');assert.ok(wreck.delay>0);
assert.equal(wreck.delay,display.fx.at(-2).delay);
game.receiveHit({x:game.x+4,z:game.z-5},7,'airGun');
const skin=display.fx.at(-1);assert.equal(skin.type,'skinStrike');
skin.age=.05;
for(const jet of [null,chase.jet])drawIncomingStrike(c,screen,jet,skin,false,false,false);
assert.equal(c.globalAlpha,1);assert.equal(c.stack.length,0);
start('a10','desert');assert.equal(display.fx.length,0);
const point=game.ground.targets[0];
game.pitch=relativeTo(point,game).elev;game.gun(screen);
const dust=display.fx.at(-1);assert.ok(dust.ground);
dust.age=dust.delay+.085;c=ink();drawContact(c,dust,game,screen,false,true);
assert.ok(c.draws.length>0&&c.stack.length===0);
console.log('Contact confirmation, moving anchors, tracer timing, wing hits, last hit and desert dust passed.');
