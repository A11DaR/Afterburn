import {missileStation,missileStations} from './missile-stores.js?v=felon-65';

// Fictional game balance, in map units and gameplay seconds. Art labels
// are not data sources. Profiles remain constant when switching airframes.
function card(ru,en,lock,cooldown,pace,agility,life,reach,style,bonus=0){
  return {role:[ru,en],lock,cooldown,pace,agility,life,reach,style,bonus};
}
export const CARDS={
  'AIM-9X':card('Быстрый разворот','Snap turn',.33,.54,.98,1.62,3.3,325,'close',.42),
  'AIM-9M':card('Быстрая серия','Rapid pair',.38,.31,.94,1.28,3.82,355,'chain',.26),
  'AIM-7M':card('Средняя дистанция','Mid-range',.49,.72,1.10,1.08,5.2,490,'steady',.34),
  'AIM-54A':card('Дальний перехват','Long intercept',.87,1.32,1.41,.67,7.4,695,'heavy',.48),
  'AIM-120C':card('Дальний захват','Long lock',.61,.91,1.23,1.04,5.9,565,'mark',.56),
  'Р-40':card('Скоростной перехват','High-speed dash',.77,1.12,1.57,.68,6.55,640,'dash',.46),
  'Р-27':card('Универсальная','All-rounder',.51,.65,1.06,1.13,5.05,473,'steady',.38),
  'Р-73':card('Ближний бой','Close duel',.29,.59,.92,1.72,3.17,302,'close',.38),
  'Р-77-1':card('Манёвренный бой','Agile pursuit',.55,.85,1.17,1.21,5.6,530,'agile',.5),
  'AGM-65':card('Наземная серия','Ground combo',.53,.49,1.07,1.18,6.8,700,'ground',148),
  'Х-25МЛ':card('Тяжёлый удар','Heavy strike',.69,.97,1.28,.91,6.5,700,'ground',170),
  'Учебная ракета':card('Свободный пуск','Free launch',.50,.28,1,1,4.8,700,'training')
};
export const cardFor=type=>CARDS[type?.name]??CARDS['Учебная ракета'];
export const shotDelay=(card,internal)=>Math.max(internal?.82:0,card.cooldown);
export function loadRack(game){
  const id=game.modelId;
  const count=Math.min(game.rockets,missileStations[id]?.length??0);
  const queue=Array.from({length:count},(_,i)=>missileStation(id,count-i));
  const first=queue.findIndex(m=>m.type.name===game.equipment?.store);
  if(first>0)queue.unshift(...queue.splice(first));
  game.rack=queue;
  game.rackMask=(1<<count)-1;
  game.nextShotAt=0;
}
export function selectNext(game){
  const rack=game.rack;
  if(!rack?.length||game.mode!=='live'||game.escape||game.wingLoss||game.recovery||game.lesson)return false;
  const i=rack.findIndex(m=>m.type!==rack[0].type);
  if(i<1)return false;
  const current=rack[0].type;
  game.rack=[...rack.filter(m=>m.type!==current),...rack.filter(m=>m.type===current)];
  game.resetLock();game.emit('storeSelect');return true;
}
export function takeStation(game){
  const slot=game.station;
  if(!slot)return;
  if(!game.lesson&&game.rack){
    game.rack.shift();
    if(game.night)game.rack.push(slot);
    else{
      game.rackMask&=~(1<<slot.slot);
      game.rack.sort((a,b)=>Number(b.type===slot.type)-Number(a.type===slot.type));
    }
  }
  if(!game.night)game.rockets--;
  return slot;
}
