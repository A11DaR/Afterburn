import {SANDSTORM_CHANCE} from './weather.js?v=free-flight-35';

const sandstormOdds=Math.round(SANDSTORM_CHANCE*100)+'%';

export const MISSIONS={
  intercept:{name:'Перехват',stages:[1],stageName:'Задание',title:'ВЫСОТНЫЙ<br>ПЕРЕХВАТ',
    briefing:'Набери 25 км и перехвати бомбардировщик под охраной двух Су-30СМ. До границы 15 минут. После перехвата садись на аэродроме.',
    briefingEn:'Climb to 25 km and intercept the bomber escorted by two Su-30SMs. You have 15 minutes to the border. Then land at the recovery airfield.',rockets:4,flares:6},
  patrol:{name:'Патруль',stages:[3],stageName:'Вылет',title:'МОРСКОЙ<br>ПАТРУЛЬ',
    briefing:'Выбери Super Hornet или Tomcat. Взлети с авианосца, перехвати Су-30СМ и два Су-27, затем вернись на палубу.',
    briefingEn:'Choose the Super Hornet or Tomcat. Launch from the carrier, intercept a Su-30SM and two Su-27s, then recover on deck.',rockets:6,flares:6},
  dogfight:{name:'Догфайт',stages:[1,1,1],stageName:'Раунд',title:'БЛИЖНИЙ<br>БОЙ',
    briefing:'Пройди три дуэли против Су-27, Су-30СМ и Су-35, затем вернись на аэродром.',
    briefingEn:'Fly three duels against the Su-27, Su-30SM and Su-35, then return to the airfield.',rockets:2,flares:3},
  desert:{name:'Штурмовка',stages:[6,7,8],stageName:'Сектор',title:'СУХОЙ<br>РУБЕЖ',
    briefing:'Зачисти три сектора с двумя ведомыми и вернись на аэродром. Уходи от ракет ловушками, от танковых снарядов манёвром. Шанс бури — '+sandstormOdds+'.',
    briefingEn:'Clear three sectors with two wingmen and return to the airfield. Use flares against missiles and maneuver away from tank rounds. Sandstorm chance: '+sandstormOdds+'.',rockets:0,flares:7},
  night:{name:'Свободный полёт',stages:[],stageName:'Полёт',
    briefing:'Свободный полёт над проливом. Млечный Путь появляется выше 1,2 км. R — пуск без захвата, E — пушка. Боезапас бесконечный.',
    briefingEn:'Free flight over the strait. The Milky Way appears above 1.2 km. R fires without lock and E fires the gun. Unlimited ammo.',rockets:4,flares:6}
};
