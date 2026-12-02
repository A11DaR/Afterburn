import assert from 'node:assert/strict';
import {Flight,viewFor} from '../dist/flight.js';
import {SANDSTORM_CHANCE,SortieWeather} from '../dist/weather.js';
import {weatherVisibility} from '../dist/weather-art.js';

function watch(weather,seconds,height=150){
  const events=[];
  let intensity=0,flash=0,gust=0,largestChange=0;
  for(let i=0;i<seconds*10;i++){
    const before=weather.intensity;
    const event=weather.advance(.1,height,0);
    if(event)events.push(event);
    intensity=Math.max(intensity,weather.intensity);
    flash=Math.max(flash,weather.flash);
    gust=Math.max(gust,weather.gust);
    largestChange=Math.max(largestChange,Math.abs(weather.intensity-before));
  }
  return {events,intensity,flash,gust,largestChange};
}

// Exercise every bucket of the sandstorm roll without depending on a live RNG.
let sandstorms=0;
for(let i=0;i<100;i++){
  let roll=i/100;
  const weather=new SortieWeather(()=>{const value=roll;roll=.5;return value;});
  const forecast=weather.forecast('desert');
  assert.equal(forecast.front?.kind??'clear',i/100<SANDSTORM_CHANCE?'sand':'clear');
  weather.start('desert');
  assert.equal(weather.plan,forecast);
  const result=watch(weather,170);
  const storms=result.events.filter(event=>event==='sand').length;
  assert.equal(storms,Number(i/100<SANDSTORM_CHANCE));
  assert.ok(result.gust>.9);
  assert.ok(result.largestChange<.015);
  assert.ok(result.events.every(event=>event==='gust'||event==='sand'));
  assert.equal(weather.kind,'clear');
  sandstorms+=storms;
}
assert.equal(sandstorms,30);

const storm=new SortieWeather(()=>.14);
const briefing=storm.forecast('night');
assert.ok(briefing.front.arrival>=75);
storm.forecast('patrol');
assert.equal(storm.forecast('night'),briefing);
storm.start('night');
assert.equal(storm.plan,briefing);
watch(storm,Math.floor(briefing.front.arrival)-2);
assert.equal(storm.kind,'storm');
assert.ok(storm.cloudiness>.25&&storm.intensity===0&&storm.flash===0);
const rainyNight=watch(storm,65);
assert.ok(rainyNight.events.includes('storm')&&rainyNight.events.includes('thunder'));
assert.ok(rainyNight.flash>.2&&rainyNight.intensity>.9);
assert.ok(rainyNight.largestChange<.015);
const calmGap=briefing.front.clear-storm.time+120;
const betweenFronts=watch(storm,Math.floor(calmGap));
assert.ok(storm.front.arrival-briefing.front.clear>=150);
assert.ok(!betweenFronts.events.some(event=>event==='storm'||event==='rain'));
assert.equal(storm.cloudiness,0);
storm.start('intercept');
const overcastBelow=watch(storm,185,25000);
assert.equal(overcastBelow.intensity,0);
assert.equal(overcastBelow.flash,0);
assert.ok(!overcastBelow.events.includes('thunder'));

let firstRoll=.2;
const rain=new SortieWeather(()=>{const value=firstRoll;firstRoll=.78;return value;});
rain.start('dogfight');
assert.ok(rain.front.arrival>=65);
const downpour=watch(rain,Math.ceil(rain.front.arrival)+34);
assert.ok(downpour.events.includes('rain')&&downpour.intensity>.9);
assert.ok(downpour.largestChange<.015);
watch(rain,Math.ceil(rain.front.end-rain.time)+1);
assert.ok(rain.intensity===0&&rain.cloudiness>.05);
assert.equal(downpour.flash,0);
assert.ok(!downpour.events.includes('thunder'));
assert.ok(watch(rain,400).events.every(event=>event==='gust'));
assert.equal(rain.front,null);

const fair=new SortieWeather(()=>.99);
assert.equal(fair.forecast('patrol').front,null);
fair.start('patrol');
watch(fair,38);
assert.ok(fair.gustAt-fair.gustStart>=46);
assert.ok(watch(fair,500).events.every(event=>event==='gust'));
assert.equal(fair.intensity,0);
assert.equal(weatherVisibility(null,500),1);
assert.equal(weatherVisibility({kind:'sand',intensity:1},40),1);
assert.ok(weatherVisibility({kind:'sand',intensity:1},500)<weatherVisibility({kind:'rain',intensity:1},500));

const windy=new Flight(()=>{},()=>.5,new SortieWeather(()=>.25)),calm=new Flight(()=>{},()=>.5);
const view=viewFor(880,540),keys=new Set();
windy.start('night');calm.start('night');
let bank=0;
for(let i=0;i<2100;i++){
  windy.step(1/60,keys,view);calm.step(1/60,keys,view);
  bank=Math.max(bank,Math.abs(windy.bank-calm.bank));
}
assert.equal(windy.mode,'live');
assert.ok(Math.abs(windy.x-calm.x)>4&&bank>.01);
windy.pause();
const pausedAt=windy.weather.time;
windy.step(.25,keys,view);
assert.equal(windy.weather.time,pausedAt);
const plan=windy.weather.plan;
windy.start();
assert.equal(windy.weather.plan,plan);
assert.equal(windy.weather.time,0);
windy.startTraining();
assert.equal(windy.weather.mission,null);
assert.equal(windy.weather.intensity,0);
assert.equal(windy.weather.windX,0);
console.log('Forecasts, gradual weather, quiet intervals, 30% sandstorm odds, thunder, visibility and crosswind passed.');
