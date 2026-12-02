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
      ['Флоту США понадобился палубный самолёт, который мог бы брать больше топлива и груза. В McDonnell Douglas взяли за основу знакомый морякам Hornet. Для Super Hornet увеличили крыло и фюзеляж, а подросший самолёт получил более мощные двигатели F414.',
        'The U.S. Navy wanted a carrier fighter that could carry more fuel and payload. McDonnell Douglas started with the familiar Hornet, enlarging its wing and fuselage and fitting the Super Hornet with more powerful F414 engines.'],
      ['Первый Super Hornet взлетел в ноябре 1995 года. Из проекта выросли одноместный F/A-18E и двухместный F/A-18F. В 2001 году VFA-115 стала первой эскадрильей, готовой к службе на новом самолёте.',
        'The first Super Hornet flew in November 1995. The program produced the single-seat E and two-seat F. In 2001, VFA-115 became the first squadron ready for operational service on the new aircraft.']
    ],
    play:['Плавно входит в вираж и уверенно держит крен.',
      'Banks smoothly and stays steady through turns.'],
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
      ['Первый полёт будущего F-16 случился прямо на скоростной рулёжке. В январе 1974 года прототип YF-16 начал раскачиваться на полосе. Испытатель Фил Остричер поднял его в воздух, восстановил управление и благополучно сел.',
        'The first flight of the future F-16 started with a high-speed taxi test. In January 1974, the YF-16 prototype began oscillating on the runway. Test pilot Phil Oestricher lifted off, regained control and landed safely.'],
      ['General Dynamics задумывала YF-16 как лёгкий и отзывчивый истребитель. В 1984 году взлетел F-16C. Обновлённая кабина и новый радар помогли лёгкому истребителю взять на себя больше задач.',
        'General Dynamics designed the YF-16 as a light, responsive fighter. In 1984, the F-16C flew with a revised cockpit and a new radar that helped the lightweight jet take on more roles.']
    ],
    play:['Быстро перекладывается из крена в крен, поэтому легко менять направление в дуэли.',
      'Rolls quickly from one bank to the other, making it easy to change direction in a duel.'],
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
      ['В конце холодной войны ВВС США искали преемника F-15. От нового истребителя ждали малозаметности и способности долго лететь на сверхзвуке без форсажа. За заказ боролись два прототипа, YF-22 от Lockheed и YF-23 от Northrop. В 1991 году ВВС выбрали команду YF-22.',
        'Near the end of the Cold War, the U.S. Air Force was looking for a successor to the F-15. It wanted a hard-to-detect fighter that could sustain supersonic flight without afterburner. Lockheed’s YF-22 and Northrop’s YF-23 competed for the contract, and the Air Force chose the YF-22 team in 1991.'],
      ['Победивший прототип ещё предстояло довести до серии. Первый F-22A полетел в 1997 году. В 2005 году Raptor достиг начальной боевой готовности.',
        'The winning prototype still had to become a production aircraft. The first F-22A flew in 1997, and the Raptor reached initial operational capability in 2005.']
    ],
    play:['Самый дальний радар среди самолётов, доступных игроку в догфайте.',
      'The longest radar reach among the player’s aircraft in Dogfight.'],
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
      ['Идея Joint Strike Fighter заключалась в том, чтобы на общей основе создать самолёты для разных заказчиков. Первым в 2006 году взлетел F-35A, вариант для обычных аэродромов. Его и выбрали за основу для израильского Adir.',
        'Joint Strike Fighter was conceived as a family of aircraft built on a common design for different customers. The F-35A, made for conventional runways, first flew in 2006 and became the basis for Israel’s Adir.'],
      ['В 2016 году первый F-35I представили в Форт-Уэрте. Затем самолётам и экипажам предстояло освоиться на базе Неватим. В конце 2017 года израильские ВВС объявили парк Adir готовым к службе.',
        'The first F-35I was unveiled in Fort Worth in 2016. The aircraft and their crews then had to settle in at Nevatim. In late 2017, the Israeli Air Force declared its Adir fleet operational.']
    ],
    play:['Доступен для свободного полёта в ночной разведке. В других вылетах может появиться как самолёт поддержки.',
      'Flyable in Night Recon and can appear as a support aircraft in other sorties.'],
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
      ['На скоростях, на которые рассчитывали МиГ-25, обшивка сильно нагревалась. В ОКБ Микояна выбрали термостойкую сталь. Стальной планер получился тяжёлым, и ключевую роль в проекте сыграла тяга двух мощных двигателей Р-15.',
        'At the speeds envisioned for the MiG-25, its skin would heat up considerably. Mikoyan chose heat-resistant steel. The steel airframe was heavy, making the thrust of two powerful R-15 engines central to the design.'],
      ['9 сентября 1964 года взлетел Е-155П-1, прототип перехватчика МиГ-25П. На той же основе появились разведывательные версии, для которых скорость и высота были столь же важны.',
        'On September 9, 1964, the Ye-155P-1 flew for the first time. It became the MiG-25P interceptor. MiG-25 reconnaissance variants grew out of the same design, with speed and altitude just as central to their role.']
    ],
    play:['Сильный разгон на прямой и широкие виражи. В перехвате задача — выйти на эшелон 25 км.',
      'Strong acceleration in a straight line and broad turns. Intercept takes you up to the 25 km flight level.'],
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
      ['В конце 1960-х ВВС США искали истребитель, который сочетал бы скорость с манёвренностью. В McDonnell Douglas спроектировали Eagle с большим крылом и двумя двигателями, чтобы у самолёта был запас тяги для энергичных манёвров.',
        'In the late 1960s, the U.S. Air Force wanted a fighter that could combine speed with maneuverability. McDonnell Douglas gave the Eagle a large wing and two engines to provide the thrust for energetic maneuvers.'],
      ['Первый F-15A взлетел на базе Эдвардс в 1972 году. Через семь лет появился F-15C. Одним из главных изменений стал увеличенный внутренний запас топлива, позволивший Eagle дольше оставаться в воздухе.',
        'The first F-15A flew at Edwards Air Force Base in 1972. The F-15C followed seven years later. A key change was additional internal fuel, which let the Eagle stay in the air longer.']
    ],
    play:['Быстро отзывается на управление в наборе высоты и легко доворачивает к цели.',
      'Responds quickly to control inputs in the climb and turns readily toward a contact.'],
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
      ['Су-27 мог получиться совсем другим самолётом. В 1977 году в воздух поднялся первый прототип Т-10. На испытаниях стало ясно, что с исходной компоновкой трудно достичь нужных лётных характеристик. ОКБ Сухого решилось на глубокую переделку.',
        'The Su-27 could have turned out very differently. The first T-10 prototype flew in 1977. Flight tests showed how hard it would be to reach the design targets with the original layout, so Sukhoi committed to a major redesign.'],
      ['Переработанный Т-10С взлетел в 1981 году. Из него вырос серийный Су-27, а та же конструкция дала начало двухместному Су-30 и палубному Су-33.',
        'The redesigned T-10S flew in 1981 and became the production Su-27. That same design eventually led to the two-seat Su-30 and the carrier-based Su-33.']
    ],
    play:['Первый соперник в догфайте. Разгоняется на прямой и разворачивается по широкой дуге.',
      'The first Dogfight opponent. It accelerates on the straight and turns in broad arcs.'],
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
      ['Семейство Су-30 выросло из двухместного Су-27УБ. В длительном вылете два члена экипажа могли разделить работу в кабине. В 1990-х эта ветвь получила новый импульс благодаря программе Су-30МКИ для Индии.',
        'The Su-30 family grew out of the two-seat Su-27UB. A crew of two could share the workload on long flights. In the 1990s, the branch gained momentum through the Su-30MKI program for India.'],
      ['Опыт экспортного проекта использовали при создании Су-30СМ для российских ВВС. Самолёт унаследовал от МКИ переднее оперение и двигатели, способные менять направление тяги. Первый Су-30СМ взлетел в 2012 году.',
        'The export program informed the Su-30SM for the Russian Air Force. It inherited the MKI’s canards and thrust-vectoring engines. The first Su-30SM flew in 2012.']
    ],
    play:['Второй соперник в догфайте, часто меняет высоту. В перехвате Су-30СМ сопровождают бомбардировщик.',
      'The second Dogfight opponent often changes altitude. Su-30SMs escort the bomber in Intercept.'],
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
      ['Через несколько десятилетий после первого полёта Су-27 его конструкция всё ещё давала инженерам простор для работы. В Су-35С сохранили общую схему Flanker, переработали планер и установили новые двигатели и авионику.',
        'Decades after the Su-27 first flew, its design still gave engineers room to develop it. The Su-35S kept the Flanker layout while reworking the airframe and fitting new engines and avionics.'],
      ['Прототип поднялся в воздух 19 февраля 2008 года. В следующем году российские ВВС заказали первые серийные Су-35С.',
        'The prototype flew on February 19, 2008. The following year brought the first Russian Air Force production order for the Su-35S.']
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
      ['A-10 проектировали, чтобы он мог долго оставаться рядом с войсками на земле и ждать, когда понадобится поддержка. Fairchild Republic сделала ставку на устойчивый полёт на малой скорости и защиту пилота. Прототип YA-10A взлетел в 1972 году и выиграл конкурс A-X.',
        'The A-10 was designed to stay near troops on the ground until they needed support. Fairchild Republic prioritized steady low-speed flight and pilot protection. Its YA-10A prototype flew in 1972 and won the A-X competition.'],
      ['Через несколько десятилетий у уже служивших A-10 появилась новая кабина с цифровыми дисплеями и обновлённой электроникой. Модернизированная версия A-10C была готова к службе в 2007 году.',
        'Decades later, A-10s already in service received digital cockpit displays and new avionics. The upgraded A-10C reached initial operational capability in 2007.']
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
      ['В конце 1960-х ОКБ Сухого взялось за самолёт, который мог бы работать с простых аэродромов и выдерживать повреждения. Так появился замысел Т-8, компактного штурмовика с бронированной кабиной.',
        'In the late 1960s, Sukhoi set out to build an aircraft that could use basic airfields and withstand damage. The result was the T-8 design, a compact ground-attack aircraft with an armored cockpit.'],
      ['22 февраля 1975 года испытатель Владимир Ильюшин впервые поднял Т-8-1 в воздух. Спустя четыре года в Тбилиси начался серийный выпуск Су-25.',
        'Test pilot Vladimir Ilyushin took the T-8-1 on its first flight on February 22, 1975. Four years later, the Su-25 entered series production in Tbilisi.']
    ],
    play:['Отзывчивый крен и хороший запас скорости для смены направления между заходами.',
      'Responsive roll control and enough speed to change direction between passes.'],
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
      ['Бомбардировщик появился в AFTERBURN вместе с высотным перехватом. Пока игрок набирает высоту, тяжёлый самолёт с двумя истребителями сопровождения уходит к границе. Его маршрут задаёт темп всей миссии.',
        'The bomber came to AFTERBURN with the high-altitude intercept mission. While the player climbs, the heavy aircraft and its two escorts head toward the border. Its route sets the pace of the whole sortie.'],
      ['В «Ночной разведке» игрок уже сам садится за его штурвал. На тяжёлом борту даже знакомый пролив ощущается иначе, потому что каждый вираж занимает больше времени.',
        'Night Recon puts the player at the bomber’s controls. In a heavy aircraft, even the familiar strait feels different as each turn takes longer.']
    ],
    play:['Медленно набирает крен и разворачивается по широкой дуге.',
      'Banks slowly and needs room to turn.'],
    sources:[]
  }
};
