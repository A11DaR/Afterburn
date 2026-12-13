import {clamp} from './geometry.js?v=camera-4';

// An arcade action with its own pose and recovery, independent of the flight path.
export const COBRA_DURATION=1.7;
export const COBRA_PITCH=Math.PI*.54;
const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x);};

export function cobraStrength(age){
  return smooth(age/.46)*(1-smooth((age-.72)/(COBRA_DURATION-.72)));
}

const cobraModels=new Set(['su27','su30','su35','su57']);
export function botCobra(game,bot){
  const age=game.time-(bot.cobraAt??-Infinity);
  if(age<COBRA_DURATION)return cobraStrength(age);
  if(!bot.claimed||bot.training||!cobraModels.has(bot.model)||game.time<(bot.cobraReadyAt??0)||
    bot.speed<30||bot.alt-game.heightAt(bot.x,bot.z)<22)return 0;
  const missile=game.missiles.find(m=>m.radarTrack&&!m.free&&!m.cobraChecked&&m.target===bot&&m.age>.32&&
    Math.hypot(m.x-bot.x,m.alt-bot.alt,m.z-bot.z)<48+m.speed*.25);
  if(!missile)return 0;
  missile.cobraChecked=true;
  if(game.random()>=.40)return 0;
  bot.cobraAt=missile.cobraAt=game.time;
  bot.cobraReadyAt=game.time+9;
  bot.defenseWait=3;
  bot.reactAt=null;
  return 0;
}
