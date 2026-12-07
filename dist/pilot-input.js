import {clamp} from './geometry.js?v=camera-4';
import {pointFromScreen} from './pilot-assist.js?v=free-flight-35';

export function stickAxes(dx,dy,radius,deadZone=.12){
  const length=Math.hypot(dx,dy);
  const gain=clamp((length/radius-deadZone)/(1-deadZone),0,1),scale=length?gain/length:0;
  return {x:dx*scale,y:-dy*scale};
}

export function bindPointControls(world,p,getDisplay,stick,touchMode=()=>false){
  let touchId=null,originX=0,originY=0,lastDevice='';
  let radarPress=null;
  const available=()=>p.mode==='live'&&p.profile==='arcade'&&!p.rear&&!p.wingLoss&&!p.onCarrier&&
    !p.rollingOut&&!p.recovery?.assisted&&!p.bombBay?.loss&&getDisplay()?.camera;
  function canvasPoint(e,v){
    const rect=world.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*v.w/rect.width,y:(e.clientY-rect.top)*v.h/rect.height};
  }
  function clearRadarPress(){
    const press=radarPress;
    if(press)clearTimeout(press.timer);
    radarPress=null;
    return press;
  }
  function aimAt(e){
    const display=getDisplay(),v=display.v,{x,y}=canvasPoint(e,v);
    if(Math.hypot(x-v.cx,y-v.cy)<Math.max(6,v.r*.42)){
      p.pointerAim=null;return;
    }
    p.pointerAim=pointFromScreen(p,display.camera,v,x,y);
  }
  function slide(e){
    const axes=stickAxes(e.clientX-originX,e.clientY-originY,44,p.controlTuning?.deadZone);
    p.touchStick=axes;
    stick.style.setProperty('--knob-x',axes.x*25+'px');stick.style.setProperty('--knob-y',-axes.y*25+'px');
  }
  world.addEventListener('pointerdown',e=>{
    lastDevice=e.pointerType;
    if(e.pointerType==='touch'&&touchMode())return;
    if(!available()||(p.recovery&&e.pointerType!=='touch'))return;
    world.focus({preventScroll:true});
    if(e.pointerType==='touch'){
      const rect=world.getBoundingClientRect();
      if(touchId!==null||e.clientX>rect.left+rect.width*.58)return;
      e.preventDefault();world.setPointerCapture(e.pointerId);
      touchId=e.pointerId;originX=e.clientX;originY=e.clientY;p.pointerAim=null;
      stick.style.left=(originX-rect.left)+'px';stick.style.top=(originY-rect.top)+'px';
      stick.hidden=false;slide(e);
    }
  });
  // Separate mouse-button transitions still fire when the other button is held.
  world.addEventListener('mousedown',e=>{
    if(lastDevice==='touch'||e.sourceCapabilities?.firesTouchEvents||(e.button!==0&&e.button!==2))return;
    const display=getDisplay();
    if(e.button===0&&lastDevice!=='pen'&&p.canTapRadar&&display?.v){
      const {x,y}=canvasPoint(e,display.v),target=display.radarContactAt(x,y);
      if(target){
        e.preventDefault();world.focus({preventScroll:true});
        clearRadarPress();
        const press={target,x:e.clientX,y:e.clientY};
        press.timer=setTimeout(()=>{
          if(radarPress!==press)return;
          clearRadarPress();
          if(!p.recovery&&available()){p.mouseGun=true;p.gun(getDisplay().v);}
        },240);
        radarPress=press;
        return;
      }
    }
    if(p.recovery||!available())return;
    e.preventDefault();
    if(!p.pointerAim&&!display.orbiting)aimAt(e);
    if(e.button===0){p.mouseGun=true;p.gun(display.v);}
    if(e.button===2)p.missile(display.v);
  });
  world.addEventListener('contextmenu',e=>{if(available()||(p.mode==='live'&&p.recovery))e.preventDefault();});
  world.addEventListener('pointermove',e=>{
    lastDevice=e.pointerType;
    if(!available())return;
    if(e.pointerType==='touch'){if(e.pointerId===touchId){e.preventDefault();slide(e);}return;}
    if(!p.recovery&&touchId===null&&!getDisplay().orbiting)aimAt(e);
  });
  world.addEventListener('pointerleave',e=>{
    if(e.pointerType!=='touch'){p.pointerAim=null;p.mouseGun=false;clearRadarPress();}
  });
  function release(e){
    if(e.pointerId===touchId){touchId=null;p.touchStick=null;stick.hidden=true;}
    if(e.pointerType!=='touch'&&!(e.buttons&1))p.mouseGun=false;
  }
  window.addEventListener('mouseup',e=>{
    if(e.button!==0)return;
    const press=clearRadarPress();
    p.mouseGun=false;
    if(press&&e.target===world&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<10)p.tapRadar(press.target);
  });
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')clearRadarPress();release(e);});
  world.addEventListener('lostpointercapture',release);
  return ()=>{
    if(touchId!==null&&world.hasPointerCapture(touchId))world.releasePointerCapture(touchId);
    touchId=null;stick.hidden=true;clearRadarPress();p.releasePilot();
  };
}

export function bindFlightStick(stick,p,active){
  let pointer=null,centerX=0,centerY=0,radius=1;
  function move(e){
    if(e.pointerId!==pointer)return;
    const axes=stickAxes(e.clientX-centerX,e.clientY-centerY,radius,p.controlTuning?.deadZone);
    p.pointerAim=null;
    p.touchStick=axes;
    stick.style.setProperty('--knob-x',axes.x*radius*.64+'px');
    stick.style.setProperty('--knob-y',-axes.y*radius*.64+'px');
  }
  function clear(){
    const id=pointer;pointer=null;
    if(id===null)return;
    p.touchStick=null;
    stick.classList.remove('held');
    stick.style.removeProperty('--knob-x');
    stick.style.removeProperty('--knob-y');
    if(stick.hasPointerCapture(id))stick.releasePointerCapture(id);
  }
  stick.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer!==null||!active())return;
    const rect=stick.getBoundingClientRect();
    e.preventDefault();
    pointer=e.pointerId;centerX=rect.left+rect.width*.5;centerY=rect.top+rect.height*.5;
    radius=Math.max(1,rect.width*.43);
    stick.setPointerCapture(pointer);
    stick.classList.add('held');move(e);
  });
  stick.addEventListener('pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    stick.addEventListener(name,e=>{if(e.pointerId===pointer)clear();});
  }
  return clear;
}

export function bindFlightButtons(buttons,press,release){
  const cleanups=[];
  for(const [code,button] of buttons){
    let pointer=null,keyTap=null;
    const hold=()=>{button.classList.add('held');press(code);};
    function clear(){
      if(pointer===null&&keyTap===null)return;
      const id=pointer;pointer=null;
      clearTimeout(keyTap);keyTap=null;
      button.classList.remove('held');release(code);
      if(id!==null&&button.hasPointerCapture(id))button.releasePointerCapture(id);
    }
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0||pointer!==null||button.disabled)return;
      e.preventDefault();
      clear();pointer=e.pointerId;button.setPointerCapture(pointer);hold();
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture']){
      button.addEventListener(name,e=>{if(e.pointerId===pointer)clear();});
    }
    button.addEventListener('click',e=>{
      if(e.detail!==0||pointer!==null||keyTap!==null||button.disabled)return;
      keyTap=setTimeout(clear,160);hold();
    });
    cleanups.push(clear);
  }
  return ()=>{for(const clear of cleanups)clear();};
}

