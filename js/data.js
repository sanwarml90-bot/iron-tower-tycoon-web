/* Iron Tower Tycoon - Complete Game Data Definitions */
window.GAME_DATA = {
  TOWER_WIDTH: 16,
  TOWER_DEPTH: 16,
  FLOOR_HEIGHT: 5.2,
  NUM_FLOORS: 6,

  SUITS: [
    {
      id: "red",
      name: "Mark I Red",
      nameHi: "मार्क I लाल सूट",
      cost: 0,
      crystals: 0,
      primary: 0xc92228,
      secondary: 0xffc02c,
      glow: 0x38f2ff,
      hp: 120,
      energy: 100,
      speed: 1.0,
      power: 1.0,
      scale: 1.0,
      bulk: 1.0,
    },
    {
      id: "black",
      name: "Stealth Black",
      nameHi: "स्टील्थ काला सूट",
      cost: 4200,
      crystals: 3,
      primary: 0x1a1f2c,
      secondary: 0x38bdf8,
      glow: 0x00ffff,
      hp: 170,
      energy: 130,
      speed: 1.24,
      power: 1.3,
      scale: 1.0,
      bulk: 0.96,
    },
    {
      id: "blue",
      name: "Cobalt Plasma",
      nameHi: "कोबाल्ट नीला सूट",
      cost: 16500,
      crystals: 6,
      primary: 0x1762c7,
      secondary: 0xd9e8ff,
      glow: 0x67e8f9,
      hp: 225,
      energy: 185,
      speed: 1.16,
      power: 1.62,
      scale: 1.03,
      bulk: 1.02,
    },
    {
      id: "gold",
      name: "Golden Avenger",
      nameHi: "गोल्डन सूट",
      cost: 52000,
      crystals: 14,
      primary: 0xf4b41a,
      secondary: 0xb91c1c,
      glow: 0xfff3a3,
      hp: 310,
      energy: 215,
      speed: 1.24,
      power: 2.15,
      scale: 1.06,
      bulk: 1.06,
    },
    {
      id: "hulkbuster",
      name: "Hulkbuster Titan",
      nameHi: "हल्कबस्टर भारी सूट",
      cost: 135000,
      crystals: 28,
      primary: 0x991b1b,
      secondary: 0xfbbf24,
      glow: 0x7df9ff,
      hp: 620,
      energy: 245,
      speed: 0.94,
      power: 3.1,
      scale: 1.46,
      bulk: 1.36,
    },
    {
      id: "quantum",
      name: "Quantum Supreme",
      nameHi: "क्वांटम व्हाइट सूट",
      cost: 320000,
      crystals: 55,
      primary: 0xf1f5f9,
      secondary: 0xf59e0b,
      glow: 0xc084fc,
      hp: 820,
      energy: 330,
      speed: 1.38,
      power: 4.1,
      scale: 1.16,
      bulk: 1.14,
      prestigeHint: true,
    },
  ],

  POWERS: [
    // Floor 1
    { id: "handBeam", floor: 1, name: "Hand Beam", nameHi: "हैंड बीम", icon: "🖐️", color: "#38f2ff", energy: 9, cooldown: 0.5, dmg: 24, upgradeCost: 950, crystalCost: 1 },
    { id: "fastRun", floor: 1, name: "Fast Run", nameHi: "तेज़ दौड़", icon: "⚡", color: "#fde047", energy: 14, cooldown: 8.5, dmg: 0, upgradeCost: 1100, crystalCost: 1, buff: true },
    { id: "highJump", floor: 1, name: "High Jump", nameHi: "ऊंची छलांग", icon: "🦘", color: "#6ee7b7", energy: 13, cooldown: 2.4, dmg: 28, upgradeCost: 1200, crystalCost: 1 },
    // Floor 2
    { id: "flying", floor: 2, name: "Flying", nameHi: "उड़ना", icon: "🚀", color: "#60a5fa", energy: 4, cooldown: 0.3, dmg: 0, upgradeCost: 2600, crystalCost: 2, toggle: true },
    { id: "rocket", floor: 2, name: "Rocket", nameHi: "रॉकेट", icon: "🔥", color: "#fb923c", energy: 21, cooldown: 1.9, dmg: 64, upgradeCost: 3400, crystalCost: 2 },
    { id: "shield", floor: 2, name: "Shield", nameHi: "शील्ड कवच", icon: "🛡️", color: "#38bdf8", energy: 22, cooldown: 10.5, dmg: 0, upgradeCost: 3200, crystalCost: 2, buff: true },
    // Floor 3
    { id: "doubleBeam", floor: 3, name: "Double Beam", nameHi: "डबल बीम", icon: "✨", color: "#22d3ee", energy: 23, cooldown: 1.05, dmg: 80, upgradeCost: 7500, crystalCost: 4 },
    { id: "bomb", floor: 3, name: "Arc Bomb", nameHi: "आर्क बम", icon: "💣", color: "#f43f5e", energy: 28, cooldown: 3.1, dmg: 118, upgradeCost: 8200, crystalCost: 4 },
    { id: "healing", floor: 3, name: "Healing", nameHi: "हीलिंग", icon: "💚", color: "#4ade80", energy: 30, cooldown: 12.5, dmg: 0, upgradeCost: 8800, crystalCost: 4, buff: true },
    // Floor 4
    { id: "laserEyes", floor: 4, name: "Laser Eyes", nameHi: "लेज़र आंखें", icon: "👁️", color: "#ef4444", energy: 19, cooldown: 0.95, dmg: 108, upgradeCost: 18000, crystalCost: 7 },
    { id: "tornado", floor: 4, name: "Tornado", nameHi: "तूफ़ान भंवर", icon: "🌪️", color: "#cbd5e1", energy: 32, cooldown: 5.2, dmg: 132, upgradeCost: 20000, crystalCost: 7 },
    { id: "invisible", floor: 4, name: "Invisible", nameHi: "गायब (5s)", icon: "👻", color: "#c084fc", energy: 26, cooldown: 14.0, dmg: 0, upgradeCost: 19000, crystalCost: 7, buff: true },
    // Floor 5
    { id: "bigBlast", floor: 5, name: "Big Blast", nameHi: "महा विस्फोट", icon: "💥", color: "#fbbf24", energy: 45, cooldown: 4.8, dmg: 230, upgradeCost: 38000, crystalCost: 11 },
    { id: "freeze", floor: 5, name: "Freeze", nameHi: "फ्रीज़ बर्फ", icon: "❄️", color: "#7dd3fc", energy: 34, cooldown: 6.2, dmg: 85, upgradeCost: 35000, crystalCost: 11 },
    { id: "teleport", floor: 5, name: "Teleport", nameHi: "टेलीपोर्ट", icon: "🌀", color: "#a78bfa", energy: 21, cooldown: 2.6, dmg: 40, upgradeCost: 32000, crystalCost: 11 },
    // Floor 6 (Bonus!)
    { id: "lightning", floor: 6, name: "Storm Bolts", nameHi: "बिजली तूफ़ान", icon: "⛈️", color: "#93c5fd", energy: 42, cooldown: 4.4, dmg: 280, upgradeCost: 68000, crystalCost: 16 },
    { id: "overdrive", floor: 6, name: "Overdrive", nameHi: "ओवरड्राइव", icon: "☢️", color: "#f97316", energy: 35, cooldown: 18.0, dmg: 0, upgradeCost: 74000, crystalCost: 18, buff: true },
    { id: "gravityWell", floor: 6, name: "Gravity Well", nameHi: "ब्लैक होल", icon: "🕳️", color: "#818cf8", energy: 50, cooldown: 7.2, dmg: 340, upgradeCost: 82000, crystalCost: 20 },
    // Boss Unlock
    { id: "orbitalStrike", floor: 99, bossUnlock: true, name: "Orbital Strike", nameHi: "ऑर्बिटल बीम", icon: "🛰️", color: "#ff44cc", energy: 55, cooldown: 10.5, dmg: 480, upgradeCost: 58000, crystalCost: 15 },
  ],

  LOCK_LEVELS: [
    { level: 1, duration: 40, cost: 0, name: "Basic Lock (40s)", nameHi: "बेसिक लॉक (40s)", alarm: false, shock: false, laser: false },
    { level: 2, duration: 65, cost: 1600, name: "Steel Door (65s)", nameHi: "मजबूत दरवाजा (65s)", alarm: false, shock: false, laser: false },
    { level: 3, duration: 95, cost: 6500, name: "Auto Alarm (95s)", nameHi: "ऑटो अलार्म (95s)", alarm: true, shock: false, laser: false },
    { level: 4, duration: 135, cost: 22000, name: "Shock Barrier (135s)", nameHi: "शॉक बैरियर (135s)", alarm: true, shock: true, laser: false },
    { level: 5, duration: 180, cost: 60000, name: "Laser Security (180s)", nameHi: "लेज़र सुरक्षा (180s)", alarm: true, shock: true, laser: true },
  ],

  ROBOT_LEVELS: [
    { level: 0, cost: 0, speed: 0, bonus: 1.0, name: "None", nameHi: "नहीं" },
    { level: 1, cost: 2400, speed: 6.2, bonus: 1.05, name: "Helper Bot Mk1", nameHi: "रोबोट हेल्पर Mk1" },
    { level: 2, cost: 9500, speed: 9.0, bonus: 1.12, name: "Turbo Bot Mk2", nameHi: "टर्बो रोबोट Mk2" },
    { level: 3, cost: 34000, speed: 12.5, bonus: 1.24, name: "Drone Swarm Mk3", nameHi: "सुपर रोबोट Mk3" },
  ],

  SOLAR_LEVELS: [
    { level: 0, watts: 35, cost: 0, name: "Grid Base (35W)", nameHi: "बेस बिजली (35W)" },
    { level: 1, watts: 85, cost: 1100, name: "Solar Array (85W)", nameHi: "सोलर पैनल (85W)" },
    { level: 2, watts: 170, cost: 5800, name: "Twin Solar (170W)", nameHi: "डबल सोलर (170W)" },
    { level: 3, watts: 320, cost: 21000, name: "Arc Generator (320W)", nameHi: "आर्क जनरेटर (320W)" },
    { level: 4, watts: 600, cost: 58000, name: "Fusion Core (600W)", nameHi: "फ्यूजन पावर (600W)" },
  ],

  VILLAINS: [
    { id: "streetBot", name: "Street Bot", nameHi: "स्ट्रीट बॉट", zone: 1, hp: 95, dmg: 9, speed: 3.9, reward: 35, xp: 24, crystalChance: 0.12, color: 0x64748b, accent: 0xf97316, scale: 0.95 },
    { id: "thugDrone", name: "Cyber Raider", nameHi: "साइबर रेडर", zone: 1, hp: 130, dmg: 12, speed: 4.5, reward: 55, xp: 34, crystalChance: 0.16, color: 0x475569, accent: 0xef4444, scale: 1.02 },
    { id: "heavyMech", name: "Iron Mech", nameHi: "भारी मेक", zone: 2, hp: 280, dmg: 20, speed: 3.7, reward: 135, xp: 62, crystalChance: 0.24, color: 0x7c2d12, accent: 0xfacc15, scale: 1.24 },
    { id: "electroRaider", name: "Electro Rogue", nameHi: "इलेक्ट्रो विलेन", zone: 2, hp: 240, dmg: 23, speed: 5.1, reward: 165, xp: 72, crystalChance: 0.3, color: 0x312e81, accent: 0x38bdf8, scale: 1.1 },
    { id: "plasmaWarlord", name: "Plasma Warlord", nameHi: "प्लाज़्मा वॉरलॉर्ड", zone: 3, hp: 540, dmg: 32, speed: 4.6, reward: 390, xp: 130, crystalChance: 0.44, color: 0x581c87, accent: 0xf43f5e, scale: 1.35 },
    { id: "shadowTitan", name: "Shadow Titan", nameHi: "शैडो टाइटन", zone: 3, hp: 700, dmg: 38, speed: 4.2, reward: 540, xp: 175, crystalChance: 0.55, color: 0x0f172a, accent: 0xa855f7, scale: 1.5 },
  ],

  BOSS_DEF: {
    id: "megaBoss",
    name: "ULTRON DREADNOUGHT",
    nameHi: "महा बॉस ड्रेडनॉट",
    hp: 2500,
    dmg: 40,
    speed: 4.5,
    reward: 2400,
    crystals: 6,
    xp: 520,
    color: 0x27080d,
    accent: 0xff2244,
    scale: 2.35,
  },

  MISSIONS: [
    { id: "m_kill5", type: "kills", target: 5, reward: 260, crystals: 1, en: "Defeat 5 Villains", hi: "5 विलेन हराएं" },
    { id: "m_floor1", type: "floor", target: 1, reward: 480, crystals: 2, en: "Build Floor 1", hi: "मंजिल 1 पूरी करें" },
    { id: "m_cash10k", type: "earned", target: 10000, reward: 950, crystals: 3, en: "Collect $10,000", hi: "$10,000 कमाएं" },
    { id: "m_thief1", type: "thieves", target: 1, reward: 400, crystals: 2, en: "Catch 1 Thief", hi: "1 चोर पकड़ें" },
    { id: "m_chest2", type: "chests", target: 2, reward: 340, crystals: 2, en: "Open 2 City Chests", hi: "2 खज़ाना बक्से खोलें" },
    { id: "m_floor2", type: "floor", target: 2, reward: 1400, crystals: 4, en: "Build Floor 2", hi: "मंजिल 2 पूरी करें" },
    { id: "m_kill15", type: "kills", target: 15, reward: 1150, crystals: 3, en: "Defeat 15 Villains", hi: "15 विलेन हराएं" },
    { id: "m_boss1", type: "bosses", target: 1, reward: 2800, crystals: 5, en: "Defeat Mega Boss", hi: "महा बॉस हराएं" },
    { id: "m_floor3", type: "floor", target: 3, reward: 3900, crystals: 6, en: "Build Floor 3", hi: "मंजिल 3 पूरी करें" },
    { id: "m_cash100k", type: "earned", target: 100000, reward: 6500, crystals: 10, en: "Collect $100,000", hi: "$100,000 कमाएं" },
  ],

  ACHIEVEMENTS: [
    { id: "a_first_build", icon: "🧱", en: "First Brick", hi: "पहली ईंट", stat: "piecesBuilt", target: 1, reward: 70, crystals: 1 },
    { id: "a_builder15", icon: "🏗️", en: "Master Builder", hi: "महान बिल्डर", stat: "piecesBuilt", target: 20, reward: 620, crystals: 2 },
    { id: "a_floor1", icon: "🏠", en: "Ground Hero", hi: "मंजिल 1 मालिक", stat: "floorsDone", target: 1, reward: 380, crystals: 2 },
    { id: "a_floor3", icon: "🏢", en: "Tower Rise", hi: "ऊंचा टावर", stat: "floorsDone", target: 3, reward: 1900, crystals: 4 },
    { id: "a_floor6", icon: "🏙️", en: "Sky Citadel", hi: "आसमानी महल", stat: "floorsDone", target: 6, reward: 12000, crystals: 12 },
    { id: "a_rich10k", icon: "💰", en: "Rich Start", hi: "$10K कमाया", stat: "totalEarned", target: 10000, reward: 480, crystals: 2 },
    { id: "a_rich250k", icon: "🤑", en: "Mega Tycoon", hi: "मेगा टाइकून", stat: "totalEarned", target: 250000, reward: 5800, crystals: 10 },
    { id: "a_kill10", icon: "⚔️", en: "City Guard", hi: "शहर रक्षक", stat: "kills", target: 10, reward: 500, crystals: 2 },
    { id: "a_kill50", icon: "🦸", en: "Super Avenger", hi: "सुपर अवेंजर", stat: "kills", target: 50, reward: 3600, crystals: 7 },
    { id: "a_thief3", icon: "🚔", en: "Thief Hunter", hi: "चोर शिकारी", stat: "thievesCaught", target: 3, reward: 750, crystals: 3 },
    { id: "a_boss1", icon: "👑", en: "Boss Slayer", hi: "बॉस विजेता", stat: "bossesKilled", target: 1, reward: 2100, crystals: 4 },
    { id: "a_suits3", icon: "🦾", en: "Suit Collector", hi: "सूट कलेक्टर", stat: "suitsOwned", target: 3, reward: 1200, crystals: 3 },
    { id: "a_chest5", icon: "🎁", en: "Treasure Seeker", hi: "खज़ाना खोजी", stat: "chestsOpened", target: 5, reward: 850, crystals: 3 },
    { id: "a_prestige1", icon: "⭐", en: "Prestige Legend", hi: "प्रेस्टीज लीजेंड", stat: "prestige", target: 1, reward: 6500, crystals: 10 },
  ],

  DAILY_REWARDS: [
    { day: 1, cash: 140, crystals: 1 },
    { day: 2, cash: 290, crystals: 1 },
    { day: 3, cash: 550, crystals: 2 },
    { day: 4, cash: 1100, crystals: 2 },
    { day: 5, cash: 2000, crystals: 3 },
    { day: 6, cash: 3600, crystals: 5 },
    { day: 7, cash: 8500, crystals: 10, big: true },
  ],

  SPIN_PRIZES: [
    { label: "$100", cash: 100, crystals: 0, color: "#0284c7" },
    { label: "$350", cash: 350, crystals: 0, color: "#d97706" },
    { label: "1 💎", cash: 0, crystals: 1, color: "#7c3aed" },
    { label: "$200", cash: 200, crystals: 0, color: "#059669" },
    { label: "$1,100", cash: 1100, crystals: 0, color: "#dc2626" },
    { label: "2 💎", cash: 0, crystals: 2, color: "#9333ea" },
    { label: "2X 45s", boost: "doubleCash", cash: 0, crystals: 0, color: "#ea580c" },
    { label: "JACKPOT\n$2.5K", cash: 2500, crystals: 2, color: "#eab308" },
  ],

  FLOOR_THEMES: [
    { en: "Command Lobby", hi: "कमांड लॉबी", accent: 0x38bdf8, incomeMult: 1.0, costMult: 1.0, wallColor: 0x7f9fc4 },
    { en: "Tech Lab & Lounge", hi: "टेक लैब", accent: 0x22d3ee, incomeMult: 1.85, costMult: 3.6, wallColor: 0x5f9e97 },
    { en: "Suit Display Hall", hi: "सूट डिस्प्ले रूम", accent: 0xf59e0b, incomeMult: 3.4, costMult: 9.8, wallColor: 0xc7a15e },
    { en: "Trophy & Media Deck", hi: "ट्रॉफी रूम", accent: 0xa855f7, incomeMult: 6.2, costMult: 25.0, wallColor: 0x8f7cc0 },
    { en: "Sky Reactor Core", hi: "स्काई रिएक्टर", accent: 0xf43f5e, incomeMult: 11.0, costMult: 62.0, wallColor: 0x1e293b },
    { en: "Infinity Penthouse", hi: "इन्फिनिटी पेंटहाउस", accent: 0xfde047, incomeMult: 19.5, costMult: 145.0, wallColor: 0xd9b878 },
  ],

  BUILD_FLOOR_PIECES: function (floorIdx) {
    const t = this.FLOOR_THEMES[floorIdx];
    const cm = t.costMult;
    const im = t.incomeMult;
    const c = (n) => Math.max(40, Math.round((n * cm) / 10) * 10);
    const inc = (n) => Math.max(1, Math.round(n * im));

    const list = [
      { key: "floor", kind: "floor", en: "Floor Deck", hi: "फर्श", cost: floorIdx === 0 ? 0 : c(420), x: 0, z: 4.5, builtDefault: floorIdx === 0 },
      { key: "machine1", kind: "machine", en: "Coin Maker", hi: "मनी मशीन 1", cost: floorIdx === 0 ? 120 : c(520), x: -5.2, z: -3.5, income: inc(3), watts: 12 + floorIdx * 8, machineTier: floorIdx + 1 },
      { key: "walls", kind: "walls", en: "Walls", hi: "दीवारें", cost: c(280), x: -5.5, z: 1.5, deps: ["floor"] },
      { key: "door", kind: "door", en: floorIdx === 0 ? "Security Door" : "Floor Door", hi: floorIdx === 0 ? "मुख्य दरवाजा" : "दरवाजा", cost: c(240), x: 0, z: 7.4, deps: ["floor"] },
      { key: "glass", kind: "glass", en: "Glass Walls", hi: "शीशे की दीवार", cost: c(340), x: 5.5, z: 4.8, deps: ["walls"] },
      { key: "windows", kind: "windows", en: "Windows", hi: "खिड़कियां", cost: c(300), x: -2.8, z: 6.2, deps: ["walls"] },
      { key: "machine2", kind: "machine", en: "Arc Miner", hi: "आर्क मशीन 2", cost: c(680), x: 5.2, z: -3.5, income: inc(6), watts: 18 + floorIdx * 10, machineTier: floorIdx + 1, deps: ["floor"] },
      { key: "lights", kind: "lights", en: "LED Lights", hi: "लाइट्स", cost: c(260), x: 0, z: 0.8, deps: ["walls"] },
      { key: "stairs", kind: "stairs", en: "Stairs", hi: "सीढ़ियां", cost: c(420), x: 5.6, z: 0.5, deps: ["walls"] },
      { key: "lift", kind: "lift", en: "Glass Lift", hi: "लिफ्ट", cost: c(580), x: -5.6, z: 5.0, deps: ["walls"] },
      { key: "furniture", kind: "furniture", en: floorIdx % 2 === 0 ? "Sofa & TV" : "Bed & Desk", hi: floorIdx % 2 === 0 ? "सोफा और टीवी" : "बेड और डेस्क", cost: c(390), x: 1.8, z: -3.8, deps: ["lights"] },
      { key: "decor", kind: "decor", en: "Plants & Art", hi: "पौधे और पेंटिंग", cost: c(320), x: -2.0, z: -4.2, deps: ["lights"] },
      { key: "special", kind: "special", en: floorIdx === 2 ? "Suit Display" : floorIdx === 3 ? "Trophy Room" : floorIdx === 4 ? "Arc Core" : floorIdx === 5 ? "Sky Crown" : "Holo Globe", hi: floorIdx === 2 ? "सूट डिस्प्ले रूम" : floorIdx === 3 ? "ट्रॉफी रूम" : floorIdx === 4 ? "आर्क कोर" : "सजावट हॉल", cost: c(620), x: 0, z: -1.8, income: inc(4), watts: 6, deps: ["decor"] },
      { key: "roof", kind: "roof", en: floorIdx === 5 ? "Helipad Roof" : "Floor Roof", hi: floorIdx === 5 ? "हेलीपैड छत" : "छत", cost: c(720), x: 2.6, z: 3.4, deps: ["glass", "windows", "stairs", "lift"] },
    ];
    if (floorIdx === 0) {
      list.push({ key: "cctv", kind: "cctv", en: "CCTV Camera", hi: "CCTV कैमरा", cost: 480, x: -2.8, z: 7.0, deps: ["door"] });
    }
    return list;
  },

  EVENTS: [
    { id: "cashRush", en: "DOUBLE MONEY EVENT (2X)!", hi: "डबल पैसा इवेंट (2X)!", color: "#facc15", duration: 40 },
    { id: "bossEvent", en: "MEGA BOSS EVENT!", hi: "महा बॉस हमला इवेंट!", color: "#ff2244", duration: 45 },
    { id: "thiefEvent", en: "THIEF ATTACK ALERT!", hi: "चोर हमला अलर्ट!", color: "#fb923c", duration: 35 },
    { id: "festivalEvent", en: "FESTIVAL BONUS! +50% Cash & XP!", hi: "त्योहार बोनस! +50% कैश व XP!", color: "#f472b6", duration: 50 },
    { id: "weekendBonus", en: "WEEKEND BONUS! +50% Cash!", hi: "वीकेंड बोनस! +50% कैश!", color: "#38bdf8", duration: 55 },
    { id: "crystalMeteor", en: "CRYSTAL SHOWER! Extra Crystals!", hi: "क्रिस्टल बारिश!", color: "#c084fc", duration: 35 },
    { id: "goldenVillains", en: "GOLDEN VILLAINS! 2X Loot!", hi: "गोल्डन विलेन! 2X इनाम!", color: "#fb923c", duration: 40 },
  ],
};
