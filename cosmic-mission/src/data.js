/**
 * Cosmic Mission — Astronomical Catalog (20 richly illustrated bodies).
 * Pure DOM-free data module. Zero external runtime URLs.
 *
 * Every `funFact` is verified against an authoritative astronomy source
 * (NASA, ESA, or JPL) and written at a Grade-3 reading level (<= 22 words, zero jargon).
 *
 * Coordinates `posLandscape` and `posPortrait` are normalized [0..1] in the safe
 * inner stage area, organically arranged into 4 cosmic sectors:
 *   Inner Solar System -> Asteroid Belt -> Outer Solar System -> Deep Space
 */

export const SECTORS = [
  { id: 'inner', label: 'Inner System' },
  { id: 'belt', label: 'Asteroid Belt' },
  { id: 'outer', label: 'Outer System' },
  { id: 'deep', label: 'Deep Space' },
];

export const BODIES = [
  {
    id: 'sun',
    name: 'The Sun',
    shortName: 'Sun',
    category: 'Star',
    sector: 'inner',
    radiusScale: 1.24,
    accentColor: '#ffad33',
    posLandscape: { x: 0.09, y: 0.39 },
    // Portrait: 4 columns x 5 rows staggered organically
    posPortrait: { x: 0.14, y: 0.11 },
    clue: 'Find the glowing star at the center of our Solar System!',
    hint: 'Look for the biggest, brightest golden ball of fire!',
    funFact: 'The Sun is a giant star so big that one million Earths could fit inside it!', // Source: NASA Solar System Exploration (Sun Overview)
  },
  {
    id: 'mercury',
    name: 'Mercury',
    shortName: 'Mercury',
    category: 'Rocky Planet',
    sector: 'inner',
    radiusScale: 0.78,
    accentColor: '#b5afa6',
    posLandscape: { x: 0.11, y: 0.14 },
    posPortrait: { x: 0.38, y: 0.09 },
    clue: 'Find the smallest planet, zooming closest to the Sun!',
    hint: 'Look right near the Sun for a small gray cratered planet.',
    funFact: 'Mercury is the closest planet to the Sun and finishes a whole year in just 88 Earth days!', // Source: NASA Solar System Exploration (Mercury Facts)
  },
  {
    id: 'venus',
    name: 'Venus',
    shortName: 'Venus',
    category: 'Rocky Planet',
    sector: 'inner',
    radiusScale: 0.92,
    accentColor: '#f2b85c',
    posLandscape: { x: 0.10, y: 0.64 },
    posPortrait: { x: 0.62, y: 0.11 },
    clue: 'Scan the hottest planet wrapped in thick golden clouds!',
    hint: 'Look near the Sun for a glowing creamy yellow-orange planet.',
    funFact: 'Venus is our hottest planet because thick clouds trap heat like a giant cozy blanket!', // Source: NASA Solar System Exploration (Venus Overview)
  },
  {
    id: 'earth',
    name: 'Earth',
    shortName: 'Earth',
    category: 'Rocky Planet',
    sector: 'inner',
    radiusScale: 0.98,
    accentColor: '#4eb8ff',
    posLandscape: { x: 0.11, y: 0.86 },
    posPortrait: { x: 0.86, y: 0.10 },
    clue: 'Visit our blue-and-green home planet filled with oceans and life!',
    hint: 'Look for blue seas, green land, and swirling white clouds.',
    funFact: 'Earth is the only known planet with liquid oceans on its surface and living things everywhere!', // Source: NASA Solar System Exploration (Earth Overview)
  },
  {
    id: 'moon',
    name: 'The Moon',
    shortName: 'Moon',
    category: 'Moon',
    sector: 'inner',
    radiusScale: 0.74,
    accentColor: '#d7dce5',
    posLandscape: { x: 0.29, y: 0.86 },
    posPortrait: { x: 0.86, y: 0.29 },
    clue: "Find Earth's bright rocky neighbor covered in round craters!",
    hint: 'Look right near Earth for a bright silver-gray moon.',
    funFact: 'Astronauts walked on the Moon in 1969, and their dusty footprints are still there today!', // Source: NASA Solar System Exploration (Earth's Moon)
  },
  {
    id: 'mars',
    name: 'Mars',
    shortName: 'Mars',
    category: 'Rocky Planet',
    sector: 'inner',
    radiusScale: 0.88,
    accentColor: '#e86843',
    posLandscape: { x: 0.28, y: 0.61 },
    posPortrait: { x: 0.62, y: 0.31 },
    clue: 'Scan the rusty Red Planet where robot rovers explore!',
    hint: 'Look in the Inner System for a bright rusty-red planet.',
    funFact: 'Mars looks red from rusty iron dust and holds the tallest volcano in our Solar System!', // Source: NASA Solar System Exploration (Mars Facts)
  },
  {
    id: 'ceres',
    name: 'Ceres',
    shortName: 'Ceres',
    category: 'Dwarf Planet',
    sector: 'belt',
    radiusScale: 0.78,
    accentColor: '#a6b0bf',
    posLandscape: { x: 0.30, y: 0.37 },
    posPortrait: { x: 0.38, y: 0.29 },
    clue: 'Find the biggest round world living inside the Asteroid Belt!',
    hint: 'Look in the rocky Asteroid Belt for a small round gray world.',
    funFact: 'Ceres is a dwarf planet in the Asteroid Belt with bright salty spots inside its craters!', // Source: NASA Dawn Mission / NASA Science (Ceres)
  },
  {
    id: 'vesta',
    name: 'Vesta',
    shortName: 'Vesta',
    category: 'Asteroid Belt',
    sector: 'belt',
    radiusScale: 0.84,
    accentColor: '#c9b39c',
    posLandscape: { x: 0.28, y: 0.14 },
    posPortrait: { x: 0.14, y: 0.30 },
    clue: 'Scan the lumpy giant rock tumbling in the Asteroid Belt!',
    hint: 'Look for a bumpy potato-shaped space rock ringed by tiny pebbles.',
    funFact: 'Vesta is one of the largest asteroids and has a mountain taller than Mount Everest!', // Source: NASA Dawn Mission / JPL (Vesta Overview)
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    shortName: 'Jupiter',
    category: 'Gas Giant',
    sector: 'outer',
    radiusScale: 1.18,
    accentColor: '#e6a56c',
    posLandscape: { x: 0.49, y: 0.39 },
    posPortrait: { x: 0.15, y: 0.50 },
    clue: 'Find the biggest planet with a giant swirling Red Spot!',
    hint: 'Look for a huge striped planet with an orange-red oval storm.',
    funFact: 'Jupiter is our largest planet, and its Great Red Spot is a storm bigger than Earth!', // Source: NASA Solar System Exploration (Jupiter Facts)
  },
  {
    id: 'europa',
    name: 'Europa',
    shortName: 'Europa',
    category: 'Icy Moon',
    sector: 'outer',
    radiusScale: 0.76,
    accentColor: '#9cd8f5',
    posLandscape: { x: 0.50, y: 0.14 },
    posPortrait: { x: 0.39, y: 0.49 },
    clue: 'Scan the icy moon hiding a deep ocean under its crust!',
    hint: 'Look right near Jupiter for a pale icy moon with reddish cracks.',
    funFact: 'Europa is covered in smooth ice with a huge salty ocean hiding deep underneath!', // Source: NASA Europa Clipper / Solar System Exploration
  },
  {
    id: 'saturn',
    name: 'Saturn',
    shortName: 'Saturn',
    category: 'Gas Giant',
    sector: 'outer',
    radiusScale: 1.08,
    accentColor: '#f5d487',
    posLandscape: { x: 0.50, y: 0.65 },
    posPortrait: { x: 0.63, y: 0.51 },
    clue: 'Find the famous ringed gas giant shining pale gold!',
    hint: 'Look in the Outer System for wide dazzling golden-white rings!',
    funFact: "Saturn's dazzling rings are made of billions of icy chunks and dusty rocks spinning in space!", // Source: NASA Solar System Exploration (Saturn Overview)
  },
  {
    id: 'titan',
    name: 'Titan',
    shortName: 'Titan',
    category: 'Moon',
    sector: 'outer',
    radiusScale: 0.78,
    accentColor: '#f2a944',
    posLandscape: { x: 0.49, y: 0.87 },
    posPortrait: { x: 0.86, y: 0.49 },
    clue: "Visit Saturn's hazy orange moon with lakes and thick air!",
    hint: 'Look near Saturn for a glowing golden-orange misty moon.',
    funFact: "Titan is Saturn's biggest moon and has thick orange clouds plus cold liquid rivers and lakes!", // Source: NASA Solar System Exploration (Titan)
  },
  {
    id: 'uranus',
    name: 'Uranus',
    shortName: 'Uranus',
    category: 'Ice Giant',
    sector: 'outer',
    radiusScale: 0.94,
    accentColor: '#7be3ee',
    posLandscape: { x: 0.70, y: 0.15 },
    posPortrait: { x: 0.14, y: 0.70 },
    clue: 'Scan the pale icy-blue planet that spins sideways on its side!',
    hint: 'Look in the Outer System for a light aqua planet with a tilted ring.',
    funFact: 'Uranus is tilted almost completely sideways, so it rolls around the Sun like a spinning ball!', // Source: NASA Solar System Exploration (Uranus Facts)
  },
  {
    id: 'neptune',
    name: 'Neptune',
    shortName: 'Neptune',
    category: 'Ice Giant',
    sector: 'outer',
    radiusScale: 0.94,
    accentColor: '#4c7dff',
    posLandscape: { x: 0.71, y: 0.40 },
    posPortrait: { x: 0.38, y: 0.69 },
    clue: 'Find the deep-blue windy planet farthest from the Sun!',
    hint: 'Look for a bright cobalt-blue planet with wispy white clouds.',
    funFact: 'Neptune is a freezing dark-blue planet where super-fast winds blow faster than any jet plane!', // Source: NASA Solar System Exploration (Neptune Facts)
  },
  {
    id: 'pluto',
    name: 'Pluto',
    shortName: 'Pluto',
    category: 'Dwarf Planet',
    sector: 'deep',
    radiusScale: 0.78,
    accentColor: '#e6c9b8',
    posLandscape: { x: 0.69, y: 0.65 },
    posPortrait: { x: 0.62, y: 0.71 },
    clue: 'Visit the icy dwarf planet with a bright snowy heart!',
    hint: 'Look beyond Neptune for a small tan-and-frost world with a heart.',
    funFact: 'Pluto is an icy dwarf planet with a huge bright glacier shaped like a giant heart!', // Source: NASA New Horizons (Pluto)
  },
  {
    id: 'halleys-comet',
    name: "Halley's Comet",
    shortName: "Halley's",
    category: 'Comet',
    sector: 'deep',
    radiusScale: 0.90,
    accentColor: '#7cf0ff',
    posLandscape: { x: 0.71, y: 0.87 },
    posPortrait: { x: 0.86, y: 0.69 },
    clue: 'Catch the famous icy snowball zooming with a bright glowing tail!',
    hint: 'Look for a bright icy head trailing a long sweeping blue-white tail.',
    funFact: "Halley's Comet is a giant icy snowball that swings past Earth about once every 76 years!", // Source: NASA Solar System Exploration (1P/Halley)
  },
  {
    id: 'orion-nebula',
    name: 'Orion Nebula',
    shortName: 'Orion',
    category: 'Nebula',
    sector: 'deep',
    radiusScale: 1.06,
    accentColor: '#ff70c8',
    posLandscape: { x: 0.90, y: 0.15 },
    posPortrait: { x: 0.14, y: 0.88 },
    clue: 'Visit the glowing pink-and-purple star nursery where baby stars form!',
    hint: 'Look in Deep Space for a bright magenta cloud sparkling with young stars.',
    funFact: 'The Orion Nebula is a glowing cloud of gas and dust where thousands of new stars are born!', // Source: NASA Hubble / ESA (Orion Nebula)
  },
  {
    id: 'crab-nebula',
    name: 'Crab Nebula',
    shortName: 'Crab',
    category: 'Nebula',
    sector: 'deep',
    radiusScale: 1.00,
    accentColor: '#48e6c6',
    posLandscape: { x: 0.91, y: 0.40 },
    posPortrait: { x: 0.38, y: 0.87 },
    clue: 'Scan the glowing cloud left behind by an exploding star!',
    hint: 'Look in Deep Space for a teal-and-orange web of tangled glowing gas.',
    funFact: 'The Crab Nebula is a glowing cloud from a huge star explosion people saw in 1054!', // Source: NASA Hubble / Chandra (Crab Nebula)
  },
  {
    id: 'black-hole',
    name: 'Black Hole',
    shortName: 'Black Hole',
    category: 'Black Hole',
    sector: 'deep',
    radiusScale: 1.02,
    accentColor: '#ff9436',
    posLandscape: { x: 0.90, y: 0.64 },
    posPortrait: { x: 0.62, y: 0.89 },
    clue: 'Find the dark gravity giant ringed by swirling golden light!',
    hint: 'Look in Deep Space for a pitch-black circle inside a fiery glowing ring.',
    funFact: 'A black hole has gravity so strong that not even beams of light can escape it!', // Source: NASA Science (Black Holes Overview)
  },
  {
    id: 'andromeda-galaxy',
    name: 'Andromeda Galaxy',
    shortName: 'Andromeda',
    category: 'Galaxy',
    sector: 'deep',
    radiusScale: 1.04,
    accentColor: '#b794ff',
    posLandscape: { x: 0.90, y: 0.86 },
    posPortrait: { x: 0.86, y: 0.88 },
    clue: 'Visit our giant spiral neighbor holding a trillion shining stars!',
    hint: 'Look for a tilted swirling violet-and-gold spiral of stars.',
    funFact: 'Andromeda is the nearest big spiral galaxy to ours, packed with about one trillion stars!', // Source: NASA / ESA Hubble (Andromeda Galaxy M31)
  },
];

export const BODY_BY_ID = Object.fromEntries(BODIES.map((b) => [b.id, b]));
