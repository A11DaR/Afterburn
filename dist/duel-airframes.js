export const DUEL_AIRFRAMES={
  f18:{name:'F/A-18E',call:'SUPER HORNET',store:'AIM-9X',rockets:2,flares:3,
    radar:395,radarCone:1.75,missileSpeed:1,missileTurn:1,missileLife:4.6,lockSeconds:.5,
    liftSpeed:398,liftSlope:.303,handling:1,stall:18.3,rollAuthority:1,energyDrag:1,enginePower:1.01,spool:1,cruise:400},
  f16:{name:'F-16C',call:'VIPER',store:'AIM-9M',rockets:3,flares:3,
    radar:310,radarCone:1.46,missileSpeed:.93,missileTurn:1.36,missileLife:4.25,lockSeconds:.42,
    liftSpeed:365,liftSlope:.304,handling:1.22,stall:18.8,rollAuthority:1.24,energyDrag:.84,enginePower:.99,spool:1.30,cruise:421},
  f22:{name:'F-22',call:'RAPTOR',store:'AIM-120C',rockets:2,flares:2,
    radar:540,radarCone:2.05,missileSpeed:1.26,missileTurn:1.07,missileLife:5.25,lockSeconds:.62,
    liftSpeed:378,liftSlope:.318,handling:1.12,stall:23,rollAuthority:1.06,energyDrag:.91,enginePower:1.20,spool:1.15,cruise:450},
  su27:{name:'Су-27',call:'FLANKER',store:'Р-27',rockets:2,flares:3,
    radar:395,radarCone:1.75,missileSpeed:1,missileTurn:1,missileLife:5.2,lockSeconds:.5,
    liftSpeed:395,liftSlope:.314,handling:.97,stall:18.3,rollAuthority:.89,energyDrag:1,enginePower:1.10,spool:1,cruise:412}
};

export const DUEL_OPPONENTS=[
  {id:'su27',name:'Су-27',brief:'Длинные дуги, мощный разгон на прямой',briefEn:'Wide turns and fast on the straight',extendAt:94,extendTime:3.4,pace:2,turn:.86,breakTime:1.50,
    accel:12,drag:.27,bankRate:1.45,lift:.88,stall:27,attackDelay:3.15,reaction:.62,focus:.56,decoys:0,rounds:1},
  {id:'su30',name:'Су-30СМ',brief:'Меняет высоту и чередует короткие виражи',briefEn:'Changes altitude and strings short turns together',extendAt:81,extendTime:2.8,pace:1,turn:1.06,breakTime:1.85,
    accel:10,drag:.34,bankRate:2.10,lift:1.08,stall:25,attackDelay:2.35,reaction:.42,focus:.42,decoys:1,rounds:2},
  {id:'su35',name:'Су-35',brief:'Держит скорость и резко меняет направление',briefEn:'Carries speed and reverses direction sharply',extendAt:69,extendTime:2.6,pace:6,turn:1.23,breakTime:2.15,
    accel:15,drag:.26,bankRate:2.55,lift:1.24,stall:23,attackDelay:1.90,reaction:.30,focus:.28,decoys:2,rounds:2}
];
