(function () {
  'use strict';

  const NEMO = globalThis.NEMO = globalThis.NEMO || {};

  const SCENES = [
    {
      index: 0,
      id: 'reef',
      num: 1,
      theme: 'reef',
      hasDory: false,
      hasSharkChase: false,
      badgeKinds: ['pearl', 'tad', 'sheldon']
    },
    {
      index: 1,
      id: 'sharks',
      num: 2,
      theme: 'sharks',
      hasDory: true,
      hasSharkChase: true,
      badgeKinds: ['anchor', 'chum', 'moonfish']
    },
    {
      index: 2,
      id: 'jelly',
      num: 3,
      theme: 'jelly',
      hasDory: true,
      hasSharkChase: false,
      badgeKinds: ['squishy', 'moonfish', 'goggles']
    },
    {
      index: 3,
      id: 'eac',
      num: 4,
      theme: 'eac',
      hasDory: true,
      hasSharkChase: false,
      badgeKinds: ['squirt', 'shelly', 'flip']
    },
    {
      index: 4,
      id: 'tank',
      num: 5,
      theme: 'tank',
      hasDory: true,
      hasSharkChase: false,
      badgeKinds: ['bubbles', 'bloat', 'marlin']
    }
  ];

  function makeGroundY(base, a1, f1, p1, a2, f2, p2) {
    return function groundY(x) {
      const sx = Number.isFinite(x) ? x : 0;
      const val = base + Math.sin(sx * f1 + p1) * a1 + Math.cos(sx * f2 + p2) * a2;
      if (val < 612) return 612;
      if (val > 664) return 664;
      return Math.round(val * 100) / 100;
    };
  }

  function makeShell(x, y, hue, phase) {
    return {
      x: Math.round(x),
      y: Math.round(y),
      r: 22,
      hue: ((hue % 5) + 5) % 5,
      taken: false,
      phase: Number.isFinite(phase) ? phase : 0
    };
  }

  function addShellWave(shells, startX, endX, count, baseY, ampY, freq, hueOffset) {
    if (count <= 0) return;
    const step = count === 1 ? 0 : (endX - startX) / (count - 1);
    for (let i = 0; i < count; i++) {
      const x = startX + step * i;
      const y = baseY + Math.sin(i * freq) * ampY;
      shells.push(makeShell(x, y, hueOffset + i, i * 0.45));
    }
  }

  function addShellArc(shells, cx, peakY, spanX, dropY, count, hueOffset) {
    if (count <= 0) return;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const x = cx + t * (spanX * 0.5);
      const y = peakY + t * t * dropY;
      shells.push(makeShell(x, y, hueOffset + i, i * 0.55));
    }
  }

  function addShellLine(shells, points, hueOffset) {
    for (let i = 0; i < points.length; i++) {
      shells.push(makeShell(points[i].x, points[i].y, hueOffset + i, i * 0.4));
    }
  }

  function makeFriend(id, kind, hideStyle, x, y, follow, peekPhase) {
    return {
      id,
      kind,
      hideStyle,
      x,
      y,
      found: false,
      peekPhase,
      popAnim: 0,
      follow
    };
  }

  function buildReef() {
    const width = 4200;
    const groundY = makeGroundY(638, 14, 0.0042, 0.3, 8, 0.011, 1.1);

    const terraces = [
      { x: 520, y: 495, w: 260, kind: 'table_coral', color: '#ff7b6b' },
      { x: 980, y: 480, w: 280, kind: 'brain_dome', color: '#f4a261' },
      { x: 1480, y: 440, w: 240, kind: 'coral_arch', color: '#ff8fa3' },
      { x: 2020, y: 490, w: 300, kind: 'table_coral', color: '#ffa94d' },
      { x: 2560, y: 430, w: 260, kind: 'brain_dome', color: '#56cfe1' },
      { x: 3020, y: 470, w: 280, kind: 'coral_arch', color: '#ff758f' },
      { x: 3500, y: 460, w: 260, kind: 'table_coral', color: '#ffb703' }
    ];

    const anemones = [
      { x: 140, y: groundY(140) - 10, r: 58, color: '#ff6b9d', isHome: true, wiggle: 0 },
      { x: 640, y: terraces[0].y - 8, r: 58, color: '#ff85a1', isHome: false, wiggle: 0 },
      { x: 1290, y: groundY(1290) - 10, r: 58, color: '#f77f00', isHome: false, wiggle: 0 },
      { x: 1850, y: groundY(1850) - 10, r: 58, color: '#c77dff', isHome: false, wiggle: 0 },
      { x: 2420, y: groundY(2420) - 10, r: 58, color: '#ff6b9d', isHome: false, wiggle: 0 },
      { x: 3360, y: groundY(3360) - 10, r: 58, color: '#4cc9f0', isHome: false, wiggle: 0 }
    ];

    const shells = [];
    addShellWave(shells, 320, 920, 8, 430, 32, 0.85, 0);
    addShellArc(shells, 1180, 310, 260, 120, 5, 2);
    addShellWave(shells, 1340, 1980, 8, 425, 36, 0.9, 1);
    addShellArc(shells, 2240, 290, 300, 140, 5, 3);
    addShellWave(shells, 2460, 3020, 7, 435, 30, 0.85, 4);
    addShellArc(shells, 3180, 300, 260, 125, 5, 0);
    addShellWave(shells, 3360, 3780, 6, 415, 26, 0.8, 2);

    const clams = [
      { x: 760, y: groundY(760) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 1680, y: groundY(1680) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 2340, y: groundY(2340) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 2920, y: groundY(2920) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 3620, y: groundY(3620) - 12, kind: 'chest', opened: false, openAnim: 0 }
    ];

    const cannons = [
      { x: 1560, y: 410, angle: -0.22, power: 700, cooldown: 0, loadAnim: 0, kind: 'coral_tube' },
      { x: 2740, y: 405, angle: -0.2, power: 700, cooldown: 0, loadAnim: 0, kind: 'coral_tube' }
    ];

    const geysers = [
      { x: 1180, y: groundY(1180), w: 84, topY: 250, power: 540, phase: 0.2 },
      { x: 2240, y: groundY(2240), w: 84, topY: 240, power: 540, phase: 1.4 },
      { x: 3180, y: groundY(3180), w: 84, topY: 250, power: 540, phase: 2.5 }
    ];

    const friends = [
      makeFriend('pearl', 'pearl', 'coral_fan', 1050, 450, true, 0),
      makeFriend('tad', 'tad', 'kelp_bush', 2100, 460, true, 0.7),
      makeFriend('sheldon', 'sheldon', 'sponge_tube', 3050, 430, true, 1.4)
    ];

    const props = [
      { x: 390, y: 260, kind: 'mrray_waiting', scale: 1 }
    ];

    return {
      index: 0,
      id: 'reef',
      theme: 'reef',
      width,
      height: 720,
      surfaceY: 72,
      spawn: { x: 200, y: 410 },
      hasDory: false,
      doryJoinX: null,
      groundY,
      terraces,
      anemones,
      shells,
      clams,
      cannons,
      jellies: [],
      turtles: [],
      puffers: [],
      moonfish: [],
      geysers,
      currents: [],
      friends,
      props,
      sharkScript: null,
      volcanoScript: null,
      goal: { x: width - 260, y: 400, kind: 'mrray_takeoff', radius: 155 }
    };
  }

  function buildSharks() {
    const width = 4500;
    const groundY = makeGroundY(640, 12, 0.0038, 0.7, 9, 0.0095, 2.0);

    const terraces = [
      { x: 640, y: 510, w: 280, kind: 'wreck_deck', color: '#455a64', slope: -0.06 },
      { x: 1120, y: 490, w: 260, kind: 'ship_ramp', color: '#546e7a', slope: -0.1 },
      { x: 1640, y: 500, w: 300, kind: 'wreck_deck', color: '#37474f', slope: 0.04 },
      { x: 2180, y: 485, w: 280, kind: 'ship_ramp', color: '#4f626d', slope: -0.09 },
      { x: 2740, y: 500, w: 320, kind: 'wreck_deck', color: '#455a64', slope: 0.02 },
      { x: 3260, y: 480, w: 260, kind: 'ship_ramp', color: '#546e7a', slope: -0.08 }
    ];

    const anemones = [
      { x: 230, y: groundY(230) - 10, r: 58, color: '#4ea8de', isHome: false, wiggle: 0 },
      { x: 1460, y: groundY(1460) - 10, r: 58, color: '#7209b7', isHome: false, wiggle: 0 },
      { x: 3860, y: groundY(3860) - 10, r: 58, color: '#48bfe3', isHome: false, wiggle: 0 }
    ];

    const cannons = [
      { x: 760, y: 415, angle: -0.22, power: 720, cooldown: 0, loadAnim: 0, kind: 'torpedo_tube' },
      { x: 1260, y: 395, angle: -0.2, power: 720, cooldown: 0, loadAnim: 0, kind: 'barrel' },
      { x: 1780, y: 410, angle: -0.22, power: 720, cooldown: 0, loadAnim: 0, kind: 'torpedo_tube' },
      { x: 2320, y: 390, angle: -0.2, power: 720, cooldown: 0, loadAnim: 0, kind: 'barrel' },
      { x: 2860, y: 405, angle: -0.22, power: 720, cooldown: 0, loadAnim: 0, kind: 'torpedo_tube' },
      { x: 3360, y: 390, angle: -0.2, power: 720, cooldown: 0, loadAnim: 0, kind: 'barrel' },
      { x: 3760, y: 400, angle: -0.18, power: 740, cooldown: 0, loadAnim: 0, kind: 'torpedo_tube' }
    ];

    const shells = [];
    addShellWave(shells, 310, 700, 6, 420, 26, 0.9, 0);
    addShellArc(shells, 1000, 325, 320, 95, 5, 1);
    addShellArc(shells, 1520, 320, 320, 95, 5, 2);
    addShellArc(shells, 2050, 325, 320, 95, 5, 3);
    addShellArc(shells, 2590, 320, 320, 95, 5, 4);
    addShellArc(shells, 3110, 320, 300, 90, 5, 0);
    addShellWave(shells, 1020, 1440, 4, 435, 18, 0.8, 1);
    addShellWave(shells, 2040, 2480, 4, 435, 18, 0.8, 2);
    addShellWave(shells, 3440, 4120, 6, 405, 22, 0.85, 3);

    const clams = [
      { x: 960, y: groundY(960) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 1940, y: groundY(1940) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 2980, y: groundY(2980) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 3680, y: groundY(3680) - 12, kind: 'clam', opened: false, openAnim: 0 }
    ];

    const moonfish = [
      { x: 3650, y: 360, triggered: false, shape: 'arrow', morph: 0 }
    ];

    const friends = [
      makeFriend('anchor', 'anchor', 'porthole', 1120, 420, false, 0.2),
      makeFriend('chum', 'chum', 'porthole', 2550, 420, false, 0.9),
      makeFriend('moonfish', 'moonfish', 'eddy_swirl', 3620, 380, false, 1.6)
    ];

    const props = [
      { x: 460, y: 470, kind: 'sub_wreck', scale: 1.15 },
      { x: 940, y: 205, kind: 'hanging_mine', scale: 0.9 },
      { x: 1580, y: 225, kind: 'hanging_mine', scale: 1.0 },
      { x: 2220, y: 195, kind: 'hanging_mine', scale: 0.95 },
      { x: 2880, y: 230, kind: 'hanging_mine', scale: 1.05 },
      { x: 3480, y: 200, kind: 'hanging_mine', scale: 0.9 },
      { x: 4080, y: 410, kind: 'torpedo_arch', scale: 1.1 }
    ];

    return {
      index: 1,
      id: 'sharks',
      theme: 'sharks',
      width,
      height: 720,
      surfaceY: 72,
      spawn: { x: 200, y: 410 },
      hasDory: true,
      doryJoinX: 280,
      groundY,
      terraces,
      anemones,
      shells,
      clams,
      cannons,
      jellies: [],
      turtles: [],
      puffers: [],
      moonfish,
      geysers: [],
      currents: [],
      friends,
      props,
      sharkScript: { triggerX: 500, archX: 4080, minGap: 170, idealGap: 280, maxGap: 395 },
      volcanoScript: null,
      goal: { x: 4260, y: 400, kind: 'sunny_escape', radius: 155 }
    };
  }

  function buildJelly() {
    const width = 4400;
    const groundY = makeGroundY(636, 15, 0.0045, 0.5, 9, 0.0105, 1.8);

    const terraces = [
      { x: 440, y: 505, w: 240, kind: 'brain_dome', color: '#9d4edd' },
      { x: 1320, y: 515, w: 260, kind: 'table_coral', color: '#c77dff' },
      { x: 2180, y: 500, w: 260, kind: 'coral_arch', color: '#e0aaff' },
      { x: 3120, y: 510, w: 280, kind: 'brain_dome', color: '#7b2cbf' }
    ];

    const anemones = [
      { x: 220, y: groundY(220) - 10, r: 58, color: '#ff70a6', isHome: false, wiggle: 0 },
      { x: 1620, y: groundY(1620) - 10, r: 58, color: '#e0aaff', isHome: false, wiggle: 0 },
      { x: 2940, y: groundY(2940) - 10, r: 58, color: '#ff9770', isHome: false, wiggle: 0 }
    ];

    const jellySpecs = [
      [540, 440, 68], [690, 370, 62], [840, 450, 74], [990, 330, 58],
      [1140, 430, 70], [1290, 310, 60], [1440, 460, 76], [1590, 360, 64],
      [1740, 470, 72], [1890, 320, 58], [2040, 420, 68], [2190, 290, 56],
      [2340, 440, 74], [2490, 350, 62], [2640, 480, 78], [2790, 340, 60],
      [2940, 445, 70], [3090, 305, 58], [3240, 430, 72], [3390, 335, 62],
      [3520, 465, 74], [3650, 360, 64], [3760, 475, 70], [3860, 385, 62],
      [1960, 515, 66], [3020, 515, 66]
    ];

    const jellies = jellySpecs.map((spec, idx) => ({
      x: spec[0],
      y: spec[1],
      baseY: spec[1],
      r: spec[2],
      squash: 0,
      glow: 0,
      phase: idx * 0.48
    }));

    const geysers = [
      { x: 760, y: groundY(760), w: 84, topY: 260, power: 540, phase: 0.1 },
      { x: 1480, y: groundY(1480), w: 84, topY: 245, power: 540, phase: 0.9 },
      { x: 2260, y: groundY(2260), w: 84, topY: 240, power: 540, phase: 1.7 },
      { x: 2980, y: groundY(2980), w: 84, topY: 250, power: 540, phase: 2.5 },
      { x: 3680, y: groundY(3680), w: 84, topY: 260, power: 540, phase: 3.1 }
    ];

    const shells = [];
    addShellWave(shells, 310, 1180, 9, 410, 45, 0.85, 0);
    addShellArc(shells, 990, 225, 220, 100, 5, 1);
    addShellWave(shells, 1280, 2120, 9, 420, 48, 0.9, 2);
    addShellArc(shells, 2190, 200, 220, 95, 5, 3);
    addShellWave(shells, 2280, 3180, 9, 415, 46, 0.85, 4);
    addShellWave(shells, 3260, 3920, 8, 405, 42, 0.85, 1);

    const clams = [
      { x: 640, y: groundY(640) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 1680, y: groundY(1680) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 2580, y: groundY(2580) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 3560, y: groundY(3560) - 12, kind: 'chest', opened: false, openAnim: 0 }
    ];

    const cannons = [
      { x: 1920, y: 455, angle: -0.28, power: 700, cooldown: 0, loadAnim: 0, kind: 'coral_tube' }
    ];

    const moonfish = [
      { x: 1200, y: 310, triggered: false, shape: 'smile', morph: 0 },
      { x: 2350, y: 295, triggered: false, shape: 'whale', morph: 0 },
      { x: 3350, y: 300, triggered: false, shape: 'arrow', morph: 0 }
    ];

    const friends = [
      makeFriend('squishy', 'squishy', 'kelp_bush', 1020, 410, true, 0.3),
      makeFriend('moonfish', 'moonfish', 'eddy_swirl', 2350, 360, false, 1.1),
      makeFriend('goggles', 'goggles', 'coral_fan', 3400, 390, false, 1.9)
    ];

    return {
      index: 2,
      id: 'jelly',
      theme: 'jelly',
      width,
      height: 720,
      surfaceY: 72,
      spawn: { x: 200, y: 410 },
      hasDory: true,
      doryJoinX: 0,
      groundY,
      terraces,
      anemones,
      shells,
      clams,
      cannons,
      jellies,
      turtles: [],
      puffers: [],
      moonfish,
      geysers,
      currents: [],
      friends,
      props: [],
      sharkScript: null,
      volcanoScript: null,
      goal: { x: width - 260, y: 400, kind: 'goggles_summit', radius: 155 }
    };
  }

  function buildEac() {
    const width = 4300;
    const groundY = makeGroundY(642, 13, 0.004, 0.9, 7, 0.0102, 0.4);

    const terraces = [
      { x: 520, y: 505, w: 280, kind: 'table_coral', color: '#2ec4b6' },
      { x: 1420, y: 510, w: 260, kind: 'coral_arch', color: '#00b4d8' },
      { x: 2380, y: 500, w: 280, kind: 'brain_dome', color: '#38b000' },
      { x: 3260, y: 505, w: 260, kind: 'table_coral', color: '#00f5d4' }
    ];

    const anemones = [
      { x: 250, y: groundY(250) - 10, r: 58, color: '#00bbf9', isHome: false, wiggle: 0 },
      { x: 1860, y: groundY(1860) - 10, r: 58, color: '#00f5d4', isHome: false, wiggle: 0 },
      { x: 3560, y: groundY(3560) - 10, r: 58, color: '#ff9f1c', isHome: false, wiggle: 0 }
    ];

    const currents = [
      {
        radius: 84,
        speed: 430,
        points: [
          { x: 380, y: 435 },
          { x: 640, y: 370 },
          { x: 920, y: 455 },
          { x: 1200, y: 365 },
          { x: 1480, y: 430 }
        ]
      },
      {
        radius: 84,
        speed: 430,
        points: [
          { x: 1540, y: 430 },
          { x: 1820, y: 350 },
          { x: 2120, y: 460 },
          { x: 2420, y: 355 },
          { x: 2680, y: 425 }
        ]
      },
      {
        radius: 84,
        speed: 430,
        points: [
          { x: 2740, y: 425 },
          { x: 3000, y: 355 },
          { x: 3280, y: 450 },
          { x: 3520, y: 365 },
          { x: 3720, y: 415 }
        ]
      }
    ];

    const turtleSpecs = [
      { baseX: 540, y: 410, rangeX: 160, speed: 68, isCrush: true },
      { baseX: 960, y: 445, rangeX: 150, speed: 74, isCrush: false },
      { baseX: 1380, y: 390, rangeX: 170, speed: 70, isCrush: false },
      { baseX: 1860, y: 385, rangeX: 170, speed: 78, isCrush: true },
      { baseX: 2300, y: 440, rangeX: 155, speed: 72, isCrush: false },
      { baseX: 2760, y: 400, rangeX: 165, speed: 76, isCrush: false },
      { baseX: 3200, y: 430, rangeX: 160, speed: 74, isCrush: false },
      { baseX: 3620, y: 395, rangeX: 150, speed: 72, isCrush: true }
    ];

    const turtles = turtleSpecs.map((spec, idx) => ({
      x: spec.baseX,
      y: spec.y,
      baseX: spec.baseX,
      rangeX: spec.rangeX,
      speed: spec.speed,
      r: 68,
      isCrush: spec.isCrush,
      squash: 0,
      phase: idx * 0.75
    }));

    const shells = [];
    addShellLine(shells, [
      { x: 380, y: 435 }, { x: 510, y: 400 }, { x: 640, y: 370 }, { x: 780, y: 412 },
      { x: 920, y: 455 }, { x: 1060, y: 410 }, { x: 1200, y: 365 }, { x: 1340, y: 398 },
      { x: 1480, y: 430 }, { x: 1680, y: 390 }, { x: 1820, y: 350 }, { x: 1970, y: 405 },
      { x: 2120, y: 460 }, { x: 2270, y: 408 }, { x: 2420, y: 355 }, { x: 2550, y: 390 },
      { x: 2680, y: 425 }, { x: 2870, y: 390 }, { x: 3000, y: 355 }, { x: 3140, y: 402 },
      { x: 3280, y: 450 }, { x: 3400, y: 408 }, { x: 3520, y: 365 }, { x: 3720, y: 415 }
    ], 0);
    addShellArc(shells, 840, 275, 240, 95, 5, 2);
    addShellArc(shells, 1980, 265, 240, 95, 5, 3);
    addShellArc(shells, 3100, 270, 240, 95, 5, 4);
    addShellWave(shells, 3780, 3960, 4, 415, 16, 0.9, 1);

    const clams = [
      { x: 740, y: groundY(740) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 1620, y: groundY(1620) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 2560, y: groundY(2560) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 3440, y: groundY(3440) - 12, kind: 'chest', opened: false, openAnim: 0 }
    ];

    const cannons = [
      { x: 1520, y: 455, angle: -0.22, power: 710, cooldown: 0, loadAnim: 0, kind: 'coral_tube' },
      { x: 2720, y: 450, angle: -0.22, power: 710, cooldown: 0, loadAnim: 0, kind: 'coral_tube' }
    ];

    const friends = [
      makeFriend('squirt', 'squirt', 'eddy_swirl', 1080, 380, true, 0.4),
      makeFriend('shelly', 'shelly', 'kelp_bush', 2240, 430, true, 1.2),
      makeFriend('flip', 'flip', 'sponge_tube', 3280, 380, true, 2.0)
    ];

    return {
      index: 3,
      id: 'eac',
      theme: 'eac',
      width,
      height: 720,
      surfaceY: 72,
      spawn: { x: 200, y: 410 },
      hasDory: true,
      doryJoinX: 0,
      groundY,
      terraces,
      anemones,
      shells,
      clams,
      cannons,
      jellies: [],
      turtles,
      puffers: [],
      moonfish: [],
      geysers: [],
      currents,
      friends,
      props: [],
      sharkScript: null,
      volcanoScript: null,
      goal: { x: width - 260, y: 400, kind: 'crush_vortex', radius: 155 }
    };
  }

  function buildTank() {
    const width = 4100;
    const groundY = makeGroundY(636, 12, 0.0044, 0.2, 8, 0.0115, 1.4);

    const terraces = [
      { x: 460, y: 500, w: 260, kind: 'aquarium_rock', color: '#7f8c8d' },
      { x: 960, y: 475, w: 280, kind: 'aquarium_rock', color: '#95a5a6' },
      { x: 1480, y: 450, w: 260, kind: 'aquarium_rock', color: '#708090' },
      { x: 1920, y: 410, w: 260, kind: 'aquarium_rock', color: '#8395a7' },
      { x: 2920, y: 495, w: 280, kind: 'table_coral', color: '#ff8fa3' },
      { x: 3380, y: 485, w: 260, kind: 'brain_dome', color: '#ffbe0b' }
    ];

    const anemones = [
      { x: 260, y: groundY(260) - 10, r: 58, color: '#ff758f', isHome: false, wiggle: 0 },
      { x: 860, y: groundY(860) - 10, r: 58, color: '#4cc9f0', isHome: false, wiggle: 0 },
      { x: 3180, y: groundY(3180) - 10, r: 58, color: '#ff6b9d', isHome: false, wiggle: 0 },
      { x: 3640, y: groundY(3640) - 10, r: 58, color: '#ffd166', isHome: false, wiggle: 0 }
    ];

    const puffers = [
      { x: 680, y: 435, baseR: 32, puffR: 74, puff: 0, squash: 0, phase: 0.2 },
      { x: 1180, y: 425, baseR: 32, puffR: 74, puff: 0, squash: 0, phase: 1.0 },
      { x: 1620, y: 405, baseR: 32, puffR: 74, puff: 0, squash: 0, phase: 1.8 },
      { x: 2020, y: 385, baseR: 32, puffR: 74, puff: 0, squash: 0, phase: 2.6 }
    ];

    const geysers = [
      { x: 1420, y: groundY(1420), w: 84, topY: 220, power: 580, phase: 0.3 },
      { x: 2120, y: groundY(2120), w: 84, topY: 205, power: 600, phase: 1.5 }
    ];

    const currents = [
      {
        radius: 84,
        speed: 430,
        points: [
          { x: 2420, y: 270 },
          { x: 2540, y: 230 },
          { x: 2680, y: 245 },
          { x: 2800, y: 295 },
          { x: 2860, y: 360 }
        ]
      }
    ];

    const shells = [];
    addShellWave(shells, 320, 1280, 10, 430, 32, 0.85, 0);
    addShellArc(shells, 1420, 225, 200, 110, 5, 1);
    addShellWave(shells, 1520, 2140, 8, 400, 38, 0.8, 2);
    addShellArc(shells, 2560, 185, 380, 95, 7, 3);
    addShellWave(shells, 2900, 3660, 12, 415, 35, 0.8, 4);

    const clams = [
      { x: 560, y: groundY(560) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 1380, y: groundY(1380) - 12, kind: 'chest', opened: false, openAnim: 0 },
      { x: 1840, y: groundY(1840) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 3120, y: groundY(3120) - 12, kind: 'clam', opened: false, openAnim: 0 },
      { x: 3560, y: groundY(3560) - 12, kind: 'chest', opened: false, openAnim: 0 }
    ];

    const cannons = [
      { x: 920, y: 440, angle: -0.24, power: 680, cooldown: 0, loadAnim: 0, kind: 'barrel' }
    ];

    const friends = [
      makeFriend('bubbles', 'bubbles', 'coral_fan', 1380, 450, false, 0.5),
      makeFriend('bloat', 'bloat', 'sponge_tube', 1880, 410, false, 1.3),
      makeFriend('peach', 'peach', 'glass_wave', 2090, 330, false, 2.1)
    ];

    const props = [
      { x: 520, y: groundY(520) - 55, kind: 'tiki', scale: 1.0 },
      { x: 1080, y: groundY(1080) - 55, kind: 'tiki', scale: 1.1 },
      { x: 1740, y: groundY(1740) - 55, kind: 'tiki', scale: 0.95 },
      { x: 2050, y: 375, kind: 'gill_cheer', scale: 1.0 },
      { x: 2260, y: 455, kind: 'volcano', scale: 1.15 },
      { x: 2360, y: 380, kind: 'tank_end_wall', scale: 1.0 },
      { x: 3080, y: 120, kind: 'nigel_surface', scale: 1.0 }
    ];

    return {
      index: 4,
      id: 'tank',
      theme: 'tank',
      width,
      height: 720,
      surfaceY: 72,
      spawn: { x: 200, y: 410 },
      hasDory: true,
      doryJoinX: 0,
      groundY,
      terraces,
      anemones,
      shells,
      clams,
      cannons,
      jellies: [],
      turtles: [],
      puffers,
      moonfish: [],
      geysers,
      currents,
      friends,
      props,
      sharkScript: null,
      volcanoScript: { craterX: 2260, craterY: 330, landX: 2800, landY: 230, state: 'idle', timer: 0 },
      goal: { x: 3840, y: 400, kind: 'dad_reunion', radius: 155 }
    };
  }

  const BUILDERS = [buildReef, buildSharks, buildJelly, buildEac, buildTank];

  function build(sceneIndex) {
    const idx = Number.isInteger(sceneIndex) && sceneIndex >= 0 && sceneIndex < BUILDERS.length
      ? sceneIndex
      : 0;
    return BUILDERS[idx]();
  }

  NEMO.Levels = {
    SCENES,
    build
  };
})();
