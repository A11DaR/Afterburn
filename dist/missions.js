import {SANDSTORM_CHANCE} from './weather.js?v=forecast-23';

const sandstormOdds=Math.round(SANDSTORM_CHANCE*100)+'%';

export const MISSIONS={
  intercept:{name:'Перехват',stages:[1],stageName:'Задание',title:'ВЫСОТНЫЙ<br>ПЕРЕХВАТ',
    briefing:'Набери 25 км и перехвати бомбардировщик под охраной двух Су-30СМ. С взлётной полосы до границы — 15 минут.',
    briefingEn:'Climb to 25 km and intercept a bomber escorted by two Su-30SMs. You have 15 minutes from the runway to the border.',rockets:4,flares:6},
  patrol:{name:'Патруль',stages:[3,4,5],stageName:'Волна',title:'ЯНТАРНЫЙ<br>ПРОЛИВ',
    briefing:'Сбей отмеченного ведущего до рубежа выхода, затем уничтожь его сопровождение.',
    briefingEn:'Take down the marked lead aircraft before it reaches the boundary, then clear its escort.',rockets:4,flares:6},
  dogfight:{name:'Догфайт',stages:[1,1,1],stageName:'Раунд',title:'БЛИЖНИЙ<br>БОЙ',
    briefing:'Три дуэли подряд против Су-27, Су-30СМ и Су-35. Выбери самолёт перед вылетом.',
    briefingEn:'Fly three duels in a row against the Su-27, Su-30SM and Su-35. Pick your fighter before takeoff.',rockets:2,flares:3},
  desert:{name:'Штурмовка',stages:[6,7,8],stageName:'Сектор',title:'СУХОЙ<br>РУБЕЖ',
    briefing:'Зачисти три сектора с двумя ведомыми. Ловушки помогают против ракет. От танковых снарядов уклоняйся манёвром. Шанс песчаной бури — '+sandstormOdds+'.',
    briefingEn:'Clear three desert sectors with two wingmen. Use flares against missiles and break away from tank shells. Sandstorm chance: '+sandstormOdds+'.',rockets:0,flares:7},
  night:{name:'Ночная разведка',stages:[],stageName:'Полёт',
    briefing:'Свободный полёт над проливом. Млечный Путь появляется выше 1,2 км. R — пуск без захвата, E — пушка. Боезапас бесконечный.',
    briefingEn:'Free flight over the strait. The Milky Way appears above 1.2 km. R fires without lock and E fires the gun. Unlimited ammo.',rockets:4,flares:6}
};
