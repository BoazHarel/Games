// Main Game Controller for Geo Truck Bowling (193 UN Countries)
(function () {
  const SAVE_KEY = 'geo_truck_bowling_v1';
  const COUNTRIES = window.GEO_COUNTRIES || [];
  const { CourseSimulation } = window.GeoPhysics;
  const { CourseRenderer, TRUCK_SKINS, drawTruckSprite, drawMiniSilhouette, getFlagImage } = window.GeoRenderer;
  const { SoundEngine } = window.GeoAudio;

  // --- Persistence ---
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { completed: {}, selectedSkin: 'flame', mysteryMode: false, muted: false, lastIndex: 0 };
  }
  function writeSave(st) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  const save = loadSave();
  const audio = new SoundEngine();
  audio.setMuted(!!save.muted);

  // --- DOM Refs ---
  const canvas = document.getElementById('gameCanvas');
  const renderer = new CourseRenderer(canvas);

  const el = {
    titleScreen: document.getElementById('titleScreen'),
    hud: document.getElementById('hud'),
    winModal: document.getElementById('winModal'),
    atlasModal: document.getElementById('atlasModal'),
    garageModal: document.getElementById('garageModal'),
    statCleared: document.getElementById('statCleared'),
    statStars: document.getElementById('statStars'),
    statStrikes: document.getElementById('statStrikes'),
    btnPlayTour: document.getElementById('btnPlayTour'),
    btnOpenAtlas: document.getElementById('btnOpenAtlas'),
    btnOpenGarage: document.getElementById('btnOpenGarage'),
    btnMysteryToggle: document.getElementById('btnMysteryToggle'),
    mysteryStateLabel: document.getElementById('mysteryStateLabel'),
    btnHome: document.getElementById('btnHome'),
    btnHudAtlas: document.getElementById('btnHudAtlas'),
    btnHudGarage: document.getElementById('btnHudGarage'),
    btnResetHole: document.getElementById('btnResetHole'),
    btnMute: document.getElementById('btnMute'),
    hudFlag: document.getElementById('hudFlag'),
    hudCountryName: document.getElementById('hudCountryName'),
    hudHoleNum: document.getElementById('hudHoleNum'),
    hudCapital: document.getElementById('hudCapital'),
    pinsTray: document.getElementById('pinsTray'),
    hudShot: document.getElementById('hudShot'),
    hudPar: document.getElementById('hudPar'),
    winBanner: document.getElementById('winBanner'),
    winStars: document.getElementById('winStars'),
    winScoreLine: document.getElementById('winScoreLine'),
    mysteryQuizBox: document.getElementById('mysteryQuizBox'),
    mqChoices: document.getElementById('mqChoices'),
    mqFeedback: document.getElementById('mqFeedback'),
    passportCard: document.getElementById('passportCard'),
    winFlag: document.getElementById('winFlag'),
    winCountryName: document.getElementById('winCountryName'),
    winCapital: document.getElementById('winCapital'),
    winBiome: document.getElementById('winBiome'),
    winFact: document.getElementById('winFact'),
    btnNextCountry: document.getElementById('btnNextCountry'),
    btnReplayHole: document.getElementById('btnReplayHole'),
    btnWinAtlas: document.getElementById('btnWinAtlas'),
    btnCloseAtlas: document.getElementById('btnCloseAtlas'),
    atlasProgress: document.getElementById('atlasProgress'),
    atlasSearch: document.getElementById('atlasSearch'),
    atlasFilters: document.getElementById('atlasFilters'),
    atlasGrid: document.getElementById('atlasGrid'),
    btnCloseGarage: document.getElementById('btnCloseGarage'),
    garageStars: document.getElementById('garageStars'),
    garageCanvas: document.getElementById('garageCanvas'),
    garageTruckName: document.getElementById('garageTruckName'),
    garageTruckDesc: document.getElementById('garageTruckDesc'),
    garageSkins: document.getElementById('garageSkins')
  };

  // --- Game State ---
  let screen = 'title'; // 'title' | 'playing' | 'win'
  let currentIndex = Math.max(0, Math.min(COUNTRIES.length - 1, save.lastIndex || 0));
  let sim = null;
  let tireMode = 'standard';
  let activeFilter = 'all';
  let atlasReturnScreen = 'title';
  let garageReturnScreen = 'title';
  let tutorialDismissed = Object.keys(save.completed || {}).length > 0;

  // Pointer drag-anywhere slingshot state
  const pointer = {
    active: false,
    id: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    aimAngle: 0,
    aimPower: 0
  };

  function getTotals() {
    const comp = save.completed || {};
    let cleared = 0, stars = 0, strikes = 0;
    for (const k of Object.keys(comp)) {
      cleared++;
      stars += comp[k].stars || 0;
      if (comp[k].strike) strikes++;
    }
    return { cleared, stars, strikes };
  }

  function updateTitleStats() {
    const t = getTotals();
    el.statCleared.textContent = t.cleared;
    el.statStars.textContent = t.stars;
    el.statStrikes.textContent = t.strikes;
    el.btnMysteryToggle.setAttribute('aria-pressed', save.mysteryMode ? 'true' : 'false');
    el.mysteryStateLabel.textContent = save.mysteryMode ? 'ON' : 'OFF';
    el.btnMute.textContent = save.muted ? '🔇' : '🔊';
  }

  function loadHole(index) {
    currentIndex = ((index % COUNTRIES.length) + COUNTRIES.length) % COUNTRIES.length;
    save.lastIndex = currentIndex;
    writeSave(save);

    const course = COUNTRIES[currentIndex];
    renderer.setCourse(course);

    sim = new CourseSimulation(course, {
      onLaunch: (p, mode) => {
        audio.launch(p, mode);
        renderer.spawnBurst(sim.truck.x, sim.truck.y, ['#FFFFFF', '#FDE047', course.colors[0]], 10, 110);
        updateHud();
      },
      onWallHit: (x, y, spd, bouncy) => {
        audio.wallHit(spd, bouncy);
        if (spd > 150) {
          renderer.addShake(Math.min(6, spd / 170));
          renderer.spawnBurst(x, y, course.colors, 7, 110);
        }
      },
      onMountainHit: (x, y, spd) => {
        audio.mountainHit(spd);
        renderer.addShake(Math.min(7, spd / 140));
        renderer.spawnBurst(x, y, ['#FFFFFF', '#CBD5E1', '#38BDF8'], 11, 140);
      },
      onBoost: (x, y) => {
        audio.boost();
        renderer.spawnBurst(x, y, ['#FDE047', '#F97316', '#FFFFFF'], 12, 160);
        renderer.addCallout(x, y - 22, 'TURBO!', '#FDE047');
      },
      onPinHit: (pin, combo) => {
        audio.pinHit(combo - 1, pin.isCapital);
        renderer.addShake(pin.isCapital ? 6.5 : 3.5);
        renderer.spawnBurst(pin.x, pin.y, pin.isCapital ? ['#FACC15', '#FEF08A', '#FFFFFF'] : course.colors, pin.isCapital ? 18 : 11, 175);
        if (pin.isCapital) {
          renderer.addCallout(pin.x, pin.y - 26, `★ ${save.mysteryMode ? 'CAPITAL!' : course.capital.toUpperCase() + '!'}`, '#FDE047');
        } else if (combo === 4) {
          renderer.addCallout(pin.x, pin.y - 22, 'COMBO x4!', '#4ADE80');
        } else if (combo === 7) {
          renderer.addCallout(pin.x, pin.y - 22, 'MEGA SMASH!', '#FF6B57');
        }
        updatePinsTray();
      },
      onShotEnd: (info) => {
        if (info.cleared) {
          onHoleCleared(info);
        } else {
          if (info.combo >= 3 && info.wallBounces >= 1) {
            renderer.addCallout(sim.truck.x, sim.truck.y - 28, 'GREAT BANK!', '#38BDF8');
          }
          updateHud();
        }
      }
    });
    sim.setTireMode(tireMode);
    pointer.active = false;
    updateHud();
  }

  function updateHud() {
    if (!sim) return;
    const c = sim.course;
    if (save.mysteryMode) {
      el.hudCountryName.textContent = 'Mystery Country ???';
      el.hudCapital.textContent = '★ Guess after clearing!';
      el.hudFlag.style.visibility = 'hidden';
    } else {
      el.hudCountryName.textContent = c.name;
      el.hudCapital.textContent = `★ ${c.capital}`;
      el.hudFlag.style.visibility = 'visible';
      el.hudFlag.src = `https://flagcdn.com/${c.iso2}.svg`;
    }
    el.hudHoleNum.textContent = `#${c.id}/${COUNTRIES.length}`;
    el.hudShot.textContent = `Shot ${sim.shotNumber + (sim.shotActive ? 0 : 1)}`;
    el.hudPar.textContent = `Par ${c.par}`;
    updatePinsTray();
  }

  function updatePinsTray() {
    if (!sim) return;
    const c = sim.course;
    const stripe = c.colors[0] === '#FFFFFF' ? c.colors[1] : c.colors[0];
    el.pinsTray.innerHTML = sim.pins.map(p => {
      const cls = `pin-pip${p.isCapital ? ' capital' : ''}${p.state !== 'standing' ? ' down' : ''}`;
      return `<span class="${cls}" style="--pin-col:${stripe}"></span>`;
    }).join('');
  }

  function onHoleCleared(info) {
    const c = sim.course;
    const shots = info.shotNumber;
    const isStrike = shots === 1;
    const isSpare = shots === 2;
    const stars = shots <= Math.max(1, c.par - 1) ? 3 : shots <= c.par ? 2 : 1;

    // Celebratory bursts in country's flag colors
    audio.holeClear(isStrike);
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        renderer.spawnBurst(
          220 + Math.random() * 560,
          140 + Math.random() * 320,
          [...c.colors, '#FACC15'],
          26,
          240
        );
      }, i * 160);
    }

    // Persist best stats
    const prev = save.completed[c.iso2];
    save.completed[c.iso2] = {
      bestShots: prev ? Math.min(prev.bestShots, shots) : shots,
      stars: prev ? Math.max(prev.stars, stars) : stars,
      strike: (prev && prev.strike) || isStrike
    };
    writeSave(save);
    updateTitleStats();

    // Populate Win / Passport Modal
    el.winBanner.textContent = isStrike ? '🎳 STRIKE!!' : isSpare ? '✨ SPARE!' : shots <= c.par ? '⛳ PAR!' : '🏆 COURSE CLEAR!';
    el.winStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    el.winScoreLine.textContent = `Cleared in ${shots} ${shots === 1 ? 'shot' : 'shots'} • Par ${c.par}`;

    el.winFlag.src = `https://flagcdn.com/${c.iso2}.svg`;
    el.winCountryName.textContent = c.name;
    el.winCapital.textContent = `★ Capital: ${c.capital}`;
    el.winBiome.textContent = c.biome;
    el.winFact.textContent = c.fact;

    if (save.mysteryMode) {
      setupMysteryQuiz(c);
    } else {
      el.mysteryQuizBox.classList.add('hidden');
      el.passportCard.classList.remove('hidden');
    }

    setTimeout(() => {
      screen = 'win';
      el.winModal.classList.remove('hidden');
    }, 620);
  }

  function setupMysteryQuiz(correct) {
    el.mysteryQuizBox.classList.remove('hidden');
    el.passportCard.classList.add('hidden');
    el.mqFeedback.textContent = '';

    // Pick 2 plausible distractors (preferring similar biome/tags)
    const pool = COUNTRIES.filter(x => x.iso2 !== correct.iso2);
    const sameBiome = pool.filter(x => x.biome === correct.biome);
    const pickPool = sameBiome.length >= 6 ? sameBiome : pool;
    const picks = [correct];
    while (picks.length < 3) {
      const cand = pickPool[Math.floor(Math.random() * pickPool.length)];
      if (!picks.includes(cand)) picks.push(cand);
    }
    picks.sort(() => Math.random() - 0.5);

    el.mqChoices.innerHTML = '';
    for (const opt of picks) {
      const btn = document.createElement('button');
      btn.className = 'mq-btn';
      btn.textContent = opt.name;
      btn.onclick = () => {
        audio.uiClick();
        const allBtns = el.mqChoices.querySelectorAll('button');
        allBtns.forEach(b => (b.disabled = true));
        if (opt.iso2 === correct.iso2) {
          btn.classList.add('correct');
          el.mqFeedback.textContent = `🧭 GEOGRAPHY MASTER! You recognized ${correct.name}!`;
          audio.holeClear(true);
        } else {
          btn.classList.add('wrong');
          allBtns.forEach(b => { if (b.textContent === correct.name) b.classList.add('correct'); });
          el.mqFeedback.textContent = `Good guess! That shape was ${correct.name}!`;
        }
        el.passportCard.classList.remove('hidden');
      };
      el.mqChoices.appendChild(btn);
    }
  }

  // --- Screen Navigation ---
  function startPlaying(index) {
    screen = 'playing';
    el.titleScreen.classList.add('hidden');
    el.winModal.classList.add('hidden');
    el.atlasModal.classList.add('hidden');
    el.garageModal.classList.add('hidden');
    el.hud.classList.remove('hidden');
    loadHole(index);
  }

  function showTitle() {
    screen = 'title';
    audio.stopRev();
    el.hud.classList.add('hidden');
    el.winModal.classList.add('hidden');
    el.atlasModal.classList.add('hidden');
    el.garageModal.classList.add('hidden');
    el.titleScreen.classList.remove('hidden');
    updateTitleStats();
    // Show current country course alive behind the title card!
    loadHole(currentIndex);
  }

  // --- 193-Country Atlas ---
  function openAtlas(from) {
    atlasReturnScreen = from;
    audio.uiClick();
    el.atlasModal.classList.remove('hidden');
    renderAtlasGrid();
  }

  function closeAtlas() {
    audio.uiClick();
    el.atlasModal.classList.add('hidden');
    if (atlasReturnScreen === 'title') el.titleScreen.classList.remove('hidden');
  }

  function renderAtlasGrid() {
    const totals = getTotals();
    el.atlasProgress.textContent = `${totals.cleared}/${COUNTRIES.length} • ${totals.stars}★ • 👑${totals.strikes}`;

    const q = (el.atlasSearch.value || '').trim().toLowerCase();
    const filtered = COUNTRIES.filter(c => {
      if (q && !c.name.toLowerCase().includes(q) && !c.capital.toLowerCase().includes(q)) return false;
      const rec = save.completed[c.iso2];
      if (activeFilter === 'completed') return !!rec;
      if (activeFilter === 'strikes') return !!(rec && rec.strike);
      if (activeFilter !== 'all') return (c.tags || []).includes(activeFilter) || c.biome === activeFilter;
      return true;
    });

    el.atlasGrid.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const c of filtered) {
      const rec = save.completed[c.iso2];
      const card = document.createElement('button');
      card.className = `atlas-card${rec ? ' cleared' : ''}`;
      card.innerHTML = `
        <div class="atlas-card-top">
          <span>#${c.id}</span>
          <img class="atlas-flag" src="https://flagcdn.com/${c.iso2}.svg" alt="${c.name}" loading="lazy">
        </div>
        <canvas class="atlas-sil" width="120" height="76"></canvas>
        <div class="atlas-name">${c.name}</div>
        <div class="atlas-cap">★ ${c.capital}</div>
        <div class="atlas-stars">${rec ? ('⭐'.repeat(rec.stars) + (rec.strike ? ' 👑' : '')) : '—'}</div>
      `;
      drawMiniSilhouette(card.querySelector('canvas'), c);
      card.onclick = () => {
        audio.uiClick();
        startPlaying(c.id - 1);
      };
      frag.appendChild(card);
    }
    el.atlasGrid.appendChild(frag);
  }

  // --- Monster Truck Garage ---
  let garageAnimId = null;
  let garageWheelPhase = 0;

  function openGarage(from) {
    garageReturnScreen = from;
    audio.uiClick();
    el.garageModal.classList.remove('hidden');
    renderGarageSkins();
    startGaragePreviewLoop();
  }

  function closeGarage() {
    audio.uiClick();
    el.garageModal.classList.add('hidden');
    if (garageAnimId) { cancelAnimationFrame(garageAnimId); garageAnimId = null; }
  }

  function renderGarageSkins() {
    const totals = getTotals();
    el.garageStars.textContent = `⭐ ${totals.stars}`;
    el.garageSkins.innerHTML = '';

    for (const skin of TRUCK_SKINS) {
      const unlocked = totals.stars >= skin.stars;
      const selected = save.selectedSkin === skin.id;
      const btn = document.createElement('button');
      btn.className = `skin-card${selected ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      const swatchStyle = skin.id === 'flag'
        ? 'background:linear-gradient(90deg,#009246 0 33%,#FFFFFF 33% 66%,#CE2B37 66% 100%)'
        : `background:linear-gradient(135deg,${skin.body} 0 55%,${skin.stripe} 55% 100%)`;

      btn.innerHTML = `
        <div class="skin-swatch" style="${swatchStyle}"></div>
        <div class="skin-name">${skin.name}</div>
        <div class="skin-req">${unlocked ? (selected ? '✅ Equipped' : 'Tap to Equip') : `🔒 ${skin.stars} ⭐`}</div>
      `;
      btn.onclick = () => {
        audio.uiClick();
        if (!unlocked) return;
        save.selectedSkin = skin.id;
        writeSave(save);
        renderGarageSkins();
      };
      el.garageSkins.appendChild(btn);
    }

    const active = TRUCK_SKINS.find(s => s.id === save.selectedSkin) || TRUCK_SKINS[0];
    el.garageTruckName.textContent = active.name;
    el.garageTruckDesc.textContent = active.desc;
  }

  function startGaragePreviewLoop() {
    if (garageAnimId) cancelAnimationFrame(garageAnimId);
    const gctx = el.garageCanvas.getContext('2d');
    const sampleCountry = COUNTRIES[currentIndex] || COUNTRIES[0];
    const flagEntry = getFlagImage(sampleCountry.iso2);

    function tick() {
      if (el.garageModal.classList.contains('hidden')) { garageAnimId = null; return; }
      garageWheelPhase += 0.16;
      gctx.clearRect(0, 0, el.garageCanvas.width, el.garageCanvas.height);
      const bob = Math.sin(garageWheelPhase * 0.6) * 4;
      drawTruckSprite(gctx, {
        x: el.garageCanvas.width * 0.5,
        y: el.garageCanvas.height * 0.52 + bob,
        angle: -0.14 + Math.sin(garageWheelPhase * 0.25) * 0.08,
        scale: 3.1,
        wheelPhase: garageWheelPhase,
        squash: Math.max(0, Math.sin(garageWheelPhase * 1.2) * 0.05),
        skinId: save.selectedSkin || 'flame',
        flagColors: sampleCountry.colors,
        flagImgEntry: flagEntry,
        tireMode
      });
      garageAnimId = requestAnimationFrame(tick);
    }
    garageAnimId = requestAnimationFrame(tick);
  }

  // --- Drag-Anywhere Slingshot Controls (Tablet-First!) ---
  function updateAimFromPointer() {
    const dx = pointer.startX - pointer.curX;
    const dy = pointer.startY - pointer.curY;
    const dist = Math.hypot(dx, dy);
    const maxPull = Math.min(180, Math.max(110, Math.min(window.innerWidth, window.innerHeight) * 0.26));
    if (dist < 14) {
      pointer.aimPower = 0;
      audio.stopRev();
      return;
    }
    pointer.aimAngle = Math.atan2(dy, dx);
    pointer.aimPower = Math.min(1, (dist - 12) / maxPull);
    audio.updateRev(pointer.aimPower);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (screen !== 'playing' || !sim || sim.shotActive || sim.isCleared()) return;
    audio.unlock();
    tutorialDismissed = true;
    pointer.active = true;
    pointer.id = e.pointerId;
    pointer.startX = e.clientX;
    pointer.startY = e.clientY;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    pointer.aimPower = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointer.active || e.pointerId !== pointer.id) return;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    updateAimFromPointer();
  });

  function finishDrag(e) {
    if (!pointer.active || e.pointerId !== pointer.id) return;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    updateAimFromPointer();
    const power = pointer.aimPower;
    const angle = pointer.aimAngle;
    pointer.active = false;
    pointer.aimPower = 0;
    audio.stopRev();
    if (power >= 0.06 && sim && !sim.shotActive) {
      sim.fireShot(angle, power);
    }
  }
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', () => {
    pointer.active = false;
    pointer.aimPower = 0;
    audio.stopRev();
  });

  // --- Wire Up Buttons ---
  el.btnPlayTour.onclick = () => {
    audio.uiClick();
    // Resume first uncompleted country in tour order, or saved index
    const nextUnplayed = COUNTRIES.findIndex(c => !save.completed[c.iso2]);
    startPlaying(nextUnplayed >= 0 ? nextUnplayed : currentIndex);
  };
  el.btnOpenAtlas.onclick = () => openAtlas('title');
  el.btnOpenGarage.onclick = () => openGarage('title');
  el.btnMysteryToggle.onclick = () => {
    audio.uiClick();
    save.mysteryMode = !save.mysteryMode;
    writeSave(save);
    updateTitleStats();
  };

  el.btnHome.onclick = () => { audio.uiClick(); showTitle(); };
  el.btnHudAtlas.onclick = () => openAtlas('playing');
  el.btnHudGarage.onclick = () => openGarage('playing');
  el.btnResetHole.onclick = () => { audio.uiClick(); loadHole(currentIndex); };
  el.btnMute.onclick = () => {
    save.muted = !save.muted;
    audio.setMuted(save.muted);
    writeSave(save);
    el.btnMute.textContent = save.muted ? '🔇' : '🔊';
    if (!save.muted) audio.uiClick();
  };

  document.querySelectorAll('.tire-btn').forEach(btn => {
    btn.onclick = () => {
      audio.uiClick();
      tireMode = btn.dataset.mode;
      document.querySelectorAll('.tire-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (sim) sim.setTireMode(tireMode);
    };
  });

  el.btnNextCountry.onclick = () => { audio.uiClick(); startPlaying(currentIndex + 1); };
  el.btnReplayHole.onclick = () => { audio.uiClick(); startPlaying(currentIndex); };
  el.btnWinAtlas.onclick = () => { el.winModal.classList.add('hidden'); openAtlas('playing'); };

  el.btnCloseAtlas.onclick = closeAtlas;
  el.btnCloseGarage.onclick = closeGarage;
  el.atlasSearch.oninput = renderAtlasGrid;
  el.atlasFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    audio.uiClick();
    activeFilter = btn.dataset.filter;
    el.atlasFilters.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderAtlasGrid();
  });

  window.addEventListener('resize', () => renderer.resize());

  // --- Main 60fps Loop ---
  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (sim) {
      sim.step(dt);
      renderer.updateEffects(dt, sim);
      renderer.render(sim, {
        aiming: pointer.active && pointer.aimPower >= 0.06,
        aimAngle: pointer.aimAngle,
        aimPower: pointer.aimPower,
        skinId: save.selectedSkin || 'flame',
        mysteryMode: !!save.mysteryMode,
        showTutorial: screen === 'playing' && !tutorialDismissed
      });
    }
    requestAnimationFrame(frame);
  }

  // Expose tiny debug hook for automated browser verification
  window.__GEO_BOWLING__ = {
    getSim: () => sim,
    getCountriesCount: () => COUNTRIES.length,
    jumpToIso: (iso) => {
      const idx = COUNTRIES.findIndex(c => c.iso2 === iso.toLowerCase());
      if (idx >= 0) startPlaying(idx);
    }
  };

  // Boot!
  updateTitleStats();
  loadHole(currentIndex);
  requestAnimationFrame(frame);
})();
