import {DUEL_AIRFRAMES} from './duel-airframes.js?v=ui-12';
import {INTERCEPTORS} from './intercept.js?v=desktop-throttle-26';
import {STRIKE_AIRFRAMES} from './ground-raid.js?v=night-13';
import {missileStations} from './missile-stores.js?v=night-13';

const flanker={...DUEL_AIRFRAMES.f18,liftSpeed:395,liftSlope:.314,missileLife:5.2};
export const RECON_AIRFRAMES={
  ...DUEL_AIRFRAMES,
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
  p.alt=Math.max(155,floor+95);p.clearance=p.alt-floor;
  p.speed=frame.cruise??frame.climbSpeed;
  p.throttle=p.airframe?550:407;
  p.rockets=missileStations[id].length;p.rounds=frame.rounds??240;
}
