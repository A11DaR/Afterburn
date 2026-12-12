import {TAU,clamp,angleDiff,approach,relativeTo,recordTrail} from './geometry.js?v=camera-4';

import {DYNAMICS} from './airframe-dynamics.js?v=tomcat-50';
import {DUEL_OPPONENTS} from './duel-airframes.js?v=cobra-44';
import {botCobra,COBRA_DURATION,COBRA_PITCH} from './cobra.js?v=cobra-44';

export function newOpponent(game,slot) {
  const duel=game.missionId==='dogfight';
  const arcade=game.profile==='arcade';
  const angle=game.yaw+(duel?(arcade?[-.14,.46,-.67]:[-.17,.78,-1.03])[game.wave]:[arcade?.145:.001,.56,2.98,-.85,-2.57][slot]);
  const distance=duel?(arcade?[225,173,145]:[133,112,96])[game.wave]:[arcade?315:225,275,176,308,227][slot];
  const x = game.x + Math.sin(angle)*distance, z = game.z + Math.cos(angle)*distance;
  const heightOffset=duel?[3,10,-6][game.wave]:[2,34,21,48,-12][slot];
  const alt=Math.max(game.heightAt(x,z)+22,game.alt+heightOffset+Math.tan(game.pitch)*distance*.8);
  const heading=duel?angle+Math.PI+(game.wave===1?-.68:.54):game.yaw+[.012,-1.37,.18,1.54,-.4][slot];
  const b = {id:game.nextId++,slot,x,z,alt,heading,pitch:slot===0?game.pitch:0,bank:0,
    speed:slot===0?38:51, side:slot%2===0?1:-1, phase:game.random()*TAU,
    state:'approach',timer:slot===0?4.2:1.4+game.random()*1.5, goalHeading:heading,
    cruiseAlt:alt, hp:100,claimed:false,occluded:false,sightIn:0, history:[],sampleIn:0,
    decoys:slot===0 && game.wave===0?0:1+(game.wave===2 && slot%2===1?1:0),
    reactAt:null, defenseWait:0, attackWait:2.5+game.random()*3.5,
    lastTurn:0,signal:0,aimTime:0};
  b.runner=!duel&&slot===0;b.duelist=duel;
  if(duel){
    b.slot=game.wave;b.state='pursue';b.timer=2.4;b.speed=48+game.wave*4;
    b.pilot=DUEL_OPPONENTS[game.wave];b.model=b.pilot.id;
    b.attackWait=b.pilot.attackDelay;b.decoys=b.pilot.decoys;b.enemyRockets=b.pilot.rounds;
  }
  Object.assign(b,relativeTo(b,game));
  return b;
}

export function newPatrolContact(game,slot){
  const b=newOpponent(game,slot),leader=slot===0;
  const ahead=[500,427,449][slot],cross=[0,-103,111][slot];
  const s=Math.sin(game.trackYaw),c=Math.cos(game.trackYaw);
  const pilot=DUEL_OPPONENTS[leader?1:0];
  const heading=angleDiff(game.trackYaw+Math.PI+[.44,.18,-.27][slot],0);
  Object.assign(b,{x:game.x+ahead*s+cross*c,z:game.z+ahead*c-cross*s,alt:Math.max(38,game.alt+[20,2,32][slot]),
    heading,goalHeading:heading,runner:false,pilot,model:pilot.id,patrol:true,timer:Infinity,
    pitch:0,decoys:leader?1:0,attackWait:4.5+slot*1.45,enemyRockets:leader?2:1});
  b.cruiseAlt=b.alt;
  return Object.assign(b,relativeTo(b,game));
}
export function rotatePatrolPass(game){
  const pass=game.patrolPass,bots=game.bots;
  if(!bots.length||pass&&game.time<pass.until&&bots.some(b=>b.id===pass.id))return;
  const rested=bots.filter(b=>b.hp>25&&!(b.recoverUntil>game.time));
  const pool=rested.length?rested:bots;
  const next=pool.find(b=>b.slot>(pass?.slot??-1))??pool[0];
  game.patrolPass={id:next.id,slot:next.slot,until:game.time+(pass?9.4:11.7)};
  for(const b of bots)b.patrolLead=b===next;
  next.attackWait=Math.max(next.attackWait,1);
}
function changeState(b,state,timer,heading) {
  b.state=state;b.timer=timer;
  if (heading!==undefined)b.goalHeading=heading;
}
export function commitCobraPass(game){
  const course=game.trackYaw,sin=Math.sin(course),cos=Math.cos(course);
  let pursuer=null,nearest=110,crossing=0;
  for(const b of game.bots){
    if(!b.duelist||b.occluded||!['approach','pursue','extend'].includes(b.state))continue;
    const dx=b.x-game.x,dz=b.z-game.z,aft=-(dx*sin+dz*cos),cross=dx*cos-dz*sin;
    if(aft<4||aft>=nearest||Math.abs(cross)>22+aft*.14||Math.abs(b.alt-game.alt)>28||
      Math.abs(angleDiff(b.heading,course))>.54)continue;
    pursuer=b;nearest=aft;crossing=cross;
  }
  if(!pursuer)return;
  // The close pursuer carries its speed forward through the player's sudden braking.
  const heading=course+clamp(Math.atan2(-crossing,nearest+62),-.20,.20);
  changeState(pursuer,'extend',4.2,heading);
  pursuer.cobraPass={course,height:game.alt+3,speed:Math.max(58,pursuer.speed),passed:false};
  pursuer.aimTime=0;
}

export function markIncoming(game, b) {
  if (b.defenseWait>0) return;
  b.reactAt=(b.pilot?.reaction??.44)+game.random()*.21;
}
export function closingShot(game,b,range){
  return game.missiles.some(m=>m.target===b&&!m.free&&Math.hypot(m.x-b.x,m.alt-b.alt,m.z-b.z)<range);
}
// Rival pilots hold a decision for a few seconds. A burst of hits only
// interrupts one pass, so repeated hits cannot freeze an opponent in place.
function reconsider(game,b){
  if(b.runner&&game.exit||b.cobraPass||b.claimed||b.state==='evade')return;
  const hurt=game.time-(b.hitAt??-Infinity)<.8;
  const slow=b.pilot&&b.speed<b.pilot.stall+6;
  if(!hurt&&!slow||game.time<(b.rethinkAt??0))return;
  const turn=b.model==='su35'?1.15:b.model==='su30'?.9:.72;
  const duration=slow?2.9:b.hp<=25?3.3:1.55+game.random()*.75;
  b.side=Math.abs(b.bank)>.35?Math.sign(b.bank):game.random()<.5?-1:1;
  b.recoverUntil=game.time+duration;b.rethinkAt=b.recoverUntil+2;
  b.aimTime=0;
  changeState(b,'extend',duration,b.heading+b.side*(slow?.24:turn));
  if(hurt&&b.patrolLead&&game.patrolPass&&game.bots.length>1)game.patrolPass.until=game.time;
}
function chooseState(game,b) {
  const overshoot=b.duelist&&b.range<160&&Math.abs(angleDiff(b.bearing+Math.PI,b.heading))>1.85;
  if((b.range<(b.pilot?.extendAt??69)||overshoot)&&b.state!=='extend'){
    changeState(b,'extend',(b.pilot?.extendTime??2.2)+game.random(),b.heading+b.side*.35);return;
  }
  if(b.recoverUntil>game.time||b.timer>0 && b.range<515)return;
  if(b.range>470){changeState(b,'pursue',3.5);return;}
  if(b.state==='approach' || b.state==='pursue' || b.state==='extend'){
    if(b.state==='approach' && b.slot===0){changeState(b,'extend',2.6,b.heading+b.side*.82);return;}
    b.side*=-1;
    changeState(b,'flank',3.5+game.random()*2.4);return;
  }
  changeState(b,'pursue',4+game.random()*2);
}
function choosePatrolState(game,b,towardsPlayer){
  if(b.patrolLead===false){
    if(b.state!=='flank'&&(b.state!=='extend'||b.timer<=0))changeState(b,'flank',6.3);
    return;
  }
  if(b.state==='extend'){
    if(b.timer<=0)changeState(b,'flank',7.1+game.random()*2.0);
    return;
  }
  if(b.state==='flank'){
    if(b.timer<=0||b.range<330)changeState(b,'pursue',Infinity);
    return;
  }
  if(b.timer===Infinity&&b.range<315)b.timer=5.9+game.random()*1.6;
  const nearTail=b.range<215&&Math.cos(b.bearing-game.trackYaw)<-.56;
  const passed=b.range<175&&Math.abs(angleDiff(towardsPlayer,b.heading))>1.44;
  if(b.timer>0&&b.range>53&&!nearTail&&!passed)return;
  const side=Math.sin(towardsPlayer-b.heading);
  if(Math.abs(side)>.16)b.side=-Math.sign(side);
  changeState(b,'extend',4.8+game.random()*2.3,b.heading+b.side*.57);
}
export function flyOpponent(game,b,dt) {
  b.timer-=dt;b.attackWait-=dt;b.defenseWait=Math.max(0,b.defenseWait-dt);b.signal=Math.max(0,b.signal-dt);
  Object.assign(b,relativeTo(b,game));
  const towardsPlayer=angleDiff(b.bearing+Math.PI,0);
  const cobra=botCobra(game,b);
  b.cobraLift=COBRA_PITCH*cobra;
  if(cobra&&b.state!=='evade')changeState(b,'evade',COBRA_DURATION,b.heading);
  if (!cobra&&b.reactAt!==null) {
    b.reactAt-=dt;
    if (b.reactAt<=0) {
      b.reactAt=null;
      if(b.claimed&&b.decoys>0&&!closingShot(game,b,b.patrol?110:129)){
        b.reactAt=.10;
      }else if(b.claimed){
        changeState(b,'evade',(b.pilot?.breakTime??1.85)+.55,b.heading+b.side*1.95);
        b.defenseWait=3;b.signal=1.15;
        if(b.decoys>0){
          b.decoys--;game.shedPursuer(b,true);game.emit('botFlare',b);
        }
      }
    }
  }
  if(!cobra)reconsider(game,b);
  if (!cobra&&(b.state!=='evade' || b.timer<=0)){
    if(b.runner&&game.exit)b.state='egress';
    else if(b.patrol)choosePatrolState(game,b,towardsPlayer);
    else chooseState(game,b);
  }
  if(b.cobraPass&&(b.state!=='extend'||b.timer<=0))b.cobraPass=null;
  const cobraPass=b.cobraPass;
  let desired=b.goalHeading, targetAlt=b.cruiseAlt, speed=41+game.wave*2, turn=.67;
  if(b.state==='egress'&&game.exit){
    desired=Math.atan2(game.exit.x-b.x,game.exit.z-b.z)+.028*Math.sin(game.waveTime*.45);
    targetAlt=b.cruiseAlt;speed=39+game.wave*4;turn=.68;
  }else if(b.patrol&&(b.state==='approach'||b.state==='pursue')){
    desired=towardsPlayer;targetAlt=game.alt+(b.slot===0?0:b.side*4);
    speed=clamp(game.speed/9+5+(b.range-140)*.085,45,76);turn=.56;
  }else if(b.state==='pursue'){
    const lead=b.duelist?clamp((b.range-62)*.18,0,49)*(.42+.28*b.slot):0;
    const followX=game.x+Math.sin(game.trackYaw)*lead,followZ=game.z+Math.cos(game.trackYaw)*lead;
    desired=b.range>275||!lead?towardsPlayer:Math.atan2(followX-b.x,followZ-b.z);
    targetAlt=game.alt+12+7*Math.sin(game.time*.51+b.phase);
    speed=clamp(game.speed/9+(b.range-130)*.12,32,77);turn=.84;
  }else if(b.state==='flank'){
    const course=b.patrol?game.trackYaw:game.yaw;
    const cross=course+b.side*Math.PI*.5,lateral=b.patrol?235:128,fwd=b.patrol?146+b.slot*13:48;
    const tx=game.x+Math.sin(cross)*lateral+Math.sin(course)*fwd;
    const tz=game.z+Math.cos(cross)*lateral+Math.cos(course)*fwd;
    desired=Math.atan2(tx-b.x,tz-b.z);
    targetAlt=game.alt+28+12*Math.sin(game.time*.45+b.phase);speed=56;turn=b.patrol?.60:.88;
  }else if(b.state==='extend'){
    targetAlt=cobraPass?.height??Math.max(game.alt+16,b.alt+3);
    speed=cobraPass?.speed??(b.patrol?57:70);turn=.78;
  }else if(b.state==='evade'){
    targetAlt=b.alt+20*b.side;speed=76;turn=2.05;
  }else{
    speed=b.slot===0?38:51;desired=b.goalHeading+Math.sin(game.waveTime*.4+b.phase)*.012;
  }
  const flight=b.pilot??(b.role==='escort'?DUEL_OPPONENTS[1]:null);
  if(flight){speed+=flight.pace;turn*=flight.turn;}
  if(b.model==='su27'&&b.state==='extend')speed+=5;
  if(b.model==='su30'&&b.state==='flank')targetAlt+=21*Math.sin(game.waveTime*.63+b.phase);
  if(b.model==='su35'&&b.state==='pursue')targetAlt+=12*Math.sin(game.waveTime*.97+b.phase);
  if(!cobra&&!cobraPass&&b.state!=='egress'){
    // Personal space and altitude changes keep groups from overlapping.
    if(b.recoverUntil>game.time&&b.state==='extend'){
      targetAlt=b.alt-(b.speed<37?11:2);speed=69;
    }else if(b.state==='flank'||b.state==='extend'){
      const swing=Math.sin(game.time*.62+b.phase);
      targetAlt+=(b.model==='su30'?24:b.model==='su35'?17:10)*swing;
      desired+=.19*Math.sin(game.time*.87+b.phase);
    }
    for(const other of game.bots){
      if(other===b)continue;
      const dx=b.x-other.x,dz=b.z-other.z,dy=b.alt-other.alt;
      if(Math.abs(dx)>57||Math.abs(dz)>57||Math.abs(dy)>40)continue;
      const proximity=1-Math.hypot(dx,dz,dy)/57;
      if(proximity<=0)continue;
      const side= Math.sign(dx*Math.cos(b.heading)-dz*Math.sin(b.heading))||(b.id<other.id?1:-1);
      desired+=side*proximity*.96;
      targetAlt+=(Math.sign(dy)||(b.id<other.id?1:-1))*proximity*33;
    }
  }
  const wear=clamp(1-b.hp/100,0,1);
  turn*=1-.35*wear;speed*=1-.18*wear;
  // Look ahead along the jet's own path. Climb before reaching the ridge.
  const sx=Math.sin(b.heading),cz=Math.cos(b.heading);
  const ahead=Math.max(game.heightAt(b.x+sx*32,b.z+cz*32),game.heightAt(b.x+sx*69,b.z+cz*69));
  const ground=game.heightAt(b.x,b.z);
  targetAlt=Math.max(targetAlt,ahead+24,ground+21);
  const delta=angleDiff(desired,b.heading);
  if(cobra){
    b.attackWait=Math.max(b.attackWait,1.15);b.aimTime=0;
    b.speed=approach(b.speed,31,2.3*cobra,dt);
    b.bank=approach(b.bank,0,6,dt);b.pitch=approach(b.pitch,.02,3.2,dt);
    b.lastTurn=0;
  }else if(flight){
    const model=DYNAMICS[flight.id]??DYNAMICS.su30;
    const airspeed=clamp((b.speed-flight.stall)/22,.16,1.28);
    // Bank must build before the course changes. Loading the wing spends airspeed.
    const wide=b.patrol&&b.state!=='evade',maxBank=wide?.81:1.23;
    const demand=clamp(delta*(wide?1.35:2.15),-maxBank,maxBank);
    const bankStep=flight.bankRate*model.roll*clamp(.53+.5*airspeed,.55,1)*(wide?.68:1)*dt;
    b.bank+=clamp(demand-b.bank,-bankStep,bankStep);
    // Slow jets lose turn authority earlier under load. The AI and player
    // use the same relative roll response and induced-drag coefficients.
    const load=1/Math.max(.32,Math.cos(b.bank));
    const authority=airspeed*flight.lift*clamp(1-.24*(load-1)*(1-airspeed),.58,1);
    const maxTurn=Math.min(Math.abs(delta)/dt,wide?.31:Infinity);
    b.lastTurn=clamp(Math.sin(b.bank)*turn*1.35*authority,-maxTurn,maxTurn);
    const climbLimit=clamp(authority*.66,.14,.72);
    const targetPitch=clamp((targetAlt-b.alt)/72,-.56,climbLimit);
    b.pitch=approach(b.pitch,targetPitch,1.8*flight.lift*model.pitch,dt);
    const bankDrag=(load*load-1)*4.5*model.induced/clamp((b.speed/52)**2,.66,1.4);
    const drag=flight.drag*(bankDrag+17*Math.max(0,Math.sin(b.pitch)));
    const drive=clamp((speed-b.speed)*1.30,-18,flight.accel);
    b.speed=clamp(b.speed+dt*(drive-drag+6*Math.max(0,-Math.sin(b.pitch))),15,100);
  }else{
    b.lastTurn=clamp(delta*1.6,-turn,turn);
    b.bank=approach(b.bank,clamp(b.lastTurn*.93,-1.19,1.19),3.1,dt);
    if(game.profile==='arcade')speed-=clamp((Math.abs(b.bank)-.58)*18,0,11);
    b.speed=approach(b.speed,speed,1.4,dt);
    b.pitch=approach(b.pitch,clamp((targetAlt-b.alt)/76,-.54,.73),2.3,dt);
  }
  b.heading=angleDiff(b.heading+b.lastTurn*dt,0);
  if (ground+12>b.alt)b.pitch=Math.max(b.pitch,.48);
  const step=b.speed*dt, travel=Math.cos(b.pitch)*step;
  b.x+=Math.sin(b.heading)*travel;b.z+=Math.cos(b.heading)*travel;
  b.alt=Math.max(game.heightAt(b.x,b.z)+8,b.alt+Math.sin(b.pitch)*step);
  Object.assign(b,relativeTo(b,game));
  const aheadOfPlayer=cobraPass&&((b.x-game.x)*Math.sin(cobraPass.course)+(b.z-game.z)*Math.cos(cobraPass.course)>12);
  if(aheadOfPlayer&&!cobraPass.passed){
    cobraPass.passed=true;
    b.timer=Math.max(b.timer,2.2);
    game.emit('cobraOvershoot',b);
  }
  b.sightIn-=dt;
  if(b.sightIn<=0){b.occluded=game.terrainBetween(game,b);b.sightIn=.09;}
  const facing=Math.abs(angleDiff(b.bearing+Math.PI,b.heading));
  const ready=!b.occluded&&(b.state==='pursue'||b.state==='approach')&&b.range<440&&facing<.72&&Math.abs(b.pitch+b.elev)<.63;
  b.aimTime=clamp((b.aimTime??0)+dt*(ready?1:-2.8),0,.95);
  recordTrail(b,dt,.105,21);
}
export function attackScore(game,b) {
  if(b.enemyRockets===0 || b.attackWait>0 || b.occluded || b.state==='evade' || b.state==='extend' || b.range<52 || b.range>490)return -Infinity;
  if((b.aimTime??Infinity)<(b.pilot?.focus??.35)||b.patrolLead===false)return -Infinity;
  const towards=angleDiff(b.bearing+Math.PI,0);
  const error=Math.abs(angleDiff(towards,b.heading));
  const behind=Math.cos(b.bearing-game.yaw);
  if(b.patrol&&(b.state==='flank'||b.range>355||error>.68||behind<-.48))return -Infinity;
  if(error>.97 || Math.abs(b.pitch+b.elev)>.72)return -Infinity;
  return 1.5-error-Math.abs(b.range-185)*.0015+(!b.patrol&&behind<0?.22:0);
}
