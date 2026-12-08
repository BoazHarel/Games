(function () {
  const NEMO = globalThis.NEMO = globalThis.NEMO || {};

  const CAST = [
    { id: 'nemo', name: 'Nemo', who: 'nemo', line: "Hi! I'm Nemo! Watch my lucky fin!" },
    { id: 'dory', name: 'Dory', who: 'dory', line: "Hi! I'm Dory! Just keep swimming, swimming, swimming!" },
    { id: 'marlin', name: 'Marlin', who: 'marlin', line: "Have fun, Nemo! Daddy loves you!" },
    { id: 'bruce', name: 'Bruce', who: 'bruce', line: "G'day! I'm Bruce! Fish are friends, not food!" },
    { id: 'crush', name: 'Crush', who: 'crush', line: "Righteous! Totally awesome, little dude!" },
    { id: 'squirt', name: 'Squirt', who: 'squirt', line: "Coo-coo-kachoo! Watch me flip!" },
    { id: 'pearl', name: 'Pearl', who: 'friend', line: "Teehee! Aww, you made me ink!" },
    { id: 'bubbles', name: 'Bubbles', who: 'friend', line: "Bubbles! Bubbles! My bubbles!" }
  ];

  const SCENES = [
    {
      index: 0,
      id: 'reef',
      num: 1,
      title: "Coral Reef Home",
      icon: "🪸",
      theme: 'reef',
      cardColors: ['#1ec9e8', '#0a6f9c'],
      hasDory: false,
      hasSharkChase: false,
      introLine: {
        text: "First day of school, Nemo! Find your reef friends and meet Mr. Ray!",
        who: 'marlin'
      },
      friendsMeta: [
        { id: 'pearl', name: "Pearl", kind: 'pearl', line: "Teehee! Aww, you made me ink!", who: 'friend' },
        { id: 'tad', name: "Tad", kind: 'tad', line: "You found me, Nemo! Let's swim to Mr. Ray!", who: 'friend' },
        { id: 'sheldon', name: "Sheldon", kind: 'sheldon', line: "Achoo! Hooray! I'm H2O-intolerant, haha!", who: 'friend' }
      ]
    },
    {
      index: 1,
      id: 'jelly',
      num: 2,
      title: "Jellyfish Bounce",
      icon: "🪼",
      theme: 'jelly',
      cardColors: ['#2a82e4', '#6d2ca8'],
      hasDory: true,
      hasSharkChase: false,
      introLine: {
        text: "Whoa! Look at all the pink squishies! Let's bounce on top!",
        who: 'nemo'
      },
      friendsMeta: [
        { id: 'squishy', name: "Squishy", kind: 'squishy', line: "Boing! I shall call him Squishy and he shall be mine!", who: 'friend' },
        { id: 'moonfish', name: "Moonfish", kind: 'moonfish', line: "Follow the pink jelly tops, little fish!", who: 'friend' },
        { id: 'goggles', name: "Diver Mask", kind: 'goggles', line: "Ooh, shiny goggles! P. Sherman, 42 Wallaby Way!", who: 'dory' }
      ]
    },
    {
      index: 2,
      id: 'sharks',
      num: 3,
      title: "Shark Chase!",
      icon: "🦈",
      theme: 'sharks',
      cardColors: ['#0d3b5c', '#06192c'],
      hasDory: true,
      hasSharkChase: true,
      introLine: {
        text: "Ooh, a spooky sunken submarine! Stay close, Nemo!",
        who: 'dory'
      },
      friendsMeta: [
        { id: 'anchor', name: "Anchor", kind: 'anchor', line: "Swim through the bubble rings, little fella!", who: 'friend' },
        { id: 'chum', name: "Chum", kind: 'chum', line: "Keep going! Fish are friends!", who: 'friend' },
        { id: 'moonfish_arrow', name: "Arrow Fish", kind: 'moonfish', line: "This way to the coral arch! Almost safe!", who: 'friend' }
      ]
    },
    {
      index: 3,
      id: 'eac',
      num: 4,
      title: "Turtle Coaster",
      icon: "🐢",
      theme: 'eac',
      cardColors: ['#0fc7a0', '#06666e'],
      hasDory: true,
      hasSharkChase: false,
      introLine: {
        text: "Righteous! Jump into the green turtle stream, little dude!",
        who: 'crush'
      },
      friendsMeta: [
        { id: 'squirt', name: "Squirt", kind: 'squirt', line: "Coo-coo-kachoo! Let's ride together!", who: 'squirt' },
        { id: 'shelly', name: "Shelly", kind: 'shelly', line: "Wheee! Surf's up, little dude!", who: 'friend' },
        { id: 'flip', name: "Flip", kind: 'flip', line: "Awesome flip! Race you down the stream!", who: 'friend' }
      ]
    },
    {
      index: 4,
      id: 'tank',
      num: 5,
      title: "Volcano & Dad!",
      icon: "🌋",
      theme: 'tank',
      cardColors: ['#3bc9db', '#5c3c92'],
      hasDory: true,
      hasSharkChase: false,
      introLine: {
        text: "Bubble volcano time! Let's bounce out and swim home to Dad!",
        who: 'nemo'
      },
      friendsMeta: [
        { id: 'bubbles', name: "Bubbles", kind: 'bubbles', line: "My bubbles! Ride them up the volcano!", who: 'friend' },
        { id: 'bloat', name: "Bloat", kind: 'bloat', line: "Bounce on my belly! Wheee!", who: 'friend' },
        { id: 'peach', name: "Peach", kind: 'peach', line: "Swim to the volcano, Nemo! You can do it!", who: 'friend' }
      ]
    }
  ];

  function makeGroundFn(base, amp1, freq1, phase1, amp2, freq2, phase2) {
    return function groundY(x) {
      const sx = Number.isFinite(x) ? x : 0;
      const y = base + amp1 * Math.sin(sx * freq1 + phase1) + amp2 * Math.cos(sx * freq2 + phase2);
      return Math.max(618, Math.min(668, y));
    };
  }

  function makePearl(x, y, idx) {
    return {
      x: Math.round(x),
      y: Math.round(y),
      r: 20,
      colorIndex: idx % 5,
      taken: false,
      phase: (idx * 0.65) % (Math.PI * 2)
    };
  }

  function addPearlArc(pearls, x0, y0, x1, y1, peakLift, count) {
    const startIdx = pearls.length;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * peakLift;
      pearls.push(makePearl(x, y, startIdx + i));
    }
  }

  function addPearlLine(pearls, x0, y0, x1, y1, count) {
    addPearlArc(pearls, x0, y0, x1, y1, 0, count);
  }

  function addPearlSpline(pearls, points, count) {
    const startIdx = pearls.length;
    if (points.length < 2) return;
    for (let i = 0; i < count; i++) {
      const u = (i / Math.max(1, count - 1)) * (points.length - 1);
      const seg = Math.min(points.length - 2, Math.floor(u));
      const t = u - seg;
      const p0 = points[seg];
      const p1 = points[seg + 1];
      const x = p0.x + (p1.x - p0.x) * t;
      const y = p0.y + (p1.y - p0.y) * t;
      pearls.push(makePearl(x, y, startIdx + i));
    }
  }

  function makeFriends(meta, placements) {
    return meta.friendsMeta.map((fm, i) => {
      const p = placements[i];
      return {
        id: fm.id,
        name: fm.name,
        kind: fm.kind,
        hideKind: p.hideKind,
        x: p.x,
        y: p.y,
        found: false,
        findRadius: 95,
        line: fm.line,
        who: fm.who,
        follow: p.follow
      };
    });
  }

  function buildReef(meta) {
    const width = 3800;
    const groundY = makeGroundFn(644, 13, 0.0055, 0.2, 8, 0.011, 0.9);
    const platforms = [
      { x: 340, y: 500, w: 230, style: 'coral', color: '#ff7b72' },
      { x: 640, y: 420, w: 240, style: 'staghorn', color: '#ffb347' },
      { x: 960, y: 340, w: 260, style: 'coral', color: '#ff6f91' },
      { x: 1290, y: 465, w: 230, style: 'pebble', color: '#f7b267' },
      { x: 1580, y: 380, w: 240, style: 'coral', color: '#ff85a1' },
      { x: 1890, y: 300, w: 240, style: 'staghorn', color: '#ffa07a' },
      { x: 2040, y: 495, w: 260, style: 'coral', color: '#ff758f' },
      { x: 2390, y: 410, w: 240, style: 'pebble', color: '#ffd166' },
      { x: 2700, y: 330, w: 240, style: 'staghorn', color: '#ff6b6b' },
      { x: 2950, y: 485, w: 280, style: 'coral', color: '#ff8fab' },
      { x: 3260, y: 400, w: 220, style: 'coral', color: '#ffb703' }
    ];

    const pearls = [];
    addPearlArc(pearls, 260, 440, 520, 440, 65, 4);
    addPearlArc(pearls, 660, 365, 860, 310, 50, 4);
    addPearlLine(pearls, 990, 290, 1180, 290, 3);
    addPearlArc(pearls, 1320, 415, 1520, 355, 55, 4);
    addPearlArc(pearls, 1620, 325, 1980, 245, 65, 4);
    addPearlArc(pearls, 2120, 440, 2360, 370, 55, 3);
    addPearlArc(pearls, 2500, 355, 2820, 275, 65, 4);
    addPearlArc(pearls, 2980, 430, 3220, 365, 55, 3);
    addPearlArc(pearls, 3280, 345, 3490, 390, 55, 3);

    const chests = [
      { x: 1120, y: 340 - 18, kind: 'clam', opened: false },
      { x: 1460, y: groundY(1460) - 18, kind: 'chest', opened: false },
      { x: 2310, y: groundY(2310) - 18, kind: 'clam', opened: false },
      { x: 3150, y: 485 - 18, kind: 'chest', opened: false }
    ];

    const friends = makeFriends(meta, [
      { hideKind: 'clam', x: 1010, y: 300, follow: true },
      { hideKind: 'kelp', x: 2130, y: 450, follow: true },
      { hideKind: 'sponge', x: 3030, y: 440, follow: true }
    ]);

    const bouncers = [560, 1230, 1820, 2640, 3210].map((x, i) => ({
      x,
      y: Math.round(groundY(x) - 34),
      r: 48,
      kind: 'sponge',
      squash: 0,
      phase: i * 1.1
    }));

    const geysers = [
      { x: 880, y: Math.round(groundY(880)), w: 74, topY: 250, power: 520, phase: 0 },
      { x: 1750, y: Math.round(groundY(1750)), w: 74, topY: 220, power: 520, phase: 1.7 },
      { x: 2870, y: Math.round(groundY(2870)), w: 74, topY: 240, power: 520, phase: 3.2 }
    ];

    const rings = [
      { x: 760, y: 305, r: 54, cooldown: 0 },
      { x: 1470, y: 335, r: 54, cooldown: 0 },
      { x: 2300, y: 300, r: 54, cooldown: 0 },
      { x: 3350, y: 315, r: 54, cooldown: 0 }
    ];

    const props = [
      { x: 120, y: Math.round(groundY(120)), kind: 'home_anemone', scale: 1.15 },
      { x: 450, y: Math.round(groundY(450)), kind: 'anemone', scale: 0.95 },
      { x: 720, y: Math.round(groundY(720)), kind: 'kelp_tall', scale: 1.0 },
      { x: 1180, y: Math.round(groundY(1180)), kind: 'anemone', scale: 1.05 },
      { x: 1620, y: Math.round(groundY(1620)), kind: 'kelp_tall', scale: 1.1 },
      { x: 2110, y: Math.round(groundY(2110)), kind: 'kelp_tall', scale: 1.05 },
      { x: 2550, y: Math.round(groundY(2550)), kind: 'anemone', scale: 1.0 },
      { x: 2980, y: Math.round(groundY(2980)), kind: 'kelp_tall', scale: 1.1 },
      { x: 3420, y: Math.round(groundY(3420)), kind: 'anemone', scale: 1.0 }
    ];

    return {
      index: meta.index,
      id: meta.id,
      title: meta.title,
      theme: meta.theme,
      width,
      height: 720,
      surfaceY: 75,
      spawn: { x: 160, y: 450 },
      hasDory: meta.hasDory,
      doryJoinX: null,
      groundY,
      platforms,
      pearls,
      chests,
      friends,
      bouncers,
      geysers,
      rings,
      currents: [],
      props,
      sharkScript: null,
      volcanoScript: null,
      goal: { x: width - 240, y: 430, kind: 'mrray', radius: 135 }
    };
  }

  function buildJelly(meta) {
    const width = 4000;
    const groundY = makeGroundFn(642, 15, 0.0048, 0.7, 9, 0.0105, 0.3);
    const platforms = [
      { x: 230, y: 505, w: 230, style: 'coral', color: '#e066ff' },
      { x: 920, y: 435, w: 230, style: 'rock', color: '#9d4edd' },
      { x: 1360, y: 515, w: 220, style: 'coral', color: '#ff70a6' },
      { x: 1840, y: 425, w: 230, style: 'rock', color: '#7b2cbf' },
      { x: 2150, y: 375, w: 220, style: 'coral', color: '#ff9770' },
      { x: 2630, y: 500, w: 230, style: 'rock', color: '#9d4edd' },
      { x: 3110, y: 530, w: 250, style: 'coral', color: '#ff70a6' },
      { x: 3480, y: 450, w: 220, style: 'coral', color: '#c77dff' }
    ];

    // 22 giant pink jellyfish arranged in playful bouncing steps
    const jellyCoords = [
      [480, 505], [610, 435], [740, 365], [870, 305],
      [1120, 485], [1255, 415], [1490, 370], [1630, 310], [1765, 365],
      [2010, 485], [2145, 540], [2310, 455], [2445, 380], [2580, 315],
      [2785, 385], [2925, 325], [3060, 395], [3210, 465],
      [3345, 390], [3470, 325], [3600, 385], [3670, 515]
    ];
    const bouncers = jellyCoords.map(([x, y], i) => ({
      x,
      y,
      r: 48,
      kind: 'jelly',
      squash: 0,
      phase: i * 0.55
    }));

    const pearls = [];
    addPearlArc(pearls, 480, 430, 870, 230, 55, 5);
    addPearlArc(pearls, 1120, 410, 1630, 235, 65, 5);
    addPearlArc(pearls, 1880, 365, 2240, 315, 55, 4);
    addPearlArc(pearls, 2310, 380, 2600, 240, 55, 4);
    addPearlArc(pearls, 2785, 310, 3100, 290, 60, 4);
    addPearlArc(pearls, 3210, 390, 3600, 310, 65, 5);
    addPearlLine(pearls, 1380, 465, 1540, 465, 3);
    addPearlLine(pearls, 2660, 450, 2820, 450, 3);

    const chests = [
      { x: 1020, y: 435 - 18, kind: 'clam', opened: false },
      { x: 1470, y: 515 - 18, kind: 'chest', opened: false },
      { x: 2740, y: 500 - 18, kind: 'clam', opened: false },
      { x: 3560, y: 450 - 18, kind: 'chest', opened: false }
    ];

    const friends = makeFriends(meta, [
      { hideKind: 'kelp', x: 990, y: 390, follow: true },
      { hideKind: 'eddy', x: 2210, y: 330, follow: false },
      { hideKind: 'clam', x: 3200, y: 490, follow: false }
    ]);

    const geysers = [
      { x: 1060, y: Math.round(groundY(1060)), w: 74, topY: 240, power: 520, phase: 0.4 },
      { x: 2050, y: Math.round(groundY(2050)), w: 74, topY: 230, power: 520, phase: 2.0 },
      { x: 2980, y: Math.round(groundY(2980)), w: 74, topY: 220, power: 520, phase: 3.6 }
    ];

    const rings = [
      { x: 820, y: 235, r: 54, cooldown: 0 },
      { x: 1690, y: 255, r: 54, cooldown: 0 },
      { x: 2520, y: 250, r: 54, cooldown: 0 },
      { x: 3420, y: 260, r: 54, cooldown: 0 }
    ];

    const props = [
      { x: 190, y: Math.round(groundY(190)), kind: 'kelp_tall', scale: 1.1 },
      { x: 660, y: Math.round(groundY(660)), kind: 'anemone', scale: 1.05 },
      { x: 1180, y: Math.round(groundY(1180)), kind: 'kelp_tall', scale: 1.2 },
      { x: 1710, y: Math.round(groundY(1710)), kind: 'anemone', scale: 1.0 },
      { x: 2260, y: Math.round(groundY(2260)), kind: 'kelp_tall', scale: 1.15 },
      { x: 2840, y: Math.round(groundY(2840)), kind: 'anemone', scale: 1.1 },
      { x: 3310, y: Math.round(groundY(3310)), kind: 'kelp_tall', scale: 1.15 }
    ];

    return {
      index: meta.index,
      id: meta.id,
      title: meta.title,
      theme: meta.theme,
      width,
      height: 720,
      surfaceY: 75,
      spawn: { x: 160, y: 450 },
      hasDory: meta.hasDory,
      doryJoinX: 280,
      groundY,
      platforms,
      pearls,
      chests,
      friends,
      bouncers,
      geysers,
      rings,
      currents: [],
      props,
      sharkScript: null,
      volcanoScript: null,
      goal: { x: width - 240, y: 430, kind: 'kelp_gate', radius: 135 }
    };
  }

  function buildSharks(meta) {
    const width = 4300;
    const groundY = makeGroundFn(644, 12, 0.0052, 1.4, 8, 0.0115, 0.8);
    const platforms = [
      { x: 460, y: 500, w: 240, style: 'deck', color: '#5c6b73' },
      { x: 840, y: 440, w: 220, style: 'deck', color: '#4a5759' },
      { x: 1220, y: 515, w: 240, style: 'rock', color: '#3d5a80' },
      { x: 1600, y: 450, w: 220, style: 'deck', color: '#5c6b73' },
      { x: 1960, y: 510, w: 240, style: 'rock', color: '#3d5a80' },
      { x: 2310, y: 440, w: 240, style: 'deck', color: '#4a5759' },
      { x: 2700, y: 505, w: 230, style: 'rock', color: '#3d5a80' },
      { x: 3060, y: 435, w: 220, style: 'deck', color: '#5c6b73' },
      { x: 3390, y: 485, w: 250, style: 'rock', color: '#3d5a80' },
      { x: 3740, y: 510, w: 220, style: 'coral', color: '#ff8fab' }
    ];

    // 12 generous boost rings spaced ~280 units along the escape path
    const ringPoints = [
      [650, 360],
      [930, 320],
      [1210, 365],
      [1490, 325],
      [1770, 355],
      [2050, 320],
      [2330, 345],
      [2610, 315],
      [2890, 350],
      [3170, 310],
      [3450, 345],
      [3700, 385]
    ];
    const rings = ringPoints.map(([x, y]) => ({ x, y, r: 54, cooldown: 0 }));

    // 5 mine_float bouncers + 3 sponges
    const bouncers = [
      { x: 780, y: 485, r: 48, kind: 'mine_float', squash: 0, phase: 0.2 },
      { x: 1360, y: 465, r: 48, kind: 'sponge', squash: 0, phase: 0.8 },
      { x: 1640, y: 495, r: 48, kind: 'mine_float', squash: 0, phase: 1.5 },
      { x: 2180, y: 485, r: 48, kind: 'mine_float', squash: 0, phase: 2.1 },
      { x: 2510, y: Math.round(groundY(2510) - 34), r: 48, kind: 'sponge', squash: 0, phase: 2.7 },
      { x: 2840, y: 470, r: 48, kind: 'mine_float', squash: 0, phase: 3.3 },
      { x: 3290, y: 480, r: 48, kind: 'mine_float', squash: 0, phase: 3.9 },
      { x: 3610, y: Math.round(groundY(3610) - 34), r: 48, kind: 'sponge', squash: 0, phase: 4.5 }
    ];

    const pearls = [];
    for (let i = 0; i < ringPoints.length - 1; i++) {
      const [x0, y0] = ringPoints[i];
      const [x1, y1] = ringPoints[i + 1];
      addPearlArc(pearls, x0 + 45, y0, x1 - 45, y1, 24, 3);
    }

    const chests = [
      { x: 560, y: 500 - 18, kind: 'chest', opened: false },
      { x: 1700, y: 450 - 18, kind: 'clam', opened: false },
      { x: 2790, y: 505 - 18, kind: 'chest', opened: false },
      { x: 3820, y: 510 - 18, kind: 'clam', opened: false }
    ];

    const friends = makeFriends(meta, [
      { hideKind: 'porthole', x: 1080, y: 365, follow: false },
      { hideKind: 'porthole', x: 2360, y: 380, follow: false },
      { hideKind: 'eddy', x: 3440, y: 395, follow: false }
    ]);

    const geysers = [
      { x: 1350, y: Math.round(groundY(1350)), w: 74, topY: 250, power: 520, phase: 0.3 },
      { x: 2480, y: Math.round(groundY(2480)), w: 74, topY: 240, power: 520, phase: 1.9 },
      { x: 3320, y: Math.round(groundY(3320)), w: 74, topY: 240, power: 520, phase: 3.4 }
    ];

    const props = [
      { x: 360, y: Math.round(groundY(360)), kind: 'sub_wreck', scale: 1.25 },
      { x: 960, y: Math.round(groundY(960)), kind: 'kelp_tall', scale: 1.1 },
      { x: 1520, y: Math.round(groundY(1520)), kind: 'kelp_tall', scale: 1.15 },
      { x: 2100, y: Math.round(groundY(2100)), kind: 'kelp_tall', scale: 1.1 },
      { x: 2950, y: Math.round(groundY(2950)), kind: 'kelp_tall', scale: 1.2 },
      { x: 3920, y: Math.round(groundY(3920)), kind: 'coral_arch', scale: 1.25 }
    ];

    return {
      index: meta.index,
      id: meta.id,
      title: meta.title,
      theme: meta.theme,
      width,
      height: 720,
      surfaceY: 75,
      spawn: { x: 160, y: 450 },
      hasDory: meta.hasDory,
      doryJoinX: 0,
      groundY,
      platforms,
      pearls,
      chests,
      friends,
      bouncers,
      geysers,
      rings,
      currents: [],
      props,
      sharkScript: { triggerX: 400, archX: 3920, minGap: 145, idealGap: 250, maxGap: 355 },
      volcanoScript: null,
      goal: { x: 4100, y: 430, kind: 'sunny_arch', radius: 135 }
    };
  }

  function buildEac(meta) {
    const width = 4200;
    const groundY = makeGroundFn(645, 14, 0.0045, 2.1, 7, 0.0095, 1.2);
    const platforms = [
      { x: 260, y: 500, w: 220, style: 'coral', color: '#2ec4b6' },
      { x: 740, y: 525, w: 230, style: 'rock', color: '#38a3a5' },
      { x: 1440, y: 495, w: 240, style: 'coral', color: '#57cc99' },
      { x: 1960, y: 525, w: 230, style: 'rock', color: '#38a3a5' },
      { x: 2660, y: 490, w: 240, style: 'coral', color: '#2ec4b6' },
      { x: 3180, y: 520, w: 230, style: 'rock', color: '#57cc99' },
      { x: 3600, y: 470, w: 240, style: 'coral', color: '#80ed99' }
    ];

    const current1 = [
      { x: 320, y: 390 },
      { x: 560, y: 300 },
      { x: 820, y: 380 },
      { x: 1080, y: 280 },
      { x: 1340, y: 360 },
      { x: 1520, y: 320 }
    ];
    const current2 = [
      { x: 1620, y: 350 },
      { x: 1880, y: 260 },
      { x: 2140, y: 375 },
      { x: 2400, y: 270 },
      { x: 2660, y: 365 },
      { x: 2820, y: 320 }
    ];
    const current3 = [
      { x: 2920, y: 350 },
      { x: 3160, y: 260 },
      { x: 3420, y: 370 },
      { x: 3660, y: 285 },
      { x: 3850, y: 380 }
    ];
    const currents = [
      { points: current1, radius: 74 },
      { points: current2, radius: 74 },
      { points: current3, radius: 74 }
    ];

    const pearls = [];
    addPearlSpline(pearls, current1, 12);
    addPearlSpline(pearls, current2, 12);
    addPearlSpline(pearls, current3, 10);

    const chests = [
      { x: 830, y: 525 - 18, kind: 'clam', opened: false },
      { x: 1550, y: 495 - 18, kind: 'chest', opened: false },
      { x: 2760, y: 490 - 18, kind: 'clam', opened: false },
      { x: 3280, y: 520 - 18, kind: 'chest', opened: false }
    ];

    const friends = makeFriends(meta, [
      { hideKind: 'eddy', x: 1060, y: 310, follow: true },
      { hideKind: 'kelp', x: 2300, y: 360, follow: true },
      { hideKind: 'clam', x: 3380, y: 320, follow: true }
    ]);

    const bouncers = [580, 1550, 2120, 2850, 3520].map((x, i) => ({
      x,
      y: Math.round(groundY(x) - 34),
      r: 48,
      kind: 'sponge',
      squash: 0,
      phase: i * 1.2
    }));

    const geysers = [
      { x: 380, y: Math.round(groundY(380)), w: 74, topY: 260, power: 520, phase: 0.2 },
      { x: 1560, y: Math.round(groundY(1560)), w: 74, topY: 240, power: 520, phase: 1.8 },
      { x: 2860, y: Math.round(groundY(2860)), w: 74, topY: 250, power: 520, phase: 3.1 }
    ];

    const rings = [
      { x: 560, y: 295, r: 54, cooldown: 0 },
      { x: 1080, y: 275, r: 54, cooldown: 0 },
      { x: 1880, y: 255, r: 54, cooldown: 0 },
      { x: 2400, y: 265, r: 54, cooldown: 0 },
      { x: 3160, y: 255, r: 54, cooldown: 0 }
    ];

    const props = [
      { x: 290, y: 370, kind: 'crush_guide', scale: 1.0 },
      { x: 920, y: Math.round(groundY(920)), kind: 'kelp_tall', scale: 1.15 },
      { x: 1620, y: 340, kind: 'crush_guide', scale: 1.0 },
      { x: 2220, y: Math.round(groundY(2220)), kind: 'kelp_tall', scale: 1.2 },
      { x: 2910, y: 340, kind: 'crush_guide', scale: 1.0 },
      { x: 3460, y: Math.round(groundY(3460)), kind: 'kelp_tall', scale: 1.15 }
    ];

    return {
      index: meta.index,
      id: meta.id,
      title: meta.title,
      theme: meta.theme,
      width,
      height: 720,
      surfaceY: 75,
      spawn: { x: 160, y: 450 },
      hasDory: meta.hasDory,
      doryJoinX: 0,
      groundY,
      platforms,
      pearls,
      chests,
      friends,
      bouncers,
      geysers,
      rings,
      currents,
      props,
      sharkScript: null,
      volcanoScript: null,
      goal: { x: width - 240, y: 430, kind: 'crush_exit', radius: 135 }
    };
  }

  function buildTank(meta) {
    const width = 4100;
    const groundY = makeGroundFn(643, 13, 0.005, 0.4, 8, 0.012, 1.5);
    const platforms = [
      { x: 330, y: 505, w: 230, style: 'pebble', color: '#90e0ef' },
      { x: 660, y: 430, w: 230, style: 'rock', color: '#7b6d8d' },
      { x: 960, y: 515, w: 260, style: 'pebble', color: '#48cae4' },
      { x: 1290, y: 380, w: 230, style: 'rock', color: '#8d99ae' },
      { x: 1600, y: 465, w: 240, style: 'pebble', color: '#90e0ef' },
      { x: 1960, y: 410, w: 250, style: 'rock', color: '#7b6d8d' },
      { x: 2960, y: 470, w: 240, style: 'coral', color: '#ff7b72' },
      { x: 3260, y: 390, w: 230, style: 'staghorn', color: '#ffb347' },
      { x: 3530, y: 475, w: 230, style: 'coral', color: '#ff8fab' }
    ];

    const bouncers = [
      { x: 560, y: 500, r: 48, kind: 'bloat', squash: 0, phase: 0.3 },
      { x: 1010, y: 470, r: 48, kind: 'bloat', squash: 0, phase: 1.1 },
      { x: 1520, y: 495, r: 48, kind: 'bloat', squash: 0, phase: 1.9 },
      { x: 1870, y: 435, r: 48, kind: 'bloat', squash: 0, phase: 2.7 },
      { x: 3030, y: Math.round(groundY(3030) - 34), r: 48, kind: 'sponge', squash: 0, phase: 0.5 },
      { x: 3220, y: Math.round(groundY(3220) - 34), r: 48, kind: 'sponge', squash: 0, phase: 1.4 },
      { x: 3440, y: Math.round(groundY(3440) - 34), r: 48, kind: 'sponge', squash: 0, phase: 2.3 },
      { x: 3650, y: Math.round(groundY(3650) - 34), r: 48, kind: 'sponge', squash: 0, phase: 3.1 }
    ];

    const splashSlide = [
      { x: 2460, y: 245 },
      { x: 2610, y: 215 },
      { x: 2760, y: 250 },
      { x: 2900, y: 315 }
    ];
    const currents = [{ points: splashSlide, radius: 74 }];

    const pearls = [];
    addPearlArc(pearls, 360, 445, 760, 365, 55, 4);
    addPearlArc(pearls, 1120, 460, 1120, 220, 0, 4); // rising bubbles column pearls
    addPearlArc(pearls, 1340, 325, 1740, 395, 60, 4);
    addPearlArc(pearls, 1890, 360, 2280, 260, 75, 5);
    addPearlArc(pearls, 2320, 340, 2380, 195, 0, 3); // up volcano
    addPearlSpline(pearls, splashSlide, 5);
    addPearlArc(pearls, 2980, 405, 3360, 330, 55, 4);
    addPearlArc(pearls, 3420, 355, 3730, 400, 55, 4);

    const chests = [
      { x: 1120, y: 515 - 18, kind: 'chest', opened: false },
      { x: 750, y: 430 - 18, kind: 'clam', opened: false },
      { x: 1710, y: 465 - 18, kind: 'chest', opened: false },
      { x: 3110, y: 470 - 18, kind: 'clam', opened: false },
      { x: 3620, y: 475 - 18, kind: 'clam', opened: false }
    ];

    const friends = makeFriends(meta, [
      { hideKind: 'clam', x: 1030, y: 475, follow: false },
      { hideKind: 'sponge', x: 1760, y: 420, follow: false },
      { hideKind: 'anemone', x: 2140, y: 365, follow: false }
    ]);

    const geysers = [
      { x: 1120, y: Math.round(groundY(1120)), w: 74, topY: 190, power: 540, phase: 0.1 },
      { x: 1920, y: Math.round(groundY(1920)), w: 74, topY: 220, power: 520, phase: 1.5 },
      { x: 2280, y: Math.round(groundY(2280)), w: 74, topY: 170, power: 560, phase: 2.8 }
    ];

    const rings = [
      { x: 1410, y: 290, r: 54, cooldown: 0 },
      { x: 2910, y: 320, r: 54, cooldown: 0 },
      { x: 3350, y: 295, r: 54, cooldown: 0 },
      { x: 3660, y: 340, r: 54, cooldown: 0 }
    ];

    const props = [
      { x: 0, y: 75, kind: 'tank_glass', scale: 1.0 },
      { x: 690, y: Math.round(groundY(690)), kind: 'tiki', scale: 1.05 },
      { x: 1460, y: Math.round(groundY(1460)), kind: 'tiki', scale: 1.1 },
      { x: 2150, y: Math.round(groundY(2150)), kind: 'gill', scale: 1.0 },
      { x: 2380, y: Math.round(groundY(2380)), kind: 'volcano', scale: 1.25 },
      { x: 3150, y: 210, kind: 'nigel', scale: 1.05 },
      { x: 3410, y: Math.round(groundY(3410)), kind: 'kelp_tall', scale: 1.1 },
      { x: 3860, y: Math.round(groundY(3860)), kind: 'home_anemone', scale: 1.2 }
    ];

    return {
      index: meta.index,
      id: meta.id,
      title: meta.title,
      theme: meta.theme,
      width,
      height: 720,
      surfaceY: 75,
      spawn: { x: 160, y: 450 },
      hasDory: meta.hasDory,
      doryJoinX: 0,
      groundY,
      platforms,
      pearls,
      chests,
      friends,
      bouncers,
      geysers,
      rings,
      currents,
      props,
      sharkScript: null,
      volcanoScript: { craterX: 2380, craterY: 360, landX: 2840, landY: 230, triggered: false },
      goal: { x: 3860, y: 430, kind: 'home_reunion', radius: 135 }
    };
  }

  const BUILDERS = [buildReef, buildJelly, buildSharks, buildEac, buildTank];

  function build(sceneIndex) {
    const raw = Number(sceneIndex);
    const idx = Number.isFinite(raw) ? Math.max(0, Math.min(SCENES.length - 1, Math.trunc(raw))) : 0;
    return BUILDERS[idx](SCENES[idx]);
  }

  NEMO.Levels = {
    CAST,
    SCENES,
    build
  };
})();
