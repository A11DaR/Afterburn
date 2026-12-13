export const DUEL_AIRFRAMES={
  su57:{name:'Су-57',call:'FELON',store:'Р-77-1',rockets:4,flares:2,vector:true,
    radar:505,radarCone:2,
    liftSpeed:378,liftSlope:.32,handling:1.14,stall:24,rollAuthority:1.09,energyDrag:.97,enginePower:1.165,spool:1.11,cruise:445},
  f18:{name:'F/A-18E',call:'SUPER HORNET',store:'AIM-9X',rockets:2,flares:3,
    radar:395,radarCone:1.75,
    liftSpeed:398,liftSlope:.303,handling:1,stall:18.3,rollAuthority:1,energyDrag:1,enginePower:1.01,spool:1,cruise:400},
  f16:{name:'F-16C',call:'VIPER',store:'AIM-9M',rockets:3,flares:3,
    radar:310,radarCone:1.46,
    liftSpeed:365,liftSlope:.304,handling:1.22,stall:18.8,rollAuthority:1.24,energyDrag:.84,enginePower:.99,spool:1.30,cruise:421},
  f22:{name:'F-22',call:'RAPTOR',store:'AIM-120C',rockets:4,flares:2,
    radar:540,radarCone:2.05,
    liftSpeed:378,liftSlope:.318,handling:1.12,stall:23,rollAuthority:1.06,energyDrag:.91,enginePower:1.20,spool:1.15,cruise:450},
  su27:{name:'Су-27',call:'FLANKER',store:'Р-27',rockets:2,flares:3,
    radar:395,radarCone:1.75,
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
// Dogfight has its own pacing. Patrol and intercept keep the original pilots.
export const RIVALS={
  f22:{...DUEL_OPPONENTS[2],id:'f22',name:'F-22',
    brief:'Быстро догоняет и почти не отпускает соперника',briefEn:'Closes gaps quickly and keeps the pressure on',
    turn:1.21,lift:1.23,stall:22,drag:.23,accel:17.6,pace:8,bankRate:2.65,
    extendTime:.72,breakTime:1.22,decoys:2,attackDelay:1.12,reaction:.19,focus:.23,
    interval:.15,orbit:110,height:12,rhythm:.87,opening:.56,reset:6.3},
  f16:{...DUEL_OPPONENTS[2],id:'f16',name:'F-16C',
    brief:'Быстро меняет крен и навязывает короткие виражи',briefEn:'Reverses quickly and favours tight turns',
    turn:1.27,lift:1.16,stall:23,drag:.27,accel:15.5,pace:4,bankRate:3.14,
    extendTime:.51,breakTime:1.06,decoys:1,attackDelay:1.29,reaction:.21,focus:.25,
    interval:.16,orbit:78,height:10,rhythm:1.54,opening:.54,reset:6.8},
  su57:{...DUEL_OPPONENTS[2],id:'su57',name:'Су-57',
    brief:'Круто разворачивается и резко меняет высоту',briefEn:'Pivots sharply and changes altitude abruptly',
    turn:1.29,lift:1.27,stall:20,drag:.276,accel:15.6,pace:6,bankRate:2.85,
    extendTime:.58,breakTime:1.15,decoys:2,attackDelay:1.19,reaction:.18,focus:.22,
    interval:.14,orbit:92,height:19,rhythm:1.29,opening:.54,reset:6.45},
  su30:{...DUEL_OPPONENTS[1],
    brief:'Чередует набор высоты с разворотом в другую сторону',briefEn:'Alternates climbing arcs and sudden reversals',
    turn:1.17,lift:1.18,stall:23,drag:.29,accel:14.6,pace:5,bankRate:2.48,
    extendTime:.86,breakTime:1.32,decoys:2,attackDelay:1.34,reaction:.25,focus:.29,
    interval:.19,orbit:104,height:25,rhythm:1.02,opening:.51,reset:7.15}
};
export const SERIES_PILOTS=[
  {...DUEL_OPPONENTS[0],turn:1.03,lift:1.03,bankRate:1.97,attackDelay:1.82,
    reaction:.41,focus:.38,extendTime:1.32,interval:.29,orbit:128,height:11,rhythm:.74,
    opening:.28,reset:8.8,decoys:1},
  RIVALS.su30,
  {...DUEL_OPPONENTS[2],attackDelay:1.34,extendTime:.87,reaction:.24,breakTime:1.38,
    interval:.18,orbit:98,height:16,rhythm:1.13,opening:.50,reset:7}
];
