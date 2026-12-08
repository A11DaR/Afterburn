import assert from 'node:assert/strict';
import {Flight,LOCK_SECONDS,angleDiff,project,relativeTo,viewFor} from '../dist/flight.js';
import {anglesFor,axesFor,cameraAxes,dot,pointOnRay} from '../dist/geometry.js';
import {contactAxes,mountedGunPoint} from '../dist/intercept-art.js';
import {chaseView,cockpitView,chaseSight,ORBIT_STEP} from '../dist/chase-camera.js';
import {Display} from '../dist/display.js';

import {cockpitFor} from '../dist/cockpits.js';

const close=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`);
const flat=()=>0;
const plane={x:35,z:60,alt:95,yaw:3.1,trackYaw:3.04,speed:620,yawRate:.37};
for(const [w,h] of [[900,420],[320,485],[740,170]]){
  const v=viewFor(w,h);
  for(const pitch of [-1.23,0,1.24]){
    for(const bank of [-2.7,0,.95,2.7]){
      for(const rear of [true,false]){
        const p={...plane,pitch,bank,rear,pathPitch:pitch-.12};
        const {camera,jet}=chaseView(p,v,flat);
        const marker=project(p,camera,v);
        assert.ok(marker.visible && camera.alt>0 && jet.span<v.w*.34);
        close(marker.x,jet.x);close(marker.y,jet.y);
        assert.ok(jet.y>v.cy+v.r*1.45);
        assert.ok(Math.cos(angleDiff(camera.yaw,p.yaw))*(rear?-1:1)>.98);
        const chaseAxes=cameraAxes(camera),pilotAxes=cameraAxes(p);
        assert.ok(dot(chaseAxes.forward,pilotAxes.forward)*(rear?-1:1)>.98);
        if(Math.abs(pitch)<.2)close(chaseView(p,v,flat,true).camera.bank,0);
      }
    }
  }
}

const v=viewFor(896,430),g=new Flight(()=>{},()=>.29);
g.setProfile('classic');
g.start('dogfight');
const linedUp=pointOnRay(g,0,0,150);
Object.assign(g.bots[0],linedUp,relativeTo(linedUp,g));
for(let i=0;i<196;i++)g.updateLock(1/120,v);
assert.equal(g.lock,LOCK_SECONDS);
const lockId=g.lockId,rocketCount=g.rockets;
const camera=chaseView(g,v,flat).camera;
chaseSight(g,camera,v);
assert.equal(g.lockId,lockId);assert.ok(g.missile(v));assert.equal(g.rockets,rocketCount-1);
g.start('dogfight');
Object.assign(g,{yaw:2.85,trackYaw:2.7,yawRate:.42,pitch:.32,pathPitch:.2,bank:.85,alt:70});
for(const depth of [22,90,390]){
  const u=.55*v.r,w=-.35*v.r,b=g.bots[0];
  Object.assign(b,pointOnRay(g,u/v.f,w/v.f,depth),{range:depth});
  g.seekX=u/v.r;g.seekY=w/v.r;g.lockId=b.id;
  const cam=chaseView(g,v,flat).camera,sight=chaseSight(g,cam,v);
  const expected=project(b,cam,v);
  close(sight.ring.x,expected.x);close(sight.ring.y,expected.y);
  const straight=pointOnRay(g,0,0,depth);
  const gun=project(straight,cam,v);
  close(sight.gun.x,gun.x);close(sight.gun.y,gun.y);
}

Object.assign(g,{baseBank:.08,trackYaw:.34,pathPitch:.93,aoa:28,alt:200});
const pitched=axesFor(g.trackYaw,g.pathPitch+.49,g.baseBank);
Object.assign(g,anglesFor(pitched.forward,pitched.right,g.trackYaw));
Object.assign(g.bots[0],pointOnRay(g,.025,-.018,98),{range:98});
g.lockId=g.bots[0].id;g.seekX=.025*v.f/v.r;g.seekY=-.018*v.f/v.r;
const stabilized=cockpitView(g),pilotSight=chaseSight(g,stabilized,v);
const pointed=project(g.bots[0],stabilized,v);
close(stabilized.pitch,g.pathPitch);
close(pilotSight.ring.x,pointed.x);close(pilotSight.ring.y,pointed.y);
assert.ok(Math.abs(pilotSight.gun.y-v.cy)>v.r);

const low={...plane,x:0,z:0,alt:8,yaw:0,pitch:0,bank:0,trackYaw:0,pathPitch:0,yawRate:0};
for(const rear of [false,true]){
  const p={...low,rear};
  const ridge=(_x,z)=>Math.abs(z)>9&&Math.abs(z)<13?32:0;
  const open=chaseView(p,v,flat),blocked=chaseView(p,v,ridge);
  assert.ok(Math.abs(open.camera.z)>20 && Math.abs(blocked.camera.z)<=9);
  assert.ok(blocked.camera.alt>ridge(blocked.camera.x,blocked.camera.z));
  close(project(p,blocked.camera,v).y,blocked.jet.y);
}
console.log('Chase and look-back framing, terrain obstruction, bank and banked sight parallax passed.');

const inspector=Object.assign(Object.create(Display.prototype),{external:true,orbit:0,orbitTarget:0,reduce:false});
const level={...low,alt:90};
for(let side=1;side<=8;side++){
  assert.ok(inspector.turnOrbit(1));
  assert.equal(inspector.orbitIndex,side%8);
  for(let frame=0;frame<60;frame++)inspector.advanceOrbit(1/60);
  const {camera,jet}=chaseView(level,v,flat,false,0,inspector.orbit);
  const relative=Math.atan2(camera.x-level.x,level.z-camera.z);
  close(angleDiff(relative,side*ORBIT_STEP),0);
  const pixel=project(level,camera,v);
  assert.ok(pixel.visible);close(pixel.x,jet.x);close(pixel.y,jet.y);
}
assert.equal(inspector.orbiting,false);
inspector.turnOrbit(-1);inspector.advanceOrbit(1/60);
assert.ok(inspector.orbit<0&&inspector.orbit>-ORBIT_STEP);
inspector.turnOrbit(0);
for(let frame=0;frame<60;frame++)inspector.advanceOrbit(1/60);
assert.equal(inspector.orbiting,false);
inspector.reduce=true;
for(let step=0;step<3;step++){inspector.turnOrbit(-1);inspector.advanceOrbit(1/60);}
assert.equal(inspector.orbit,-3*ORBIT_STEP);
const {camera:behind}=chaseView({...level,rear:true},v,flat,false,0,inspector.orbit);
assert.ok(behind.z>level.z+20&&Math.abs(behind.x-level.x)<1e-6);
const mountain=(x)=>x>8&&x<13?32:0;
const sideCamera=chaseView(low,v,mountain,false,0,2*ORBIT_STEP).camera;
assert.ok(sideCamera.x<=8&&sideCamera.alt>mountain(sideCamera.x));
const looping={...level},angle=3*ORBIT_STEP;
let prior;
for(let frame=0;frame<=400;frame++){
  const body=axesFor(.5,frame*.018,.31);
  Object.assign(looping,anglesFor(body.forward,body.right,looping.yaw),{time:frame/60});
  const current=cameraAxes(chaseView(looping,v,flat,false,0,angle).camera);
  if(prior)assert.ok(dot(prior.forward,current.forward)>.96&&dot(prior.up,current.up)>.95);
  prior=current;
}
console.log('Eight camera angles, smooth orbit, recentering, terrain and vertical loop continuity passed.');

for(const angle of [-Math.PI/2,Math.PI/2]){
  const chase=chaseView(level,v,flat,false,0,angle);
  chase.jet.viewAxes=contactAxes({...level,heading:level.yaw},chase.modelCamera);
  const muzzle=mountedGunPoint(chase.jet,'f18');
  const forward=mountedGunPoint(chase.jet,'f18',1);
  const segments=[];
  const ink={
    globalAlpha:1,save(){},restore(){},beginPath(){},arc(){},fill(){},
    moveTo(x,y){segments.push([[x,y]]);},lineTo(x,y){segments.at(-1).push([x,y]);},stroke(){}
  };
  const exterior={c:ink,fx:[{type:'gun',ttl:.19,age:.07,seed:.5,hit:false}]};
  Display.prototype.drawEffects.call(exterior,{modelId:'f18',rear:false},chase.camera,v,chase);
  assert.ok(segments.length>0,'External cannon must render without the pipper');
  const [[fromX],[toX]]=segments[0];
  assert.ok((toX-fromX)*(forward.x-muzzle.x)>0,'Tracer must move forward along the model');
}
console.log('Cannon tracers draw in both side views, independently of the sight.');

// A real bank rotates the aircraft around its own nose, including when viewed broadside.
const observer={x:0,alt:0,z:0,pitch:0,yaw:0,bank:0};
const contact={x:0,alt:0,z:100,pitch:0,heading:Math.PI/2,bank:0};
let axes=contactAxes(contact,observer);
close(axes[2][0],1);close(axes[0][2],1);close(axes[1][1],-1);
contact.bank=Math.PI/2;axes=contactAxes(contact,observer);
close(axes[2][0],1);close(axes[0][1],1);close(axes[1][2],1);
observer.bank=Math.PI/2;axes=contactAxes(contact,observer);
close(axes[2][1],-1);close(axes[0][0],1);
const styles=new Set();
for(const [mission,ids] of [['intercept',['mig25','f15c']],['dogfight',['f18','f16','f22']]]){
  for(const id of ids){
    const flight=new Flight();flight.selectInterceptor(id);flight.selectDuelAircraft(id);flight.start(mission);
    const layout=cockpitFor(flight);assert.equal(flight.modelId,id);
    styles.add(layout.frame);
    flight.setRear(true);assert.equal(flight.modelId,id);
    const frame=chaseView(flight,v,flat),axes=contactAxes({...flight,heading:flight.yaw},frame.modelCamera);
    assert.ok(axes.flat().every(Number.isFinite));
    close(frame.jet.x,v.cx);
    close(frame.jet.y,v.h*.706);
  }
}
assert.equal(styles.size,5);
console.log('Side-on, banked and rolled-camera silhouettes passed.');
