import assert from 'node:assert/strict';
import {Flight,viewFor,angleDiff} from '../dist/flight.js';
import {anglesFor,axesFor,cameraAxes,direction,dot,pointOnRay,project,TAU} from '../dist/geometry.js';
import {chaseView,cockpitView} from '../dist/chase-camera.js';
import {terrainBounds,traceTerrain} from '../dist/steep-terrain.js';
import {nextVisionShade} from '../dist/aerodynamics.js';
import {arcadeAxes} from '../dist/pilot-assist.js';
import {RECON_AIRFRAMES} from '../dist/recon.js';

const view=viewFor(896,430),flat=()=>0;
function aircraft(profile){
  const p=new Flight(()=>{},()=>.3);p.setProfile(profile);p.start('dogfight');
  p.alt=600;p.fireWait=Infinity;return p;
}
function fly(p,seconds,keys,hz=120){
  for(let i=0;i<Math.round(seconds*hz);i++)p.step(1/hz,keys,view);
}
function loop(profile,key,hz){
  const p=aircraft(profile),power=new Set(['ShiftLeft']),stick=new Set(['ShiftLeft',key]);
  fly(p,1.5,power,hz);
  let previous=p.pathPitch,travel=0,maxClimb=0,maxDive=0,inverted=false;
  const lastFrames=[];
  for(let i=0;i<hz*19;i++){
    p.step(1/hz,stick,view);
    assert.equal(p.mode,'live');assert.equal(p.wingLoss,null);
    const forward=direction(p.trackYaw,p.pathPitch),phase=Math.atan2(forward.y,forward.z);
    travel+=angleDiff(phase,previous);previous=phase;
    maxClimb=Math.max(maxClimb,forward.y);maxDive=Math.min(maxDive,forward.y);
    if(forward.z<-.92&&cameraAxes(p).up.y<-.8)inverted=true;
    for(const rear of [false,true]){
      p.rear=rear;
      const cameras=[cockpitView(p),chaseView(p,view,flat).camera,chaseView(p,view,flat,true).camera];
      for(const [j,cam] of cameras.entries()){
        const index=j+3*Number(rear),frame=cameraAxes(cam),prev=lastFrames[index];
        if(prev){
          assert.ok(dot(frame.forward,prev.forward)>.97,'forward jumped at vertical');
          assert.ok(dot(frame.up,prev.up)>.95,'camera inverted in one frame');
        }
        lastFrames[index]=frame;
      }
    }
    p.rear=false;
    if(Math.abs(travel)>=TAU){
      assert.ok(inverted&&maxClimb>.995&&maxDive<-.995);
      assert.equal(Math.sign(travel),key==='KeyW'?1:-1);return (i+1)/hz;
    }
  }
  assert.fail(profile+' '+key+' never completed the loop');
}
for(const profile of ['arcade','classic']){
  const tap=aircraft(profile),neutral=aircraft(profile);
  fly(tap,.12,new Set(['KeyW','KeyD']));
  fly(neutral,.12,new Set());
  assert.ok(tap.bank>0&&tap.bank<(profile==='arcade'?.08:.27));
  assert.ok(tap.pitch>neutral.pitch&&tap.pitch-neutral.pitch<(profile==='arcade'?.04:.08));
  for(const key of ['KeyW','KeyS']){
    const fine=loop(profile,key,120),coarse=loop(profile,key,30);
    assert.ok(Math.abs(fine-coarse)<.35);
    console.log(profile,key,'360° in',fine.toFixed(2),'s');
  }
  const p=aircraft(profile);p.speed=p.throttle=235;
  const initial=p.alt,pull=new Set(['KeyW','ShiftLeft']);let peak=initial,stalled=false;
  for(let i=0;i<840;i++){p.step(1/120,pull,view);peak=Math.max(peak,p.alt);stalled||=p.stalled;}
  assert.ok(stalled&&peak>initial&&p.alt<initial-10&&p.pathPitch<-.30);
  const slow=p.speed;fly(p,2.6,new Set(['ShiftLeft']));
  assert.ok(!p.stalled&&p.speed>slow+70);
  for(const [key,sign] of [['ArrowLeft',-1],['ArrowRight',1]]){
    const roll=aircraft(profile),keys=new Set([key]);
    let angle=0,last=roll.baseBank;
    for(let i=0;i<600;i++){roll.step(1/120,keys,view);angle+=angleDiff(roll.baseBank,last);last=roll.baseBank;}
    assert.ok(angle*sign>TAU*2);
    const half=aircraft(profile);
    while(Math.abs(half.baseBank)<2.89 && half.time<2)half.step(1/120,keys,view);
    fly(half,.8,new Set());assert.ok(Math.cos(half.bank)<-.91);
    const bank=half.bank;fly(half,.7,new Set());assert.ok(Math.abs(angleDiff(half.bank,bank))<.1);
  }
}
const repeat=aircraft('arcade');let rolls=0;repeat.emit=type=>{if(type==='roll')rolls++;};
fly(repeat,2.5,new Set(['KeyQ']));assert.ok(rolls>=3);

const stallPull=new Set(['KeyW']);
for(const model of Object.keys(RECON_AIRFRAMES)){
  const p=new Flight(()=>{},()=>.5);
  p.selectReconAircraft(model);
  p.setReconSettings({altitude:2000});
  p.start('night');
  Object.assign(p,{speed:220,throttle:220,pitch:.8,pathPitch:.8,bank:.12,baseBank:.12});
  let stableFrames=0,previous=[];
  for(let tick=0;tick<450;tick++){
    p.step(1/120,tick<265?stallPull:new Set(),view);
    const path=axesFor(p.trackYaw,p.pathPitch,p.baseBank);
    const front=cameraAxes(cockpitView(p)),chase=cameraAxes(chaseView(p,view,flat).camera);
    p.rear=true;
    const rear=cameraAxes(cockpitView(p)),rearChase=cameraAxes(chaseView(p,view,flat).camera);
    p.rear=false;
    const frames=[front,chase,rear,rearChase];
    if(previous.length){
      frames.forEach((frame,index)=>{
        assert.ok(dot(frame.forward,previous[index].forward)>.995,model+' jumped in pitch or heading');
        assert.ok(dot(frame.up,previous[index].up)>.995,model+' jumped in roll');
      });
    }
    previous=frames;
    if(p.indicatedAoa<24)continue;
    stableFrames++;
    assert.ok(dot(front.forward,path.forward)>.9999&&dot(front.up,path.up)>.9999,model);
    assert.ok(dot(rear.forward,path.forward)<-.9999&&dot(rear.up,path.up)>.9999,model);
    assert.ok(dot(chase.forward,path.forward)>.99&&dot(rearChase.forward,path.forward)<-.99,model);
  }
  assert.ok(stableFrames>0,model+' did not reach the high-angle case');
}

const aiming=aircraft('arcade');
Object.assign(aiming,{trackYaw:.27,pathPitch:1.12,baseBank:0,aoa:33});
const abovePole=axesFor(aiming.trackYaw,aiming.pathPitch+.52,aiming.baseBank);
Object.assign(aiming,anglesFor(abovePole.forward,abovePole.right,aiming.trackYaw));
assert.ok(Math.abs(angleDiff(aiming.yaw,aiming.trackYaw))>3);
aiming.pointerAim={yaw:aiming.trackYaw,pitch:aiming.pathPitch,edge:0};
const centered=arcadeAxes(aiming,.5,0,0);
assert.ok(Math.abs(centered.side)<.01&&Math.abs(centered.vertical)<.01);
aiming.pointerAim.yaw+=.20;
assert.ok(arcadeAxes(aiming,.5,0,0).side>.20);

for(const [key,sign] of [['KeyA',-1],['KeyD',1],['ArrowLeft',-1],['ArrowRight',1]]){
  const p=aircraft('classic');
  fly(p,.25,new Set([key]));
  assert.ok(p.aileronAngle*sign>15&&p.flapAngle>2&&p.flapAngle<=6.01);
  fly(p,3,new Set());
  assert.ok(Math.abs(p.aileronAngle)<.1);
}
for(const [key,sign] of [['KeyW',-1],['KeyS',1]]){
  const p=aircraft('classic');
  fly(p,.25,new Set([key]));
  assert.ok(p.elevatorAngle*sign>15);
  fly(p,1,new Set());
  assert.ok(Math.abs(p.elevatorAngle)<.1);
}
const brakes=aircraft('classic');
fly(brakes,.5,new Set(['KeyX']));
assert.ok(brakes.flapAngle>8&&brakes.flapAngle<=12.01);
brakes.start();
assert.deepEqual([brakes.flapAngle,brakes.aileronAngle,brakes.elevatorAngle],[0,0,0]);

function sustainG(gLoad,seconds,hz,initial=0){
  let shade=initial;
  for(let i=0;i<Math.round(seconds*hz);i++)shade=nextVisionShade(shade,gLoad,1/hz);
  return shade;
}
assert.equal(sustainG(6,2,60),0);
assert.equal(sustainG(-10,2,60),0);
let lighter=0;
for(const load of [6.1,7,8,9,10]){
  const shade=sustainG(load,2,30);
  assert.ok(shade>lighter);
  assert.ok(Math.abs(shade-sustainG(load,2,120))<1e-10);
  lighter=shade;
}
assert.ok(lighter>.99);
assert.equal(sustainG(12,2,30),lighter);
assert.ok(nextVisionShade(lighter,1,1/60)>.9);
assert.equal(sustainG(1,4,30,lighter),0);
for(const profile of ['arcade','classic']){
  const turn=aircraft(profile);turn.speed=turn.throttle=600;
  fly(turn,1,new Set(['KeyW','ShiftLeft']));
  assert.ok(turn.mode==='live'&&turn.gLoad>6&&turn.visionShade>.1);
  const during=turn.visionShade;turn.pause();fly(turn,1,new Set());
  assert.equal(turn.visionShade,during);
  turn.resume();fly(turn,4,new Set());assert.equal(turn.visionShade,0);
  turn.start();assert.equal(turn.visionShade,0);
}

// Exact zenith and nadir are ordinary view directions, including behind the pilot.
for(const pitch of [Math.PI/2,-Math.PI/2])for(const bank of [-2.2,0,2.6]){
  const cam={x:10,alt:70,z:15,yaw:.7,pitch,bank};
  const pixel=project(pointOnRay(cam,.18,-.24,95),cam,view);
  assert.ok(pixel.visible&&Math.abs(pixel.x-view.cx-.18*view.f)<1e-7&&Math.abs(pixel.y-view.cy+.24*view.f)<1e-7);
  assert.equal(project(pointOnRay(cam,0,0,-50),cam,view).visible,false);
}
// Combine a sustained manual roll with a steep chase-camera pitch. No wrap discontinuity.
const camPlane={...aircraft('arcade'),pitch:.82,pathPitch:.82,trackYaw:.1,yaw:.1,bank:0};
let lastUp;
for(let i=0;i<600;i++){
  camPlane.time=i/60;camPlane.bank=angleDiff(i*.045,0);
  const up=cameraAxes(chaseView(camPlane,view,flat).camera).up;
  if(lastUp)assert.ok(dot(up,lastUp)>.99);lastUp=up;
}
const heights=new Uint8Array(1024**2),surface={heightAt:flat,bounds:terrainBounds(heights)};
assert.equal(traceTerrain(surface,{x:0,z:0,alt:120},0,-1,0),120);
assert.equal(traceTerrain(surface,{x:0,z:0,alt:120},0,1,0),Infinity);
for(let z=0;z<1024;z++)for(let x=16;x<=47;x++)heights[z*1024+x]=80;
surface.bounds=terrainBounds(heights);surface.heightAt=(x,z)=>heights[((Math.floor(z)&1023)<<10)+(Math.floor(x)&1023)];
assert.ok(Math.abs(traceTerrain(surface,{x:20,z:10,alt:190},0,-1,0)-110)<.5);
assert.ok(traceTerrain(surface,{x:0,z:10,alt:60},1,0,0)<17);
console.log('Stall recovery and stable cockpit, chase and rear views passed on every flyable aircraft. Manual rolls, full loops and terrain rays passed.');
