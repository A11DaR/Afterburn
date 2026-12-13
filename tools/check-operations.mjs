import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {tickOps,record,book} from '../dist/operations.js';
const v=viewFor(850,440),idle=new Set();
function start(k,random=.5){
 const g=new Flight(()=>{},()=>random);g.start('dogfight',k);return g;
}
function advance(g,n){for(let i=0;i<n&&g.mode==='live';i++)g.step(1/120,idle,v);}
for(const k of ['pair','squad']){
 const g=start(k);assert.equal(g.bots.length,g.op.allies.length+1);advance(g,260);
 assert.ok(g.op.allies.some(a=>a.hp<100));assert.ok(g.bots.some(a=>a.hp<100));
 for(const b of [...g.bots])g.destroy(b);
 advance(g,220);assert.equal(g.mode,'won');
 g.briefing();assert.equal(g.op,null);
}
const g=start('endless');
for(let i=1;i<=16;i++){
 assert.equal(g.op.round,i);assert.equal(g.bots.length,Math.min(4,Math.ceil(i/3)));
 for(const b of [...g.bots])g.destroy(b);advance(g,210);
}
const r=start('race');
for(const gate of r.op.gates){
 const old={x:gate.x,z:gate.z-1,alt:gate.alt};
 Object.assign(r,{x:gate.x+100,z:gate.z+1,alt:gate.alt});tickOps(r,.01,{...old,x:r.x});
 assert.equal(r.op.index,gate.number-1);
 r.x=gate.x;tickOps(r,.01,old);
}
assert.equal(r.mode,'won');
for(const rand of [.1,.35,.6,.9]){
 const p=start('sos',rand);advance(p,1600);assert.ok(p.recovery?.emergency);
 p.toggleApproach();advance(p,36000);assert.equal(p.mode,'won');
}
const p=start('career');p.kills=3;p.mode='won';record(p);record(p);assert.equal(book.xp,165);assert.equal(book.flights,1);
console.log('Modes passed');
