import {clamp} from './geometry.js?v=camera-4';

// Dimensions and station positions are in game-model units.
const aim120={name:'AIM-120C',length:.70,radius:.029,tail:.079,mid:.063,wing:.55,nose:'aab8b9'};
const aim9x={name:'AIM-9X',length:.57,radius:.023,tail:.065,mid:.047,wing:.74,nose:'3e6269'};
const aim9m={...aim9x,name:'AIM-9M',tail:.092,mid:.059,wing:.69,nose:'435963'};
const r40={name:'Р-40',length:.88,radius:.044,tail:.122,mid:.135,wing:.48,nose:'ddd6bd'};
const r27={name:'Р-27',length:.75,radius:.032,tail:.092,mid:.112,wing:.53,nose:'8c9b9a'};
const r73={name:'Р-73',length:.58,radius:.027,tail:.073,mid:.056,wing:.70,nose:'4d6869'};
const r77={name:'Р-77-1',length:.69,radius:.034,tail:.088,mid:.047,wing:.56,nose:'a1a89c',grid:true};
const pair=(type,x,y,z)=>[-x,x].map(x=>({type,x,y,z}));

export const missileStations={
  f18:[...pair(aim9x,1.025,.013,-.18),...pair(aim120,.60,-.083,.045),...pair(aim120,.40,-.085,.11)],
  f16:[...pair(aim9m,.93,.014,-.28),...pair(aim9m,.59,-.069,-.067)],
  f15c:[...pair(aim120,.52,-.073,.047),...pair(aim120,.24,-.143,.35),...pair(aim120,.25,-.158,-.42)],
  mig25:[...pair(r40,.52,-.043,.10),...pair(r40,.80,-.057,-.17)],
  f22:[...pair(aim120,.081,-.124,.10),...pair(aim120,.15,-.124,.08),...pair(aim120,.028,-.124,.12)],
  su27:pair(r27,.42,-.087,.08),
  su30:pair(r73,.70,-.075,-.198),
  su35:pair(r77,.44,-.10,.13)
};
missileStations.escort=missileStations.su30;

export const genericMissile=r73;
export const supportMissile=aim120;
export function missileStation(model,count){
  const stations=missileStations[model];
  if(!stations||!count)return null;
  const slot=Math.min(stations.length,count)-1;
  return {...stations[slot],slot,internal:model==='f22'};
}

const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x);};
export const ignitionTime=internal=>internal?.30:.065;
export function launchPhase(age,internal){
  const ignition=ignitionTime(internal);
  return {
    door:internal?smooth(age/.16)*(1-smooth((age-.52)/.26)):0,
    release:smooth((age-(internal?.14:0))/(internal?.19:.15)),
    ignition,
    blend:smooth((age-ignition)/.28)
  };
}
