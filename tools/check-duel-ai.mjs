import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {RIVALS} from '../dist/duel-airframes.js';
import {newPatrolContact} from '../dist/opponents.js';

const view=viewFor(896,430),idle=new Set(),ids=['f22','f16','su57','su30'];
assert.deepEqual(Object.keys(RIVALS).sort(),[...ids].sort());
const newGame=(seed=.53,emit=()=>{})=>new Flight(emit,()=>seed);
for(const id of ids){
  for(const profile of ['arcade','classic'])for(const seed of [.18,.78]){
    const events=[];
    const g=newGame(seed,type=>events.push([type,g.waveTime]));
    g.setProfile(profile);
    assert.equal(g.selectRival('missing'),false);
    assert.ok(g.selectRival(id));
    assert.ok(g.selectDuelAircraft('su57'));
    g.start('dogfight');
    const bot=g.bots[0];
    assert.equal(g.modelId,'su57');assert.equal(g.rival,id);
    assert.equal(g.goal,1);assert.equal(g.bots.length,1);assert.equal(bot.model,id);
    assert.equal(bot.hp,100);assert.equal(g.hull,100);
    assert.equal(g.selectRival('series'),false);
    assert.equal(Math.sign(bot.bearing),seed<.5?-1:1);
    const dt=profile==='classic'?1/60:1/120;
    g.step(dt,idle,view);
    const memory=structuredClone(bot.duel);
    g.pause();g.step(1,idle,view);assert.deepEqual(bot.duel,memory);g.resume();
    for(let i=0;i<12/dt&&g.mode==='live';i++)g.step(dt,idle,view);
    const action=events.find(([t])=>t==='warning'||t==='airGun');
    assert.ok(action&&action[1]>=1&&action[1]<3.1,id+' opening');
    assert.ok(g.hull<100,id+' must pressure a passive player');
    const initial=bot.duel;
    g.start('dogfight');
    assert.equal(g.bots[0].model,id);assert.notEqual(g.bots[0].duel,initial);
    g.pause();g.briefing();g.start('patrol');
    assert.equal(g.rival,null);assert.equal(newPatrolContact(g,0).duel,undefined);
  }
  const g=newGame();g.selectRival(id);g.start('dogfight');
  const bot=g.bots[0],states=new Set();
  // Isolate movement and check that a chase never settles into one fixed orbit.
  g.fireWait=g.nextAirBurst=Infinity;
  const left=new Set(['KeyA']),right=new Set(['KeyD']);
  for(let i=0;i<120*25;i++){
    g.step(1/120,i%600<300?right:left,view);
    assert.ok([bot.x,bot.z,bot.alt,bot.speed,bot.bank,bot.pitch,bot.heading].every(Number.isFinite));
    states.add(bot.state);
  }
  assert.equal(g.mode,'live');assert.ok(bot.duel.passes>0);
  assert.ok(states.has('extend')&&states.has('pursue'));
  g.pause();g.briefing();assert.ok(g.selectRival('series'));g.start('dogfight');
  assert.equal(g.goal,3);assert.equal(g.rival,null);
  for(const [i,model] of ['su27','su30','su35'].entries()){
    g.wave=i;g.spawnWave();assert.equal(g.bots[0].model,model);
    assert.equal(g.bots[0].duel.passes,0);
  }
}
console.log('Four selectable pilots, 16 openings, sustained pursuit, new rounds, series and mode isolation passed.');
