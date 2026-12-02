let language='ru';

export function setInterfaceLanguage(value){
  language=value==='en'?'en':'ru';
  return language;
}

export const interfaceLanguage=()=>language;
export const tr=(ru,en)=>language==='en'?en:ru;
export const decimal=(number,places=1)=>number.toFixed(places).replace('.',tr(',','.'));

const aviationNames={
  'МиГ-25':'MiG-25','Су-25':'Su-25','Су-27':'Su-27','Су-30СМ':'Su-30SM','Су-35':'Su-35',
  'Р-40':'R-40','Р-27':'R-27','Р-73':'R-73','Р-77-1':'R-77-1','Х-25МЛ':'Kh-25ML',
  'Южный пост':'South Outpost','Каменный проход':'Stone Pass','Сухое русло':'Dry Riverbed',
  'ПЕХОТА':'INFANTRY','ТАНК':'TANK','РАКЕТНАЯ УСТАНОВКА':'MISSILE SITE',
  'Задание':'Phase','Волна':'Wave','Раунд':'Round','Сектор':'Sector',
  'Перехват':'Intercept','Патруль':'Patrol','Догфайт':'Dogfight','Штурмовка':'Ground Attack',
  'Ночная разведка':'Night Recon','Полёт':'Flight','Бомбардировщик':'Heavy bomber','Учебная ракета':'Training missile'
};
export const flightNameEnglish=value=>aviationNames[value]??value;
export const flightName=value=>tr(value,flightNameEnglish(value));

// Keep the Russian HTML usable while the game loads. Swap only the marked strings and attributes.
export function staticCopy(root){
  const strings=[];
  for(const node of root.querySelectorAll('[data-en],[data-en-label],[data-en-title],[data-en-group]')){
    if(node.hasAttribute('data-en')){
      const part=[...node.childNodes].find(child=>child.nodeType===3&&child.textContent.trim());
      const ru=part.textContent;
      strings.push(()=>{const value=tr(ru,node.dataset.en);if(part.textContent!==value)part.textContent=value;});
    }
    for(const [data,attr] of [['enLabel','aria-label'],['enTitle','title'],['enGroup','label']]){
      if(!(data in node.dataset))continue;
      const ru=node.getAttribute(attr);
      strings.push(()=>node.setAttribute(attr,tr(ru,node.dataset[data])));
    }
  }
  return ()=>strings.forEach(write=>write());
}
