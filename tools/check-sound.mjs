// Run with node tools/check-sound.mjs. No browser, microphone or network needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {RECON_AIRFRAMES} from '../dist/recon.js';
import {Flight} from '../dist/flight.js';
import {motors,soundState,tension} from '../dist/flight-sound.js';
import {Radio} from '../dist/audio.js';
import {LINES} from '../dist/voice-lines.js';
import {WARNINGS,warningClip,warningMask} from '../dist/warnings.js';
import {exchange} from '../dist/comms.js';

const unique=new Set();
function checkClip(path,rate){
  const b=readFileSync(new URL('../dist/'+path,import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF',path);
  assert.equal(b.toString('ascii',8,12),'WAVE');
  assert.equal(b.readUInt16LE(22),1);
  assert.equal(b.readUInt32LE(24),rate);
  assert.equal(b.readUInt16LE(34),16);
  assert.equal(b.readUInt32LE(40)+44,b.length);
  let peak=0,sum=0;
  for(let i=44;i<b.length;i+=2){
    const v=b.readInt16LE(i)/32768;
    sum+=v*v;peak=Math.max(peak,Math.abs(v));
  }
  assert.ok(b.length>rate*.7&&peak<.99&&Math.sqrt(sum*2/(b.length-44))>.075,path);
  unique.add(createHash('sha256').update(b).digest('hex'));
}
for(const lang of ['ru','en']){
  for(const key in LINES)checkClip('art/voice/radio/'+lang+'/'+key+'.wav',16000);
  for(const warning of WARNINGS)checkClip(warningClip(warning,lang),22050);
}
assert.equal(unique.size,108);
assert.deepEqual(Object.keys(motors).sort(),Object.keys(RECON_AIRFRAMES).sort());
assert.equal(new Set(Object.values(motors).map(JSON.stringify)).size,14);

class Param {
  setValueAtTime(v,t){assert.ok(Number.isFinite(t));assert.ok(Number.isFinite(v));this.value=v;}
  setTargetAtTime(v,t,lag){assert.ok(lag>0);this.setValueAtTime(v,t);}
  linearRampToValueAtTime(v,t){this.setValueAtTime(v,t);}
  exponentialRampToValueAtTime(v,t){assert.ok(v>0);this.setValueAtTime(v,t);}
  cancelScheduledValues(){}
}
class Unit {
  constructor(){
    for(const key of 'gain frequency pan Q threshold knee ratio attack release playbackRate'.split(' '))this[key]=new Param();
  }
  connect(to){assert.ok(to);this.to=to;}
  disconnect(){this.to=null;}
  start(t,offset){this.startAt=t;this.offset=offset;}
  stop(){this.stopped=true;}
  setPeriodicWave(w){this.wave=w;}
}
class Context {
  currentTime=1;sampleRate=44100;destination=new Unit();
  createBuffer(n,length,rate){
    const channels=Array.from({length:n},()=>new Float32Array(length));
    return {duration:length/rate,getChannelData:i=>channels[i]};
  }
  createPeriodicWave(_,a){return a;}
}
for(const what of ['Gain','BufferSource','Oscillator','DynamicsCompressor','BiquadFilter','StereoPanner']){
  Context.prototype['create'+what]=()=>new Unit();
}
globalThis.window={AudioContext:Context};
const prefs=new Map();
globalThis.localStorage={setItem:(k,v)=>prefs.set(k,v),getItem:k=>prefs.get(k)};
const radio=new Radio(),captions=[];
radio.loadClip=async path=>({path});
radio.caption=line=>captions.push(line);
radio.activate();
assert.ok(radio.scene);
radio.mix('engine',.53);assert.equal(new Radio().levels.engine,.53);
radio.resetMix();
radio.setCamera(true);const outside=radio.cabin.frequency.value;
radio.setCamera(false);assert.ok(radio.cabin.frequency.value<outside&&radio.shell.gain.value<1);
assert.equal(radio.bus.engine.to,radio.shell);
assert.equal(radio.bus.radio.to,radio.output);
assert.equal(radio.bus.voice.to,radio.output);
for(const id in motors){
  const g=new Flight(()=>{},()=>.5);
  g.selectMission('night');g.selectReconAircraft(id);g.start();
  const state=soundState(g,false);
  assert.equal(state.spec,motors[id]);
  radio.scene.update(g,false);
  const [l,r]=radio.scene.bank;
  assert.ok(l.out.gain.value>0);
  assert.equal(r.out.gain.value===0,g.singleMotor);
  assert.equal(tension(g),0);
}
const g=new Flight(()=>{},()=>.5);g.start('dogfight');
assert.ok(tension(g)>0&&tension(g)<1);
g.engineState='fire';assert.equal(tension(g),1);g.engineState='running';
radio.flight(true);
g.systems.engines[0]=0;g.lastHitSide=-1;g.hull=45;g.gLoad=7;
g.systems.leaks[0]=1;g.systems.bus=2;
for(const id of ['leak','power-loss','reserve'])assert.ok(warningMask(g)&WARNINGS.find(w=>w.id===id).bit);
for(let i=0;i<15;i++){radio.ctx.currentTime+=.09;radio.engineSpeed(g);}
assert.equal(radio.scene.bank[0].out.gain.value,0);
assert.ok(radio.scene.bank[1].out.gain.value>0);
assert.ok(radio.scene.jet.volume.value>0&&radio.scene.wind.pan.value<0);
assert.ok(radio.scene.strain>.75&&radio.scene.mask.volume.value>0);
radio.setCamera(true);radio.engineSpeed(g);assert.equal(radio.scene.jet.volume.value,0);
g.gLoad=1;
for(let i=0;i<150;i++){radio.ctx.currentTime+=.09;radio.engineSpeed(g);}
assert.equal(radio.scene.mask.volume.value,0);
for(const track of ['flight','strike']){
  radio.setMusicTrack(track);
  const m=radio.music.playback;
  assert.equal(m.source.startAt,m.drive.startAt);
  assert.equal(m.drive.buffer.duration,m.source.buffer.duration);
  assert.ok(m.drive.buffer.getChannelData(0).some(v=>v>.02));
  radio.music.setTension(1);assert.ok(m.driveLevel.gain.value>.9);
  radio.music.setTension(0);assert.equal(m.driveLevel.gain.value,0);
}
radio.setMusicTrack('night');assert.ok(!radio.music.playback.drive);
radio.setLanguage('ru');
const tick=()=>new Promise(r=>setImmediate(r));
radio.comms.request(['check','copy']);await tick();
assert.equal(captions.at(-1).who,'tower');
assert.ok(radio.comms.open.source.buffer.path.includes('radio/ru/'));
radio.comms.open.source.onended();await tick();assert.equal(captions.at(-1).who,'pilot');
radio.setLanguage('en');
assert.equal(radio.comms.open,null);
radio.event('returnToBase',null,{recovery:{emergency:true}});await tick();
const src=radio.comms.open.source;
assert.ok(src.buffer.path.includes('radio/en/hit.wav'));
radio.announce(WARNINGS[0]);await tick();
assert.ok(src.stopped&&radio.music.ducked&&radio.effects.gain.value<.4);
assert.equal(radio.comms.open,null);
radio.warning.source.onended();radio.ctx.currentTime+=.55;radio.comms.tick();await tick();
assert.equal(radio.comms.open.ids[0],'hit');
radio.event('pause');assert.equal(radio.comms.open,null);assert.equal(radio.music.playback,null);
assert.ok(!radio.music.ducked);
for(const kind of ['engine','score','wind','breath']){
  radio.preview('f16',true,kind);assert.equal(radio.previewState.kind,kind);
  radio.stopPreview();assert.equal(radio.music.playback,null);assert.ok(radio.external);
}
for(const kind of ['pair','squad','sos','race','endless','career']){
  const f=new Flight(()=>{},()=>.5);f.start('dogfight',kind);
  assert.ok(Number.isFinite(tension(f)));
  assert.ok(exchange('start',f).every(k=>LINES[k]));
}
console.log('14 engine profiles, 108 voice clips, cockpit, damage, G, mixer, alarm priority, music transitions and previews passed.');
