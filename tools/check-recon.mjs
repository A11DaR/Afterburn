import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {RECON_AIRFRAMES} from '../dist/recon.js';
import {missileStations} from '../dist/missile-stores.js';
import {cockpitFor} from '../dist/cockpits.js';
import {renderScore} from '../dist/music.js';
import {RenderBudget,GRAPHICS_LEVELS} from '../dist/render-budget.js';
import {METRES_PER_UNIT} from '../dist/ground-awareness.js';
import {nightSkyExposure} from '../dist/night-sky.js';
import {AIRCRAFT_DOSSIERS} from '../dist/aircraft-dossiers.js';
import {hangarLoadout,hangarModes} from '../dist/hangar.js';

const view=viewFor(916,565),dt=1/60,fleet=Object.keys(RECON_AIRFRAMES);
assert.equal(fleet.length,14);
assert.deepEqual(Object.keys(AIRCRAFT_DOSSIERS).sort(),[...fleet].sort());
for(const id of fleet){
  const events=[],p=new Flight((type,data)=>events.push([type,data]),()=>.5);
  assert.ok(p.selectMission('night')&&p.selectReconAircraft(id));
  assert.equal(p.modelId,id);
  p.start();
  assert.equal(p.modelId,id);
  assert.deepEqual(p.equipment,RECON_AIRFRAMES[id]);
  assert.ok(p.night&&p.alt>80&&cockpitFor(p)?.screens.length>0);
  assert.equal(nightSkyExposure(p.alt),0);
  assert.deepEqual(p.bots,[]);
  assert.equal(p.lockId,null);
  const rockets=p.rockets,rounds=p.rounds,firstSpeed=p.speed;
  const dossier=AIRCRAFT_DOSSIERS[id],catalogue=hangarLoadout(id,'night');
  assert.ok(dossier.history.length>=2&&dossier.history.every(paragraph=>paragraph.length===2&&paragraph.every(text=>typeof text==='string'&&text.trim())));
  assert.ok(dossier.fact.length===2&&dossier.fact.every(text=>typeof text==='string'&&text.trim()),id+' needs a fact in both languages');
  if(id!=='bomber'){
    assert.ok(dossier.specs.speed.value>0&&dossier.specs.ceiling>0&&dossier.specs.range>0);
    assert.ok(dossier.sources.every(([url])=>url.startsWith('https://'))&&dossier.sources.length>0);
  }else assert.equal(dossier.specs,null);
  assert.equal(hangarModes(id).at(-1),'night');
  assert.equal(catalogue.rounds,rounds);
  assert.equal(catalogue.flares,p.flares);
  assert.equal([...catalogue.missiles.values()].reduce((a,b)=>a+b,0),rockets);
  const fired=[];
  for(let shot=0;shot<=missileStations[id].length;shot++){
    assert.ok(p.missile(view),id+' should launch without lock');
    const {target,station}=p.lastLaunch;
    assert.equal(target,null);
    assert.equal(station.internal,id==='f22'||id==='f35'||id==='su57');
    assert.equal(p.missile(view),false);
    fired.push(station.slot);
    const delay=Math.ceil((p.nextShotAt-p.time)/dt)+1;
    for(let i=0;i<delay;i++)p.step(dt,new Set(['KeyE']),view);
  }
  assert.equal(new Set(fired).size,missileStations[id].length);
  assert.equal(fired[0],fired.at(-1));
  assert.equal(p.rockets,rockets);
  assert.equal(p.rounds,rounds);
  assert.ok(p.roundsFired>0&&p.speed>120&&Math.abs(p.speed-firstSpeed)<180);
  assert.ok(!p.lockId&&p.mode==='live');

  Object.assign(p.lastLaunch,{alt:1.5,pitch:-.70});
  p.moveShots(dt);
  assert.ok(events.some(([type])=>type==='rangeImpact'));
  p.pause();assert.equal(p.selectReconAircraft('f18'),false);p.briefing();
  p.startTraining();assert.equal(p.night,false);assert.equal(p.modelId,'f18');
  p.pause();p.briefing();p.start('dogfight');
  assert.equal(p.night,false);assert.equal(p.rockets,2);assert.equal(p.missile(view),false);
}
assert.equal(hangarLoadout('mig25','intercept').missiles.get('Р-40'),4);
assert.equal(hangarLoadout('f18','dogfight').missiles.get('AIM-9X'),2);
assert.equal(hangarLoadout('f22','dogfight').missiles.get('AIM-120C'),2);
assert.equal(hangarLoadout('f14','patrol').missiles.get('AIM-54A'),2);
assert.equal(hangarLoadout('f14','patrol').rounds,300);
assert.equal(hangarLoadout('su25','desert').missiles.get('Х-25МЛ'),4);
assert.equal(hangarLoadout('bomber','intercept'),null);

const exposureAt=metres=>nightSkyExposure(metres/METRES_PER_UNIT);
assert.equal(exposureAt(1200),0);
assert.ok(exposureAt(1600)>0&&exposureAt(1600)<exposureAt(2000));
assert.ok(Math.abs(exposureAt(2100)-.5)<1e-10);
assert.ok(exposureAt(2800)<exposureAt(3000));
assert.equal(exposureAt(3000),1);

const context={createBuffer(channels,length,rate){
  const data=Array.from({length:channels},()=>new Float32Array(length));
  return {duration:length/rate,getChannelData:i=>data[i]};
}};
const track=renderScore(context,'night'),sample=track.getChannelData(0);
assert.ok(track.duration>40&&track.duration<45);
assert.ok(sample.some(x=>Math.abs(x)>.25));
assert.ok(sample.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
assert.equal(sample[0],0);assert.equal(sample.at(-1),0);

const budget=new RenderBudget();
assert.equal(budget.level,0);
for(let i=0;i<60;i++)budget.sample(1/60,4);
assert.equal(budget.level,0);
for(let i=0;i<45;i++)budget.sample(.06,30);
assert.ok(budget.level>0&&budget.profile.nightRelief<GRAPHICS_LEVELS[0].nightRelief);
for(let i=0;i<100;i++)budget.sample(.06,30);
assert.equal(budget.level,GRAPHICS_LEVELS.length-1);
const reduced=budget.level;
for(let i=0;i<180;i++)budget.sample(1/60,4);
assert.equal(budget.level,reduced);
for(let i=0;i<1600;i++)budget.sample(1/60,4);
assert.equal(budget.level,0);
console.log('All 14 hangar dossiers, sortie loadouts, night airframes, sky, launches, impacts and music passed.');
