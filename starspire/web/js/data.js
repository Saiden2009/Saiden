/* Звёздный шпиль — игровые данные: враги, боссы, края, герои, улучшения, дары звезды, кузня. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const D = SS.data = {};

  // ---------------------------------------------------------------------------
  // Враги. hp/dmg/gold — базовые (умножаются на рост волны), spd — скорость шага,
  // rate — ударов в секунду, sc — масштаб спрайта на поле.
  // ---------------------------------------------------------------------------
  D.enemies = {
    goblin: { name: 'Гоблин-воришка', hp: 7, spd: 23, dmg: 2, rate: 0.9, gold: 2, sc: 0.68, desc: 'Шустрый и вороватый. Тащит всё, что блестит, — даже свет звезды.' },
    slime: { name: 'Слизень', hp: 11, spd: 16, dmg: 2, rate: 0.8, gold: 2, sc: 0.68, split: 2, desc: 'Внутри видно всё, что он проглотил. Разделяется надвое, если его лопнуть.' },
    mushroom: { name: 'Мухомор-топотун', hp: 16, spd: 14, dmg: 3, rate: 0.7, gold: 3, sc: 0.68, desc: 'Ходячий гриб с дурным характером. Медленный, зато крепкий.' },
    bat: { name: 'Нетопырь', hp: 5, spd: 36, dmg: 2, rate: 1.2, gold: 2, sc: 0.62, fly: true, desc: 'Летит быстрее всех и визжит так, что дрожат руны барьера.' },
    wolf: { name: 'Теневой волк', hp: 10, spd: 38, dmg: 3, rate: 1.1, gold: 3, sc: 0.68, desc: 'Соткан из тумана Разлома. Глаза светятся даже днём.' },
    spider: { name: 'Пещерный паук', hp: 13, spd: 27, dmg: 4, rate: 1, gold: 3, sc: 0.66, desc: 'Восемь ног, восемь глаз и ни капли сострадания.' },
    skeleton: { name: 'Скелет-страж', hp: 17, spd: 18, dmg: 4, rate: 0.8, gold: 3, sc: 0.68, armor: 0.25, desc: 'Старый щит держит удар: урон по нему меньше на четверть.' },
    wraith: { name: 'Призрак', hp: 13, spd: 21, dmg: 4, rate: 0.9, gold: 3, sc: 0.68, fly: true, dodge: 0.25, desc: 'Полупрозрачен: каждый четвёртый выстрел проходит насквозь.' },
    cultist: { name: 'Культист Разлома', hp: 15, spd: 17, dmg: 5, rate: 0.5, gold: 4, sc: 0.66, ranged: 95, heal: 0.1, desc: 'Бьёт издалека и лечит соседей тёмной молитвой.' },
    orc: { name: 'Орк-громила', hp: 40, spd: 14, dmg: 9, rate: 0.6, gold: 6, sc: 0.68, desc: 'Его дубина помнит больше барьеров, чем он сам.' },
    imp: { name: 'Огненный бес', hp: 12, spd: 25, dmg: 4, rate: 0.6, gold: 4, sc: 0.64, fly: true, ranged: 85, desc: 'Швыряет огненные шары и хохочет. Очень раздражает.' },
    golem: { name: 'Рунный голем', hp: 95, spd: 10, dmg: 16, rate: 0.45, gold: 12, sc: 0.68, armor: 0.4, desc: 'Камень, руны и упрямство. Урон по нему меньше на 40%.' }
  };

  // Боссы приходят каждую десятую волну
  D.bosses = {
    goblinKing: { name: 'Король гоблинов Грызлак', hp: 32, spd: 12, dmg: 20, rate: 0.6, gold: 60, sc: 0.78, summon: { kind: 'goblin', n: 3, every: 7 }, desc: 'Корону стащил сам, трон тоже. Зовёт подданных на подмогу.' },
    slimeQueen: { name: 'Праматерь слизи', hp: 40, spd: 10, dmg: 22, rate: 0.5, gold: 70, sc: 0.78, splitAt: [0.75, 0.5, 0.25], desc: 'Теряя прочность, рождает новых слизней.' },
    deathKnight: { name: 'Рыцарь смерти Морвен', hp: 44, spd: 11, dmg: 30, rate: 0.55, gold: 80, sc: 0.78, armor: 0.3, summon: { kind: 'skeleton', n: 2, every: 8 }, desc: 'Поднимает павших стражей. Латы гасят треть урона.' },
    troll: { name: 'Древний тролль Мохобород', hp: 60, spd: 9, dmg: 40, rate: 0.45, gold: 90, sc: 0.78, regen: 0.02, desc: 'Зарастает мхом и ранами одновременно: быстро лечится, если его не бить.' },
    dragon: { name: 'Пепельный дракон Игнар', hp: 54, spd: 13, dmg: 34, rate: 0.4, gold: 110, sc: 0.7, fly: true, ranged: 120, desc: 'Дышит пламенем с высоты. Самое старое чудище Разлома.' }
  };

  // Края: каждые 10 волн новый, дальше по кругу (сложнее)
  D.biomes = [
    { id: 'valley', mobs: [['goblin', 5, 1], ['slime', 3, 1], ['mushroom', 2, 3], ['bat', 2, 5]], boss: 'goblinKing', slime: '#3fd6c0' },
    { id: 'swamp', mobs: [['slime', 3, 1], ['spider', 3, 1], ['mushroom', 2, 1], ['wolf', 2, 4], ['bat', 1, 6]], boss: 'slimeQueen', slime: '#8fd43f' },
    { id: 'necro', mobs: [['skeleton', 4, 1], ['wraith', 3, 1], ['bat', 2, 1], ['cultist', 2, 4]], boss: 'deathKnight', slime: '#9a8ad8' },
    { id: 'winter', mobs: [['wolf', 3, 1], ['skeleton', 2, 1], ['orc', 2, 3], ['wraith', 1, 5], ['golem', 1, 7]], boss: 'troll', slime: '#8fd8ff' },
    { id: 'ash', mobs: [['imp', 3, 1], ['goblin', 2, 1], ['orc', 2, 2], ['cultist', 2, 4], ['golem', 1, 6]], boss: 'dragon', slime: '#ff9a4a' },
    { id: 'abyss', mobs: [['wraith', 2, 1], ['imp', 2, 1], ['orc', 2, 1], ['golem', 1, 1], ['cultist', 2, 1], ['spider', 2, 1], ['wolf', 2, 1], ['skeleton', 2, 1]], boss: null, slime: '#c86aff' }
  ];
  D.bossCycle = ['goblinKing', 'slimeQueen', 'deathKnight', 'troll', 'dragon'];

  // ---------------------------------------------------------------------------
  // Герои. pct — доля урона башни за удар, rate — ударов в секунду, cost — осколки за открытие.
  // ---------------------------------------------------------------------------
  D.heroes = {
    aria: {
      name: 'Ария', title: 'Звёздная лучница', cost: 0, pct: 0.42, rate: 1.5, shot: 'arrow', color: '#7b4dff',
      desc: 'Стреляет быстро и метко по ближайшим к барьеру врагам.',
      skill: { name: 'Звёздный дождь', cd: 15, desc: 'Осыпает поле десятью звёздными стрелами (каждая — 1,6 урона героини).' }
    },
    brom: {
      name: 'Бром', title: 'Дварф-канонир', cost: 12, pct: 1.5, rate: 0.45, shot: 'ball', splash: 38, color: '#e8743a',
      desc: 'Ядра взрываются и задевают всех рядом.',
      skill: { name: 'Пороховая бочка', cd: 20, desc: 'Огромный взрыв в гуще врагов: шестикратный урон и оглушение.' }
    },
    mirel: {
      name: 'Мирэль', title: 'Ледяная чародейка', cost: 30, pct: 0.7, rate: 0.8, shot: 'shard', slow: 0.35, color: '#5fc8ff',
      desc: 'Ледяные осколки замедляют врагов на 35%.',
      skill: { name: 'Вьюга', cd: 24, desc: 'Замораживает всех врагов на 2,5 с (боссов — на 1 с) и ранит их.' }
    },
    kaiden: {
      name: 'Кайден', title: 'Паладин зари', cost: 60, pct: 0.9, rate: 0.6, shot: 'holy', color: '#f2c04e',
      desc: 'Волна света бьёт всех, кто ломится в барьер.',
      skill: { name: 'Свет зари', cd: 30, desc: 'Лечит башню на 20% и даёт щит на 15% прочности.' }
    },
    zephyra: {
      name: 'Зефира', title: 'Повелительница бурь', cost: 110, pct: 0.85, rate: 0.7, shot: 'chain', chain: 3, color: '#9f7bff',
      desc: 'Цепная молния перескакивает ещё на трёх врагов.',
      skill: { name: 'Гнев бури', cd: 22, desc: 'Восемь молний бьют по случайным врагам с тройной силой.' }
    },
    murlin: {
      name: 'Мурлин', title: 'Кот-волшебник', cost: 180, pct: 0.38, rate: 0.85, shot: 'arcane', missiles: 3, gold: 0.15, color: '#ff7ae0',
      desc: 'Три самонаводящиеся искры за раз. С ним враги роняют на 15% больше золота.',
      skill: { name: 'Монетный дождь', cd: 35, desc: 'Сыплет золото с неба: сразу даёт много монет.' }
    }
  };
  D.heroOrder = ['aria', 'brom', 'mirel', 'kaiden', 'zephyra', 'murlin'];

  // ---------------------------------------------------------------------------
  // Улучшения забега (за золото). cost = base × growth^уровень
  // ---------------------------------------------------------------------------
  D.upgrades = {
    atk: [
      { id: 'dmg', name: 'Сила луча', icon: 'dmg', base: 5, growth: 1.18, desc: 'Урон башни', fmt: 'mult' },
      { id: 'spd', name: 'Частота выстрелов', icon: 'spd', base: 14, growth: 1.25, max: 25, desc: 'Выстрелов в секунду', fmt: 'rate' },
      { id: 'critC', name: 'Меткость', icon: 'critC', base: 22, growth: 1.25, max: 25, desc: 'Шанс крита', fmt: 'pct' },
      { id: 'critD', name: 'Сокрушение', icon: 'critD', base: 30, growth: 1.2, desc: 'Сила крита', fmt: 'x' },
      { id: 'multi', name: 'Россыпь лучей', icon: 'multi', base: 60, growth: 1.3, max: 20, desc: 'Шанс выстрелить по ещё одной цели', fmt: 'pct' }
    ],
    def: [
      { id: 'hp', name: 'Прочность', icon: 'hp', base: 6, growth: 1.18, desc: 'Запас прочности башни', fmt: 'num' },
      { id: 'regen', name: 'Восстановление', icon: 'regen', base: 18, growth: 1.25, max: 25, desc: 'Прочности в секунду', fmt: 'num' },
      { id: 'armor', name: 'Броня рун', icon: 'armor', base: 26, growth: 1.25, max: 30, desc: 'Снижение урона', fmt: 'pct' },
      { id: 'thorns', name: 'Шипы барьера', icon: 'thorns', base: 40, growth: 1.25, max: 25, desc: 'Ответный урон за каждый удар по барьеру', fmt: 'pctT' }
    ],
    eco: [
      { id: 'goldKill', name: 'Трофеи', icon: 'coin', base: 12, growth: 1.24, max: 25, desc: 'Золото за врага', fmt: 'plus' },
      { id: 'goldWave', name: 'Награда волны', icon: 'chest', base: 20, growth: 1.25, max: 20, desc: 'Золото за пройденную волну', fmt: 'num' },
      { id: 'interest', name: 'Проценты', icon: 'interest', base: 120, growth: 1.6, max: 10, desc: 'Прибавка к золоту после волны', fmt: 'pct' },
      { id: 'dust', name: 'Звёздная пыль', icon: 'shard', base: 150, growth: 1.3, max: 20, desc: 'Больше осколков в конце забега', fmt: 'plus' }
    ]
  };
  D.upgradeIndex = {};
  for (const tab of Object.keys(D.upgrades)) for (const u of D.upgrades[tab]) { u.tab = tab; D.upgradeIndex[u.id] = u; }

  // ---------------------------------------------------------------------------
  // Дары звезды (выбор одного из трёх каждые 5 волн). r — редкость 0..3
  // ---------------------------------------------------------------------------
  D.rarity = [
    { name: 'Обычный', color: '#b9c3d6', w: 60 },
    { name: 'Редкий', color: '#5fb8ff', w: 28 },
    { name: 'Эпический', color: '#c27bff', w: 10 },
    { name: 'Легендарный', color: '#ffc93d', w: 2.2 }
  ];
  D.perks = [
    { id: 'sharp', r: 0, icon: 'dmg', name: 'Острые лучи', desc: '+30% урона башни', mod: { dmg: 0.3 } },
    { id: 'sharp2', r: 1, icon: 'dmg', name: 'Раскалённые лучи', desc: '+65% урона башни', mod: { dmg: 0.65 } },
    { id: 'haste', r: 0, icon: 'spd', name: 'Звёздная спешка', desc: '+15% к частоте выстрелов', mod: { spd: 0.15 } },
    { id: 'eagle', r: 0, icon: 'critC', name: 'Орлиный глаз', desc: '+6% к шансу крита', add: { crit: 0.06 } },
    { id: 'crush', r: 1, icon: 'critD', name: 'Сокрушающий свет', desc: '+75% к силе крита', add: { critD: 0.75 } },
    { id: 'stone', r: 0, icon: 'hp', name: 'Каменная кладка', desc: '+35% прочности', mod: { hp: 0.35 } },
    { id: 'vine', r: 1, icon: 'regen', name: 'Живая лоза', desc: 'Башня восстанавливает 1% прочности в секунду', add: { regenPct: 0.01 } },
    { id: 'goldvein', r: 0, icon: 'coin', name: 'Золотая жила', desc: '+30% золота', mod: { gold: 0.3 } },
    { id: 'chain', r: 2, max: 2, icon: 'chain', name: 'Цепные лучи', desc: 'Выстрел башни перескакивает ещё на одного врага (60% урона)', add: { chain: 1 } },
    { id: 'boom', r: 2, max: 2, icon: 'bomb', name: 'Взрывные звёзды', desc: 'Выстрелы башни взрываются: 40% урона всем рядом', add: { splash: 0.4 } },
    { id: 'frost', r: 1, max: 1, icon: 'snow', name: 'Ледяные звёзды', desc: 'Выстрелы башни замедляют врагов на 20%', add: { slow: 0.2 } },
    { id: 'execute', r: 2, max: 2, icon: 'blade', name: 'Казнь', desc: 'Добивает обычных врагов, у которых осталось меньше 12% прочности', add: { exec: 0.12 } },
    { id: 'hunter', r: 1, icon: 'crown', name: 'Охотник на чудищ', desc: '+60% урона по боссам', mod: { boss: 0.6 } },
    { id: 'phoenix', r: 3, max: 1, icon: 'feather', name: 'Перо феникса', desc: 'Один раз башня возродится с 60% прочности', add: { revive: 1 } },
    { id: 'meteors', r: 1, icon: 'meteor', name: 'Звездопад', desc: '+1 заряд метеора, перезарядка на 30% быстрее', add: { metCharges: 1 }, mod: { metRate: 0.3 } },
    { id: 'choir', r: 1, icon: 'helmet', name: 'Хор героев', desc: '+40% урона героев', mod: { hero: 0.4 } },
    { id: 'focus', r: 1, icon: 'hourglass', name: 'Сосредоточение', desc: 'Умения героев перезаряжаются на 25% быстрее', mod: { cd: -0.25 } },
    { id: 'luck', r: 0, icon: 'clover', name: 'Четырёхлистник', desc: '20% шанс получить с врага двойное золото', add: { dbl: 0.2 } },
    { id: 'aegis', r: 1, icon: 'armor', name: 'Звёздный щит', desc: 'В начале каждой волны — щит на 20% прочности', add: { waveShield: 0.2 } },
    { id: 'thorns', r: 0, icon: 'thorns', name: 'Терновник', desc: 'Враги, бьющие барьер, получают 50% урона башни', add: { thorns: 0.5 } },
    { id: 'greed', r: 1, icon: 'bag', name: 'Жадность', desc: '+70% золота, но −15% прочности', mod: { gold: 0.7, hp: -0.15 } },
    { id: 'glass', r: 2, icon: 'cracked', name: 'Стеклянная пушка', desc: '+90% урона, но −30% прочности', mod: { dmg: 0.9, hp: -0.3 } },
    { id: 'scatter', r: 1, icon: 'multi', name: 'Россыпь', desc: '+30% к шансу мультивыстрела', add: { multi: 0.3 } },
    { id: 'bounty', r: 1, icon: 'skull', name: 'Награда за голову', desc: 'Боссы дают втрое больше золота', mod: { bossGold: 2 } },
    { id: 'sun2', r: 3, max: 1, icon: 'sun', name: 'Второе солнце', desc: 'Башня стреляет вдвое чаще', mod: { spd: 1 } },
    { id: 'treasury', r: 2, max: 2, icon: 'interest', name: 'Сокровищница', desc: 'После каждой волны +5% к накопленному золоту', add: { interest: 0.05 } },
    { id: 'starfall', r: 2, max: 3, icon: 'star', name: 'Падающая звезда', desc: 'Каждые 8 с звезда бьёт сильнейшего врага (6× урона)', add: { starfall: 1 } },
    { id: 'bless', r: 0, max: 3, icon: 'potion', name: 'Благословение', desc: 'Сразу лечит башню полностью и +10% прочности', mod: { hp: 0.1 }, heal: 1 },
    { id: 'hero2', r: 2, icon: 'helmet', name: 'Звёздное братство', desc: '+90% урона героев', mod: { hero: 0.9 } },
    { id: 'plenty', r: 3, max: 1, icon: 'gift', name: 'Рог изобилия', desc: '+120% золота и +50% осколков за забег', mod: { gold: 1.2, shards: 0.5 } }
  ];
  D.perkIndex = {};
  for (const p of D.perks) D.perkIndex[p.id] = p;

  // ---------------------------------------------------------------------------
  // Кузня (за звёздные осколки, навсегда)
  // ---------------------------------------------------------------------------
  D.forge = [
    { id: 'power', name: 'Звёздная мощь', icon: 'dmg', base: 3, growth: 1.26, desc: '+8% урона башни и героев' },
    { id: 'walls', name: 'Крепкие стены', icon: 'hp', base: 3, growth: 1.26, desc: '+10% прочности башни' },
    { id: 'gold', name: 'Звёздная казна', icon: 'coin', base: 4, growth: 1.28, desc: '+12% золота' },
    { id: 'start', name: 'Наследство', icon: 'chest', base: 5, growth: 1.34, desc: 'Золото в начале каждого забега' },
    { id: 'shards', name: 'Осколочник', icon: 'shard', base: 6, growth: 1.32, desc: '+10% осколков за забег' },
    { id: 'meteor', name: 'Звездопад', icon: 'meteor', base: 4, growth: 1.3, desc: '+25% урона метеора и быстрее заряд' },
    { id: 'heroes', name: 'Знамя героев', icon: 'helmet', base: 5, growth: 1.3, desc: '+10% урона героев' },
    { id: 'reroll', name: 'Щедрость звезды', icon: 'rewind', base: 10, growth: 2.2, max: 5, desc: '+1 замена даров за забег' },
    { id: 'luck', name: 'Удача', icon: 'clover', base: 8, growth: 1.5, max: 10, desc: 'Чаще выпадают редкие дары' },
    { id: 'skip', name: 'Быстрый старт', icon: 'wave', base: 15, growth: 1.7, max: 10, desc: 'Начинать с более поздней волны (до половины рекорда)' },
    { id: 'offline', name: 'Звёздный сон', icon: 'hourglass', base: 6, growth: 1.6, max: 6, desc: '+2 ч к копилке без игры и +15% её силы' },
    { id: 'auto', name: 'Мастер-строитель', icon: 'auto', base: 8, growth: 1, max: 1, desc: 'Открывает автоулучшение башни' },
    { id: 'speed3', name: 'Ускорение времени', icon: 'hourglass', base: 30, growth: 1, max: 1, desc: 'Открывает скорость ×3' }
  ];
  D.forgeIndex = {};
  for (const f of D.forge) D.forgeIndex[f.id] = f;

  D.tierNames = ['Сторожевая', 'Знамённая', 'Рунная', 'Сияющая'];
})(typeof window !== 'undefined' ? window : globalThis);
