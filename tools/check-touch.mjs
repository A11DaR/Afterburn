import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {bindFlightStick,bindFlightButtons} from '../dist/pilot-input.js';
import {canvasSize,GRAPHICS_LEVELS,RenderBudget} from '../dist/render-budget.js';

class TouchTarget extends EventTarget{
  constructor(){
    super();
    const classes=new Set(),styles=new Map();
    this.classList={add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)};
    this.style={setProperty:(name,value)=>styles.set(name,value),removeProperty:name=>styles.delete(name)};
    this.captured=new Set();
  }
  event(name,pointerId,x=50,y=50){
    const event=new Event(name,{cancelable:true});
    Object.assign(event,{pointerId,clientX:x,clientY:y,button:0});
    this.dispatchEvent(event);
  }
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}
  hasPointerCapture(id){return this.captured.has(id);}
  setPointerCapture(id){this.captured.add(id);}
  releasePointerCapture(id){this.captured.delete(id);this.event('lostpointercapture',id);}
}

const stick=new TouchTarget(),brake=new TouchTarget(),gun=new TouchTarget();
const keys=new Set(),view=viewFor(540,280),calls=[];
const flight=new Flight(type=>calls.push(type),()=>.41);
const clearStick=bindFlightStick(stick,flight,()=>flight.mode==='live');
const clearButtons=bindFlightButtons(new Map([['KeyX',brake],['KeyE',gun]]),key=>keys.add(key),key=>keys.delete(key));
const step=seconds=>{for(let i=0;i<seconds*60;i++)flight.step(1/60,keys,view);};

flight.selectInterceptStart('runway');
flight.start('intercept');
stick.event('pointerdown',1);
assert.equal(Math.abs(flight.touchStick.y),0);
stick.event('pointermove',1,50,2);
assert.equal(flight.touchStick.y,1);
flight.manualThrottle=.42;
step(4);
assert.ok(flight.speed>4&&!flight.boost);
flight.manualThrottle=1;
for(let i=0;i<110&&flight.raid.onGround&&flight.mode==='live';i++)step(.5);
assert.equal(flight.raid.onGround,false);
assert.equal(flight.mode,'live');
assert.ok(flight.raid.director&&flight.boost);
flight.pause();flight.resume();
assert.equal(flight.manualThrottle,1);
brake.event('pointerdown',2);
brake.event('pointerup',999);
assert.ok(keys.has('KeyX'));
brake.event('pointercancel',2);
stick.event('pointerup',1);
assert.equal(flight.touchStick,null);
assert.ok(!keys.has('KeyX')&&!brake.classList.contains('held'));

flight.briefing();flight.setProfile('classic');flight.start('night');
const bank=flight.bank;
stick.event('pointerdown',3,79,32);
gun.event('pointerdown',4);
assert.ok(stick.hasPointerCapture(3)&&gun.hasPointerCapture(4));
step(.30);
assert.ok(flight.bank>bank+.02&&calls.includes('gun'));
gun.event('pointerup',4);
assert.ok(!keys.has('KeyE')&&flight.touchStick.x>.3);
stick.releasePointerCapture(3);
assert.equal(flight.touchStick,null);
stick.event('pointerdown',5,55,15);brake.event('pointerdown',6);
clearStick();clearButtons();clearStick();clearButtons();
assert.equal(flight.touchStick,null);
assert.ok(!keys.size&&!stick.captured.size&&!brake.captured.size);

for(const mode of ['night','desert','intercept']){
  const simulate=setting=>{
    const p=new Flight(()=>{},()=>.41);
    p.setProfile('classic');p.selectInterceptStart('air');p.start(mode);
    p.manualThrottle=setting;
    for(let i=0;i<180;i++)p.step(1/60,keys,view);
    assert.equal(p.mode,'live');
    return p;
  };
  const idle=simulate(.12),full=simulate(.96);
  assert.ok(full.boost&&!idle.boost&&full.speed>idle.speed+2,mode+' responds to the throttle');
  assert.equal(full.manualThrottle,.96);
  assert.ok(full.cutThrust());
  assert.equal(full.manualThrottle,0);
  assert.ok(!full.boost);

  const cruise=simulate(.42),nominal=cruise.throttle;
  const boostKeys=new Set(['ShiftLeft']),brakeKeys=new Set(['KeyX']);
  for(let i=0;i<90;i++)cruise.step(1/60,boostKeys,view);
  const boosted=cruise.throttle;
  assert.ok(cruise.boost&&boosted>nominal+40,mode+' allows keyboard boost above the lever setting');
  for(let i=0;i<90;i++)cruise.step(1/60,keys,view);
  assert.ok(!cruise.boost&&cruise.throttle<boosted-30);
  const released=cruise.throttle;
  for(let i=0;i<90;i++)cruise.step(1/60,brakeKeys,view);
  const braked=cruise.throttle;
  assert.ok(cruise.braking&&braked<released-35);
  for(let i=0;i<90;i++)cruise.step(1/60,keys,view);
  assert.ok(!cruise.braking&&cruise.throttle>braked+35);
  assert.equal(cruise.manualThrottle,.42);
}

const desktop=new RenderBudget(),mobile=new RenderBudget(true);
assert.equal(desktop.profile,GRAPHICS_LEVELS[0]);
assert.equal(desktop.frameTime,1/60);
assert.equal(mobile.profile,GRAPHICS_LEVELS[2]);
assert.equal(mobile.frameTime,1/30);
for(let i=0;i<180;i++)mobile.sample(1/30,8);
assert.equal(mobile.level,0);
for(let i=0;i<100;i++)mobile.sample(.065,34);
assert.ok(mobile.level>0);
for(let i=0;i<720;i++)mobile.sample(1/30,8);
assert.equal(mobile.level,0);
for(const dimensions of [[390,760],[844,320],[1200,810]]){
  const {w,h}=canvasSize(...dimensions,true);
  assert.ok(w*h<149000&&w<=620);
  assert.ok(Math.abs(w/h-dimensions[0]/dimensions[1])<.008);
}
assert.deepEqual(canvasSize(1280,720),{w:1114,h:627});
assert.deepEqual(canvasSize(1280,720,false,2),{w:909,h:511});
console.log('Touch steering, throttle, keyboard overrides, runway departure, pause and mobile render budget passed.');
