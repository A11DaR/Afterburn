import assert from 'node:assert/strict';
import {Flight,cobraCanDivert,relativeTo,viewFor} from '../dist/flight.js';
import {COBRA_DURATION} from '../dist/cobra.js';

const view=viewFor(1000,650),neutral=new Set(),boost=new Set(['ShiftLeft']);
const pull=new Set(['ShiftLeft','KeyW']),push=new Set(['ShiftLeft','KeyS']);

function duel(profile='arcade'){
  const events=[];
  const game=new Flight((type,data)=>events.push({type,data}),()=>.72);
  game.setProfile(profile);
  game.selectDuelAircraft('su27');
  game.start('dogfight');
  game.alt=game.clearance=200;
  game.fireWait=game.nextAirBurst=Infinity;
  return {game,events,bot:game.bots[0]};
}

function fly(game,seconds,hz,keys=neutral){
  for(let tick=0;tick<Math.ceil(seconds*hz);tick++)game.step(1/hz,keys,view);
}

function checkMissile(hz,timing,front=false){
  const {game,events,bot}=duel();
  Object.assign(bot,{x:game.x+3,z:game.z+(front?182:-182),alt:game.alt+1,heading:front?Math.PI:0});
  game.flares=0;
  assert.ok(game.toggleLimiter());
  const missile=game.launchThreat(bot);
  if(timing==='early')assert.ok(game.startCobra());
  while(game.threats.includes(missile)&&!missile.free&&game.time<5){
    if(timing==='close'&&cobraCanDivert(missile)&&!game.cobraActive)assert.ok(game.startCobra());
    game.step(1/hz,neutral,view);
  }
  assert.equal(game.flares,0);
  if(timing==='close'){
    assert.ok(missile.free);
    assert.equal(game.hull,100);
    assert.equal(events.filter(e=>e.type==='dodged'&&e.data==='cobra').length,1);
    return;
  }
  assert.ok(game.hull<100);
  assert.ok(events.some(e=>e.type==='damage'&&e.data.cause==='missile'));
  assert.ok(!events.some(e=>e.type==='dodged'&&e.data==='cobra'));
}

for(const hz of [60,120]){
  checkMissile(hz,'never');
  checkMissile(hz,'early');
  checkMissile(hz,'close');
  checkMissile(hz,'close',true);

  for(const profile of ['arcade','classic']){
    const {game,events,bot}=duel(profile);
    Object.assign(bot,{x:game.x+2,z:game.z-50,alt:game.alt+10,heading:.04,goalHeading:.04,
      pitch:0,bank:0,state:'pursue',speed:48,timer:2});
    const entry=game.speed;
    assert.ok(game.toggleLimiter()&&game.startCobra());
    fly(game,COBRA_DURATION+.02,hz);
    const recoverySpeed=game.speed;
    assert.equal(game.cobraActive,false);
    assert.ok(recoverySpeed<entry*.48,`${profile}: ${entry} → ${recoverySpeed}`);
    assert.equal(game.startCobra(),false);
    for(let tick=0;tick<Math.ceil(2.5*hz);tick++){
      const error=relativeTo(bot,game).elev-game.pitch;
      const keys=bot.z-game.z<33||Math.abs(error)<.053?boost:error>0?pull:push;
      game.step(1/hz,keys,view);
    }
    assert.ok(bot.z-game.z>40);
    assert.ok(Math.abs(bot.heading-game.trackYaw)<.22);
    assert.equal(events.filter(e=>e.type==='cobraOvershoot'&&e.data===bot).length,1);
    assert.ok(events.some(e=>e.type==='locked'&&e.data===bot));
    fly(game,2,hz,boost);
    assert.ok(game.speed>recoverySpeed+75);
    assert.equal(game.mode,'live');
  }
}

const {game,bot}=duel();
assert.ok(game.toggleLimiter()&&game.startCobra());
assert.equal(bot.cobraPass,undefined);
assert.ok(!cobraCanDivert({kind:'sam',ttl:.2}));
assert.ok(!cobraCanDivert({training:true,ttl:.2}));
console.log('Cobra sheds close missiles without flares and preserves the danger of an early maneuver.');
console.log('Speed drops by over 52%, the close pursuer passes ahead, and the player can recover speed and lock on.');
