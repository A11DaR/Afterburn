let language='en';

export function setInterfaceLanguage(value){
  language=value==='ru'?'ru':'en';
  return language;
}

export const PIXEL_FONT='"Afterburn Text",monospace';
export const interfaceLanguage=()=>language;
export const tr=(ru,en)=>language==='en'?en:ru;
export const decimal=(number,places=1)=>number.toFixed(places).replace('.',tr(',','.'));

const aviationNames={
  'МиГ-25':'MiG-25','Су-25':'Su-25','Су-27':'Su-27','Су-30СМ':'Su-30SM','Су-35':'Su-35','Су-57':'Su-57',
  'Р-40':'R-40','Р-27':'R-27','Р-73':'R-73','Р-77-1':'R-77-1','Х-25МЛ':'Kh-25ML',
  'Южный пост':'South Outpost','Каменный проход':'Stone Pass','Сухое русло':'Dry Riverbed',
  'ПЕХОТА':'INFANTRY','ТАНК':'TANK','РАКЕТНАЯ УСТАНОВКА':'MISSILE SITE',
  'Задание':'Phase','Волна':'Wave','Раунд':'Round','Сектор':'Sector',
  'Перехват':'Intercept','Патруль':'Patrol','Догфайт':'Dogfight','Штурмовка':'Ground Attack',
  'Свободный полёт':'Free Flight','Полёт':'Flight','Бомбардировщик':'Heavy bomber','Учебная ракета':'Training missile'
};
export const flightNameEnglish=value=>aviationNames[value]??value;
export const flightName=value=>tr(value,flightNameEnglish(value));

// The English HTML is usable before the game loads. Keep both versions for later language changes.
export function staticCopy(root){
  const strings=[];
  for(const node of root.querySelectorAll('[data-ru],[data-ru-label],[data-ru-title],[data-ru-group]')){
    if(node.hasAttribute('data-ru')){
      const part=[...node.childNodes].find(child=>child.nodeType===3&&child.textContent.trim());
      const en=part.textContent;
      strings.push(()=>{const value=tr(node.dataset.ru,en);if(part.textContent!==value)part.textContent=value;});
    }
    for(const [data,attr] of [['ruLabel','aria-label'],['ruTitle','title'],['ruGroup','label']]){
      if(!(data in node.dataset))continue;
      const en=node.getAttribute(attr);
      strings.push(()=>node.setAttribute(attr,tr(node.dataset[data],en)));
    }
  }
  return ()=>strings.forEach(write=>write());
}
