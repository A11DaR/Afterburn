// Normal flight controls for the two end-to-end sorties: preserve turning speed,
// unload a stalled wing and clear the terrain before resuming pursuit.
export function manageEnergy(plane,keys){
  const assisted=plane.profile==='arcade';
  if(plane.speed<(assisted?430:410))keys.add('ShiftLeft');
  if(!plane.flares&&!plane.roll&&plane.threats.some(t=>!t.free&&t.ttl<1.75))plane.startRoll();
  if(plane.stalled||plane.aoa>(assisted?19:17)||plane.gLoad>8.8){
    keys.delete('KeyW');plane.pointerAim=null;
    if(plane.speed<320){keys.delete('KeyA');keys.delete('KeyD');}
  }
  if(plane.clearance<35&&plane.pathPitch<-.05){
    keys.delete('KeyS');keys.delete('KeyA');keys.delete('KeyD');plane.pointerAim=null;
    if(plane.aoa<18&&plane.gLoad<8.8)keys.add('KeyW');
  }
}

// Victory requires a completed landing. Fly the return using the same switch as the UI.
export function land(plane,view){
  if(plane.mode!=='live'||!plane.recovery)return;
  if(!plane.recovery.assisted)plane.toggleApproach();
  const idle=new Set();
  for(let i=0;i<60*540&&plane.mode==='live';i++)plane.step(1/60,idle,view);
}
export function launch(plane,view){
  const power=new Set(['ShiftLeft']),idle=new Set();
  for(let i=0;i<60*24&&plane.mode==='live'&&!plane.bots.length;i++){
    plane.step(1/60,plane.onCarrier?power:idle,view);
  }
}
