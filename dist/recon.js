import {DUEL_AIRFRAMES} from './duel-airframes.js?v=tomcat-39';
import {PATROL_AIRFRAMES} from './patrol-airframes.js?v=tomcat-sweep-41';
import {INTERCEPTORS} from './intercept.js?v=tomcat-39';
import {STRIKE_AIRFRAMES} from './ground-raid.js?v=tomcat-39';
import {missileStations} from './missile-stores.js?v=tomcat-39';
import {METRES_PER_UNIT} from './ground-awareness.js?v=weather-22';
import {densityRatio,sortieAltitude} from './interceptor-physics.js?v=desktop-throttle-26';
import {FREE_FLIGHT_WEATHER} from './weather.js?v=free-flight-35';

export const RECON_ALTITUDE={min:300,max:10000,step:100};
export function reconSetup(value){
  const {min,max,step}=RECON_ALTITUDE,alt=value?.altitude;
  return {
    altitude:Number.isFinite(alt)?Math.min(max,Math.max(min,Math.round(alt/step)*step)):500,
    light:value?.light==='day'?'day':'night',
    weather:FREE_FLIGHT_WEATHER.includes(value?.weather)?value.weather:'forecast'
  };
}

const flanker={...DUEL_AIRFRAMES.f18,liftSpeed:395,liftSlope:.314,missileLife:5.2};
export const RECON_AIRFRAMES={
  ...DUEL_AIRFRAMES,
  f14:PATROL_AIRFRAMES.f14,
  su27:{...flanker,name:'Су-27',call:'FLANKER',handling:.97,rollAuthority:.89,enginePower:1.10,cruise:412},
  su30:{...flanker,name:'Су-30СМ',call:'FLANKER-C',handling:1.10,rollAuthority:1.04,cruise:408},
  su35:{...flanker,name:'Су-35',call:'FLANKER-E',handling:1.18,rollAuthority:1.16,enginePower:1.16,cruise:444},
  f35:{...DUEL_AIRFRAMES.f22,name:'F-35I',call:'ADIR',handling:1.05,liftSpeed:390,rollAuthority:1.08,cruise:413},
  ...INTERCEPTORS,
  ...STRIKE_AIRFRAMES,
  bomber:{...flanker,name:'Бомбардировщик',call:'HEAVY',handling:.55,rollAuthority:.57,liftSpeed:365,
    liftSlope:.291,stall:17,energyDrag:1.26,enginePower:.95,spool:.64,cruise:337}
};

export function beginRecon(p){
  const id=p.nightAircraft,frame=RECON_AIRFRAMES[id];
  p.airframe=INTERCEPTORS[id]??null;
  p.strikeFrame=STRIKE_AIRFRAMES[id]??null;
  if(!p.airframe&&!p.strikeFrame)p.duelAirframe=frame;
  p.x=550;p.z=95;
  const floor=p.heightAt(p.x,p.z);
  p.alt=Math.max(p.reconSettings.altitude/METRES_PER_UNIT,floor+24);p.clearance=p.alt-floor;
  p.pitch=p.pathPitch=0;
  const density=p.airframe?densityRatio(sortieAltitude(p)):Math.max(.82,1-p.alt*.00019);
  p.speed=p.airframe?Math.max(frame.climbSpeed,frame.liftSpeed*.91/Math.sqrt(density)):frame.cruise;
  p.aoa=1/(density*(p.speed/frame.liftSpeed)**2*frame.liftSlope);
  p.throttle=p.airframe?550:407;
  p.rockets=missileStations[id].length;p.rounds=frame.rounds??240;
}
