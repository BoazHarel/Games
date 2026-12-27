/**
 * Chomp Cosmos v2 — 56-Stage, 10-Realm Evolution Catalog & Species Encyclopedia
 * Pure DOM-free data module.
 *
 * A wild, hilarious, jaw-dropping growth arc from a tiny Quantum Spark & Waterdrop
 * through Coral Reefs, Living Room Robot Vacuums, Hockey Pucks & Snow Mountains,
 * Tiny Bikes to Firetruck-Garbage-Truck Mashups, Giant Food Carnival, Living Oceans
 * & Vatican-to-Russia Countries, Sky Kingdom, Star Ocean, Supermassive Black Holes,
 * and finally the Cosmic Multiverse Chomp King!
 */

export const REALMS = [
  {
    id: 'micro',
    index: 0,
    iconStageIndex: 1,
    bgAsset: 'assets/bg/micro.webp',
    bgTop: '#0d8d94',
    bgMid: '#075468',
    bgBot: '#042a3d',
    rayColor: 'rgba(130, 255, 240, 0.16)',
    accent: '#5df5e8',
    accentAlt: '#b7ff70',
    ambientKind: 'bubbles',
    trailFx: 'bubbles',
    isTopDown: false,
    musicTheme: 'reef',
    hasWaterSurface: false,
    isSpace: false,
    funny: false,
  },
  {
    id: 'reef',
    index: 1,
    iconStageIndex: 6,
    bgAsset: 'assets/bg/reef.webp',
    bgTop: '#16a6c9',
    bgMid: '#0c6896',
    bgBot: '#07355c',
    rayColor: 'rgba(255, 248, 196, 0.19)',
    accent: '#ff9642',
    accentAlt: '#3df2d6',
    ambientKind: 'bubbles',
    trailFx: 'bubbles',
    isTopDown: false,
    musicTheme: 'reef',
    hasWaterSurface: true,
    surfaceYRatio: 0.09,
    isSpace: false,
    funny: false,
  },
  {
    id: 'livingroom',
    index: 2,
    iconStageIndex: 13,
    bgAsset: 'assets/bg/livingroom.webp',
    bgTop: '#f59e0b',
    bgMid: '#d97706',
    bgBot: '#78350f',
    rayColor: 'rgba(255, 244, 188, 0.2)',
    accent: '#fbbf24',
    accentAlt: '#38f8ff',
    ambientKind: 'dust',
    trailFx: 'livingroom',
    isTopDown: true,
    musicTheme: 'playful',
    hasWaterSurface: false,
    isSpace: false,
    funny: true,
  },
  {
    id: 'ice',
    index: 3,
    iconStageIndex: 18,
    bgAsset: 'assets/bg/ice.webp',
    bgTop: '#38bdf8',
    bgMid: '#0284c7',
    bgBot: '#0c4a6e',
    rayColor: 'rgba(224, 248, 255, 0.22)',
    accent: '#7dd3fc',
    accentAlt: '#fde047',
    ambientKind: 'snow',
    trailFx: 'ice',
    isTopDown: true,
    musicTheme: 'ice',
    hasWaterSurface: false,
    isSpace: false,
    funny: true,
  },
  {
    id: 'wheels',
    index: 4,
    iconStageIndex: 27,
    bgAsset: 'assets/bg/wheels.webp',
    bgTop: '#38bdf8',
    bgMid: '#0ea5e9',
    bgBot: '#15803d',
    rayColor: 'rgba(255, 245, 190, 0.18)',
    accent: '#ff595e',
    accentAlt: '#ffd166',
    ambientKind: 'sparks',
    trailFx: 'wheels',
    isTopDown: true,
    musicTheme: 'wheels',
    hasWaterSurface: false,
    isSpace: false,
    funny: true,
  },
  {
    id: 'kitchen',
    index: 5,
    iconStageIndex: 31,
    bgAsset: 'assets/bg/kitchen.webp',
    bgTop: '#fb7185',
    bgMid: '#f472b6',
    bgBot: '#a21caf',
    rayColor: 'rgba(255, 240, 195, 0.2)',
    accent: '#fde047',
    accentAlt: '#ff52d9',
    ambientKind: 'petals',
    trailFx: 'kitchen',
    isTopDown: true,
    musicTheme: 'playful',
    hasWaterSurface: false,
    isSpace: false,
    funny: true,
  },
  {
    id: 'world',
    index: 6,
    iconStageIndex: 36,
    bgAsset: 'assets/bg/world.webp',
    bgTop: '#06b6d4',
    bgMid: '#0284c7',
    bgBot: '#1e3a8a',
    rayColor: 'rgba(255, 232, 160, 0.18)',
    accent: '#ffd166',
    accentAlt: '#34d399',
    ambientKind: 'bubbles',
    trailFx: 'world',
    isTopDown: true,
    musicTheme: 'surface',
    hasWaterSurface: false,
    isSpace: false,
    funny: true,
  },
  {
    id: 'sky',
    index: 7,
    iconStageIndex: 42,
    bgAsset: 'assets/bg/sky.webp',
    bgTop: '#ff5e78',
    bgMid: '#ff9f5a',
    bgBot: '#096da2',
    rayColor: 'rgba(255, 234, 150, 0.2)',
    accent: '#ffd166',
    accentAlt: '#5ef2ff',
    ambientKind: 'sparks',
    trailFx: 'sky',
    isTopDown: false,
    musicTheme: 'surface',
    hasWaterSurface: true,
    surfaceYRatio: 0.66,
    isSpace: false,
    funny: false,
  },
  {
    id: 'cosmos',
    index: 8,
    iconStageIndex: 47,
    bgAsset: 'assets/bg/cosmos.webp',
    bgTop: '#160933',
    bgMid: '#240f52',
    bgBot: '#08051a',
    rayColor: 'rgba(210, 120, 255, 0.14)',
    accent: '#c084fc',
    accentAlt: '#38f8ff',
    ambientKind: 'stars',
    trailFx: 'cosmos',
    isTopDown: false,
    musicTheme: 'cosmos',
    hasWaterSurface: false,
    isSpace: true,
    funny: false,
  },
  {
    id: 'multiverse',
    index: 9,
    iconStageIndex: 52,
    bgAsset: 'assets/bg/multiverse.webp',
    bgTop: '#0b031c',
    bgMid: '#18062e',
    bgBot: '#03010a',
    rayColor: 'rgba(255, 165, 70, 0.16)',
    accent: '#ff9e3d',
    accentAlt: '#d946ef',
    ambientKind: 'stars',
    trailFx: 'cosmos',
    isTopDown: false,
    musicTheme: 'cosmos',
    hasWaterSurface: false,
    isSpace: true,
    funny: false,
  },
];

const RAW_STAGES = [
  // REALM 0: MICRO & WATERDROP WONDERLAND (Stages 0-5)
  { id: 'spark_crumb', realm: 0, heroShape: 'spark_crumb', icon: '✨', prey: ['quark_dot', 'dew_bubble', 'diatom', 'amoeba'], pred: ['paramecium', 'water_flea'] },
  { id: 'waterdrop', realm: 0, heroShape: 'waterdrop', icon: '💧', prey: ['quark_dot', 'dew_bubble', 'diatom', 'amoeba', 'paramecium'], pred: ['water_flea', 'tadpole'] },
  { id: 'amoeba_blob', realm: 0, heroShape: 'microbe', icon: '🦠', prey: ['dew_bubble', 'diatom', 'amoeba', 'paramecium', 'brine_shrimp'], pred: ['water_flea', 'tadpole'] },
  { id: 'water_bear', realm: 0, heroShape: 'water_bear', icon: '🐻', funny: true, prey: ['diatom', 'amoeba', 'paramecium', 'brine_shrimp', 'pond_snail'], pred: ['tadpole', 'minnow_fry'] },
  { id: 'rain_puddle', realm: 0, heroShape: 'rain_puddle', icon: '🌊', funny: true, prey: ['amoeba', 'brine_shrimp', 'pond_snail', 'tadpole', 'water_flea'], pred: ['minnow_fry', 'crab'] },
  { id: 'pond_goldfish', realm: 0, heroShape: 'pond_goldfish', icon: '🐠', prey: ['brine_shrimp', 'pond_snail', 'tadpole', 'minnow_fry', 'neon_tetra'], pred: ['crab', 'pufferfish'] },

  // REALM 1: SUNLIT CORAL AQUARIUM (Stages 6-10)
  { id: 'clownfish_hero', realm: 1, heroShape: 'reef_fish', icon: '🐠', prey: ['minnow_fry', 'neon_tetra', 'clownfish', 'seahorse', 'crab'], pred: ['pufferfish', 'barracuda'] },
  { id: 'puffer_king', realm: 1, heroShape: 'puffer_hero', icon: '🐡', funny: true, prey: ['neon_tetra', 'clownfish', 'seahorse', 'crab', 'sardine'], pred: ['barracuda', 'hammerhead'] },
  { id: 'reef_turtle', realm: 1, heroShape: 'turtle_hero', icon: '🐢', prey: ['clownfish', 'crab', 'sardine', 'jellyfish', 'pufferfish'], pred: ['hammerhead', 'anglerfish'] },
  { id: 'hammer_shark', realm: 1, heroShape: 'ocean_shark', icon: '🦈', prey: ['sardine', 'jellyfish', 'turtle', 'octopus', 'pufferfish', 'barracuda'], pred: ['anglerfish', 'orca'] },
  { id: 'abyss_dragon', realm: 1, heroShape: 'abyss_dragon', icon: '🐉', prey: ['jellyfish', 'anglerfish', 'manta', 'giant_squid', 'hammerhead', 'mini_sub'], pred: ['orca', 'kraken'] },

  // REALM 2: LIVING ROOM & ROBOT VACUUM CHAOS (Stages 11-16) — WEIRD & FUNNY!
  { id: 'dust_bunny', realm: 2, heroShape: 'dust_bunny', icon: '🐰', funny: true, prey: ['crumb', 'paperclip', 'lego_brick', 'sock'], pred: ['slipper', 'robo_vac_npc'] },
  { id: 'toy_duck', realm: 2, heroShape: 'toy_duck', icon: '🦆', funny: true, prey: ['crumb', 'paperclip', 'lego_brick', 'sock', 'cat_bowl'], pred: ['slipper', 'robo_vac_npc'] },
  { id: 'robo_vac', realm: 2, heroShape: 'robo_vac', icon: '🤖', funny: true, prey: ['crumb', 'lego_brick', 'sock', 'rubber_duck', 'slipper', 'cat_bowl', 'toy_train'], pred: ['pillow', 'armchair'] },
  { id: 'turbo_toaster', realm: 2, heroShape: 'turbo_toaster', icon: '🍞', funny: true, prey: ['sock', 'slipper', 'toy_train', 'robo_vac_npc', 'pillow', 'lamp'], pred: ['armchair', 'bookshelf'] },
  { id: 'mega_vac_bot', realm: 2, heroShape: 'mega_vac_bot', icon: '🦾', funny: true, prey: ['robo_vac_npc', 'pillow', 'lamp', 'armchair', 'tv_set'], pred: ['bookshelf', 'sofa_npc'] },
  { id: 'couch_monster', realm: 2, heroShape: 'couch_monster', icon: '🛋️', funny: true, prey: ['pillow', 'lamp', 'armchair', 'tv_set', 'bookshelf', 'grand_piano'], pred: ['grand_piano', 'sofa_npc'] },

  // REALM 3: ICE RINK HOCKEY & SNOW-TO-MOUNTAIN MADNESS (Stages 17-22) — WEIRD & FUNNY!
  { id: 'snowflake', realm: 3, heroShape: 'snowflake', icon: '❄️', funny: true, prey: ['frost_mote', 'icicle', 'hockey_puck_npc', 'ice_skate'], pred: ['hockey_stick', 'hockey_player'] },
  { id: 'hockey_puck', realm: 3, heroShape: 'hockey_puck', icon: '🏒', funny: true, prey: ['frost_mote', 'icicle', 'ice_skate', 'hockey_stick', 'hockey_player'], pred: ['goalie_net', 'zamboni_npc'] },
  { id: 'zamboni', realm: 3, heroShape: 'zamboni', icon: '🚜', funny: true, prey: ['hockey_puck_npc', 'ice_skate', 'hockey_stick', 'hockey_player', 'goalie_net'], pred: ['snow_yeti', 'ski_chalet'] },
  { id: 'hockey_arena', realm: 3, heroShape: 'hockey_arena', icon: '🏟️', funny: true, prey: ['hockey_player', 'goalie_net', 'zamboni_npc', 'pine_tree', 'ski_chalet'], pred: ['snow_yeti', 'glacier_peak'] },
  { id: 'giant_snowball', realm: 3, heroShape: 'giant_snowball', icon: '⛄', funny: true, prey: ['zamboni_npc', 'pine_tree', 'ski_chalet', 'snow_yeti'], pred: ['glacier_peak'] },
  { id: 'glacier_mountain', realm: 3, heroShape: 'glacier_mountain', icon: '🏔️', funny: true, prey: ['pine_tree', 'ski_chalet', 'snow_yeti', 'glacier_peak'], pred: ['storm_dragon'] },

  // REALM 4: TINY BIKE TO FIRETRUCK-GARBAGE-TRUCK MASHUP & SEMI (Stages 23-28) — WEIRD & FUNNY!
  { id: 'tricycle', realm: 4, heroShape: 'tricycle', icon: '🚲', funny: true, prey: ['traffic_cone', 'skateboard', 'scooter', 'mailbox'], pred: ['bicycle_npc', 'taxi_car'] },
  { id: 'bmx_bike', realm: 4, heroShape: 'bmx_bike', icon: '🚴', funny: true, prey: ['traffic_cone', 'skateboard', 'scooter', 'mailbox', 'fire_hydrant'], pred: ['taxi_car', 'school_bus'] },
  { id: 'race_kart', realm: 4, heroShape: 'race_kart', icon: '🏎️', funny: true, prey: ['scooter', 'mailbox', 'bicycle_npc', 'hotdog_cart', 'taxi_car'], pred: ['school_bus', 'garbage_truck_npc'] },
  { id: 'garbage_truck', realm: 4, heroShape: 'garbage_truck', icon: '🚛', funny: true, prey: ['mailbox', 'taxi_car', 'hotdog_cart', 'dumpster', 'school_bus'], pred: ['firetruck_npc', 'monster_rig'] },
  { id: 'fire_garbage_mashup', realm: 4, heroShape: 'fire_garbage_mashup', icon: '🚒', funny: true, prey: ['fire_hydrant', 'taxi_car', 'dumpster', 'school_bus', 'garbage_truck_npc', 'firetruck_npc'], pred: ['monster_rig', 'skyscraper'] },
  { id: 'mega_semi_trailer', realm: 4, heroShape: 'mega_semi_trailer', icon: '🚚', funny: true, prey: ['school_bus', 'garbage_truck_npc', 'firetruck_npc', 'monster_rig', 'skyscraper'], pred: ['skyscraper'] },

  // REALM 5: FOOD FRENZY & GIANT KITCHEN CARNIVAL (Stages 29-33) — WEIRD & FUNNY!
  { id: 'popcorn_kernel', realm: 5, heroShape: 'popcorn_kernel', icon: '🍿', funny: true, prey: ['blueberry', 'sprinkle_star', 'dumpling', 'donut'], pred: ['taco', 'burger'] },
  { id: 'sushi_roll', realm: 5, heroShape: 'sushi_roll', icon: '🍣', funny: true, prey: ['blueberry', 'sprinkle_star', 'dumpling', 'donut', 'cupcake'], pred: ['burger', 'pizza_slice'] },
  { id: 'pizza_wheel', realm: 5, heroShape: 'pizza_wheel', icon: '🍕', funny: true, prey: ['dumpling', 'donut', 'taco', 'burger', 'cupcake'], pred: ['icecream_truck', 'ferris_wheel'] },
  { id: 'birthday_cake', realm: 5, heroShape: 'birthday_cake', icon: '🎂', funny: true, prey: ['taco', 'burger', 'pizza_slice', 'icecream_truck', 'picnic_table'], pred: ['ferris_wheel', 'rollercoaster'] },
  { id: 'banana_blimp', realm: 5, heroShape: 'banana_blimp', icon: '🍌', funny: true, prey: ['pizza_slice', 'icecream_truck', 'picnic_table', 'ferris_wheel', 'rollercoaster'], pred: ['rollercoaster'] },

  // REALM 6: LIVING OCEAN TO VATICAN-TO-RUSSIA WORLD MAP (Stages 34-39) — WEIRD & FUNNY!
  { id: 'mega_whale', realm: 6, heroShape: 'mega_whale', icon: '🐋', prey: ['mini_sub', 'orca', 'sailboat', 'cruise_ship', 'lighthouse'], pred: ['island', 'kraken'] },
  { id: 'living_ocean', realm: 6, heroShape: 'living_ocean', icon: '🌊', funny: true, prey: ['sailboat', 'cruise_ship', 'lighthouse', 'island', 'monaco_islet'], pred: ['italy_npc', 'brazil_npc'] },
  { id: 'vatican_city', realm: 6, heroShape: 'vatican_city', icon: '🏛️', funny: true, prey: ['tiny_flag', 'sailboat', 'lighthouse', 'monaco_islet', 'island'], pred: ['italy_npc', 'brazil_npc'] },
  { id: 'italy_boot', realm: 6, heroShape: 'italy_boot', icon: '🥾', funny: true, prey: ['tiny_flag', 'monaco_islet', 'vatican_npc', 'island', 'cruise_ship'], pred: ['brazil_npc', 'canada_npc'] },
  { id: 'mega_island_continent', realm: 6, heroShape: 'mega_island_continent', icon: '🦘', funny: true, prey: ['vatican_npc', 'italy_npc', 'island', 'brazil_npc'], pred: ['canada_npc', 'russia_npc'] },
  { id: 'giant_russia', realm: 6, heroShape: 'giant_russia', icon: '🏰', funny: true, prey: ['vatican_npc', 'italy_npc', 'brazil_npc', 'canada_npc', 'russia_npc'], pred: ['storm_dragon'] },

  // REALM 7: SKY BREACH & CLOUD KINGDOM (Stages 40-44)
  { id: 'puff_cloud', realm: 7, heroShape: 'puff_cloud', icon: '☁️', funny: true, prey: ['seagull_npc', 'kite', 'hot_air_balloon', 'biplane'], pred: ['jumbo_jet', 'storm_dragon'] },
  { id: 'rainbow_blimp', realm: 7, heroShape: 'rainbow_blimp', icon: '🌈', prey: ['kite', 'hot_air_balloon', 'puff_cloud_npc', 'biplane', 'jumbo_jet'], pred: ['sky_castle', 'storm_dragon'] },
  { id: 'sky_dragon', realm: 7, heroShape: 'sky_dragon', icon: '🐲', prey: ['hot_air_balloon', 'biplane', 'jumbo_jet', 'sky_castle', 'ufo'], pred: ['ufo', 'rocket'] },
  { id: 'rocket_megaship', realm: 7, heroShape: 'rocket_megaship', icon: '🚀', prey: ['jumbo_jet', 'sky_castle', 'storm_dragon', 'ufo', 'satellite'], pred: ['asteroid', 'moon'] },
  { id: 'orbital_ring', realm: 7, heroShape: 'orbital_ring', icon: '🛸', prey: ['sky_castle', 'ufo', 'satellite', 'rocket', 'asteroid'], pred: ['moon', 'ringed_planet'] },

  // REALM 8: STAR OCEAN & PLANET EATERS (Stages 45-49)
  { id: 'comet_rider', realm: 8, heroShape: 'comet_rider', icon: '☄️', prey: ['satellite', 'rocket', 'asteroid', 'comet', 'ufo'], pred: ['moon', 'ringed_planet'] },
  { id: 'cheese_moon', realm: 8, heroShape: 'cheese_moon', icon: '🌕', funny: true, prey: ['rocket', 'asteroid', 'comet', 'moon'], pred: ['ringed_planet', 'sun_star'] },
  { id: 'ringed_giant', realm: 8, heroShape: 'ringed_giant', icon: '🪐', prey: ['asteroid', 'comet', 'moon', 'ringed_planet'], pred: ['sun_star', 'red_giant'] },
  { id: 'space_whale', realm: 8, heroShape: 'space_whale', icon: '🌌', prey: ['comet', 'moon', 'ringed_planet', 'sun_star'], pred: ['red_giant', 'nebula_cloud'] },
  { id: 'golden_sun', realm: 8, heroShape: 'golden_sun', icon: '☀️', prey: ['moon', 'ringed_planet', 'sun_star', 'red_giant'], pred: ['nebula_cloud', 'pulsar_star'] },

  // REALM 9: BLACK HOLE TO MULTIVERSE BEYOND (Stages 50-55)
  { id: 'quasar_pulsar', realm: 9, heroShape: 'quasar_pulsar', icon: '💫', prey: ['ringed_planet', 'sun_star', 'red_giant', 'nebula_cloud', 'pulsar_star'], pred: ['galaxy', 'mini_blackhole'] },
  { id: 'spiral_galaxy', realm: 9, heroShape: 'spiral_galaxy', icon: '🌀', prey: ['sun_star', 'red_giant', 'nebula_cloud', 'pulsar_star', 'galaxy'], pred: ['mini_blackhole'] },
  { id: 'black_hole', realm: 9, heroShape: 'black_hole', icon: '🕳️', isBlackHole: true, prey: ['comet', 'ringed_planet', 'sun_star', 'nebula_cloud', 'pulsar_star', 'galaxy'], pred: [] },
  { id: 'galaxy_cluster', realm: 9, heroShape: 'galaxy_cluster', icon: '🕸️', isBlackHole: true, prey: ['pulsar_star', 'galaxy', 'mini_blackhole', 'cosmic_filament'], pred: [] },
  { id: 'universe_bubble', realm: 9, heroShape: 'universe_bubble', icon: '🫧', isBlackHole: true, prey: ['galaxy', 'mini_blackhole', 'cosmic_filament', 'universe_orb'], pred: [] },
  { id: 'multiverse_chomp', realm: 9, heroShape: 'multiverse_chomp', icon: '👑', isBlackHole: true, prey: ['galaxy', 'mini_blackhole', 'cosmic_filament', 'universe_orb'], pred: [] },
];

// Build exact contiguous geometric size thresholds across all 56 stages!
let runningSize = 16;
export const STAGES = RAW_STAGES.map((raw, index) => {
  const realm = REALMS[raw.realm];
  const minSize = runningSize;
  const nextSize = Math.max(minSize + 10, Math.round(minSize * 1.145));
  runningSize = nextSize;

  const progressAcrossGame = index / (RAW_STAGES.length - 1);
  return {
    id: raw.id,
    index,
    realmIndex: realm.index,
    realmId: realm.id,
    biome: realm.id,
    heroShape: raw.heroShape,
    icon: raw.icon,
    funny: Boolean(raw.funny || realm.funny),
    minSize,
    nextSize,
    worldScale: Number((1.0 + progressAcrossGame * 4.5).toFixed(2)),
    playerSpeed: Math.round(305 + progressAcrossGame * 175),
    cameraZoom: Number((1.06 - progressAcrossGame * 0.34).toFixed(2)),
    bgAsset: realm.bgAsset,
    bgTop: realm.bgTop,
    bgMid: realm.bgMid,
    bgBot: realm.bgBot,
    rayColor: realm.rayColor,
    accent: realm.accent,
    accentAlt: realm.accentAlt,
    ambientKind: realm.ambientKind,
    trailFx: realm.trailFx || 'bubbles',
    isTopDown: Boolean(realm.isTopDown),
    musicTheme: realm.musicTheme,
    hasWaterSurface: realm.hasWaterSurface,
    surfaceYRatio: realm.surfaceYRatio ?? 0.12,
    isSpace: realm.isSpace,
    isBlackHole: Boolean(raw.isBlackHole),
    preySpecies: raw.prey,
    predatorSpecies: raw.pred,
  };
});

// Helper to map realm -> its stages
export const REALM_STAGES = REALMS.map((r) => STAGES.filter((s) => s.realmIndex === r.index));

/**
 * Rich Species Catalog spanning all 10 realms (Micro, Reef, Living Room, Ice Rink,
 * Wheels/Trucks, Food Carnival, World Countries, Sky Kingdom, Star Ocean, Multiverse).
 */
export const SPECIES = {
  // --- Realm 0: Micro & Waterdrop ---
  quark_dot: { id: 'quark_dot', shape: 'diatom', palette: ['#5ef2ff', '#ffe66d', '#ffffff'], speed: 48, wiggle: 5.5, value: 2.2, score: 10, behavior: 'drift' },
  dew_bubble: { id: 'dew_bubble', shape: 'dew_drop', palette: ['#bae6fd', '#38bdf8', '#ffffff'], speed: 52, wiggle: 4.0, value: 2.4, score: 12, behavior: 'bob' },
  diatom: { id: 'diatom', shape: 'diatom', palette: ['#ffe66d', '#7bf1a8', '#fff8c9'], speed: 50, wiggle: 4.5, value: 2.5, score: 12, behavior: 'drift' },
  amoeba: { id: 'amoeba', shape: 'amoeba', palette: ['#72efdd', '#56cfe1', '#d8fff8'], speed: 62, wiggle: 3.5, value: 2.8, score: 15, behavior: 'drift' },
  paramecium: { id: 'paramecium', shape: 'paramecium', palette: ['#caffbf', '#9bf6ff', '#ffffff'], speed: 88, wiggle: 6.0, value: 3.0, score: 18, behavior: 'dart' },
  brine_shrimp: { id: 'brine_shrimp', shape: 'shrimp', palette: ['#ffadad', '#ffd6a5', '#fff3e0'], speed: 105, wiggle: 7.0, value: 3.4, score: 20, behavior: 'dart' },
  pond_snail: { id: 'pond_snail', shape: 'snail', palette: ['#f4a261', '#e76f51', '#fefae0'], speed: 58, wiggle: 3.0, value: 3.8, score: 22, behavior: 'cruise' },
  tadpole: { id: 'tadpole', shape: 'tadpole', palette: ['#52b788', '#2d6a4f', '#d8f3dc'], speed: 118, wiggle: 8.5, value: 4.2, score: 26, behavior: 'dart' },
  water_flea: { id: 'water_flea', shape: 'flea', palette: ['#ff6b6b', '#ffa36c', '#ffe5d9'], speed: 112, wiggle: 5.5, value: 5.0, score: 30, behavior: 'hunter' },
  minnow_fry: { id: 'minnow_fry', shape: 'fish_sleek', palette: ['#4cc9f0', '#72efdd', '#e0fbfc'], speed: 125, wiggle: 6.5, value: 4.6, score: 28, behavior: 'school' },

  // --- Realm 1: Coral Reef ---
  neon_tetra: { id: 'neon_tetra', shape: 'fish_sleek', palette: ['#00f5d4', '#ff2a85', '#ffffff'], speed: 135, wiggle: 7.5, value: 4.8, score: 30, behavior: 'school' },
  clownfish: { id: 'clownfish', shape: 'fish_round', palette: ['#ff6d00', '#ffffff', '#ffbe0b'], speed: 120, wiggle: 6.2, value: 5.4, score: 34, behavior: 'cruise' },
  seahorse: { id: 'seahorse', shape: 'seahorse', palette: ['#ffd166', '#ff8fab', '#fff3b0'], speed: 82, wiggle: 4.0, value: 5.6, score: 38, behavior: 'bob' },
  crab: { id: 'crab', shape: 'crab', palette: ['#ff595e', '#ff924c', '#ffe5d9'], speed: 95, wiggle: 6.0, value: 6.2, score: 42, behavior: 'cruise' },
  pufferfish: { id: 'pufferfish', shape: 'puffer', palette: ['#ffd166', '#f4a261', '#fff8d6'], speed: 108, wiggle: 4.8, value: 7.8, score: 55, behavior: 'puffer' },
  barracuda: { id: 'barracuda', shape: 'shark', palette: ['#64748b', '#94a3b8', '#e2e8f0'], speed: 150, wiggle: 6.8, value: 8.5, score: 65, behavior: 'hunter' },
  sardine: { id: 'sardine', shape: 'fish_sleek', palette: ['#a8dadc', '#457b9d', '#f1faee'], speed: 148, wiggle: 8.0, value: 6.5, score: 48, behavior: 'school' },
  jellyfish: { id: 'jellyfish', shape: 'jelly', palette: ['#ff70e0', '#80edff', '#ffe5fa'], speed: 75, wiggle: 3.2, value: 8.0, score: 60, behavior: 'bob' },
  turtle: { id: 'turtle', shape: 'turtle', palette: ['#52b788', '#95d5b2', '#ffd166'], speed: 112, wiggle: 3.8, value: 9.2, score: 70, behavior: 'cruise' },
  octopus: { id: 'octopus', shape: 'octopus', palette: ['#c77dff', '#ff70a6', '#ffd6ff'], speed: 118, wiggle: 4.5, value: 9.8, score: 75, behavior: 'dart' },
  hammerhead: { id: 'hammerhead', shape: 'shark', palette: ['#4895ef', '#4361ee', '#caf0f8'], speed: 160, wiggle: 5.5, value: 12.0, score: 95, behavior: 'hunter' },
  anglerfish: { id: 'anglerfish', shape: 'angler', palette: ['#7209b7', '#f72585', '#4cc9f0'], speed: 138, wiggle: 4.8, value: 12.5, score: 105, behavior: 'hunter' },
  manta: { id: 'manta', shape: 'manta', palette: ['#3a86ff', '#00f5d4', '#e0fbfc'], speed: 145, wiggle: 3.6, value: 13.5, score: 120, behavior: 'cruise' },
  giant_squid: { id: 'giant_squid', shape: 'squid', palette: ['#ff4d6d', '#ff8fa3', '#fff0f3'], speed: 155, wiggle: 5.2, value: 14.5, score: 130, behavior: 'dart' },
  orca: { id: 'orca', shape: 'whale', palette: ['#1e293b', '#f8fafc', '#38bdf8'], speed: 168, wiggle: 4.4, value: 18.0, score: 175, behavior: 'hunter' },
  kraken: { id: 'kraken', shape: 'octopus', palette: ['#e01e37', '#ff6b6b', '#ffd166'], speed: 152, wiggle: 4.2, value: 20.0, score: 200, behavior: 'hunter' },

  // --- Realm 2: Living Room & Robot Vacuum Chaos ---
  crumb: { id: 'crumb', shape: 'cookie_crumb', palette: ['#d97706', '#fbbf24', '#78350f'], speed: 55, wiggle: 3.5, value: 6, score: 45, behavior: 'drift' },
  paperclip: { id: 'paperclip', shape: 'paperclip', palette: ['#e2e8f0', '#94a3b8', '#38bdf8'], speed: 82, wiggle: 5.0, value: 7, score: 55, behavior: 'dart' },
  lego_brick: { id: 'lego_brick', shape: 'lego_brick', palette: ['#ef4444', '#facc15', '#3b82f6'], speed: 75, wiggle: 3.0, value: 8, score: 65, behavior: 'cruise' },
  sock: { id: 'sock', shape: 'sock', palette: ['#fb7185', '#fef08a', '#ffffff'], speed: 95, wiggle: 6.2, value: 9, score: 75, behavior: 'bob' },
  rubber_duck: { id: 'rubber_duck', shape: 'duck_toy', palette: ['#fde047', '#fb923c', '#ffffff'], speed: 100, wiggle: 4.5, value: 10, score: 85, behavior: 'bob' },
  slipper: { id: 'slipper', shape: 'slipper', palette: ['#a855f7', '#f472b6', '#ffffff'], speed: 112, wiggle: 4.2, value: 11, score: 95, behavior: 'cruise' },
  cat_bowl: { id: 'cat_bowl', shape: 'cat_bowl', palette: ['#38bdf8', '#f59e0b', '#e0f2fe'], speed: 84, wiggle: 2.5, value: 11, score: 95, behavior: 'cruise' },
  toy_train: { id: 'toy_train', shape: 'toy_train', palette: ['#ef4444', '#22c55e', '#fde047'], speed: 132, wiggle: 3.2, value: 12, score: 110, behavior: 'dart' },
  robo_vac_npc: { id: 'robo_vac_npc', shape: 'robo_vac_obj', palette: ['#334155', '#38f8ff', '#94a3b8'], speed: 140, wiggle: 3.8, value: 14, score: 130, behavior: 'hunter' },
  pillow: { id: 'pillow', shape: 'pillow', palette: ['#f9a8d4', '#c084fc', '#ffffff'], speed: 96, wiggle: 2.8, value: 14, score: 130, behavior: 'bob' },
  lamp: { id: 'lamp', shape: 'lamp', palette: ['#fde047', '#f59e0b', '#fef9c3'], speed: 108, wiggle: 3.0, value: 15, score: 140, behavior: 'cruise' },
  armchair: { id: 'armchair', shape: 'sofa_obj', palette: ['#10b981', '#047857', '#a7f3d0'], speed: 115, wiggle: 2.5, value: 17, score: 160, behavior: 'hunter' },
  tv_set: { id: 'tv_set', shape: 'tv_obj', palette: ['#1e293b', '#38f8ff', '#a855f7'], speed: 104, wiggle: 2.2, value: 18, score: 170, behavior: 'cruise' },
  bookshelf: { id: 'bookshelf', shape: 'bookshelf', palette: ['#92400e', '#ef4444', '#38bdf8'], speed: 118, wiggle: 2.0, value: 19, score: 185, behavior: 'hunter' },
  grand_piano: { id: 'grand_piano', shape: 'piano', palette: ['#0f172a', '#ffffff', '#fde047'], speed: 122, wiggle: 2.4, value: 21, score: 210, behavior: 'cruise' },
  sofa_npc: { id: 'sofa_npc', shape: 'sofa_obj', palette: ['#ec4899', '#be185d', '#fbcfe8'], speed: 128, wiggle: 2.8, value: 22, score: 220, behavior: 'hunter' },

  // --- Realm 3: Ice Rink Hockey & Snow-to-Mountain ---
  frost_mote: { id: 'frost_mote', shape: 'snowflake_obj', palette: ['#e0f2fe', '#7dd3fc', '#ffffff'], speed: 68, wiggle: 4.0, value: 10, score: 90, behavior: 'drift' },
  icicle: { id: 'icicle', shape: 'icicle', palette: ['#bae6fd', '#38bdf8', '#ffffff'], speed: 115, wiggle: 3.5, value: 12, score: 110, behavior: 'dart' },
  hockey_puck_npc: { id: 'hockey_puck_npc', shape: 'puck_obj', palette: ['#1e293b', '#38bdf8', '#facc15'], speed: 165, wiggle: 4.5, value: 13, score: 125, behavior: 'dart' },
  ice_skate: { id: 'ice_skate', shape: 'ice_skate', palette: ['#f8fafc', '#38bdf8', '#ef4444'], speed: 132, wiggle: 5.0, value: 14, score: 135, behavior: 'cruise' },
  hockey_stick: { id: 'hockey_stick', shape: 'hockey_stick', palette: ['#f59e0b', '#1e293b', '#fde047'], speed: 140, wiggle: 4.2, value: 15, score: 145, behavior: 'dart' },
  hockey_player: { id: 'hockey_player', shape: 'hockey_player', palette: ['#ef4444', '#ffffff', '#1d4ed8'], speed: 150, wiggle: 5.2, value: 18, score: 175, behavior: 'hunter' },
  goalie_net: { id: 'goalie_net', shape: 'goalie_net', palette: ['#ef4444', '#f8fafc', '#94a3b8'], speed: 108, wiggle: 2.5, value: 19, score: 190, behavior: 'cruise' },
  zamboni_npc: { id: 'zamboni_npc', shape: 'zamboni_obj', palette: ['#38bdf8', '#f8fafc', '#facc15'], speed: 142, wiggle: 2.8, value: 22, score: 220, behavior: 'hunter' },
  pine_tree: { id: 'pine_tree', shape: 'pine_tree', palette: ['#15803d', '#22c55e', '#f8fafc'], speed: 78, wiggle: 2.0, value: 21, score: 210, behavior: 'bob' },
  ski_chalet: { id: 'ski_chalet', shape: 'chalet', palette: ['#b45309', '#f8fafc', '#fde047'], speed: 88, wiggle: 1.8, value: 23, score: 240, behavior: 'cruise' },
  snow_yeti: { id: 'snow_yeti', shape: 'yeti', palette: ['#e0f2fe', '#7dd3fc', '#38bdf8'], speed: 155, wiggle: 5.0, value: 25, score: 260, behavior: 'hunter' },
  glacier_peak: { id: 'glacier_peak', shape: 'mountain_obj', palette: ['#38bdf8', '#e0f2fe', '#ffffff'], speed: 95, wiggle: 1.5, value: 28, score: 290, behavior: 'hunter' },

  // --- Realm 4: Tiny Bike to Monster Trailer Truck ---
  traffic_cone: { id: 'traffic_cone', shape: 'cone', palette: ['#f97316', '#ffffff', '#fdba74'], speed: 88, wiggle: 4.0, value: 14, score: 135, behavior: 'bob' },
  skateboard: { id: 'skateboard', shape: 'skateboard', palette: ['#a855f7', '#38f8ff', '#fde047'], speed: 148, wiggle: 5.5, value: 15, score: 150, behavior: 'dart' },
  scooter: { id: 'scooter', shape: 'scooter', palette: ['#22c55e', '#fde047', '#ffffff'], speed: 152, wiggle: 5.0, value: 16, score: 165, behavior: 'dart' },
  mailbox: { id: 'mailbox', shape: 'mailbox', palette: ['#2563eb', '#ef4444', '#e0f2fe'], speed: 92, wiggle: 3.0, value: 16, score: 165, behavior: 'bob' },
  fire_hydrant: { id: 'fire_hydrant', shape: 'hydrant', palette: ['#ef4444', '#facc15', '#ffffff'], speed: 96, wiggle: 3.5, value: 17, score: 175, behavior: 'bob' },
  bicycle_npc: { id: 'bicycle_npc', shape: 'bike_obj', palette: ['#ec4899', '#38f8ff', '#ffffff'], speed: 155, wiggle: 4.5, value: 19, score: 195, behavior: 'cruise' },
  hotdog_cart: { id: 'hotdog_cart', shape: 'hotdog_cart', palette: ['#ef4444', '#fde047', '#ffffff'], speed: 122, wiggle: 3.2, value: 20, score: 205, behavior: 'cruise' },
  taxi_car: { id: 'taxi_car', shape: 'car_obj', palette: ['#facc15', '#1e293b', '#ffffff'], speed: 165, wiggle: 3.8, value: 22, score: 225, behavior: 'hunter' },
  dumpster: { id: 'dumpster', shape: 'dumpster', palette: ['#16a34a', '#15803d', '#fde047'], speed: 106, wiggle: 2.5, value: 22, score: 230, behavior: 'cruise' },
  school_bus: { id: 'school_bus', shape: 'bus_obj', palette: ['#fbbf24', '#1e293b', '#bae6fd'], speed: 152, wiggle: 2.8, value: 25, score: 260, behavior: 'hunter' },
  garbage_truck_npc: { id: 'garbage_truck_npc', shape: 'truck_obj', palette: ['#22c55e', '#15803d', '#fef08a'], speed: 148, wiggle: 2.6, value: 27, score: 280, behavior: 'hunter' },
  firetruck_npc: { id: 'firetruck_npc', shape: 'truck_obj', palette: ['#ef4444', '#facc15', '#ffffff'], speed: 162, wiggle: 3.0, value: 28, score: 300, behavior: 'hunter' },
  monster_rig: { id: 'monster_rig', shape: 'truck_obj', palette: ['#7c3aed', '#38f8ff', '#fde047'], speed: 158, wiggle: 2.8, value: 31, score: 330, behavior: 'hunter' },
  skyscraper: { id: 'skyscraper', shape: 'skyscraper', palette: ['#38bdf8', '#1e293b', '#fde047'], speed: 86, wiggle: 1.5, value: 33, score: 360, behavior: 'cruise' },

  // --- Realm 5: Food Frenzy & Kitchen Carnival ---
  blueberry: { id: 'blueberry', shape: 'berry', palette: ['#3b82f6', '#1d4ed8', '#93c5fd'], speed: 95, wiggle: 5.0, value: 16, score: 170, behavior: 'bob' },
  sprinkle_star: { id: 'sprinkle_star', shape: 'diatom', palette: ['#ff52d9', '#fde047', '#38f8ff'], speed: 108, wiggle: 6.0, value: 17, score: 180, behavior: 'drift' },
  dumpling: { id: 'dumpling', shape: 'dumpling', palette: ['#fef3c7', '#fde68a', '#ffffff'], speed: 112, wiggle: 4.5, value: 19, score: 195, behavior: 'bob' },
  donut: { id: 'donut', shape: 'donut', palette: ['#f472b6', '#fbbf24', '#38f8ff'], speed: 128, wiggle: 4.0, value: 21, score: 215, behavior: 'cruise' },
  cupcake: { id: 'cupcake', shape: 'cupcake', palette: ['#ff70a6', '#fde047', '#a855f7'], speed: 115, wiggle: 3.8, value: 22, score: 225, behavior: 'bob' },
  taco: { id: 'taco', shape: 'taco', palette: ['#facc15', '#22c55e', '#ef4444'], speed: 146, wiggle: 4.8, value: 24, score: 245, behavior: 'dart' },
  burger: { id: 'burger', shape: 'burger', palette: ['#f59e0b', '#22c55e', '#ef4444'], speed: 138, wiggle: 4.0, value: 26, score: 270, behavior: 'hunter' },
  pizza_slice: { id: 'pizza_slice', shape: 'pizza_slice', palette: ['#fbbf24', '#ef4444', '#f97316'], speed: 158, wiggle: 5.0, value: 28, score: 295, behavior: 'dart' },
  icecream_truck: { id: 'icecream_truck', shape: 'bus_obj', palette: ['#fbcfe8', '#38f8ff', '#fde047'], speed: 145, wiggle: 3.0, value: 30, score: 320, behavior: 'cruise' },
  picnic_table: { id: 'picnic_table', shape: 'picnic_table', palette: ['#b45309', '#ef4444', '#ffffff'], speed: 96, wiggle: 2.0, value: 31, score: 335, behavior: 'cruise' },
  ferris_wheel: { id: 'ferris_wheel', shape: 'ferris_wheel', palette: ['#38f8ff', '#ff52d9', '#fde047'], speed: 118, wiggle: 2.4, value: 35, score: 380, behavior: 'hunter' },
  rollercoaster: { id: 'rollercoaster', shape: 'rollercoaster', palette: ['#ef4444', '#fde047', '#38f8ff'], speed: 162, wiggle: 3.5, value: 38, score: 420, behavior: 'hunter' },

  // --- Realm 6: Ocean to World Map Countries ---
  mini_sub: { id: 'mini_sub', shape: 'submarine', palette: ['#ffd60a', '#ff9f1c', '#90e0ef'], speed: 130, wiggle: 2.2, value: 18, score: 190, behavior: 'cruise' },
  sailboat: { id: 'sailboat', shape: 'boat', palette: ['#f8fafc', '#ef476f', '#ffd166'], speed: 112, wiggle: 2.0, value: 22, score: 230, behavior: 'cruise' },
  cruise_ship: { id: 'cruise_ship', shape: 'ship', palette: ['#ffffff', '#00b4d8', '#ff6b6b'], speed: 105, wiggle: 1.8, value: 25, score: 265, behavior: 'cruise' },
  lighthouse: { id: 'lighthouse', shape: 'lighthouse', palette: ['#ef4444', '#ffffff', '#fde047'], speed: 84, wiggle: 1.6, value: 26, score: 275, behavior: 'bob' },
  island: { id: 'island', shape: 'island', palette: ['#f4d35e', '#2ec4b6', '#52b788'], speed: 78, wiggle: 1.4, value: 28, score: 295, behavior: 'cruise' },
  tiny_flag: { id: 'tiny_flag', shape: 'flag_obj', palette: ['#ef4444', '#fde047', '#38bdf8'], speed: 122, wiggle: 5.5, value: 24, score: 260, behavior: 'bob' },
  monaco_islet: { id: 'monaco_islet', shape: 'country_blob', palette: ['#ef4444', '#ffffff', '#fde047'], speed: 115, wiggle: 3.0, value: 28, score: 310, behavior: 'cruise' },
  vatican_npc: { id: 'vatican_npc', shape: 'vatican_obj', palette: ['#fde047', '#ffffff', '#f59e0b'], speed: 112, wiggle: 2.8, value: 30, score: 330, behavior: 'cruise' },
  italy_npc: { id: 'italy_npc', shape: 'italy_obj', palette: ['#22c55e', '#ffffff', '#ef4444'], speed: 136, wiggle: 3.5, value: 34, score: 375, behavior: 'hunter' },
  brazil_npc: { id: 'brazil_npc', shape: 'country_blob', palette: ['#22c55e', '#facc15', '#2563eb'], speed: 132, wiggle: 3.0, value: 38, score: 420, behavior: 'hunter' },
  canada_npc: { id: 'canada_npc', shape: 'country_blob', palette: ['#ef4444', '#ffffff', '#fb7185'], speed: 138, wiggle: 2.8, value: 40, score: 450, behavior: 'hunter' },
  russia_npc: { id: 'russia_npc', shape: 'russia_obj', palette: ['#ffffff', '#2563eb', '#ef4444'], speed: 140, wiggle: 2.5, value: 44, score: 500, behavior: 'hunter' },

  // --- Realm 7: Sky Breach & Cloud Kingdom ---
  seagull_npc: { id: 'seagull_npc', shape: 'seagull_obj', palette: ['#ffffff', '#94a3b8', '#f59e0b'], speed: 145, wiggle: 6.0, value: 26, score: 290, behavior: 'sky' },
  kite: { id: 'kite', shape: 'kite_obj', palette: ['#ff52d9', '#fde047', '#38f8ff'], speed: 132, wiggle: 5.5, value: 28, score: 310, behavior: 'sky' },
  hot_air_balloon: { id: 'hot_air_balloon', shape: 'balloon', palette: ['#ff595e', '#ffca3a', '#1982c4'], speed: 92, wiggle: 2.5, value: 30, score: 340, behavior: 'sky' },
  puff_cloud_npc: { id: 'puff_cloud_npc', shape: 'cloud_obj', palette: ['#ffffff', '#bae6fd', '#fde047'], speed: 105, wiggle: 2.2, value: 32, score: 360, behavior: 'sky' },
  biplane: { id: 'biplane', shape: 'plane_obj', palette: ['#ef4444', '#fde047', '#ffffff'], speed: 170, wiggle: 3.5, value: 34, score: 390, behavior: 'sky' },
  jumbo_jet: { id: 'jumbo_jet', shape: 'plane_obj', palette: ['#f8fafc', '#38bdf8', '#2563eb'], speed: 185, wiggle: 2.8, value: 38, score: 440, behavior: 'sky' },
  sky_castle: { id: 'sky_castle', shape: 'castle_obj', palette: ['#fef08a', '#c084fc', '#ffffff'], speed: 102, wiggle: 1.8, value: 40, score: 480, behavior: 'sky' },
  storm_dragon: { id: 'storm_dragon', shape: 'dragon', palette: ['#7b2cbf', '#ff9e00', '#48bfe3'], speed: 175, wiggle: 5.0, value: 42, score: 520, behavior: 'sky' },
  ufo: { id: 'ufo', shape: 'ufo', palette: ['#94a3b8', '#38f8ff', '#a855f7'], speed: 185, wiggle: 4.0, value: 42, score: 530, behavior: 'sky' },

  // --- Realm 8: Star Ocean & Planet Eaters ---
  satellite: { id: 'satellite', shape: 'satellite', palette: ['#e2e8f0', '#38bdf8', '#facc15'], speed: 120, wiggle: 2.0, value: 36, score: 460, behavior: 'drift' },
  rocket: { id: 'rocket', shape: 'rocket', palette: ['#ffffff', '#ff4d6d', '#38bdf8'], speed: 185, wiggle: 3.0, value: 38, score: 490, behavior: 'dart' },
  asteroid: { id: 'asteroid', shape: 'asteroid', palette: ['#a78bfa', '#6366f1', '#fde68a'], speed: 112, wiggle: 1.8, value: 40, score: 520, behavior: 'drift' },
  moon: { id: 'moon', shape: 'moon', palette: ['#e2e8f0', '#cbd5e1', '#fef08a'], speed: 96, wiggle: 1.4, value: 44, score: 580, behavior: 'cruise' },
  comet: { id: 'comet', shape: 'comet', palette: ['#38f8ff', '#a855f7', '#ffffff'], speed: 220, wiggle: 3.5, value: 46, score: 620, behavior: 'dart' },
  ringed_planet: { id: 'ringed_planet', shape: 'planet', palette: ['#fb923c', '#fde047', '#38bdf8'], speed: 128, wiggle: 1.6, value: 50, score: 700, behavior: 'hunter' },
  sun_star: { id: 'sun_star', shape: 'sun', palette: ['#ffbe0b', '#ff5400', '#fff3b0'], speed: 138, wiggle: 2.8, value: 56, score: 820, behavior: 'hunter' },
  red_giant: { id: 'red_giant', shape: 'sun', palette: ['#ff4d6d', '#9d0208', '#ffd166'], speed: 142, wiggle: 2.6, value: 60, score: 920, behavior: 'hunter' },

  // --- Realm 9: Black Hole to Multiverse ---
  nebula_cloud: { id: 'nebula_cloud', shape: 'nebula_obj', palette: ['#f472b6', '#c084fc', '#38f8ff'], speed: 108, wiggle: 2.2, value: 62, score: 980, behavior: 'drift' },
  pulsar_star: { id: 'pulsar_star', shape: 'pulsar_obj', palette: ['#38f8ff', '#ffffff', '#c084fc'], speed: 158, wiggle: 3.5, value: 66, score: 1100, behavior: 'dart' },
  galaxy: { id: 'galaxy', shape: 'galaxy', palette: ['#f472b6', '#38bdf8', '#fde047'], speed: 118, wiggle: 2.0, value: 74, score: 1350, behavior: 'cruise' },
  mini_blackhole: { id: 'mini_blackhole', shape: 'mini_bh_obj', palette: ['#ff9e3d', '#d946ef', '#fde047'], speed: 132, wiggle: 2.2, value: 82, score: 1650, behavior: 'hunter' },
  cosmic_filament: { id: 'cosmic_filament', shape: 'filament_obj', palette: ['#c084fc', '#38f8ff', '#fde047'], speed: 124, wiggle: 2.4, value: 90, score: 1900, behavior: 'cruise' },
  universe_orb: { id: 'universe_orb', shape: 'universe_obj', palette: ['#fde047', '#ff52d9', '#38f8ff'], speed: 115, wiggle: 2.0, value: 105, score: 2400, behavior: 'bob' },
};

export function getStageForSize(size) {
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (size >= STAGES[i].minSize) return STAGES[i];
  }
  return STAGES[0];
}

export function getStageProgress(size, stage) {
  const span = Math.max(1, stage.nextSize - stage.minSize);
  return Math.max(0, Math.min(1, (size - stage.minSize) / span));
}
