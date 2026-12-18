/* Грибница — игровые данные: рост, улучшения, мутации, достижения, эры */
(function (root) {
  'use strict';
  const M = root.MYC = root.MYC || {};
  const D = M.data = {};

  // ---------------------------------------------------------------------------
  // Константы баланса
  // ---------------------------------------------------------------------------
  D.C = {
    COST_GROWTH: 1.15,
    ACH_BONUS: 0.02,          // +2% производства за каждое достижение
    SPORE_BONUS: 0.02,        // +2% за каждую спору (за всё время)
    SPORE_POWER_STEP: 0.01,   // мутация «Сила спор»
    SPORE_DIV: 3e6,           // спор = floor((цикл / DIV) ^ EXP)
    SPORE_EXP: 0.25,
    MATURE_SEC: 900,          // споры созревают 15 минут цикла
    ARK_MULT: 3,              // каждый этап ковчега — ×3 навсегда
    NGP_MULT: 5,              // каждое прохождение — ×5 навсегда
    SEASON_SEC: 180,          // длительность сезона, сек
    SEASON_BASE: 2,           // сезонный бонус
    SEASON_STEP: 0.5,         // +за уровень «Сезонного ритма»
    OFFLINE_CAP_H: 6,
    OFFLINE_EFF: 0.5,
    FF_MIN: 75, FF_MAX: 150,  // интервал светлячков, сек
    FF_STAY: 12,              // сколько светлячок летает, сек
    FIRST_FF: 40,             // первый светлячок в новой игре
    SAVE_KEY: 'mycelia.save.v1'
  };

  // ---------------------------------------------------------------------------
  // Иконки (SVG 24×24, обводка currentColor)
  // ---------------------------------------------------------------------------
  D.ICONS = {
    nutrient: '<path d="M12 2.8c3.6 4.7 6.2 8.1 6.2 11.2a6.2 6.2 0 0 1-12.4 0c0-3.1 2.6-6.5 6.2-11.2z"/><path d="M9.2 14.6a2.8 2.8 0 0 0 2.8 2.8"/>',
    spore: '<circle cx="12" cy="12" r="3.4"/><circle cx="12" cy="3.6" r="1.3"/><circle cx="19.3" cy="7.8" r="1.3"/><circle cx="19.3" cy="16.2" r="1.3"/><circle cx="12" cy="20.4" r="1.3"/><circle cx="4.7" cy="16.2" r="1.3"/><circle cx="4.7" cy="7.8" r="1.3"/>',
    hypha: '<path d="M4 21c2-5 5-6 6-10s3-6 7-8"/><path d="M8.6 13.6c-2-1-3.6-1-5-3"/><path d="M11.9 8.4c2 .5 4 2.5 5 5"/><path d="M15.2 4.1c1.6.3 3 1.3 4 2.6"/>',
    rhizo: '<path d="M5 21c2-6 0-10 4-18"/><path d="M10.5 21c-1-6 3-10 1-18"/><path d="M15.5 21c2-6-1-11 3-18"/><path d="M6.4 14.2c2.2.5 5.2.5 9.4-1"/><path d="M7.4 8.2c2 .6 4.6.6 8.8-.5"/>',
    foxfire: '<rect x="2.5" y="10" width="19" height="7" rx="3.5"/><ellipse cx="18" cy="13.5" rx="1.6" ry="3.5"/><circle cx="7" cy="12.6" r=".9"/><circle cx="10.6" cy="14.6" r=".9"/><circle cx="13.6" cy="12.2" r=".9"/><path d="M6 6.5l.8 1.4M12 4.6v1.6M17.6 6.3l-.8 1.4"/>',
    myco: '<path d="M12 2.5v8.5"/><path d="M12 11c-1 3-4 4-6.5 7.5M12 11c1 3 4 4 6.5 7.5M12 11v9.5"/><path d="M8.1 15.3c-1.5.3-2.9.1-4.2-.7M15.9 15.3c1.5.3 2.9.1 4.2-.7"/><path d="M9 5.5c1-.8 2-1 3-1s2 .2 3 1"/>',
    glade: '<path d="M3.5 11.5a8.5 6.5 0 0 1 17 0z"/><path d="M9.8 11.5v6a2.2 2.2 0 0 0 4.4 0v-6"/><circle cx="8.6" cy="8.4" r=".9"/><circle cx="14.6" cy="7.6" r=".9"/><path d="M3 21.2h18"/>',
    lichen: '<path d="M2.5 19.5c0-4.2 3.5-8.5 8.7-8.5s9.4 3.4 10.3 8.5z"/><circle cx="8" cy="15.8" r="1.7"/><circle cx="13.2" cy="14.2" r="1.2"/><circle cx="16.8" cy="17.2" r="1.4"/><path d="M8.2 11.2c-.5-2.1.6-4.2 2.6-5.2M14.2 11.3c.8-1.7 2.4-2.7 4.2-2.9"/>',
    ring: '<circle cx="12" cy="13" r="7.2" stroke-dasharray="2.3 2.6"/><circle cx="12" cy="13" r="2.2"/><path d="M12 2v3.2M10.4 3.6h3.2"/>',
    mother: '<path d="M12 21.2v-7.4"/><path d="M12 13.8c-2.6 0-6.4-1.3-6.4-5.2S8.7 2.6 12 2.6s6.4 2.1 6.4 6-3.8 5.2-6.4 5.2z"/><path d="M12 21.2c-2.2 0-4.2.5-6.4 0M12 21.2c2.2 0 4.2.5 6.4 0"/><path d="M12 10.6 9.4 8.4M12 12.2l3.2-2.6"/>',
    web: '<circle cx="5" cy="5.8" r="2"/><circle cx="19" cy="5.8" r="2"/><circle cx="12" cy="12" r="2.3"/><circle cx="5" cy="18.8" r="2"/><circle cx="19" cy="18.2" r="2"/><path d="M6.6 7.1l3.7 3.2M17.4 7.1l-3.7 3.2M6.5 17.5l3.8-3.9M17.4 16.9l-3.6-3.4M7 5.8h10"/>',
    cave: '<path d="M2.5 20.5c0-8.2 4-15.2 9.5-15.2s9.5 7 9.5 15.2"/><path d="M8 8.6l1 3.1 1-3.6M13.4 7.2l1.1 4 1-3.6"/><path d="M6.8 20.5c0-2 1-3.2 2.1-3.2s1.6 1.1 1.6 3.2M13.9 20.5c0-1.6.8-2.6 1.9-2.6s1.8 1 1.8 2.6"/>',
    contin: '<path d="M2 18.2l5-8.2 3 4.1 3.1-6.3 4.1 6.3 2-3.1 2.8 7.2z"/><path d="M2 21.2h20"/><circle cx="7" cy="5" r="1.6"/>',
    heart: '<circle cx="12" cy="12" r="9.2"/><circle cx="12" cy="12" r="3.1"/><path d="M3.4 9.4c4 1.6 13.2 1.6 17.2 0M3.4 14.6c4-1.6 13.2-1.6 17.2 0"/>',
    firefly: '<ellipse cx="12" cy="14.5" rx="3.2" ry="4.6"/><path d="M12 9.9V7.5M10.2 6l1.8 1.5L13.8 6"/><path d="M8.8 12.4C6.6 10.6 4.4 10.8 3 12.4M15.2 12.4c2.2-1.8 4.4-1.6 5.8 0"/><path d="M10 17.5h4"/>',
    ark: '<path d="M12 2.2c4.1 4 5.6 8.6 5.6 12.2a5.6 5.6 0 0 1-11.2 0c0-3.6 1.5-8.2 5.6-12.2z"/><circle cx="12" cy="13.6" r="2.1"/><path d="M8.8 21.2 7.4 22.6M15.2 21.2l1.4 1.4M12 20.8v2.1"/>',
    tap: '<path d="M9.5 11V5.2a1.7 1.7 0 0 1 3.4 0V10l4.6 1a2.4 2.4 0 0 1 1.9 2.7l-.8 5.1a3 3 0 0 1-3 2.6h-4.4a3 3 0 0 1-2.4-1.2L5.4 15.6a1.7 1.7 0 0 1 2.6-2.2z"/><path d="M6 6.2A5.2 5.2 0 0 1 16.2 5"/>',
    star: '<path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.7l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.6M12 18.9v2.6M21.5 12h-2.6M5.1 12H2.5M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8M18.7 18.7l-1.8-1.8M7.1 7.1 5.3 5.3"/><circle cx="12" cy="12" r="6.6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
    tree: '<path d="M12 21v-5"/><path d="M12 3 5.5 12h3L6 16h12l-2.5-4h3z"/>',
    dna: '<path d="M7 3c0 6 10 6 10 12 0 3-2 5-2 6M17 3c0 6-10 6-10 12 0 3 2 5 2 6"/><path d="M8.5 7h7M8 17h8M9.6 12h4.8"/>',
    up: '<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"/>',
    leaf: '<path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15z"/><path d="M5 19 13 11"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="M9.5 3.8 12 6l2.5-2.2M9.5 20.2 12 18l2.5 2.2"/>',
    flower: '<circle cx="12" cy="10" r="2.4"/><path d="M12 7.6C12 4 9.5 3 8.4 4.4 7 6.2 9.6 8 9.9 8.7M14.1 8.7c.3-.7 2.9-2.5 1.5-4.3C14.5 3 12 4 12 7.6M14.4 10.4c3.2.4 4.5-1.6 3.5-3.1M9.6 10.4c-3.2.4-4.5-1.6-3.5-3.1"/><path d="M12 12.4V21M12 17c-2-2-4.5-2-5.5-1M12 18c2-2 4.5-2 5.5-1"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/>',
    sound: '<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
    sparkle: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><path d="M12 8.5 13 11l2.5 1-2.5 1-1 2.5-1-2.5L8.5 12 11 11z"/>',
    rain: '<path d="M7 15a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.3 1.3A3.9 3.9 0 0 1 17 15z"/><path d="M8.5 18.5 7.5 21M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/>',
    bolt: '<path d="M13.5 2 5 13.5h6l-1 8.5L19 10h-6z"/>'
  };

  // ---------------------------------------------------------------------------
  // Рост (генераторы)
  // ---------------------------------------------------------------------------
  // color — цвет нитей этого типа в мире
  D.GENS = [
    { id: 'hypha', cost: 10, prod: 0.12, color: '#e9fff6',
      name: { ru: 'Гифа', en: 'Hypha' },
      plural: { ru: ['гифа', 'гифы', 'гиф'], en: ['hypha', 'hyphae'] },
      desc: { ru: 'Тончайшая нить. С неё начинается всё.', en: 'The finest thread. Everything starts here.' } },
    { id: 'rhizo', cost: 120, prod: 1, color: '#ffd38a',
      name: { ru: 'Ризоморф', en: 'Rhizomorph' },
      desc: { ru: 'Шнур из тысяч сплетённых нитей. Тянется на метры под корнями.', en: 'A cord of a thousand braided threads, reaching far under the roots.' } },
    { id: 'foxfire', cost: 1500, prod: 8, color: '#9dff7a',
      name: { ru: 'Гнилушка', en: 'Foxfire Log' },
      desc: { ru: 'Упавший ствол, что светится по ночам. Пир для разложителей.', en: 'A fallen log glowing at night. A feast for decomposers.' } },
    { id: 'myco', cost: 20000, prod: 65, color: '#5ef0d0',
      name: { ru: 'Микориза', en: 'Mycorrhiza' },
      desc: { ru: 'Союз с корнями деревьев: минералы в обмен на сладкий сок.', en: 'A pact with tree roots: minerals traded for sweet sap.' } },
    { id: 'glade', cost: 2.8e5, prod: 580, color: '#ff9a7a',
      name: { ru: 'Грибная поляна', en: 'Mushroom Glade' },
      desc: { ru: 'Шляпки над землёй — лишь верхушка того, что скрыто внизу.', en: 'The caps above ground are just the tip of what lies below.' } },
    { id: 'lichen', cost: 4e6, prod: 5100, color: '#d8f56a',
      name: { ru: 'Лишайник', en: 'Lichen' },
      desc: { ru: 'Союз с водорослью. Терпеливо растворяет даже камень.', en: 'A partnership with algae. Patiently dissolves even stone.' } },
    { id: 'ring', cost: 6e7, prod: 46000, color: '#d49bff',
      name: { ru: 'Ведьмин круг', en: 'Fairy Ring' },
      desc: { ru: 'Кольцо грибов, о котором слагают сказки. Растёт веками.', en: 'A ring of mushrooms that inspires folk tales. Grows for centuries.' } },
    { id: 'mother', cost: 1e9, prod: 4.5e5, color: '#ffc46b',
      name: { ru: 'Древо-Мать', en: 'Mother Tree' },
      desc: { ru: 'Древнейшее дерево леса — узел, через который течёт всё.', en: 'The oldest tree of the forest — the hub everything flows through.' } },
    { id: 'web', cost: 1.8e10, prod: 4.7e6, color: '#7fd4ff',
      name: { ru: 'Лесная сеть', en: 'Wood Wide Web' },
      desc: { ru: 'Тысячи деревьев переговариваются через твои нити.', en: 'Thousands of trees talk to each other through your threads.' } },
    { id: 'cave', cost: 3.5e11, prod: 5.4e7, color: '#8f9bff',
      name: { ru: 'Пещерный сад', en: 'Cave Garden' },
      desc: { ru: 'Вечная тьма глубин — ни солнца, ни соперников.', en: 'The eternal dark of the depths — no sun, no rivals.' } },
    { id: 'contin', cost: 7.5e12, prod: 6.5e8, color: '#ff8fc8',
      name: { ru: 'Материковая грибница', en: 'Continental Mycelium' },
      desc: { ru: 'Под реками, горами и городами — одна сеть.', en: 'Beneath rivers, mountains and cities — one network.' } },
    { id: 'heart', cost: 1.7e14, prod: 8.5e9, color: '#ff6f5e',
      name: { ru: 'Сердце планеты', en: 'Planet Heart' },
      desc: { ru: 'Нити обвивают ядро. Планета дышит вместе с тобой.', en: 'Threads wrap the core. The planet breathes with you.' } }
  ];

  // Вехи: при достижении количества — производство вида ×2 (бесплатно)
  D.MILESTONES = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
  D.MILESTONE_MULT = 2;

  // ---------------------------------------------------------------------------
  // Улучшения
  // ---------------------------------------------------------------------------
  const GEN_TIERS = [
    { at: 10, mult: 2, costF: 30 },
    { at: 25, mult: 2, costF: 800 },
    { at: 50, mult: 2, costF: 5e4 },
    { at: 100, mult: 2, costF: 3e8 },
    { at: 200, mult: 3, costF: 1e16 }
  ];
  D.GEN_TIERS = GEN_TIERS;

  const GEN_UP_TEXT = [
    [ // гифа
      ['Апикальный рост', 'Apical Growth', 'Нить растёт кончиком — быстро и точно.', 'A thread grows from its tip — fast and precise.'],
      ['Ветвление', 'Branching', 'Одна нить — две нити — четыре.', 'One thread, two threads, four.'],
      ['Анастомоз', 'Anastomosis', 'Нити срастаются в единую сеть.', 'Threads fuse into a single web.'],
      ['Хитиновый каркас', 'Chitin Scaffold', 'Прочные стенки — из того же, что панцирь жука.', 'Sturdy walls, made like a beetle’s shell.'],
      ['Бесконечная нить', 'Endless Thread', 'Если вытянуть все нити в одну, она обогнёт Землю.', 'Laid end to end, your threads would circle the Earth.']
    ],
    [ // ризоморф
      ['Шнуровой рост', 'Cord Growth', 'Тысячи нитей идут в одной упряжке.', 'Thousands of threads pulling as one.'],
      ['Меланиновая броня', 'Melanin Armor', 'Тёмная оболочка — защита от холода и врагов.', 'A dark coat against cold and enemies.'],
      ['Водные каналы', 'Water Channels', 'Внутри шнура течёт вода, как по трубам.', 'Water flows inside the cord like through pipes.'],
      ['Опёнковый натиск', 'Honey Fungus Surge', 'Опёнок умеет занимать целые леса.', 'Honey fungus can take over entire forests.'],
      ['Корни без дерева', 'Treeless Roots', 'Их принимают за корни. И ошибаются.', 'People mistake them for roots. They are wrong.']
    ],
    [ // гнилушка
      ['Холодный свет', 'Cold Light', 'Люциферин светится, не обжигая.', 'Luciferin glows without burning.'],
      ['Лигнинолиз', 'Ligninolysis', 'Даже самую прочную древесину можно разобрать.', 'Even the toughest wood can be taken apart.'],
      ['Белая гниль', 'White Rot', 'Древесина светлеет и становится мягкой, как губка.', 'Wood turns pale and soft as a sponge.'],
      ['Жуки-союзники', 'Beetle Allies', 'Короеды прокладывают ходы — нити идут следом.', 'Bark beetles dig tunnels — threads follow.'],
      ['Вечное тление', 'Eternal Smoulder', 'Одно бревно кормит грибницу десятилетиями.', 'One log feeds the network for decades.']
    ],
    [ // микориза
      ['Арбускулы', 'Arbuscules', 'Крошечные деревца внутри клеток корня.', 'Tiny tree-like structures inside root cells.'],
      ['Сахарный обмен', 'Sugar Trade', 'Честная сделка: вода и фосфор за сахар.', 'A fair deal: water and phosphorus for sugar.'],
      ['Корневой шёпот', 'Root Whisper', 'Деревья научились просить о помощи.', 'Trees have learned to ask for help.'],
      ['Сигнал тревоги', 'Alarm Signal', 'Нападут на одно дерево — узнает весь лес.', 'Attack one tree and the whole forest knows.'],
      ['Вечный союз', 'Eternal Alliance', 'Этому договору четыреста миллионов лет.', 'This pact is four hundred million years old.']
    ],
    [ // поляна
      ['После дождя', 'After the Rain', 'Ночь дождя — и утром поляна усыпана шляпками.', 'One rainy night — and by morning, caps everywhere.'],
      ['Пластинки и поры', 'Gills and Pores', 'Больше поверхности — больше спор.', 'More surface — more spores.'],
      ['Грибники-неудачники', 'Unlucky Foragers', 'Они ищут белые. Находят только тебя.', 'They hunt for porcini. They find only you.'],
      ['Споровый порошок', 'Spore Print', 'Одна шляпка роняет миллиарды спор.', 'One cap drops billions of spores.'],
      ['Царство шляпок', 'Kingdom of Caps', 'Поляна до самого горизонта.', 'A glade that reaches the horizon.']
    ],
    [ // лишайник
      ['Союз с водорослью', 'Pact with Algae', 'Она даёт сахар, ты — дом.', 'It gives sugar, you give a home.'],
      ['Кислотные нити', 'Acid Threads', 'Камень медленно сдаётся.', 'Stone slowly gives in.'],
      ['Жизнь на камне', 'Life on Stone', 'Там, где не выживет никто.', 'Where nothing else survives.'],
      ['Тундровый ковёр', 'Tundra Carpet', 'Олени благодарны.', 'The reindeer are grateful.'],
      ['Тысячелетний рост', 'Millennial Growth', 'Миллиметр в год. Но без остановки.', 'A millimetre a year. But never stopping.']
    ],
    [ // ведьмин круг
      ['Народные сказки', 'Folk Tales', 'Говорят, внутри круга танцуют феи.', 'They say fairies dance inside the ring.'],
      ['Хоровод', 'Round Dance', 'Шляпки встают в ряд, как по команде.', 'Caps line up as if on command.'],
      ['Расходящееся кольцо', 'Spreading Ring', 'Каждый год круг становится шире.', 'Every year the ring grows wider.'],
      ['Лунный свет', 'Moonlight', 'В полнолуние кольцо светится ярче.', 'Under a full moon the ring glows brighter.'],
      ['Круг без конца', 'Endless Circle', 'У круга нет ни начала, ни конца.', 'A circle has no beginning and no end.']
    ],
    [ // древо-мать
      ['Глубокие корни', 'Deep Roots', 'Корни уходят туда, где всегда есть вода.', 'Roots reach where there is always water.'],
      ['Забота о сеянцах', 'Nursing Seedlings', 'Старое дерево кормит молодые — через тебя.', 'The old tree feeds young ones — through you.'],
      ['Память колец', 'Memory of Rings', 'Каждое годичное кольцо — урок.', 'Every growth ring is a lesson.'],
      ['Наследство', 'Inheritance', 'Уходя, дерево отдаёт всё, что накопило.', 'When it falls, the tree gives away all it saved.'],
      ['Голос леса', 'Voice of the Forest', 'Через неё говорит весь лес.', 'The whole forest speaks through her.']
    ],
    [ // лесная сеть
      ['Подземный телеграф', 'Underground Telegraph', 'Химические сигналы бегут по нитям.', 'Chemical signals race along the threads.'],
      ['Обмен новостями', 'News Exchange', 'Где засуха, где жуки — все в курсе.', 'Drought here, beetles there — everyone knows.'],
      ['Сахарная биржа', 'Sugar Exchange', 'Излишки идут туда, где нужнее.', 'Surplus flows to where it is needed.'],
      ['Коллективный разум', 'Collective Mind', 'Лес думает медленно. Но думает.', 'The forest thinks slowly. But it thinks.'],
      ['Лес как организм', 'Forest as One', 'Отдельных деревьев больше нет.', 'There are no separate trees anymore.']
    ],
    [ // пещерный сад
      ['Слепые союзники', 'Blind Allies', 'Пещерные рачки разносят твои споры.', 'Cave shrimp carry your spores.'],
      ['Сталактитовые нити', 'Stalactite Threads', 'Нити свисают с потолка, как люстры.', 'Threads hang from the ceiling like chandeliers.'],
      ['Подземные реки', 'Underground Rivers', 'Вода несёт пищу из далёких мест.', 'Water brings food from distant places.'],
      ['Тепло недр', 'Heat of the Deep', 'Чем глубже, тем теплее.', 'The deeper, the warmer.'],
      ['Сад без солнца', 'Sunless Garden', 'Здесь никогда не наступает зима.', 'Winter never comes down here.']
    ],
    [ // материковая грибница
      ['Под реками', 'Under Rivers', 'Вода — не преграда, а дорога.', 'Water is not a barrier but a road.'],
      ['Горные хребты', 'Mountain Ridges', 'Нити огибают горы по трещинам.', 'Threads wind around mountains through cracks.'],
      ['Под городами', 'Under Cities', 'Люди ходят по тебе и ничего не замечают.', 'People walk over you and notice nothing.'],
      ['Тектонический рост', 'Tectonic Growth', 'Материки движутся. Ты — вместе с ними.', 'Continents drift. You drift with them.'],
      ['Единый материк', 'One Continent', 'От побережья до побережья — одна сеть.', 'Coast to coast — one network.']
    ],
    [ // сердце планеты
      ['Магматические нити', 'Magma Threads', 'Жар, который невозможно выдержать. Но ты выдерживаешь.', 'Unbearable heat. Yet you bear it.'],
      ['Пульс ядра', 'Core Pulse', 'Ядро бьётся в ритме твоих сигналов.', 'The core beats in time with your signals.'],
      ['Магнитное поле', 'Magnetic Field', 'Нити выстраиваются вдоль силовых линий.', 'Threads align with the field lines.'],
      ['Дыхание планеты', 'Planet’s Breath', 'Вдох — весна, выдох — осень.', 'Inhale — spring. Exhale — autumn.'],
      ['Живой мир', 'Living World', 'Планета больше не камень. Она — грибница.', 'The planet is no longer rock. It is mycelium.']
    ]
  ];

  const U = [];
  D.GENS.forEach((g, gi) => {
    GEN_TIERS.forEach((tier, ti) => {
      const txt = GEN_UP_TEXT[gi][ti];
      U.push({
        id: 'g' + gi + 't' + ti, kind: 'gen', gen: gi, mult: tier.mult,
        cost: g.cost * tier.costF, icon: g.id, tier: ti,
        req: (s) => s.gens[gi] >= tier.at,
        reqText: { kind: 'own', gen: gi, n: tier.at },
        name: { ru: txt[0], en: txt[1] }, flavor: { ru: txt[2], en: txt[3] }
      });
    });
  });

  // Касание
  const TAP_UPS = [
    { mult: 2, cost: 60, total: 25, n: ['Чуткие кончики', 'Sensitive Tips', 'Каждое касание чувствуется до самых кончиков.', 'Every touch is felt to the very tips.'] },
    { mult: 2, cost: 700, total: 300, n: ['Цепкие нити', 'Grasping Threads', 'Нити хватают всё, до чего дотянутся.', 'Threads grab everything within reach.'] },
    { npsFrac: 0.01, cost: 9000, total: 4000, n: ['Импульс сети', 'Network Pulse', 'Касание отзывается во всей сети.', 'A touch echoes through the whole web.'] },
    { mult: 3, cost: 2e5, total: 8e4, n: ['Сильный толчок', 'Strong Push', 'Почва вздрагивает.', 'The soil trembles.'] },
    { npsFrac: 0.02, cost: 3e7, total: 1e7, n: ['Резонанс', 'Resonance', 'Сеть звенит, как струна.', 'The web rings like a string.'] },
    { npsFrac: 0.03, cost: 5e10, total: 2e10, n: ['Ударная волна', 'Shockwave', 'Волна уходит на километры.', 'The wave travels for miles.'] },
    { mult: 5, cost: 8e14, total: 3e14, n: ['Подземный толчок', 'Tremor', 'Сейсмографы что-то фиксируют.', 'Seismographs pick something up.'] },
    { npsFrac: 0.05, cost: 2e19, total: 8e18, n: ['Пульс земли', 'Pulse of the Earth', 'Планета чувствует твоё прикосновение.', 'The planet feels your touch.'] }
  ];
  TAP_UPS.forEach((t, i) => {
    U.push({
      id: 'tap' + i, kind: t.mult ? 'tap' : 'tapNps', mult: t.mult || 1, npsFrac: t.npsFrac || 0,
      cost: t.cost, icon: 'tap',
      req: (s) => s.runTotal >= t.total,
      reqText: { kind: 'run', v: t.total },
      name: { ru: t.n[0], en: t.n[1] }, flavor: { ru: t.n[2], en: t.n[3] }
    });
  });

  // Глобальные
  const GLOBAL_UPS = [
    { mult: 1.25, cost: 2e4, n: ['Ферменты', 'Enzymes', 'Нити выделяют соки, растворяя всё вокруг.', 'Threads secrete juices that dissolve everything around.'] },
    { mult: 1.25, cost: 5e6, n: ['Влажная почва', 'Damp Soil', 'После дождя расти легче.', 'Growing is easier after rain.'] },
    { mult: 1.5, cost: 2e9, n: ['Тёплая подстилка', 'Warm Litter', 'Опавшие листья греют, как одеяло.', 'Fallen leaves keep you warm like a blanket.'] },
    { mult: 1.5, cost: 1e12, n: ['Трегалоза', 'Trehalose', 'Грибной сахар — запас на чёрный день.', 'Fungal sugar — savings for a rainy day.'] },
    { mult: 1.5, cost: 5e14, n: ['Подземные воды', 'Groundwater', 'Водоносный слой — твоя магистраль.', 'The aquifer is your highway.'] },
    { mult: 2, cost: 3e17, n: ['Древний лес', 'Ancient Forest', 'Лесу десять тысяч лет. Тебе — столько же.', 'The forest is ten thousand years old. So are you.'] },
    { mult: 2, cost: 2e20, n: ['Тектоника', 'Tectonics', 'Плиты сдвигаются, открывая новые пути.', 'Shifting plates open new paths.'] },
    { mult: 2, cost: 1e23, n: ['Магматическое тепло', 'Magma Heat', 'Недра щедры к тем, кто выдержит.', 'The depths reward those who endure.'] },
    { mult: 3, cost: 1e26, n: ['Дыхание мира', 'Breath of the World', 'Воздух наполнен твоими спорами.', 'The air is full of your spores.'] },
    { mult: 3, cost: 1e29, n: ['Песнь звёзд', 'Song of the Stars', 'Где-то там есть другие миры.', 'Somewhere out there are other worlds.'] }
  ];
  GLOBAL_UPS.forEach((t, i) => {
    U.push({
      id: 'glob' + i, kind: 'global', mult: t.mult, cost: t.cost, icon: 'sparkle',
      req: (s) => s.runTotal >= t.cost * 0.3,
      reqText: { kind: 'run', v: t.cost * 0.3 },
      name: { ru: t.n[0], en: t.n[1] }, flavor: { ru: t.n[2], en: t.n[3] }
    });
  });

  // Синергии: вид target получает +per за каждый source
  const SYN_UPS = [
    { target: 0, source: 1, per: 0.02, a: 25, b: 15, cost: 6e4, n: ['Сплетение', 'Interweaving', 'Тонкие нити вплетаются в толстые шнуры.', 'Fine threads weave into thick cords.'] },
    { target: 4, source: 2, per: 0.02, a: 10, b: 40, cost: 2.5e6, n: ['Светящаяся подстилка', 'Glowing Litter', 'Гнилушки кормят грибы.', 'Foxfire logs feed the mushrooms.'] },
    { target: 3, source: 7, per: 0.02, a: 50, b: 5, cost: 6e9, n: ['Корневой союз', 'Root Alliance', 'Древо-Мать делится со всеми корнями.', 'The Mother Tree shares with every root.'] },
    { target: 5, source: 9, per: 0.03, a: 50, b: 5, cost: 2e12, n: ['Каменная память', 'Stone Memory', 'Пещеры помнят лишайник с начала времён.', 'Caves remember lichen from the dawn of time.'] },
    { target: 6, source: 8, per: 0.02, a: 50, b: 10, cost: 1e12, n: ['Хоровод деревьев', 'Dance of Trees', 'Лес встаёт в круг.', 'The forest forms a circle.'] },
    { target: 10, source: 11, per: 0.02, a: 25, b: 5, cost: 1e17, n: ['Глубинная связь', 'Deep Link', 'Материк питается теплом ядра.', 'The continent feeds on the core’s heat.'] }
  ];
  SYN_UPS.forEach((t, i) => {
    U.push({
      id: 'syn' + i, kind: 'synergy', target: t.target, source: t.source, per: t.per,
      cost: t.cost, icon: D.GENS[t.target].id,
      req: (s) => s.gens[t.target] >= t.a && s.gens[t.source] >= t.b,
      reqText: { kind: 'own2', gen: t.target, n: t.a, gen2: t.source, n2: t.b },
      name: { ru: t.n[0], en: t.n[1] }, flavor: { ru: t.n[2], en: t.n[3] }
    });
  });

  // Светлячки
  const FF_UPS = [
    { kind: 'ffFreq', v: 0.2, cost: 2e5, ff: 1, n: ['Тёплые сумерки', 'Warm Twilight', 'Светлячки любят тёплые вечера.', 'Fireflies love warm evenings.'] },
    { kind: 'ffDur', v: 0.3, cost: 5e8, ff: 5, n: ['Долгое свечение', 'Lasting Glow', 'Свет не гаснет сразу.', 'The light does not fade at once.'] },
    { kind: 'ffFreq', v: 0.2, cost: 1e12, ff: 15, n: ['Светлячьи тропы', 'Firefly Trails', 'Они запомнили дорогу к тебе.', 'They have learned the way to you.'] },
    { kind: 'ffRain', v: 2, cost: 5e15, ff: 30, n: ['Летние грозы', 'Summer Storms', 'Гроза — праздник для грибницы.', 'A thunderstorm is a feast for mycelium.'] }
  ];
  FF_UPS.forEach((t, i) => {
    U.push({
      id: 'ff' + i, kind: t.kind, v: t.v, cost: t.cost, icon: 'firefly',
      req: (s) => s.stats.ffTotal >= t.ff && s.runTotal >= t.cost * 0.1,
      reqText: { kind: 'ff', n: t.ff },
      name: { ru: t.n[0], en: t.n[1] }, flavor: { ru: t.n[2], en: t.n[3] }
    });
  });

  D.UPGRADES = U;
  D.UP_BY_ID = {};
  U.forEach((u) => { D.UP_BY_ID[u.id] = u; });

  // ---------------------------------------------------------------------------
  // Мутации (за споры, навсегда)
  // ---------------------------------------------------------------------------
  D.MUTATIONS = [
    { id: 'fert', max: 30, base: 2, growth: 2.5, icon: 'sparkle',
      name: { ru: 'Плодородие', en: 'Fertility' },
      desc: { ru: 'Всё производство +100% за уровень.', en: 'All production +100% per level.' } },
    { id: 'touch', max: 8, base: 1, growth: 4, icon: 'tap',
      name: { ru: 'Чуткость', en: 'Sensitivity' },
      desc: { ru: 'Сила касания ×3 за уровень.', en: 'Tap power ×3 per level.' } },
    { id: 'memory', max: 5, base: 3, growth: 4, icon: 'hypha',
      name: { ru: 'Память нитей', en: 'Thread Memory' },
      desc: { ru: 'Каждый цикл начинается с 10 гиф, ризоморфов и гнилушек за уровень.', en: 'Each cycle starts with 10 hyphae, rhizomorphs and foxfire logs per level.' } },
    { id: 'head', max: 8, base: 4, growth: 3, icon: 'nutrient',
      name: { ru: 'Стартовый запас', en: 'Head Start' },
      desc: { ru: 'Каждый цикл начинается с запасом нутриентов: 1K ×10 за уровень.', en: 'Each cycle starts with nutrients: 1K ×10 per level.' } },
    { id: 'pulse', max: 10, base: 5, growth: 3, icon: 'heart',
      name: { ru: 'Пульсация', en: 'Pulsation' },
      desc: { ru: 'Авто-касание: +1 касание в секунду за уровень.', en: 'Auto-tap: +1 tap per second per level.' } },
    { id: 'sleep', max: 5, base: 5, growth: 3, icon: 'moon',
      name: { ru: 'Долгий сон', en: 'Long Sleep' },
      desc: { ru: 'Лимит офлайн-дохода +4 ч за уровень (база 6 ч).', en: 'Offline earnings limit +4h per level (base 6h).' } },
    { id: 'dream', max: 5, base: 4, growth: 3, icon: 'eye',
      name: { ru: 'Глубокий сон', en: 'Deep Sleep' },
      desc: { ru: 'Офлайн-доход +10% за уровень (база 50%).', en: 'Offline earnings +10% per level (base 50%).' } },
    { id: 'lure', max: 5, base: 6, growth: 3, icon: 'firefly',
      name: { ru: 'Светлячья тропа', en: 'Firefly Path' },
      desc: { ru: 'Светлячки прилетают на 10% чаще за уровень.', en: 'Fireflies come 10% more often per level.' } },
    { id: 'season', max: 4, base: 10, growth: 4, icon: 'leaf',
      name: { ru: 'Сезонный ритм', en: 'Seasonal Rhythm' },
      desc: { ru: 'Сезонный бонус +50% за уровень.', en: 'Seasonal bonus +50% per level.' } },
    { id: 'thrift', max: 8, base: 8, growth: 3, icon: 'chart',
      name: { ru: 'Бережливость', en: 'Thrift' },
      desc: { ru: 'Рост дешевле на 4% за уровень.', en: 'Growth costs 4% less per level.' } },
    { id: 'spore', max: 10, base: 12, growth: 3, icon: 'spore',
      name: { ru: 'Плодовитость', en: 'Fecundity' },
      desc: { ru: '+25% спор при спороношении за уровень.', en: '+25% spores on sporulation per level.' } },
    { id: 'power', max: 8, base: 30, growth: 4, icon: 'dna',
      name: { ru: 'Сила спор', en: 'Spore Power' },
      desc: { ru: 'Каждая спора даёт на 1% больше (база +2%).', en: 'Each spore gives 1% more (base +2%).' } },
    { id: 'auto', max: 1, base: 25, growth: 1, icon: 'up',
      name: { ru: 'Инстинкт роста', en: 'Growth Instinct' },
      desc: { ru: 'Открывает авто-покупку роста.', en: 'Unlocks auto-buying of growth.' } },
    { id: 'autoU', max: 1, base: 120, growth: 1, icon: 'star',
      name: { ru: 'Инстинкт развития', en: 'Evolution Instinct' },
      desc: { ru: 'Открывает авто-покупку улучшений.', en: 'Unlocks auto-buying of upgrades.' } }
  ];
  D.MUT_BY_ID = {};
  D.MUTATIONS.forEach((m) => { D.MUT_BY_ID[m.id] = m; });

  // ---------------------------------------------------------------------------
  // Сезоны
  // ---------------------------------------------------------------------------
  D.SEASONS = [
    { id: 'spring', gens: [0, 1, 5], tap: 1, icon: 'flower',
      name: { ru: 'Весна', en: 'Spring' } },
    { id: 'summer', gens: [3, 7, 8], tap: 1, icon: 'sun',
      name: { ru: 'Лето', en: 'Summer' } },
    { id: 'autumn', gens: [2, 4, 6], tap: 1, icon: 'leaf',
      name: { ru: 'Осень', en: 'Autumn' } },
    { id: 'winter', gens: [9, 10, 11], tap: 2, icon: 'snow',
      name: { ru: 'Зима', en: 'Winter' } }
  ];

  // ---------------------------------------------------------------------------
  // Эры
  // ---------------------------------------------------------------------------
  D.ERAS = [
    { id: 'soil', gen: -1, name: { ru: 'Почва', en: 'Soil' },
      story: {
        ru: 'Под старым лесом, в тёплой влажной темноте, проснулась спора. Одна-единственная нить потянулась к первой крупице пищи…',
        en: 'Beneath an old forest, in the warm damp dark, a spore awoke. A single thread reached for its first crumb of food…' } },
    { id: 'forest', gen: 3, name: { ru: 'Лес', en: 'Forest' },
      story: {
        ru: 'Твои нити коснулись корней старой ели. Дерево ответило сладким соком. Так начался союз, которому миллионы лет.',
        en: 'Your threads touched the roots of an old spruce. The tree answered with sweet sap. So began an alliance millions of years old.' } },
    { id: 'depths', gen: 8, name: { ru: 'Глубины', en: 'Depths' },
      story: {
        ru: 'Лес стал единым организмом, и он говорит твоими нитями. А сами нити ушли глубже — туда, где никогда не бывает солнца.',
        en: 'The forest has become one organism, and it speaks through your threads. The threads themselves went deeper — where the sun never shines.' } },
    { id: 'continent', gen: 10, name: { ru: 'Материк', en: 'Continent' },
      story: {
        ru: 'Под реками, горами и городами — одна сеть. Люди наверху ещё не знают, что каждый день ходят по тебе.',
        en: 'Beneath rivers, mountains and cities — one network. The people above still don’t know they walk on you every day.' } },
    { id: 'planet', gen: 11, name: { ru: 'Планета', en: 'Planet' },
      story: {
        ru: 'Нити обвили раскалённое ядро. Планета дышит в одном ритме с тобой. Осталось последнее — небо.',
        en: 'Threads have wrapped the molten core. The planet breathes in rhythm with you. Only one thing remains — the sky.' } },
    { id: 'stars', gen: 99, name: { ru: 'Звёзды', en: 'Stars' },
      story: {
        ru: 'Ковчег раскрылся. Миллиарды спор поднимаются в стратосферу и уходят к далёким мирам. Где-то там, через миллион лет, в тёплой влажной темноте проснётся спора…',
        en: 'The ark has opened. Billions of spores rise into the stratosphere and drift toward distant worlds. Somewhere out there, a million years from now, in the warm damp dark, a spore will awaken…' } }
  ];

  // ---------------------------------------------------------------------------
  // Споровый ковчег (финальный проект, этапы сохраняются навсегда)
  // ---------------------------------------------------------------------------
  D.ARK = [
    { cost: 1e25, name: { ru: 'Споровая камера', en: 'Spore Chamber' },
      desc: { ru: 'Глубоко в недрах зреют споры для долгого пути.', en: 'Deep below, spores ripen for the long journey.' } },
    { cost: 1e28, name: { ru: 'Стебель-исполин', en: 'Giant Stalk' },
      desc: { ru: 'Стебель толщиной с гору пробивает облака.', en: 'A stalk as thick as a mountain pierces the clouds.' } },
    { cost: 3e29, name: { ru: 'Хитиновая оболочка', en: 'Chitin Shell' },
      desc: { ru: 'Оболочка выдержит холод и пустоту космоса.', en: 'A shell to withstand the cold and void of space.' } },
    { cost: 1e31, name: { ru: 'Небесный канал', en: 'Sky Channel' },
      desc: { ru: 'Восходящие потоки готовы подхватить споры.', en: 'Rising currents are ready to carry the spores.' } },
    { cost: 3e32, name: { ru: 'Раскрытие', en: 'Release' },
      desc: { ru: 'Последний шаг. Ковчег раскроется — и споры уйдут к звёздам.', en: 'The final step. The ark will open — and the spores will leave for the stars.' } }
  ];

  // ---------------------------------------------------------------------------
  // Светлячки
  // ---------------------------------------------------------------------------
  D.FIREFLY = [
    { id: 'swarm', w: 45, prod: 6, dur: 30, icon: 'firefly',
      name: { ru: 'Светлый рой', en: 'Bright Swarm' } },
    { id: 'rain', w: 40, icon: 'rain',
      name: { ru: 'Ночной дождь', en: 'Night Rain' } },
    { id: 'spark', w: 15, tap: 30, dur: 15, icon: 'bolt',
      name: { ru: 'Пляска искр', en: 'Spark Dance' } }
  ];

  // ---------------------------------------------------------------------------
  // Достижения
  // ---------------------------------------------------------------------------
  const A = [];
  const ROMAN = ['I', 'II', 'III'];
  const GEN_ACH = [1, 50, 150];
  D.GENS.forEach((g, gi) => {
    GEN_ACH.forEach((n, ti) => {
      A.push({ id: 'own' + gi + '_' + n, icon: g.id, group: 'gen',
        name: { ru: g.name.ru + ' ' + ROMAN[ti], en: g.name.en + ' ' + ROMAN[ti] },
        desc: { kind: 'own', gen: gi, n: n },
        test: (s) => s.gens[gi] >= n });
    });
  });

  const NUT_ACH = [
    [1e3, 'Первая крупица', 'First Crumb'],
    [1e6, 'Сытая почва', 'Well-Fed Soil'],
    [1e9, 'Подземное богатство', 'Buried Riches'],
    [1e12, 'Перегной веков', 'Humus of Ages'],
    [1e15, 'Чернозём', 'Black Earth'],
    [1e18, 'Плодородный мир', 'Fertile World'],
    [1e21, 'Океан нутриентов', 'Ocean of Nutrients'],
    [1e24, 'Неисчерпаемость', 'Inexhaustible'],
    [1e27, 'Гравитация пищи', 'Gravity of Food'],
    [1e30, 'За гранью счёта', 'Beyond Counting'],
    [1e33, 'Бесконечность в почве', 'Infinity in the Soil']
  ];
  NUT_ACH.forEach(([v, ru, en], i) => {
    A.push({ id: 'nut' + i, icon: 'nutrient', group: 'nut', name: { ru, en },
      desc: { kind: 'lifetime', v }, test: (s) => s.lifetime >= v });
  });

  const NPS_ACH = [
    [1, 'Первый вдох', 'First Breath'],
    [100, 'Ровное дыхание', 'Steady Breathing'],
    [1e4, 'Пульс', 'Pulse'],
    [1e6, 'Сердцебиение леса', 'Heartbeat of the Forest'],
    [1e8, 'Течение', 'Current'],
    [1e10, 'Половодье', 'Spring Flood'],
    [1e12, 'Прилив', 'High Tide'],
    [1e14, 'Цунами', 'Tsunami'],
    [1e16, 'Гейзер', 'Geyser'],
    [1e18, 'Сверхновая', 'Supernova']
  ];
  NPS_ACH.forEach(([v, ru, en], i) => {
    A.push({ id: 'nps' + i, icon: 'chart', group: 'nps', name: { ru, en },
      desc: { kind: 'nps', v }, test: (s, d) => d.npsBase >= v });
  });

  const SIMPLE_ACH = [
    ['tap1', 'tap', 'Настойчивость', 'Persistence', 'taps', 100],
    ['tap2', 'tap', 'Упорство', 'Tenacity', 'taps', 1000],
    ['tap3', 'tap', 'Неутомимый палец', 'Tireless Finger', 'taps', 10000],
    ['tap4', 'tap', 'Барабанщик', 'Drummer', 'taps', 50000],
    ['ff1', 'firefly', 'Светлячок пойман!', 'Firefly Caught!', 'ffTotal', 1],
    ['ff2', 'firefly', 'Ловец огоньков', 'Light Catcher', 'ffTotal', 10],
    ['ff3', 'firefly', 'Хранитель света', 'Keeper of Light', 'ffTotal', 50],
    ['ff4', 'firefly', 'Повелитель светлячков', 'Lord of Fireflies', 'ffTotal', 200],
    ['pr1', 'spore', 'Первое спороношение', 'First Sporulation', 'prest', 1],
    ['pr2', 'spore', 'Цикл жизни', 'Circle of Life', 'prest', 5],
    ['pr3', 'spore', 'Вечное возвращение', 'Eternal Return', 'prest', 15],
    ['pr4', 'spore', 'Сансара', 'Samsara', 'prest', 40],
    ['up1', 'up', 'Эволюция', 'Evolution', 'upTotal', 10],
    ['up2', 'up', 'Адаптация', 'Adaptation', 'upTotal', 50],
    ['up3', 'up', 'Совершенство', 'Perfection', 'upTotal', 150],
    ['time1', 'moon', 'Терпение', 'Patience', 'play', 3600],
    ['time2', 'moon', 'Старожил', 'Old-Timer', 'play', 36000],
    ['time3', 'moon', 'Вечный лес', 'Eternal Forest', 'play', 360000]
  ];
  SIMPLE_ACH.forEach(([id, icon, ru, en, stat, n]) => {
    A.push({ id, icon, group: stat, name: { ru, en }, desc: { kind: 'stat', stat, n },
      test: (s) => (s.stats[stat] || 0) >= n });
  });

  const SPORE_ACH = [
    ['sp1', 100, 'Облако спор', 'Spore Cloud'],
    ['sp2', 1e4, 'Споровая буря', 'Spore Storm'],
    ['sp3', 1e6, 'Споровый океан', 'Spore Ocean']
  ];
  SPORE_ACH.forEach(([id, n, ru, en]) => {
    A.push({ id, icon: 'spore', group: 'spores', name: { ru, en }, desc: { kind: 'spores', n },
      test: (s) => s.sporesTotal >= n });
  });

  const MUT_ACH = [
    ['mu1', 1, 'Мутант', 'Mutant'],
    ['mu2', 25, 'Новый вид', 'New Species'],
    ['mu3', 75, 'Химера', 'Chimera']
  ];
  MUT_ACH.forEach(([id, n, ru, en]) => {
    A.push({ id, icon: 'dna', group: 'mut', name: { ru, en }, desc: { kind: 'mut', n },
      test: (s) => {
        let sum = 0; for (const k in s.mut) sum += s.mut[k];
        return sum >= n;
      } });
  });

  const ERA_ACH = [
    ['era1', 1, 'Союз с лесом', 'Alliance with the Forest'],
    ['era2', 2, 'Глубже', 'Deeper'],
    ['era3', 3, 'Материк', 'Continent'],
    ['era4', 4, 'Целая планета', 'A Whole Planet']
  ];
  ERA_ACH.forEach(([id, e, ru, en]) => {
    A.push({ id, icon: 'globe', group: 'era', name: { ru, en }, desc: { kind: 'era', e },
      test: (s) => (s.flags.maxEra || 0) >= e });
  });

  A.push({ id: 'ark1', icon: 'ark', group: 'ark', name: { ru: 'Первый камень', en: 'First Stone' },
    desc: { kind: 'ark', n: 1 }, test: (s) => s.ark >= 1 });
  A.push({ id: 'ark5', icon: 'ark', group: 'ark', name: { ru: 'К звёздам', en: 'To the Stars' },
    desc: { kind: 'ark', n: 5 }, test: (s) => s.ark >= 5 });

  const FLAG_ACH = [
    ['seasons', 'leaf', 'Круговорот', 'The Cycle', 'seasons'],
    ['night', 'moon', 'Ночной грибник', 'Night Forager', 'night'],
    ['away', 'eye', 'Долгая спячка', 'Long Hibernation', 'away'],
    ['storm', 'bolt', 'Ураган', 'Hurricane', 'storm'],
    ['calm', 'eye', 'Созерцатель', 'Contemplator', 'calm'],
    ['bulk', 'up', 'Оптовик', 'Wholesaler', 'bulk'],
    ['double', 'firefly', 'Двойной свет', 'Double Light', 'double'],
    ['allgens', 'web', 'Полная экосистема', 'Complete Ecosystem', 'allgens']
  ];
  FLAG_ACH.forEach(([id, icon, ru, en, flag]) => {
    A.push({ id, icon, group: 'flag', secret: true, name: { ru, en }, desc: { kind: 'flag', flag },
      test: (s) => !!s.flags[flag] });
  });

  D.ACHIEVEMENTS = A;
  D.ACH_BY_ID = {};
  A.forEach((a) => { D.ACH_BY_ID[a.id] = a; });
})(typeof window !== 'undefined' ? window : globalThis);
