import {PHYSICS_TICK,simulationTicks} from '../dist/simulation.js';
import {clipDeckShadow} from '../dist/carrier-art.js';
import {carrierAt,deckHalfWidth} from '../dist/landing.js';
import assert from 'node:assert/strict';
import {Flight,project,viewFor} from '../dist/flight.js';
import {RECON_AIRFRAMES} from '../dist/recon.js';
import {drawInterceptContact,planform,engineOutlets,wheelContacts} from '../dist/intercept-art.js';
import {stillView} from '../dist/chase-camera.js';
import {FlightTrails} from '../dist/flight-trails.js';
import {sortieAltitude,flightDensity,machNumber} from '../dist/interceptor-physics.js';

// Run the real triangle rasterizer and inspect its output without a browser.
class BufferCanvas {
  constructor(width,height){this.width=width;this.height=height;}
  getContext(){
    return {createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
      putImageData:image=>{this.image=image;}};
  }
}
globalThis.OffscreenCanvas=BufferCanvas;
const v=viewFor(960,540),fleet=Object.keys(RECON_AIRFRAMES),level=()=>0;
let rendered=0;
const ctx={canvas:{width:v.w,height:v.h},save(){},restore(){},drawImage(source,...args){
  assert.ok(args.every(Number.isFinite));
  assert.ok(source.image.data.some((n,i)=>i%4===3&&n>0));
  rendered++;
}};
function start(id,altitude=10000){
  const events=[],p=new Flight(type=>events.push(type),()=>.51);
  assert.ok(p.selectMission('night')&&p.selectReconAircraft(id)&&p.setReconSettings({altitude}));
  p.start();
  assert.ok(Math.abs(sortieAltitude(p)-altitude)<.1);
  assert.ok(Math.abs(p.mach-machNumber(p.speed,altitude))<.001);
  return {p,events};
}
for(const id of fleet){
  const {p,events}=start(id),trails=new FlightTrails();
  assert.ok(flightDensity(p)<flightDensity(start(id,1200).p));
  assert.ok(planform(id,.68).flat().every(Number.isFinite),id);
  const outlets=engineOutlets(id);
  assert.ok(outlets.length>0&&outlets.flat().every(Number.isFinite)&&wheelContacts(id).flat().every(Number.isFinite));
  const mock=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>assert.ok(args.every(Number.isFinite)))});
  const braking=new Set(['ShiftLeft','KeyX']);
  for(let i=0;i<185;i++){
    p.step(1/60,braking,v);trails.sample(p);
    if(!i)assert.ok(!events.includes('sonicBoom'));
    assert.ok(!p.boost&&p.braking,id);
    assert.ok([p.alt,p.speed,p.mach,p.accel,p.bank,p.wingFlex,p.brakePose,p.burner].every(Number.isFinite),id);
  }
  assert.equal(p.mode,'live',id);
  assert.ok(p.brakePose>.95&&p.burner<.01);
  assert.ok(trails.points.length>1&&trails.points.length<=58,id);
  const pose=stillView(p,v,level,{azimuth:0,elevation:.22,zoom:1});
  pose.jet.viewAxes=[[1,0,0,0],[0,-1,0,0],[0,0,1,0]];
  trails.draw(mock,v,pose.camera,p,pose.jet,false);
  trails.sample(start(id,1200).p);assert.equal(trails.points.length,0);
  for(const gear of [0,1])for(const azimuth of [0,1.42,Math.PI]){
    const camera=stillView(p,v,level,{azimuth,elevation:gear?-.3:.5,zoom:1.1}).camera;
    const mid=project(p,camera,v);
    assert.ok(Math.hypot(mid.x-v.cx,mid.y-v.cy)<.01);
    const count=rendered;
    drawInterceptContact(ctx,v.cx,v.cy,193,azimuth,.2,id,gear?-.39:.52,
      {gear,wingFlex:gear?-.08:.12,brakePose:p.brakePose,wingSweep:gear?0:.53,
        aileronAngle:19,flapAngle:23,powered:false,showMounts:true,rounds:p.rockets});
    assert.equal(rendered,count+1,id);
  }
}
// At the aft launch position, close orbit shots put the tail past the deck.
const launch=new Flight(()=>{},()=>.5);
launch.selectPatrolAircraft('f14');launch.start('patrol');
const deck=carrierAt(launch);
for(const z of [1,12,112]){
  const poly=planform('f14',0).map(([u,w])=>({x:launch.x+10*u,z:deck.z+z+10*w-2}));
  const clipped=clipDeckShadow(deck,poly);
  assert.ok(clipped.length>=3&&clipped.some(p=>!poly.includes(p)));
  for(const p of clipped){
    const t=p.z-deck.z;
    assert.ok(t>=-1e-6&&t<=116.000001);
    assert.ok(Math.abs(p.x-deck.x)<=deckHalfWidth(Math.min(116,Math.max(0,t)))+1e-5);
  }
}
const near=stillView({...start('f18').p,alt:1},v,level,{azimuth:.8,elevation:-1.3,zoom:1}).camera;
assert.ok(near.alt>=.69);
const speeds=[30,60,90,120,144].map(hz=>{
  const {p}=start('f18',3000);
  let credit=0;const keys=new Set(['KeyW','KeyD']);
  for(let i=0;i<2*hz;i++){
    credit+=1/hz;
    const ticks=simulationTicks(credit);
    credit-=ticks*PHYSICS_TICK;
    for(let j=0;j<ticks;j++)p.step(PHYSICS_TICK,keys,v);
  }
  assert.ok(Math.abs(p.time-2)<1e-7);
  return p.speed;
});
assert.ok(Math.max(...speeds)-Math.min(...speeds)<1e-5,JSON.stringify(speeds));
console.log({models:fleet.length,rendered,turnSpeeds:speeds.map(x=>x.toFixed(2))});
