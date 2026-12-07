import {clamp} from './geometry.js?v=camera-4';

// Game-model dimensions. Fin outlines run from the engine (0) to the nose (1).
const aim120={name:'AIM-120C',radarTap:true,length:.68,radius:.018,noseLength:.225,nose:'b2bdba',skin:'d2d7ce',
  fins:[[.046,.232,.135,.077,.042],[.045,.665,.53,.469,.421]]};
const aim9x={name:'AIM-9X',length:.54,radius:.014,noseLength:.145,nose:'646f69',skin:'c4c9bf',
  fins:[[.043,.25,.164,.097,.062],[.035,.815,.743,.697,.659]]};
const aim9m={name:'AIM-9M',length:.57,radius:.015,noseLength:.15,nose:'626a66',skin:'d0d3c8',
  fins:[[.071,.255,.137,.062,.04],[.039,.818,.727,.69,.668]]};
const aim7={...aim120,name:'AIM-7M',radarTap:false,skin:'dcd6c3'};
const aim54={...aim120,name:'AIM-54A',radarTap:false,length:.76,radius:.029,noseLength:.205,skin:'dfddd2'};
const r40={name:'Р-40',length:.86,radius:.030,noseLength:.26,nose:'d0c9ad',skin:'d9d9c8',
  fins:[[.089,.236,.132,.063,.034],[.115,.675,.451,.370,.34]]};
const r27={name:'Р-27',length:.74,radius:.021,noseLength:.245,nose:'a5b0a8',skin:'d8d9d0',
  fins:[[.071,.235,.123,.079,.064],[.088,.679,.514,.458,.317]]};
const r73={name:'Р-73',length:.56,radius:.016,noseLength:.145,nose:'566663',skin:'cdd0c4',
  fins:[[.052,.31,.181,.102,.063],[.041,.822,.75,.698,.674],[.030,.666,.592,.539,.516]]};
const r77={name:'Р-77-1',length:.68,radius:.022,noseLength:.24,nose:'9ea9a1',skin:'c8cec3',grid:true,
  fins:[[.069,.231,.206,.111,.088],[.040,.679,.589,.535,.452]]};
const agm65={name:'AGM-65',length:.48,radius:.028,noseLength:.16,nose:'465858',skin:'9aa899',
  fins:[[.056,.238,.17,.04,.034],[.076,.66,.375,.31,.25]]};
const kh25={name:'Х-25МЛ',length:.63,radius:.024,noseLength:.22,nose:'797f70',skin:'c7c9b8',
  fins:[[.069,.28,.177,.06,.04],[.057,.724,.59,.54,.48]]};
const pair=(type,x,y,z)=>[-x,x].map(x=>({type,x,y,z}));

export const missileStations={
  f18:[...pair(aim9x,1.025,.013,-.18),...pair(aim120,.60,-.083,.045),...pair(aim120,.40,-.085,.11)],
  f14:[...pair(aim9m,.462,-.033,.28),...pair(aim7,.379,-.105,.25),...pair(aim54,.147,-.173,.43)],
  f16:[...pair(aim9m,.93,.014,-.28),...pair(aim9m,.59,-.069,-.067)],
  f15c:[...pair(aim120,.52,-.073,.047),...pair(aim120,.24,-.143,.35),...pair(aim120,.25,-.158,-.42)],
  mig25:[...pair(r40,.52,-.043,.10),...pair(r40,.80,-.057,-.17)],
  f22:[...pair(aim120,.081,-.124,.10),...pair(aim120,.15,-.124,.08),...pair(aim120,.028,-.124,.12)],
  f35:[...pair(aim120,.13,-.161,.095),...pair(aim120,.042,-.164,.23)],
  a10:[...pair(agm65,.62,-.13,.03),...pair(agm65,.548,-.103,.035),...pair(agm65,.692,-.103,.035)],
  su25:[...pair(kh25,.55,-.121,.018),...pair(kh25,.78,-.102,-.052)],
  su27:pair(r27,.42,-.087,.08),
  su30:pair(r73,.70,-.075,-.198),
  su35:pair(r77,.44,-.10,.13),
  bomber:pair({...agm65,name:'Учебная ракета'},.31,-.16,-.02)
};
missileStations.escort=missileStations.su30;

export const genericMissile=r73;
export const supportMissile=aim120;
export function missileStation(model,count){
  const stations=missileStations[model];
  if(!stations||!count)return null;
  const slot=Math.min(stations.length,count)-1;
  return {...stations[slot],slot,internal:model==='f22'||model==='f35'};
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
