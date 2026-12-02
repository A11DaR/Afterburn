// The catalogue uses published type data. Game equipment is read from the flight profiles.
const US=['США','United States'], USSR=['СССР','Soviet Union'], RUSSIA=['Россия','Russia'];
const usaf=['ВВС США','U.S. Air Force'], uac=['ОАК','United Aircraft Corporation'];
const airforce=(id,slug)=>'https://www.af.mil/About-Us/Fact-Sheets/Display/Article/'+id+'/'+slug+'/';
const mach=(value,prefix='')=>({value,unit:'mach',prefix});
const speed=value=>({value,unit:'speed'});
const ferry=['Перегоночная','Ferry range'];
const internal=['На внутреннем топливе','On internal fuel'];
const practical=['Практическая','Practical range'];

export const AIRCRAFT_DOSSIERS={
  f18:{
    title:'F/A-18E Super Hornet',country:US,designer:'McDonnell Douglas / Boeing',role:['Палубный многоцелевой истребитель','Carrier-based multirole fighter'],
    specs:{speed:mach(1.8,'≥'),ceiling:15.24,ceilingPrefix:'>',range:3070,rangeType:ferry,
      crew:1,length:18.38,wingspan:13.69,height:4.88,mtow:29.94,engines:'2 × GE F414-GE-400',thrust:'2 × 98',gun:'20 mm M61 Vulcan'},
    history:[
      ['1990-е','McDonnell Douglas переработала палубный Hornet. У Super Hornet увеличили крыло и запас топлива и установили двигатели F414.',
        'McDonnell Douglas reworked the carrier-based Hornet with a larger wing, more fuel and F414 engines.'],
      ['1995','В ноябре взлетел первый F/A-18E. Одноместная версия получила индекс E, двухместная — F.',
        'The first F/A-18E flew in November. The E was the single-seat model and the F was the two-seater.'],
      ['2001','Эскадрилья VFA-115 первой достигла боевой готовности на Super Hornet.',
        'VFA-115 became the first Super Hornet squadron to reach initial operational capability.']
    ],
    play:['Устойчив в виражах. В догфайте несёт две AIM-9X, в ночной разведке доступны и другие узлы подвески.',
      'Steady in turns. Dogfight starts with two AIM-9Xs; Night Recon also uses the other missile stations.'],
    sources:[
      ['https://www.navy.mil/Resources/Fact-Files/Display-FactFiles/Article/2383479/fa-18a-d-hornet-and-fa-18ef-super-hornet-strike-fighter/','ВМС США','U.S. Navy']
    ]
  },
  f16:{
    title:'F-16C Fighting Falcon',country:US,designer:'General Dynamics / Lockheed Martin',role:['Лёгкий многоцелевой истребитель','Light multirole fighter'],
    specs:{speed:mach(2),ceiling:15.24,ceilingPrefix:'>',range:3220,rangePrefix:'>',rangeType:ferry,
      crew:1,length:15.06,wingspan:9.96,height:4.88,mtow:17.69,engines:'1 × Pratt & Whitney F100 / GE F110',gun:'20 mm M61A1 Vulcan'},
    note:['Двигатель и взлётная масса зависят от серии. Масса указана по карточке F-16C авиабазы Шоу.',
      'Engine and takeoff weight depend on the production block. Weight follows Shaw AFB’s F-16C fact sheet.'],
    history:[
      ['1974','Экспериментальный YF-16 программы Lightweight Fighter впервые поднялся в воздух на базе Эдвардс.',
        'The Lightweight Fighter program’s YF-16 prototype first took to the air at Edwards Air Force Base.'],
      ['1984','Взлетел F-16C Block 25. Он получил обновлённую кабину и РЛС APG-68.',
        'The Block 25 F-16C first flew with a revised cockpit and APG-68 radar.'],
      ['1990-е','Серии Block 50/52 продолжили развитие F-16C с обновлёнными двигателями и авионикой.',
        'The Block 50/52 series continued the F-16C’s development with updated engines and avionics.']
    ],
    play:['Быстрее перекладывается из крена в крен. Обзор радара в догфайте короче, чем у Super Hornet и Raptor.',
      'Quick to roll from one bank to the other. Its Dogfight radar reaches less far than the Super Hornet’s and the Raptor’s.'],
    sources:[
      ['https://www.shaw.af.mil/About-Us/Fact-Sheets/Display/Article/663884/f-16c-fighting-falcon/','Авиабаза Шоу','Shaw Air Force Base'],
      ['https://www.aflcmc.af.mil/NEWS/Article-Display/Article/3660516/edwards-hosts-f-16-50th-anniversary-celebration/','ВВС США · YF-16','U.S. Air Force · YF-16'],
      ['https://www.airandspaceforces.com/weapons/f-16/','Air & Space Forces · F-16C']
    ]
  },
  f22:{
    title:'F-22A Raptor',country:US,designer:'Lockheed Martin / Boeing',role:['Истребитель завоевания превосходства','Air-superiority fighter'],
    specs:{speed:mach(2,'≈'),ceiling:15.24,ceilingPrefix:'>',range:2960,rangePrefix:'>',rangeType:ferry,
      crew:1,length:18.92,wingspan:13.56,height:5.08,mtow:38,engines:'2 × Pratt & Whitney F119-PW-100',thrust:'2 × 156',gun:'20 mm M61A2 Vulcan'},
    note:['Перегоночная дальность указана с двумя внешними баками.',
      'Ferry range is quoted with two external fuel tanks.'],
    history:[
      ['1990','В программе Advanced Tactical Fighter испытывали два прототипа: YF-22 компании Lockheed и YF-23 компании Northrop.',
        'The Advanced Tactical Fighter program evaluated Lockheed’s YF-22 and Northrop’s YF-23 prototypes.'],
      ['1997','После победы команды YF-22 в конкурсе первый опытный F-22A отправился в испытательный полёт. Проект сочетал малозаметность, внутренние отсеки и сверхзвуковой полёт без форсажа.',
        'After the YF-22 team won the competition, the first development F-22A flew. The design combined low observability, internal bays and supersonic flight without afterburner.'],
      ['2005','F-22A достиг начальной боевой готовности в ВВС США.',
        'The F-22A reached initial operational capability with the U.S. Air Force.']
    ],
    play:['Дальний обзор в догфайте. Перед пуском открывается нижний отсек, модели ракет под крылом не видны.',
      'Long radar reach in Dogfight. Missiles launch from the lower bay after its doors open.'],
    sources:[
      [airforce(104506,'f-22-raptor'),...usaf],
      ['https://www.nationalmuseum.af.mil/Visit/Museum-Exhibits/Fact-Sheets/Display/Article/196040/lockheed-martin-f-22a-raptor/','Национальный музей ВВС США','National Museum of the U.S. Air Force']
    ]
  },
  f35:{
    title:'F-35I Adir',country:['США / Израиль','United States / Israel'],designer:'Lockheed Martin',role:['Малозаметный многоцелевой истребитель','Low-observable multirole fighter'],
    specs:{speed:mach(1.6),ceiling:15.24,ceilingPrefix:'>',range:2220,rangePrefix:'>',rangeType:internal,
      crew:1,length:15.7,wingspan:10.7,height:4.38,mtow:31.8,engines:'1 × Pratt & Whitney F135-PW-100',thrust:'1 × 191',gun:'25 mm GAU-22/A'},
    note:['Паспортные цифры приведены по базовой модели F-35A, на которой основан Adir.',
      'Figures refer to the base F-35A airframe on which the Adir is based.'],
    history:[
      ['2006','Первый F-35A совершил испытательный полёт в Форт-Уэрте. Семейство создавалось по программе Joint Strike Fighter.',
        'The first F-35A took its test flight in Fort Worth. The family grew out of the Joint Strike Fighter program.'],
      ['2016','Lockheed Martin представила первый израильский F-35I Adir, вариант F-35A для ВВС Израиля.',
        'Lockheed Martin rolled out the first F-35I Adir, an F-35A derivative for the Israeli Air Force.'],
      ['2017','После подготовки экипажей и интеграции на базе Неватим израильский парк Adir объявили боеготовым.',
        'Following integration and training at Nevatim, the Israeli Adir fleet was declared operational.']
    ],
    play:['Летает в ночной разведке. Ракеты выходят из внутренних отсеков. В других вылетах F-35I можно увидеть как самолёт поддержки.',
      'Flyable in Night Recon, with missiles carried internally. The F-35I can also appear as a support aircraft in other sorties.'],
    sources:[
      [airforce(478441,'f-35a-lightning-ii-conventional-takeoff-and-landing-variant'),...usaf],
      ['https://www.lockheedmartin.com/f35/global-enterprise/israel.html','Lockheed Martin · Adir'],
      ['https://investors.lockheedmartin.com/news-releases/news-release-details/lockheed-martin-f-35-lightning-ii-stealth-fighter-completes/','Lockheed Martin · 2006']
    ]
  },
  mig25:{
    title:['МиГ-25П Foxbat','MiG-25P Foxbat'],country:USSR,designer:['ОКБ Микояна','Mikoyan Design Bureau'],role:['Высотный перехватчик','High-altitude interceptor'],
    specs:{speed:mach(2.83),ceiling:20.7,range:1730,rangeType:['На дозвуке','Subsonic range'],
      crew:1,length:22.3,wingspan:14.02,height:6.5,loadedMass:36.72,engines:['2 × Р-15Б-300','2 × R-15B-300'],
      thrust:'2 × 100',gun:['Нет','None']},
    note:['Указана взлётная масса с четырьмя ракетами. Потолок зависит от модификации и нагрузки.',
      'Takeoff weight is for a four-missile load. Ceiling varies with variant and load.'],
    history:[
      ['1960-е','ОКБ Микояна разработало семейство Е-155 для полётов на больших скоростях и высотах. В конструкции широко применяли сталь.',
        'Mikoyan developed the Ye-155 family for high speeds and altitudes, using steel extensively in the airframe.'],
      ['1964','9 сентября впервые взлетел Е-155П-1, прототип одноместного перехватчика МиГ-25П.',
        'On September 9, the Ye-155P-1 prototype of the single-seat MiG-25P interceptor took its first flight.'],
      ['1976','После перелёта Виктора Беленко в Японию иностранные специалисты получили возможность изучить устройство перехватчика.',
        'Viktor Belenko’s flight to Japan gave foreign specialists a chance to examine the interceptor.']
    ],
    play:['Быстрый разгон, широкий вираж и четыре скоростные Р-40 в перехвате. Эшелон 25 км относится к игровой миссии.',
      'Fast acceleration, wide turns and four high-speed R-40s in Intercept. The 25 km flight level is part of the game mission.'],
    sources:[
      ['https://www.nationalmuseum.af.mil/Visit/Museum-Exhibits/Fact-Sheets/Display/Article/196331/mikoyan-gurevich-mig-25/','Национальный музей ВВС США','National Museum of the U.S. Air Force'],
      ['https://www.testpilot.ru/russia/mikoyan/mig/25/mig25_1_e.htm','Testpilot · МиГ-25П','Testpilot · MiG-25P'],
      ['https://www.redstar.gr/en/russian-aerial-means/aircraft/mikoyan-gurevich/mig-25p-interceptor-fighter.html','Redstar · МиГ-25П','Redstar · MiG-25P']
    ]
  },
  f15c:{
    title:'F-15C Eagle',country:US,designer:'McDonnell Douglas',role:['Истребитель завоевания превосходства','Air-superiority fighter'],
    specs:{speed:mach(2.5,'≥'),ceiling:19.81,range:5560,rangeType:ferry,crew:1,
      length:19.45,wingspan:13.05,height:5.64,mtow:30.84,engines:'2 × Pratt & Whitney F100',thrust:'2 × 104',gun:'20 mm M61A1 Vulcan'},
    note:['Перегоночная дальность указана с конформными и тремя подвесными баками.',
      'Ferry range is quoted with conformal tanks and three external tanks.'],
    history:[
      ['1960-е','Программа F-X требовала нового скоростного истребителя. McDonnell Douglas спроектировала Eagle с двумя двигателями и большой площадью крыла.',
        'The F-X program called for a new high-performance fighter. McDonnell Douglas designed the Eagle with twin engines and a large wing.'],
      ['1972','Первый одноместный F-15A совершил полёт на авиабазе Эдвардс.',
        'The first single-seat F-15A flew at Edwards Air Force Base.'],
      ['1979','Взлетел F-15C. При модернизации увеличили внутренний запас топлива и расширили возможности топливной системы.',
        'The F-15C first flew with more internal fuel and expanded fuel-system options.']
    ],
    play:['Охотнее меняет курс, чем МиГ-25, и раньше видит отметки на радаре перехвата. В боекомплекте шесть AIM-120C.',
      'Turns more readily than the MiG-25 and picks up returns earlier on the Intercept radar. Carries six AIM-120Cs.'],
    sources:[
      [airforce(104501,'f-15-eagle'),...usaf],
      ['https://www.eglin.af.mil/Portals/56/documents/history/AFD-141104-028.pdf','Авиабаза Эглин · F-15C','Eglin Air Force Base · F-15C'],
      ['https://www.aftc.af.mil/News/On-This-Day-in-Test-History/Article-Display-Test-History/Article/2517413/march-28-1983-f-15-flew-first-of-27-test-flights/','Центр лётных испытаний ВВС США','U.S. Air Force Test Center']
    ]
  },
  su27:{
    title:['Су-27 Flanker','Su-27 Flanker'],country:USSR,designer:['ОКБ Сухого','Sukhoi Design Bureau'],role:['Тяжёлый истребитель','Heavy air-superiority fighter'],
    specs:{speed:speed(2430),ceiling:18,range:3680,rangeType:practical,crew:1,
      length:21.9,wingspan:14.7,height:5.9,mtow:33,engines:['2 × АЛ-31Ф','2 × AL-31F'],thrust:'2 × 123',gun:['30 мм ГШ-30-1','30 mm GSh-30-1']},
    note:['Числа приведены по одноместной экспортной модификации Су-27СК.',
      'Figures refer to the single-seat Su-27SK export variant.'],
    history:[
      ['1977','20 мая впервые взлетел Т-10-1, прототип нового тяжёлого истребителя ОКБ Сухого.',
        'On May 20, the T-10-1 prototype of Sukhoi’s new heavy fighter flew for the first time.'],
      ['1981','После испытаний первого Т-10 компоновку серьёзно переработали. В воздух поднялся Т-10С, ставший основой серийного Су-27.',
        'Flight tests led to a major redesign of the T-10. The revised T-10S flew and became the basis of the production Su-27.'],
      ['1990-е','На основе платформы появились новые варианты, в том числе палубный Су-33 и двухместное семейство Су-30.',
        'The platform led to new developments, including the carrier-based Su-33 and the two-seat Su-30 family.']
    ],
    play:['Первый соперник в догфайте. Хорошо разгоняется на прямой и разворачивается по длинной дуге. Доступен пилоту ночью.',
      'The first Dogfight opponent. It accelerates well on the straight and turns in broad arcs. Also flyable at night.'],
    sources:[
      ['https://www.rostec.ru/media/news/istrebitel-su-27-bezgranichnyy-potentsial/','Ростех · История Су-27','Rostec · Su-27 history'],
      ['https://abovetenthousand.com/en/aircraft/sukhoi-su-27/su-27sk/','Above Ten Thousand · Су-27СК','Above Ten Thousand · Su-27SK']
    ]
  },
  su30:{
    title:['Су-30СМ Flanker-C','Su-30SM Flanker-C'],country:RUSSIA,designer:['ОКБ Сухого / Иркутский авиазавод','Sukhoi / Irkutsk Aviation Plant'],role:['Двухместный многоцелевой истребитель','Two-seat multirole fighter'],
    specs:{speed:mach(1.75),ceiling:16.1,range:3000,rangeType:['Без дозаправки','Unrefuelled range'],crew:2,
      length:21.9,wingspan:14.7,height:6.4,mtow:34,engines:['2 × АЛ-31ФП','2 × AL-31FP'],thrust:'2 × 123',gun:['Встроенная 30-мм пушка','Internal 30 mm cannon']},
    note:['Паспортные цифры приведены по Су-30СМЭ, экспортному варианту семейства Су-30СМ.',
      'Figures are for the Su-30SME, the Su-30SM family’s export variant.'],
    history:[
      ['1980-е','Двухместный Су-27УБ стал отправной точкой для семейства Су-30. Два члена экипажа могли распределять задачи в длительных вылетах.',
        'The two-seat Su-27UB became the starting point for the Su-30 family. Two crew members could share duties on long sorties.'],
      ['1990-е','Иркутская ветвь развивалась через Су-30МКИ. Она получила переднее горизонтальное оперение и двигатели с управляемым вектором тяги.',
        'The Irkutsk branch developed through the Su-30MKI, with canards and thrust-vectoring engines.'],
      ['2012','Су-30СМ впервые поднялся в воздух. Вариант адаптировали для российских ВВС на базе разработок семейства МКИ.',
        'The Su-30SM took its first flight. The variant adapted work from the MKI family for the Russian Air Force.']
    ],
    play:['Второй соперник в догфайте часто меняет высоту. В перехвате пара Су-30СМ сопровождает бомбардировщик.',
      'The second Dogfight opponent often changes altitude. A pair of Su-30SMs escorts the bomber in Intercept.'],
    sources:[
      ['https://uacrussia.ru/ru/aircraft/lineup/lineup/su-30sme/',...uac],
      ['https://rostec.ru/media/news/istrebitel-su-30sm2-gospodstvo-v-vozdukhe/','Ростех · Семейство Су-30','Rostec · Su-30 family']
    ]
  },
  su35:{
    title:['Су-35С Flanker-E','Su-35S Flanker-E'],country:RUSSIA,designer:['ОКБ Сухого','Sukhoi Design Bureau'],role:['Многоцелевой истребитель','Multirole fighter'],
    specs:{speed:mach(2.25),ceiling:18,range:3600,rangeType:['На крейсерской высоте','At cruise altitude'],crew:1,
      length:21.9,wingspan:14.7,height:5.9,mtow:34.5,engines:['2 × АЛ-41Ф1С (117С)','2 × AL-41F1S (117S)'],thrust:'2 × 142',gun:['30 мм ГШ-30-1','30 mm GSh-30-1']},
    history:[
      ['1990-е','Индекс Су-35 впервые использовали для демонстрации Су-27М. У более позднего Су-35С другая программа глубокой модернизации.',
        'The Su-35 label was first used for displays of the Su-27M. The later Su-35S came from a separate modernization program.'],
      ['2008','19 февраля взлетел прототип нового Су-35. Проект получил двигатели 117С, новую авионику и переработанный планер.',
        'The new Su-35 prototype flew on February 19. The program introduced 117S engines, new avionics and a revised airframe.'],
      ['2009','Первый серийный контракт закрепил выпуск Су-35С для российских ВВС.',
        'The first production contract set up deliveries of the Su-35S for the Russian Air Force.']
    ],
    play:['Финальный соперник в догфайте. Быстро перекладывает крен и держит скорость при смене направления.',
      'The final Dogfight opponent. It rolls quickly and carries speed when changing direction.'],
    sources:[['https://uacrussia.ru/ru/aircraft/lineup/lineup/su-35/',...uac]]
  },
  a10:{
    title:'A-10C Thunderbolt II',country:US,designer:'Fairchild Republic',role:['Штурмовик непосредственной поддержки','Close-air-support aircraft'],
    specs:{speed:speed(676),ceiling:13.72,range:1290,rangeType:['По данным ВВС США','U.S. Air Force published range'],crew:1,
      length:16.26,wingspan:17.53,height:4.47,mtow:23.13,engines:'2 × GE TF34-GE-100',thrust:'2 × 40',gun:'30 mm GAU-8/A Avenger'},
    history:[
      ['1972','Fairchild Republic подняла в воздух YA-10A. Прототип выиграл конкурс A-X у Northrop YA-9A. В конструкции с начала проекта учитывали размеры пушки GAU-8.',
        'Fairchild Republic flew the YA-10A. It won the A-X competition against Northrop’s YA-9A, and the GAU-8 gun shaped the design from the outset.'],
      ['1976','Первые серийные A-10 начали службу. Двигатели установили высоко над фюзеляжем, а кабину защитили бронёй.',
        'Production A-10s entered service. The design placed both engines high over the fuselage and protected the cockpit with armor.'],
      ['2007','A-10C достиг начальной готовности после модернизации Precision Engagement с цифровыми дисплеями и новой авионикой.',
        'The A-10C reached initial operational capability after the Precision Engagement upgrade added digital displays and revised avionics.']
    ],
    play:['Медленнее Су-25 и выдерживает больше попаданий. Длинная очередь слегка сбрасывает скорость благодаря игровой отдаче GAU-8.',
      'Slower than the Su-25 and can take more hits. A long burst costs a little airspeed through simulated GAU-8 recoil.'],
    sources:[
      [airforce(104490,'a-10c-thunderbolt-ii'),...usaf],
      ['https://www.edwards.af.mil/News/Article/1514256/this-week-in-edwards-history/','Авиационная история базы Эдвардс','Edwards Air Force Base history'],
      ['https://www.acc.af.mil/News/Article-Display/Article/202402/precision-engagement-increases-warthogs-lethality/','ACC · Модернизация A-10C','ACC · A-10C upgrade']
    ]
  },
  su25:{
    title:['Су-25 Frogfoot','Su-25 Frogfoot'],country:USSR,designer:['ОКБ Сухого','Sukhoi Design Bureau'],role:['Бронированный штурмовик','Armored ground-attack aircraft'],
    specs:{speed:speed(850),ceiling:7,range:1950,rangeType:['С четырьмя подвесными баками','With four external tanks'],crew:1,
      length:15.53,wingspan:14.36,height:4.8,mtow:17.35,engines:['2 × Р-95Ш','2 × R-95Sh'],thrust:'2 × 41',gun:['30 мм ГШ-30-2','30 mm GSh-30-2']},
    note:['Числа приведены по экспортному Су-25К. Скорость указана на высоте 200 м.',
      'Figures refer to the Su-25K export variant. Speed is quoted at 200 m altitude.'],
    history:[
      ['1960-е','ОКБ Сухого начало прорабатывать компактный бронированный самолёт поддержки. Проект получил индекс Т-8.',
        'Sukhoi started work on a compact, armored support aircraft. The design received the T-8 designation.'],
      ['1975','22 февраля лётчик-испытатель Владимир Ильюшин впервые поднял Т-8-1 в воздух.',
        'Test pilot Vladimir Ilyushin took the T-8-1 on its first flight on February 22.'],
      ['1979','Серийный выпуск развернули в Тбилиси. Позже для экспорта появился Су-25К.',
        'Series production began in Tbilisi. Sukhoi subsequently developed the Su-25K for export.']
    ],
    play:['Быстрее A-10C, легче перекладывается в вираж. В штурмовке несёт четыре Х-25МЛ.',
      'Faster than the A-10C and quicker to bank into a turn. Carries four Kh-25MLs in Ground Attack.'],
    sources:[
      ['https://www.vhu.sk/prudove-podzvukove-bitevne-lietadlo-su-25k/','Военно-исторический институт Словакии','Military History Institute, Slovakia'],
      ['https://rostec.ru/media/news/grachi-prileteli-polveka-pervomu-poletu-su-25/','Ростех · Первый полёт','Rostec · First flight'],
      ['https://victorymuseum.ru/encyclopedia/technic/voenno-vozdushnye-sily/samolet-shturmovik-su-25-sssr/','Музей Победы · Су-25','Victory Museum · Su-25']
    ]
  },
  bomber:{
    title:['Тяжёлый бомбардировщик','Heavy bomber'],country:['Мир AFTERBURN','AFTERBURN universe'],role:['Вымышленный самолёт','Fictional aircraft'],
    specs:null,
    history:[
      [['Перехват','Intercept'],'Модель появилась как главная цель высотного перехвата. Для неё сделали длинное стреловидное крыло, четыре двигателя и собственную кабину.',
        'The model was created as the main target of the high-altitude interception. It has swept wings, four engines and its own cockpit.'],
      [['Ночная разведка','Night Recon'],'Бомбардировщик стал доступен для свободного полёта. Для этого режима ему дали учебное вооружение и тяжёлую модель управления.',
        'Night Recon made the bomber flyable. It received training stores and heavy handling for free flight.']
    ],
    play:['Широкий вираж и медленная перекладка крена. За штурвал можно сесть в ночной разведке.',
      'Wide turns and slow roll response. Flyable in Night Recon.'],
    sources:[]
  }
};
