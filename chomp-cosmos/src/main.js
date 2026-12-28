/**
 * Chomp Cosmos v2 — Main Application Bootstrap, 56-Stage Scalable HUD,
 * Visual Evolution Atlas, Cosmetics & 60fps Game Loop
 */

import { REALMS, REALM_BOSSES, STAGES, REALM_STAGES, getStageProgress } from './stages.js';
import {
  TOYBOX_PARTY_GAMES,
  createInitialState,
  startGame,
  continueEndless,
  stepSimulation,
  setStageForTesting,
  warpToStage,
  spawnStarShower,
  triggerCoopTeamWave,
  triggerSiblingSparkleBurst,
  syncPlayerPets,
  triggerHeroEmote,
  triggerMiniGame,
  triggerFever,
  triggerMegaChomp,
  triggerRealmEncounter,
  triggerDiscoParty,
  triggerMysteryBoxSurprise,
  triggerVictoryFinale,
  launchBossRush,
  launchPartyGame,
  spawnSpecial,
  spawnHiddenTreasure,
  spawnHelperBuddy,
  spawnBossEncounter,
  triggerBossWindup,
  boopTitleDioramaAt,
  syncTitleDioramaLayout,
} from './sim.js';
import {
  WHEEL_SLICES,
  createPrizeWheelState,
  startWheelSpin,
  stepPrizeWheel,
  applyWheelPrize,
} from './prize-wheel.js';
import { drawPrizeWheelCanvas, preloadPrizeWheelIcons } from './prize-wheel-render.js';
import { getStageTheme } from './stage-themes.js';
import {
  HATS,
  ACCESSORIES,
  TRAILS,
  PAINTS,
  PETS,
  PET_SIDEKICKS,
  BOSS_TROPHIES,
  MILESTONE_STICKERS,
  MAX_POLAROID_ALBUM,
  getPlayerLoadout,
  setPlayerLoadoutField,
  randomizePlayerLoadout,
  createPolaroidSnapshotData,
  savePolaroidToAlbum,
  loadProgress,
  saveProgress,
  recordRunProgress,
  isHatUnlocked,
  isAccessoryUnlocked,
  isTrailUnlocked,
  isPaintUnlocked,
  isPetUnlocked,
  isStageUnlocked,
  hasBossTrophy,
  hasMilestoneSticker,
  awardBossTrophy,
  awardMilestoneSticker,
  rollTreasureReward,
} from './cosmetics.js';
import {
  getUiIconSvg,
  getEventSvg,
  getHatSvg,
  getAccessorySvg,
  getTrailSvg,
  getPaintSvg,
  getPetSvg,
  getStickerSvg,
} from './icons.js';
import { getStageStickerDataUrl, clearStickerCache, drawDressUpPreview, drawVictorySnapshot } from './sprites.js';
import { getPaintedSpriteCacheStats, clearPaintedSpriteCache } from './sprite-art.js';
import { createAudioEngine } from './audio.js';
import { createRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const overlayTitle = document.getElementById('overlay-title');
const overlayAtlas = document.getElementById('overlay-atlas');
const overlayMap = document.getElementById('overlay-map');
const overlayTrophy = document.getElementById('overlay-trophy');
const overlaySnapshot = document.getElementById('overlay-snapshot');
const overlayWheel = document.getElementById('overlay-wheel');
const overlayVictory = document.getElementById('overlay-victory');
const overlayGameOver = document.getElementById('overlay-gameover');
const dashBtn = document.getElementById('btn-dash');
const dashBtnP2 = document.getElementById('btn-dash-p2');
const emoteBtn = document.getElementById('btn-emote');
const emoteBtnP2 = document.getElementById('btn-emote-p2');
const eventBanner = document.getElementById('event-banner');
const eventIconEl = document.getElementById('event-icon');
const eventBarFill = document.getElementById('event-bar-fill');
const eventCountEl = document.getElementById('event-count');
const eventCountStar = document.getElementById('event-count-star');
const eventCountVal = document.getElementById('event-count-val');
const evoToast = document.getElementById('evo-toast');
const evoToastFrom = document.getElementById('evo-toast-from');
const evoToastTo = document.getElementById('evo-toast-to');
const evoToastArrow = document.getElementById('evo-toast-arrow');
const evoToastNum = document.getElementById('evo-toast-num');
const treasureUnlockToast = document.getElementById('treasure-unlock-toast');
const treasureUnlockSrc = document.getElementById('treasure-unlock-src');
const treasureUnlockArrow = document.getElementById('treasure-unlock-arrow');
const treasureUnlockReward = document.getElementById('treasure-unlock-reward');
const treasureUnlockStar = document.getElementById('treasure-unlock-star');

const hudStageCur = document.getElementById('hud-stage-cur');
const hudStageNum = document.getElementById('hud-stage-num');
const hudStageNext = document.getElementById('hud-stage-next');
const hudEvoFill = document.getElementById('hud-evo-fill');
const hudRealmDots = document.getElementById('hud-realm-dots');
const hudScore = document.getElementById('hud-score');
const hudScoreStar = document.getElementById('hud-score-star');
const hudHearts = document.getElementById('hud-hearts');
const hudHeartsList = document.getElementById('hud-hearts-list');
const hudChillBadge = document.getElementById('hud-chill-badge');
const hudCombo = document.getElementById('hud-combo');
const hudComboIcon = document.getElementById('hud-combo-icon');
const hudComboVal = document.getElementById('hud-combo-val');

const victoryIcons = document.getElementById('victory-icons');
const victoryCrownTop = document.getElementById('victory-crown-top');
const victoryStar = document.getElementById('victory-star');
const victoryScore = document.getElementById('victory-score');
const victorySnapshotCanvas = document.getElementById('victory-snapshot-canvas');
const victorySnapshotCtx = victorySnapshotCanvas ? victorySnapshotCanvas.getContext('2d') : null;
const btnVictoryToybox = document.getElementById('btn-victory-toybox');

const snapshotCanvas = document.getElementById('snapshot-canvas');
const snapshotCtx = snapshotCanvas ? snapshotCanvas.getContext('2d') : null;
const snapshotCameraIcon = document.getElementById('snapshot-camera-icon');
const snapshotTrophyIcon = document.getElementById('snapshot-trophy-icon');
const snapshotBossPill = document.getElementById('snapshot-boss-pill');
const btnSnapshotContinue = document.getElementById('btn-snapshot-continue');
const btnSnapshotWheel = document.getElementById('btn-snapshot-wheel');
const btnSnapshotTrophy = document.getElementById('btn-snapshot-trophy');
const btnSnapshotToybox = document.getElementById('btn-snapshot-toybox');
const btnVictoryWheel = document.getElementById('btn-victory-wheel');
const btnTrophyWheel = document.getElementById('btn-trophy-wheel');
const prizeWheelCanvas = document.getElementById('prize-wheel-canvas');
const prizeWheelCtx = prizeWheelCanvas ? prizeWheelCanvas.getContext('2d') : null;
const btnWheelSpin = document.getElementById('btn-wheel-spin');
const btnWheelClose = document.getElementById('btn-wheel-close');
const wheelHdrIcon = document.getElementById('wheel-hdr-icon');
const wheelSpinCount = document.getElementById('wheel-spin-count');
const wheelPrizePop = document.getElementById('wheel-prize-pop');
const wheelPrizeIcon = document.getElementById('wheel-prize-icon');
const wheelPrizeBadge = document.getElementById('wheel-prize-badge');
const wheelPrizeStarL = document.getElementById('wheel-prize-star-l');
const wheelPrizeStarR = document.getElementById('wheel-prize-star-r');
const gameoverStageIcon = document.getElementById('gameover-stage-icon');
const gameoverStar = document.getElementById('gameover-star');
const gameoverScore = document.getElementById('gameover-score');

const titleBadge = document.getElementById('title-badge');
const evoStrip = document.getElementById('evo-strip');
const titleCosmeticsPanel = document.getElementById('title-cosmetics-panel');
const btnRandomizeOutfit = document.getElementById('btn-randomize-outfit');
const hatPicker = document.getElementById('hat-picker');
const accessoryPicker = document.getElementById('accessory-picker');
const trailPicker = document.getElementById('trail-picker');
const paintPicker = document.getElementById('paint-picker');
const petPicker = document.getElementById('pet-picker');
const btnChillMode = document.getElementById('btn-chill-mode');
const chillToggleIcon = document.getElementById('chill-toggle-icon');

const btnTrophyTitle = document.getElementById('btn-trophy-title');
const trophyTitleIcon = document.getElementById('trophy-title-icon');
const trophyTitleBadge = document.getElementById('trophy-title-badge');
const btnTrophyClose = document.getElementById('btn-trophy-close');
const trophyHdrIcon = document.getElementById('trophy-hdr-icon');
const stickerHdrIcon = document.getElementById('sticker-hdr-icon');
const trophyBossCount = document.getElementById('trophy-boss-count');
const trophyStickerCount = document.getElementById('trophy-sticker-count');
const trophyShelfIconBoss = document.getElementById('trophy-shelf-icon-boss');
const trophyShelfIconSticker = document.getElementById('trophy-shelf-icon-sticker');
const trophyBossGrid = document.getElementById('trophy-boss-grid');
const trophyStickerGrid = document.getElementById('trophy-sticker-grid');
const trophyDressupBar = document.getElementById('trophy-dressup-bar');
const trophySections = document.getElementById('trophy-sections');
const trophyAlbumPanel = document.getElementById('trophy-album-panel');
const trophyAlbumGrid = document.getElementById('trophy-album-grid');
const trophyTabButtons = Array.from(document.querySelectorAll('[data-trophy-tab]'));
const trophyTabIconTrophies = document.getElementById('trophy-tab-icon-trophies');
const trophyTabIconAlbum = document.getElementById('trophy-tab-icon-album');
const trophyAlbumCount = document.getElementById('trophy-album-count');
const playerSwitchButtons = Array.from(document.querySelectorAll('[data-dressup-player]'));
const albumZoomModal = document.getElementById('album-zoom-modal');
const albumZoomCamera = document.getElementById('album-zoom-camera');
const albumZoomIndexEl = document.getElementById('album-zoom-index');
const albumZoomCanvas = document.getElementById('album-zoom-canvas');
const albumZoomCtx = albumZoomCanvas ? albumZoomCanvas.getContext('2d') : null;
const btnAlbumZoomClose = document.getElementById('btn-album-zoom-close');
const btnAlbumZoomPrev = document.getElementById('btn-album-zoom-prev');
const btnAlbumZoomNext = document.getElementById('btn-album-zoom-next');
const trophyHatPicker = document.getElementById('trophy-hat-picker');
const trophyAccessoryPicker = document.getElementById('trophy-accessory-picker');
const trophyPaintPicker = document.getElementById('trophy-paint-picker');
const trophyPetPicker = document.getElementById('trophy-pet-picker');
const trophyPreviewCanvas = document.getElementById('trophy-preview-canvas');
const trophyPreviewCtx = trophyPreviewCanvas ? trophyPreviewCanvas.getContext('2d') : null;

const atlasCountEl = document.getElementById('atlas-count');
const atlasStarIcon = document.getElementById('atlas-star-icon');
const atlasRealmTabs = document.getElementById('atlas-realm-tabs');
const atlasStageGrid = document.getElementById('atlas-stage-grid');
const atlasBossGrid = document.getElementById('atlas-boss-grid');
const atlasPartyGrid = document.getElementById('atlas-party-grid');
const toyboxTabButtons = Array.from(document.querySelectorAll('[data-toybox-tab]'));
const toyboxTabIconRealms = document.getElementById('toybox-tab-icon-realms');
const toyboxTabIconBosses = document.getElementById('toybox-tab-icon-bosses');
const toyboxTabIconParty = document.getElementById('toybox-tab-icon-party');
const btnAtlas = document.getElementById('btn-atlas');
const btnAtlasTitle = document.getElementById('btn-atlas-title');
const btnToyboxTitle = document.getElementById('btn-toybox-title');
const btnAtlasClose = document.getElementById('btn-atlas-close');
const btnAtlasUnlock = document.getElementById('btn-atlas-unlock');
const btnToyboxMap = document.getElementById('btn-toybox-map');
const btnMapTitle = document.getElementById('btn-map-title');
const btnMapClose = document.getElementById('btn-map-close');
const btnMapToybox = document.getElementById('btn-map-toybox');
const btnMapUnlock = document.getElementById('btn-map-unlock');
const mapHdrIcon = document.getElementById('map-hdr-icon');
const mapProgressNum = document.getElementById('map-progress-num');
const mapCoopPill = document.getElementById('map-coop-pill');
const mapCoopIcon = document.getElementById('map-coop-icon');
const mapKeyIcon = document.getElementById('map-key-icon');
const journeyMapBoard = document.getElementById('journey-map-board');
const journeyMapSvg = document.getElementById('journey-map-svg');
const journeyMapRealms = document.getElementById('journey-map-realms');
const mapWarpPortal = document.getElementById('map-warp-portal');
const atlasKeyIcon = document.getElementById('atlas-key-icon');

const btnHome = document.getElementById('btn-home');
const btnHomeTitle = document.getElementById('btn-home-title');
const btnRestart = document.getElementById('btn-restart');
const btnMute = document.getElementById('btn-mute');
const btnMuteTitle = document.getElementById('btn-mute-title');
const btnMusic = document.getElementById('btn-music');
const btnMusicTitle = document.getElementById('btn-music-title');
const btnPlay = document.getElementById('btn-play');
const btnEndless = document.getElementById('btn-endless');
const btnVictoryReplay = document.getElementById('btn-victory-replay');
const btnVictoryHome = document.getElementById('btn-victory-home');
const btnGameoverReplay = document.getElementById('btn-gameover-replay');
const btnGameoverHome = document.getElementById('btn-gameover-home');
const dashIconEl = document.getElementById('dash-icon');
const dashIconP2El = document.getElementById('dash-icon-p2');
const emoteIconEl = document.getElementById('emote-icon');
const emoteIconP2El = document.getElementById('emote-icon-p2');
const modeButtons = Array.from(document.querySelectorAll('.mode-pill'));

const progress = loadProgress();
const audio = createAudioEngine({ initialMusicMuted: Boolean(progress.musicMuted) });
const renderer = createRenderer(canvas);

let selectedMode = 'adventure';
let atlasOpen = false;
let mapOpen = false;
let trophyOpen = false;
let trophyTab = 'trophies'; // 'trophies' | 'album'
let activeDressUpPlayer = 1; // 1 (cyan ★1) | 2 (pink ♥2)
let albumZoomIndex = -1;
let snapshotOpen = false;
let wheelOpen = false;
let activeSnapshotInfo = null;
let pendingBossSnapshot = null;
let finalePolaroidSavedForRun = false;
let pendingMapWarpTimer = null;
let atlasTab = 'realms'; // 'realms' | 'bosses' | 'party'
let atlasRealmIdx = 0;

const prizeWheel = createPrizeWheelState();

const state = createInitialState({
  mode: selectedMode,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
  selectedHat: progress.selectedHat,
  selectedAccessory: progress.selectedAccessory,
  selectedTrail: progress.selectedTrail,
  selectedPet: progress.selectedPet,
  selectedPaint: progress.selectedPaint,
  selectedHat2: progress.selectedHat2,
  selectedAccessory2: progress.selectedAccessory2,
  selectedPet2: progress.selectedPet2,
  selectedPaint2: progress.selectedPaint2,
  chillMode: Boolean(progress.chillMode),
});

// Showcase the sunlit painted Coral Reef aquarium live behind the Title screen!
setStageForTesting(state, 6);

function makeStickerImg(stageIndex) {
  const url = getStageStickerDataUrl(stageIndex);
  return `<img class="stage-sticker-img" src="${url}" alt="" draggable="false">`;
}

// Mount all static crisp custom SVG icons once!
btnHome.innerHTML = getUiIconSvg('home');
btnHomeTitle.innerHTML = getUiIconSvg('home');
if (btnRandomizeOutfit) btnRandomizeOutfit.innerHTML = getUiIconSvg('dice');
btnAtlas.innerHTML = getUiIconSvg('toybox');
btnAtlasTitle.innerHTML = getUiIconSvg('toybox');
btnToyboxTitle.innerHTML = getUiIconSvg('toybox');
if (btnMapTitle) btnMapTitle.innerHTML = getUiIconSvg('journey_map');
if (btnToyboxMap) btnToyboxMap.innerHTML = getUiIconSvg('journey_map');
if (mapHdrIcon) mapHdrIcon.innerHTML = getUiIconSvg('journey_map');
if (mapCoopIcon) mapCoopIcon.innerHTML = getUiIconSvg('mode_coop');
if (mapKeyIcon) mapKeyIcon.innerHTML = getUiIconSvg('key');
if (btnMapToybox) btnMapToybox.innerHTML = getUiIconSvg('toybox');
if (btnMapClose) btnMapClose.innerHTML = getUiIconSvg('close');
if (treasureUnlockArrow) treasureUnlockArrow.innerHTML = getUiIconSvg('arrow_right');
if (treasureUnlockStar) treasureUnlockStar.innerHTML = getUiIconSvg('star');
btnAtlasClose.innerHTML = getUiIconSvg('close');
btnTrophyClose.innerHTML = getUiIconSvg('close');
if (btnTrophyWheel) btnTrophyWheel.innerHTML = getUiIconSvg('prize_wheel');
if (btnSnapshotWheel) btnSnapshotWheel.innerHTML = getUiIconSvg('prize_wheel');
if (btnVictoryWheel) btnVictoryWheel.innerHTML = getUiIconSvg('prize_wheel');
if (wheelHdrIcon) wheelHdrIcon.innerHTML = getUiIconSvg('prize_wheel');
if (btnWheelClose) btnWheelClose.innerHTML = getUiIconSvg('close');
if (btnWheelSpin) btnWheelSpin.innerHTML = getUiIconSvg('spin_arrow');
if (wheelPrizeStarL) wheelPrizeStarL.innerHTML = getUiIconSvg('star');
if (wheelPrizeStarR) wheelPrizeStarR.innerHTML = getUiIconSvg('star');
if (mapWarpPortal) mapWarpPortal.innerHTML = getUiIconSvg('portal');
trophyTitleIcon.innerHTML = getUiIconSvg('trophy');
trophyHdrIcon.innerHTML = getUiIconSvg('trophy');
stickerHdrIcon.innerHTML = getUiIconSvg('star');
if (trophyTabIconTrophies) trophyTabIconTrophies.innerHTML = getUiIconSvg('trophy');
if (trophyTabIconAlbum) trophyTabIconAlbum.innerHTML = getUiIconSvg('camera');
if (albumZoomCamera) albumZoomCamera.innerHTML = getUiIconSvg('camera');
if (btnAlbumZoomClose) btnAlbumZoomClose.innerHTML = getUiIconSvg('close');
if (btnAlbumZoomPrev) btnAlbumZoomPrev.innerHTML = getUiIconSvg('arrow_left');
if (btnAlbumZoomNext) btnAlbumZoomNext.innerHTML = getUiIconSvg('arrow_right');
trophyShelfIconBoss.innerHTML = getUiIconSvg('trophy');
trophyShelfIconSticker.innerHTML = getUiIconSvg('star');
atlasKeyIcon.innerHTML = getUiIconSvg('key');
atlasStarIcon.innerHTML = getUiIconSvg('star');
toyboxTabIconRealms.innerHTML = getUiIconSvg('atlas');
toyboxTabIconBosses.innerHTML = getUiIconSvg('boss_tab');
toyboxTabIconParty.innerHTML = getUiIconSvg('party_tab');
snapshotCameraIcon.innerHTML = getUiIconSvg('camera');
snapshotTrophyIcon.innerHTML = getUiIconSvg('trophy');
btnSnapshotContinue.innerHTML = getUiIconSvg('play');
btnSnapshotTrophy.innerHTML = getUiIconSvg('trophy');
btnSnapshotToybox.innerHTML = getUiIconSvg('toybox');
btnRestart.innerHTML = getUiIconSvg('restart');
hudScoreStar.innerHTML = getUiIconSvg('star');
hudComboIcon.innerHTML = getUiIconSvg('star');
eventCountStar.innerHTML = getUiIconSvg('star');
dashIconEl.innerHTML = getUiIconSvg('dash');
dashIconP2El.innerHTML = getUiIconSvg('dash');
if (emoteIconEl) emoteIconEl.innerHTML = getUiIconSvg('emote_horn');
if (emoteIconP2El) emoteIconP2El.innerHTML = getUiIconSvg('emote_horn');
btnPlay.innerHTML = getUiIconSvg('play');
evoToastArrow.innerHTML = getUiIconSvg('arrow_right');
victoryCrownTop.innerHTML = getUiIconSvg('crown');
btnVictoryToybox.innerHTML = getUiIconSvg('toybox');

document.getElementById('mode-adventure').innerHTML = getUiIconSvg('mode_adventure');
document.getElementById('mode-turbo').innerHTML = getUiIconSvg('mode_turbo');
document.getElementById('mode-coop').innerHTML = getUiIconSvg('mode_coop');
if (chillToggleIcon) chillToggleIcon.innerHTML = getUiIconSvg('chill_shield');
if (hudChillBadge) hudChillBadge.innerHTML = getUiIconSvg('chill_shield');

function mountTitleStickers() {
  titleBadge.innerHTML = `
    <span class="badge-svg-lg">${makeStickerImg(6)}</span>
    <span class="badge-svg-sm">${getUiIconSvg('star')}</span>
    <span class="badge-svg-lg">${makeStickerImg(52)}</span>
  `;

  // Show 8 iconic realm milestones + "56" pill on the title evolution strip!
  const highlightIndices = [1, 6, 13, 18, 27, 35, 47, 52];
  evoStrip.innerHTML =
    highlightIndices.map((idx, pos) =>
      `<span class="strip-stage">${makeStickerImg(idx)}</span>${pos < highlightIndices.length - 1 ? `<span class="strip-arrow">${getUiIconSvg('arrow_right')}</span>` : ''}`
    ).join('') + `<span class="strip-count-pill">56</span>`;

  victoryIcons.innerHTML = `
    <span class="end-icon-svg">${getUiIconSvg('trophy')}</span>
    <span class="end-icon-svg end-icon-hero-center">${makeStickerImg(STAGES.length - 1)}</span>
    <span class="end-icon-svg">${getUiIconSvg('trophy')}</span>
  `;
  btnEndless.innerHTML = `${makeStickerImg(STAGES.length - 1)}${getUiIconSvg('infinity')}`;
}
mountTitleStickers();
victoryStar.innerHTML = getUiIconSvg('star');
gameoverStar.innerHTML = getUiIconSvg('star');
btnVictoryReplay.innerHTML = getUiIconSvg('restart');
btnVictoryHome.innerHTML = getUiIconSvg('home');
btnGameoverReplay.innerHTML = getUiIconSvg('restart');
btnGameoverHome.innerHTML = getUiIconSvg('home');

// Build heart pips once inside #hud-hearts-list so #hud-chill-badge stays cleanly beside them!
const heartFullSvg = getUiIconSvg('heart_full');
const heartEmptySvg = getUiIconSvg('heart_empty');
const heartContainer = hudHeartsList || hudHearts;
heartContainer.innerHTML = Array.from({ length: 3 }, () => `<span class="heart-pip">${heartFullSvg}</span>`).join('');
const heartEls = Array.from(heartContainer.querySelectorAll('.heart-pip'));

const crownSvg = getUiIconSvg('crown');
const eventSvgCache = {
  bubble_frenzy: getEventSvg('bubble_frenzy'),
  rainbow_rush: getEventSvg('rainbow_rush'),
  vortex_feast: getEventSvg('vortex_feast'),
  comet_rush: getEventSvg('comet_rush'),
  supernova_chain: getEventSvg('supernova_chain'),
  pinata_dash: getEventSvg('pinata_dash'),
  boss_encounter: getEventSvg('boss_encounter'),
  mega_chomp: getEventSvg('mega_chomp'),
  ice_cream_truck: getEventSvg('ice_cream_truck'),
  sneezy_pepper: getEventSvg('sneezy_pepper'),
  meteor_pinata: getEventSvg('meteor_pinata'),
};

let lastHudStageIdx = -1;
let lastHudHearts = -1;
let lastEventType = null;
let lastEvoToastStage = -1;
let lastHudScore = -1;
let lastEvoPct = -1;
let lastEventPct = -1;
let lastEventCount = -1;
let lastComboKey = '';
let lastDashRecharging = null;
let lastDashP2Recharging = null;
let lastEmoteRecharging = null;
let lastEmoteP2Recharging = null;

function renderTrophyPreview() {
  if (!trophyPreviewCtx || !trophyPreviewCanvas) return;
  drawDressUpPreview(
    trophyPreviewCtx,
    trophyPreviewCanvas.width,
    trophyPreviewCanvas.height,
    getPlayerLoadout(state, 1),
    null,
    state.time,
    null,
    null,
    getPlayerLoadout(state, 2),
    activeDressUpPlayer
  );
}

function setActiveDressUpPlayer(playerNum) {
  const next = playerNum === 2 ? 2 : 1;
  activeDressUpPlayer = next;
  playerSwitchButtons.forEach((btn) => {
    const isThis = Number(btn.dataset.dressupPlayer) === next;
    btn.classList.toggle('active', isThis);
    btn.setAttribute('aria-pressed', String(isThis));
  });
  if (titleCosmeticsPanel) {
    titleCosmeticsPanel.classList.toggle('editing-p1', next === 1);
    titleCosmeticsPanel.classList.toggle('editing-p2', next === 2);
  }
  if (trophyDressupBar) {
    trophyDressupBar.classList.toggle('editing-p1', next === 1);
    trophyDressupBar.classList.toggle('editing-p2', next === 2);
  }
  renderCosmeticPickers();
  if (trophyOpen && trophyTab === 'trophies') {
    renderTrophyPreview();
  }
}

playerSwitchButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    setActiveDressUpPlayer(Number(btn.dataset.dressupPlayer) || 1);
    audio.handleEvents([{ type: 'bubble_pop', combo: activeDressUpPlayer === 2 ? 5 : 2 }]);
  });
});

function randomizeSelectedPlayerOutfit(playerNum = activeDressUpPlayer) {
  const targetP = playerNum === 2 ? 2 : 1;
  const picked = randomizePlayerLoadout(progress, targetP, state.rng);
  if (!picked) return null;
  setPlayerLoadoutField(state, targetP, 'hat', picked.hat);
  setPlayerLoadoutField(state, targetP, 'accessory', picked.accessory);
  setPlayerLoadoutField(state, targetP, 'trail', picked.trail);
  setPlayerLoadoutField(state, targetP, 'paint', picked.paint);
  setPlayerLoadoutField(state, targetP, 'pet', picked.pet);
  syncPlayerPets(state);
  renderCosmeticPickers();
  if (trophyOpen && trophyTab === 'trophies') {
    renderTrophyPreview();
  }
  return picked;
}

if (btnRandomizeOutfit) {
  btnRandomizeOutfit.addEventListener('click', () => {
    audio.unlock();
    randomizeSelectedPlayerOutfit(activeDressUpPlayer);
    btnRandomizeOutfit.classList.remove('dice-rolling');
    void btnRandomizeOutfit.offsetWidth;
    btnRandomizeOutfit.classList.add('dice-rolling');
    audio.handleEvents([{ type: 'dice_pop', playerNum: activeDressUpPlayer }]);
  });
}

function buildHatButtonsHtml() {
  const curLook = getPlayerLoadout(state, activeDressUpPlayer);
  return HATS.map((hat) => {
    const unlocked = isHatUnlocked(hat.id, progress);
    const active = curLook.hat === hat.id;
    return `
      <button
        type="button"
        class="cosmetic-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-hat="${hat.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${hat.id} hat"
      >
        ${getHatSvg(hat.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');
}

function buildAccessoryButtonsHtml() {
  const curLook = getPlayerLoadout(state, activeDressUpPlayer);
  return ACCESSORIES.map((acc) => {
    const unlocked = isAccessoryUnlocked(acc.id, progress);
    const active = (curLook.accessory || 'none') === acc.id;
    return `
      <button
        type="button"
        class="cosmetic-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-accessory="${acc.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${acc.id} accessory"
      >
        ${getAccessorySvg(acc.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');
}

function wireHatButtons(container) {
  if (!container) return;
  container.querySelectorAll('[data-hat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.hat;
      if (!isHatUnlocked(id, progress)) return;
      setPlayerLoadoutField(state, activeDressUpPlayer, 'hat', id);
      setPlayerLoadoutField(progress, activeDressUpPlayer, 'hat', id);
      saveProgress(progress);
      renderCosmeticPickers();
      if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
      audio.handleEvents([{ type: 'bubble_pop', combo: 3 }]);
    });
  });
}

function wireAccessoryButtons(container) {
  if (!container) return;
  container.querySelectorAll('[data-accessory]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.accessory;
      if (!isAccessoryUnlocked(id, progress)) return;
      setPlayerLoadoutField(state, activeDressUpPlayer, 'accessory', id);
      setPlayerLoadoutField(progress, activeDressUpPlayer, 'accessory', id);
      saveProgress(progress);
      renderCosmeticPickers();
      if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
      audio.handleEvents([{ type: 'bubble_pop', combo: 4 }]);
    });
  });
}

function buildPaintButtonsHtml() {
  const curLook = getPlayerLoadout(state, activeDressUpPlayer);
  return PAINTS.map((pt) => {
    const unlocked = isPaintUnlocked(pt.id, progress);
    const active = (curLook.paint || 'original') === pt.id;
    return `
      <button
        type="button"
        class="cosmetic-btn paint-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-paint="${pt.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${pt.id} hero paint"
      >
        ${getPaintSvg(pt.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');
}

function wirePaintButtons(container) {
  if (!container) return;
  container.querySelectorAll('[data-paint]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.paint;
      if (!isPaintUnlocked(id, progress)) return;
      setPlayerLoadoutField(state, activeDressUpPlayer, 'paint', id);
      setPlayerLoadoutField(progress, activeDressUpPlayer, 'paint', id);
      saveProgress(progress);
      renderCosmeticPickers();
      if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
      audio.handleEvents([{ type: 'bubble_pop', combo: 6 }]);
    });
  });
}

function buildPetButtonsHtml() {
  const curLook = getPlayerLoadout(state, activeDressUpPlayer);
  return PETS.map((pet) => {
    const unlocked = isPetUnlocked(pet.id, progress);
    const active = (curLook.pet || 'none') === pet.id;
    return `
      <button
        type="button"
        class="cosmetic-btn pet-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-pet="${pet.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${pet.id} pet sidekick"
      >
        ${getPetSvg(pet.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');
}

function wirePetButtons(container) {
  if (!container) return;
  container.querySelectorAll('[data-pet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.pet;
      if (!isPetUnlocked(id, progress)) return;
      setPlayerLoadoutField(state, activeDressUpPlayer, 'pet', id);
      setPlayerLoadoutField(progress, activeDressUpPlayer, 'pet', id);
      syncPlayerPets(state);
      saveProgress(progress);
      renderCosmeticPickers();
      if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
      audio.handleEvents([{ type: 'pet_nibble', petId: id }]);
    });
  });
}

function syncChillModeUi() {
  const active = Boolean(state.chillMode);
  if (btnChillMode) {
    btnChillMode.classList.toggle('active', active);
    btnChillMode.setAttribute('aria-pressed', String(active));
  }
  if (hudChillBadge) {
    hudChillBadge.classList.toggle('hidden', !active);
  }
  if (hudHearts) {
    hudHearts.classList.toggle('chill-active', active);
  }
}

function setChillMode(val) {
  const next = Boolean(val);
  state.chillMode = next;
  progress.chillMode = next;
  saveProgress(progress);
  syncChillModeUi();
}

function toggleChillMode() {
  audio.unlock();
  setChillMode(!state.chillMode);
  audio.handleEvents([{ type: state.chillMode ? 'chill_boing' : 'bubble_pop', combo: 3 }]);
}

if (btnChillMode) {
  btnChillMode.addEventListener('click', () => toggleChillMode());
}
syncChillModeUi();

function syncTrophyTitleBadge() {
  if (!trophyTitleBadge) return;
  const total = (progress.bossesDefeated?.length || 0) + (progress.stickersEarned?.length || 0);
  trophyTitleBadge.textContent = String(total);
}

function renderCosmeticPickers() {
  const hatHtml = buildHatButtonsHtml();
  const accHtml = buildAccessoryButtonsHtml();
  const paintHtml = buildPaintButtonsHtml();
  const petHtml = buildPetButtonsHtml();

  hatPicker.innerHTML = hatHtml;
  if (accessoryPicker) accessoryPicker.innerHTML = accHtml;
  if (paintPicker) paintPicker.innerHTML = paintHtml;
  if (petPicker) petPicker.innerHTML = petHtml;
  if (trophyHatPicker) trophyHatPicker.innerHTML = hatHtml;
  if (trophyAccessoryPicker) trophyAccessoryPicker.innerHTML = accHtml;
  if (trophyPaintPicker) trophyPaintPicker.innerHTML = paintHtml;
  if (trophyPetPicker) trophyPetPicker.innerHTML = petHtml;

  trailPicker.innerHTML = TRAILS.map((tr) => {
    const unlocked = isTrailUnlocked(tr.id, progress);
    const active = state.selectedTrail === tr.id;
    return `
      <button
        type="button"
        class="cosmetic-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}"
        data-trail="${tr.id}"
        aria-pressed="${String(active)}"
        aria-disabled="${String(!unlocked)}"
        aria-label="${tr.id} trail"
      >
        ${getTrailSvg(tr.id)}
        ${unlocked ? '' : `<span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`}
      </button>
    `;
  }).join('');

  wireHatButtons(hatPicker);
  wireHatButtons(trophyHatPicker);
  wireAccessoryButtons(accessoryPicker);
  wireAccessoryButtons(trophyAccessoryPicker);
  wirePaintButtons(paintPicker);
  wirePaintButtons(trophyPaintPicker);
  wirePetButtons(petPicker);
  wirePetButtons(trophyPetPicker);

  trailPicker.querySelectorAll('[data-trail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const id = btn.dataset.trail;
      if (!isTrailUnlocked(id, progress)) return;
      state.selectedTrail = id;
      progress.selectedTrail = id;
      saveProgress(progress);
      renderCosmeticPickers();
      audio.handleEvents([{ type: 'bubble_pop', combo: 5 }]);
    });
  });
  syncTrophyTitleBadge();
}

function renderPolaroidAlbum() {
  const album = Array.isArray(progress.polaroidAlbum) ? progress.polaroidAlbum.slice(0, MAX_POLAROID_ALBUM) : [];
  if (trophyAlbumCount) {
    trophyAlbumCount.textContent = `${album.length}/${MAX_POLAROID_ALBUM}`;
  }
  if (!trophyAlbumGrid) return;

  const cardsHtml = [];
  for (let i = 0; i < MAX_POLAROID_ALBUM; i++) {
    const entry = album[i];
    if (entry) {
      const stageTag = entry.kind === 'finale' ? '56/56' : `#${entry.stageIndex + 1}`;
      cardsHtml.push(`
        <button
          type="button"
          class="album-polaroid-card"
          data-album-index="${i}"
          aria-label="Victory Polaroid ${i + 1}"
        >
          <span class="album-slot-badge">${stageTag}</span>
          <canvas class="album-polaroid-canvas" width="280" height="214" data-album-canvas="${i}" aria-hidden="true"></canvas>
        </button>
      `);
    } else {
      cardsHtml.push(`
        <div class="album-polaroid-empty" aria-label="Empty Polaroid slot ${i + 1}">
          <span class="album-empty-cam">${getUiIconSvg('camera')}</span>
          <span class="album-empty-num">${i + 1}</span>
        </div>
      `);
    }
  }
  trophyAlbumGrid.innerHTML = cardsHtml.join('');

  trophyAlbumGrid.querySelectorAll('[data-album-canvas]').forEach((c) => {
    const idx = Number(c.dataset.albumCanvas);
    const entry = album[idx];
    if (!entry) return;
    const ctx = c.getContext('2d');
    if (ctx) {
      drawVictorySnapshot(ctx, c.width, c.height, entry, { albumEntry: entry }, state.time + idx * 0.7);
    }
  });

  trophyAlbumGrid.querySelectorAll('[data-album-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      openAlbumZoom(Number(btn.dataset.albumIndex) || 0);
      audio.handleEvents([{ type: 'bubble_pop', combo: 4 }]);
    });
  });
}

function openAlbumZoom(idx) {
  const album = Array.isArray(progress.polaroidAlbum) ? progress.polaroidAlbum : [];
  if (album.length === 0) return;
  albumZoomIndex = Math.max(0, Math.min(album.length - 1, Number(idx) || 0));
  if (albumZoomIndexEl) {
    albumZoomIndexEl.textContent = `${albumZoomIndex + 1} / ${album.length}`;
  }
  if (btnAlbumZoomPrev) btnAlbumZoomPrev.disabled = album.length <= 1;
  if (btnAlbumZoomNext) btnAlbumZoomNext.disabled = album.length <= 1;
  if (albumZoomModal) albumZoomModal.classList.remove('hidden');
  if (albumZoomCtx && album[albumZoomIndex]) {
    drawVictorySnapshot(
      albumZoomCtx,
      albumZoomCanvas.width,
      albumZoomCanvas.height,
      album[albumZoomIndex],
      { albumEntry: album[albumZoomIndex] },
      state.time
    );
  }
}

function closeAlbumZoom() {
  albumZoomIndex = -1;
  if (albumZoomModal) albumZoomModal.classList.add('hidden');
}

function selectTrophyTab(tab) {
  trophyTab = tab === 'album' ? 'album' : 'trophies';
  trophyTabButtons.forEach((b) => {
    const active = b.dataset.trophyTab === trophyTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  const showAlbum = trophyTab === 'album';
  if (trophyDressupBar) trophyDressupBar.classList.toggle('hidden', showAlbum);
  if (trophySections) trophySections.classList.toggle('hidden', showAlbum);
  if (trophyAlbumPanel) trophyAlbumPanel.classList.toggle('hidden', !showAlbum);
  if (showAlbum) {
    renderPolaroidAlbum();
  } else {
    closeAlbumZoom();
    renderTrophyPreview();
  }
}

trophyTabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    selectTrophyTab(btn.dataset.trophyTab || 'trophies');
    audio.handleEvents([{ type: 'bubble_pop', combo: 3 }]);
  });
});

if (btnAlbumZoomClose) btnAlbumZoomClose.addEventListener('click', closeAlbumZoom);
if (albumZoomModal) {
  albumZoomModal.addEventListener('click', (e) => {
    if (e.target === albumZoomModal) closeAlbumZoom();
  });
}
if (btnAlbumZoomPrev) {
  btnAlbumZoomPrev.addEventListener('click', () => {
    const len = progress.polaroidAlbum?.length || 0;
    if (len <= 1) return;
    audio.unlock();
    openAlbumZoom((albumZoomIndex - 1 + len) % len);
    audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
  });
}
if (btnAlbumZoomNext) {
  btnAlbumZoomNext.addEventListener('click', () => {
    const len = progress.polaroidAlbum?.length || 0;
    if (len <= 1) return;
    audio.unlock();
    openAlbumZoom((albumZoomIndex + 1) % len);
    audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
  });
}

function renderTrophyRoom() {
  const bossCount = progress.bossesDefeated?.length || 0;
  const stickerCount = progress.stickersEarned?.length || 0;
  const albumCount = progress.polaroidAlbum?.length || 0;
  trophyBossCount.textContent = `${bossCount} / ${BOSS_TROPHIES.length}`;
  trophyStickerCount.textContent = `${stickerCount} / ${MILESTONE_STICKERS.length}`;
  if (trophyAlbumCount) trophyAlbumCount.textContent = `${albumCount}/${MAX_POLAROID_ALBUM}`;
  syncTrophyTitleBadge();

  trophyBossGrid.innerHTML = BOSS_TROPHIES.map((b, i) => {
    const earned = hasBossTrophy(progress, b.id);
    return `
      <div
        class="trophy-slot${earned ? ' earned' : ' locked'}"
        data-boss-trophy="${b.id}"
        style="--slot-accent: ${b.accentColor};"
        aria-label="Boss trophy ${i + 1} ${earned ? 'earned' : 'locked'}"
      >
        <span class="slot-num">${i + 1}</span>
        ${earned ? `<span class="slot-sparkle">${getUiIconSvg('star')}</span>` : ''}
        <span class="trophy-art">
          <img src="assets/sprites/${b.spriteKey}.webp" alt="" draggable="false">
        </span>
        <span class="trophy-pedestal-base" aria-hidden="true"></span>
        ${earned ? '' : `<span class="slot-lock">${getUiIconSvg('lock')}</span>`}
      </div>
    `;
  }).join('');

  trophyStickerGrid.innerHTML = MILESTONE_STICKERS.map((st, i) => {
    const earned = hasMilestoneSticker(progress, st.id);
    return `
      <div
        class="sticker-slot${earned ? ' earned' : ' locked'}"
        data-milestone-sticker="${st.id}"
        style="--slot-accent: ${st.accent}; --slot-bg: ${st.bg};"
        aria-label="Milestone sticker ${i + 1} ${earned ? 'earned' : 'locked'}"
      >
        ${earned ? `<span class="slot-sparkle">${getUiIconSvg('star')}</span>` : ''}
        <span class="sticker-art">${getStickerSvg(st.id)}</span>
        ${earned ? '' : `<span class="slot-lock">${getUiIconSvg('lock')}</span>`}
      </div>
    `;
  }).join('');

  renderCosmeticPickers();
  selectTrophyTab(trophyTab);
}

function openTrophyRoom(tabOverride = null) {
  audio.unlock();
  if (tabOverride === 'trophies' || tabOverride === 'album') {
    trophyTab = tabOverride;
  } else {
    trophyTab = 'trophies';
  }
  atlasOpen = false;
  mapOpen = false;
  wheelOpen = false;
  closeAlbumZoom();
  overlayAtlas.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
  if (overlayWheel) overlayWheel.classList.add('hidden');
  trophyOpen = true;
  renderTrophyRoom();
  overlayTrophy.classList.remove('hidden');
  if (trophyTab === 'trophies') {
    renderTrophyPreview();
  }
}

function closeTrophyRoom() {
  trophyOpen = false;
  closeAlbumZoom();
  overlayTrophy.classList.add('hidden');
}

function getRewardIconHtml(kind, id) {
  if (kind === 'hat') return getHatSvg(id);
  if (kind === 'accessory') return getAccessorySvg(id);
  if (kind === 'trail') return getTrailSvg(id);
  if (kind === 'paint') return getPaintSvg(id);
  if (kind === 'pet') return getPetSvg(id);
  if (kind === 'sticker') return getStickerSvg(id);
  if (kind === 'event') return getEventSvg(id);
  return getUiIconSvg(id || 'star');
}

function renderWheelPrizeOutcome(outcome) {
  if (!wheelPrizePop || !outcome) return;
  if (wheelPrizeIcon) {
    wheelPrizeIcon.innerHTML = getRewardIconHtml(outcome.rewardKind, outcome.rewardId);
  }
  if (wheelPrizeBadge) {
    wheelPrizeBadge.textContent = outcome.badgeNum || `+${outcome.starsAwarded}`;
  }
  wheelPrizePop.classList.remove('hidden');
}

function handlePrizeWheelEvents(events) {
  if (!events || events.length === 0) return;
  audio.handleEvents(events);
  for (const ev of events) {
    if (ev.type === 'wheel_win') {
      const outcome = applyWheelPrize(ev.slice, {
        state,
        progress,
        rng: state.rng,
        callbacks: {
          spawnStarShower,
          triggerMegaChomp,
          triggerDiscoParty,
          triggerFever,
          syncPlayerPets,
        },
      });
      prizeWheel.lastOutcome = outcome;
      if (btnWheelSpin) btnWheelSpin.classList.remove('spinning');
      renderWheelPrizeOutcome(outcome);
      renderCosmeticPickers();
      if (state.phase === 'playing') syncHud();
    }
  }
}

function openPrizeWheel() {
  audio.unlock();
  preloadPrizeWheelIcons();
  atlasOpen = false;
  mapOpen = false;
  trophyOpen = false;
  snapshotOpen = false;
  state.snapshotActive = false;
  overlayAtlas.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
  overlayTrophy.classList.add('hidden');
  overlaySnapshot.classList.add('hidden');
  wheelOpen = true;
  if (wheelSpinCount) wheelSpinCount.textContent = String(prizeWheel.spinCount || 0);
  if (wheelPrizePop && !prizeWheel.celebrating) {
    wheelPrizePop.classList.add('hidden');
  }
  if (btnWheelSpin) btnWheelSpin.classList.toggle('spinning', Boolean(prizeWheel.spinning));
  if (overlayWheel) overlayWheel.classList.remove('hidden');
  if (prizeWheelCtx) {
    drawPrizeWheelCanvas(prizeWheelCtx, prizeWheelCanvas.width, prizeWheelCanvas.height, prizeWheel);
  }
}

function closePrizeWheel() {
  wheelOpen = false;
  if (overlayWheel) overlayWheel.classList.add('hidden');
}

function spinPrizeWheel(targetSliceIndex = null) {
  audio.unlock();
  preloadPrizeWheelIcons();
  const started = startWheelSpin(prizeWheel, { rng: state.rng, targetSliceIndex });
  if (!started) return false;
  if (wheelSpinCount) wheelSpinCount.textContent = String(prizeWheel.spinCount);
  if (wheelPrizePop) wheelPrizePop.classList.add('hidden');
  if (btnWheelSpin) btnWheelSpin.classList.add('spinning');
  audio.handleEvents([{ type: 'wheel_peg', speed: 0.9 }]);
  return true;
}

function renderAtlas() {
  const unlockedTotal = progress.sandboxAllUnlocked ? STAGES.length : (progress.maxStageReached + 1);
  if (atlasTab === 'bosses') {
    atlasCountEl.textContent = `${progress.bossesDefeated?.length || 0} / ${REALM_BOSSES.length}`;
  } else if (atlasTab === 'party') {
    atlasCountEl.textContent = `${TOYBOX_PARTY_GAMES.length} / ${TOYBOX_PARTY_GAMES.length}`;
  } else {
    atlasCountEl.textContent = `${unlockedTotal} / ${STAGES.length}`;
  }

  btnAtlasUnlock.classList.toggle('active', Boolean(progress.sandboxAllUnlocked));
  btnAtlasUnlock.setAttribute('aria-pressed', String(Boolean(progress.sandboxAllUnlocked)));
  btnAtlasUnlock.classList.toggle('hidden', atlasTab !== 'realms');

  toyboxTabButtons.forEach((b) => {
    const active = b.dataset.toyboxTab === atlasTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });

  atlasRealmTabs.classList.toggle('hidden', atlasTab !== 'realms');
  atlasStageGrid.classList.toggle('hidden', atlasTab !== 'realms');
  atlasBossGrid.classList.toggle('hidden', atlasTab !== 'bosses');
  atlasPartyGrid.classList.toggle('hidden', atlasTab !== 'party');

  if (atlasTab === 'bosses') {
    atlasBossGrid.innerHTML = REALM_BOSSES.map((b, idx) => {
      const realm = REALMS[b.realmIndex] || REALMS[0];
      const earned = hasBossTrophy(progress, b.id);
      return `
        <button
          type="button"
          class="atlas-boss-card${earned ? ' defeated' : ''}"
          data-boss-rush="${b.realmIndex}"
          style="--boss-bg: url('${realm.bgAsset}'); --boss-accent: ${b.accentColor};"
          aria-label="Boss Fight ${idx + 1}"
        >
          <span class="atlas-stage-num">#${idx + 1}</span>
          ${earned ? `<span class="boss-card-trophy">${getUiIconSvg('trophy')}</span>` : ''}
          <span class="boss-card-art">
            <img src="assets/sprites/${b.spriteKey}.webp" alt="" draggable="false">
          </span>
          <span class="atlas-jump-badge">${getUiIconSvg('play')}</span>
        </button>
      `;
    }).join('');

    atlasBossGrid.querySelectorAll('[data-boss-rush]').forEach((card) => {
      card.addEventListener('click', () => {
        audio.unlock();
        const rIdx = Number(card.dataset.bossRush) || 0;
        atlasOpen = false;
        snapshotOpen = false;
        overlayAtlas.classList.add('hidden');
        overlaySnapshot.classList.add('hidden');
        if (state.phase !== 'playing') {
          startGame(state, selectedMode);
        }
        launchBossRush(state, rIdx);
        lastHudStageIdx = -1;
        syncOverlays();
        syncHud();
        audio.handleEvents(state.tickEvents);
      });
    });
    return;
  }

  if (atlasTab === 'party') {
    atlasPartyGrid.innerHTML = TOYBOX_PARTY_GAMES.map((pg, idx) => {
      const iconHtml = pg.iconKind === 'sticker'
        ? getStickerSvg(pg.iconId)
        : getEventSvg(pg.iconId);
      return `
        <button
          type="button"
          class="atlas-party-card"
          data-party-launch="${pg.id}"
          style="--party-bg: ${pg.bg}; --party-accent: ${pg.accent};"
          aria-label="Party Mini-Game ${idx + 1}"
        >
          <span class="atlas-stage-num">#${idx + 1}</span>
          <span class="party-card-art">${iconHtml}</span>
          <span class="atlas-jump-badge">${getUiIconSvg('play')}</span>
        </button>
      `;
    }).join('');

    atlasPartyGrid.querySelectorAll('[data-party-launch]').forEach((card) => {
      card.addEventListener('click', () => {
        audio.unlock();
        const pId = card.dataset.partyLaunch;
        atlasOpen = false;
        snapshotOpen = false;
        overlayAtlas.classList.add('hidden');
        overlaySnapshot.classList.add('hidden');
        if (state.phase !== 'playing') {
          startGame(state, selectedMode);
        }
        launchPartyGame(state, pId);
        lastHudStageIdx = -1;
        syncOverlays();
        syncHud();
        audio.handleEvents(state.tickEvents);
      });
    });
    return;
  }

  const activeRealm = REALMS[atlasRealmIdx] || REALMS[0];
  atlasStageGrid.style.setProperty('--realm-accent', activeRealm.accent);

  atlasRealmTabs.innerHTML = REALMS.map((realm) => {
    const realmList = REALM_STAGES[realm.index] || [];
    const realmUnlockedCount = realmList.filter((s) => isStageUnlocked(s.index, progress)).length;
    const realmDone = realmUnlockedCount === realmList.length && realmList.length > 0;
    return `
      <button
        type="button"
        class="realm-tab${realm.index === atlasRealmIdx ? ' active' : ''}${realmDone ? ' completed' : ''}"
        data-realm="${realm.index}"
        style="--tab-bg: url('${realm.bgAsset}'); --tab-accent: ${realm.accent};"
        role="tab"
        aria-selected="${String(realm.index === atlasRealmIdx)}"
        aria-label="Realm ${realm.index + 1}"
      >
        <span class="realm-tab-sticker">${makeStickerImg(realm.iconStageIndex)}</span>
        <span class="realm-tab-pip">${realmDone ? '★' : `${realmUnlockedCount}/${realmList.length}`}</span>
      </button>
    `;
  }).join('');

  const stagesInRealm = REALM_STAGES[atlasRealmIdx] || [];
  atlasStageGrid.innerHTML = stagesInRealm.map((st) => {
    const unlocked = isStageUnlocked(st.index, progress);
    const isCur = state.phase === 'playing' && state.stageIndex === st.index;
    const theme = getStageTheme(st.index);
    return `
      <button
        type="button"
        class="atlas-stage-card${unlocked ? ' unlocked' : ' locked'}${isCur ? ' current' : ''}"
        data-stage-jump="${st.index}"
        style="--card-bg: url('${activeRealm.bgAsset}'); --card-grad: ${theme.cardGrad}; --card-glow: ${theme.glow}; --card-accent: ${theme.accent};"
        aria-disabled="${String(!unlocked)}"
        aria-label="Stage ${st.index + 1}"
      >
        <span class="atlas-stage-num">#${st.index + 1}</span>
        ${unlocked ? `<span class="atlas-stage-emblem" aria-hidden="true">${st.icon}</span>` : ''}
        ${unlocked
          ? `<span class="atlas-pedestal"><span class="atlas-stage-sticker">${makeStickerImg(st.index)}</span></span>
             <span class="atlas-jump-badge">${getUiIconSvg('play')}</span>`
          : `<span class="atlas-mystery-medallion">
               <span class="atlas-mystery-q">?</span>
             </span>
             <span class="cosmetic-lock">${getUiIconSvg('lock')}</span>`
        }
      </button>
    `;
  }).join('');

  atlasRealmTabs.querySelectorAll('[data-realm]').forEach((tab) => {
    tab.addEventListener('click', () => {
      audio.unlock();
      atlasRealmIdx = Number(tab.dataset.realm) || 0;
      renderAtlas();
      audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
    });
  });

  atlasStageGrid.querySelectorAll('[data-stage-jump]').forEach((card) => {
    card.addEventListener('click', () => {
      audio.unlock();
      const idx = Number(card.dataset.stageJump);
      if (!isStageUnlocked(idx, progress)) {
        // Playfully spotlight the Golden Toybox Key so a 3-year-old or parent immediately sees how to unlock all!
        btnAtlasUnlock.classList.remove('nudge');
        void btnAtlasUnlock.offsetWidth;
        btnAtlasUnlock.classList.add('nudge');
        audio.handleEvents([{ type: 'clam_boop', remaining: 1 }]);
        return;
      }
      atlasOpen = false;
      snapshotOpen = false;
      overlayAtlas.classList.add('hidden');
      overlaySnapshot.classList.add('hidden');
      if (state.phase !== 'playing') {
        startGame(state, selectedMode);
      }
      setStageForTesting(state, idx);
      lastHudStageIdx = -1;
      syncOverlays();
      syncHud();
      audio.handleEvents([{ type: 'evolve', stageIndex: idx }]);
    });
  });
}

function openVictorySnapshot(info = {}) {
  activeSnapshotInfo = {
    kind: info.kind || 'boss',
    bossId: info.bossId || null,
    bossSpriteKey: info.bossSpriteKey || null,
    realmIndex: info.realmIndex ?? STAGES[state.stageIndex]?.realmIndex ?? 0,
  };
  snapshotOpen = true;
  state.snapshotActive = true;
  atlasOpen = false;
  trophyOpen = false;
  overlayAtlas.classList.add('hidden');
  overlayTrophy.classList.add('hidden');
  // Seed joyful cosmic fireworks framing the Polaroid celebration card!
  state.finaleFireworks = [
    { xFrac: 0.13, yFrac: 0.22, color: '#fde047', radius: 150, spokes: 16, spin: 0.2, life: 1.32, maxLife: 1.75 },
    { xFrac: 0.87, yFrac: 0.22, color: '#38f8ff', radius: 155, spokes: 18, spin: 0.6, life: 1.18, maxLife: 1.75 },
    { xFrac: 0.14, yFrac: 0.74, color: '#ff52d9', radius: 140, spokes: 16, spin: 1.0, life: 1.24, maxLife: 1.75 },
    { xFrac: 0.86, yFrac: 0.74, color: '#7bf1a8', radius: 145, spokes: 18, spin: 1.4, life: 1.12, maxLife: 1.75 },
    { xFrac: 0.5, yFrac: 0.1, color: '#ff9e3d', radius: 125, spokes: 16, spin: 1.8, life: 1.28, maxLife: 1.75 },
  ];
  snapshotBossPill.textContent = activeSnapshotInfo.kind === 'finale'
    ? '56 / 56'
    : `#${(activeSnapshotInfo.realmIndex ?? 0) + 1}`;
  overlaySnapshot.classList.remove('hidden');
  if (snapshotCtx) {
    drawVictorySnapshot(snapshotCtx, snapshotCanvas.width, snapshotCanvas.height, state, activeSnapshotInfo, state.time);
  }
}

function closeVictorySnapshot() {
  snapshotOpen = false;
  state.snapshotActive = false;
  activeSnapshotInfo = null;
  overlaySnapshot.classList.add('hidden');
}

function openAtlas(tabOverride = null) {
  audio.unlock();
  if (tabOverride === 'realms' || tabOverride === 'bosses' || tabOverride === 'party') {
    atlasTab = tabOverride;
  }
  snapshotOpen = false;
  trophyOpen = false;
  mapOpen = false;
  wheelOpen = false;
  overlaySnapshot.classList.add('hidden');
  overlayTrophy.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
  if (overlayWheel) overlayWheel.classList.add('hidden');
  atlasOpen = true;
  atlasRealmIdx = state.phase === 'playing' ? STAGES[state.stageIndex].realmIndex : 0;
  renderAtlas();
  overlayAtlas.classList.remove('hidden');
}

function closeAtlas() {
  atlasOpen = false;
  trophyOpen = false;
  mapOpen = false;
  wheelOpen = false;
  overlayAtlas.classList.add('hidden');
  overlayTrophy.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
  if (overlayWheel) overlayWheel.classList.add('hidden');
}

function getJourneyCurrentStageIndex() {
  if (state.phase === 'playing' || state.phase === 'victory') {
    return Math.max(0, Math.min(STAGES.length - 1, state.stageIndex || 0));
  }
  return Math.max(0, Math.min(STAGES.length - 1, progress.maxStageReached || 0));
}

function renderJourneyMap() {
  if (!journeyMapRealms || !journeyMapSvg) return;
  const currentIdx = getJourneyCurrentStageIndex();
  const currentRealmIdx = STAGES[currentIdx]?.realmIndex ?? 0;
  const isCoopView = selectedMode === 'coop' || state.isCoop;

  if (mapProgressNum) {
    mapProgressNum.textContent = `${currentIdx + 1} / ${STAGES.length}`;
  }
  if (mapCoopPill) {
    mapCoopPill.classList.toggle('hidden', !isCoopView);
  }
  if (btnMapUnlock) {
    btnMapUnlock.classList.toggle('active', Boolean(progress.sandboxAllUnlocked));
    btnMapUnlock.setAttribute('aria-pressed', String(Boolean(progress.sandboxAllUnlocked)));
  }

  // Draw glowing serpentine S-curve connecting all 10 realms (Row 1: 1→5, glowing right U-turn, Row 2: 6→10 right-to-left!)
  const pathPoints = [
    [95, 132], [290, 132], [485, 132], [680, 132], [875, 132],
    [875, 372], [680, 372], [485, 372], [290, 372], [95, 372],
  ];
  const fullPathD = [
    'M 95 132 L 948 132',
    'C 992 132, 992 372, 948 372',
    'L 95 372',
  ].join(' ');

  // Highlighted golden-cyan completed trail up to the active realm!
  let progPathD = '';
  if (currentRealmIdx <= 4) {
    const endX = pathPoints[currentRealmIdx][0];
    progPathD = `M 95 132 L ${endX} 132`;
  } else {
    const endX = pathPoints[currentRealmIdx][0];
    progPathD = `M 95 132 L 948 132 C 992 132, 992 372, 948 372 L ${endX} 372`;
  }

  journeyMapSvg.innerHTML = `
    <defs>
      <linearGradient id="jmap_grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#4ade80"/>
        <stop offset="50%" stop-color="#fde047"/>
        <stop offset="100%" stop-color="#38f8ff"/>
      </linearGradient>
    </defs>
    <path d="${fullPathD}" fill="none" stroke="rgba(186, 230, 253, 0.34)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${fullPathD}" fill="none" stroke="rgba(255, 255, 255, 0.52)" stroke-width="5" stroke-dasharray="14 14" stroke-linecap="round"/>
    <path d="${progPathD}" fill="none" stroke="url(#jmap_grad)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
  `;

  // Serpentine visual order: Top row left-to-right (0..4), Bottom row right-to-left (9..5) so path flows naturally!
  const visualOrder = [0, 1, 2, 3, 4, 9, 8, 7, 6, 5];
  journeyMapRealms.innerHTML = visualOrder.map((rIdx) => {
    const realm = REALMS[rIdx];
    const realmStages = REALM_STAGES[rIdx] || [];
    const isCurrentRealm = rIdx === currentRealmIdx;
    const isCompletedRealm = rIdx < currentRealmIdx || (progress.maxStageReached >= (realmStages[realmStages.length - 1]?.index ?? 0));
    const isFutureRealm = !isCurrentRealm && !isCompletedRealm && !progress.sandboxAllUnlocked;
    const boss = REALM_BOSSES[rIdx];
    const bossDefeated = boss ? hasBossTrophy(progress, boss.id) : false;
    const reverseFlow = rIdx >= 5;

    const nodesHtml = realmStages.map((st) => {
      const unlocked = isStageUnlocked(st.index, progress);
      const isCur = st.index === currentIdx;
      const isDone = st.index < currentIdx;
      const isFinale = st.index === STAGES.length - 1;

      const markerHtml = isCur
        ? `<span class="map-hero-marker" data-coop-marker="${String(isCoopView)}" aria-hidden="true">
             <span class="map-marker-bubble p1">${makeStickerImg(st.index)}</span>
             ${isCoopView ? `<span class="map-marker-bubble p2">${makeStickerImg(st.index)}</span>` : ''}
             <span class="map-marker-pin"></span>
           </span>`
        : '';

      const innerLabel = isFinale && !isCur
        ? `<span class="map-finale-crown">${crownSvg}</span>`
        : String(st.index + 1);

      return `
        <button
          type="button"
          class="map-stage-node tap-warp${unlocked ? ' unlocked' : ' upcoming'}${isDone ? ' done' : ''}${isCur ? ' current' : ''}${isFinale ? ' finale' : ''}"
          data-map-stage="${st.index}"
          aria-current="${isCur ? 'step' : 'false'}"
          aria-label="Warp to Stage ${st.index + 1}"
        >
          ${markerHtml}
          ${innerLabel}
        </button>
      `;
    }).join('');

    const realmWarpStageIdx = isCurrentRealm ? currentIdx : (realmStages[0]?.index ?? 0);

    return `
      <div
        class="map-realm-island${isCurrentRealm ? ' current-realm' : ''}${isCompletedRealm ? ' completed-realm' : ''}${isFutureRealm ? ' future-realm' : ''}"
        data-map-realm="${rIdx}"
        data-realm-warp-stage="${realmWarpStageIdx}"
        role="button"
        tabindex="0"
        aria-label="Warp to Realm ${rIdx + 1}"
        style="--realm-bg: url('${realm.bgAsset}'); --realm-accent: ${realm.accent};"
      >
        <div class="map-realm-top">
          <span class="map-realm-num">${rIdx + 1}</span>
          <span class="map-realm-hero">${makeStickerImg(realm.iconStageIndex)}</span>
          ${bossDefeated
            ? `<span class="map-realm-trophy">${getUiIconSvg('trophy')}</span>`
            : `<span class="map-realm-portal-badge" aria-hidden="true">${getUiIconSvg('portal')}</span>`
          }
        </div>
        <div class="map-realm-nodes${reverseFlow ? ' reverse-flow' : ''}">
          ${nodesHtml}
        </div>
      </div>
    `;
  }).join('');

  journeyMapRealms.querySelectorAll('[data-map-stage]').forEach((node) => {
    node.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(node.dataset.mapStage);
      triggerJourneyWarp(idx, node);
    });
  });

  journeyMapRealms.querySelectorAll('[data-map-realm]').forEach((island) => {
    island.addEventListener('click', () => {
      const idx = Number(island.dataset.realmWarpStage);
      triggerJourneyWarp(idx, island);
    });
    island.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        const idx = Number(island.dataset.realmWarpStage);
        triggerJourneyWarp(idx, island);
      }
    });
  });
}

function showMapWarpPortalAt(stageIndex, anchorEl = null) {
  if (!journeyMapRealms || !journeyMapBoard || !mapWarpPortal) return;
  journeyMapRealms.querySelectorAll('.warping').forEach((el) => el.classList.remove('warping'));
  journeyMapRealms.querySelectorAll('.warping-node').forEach((el) => el.classList.remove('warping-node'));

  const clamped = Math.max(0, Math.min(STAGES.length - 1, Number(stageIndex) || 0));
  const realmIdx = STAGES[clamped]?.realmIndex ?? 0;
  const realmEl = journeyMapRealms.querySelector(`[data-map-realm="${realmIdx}"]`);
  const nodeEl = journeyMapRealms.querySelector(`[data-map-stage="${clamped}"]`);
  if (realmEl) realmEl.classList.add('warping');
  if (nodeEl) nodeEl.classList.add('warping-node');

  const targetEl = anchorEl || nodeEl || realmEl;
  const boardRect = journeyMapBoard.getBoundingClientRect();
  if (targetEl && boardRect.width > 0 && boardRect.height > 0) {
    const tr = targetEl.getBoundingClientRect();
    const cx = tr.left - boardRect.left + tr.width * 0.5;
    const cy = tr.top - boardRect.top + tr.height * 0.5;
    mapWarpPortal.style.left = `${Math.round(cx)}px`;
    mapWarpPortal.style.top = `${Math.round(cy)}px`;
  } else {
    mapWarpPortal.style.left = '50%';
    mapWarpPortal.style.top = '50%';
  }
  mapWarpPortal.classList.remove('hidden');
}

function completeJourneyWarp(stageIndex) {
  pendingMapWarpTimer = null;
  mapOpen = false;
  atlasOpen = false;
  snapshotOpen = false;
  wheelOpen = false;
  if (mapWarpPortal) mapWarpPortal.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
  overlayAtlas.classList.add('hidden');
  overlaySnapshot.classList.add('hidden');
  if (overlayWheel) overlayWheel.classList.add('hidden');
  if (state.phase !== 'playing') {
    startGame(state, selectedMode);
  }
  warpToStage(state, stageIndex);
  lastHudStageIdx = -1;
  syncOverlays();
  syncHud();
  audio.handleEvents(state.tickEvents);
}

function triggerJourneyWarp(stageIndex, anchorEl = null, { immediate = false } = {}) {
  audio.unlock();
  const clamped = Math.max(0, Math.min(STAGES.length - 1, Number(stageIndex) || 0));
  if (pendingMapWarpTimer) {
    clearTimeout(pendingMapWarpTimer);
    pendingMapWarpTimer = null;
  }
  if (immediate || !mapOpen) {
    completeJourneyWarp(clamped);
    return;
  }
  showMapWarpPortalAt(clamped, anchorEl);
  audio.handleEvents([{ type: 'portal_warp', stageIndex: clamped, realmId: STAGES[clamped]?.realmId }]);
  pendingMapWarpTimer = setTimeout(() => {
    completeJourneyWarp(clamped);
  }, 360);
}

function openJourneyMap() {
  audio.unlock();
  if (pendingMapWarpTimer) {
    clearTimeout(pendingMapWarpTimer);
    pendingMapWarpTimer = null;
  }
  atlasOpen = false;
  trophyOpen = false;
  snapshotOpen = false;
  wheelOpen = false;
  overlayAtlas.classList.add('hidden');
  overlayTrophy.classList.add('hidden');
  overlaySnapshot.classList.add('hidden');
  if (overlayWheel) overlayWheel.classList.add('hidden');
  if (mapWarpPortal) mapWarpPortal.classList.add('hidden');
  mapOpen = true;
  renderJourneyMap();
  if (overlayMap) overlayMap.classList.remove('hidden');
}

function closeJourneyMap() {
  if (pendingMapWarpTimer) {
    clearTimeout(pendingMapWarpTimer);
    pendingMapWarpTimer = null;
  }
  mapOpen = false;
  if (mapWarpPortal) mapWarpPortal.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
}

function syncTreasureUnlockToast() {
  if (!treasureUnlockToast) return;
  const pop = state.treasureUnlockPop;
  if (pop && pop.timer > 0 && state.phase === 'playing') {
    const key = `${pop.srcKind}:${pop.kind}:${pop.id}`;
    if (treasureUnlockToast.dataset.rewardKey !== key) {
      treasureUnlockToast.dataset.rewardKey = key;
      if (treasureUnlockSrc) {
        treasureUnlockSrc.innerHTML = pop.srcKind === 'surprise_egg'
          ? getUiIconSvg('surprise_egg')
          : getUiIconSvg('toybox');
      }
      if (treasureUnlockReward) {
        if (pop.kind === 'hat') treasureUnlockReward.innerHTML = getHatSvg(pop.id);
        else if (pop.kind === 'accessory') treasureUnlockReward.innerHTML = getAccessorySvg(pop.id);
        else if (pop.kind === 'trail') treasureUnlockReward.innerHTML = getTrailSvg(pop.id);
        else if (pop.kind === 'paint') treasureUnlockReward.innerHTML = getPaintSvg(pop.id);
        else if (pop.kind === 'sticker') treasureUnlockReward.innerHTML = getStickerSvg(pop.id);
        else treasureUnlockReward.innerHTML = getUiIconSvg('star');
      }
    }
    treasureUnlockToast.classList.remove('hidden');
  } else {
    treasureUnlockToast.classList.add('hidden');
  }
}

toyboxTabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    atlasTab = btn.dataset.toyboxTab || 'realms';
    renderAtlas();
    audio.handleEvents([{ type: 'bubble_pop', combo: 3 }]);
  });
});

btnSnapshotContinue.addEventListener('click', () => {
  audio.unlock();
  closeVictorySnapshot();
});
if (btnSnapshotWheel) {
  btnSnapshotWheel.addEventListener('click', () => {
    closeVictorySnapshot();
    openPrizeWheel();
  });
}
if (btnVictoryWheel) {
  btnVictoryWheel.addEventListener('click', () => {
    openPrizeWheel();
  });
}
if (btnTrophyWheel) {
  btnTrophyWheel.addEventListener('click', (e) => {
    e.stopPropagation();
    openPrizeWheel();
  });
}
if (btnWheelClose) btnWheelClose.addEventListener('click', closePrizeWheel);
if (btnWheelSpin) btnWheelSpin.addEventListener('click', () => spinPrizeWheel());
if (prizeWheelCanvas) prizeWheelCanvas.addEventListener('click', () => spinPrizeWheel());
btnSnapshotTrophy.addEventListener('click', () => {
  closeVictorySnapshot();
  openTrophyRoom();
});
btnSnapshotToybox.addEventListener('click', () => {
  closeVictorySnapshot();
  openAtlas('bosses');
});

btnAtlas.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnAtlasTitle.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnToyboxTitle.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnVictoryToybox.addEventListener('click', (e) => { e.stopPropagation(); openAtlas(); });
btnAtlasClose.addEventListener('click', closeAtlas);
if (btnMapTitle) btnMapTitle.addEventListener('click', (e) => { e.stopPropagation(); openJourneyMap(); });
if (evoStrip) evoStrip.addEventListener('click', (e) => { e.stopPropagation(); openJourneyMap(); });
if (btnToyboxMap) btnToyboxMap.addEventListener('click', (e) => { e.stopPropagation(); openJourneyMap(); });
if (btnMapClose) btnMapClose.addEventListener('click', closeJourneyMap);
if (btnMapToybox) btnMapToybox.addEventListener('click', (e) => { e.stopPropagation(); closeJourneyMap(); openAtlas(); });
if (btnMapUnlock) {
  btnMapUnlock.addEventListener('click', () => {
    audio.unlock();
    progress.sandboxAllUnlocked = !progress.sandboxAllUnlocked;
    saveProgress(progress);
    renderCosmeticPickers();
    renderJourneyMap();
    audio.handleEvents([{ type: 'clam_burst' }]);
  });
}
btnTrophyTitle.addEventListener('click', (e) => { e.stopPropagation(); openTrophyRoom(); });
btnTrophyClose.addEventListener('click', closeTrophyRoom);
btnAtlasUnlock.addEventListener('click', () => {
  audio.unlock();
  progress.sandboxAllUnlocked = !progress.sandboxAllUnlocked;
  saveProgress(progress);
  renderCosmeticPickers();
  renderAtlas();
  if (mapOpen) renderJourneyMap();
  audio.handleEvents([{ type: 'clam_burst' }]);
});

renderCosmeticPickers();

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  state.viewportWidth = w;
  state.viewportHeight = h;
  renderer.resize(w, h);
  renderer.render(state);
}
window.addEventListener('resize', handleResize);
handleResize();

function syncMuteIcons() {
  const muted = audio.isMuted();
  const svg = getUiIconSvg(muted ? 'sound_off' : 'sound_on');
  btnMute.innerHTML = svg;
  btnMuteTitle.innerHTML = svg;
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMuteTitle.setAttribute('aria-pressed', String(muted));
  btnMute.dataset.muted = String(muted);
  btnMuteTitle.dataset.muted = String(muted);

  const musicMuted = audio.isMusicMuted();
  const mSvg = getUiIconSvg(musicMuted || muted ? 'music_off' : 'music_on');
  btnMusic.innerHTML = mSvg;
  btnMusicTitle.innerHTML = mSvg;
  btnMusic.setAttribute('aria-pressed', String(musicMuted));
  btnMusicTitle.setAttribute('aria-pressed', String(musicMuted));
  btnMusic.dataset.musicMuted = String(musicMuted);
  btnMusicTitle.dataset.musicMuted = String(musicMuted);
}
syncMuteIcons();

function toggleMute() {
  audio.toggleMute();
  syncMuteIcons();
}

function toggleMusic() {
  const nextMuted = audio.toggleMusicMuted();
  progress.musicMuted = nextMuted;
  saveProgress(progress);
  syncMuteIcons();
}

btnMute.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });
btnMuteTitle.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });
btnMusic.addEventListener('click', (e) => { e.stopPropagation(); toggleMusic(); });
btnMusicTitle.addEventListener('click', (e) => { e.stopPropagation(); toggleMusic(); });

function setSelectedMode(mode) {
  selectedMode = mode || 'adventure';
  modeButtons.forEach((b) => {
    const active = b.dataset.mode === selectedMode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    setSelectedMode(btn.dataset.mode || 'adventure');
    audio.handleEvents([{ type: 'bubble_pop', combo: 2 }]);
  });
});

function beginPlay(modeOverride) {
  audio.unlock();
  if (modeOverride) {
    setSelectedMode(modeOverride);
  }
  atlasOpen = false;
  mapOpen = false;
  trophyOpen = false;
  snapshotOpen = false;
  wheelOpen = false;
  state.snapshotActive = false;
  activeSnapshotInfo = null;
  pendingBossSnapshot = null;
  finalePolaroidSavedForRun = false;
  overlayAtlas.classList.add('hidden');
  if (overlayMap) overlayMap.classList.add('hidden');
  overlayTrophy.classList.add('hidden');
  overlaySnapshot.classList.add('hidden');
  if (overlayWheel) overlayWheel.classList.add('hidden');
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  p1PointerId = null;
  p2PointerId = null;
  startGame(state, selectedMode);
  lastHudStageIdx = -1;
  lastHudHearts = -1;
  lastEventType = null;
  lastEvoToastStage = -1;
  lastDashRecharging = null;
  lastDashP2Recharging = null;
  lastEmoteRecharging = null;
  lastEmoteP2Recharging = null;
  syncOverlays();
  syncHud();
}

btnPlay.addEventListener('click', () => beginPlay());
btnRestart.addEventListener('click', (e) => { e.stopPropagation(); beginPlay(); });
btnVictoryReplay.addEventListener('click', () => beginPlay());
btnGameoverReplay.addEventListener('click', () => beginPlay());
btnEndless.addEventListener('click', () => {
  audio.unlock();
  continueEndless(state);
  syncOverlays();
  syncHud();
});

dashBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  state.input.dashRequested = true;
});

dashBtnP2.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audio.unlock();
  if (state.isCoop) {
    state.input2.dashRequested = true;
  }
});

if (emoteBtn) {
  emoteBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    audio.unlock();
    if (state.phase === 'playing' && !atlasOpen && !mapOpen && !trophyOpen && !snapshotOpen && !wheelOpen) {
      state.input.emoteRequested = true;
    }
  });
}

if (emoteBtnP2) {
  emoteBtnP2.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    audio.unlock();
    if (state.phase === 'playing' && state.isCoop && !atlasOpen && !mapOpen && !trophyOpen && !snapshotOpen && !wheelOpen) {
      state.input2.emoteRequested = true;
    }
  });
}

// Multi-Touch & Mouse Steering on Canvas
// 1-Player: single pointer steers P1, second finger dashes P1.
// 2-Player Co-op: two simultaneous touches independently steer P1 & P2 (nearest or unclaimed, never stealing!).
let p1PointerId = null;
let p2PointerId = null;

function screenToWorld(clientX, clientY) {
  return {
    x: state.camera.x + (clientX - state.viewportWidth * 0.5) / state.camera.zoom,
    y: state.camera.y + (clientY - state.viewportHeight * 0.5) / state.camera.zoom,
  };
}

function handleTitleDioramaTap(clientX, clientY) {
  if (state.phase !== 'title' || atlasOpen || mapOpen || trophyOpen || snapshotOpen || wheelOpen) {
    return { booped: false };
  }
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const res = boopTitleDioramaAt(state, sx, sy, state.viewportWidth, state.viewportHeight);
  if (res.booped) {
    audio.handleEvents(state.tickEvents);
    state.tickEvents = [];
  }
  return res;
}

if (overlayTitle) {
  overlayTitle.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.closest && e.target.closest('.title-card, .title-top-bar, button, a')) return;
    audio.unlock();
    handleTitleDioramaTap(e.clientX, e.clientY);
  });
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.phase === 'title' && !atlasOpen && !mapOpen && !trophyOpen && !snapshotOpen && !wheelOpen) {
    handleTitleDioramaTap(e.clientX, e.clientY);
    return;
  }
  if (state.phase !== 'playing' || atlasOpen || mapOpen || trophyOpen || snapshotOpen || wheelOpen) return;

  if (state.isCoop && state.player2) {
    if (e.pointerType === 'mouse') {
      p1PointerId = e.pointerId;
      state.input.pointerActive = true;
      state.input.pointerScreenX = e.clientX;
      state.input.pointerScreenY = e.clientY;
      return;
    }

    const wpt = screenToWorld(e.clientX, e.clientY);
    const d1 = Math.hypot(wpt.x - state.player.x, wpt.y - state.player.y);
    const d2 = Math.hypot(wpt.x - state.player2.x, wpt.y - state.player2.y);

    if (p1PointerId === null && p2PointerId === null) {
      if (d1 <= d2) {
        p1PointerId = e.pointerId;
        state.input.pointerActive = true;
        state.input.pointerScreenX = e.clientX;
        state.input.pointerScreenY = e.clientY;
      } else {
        p2PointerId = e.pointerId;
        state.input2.pointerActive = true;
        state.input2.pointerScreenX = e.clientX;
        state.input2.pointerScreenY = e.clientY;
      }
    } else if (p1PointerId === null && e.pointerId !== p2PointerId) {
      p1PointerId = e.pointerId;
      state.input.pointerActive = true;
      state.input.pointerScreenX = e.clientX;
      state.input.pointerScreenY = e.clientY;
    } else if (p2PointerId === null && e.pointerId !== p1PointerId) {
      p2PointerId = e.pointerId;
      state.input2.pointerActive = true;
      state.input2.pointerScreenX = e.clientX;
      state.input2.pointerScreenY = e.clientY;
    } else {
      // Both brothers already have active touches: 3rd finger tap boosts the closer brother!
      if (d1 <= d2) state.input.dashRequested = true;
      else state.input2.dashRequested = true;
    }
    return;
  }

  // Classic 1-Player Adventure / Turbo touch & mouse handling
  if (p1PointerId !== null && e.pointerId !== p1PointerId) {
    state.input.dashRequested = true;
    return;
  }
  p1PointerId = e.pointerId;
  state.input.pointerActive = true;
  state.input.pointerScreenX = e.clientX;
  state.input.pointerScreenY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (state.phase !== 'playing' || atlasOpen || mapOpen || trophyOpen || snapshotOpen || wheelOpen) return;
  if (state.isCoop && state.player2) {
    if (e.pointerId === p2PointerId) {
      state.input2.pointerActive = true;
      state.input2.pointerScreenX = e.clientX;
      state.input2.pointerScreenY = e.clientY;
    } else if (e.pointerId === p1PointerId || (e.pointerType === 'mouse' && p1PointerId === null)) {
      state.input.pointerActive = true;
      state.input.pointerScreenX = e.clientX;
      state.input.pointerScreenY = e.clientY;
    }
    return;
  }
  if (e.pointerType === 'mouse' || e.pointerId === p1PointerId) {
    state.input.pointerActive = true;
    state.input.pointerScreenX = e.clientX;
    state.input.pointerScreenY = e.clientY;
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === p1PointerId) {
    p1PointerId = null;
    if (e.pointerType !== 'mouse') {
      state.input.pointerActive = false;
    }
  }
  if (e.pointerId === p2PointerId) {
    p2PointerId = null;
    state.input2.pointerActive = false;
  }
});

window.addEventListener('pointercancel', (e) => {
  if (!e || e.pointerId === p1PointerId) {
    p1PointerId = null;
    state.input.pointerActive = false;
  }
  if (!e || e.pointerId === p2PointerId) {
    p2PointerId = null;
    state.input2.pointerActive = false;
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.phase === 'playing' && !atlasOpen) state.input.dashRequested = true;
});

// Keyboard Controls:
// 1-Player: WASD or Arrows + Space/Shift for Dash
// 2-Player Co-op: WASD (+ Space/LeftShift) steers P1, Arrow Keys (+ Enter/RightShift) steers P2!
const keysDown = new Set();

function recomputeKeyVector() {
  if (state.isCoop && state.player2) {
    let kx1 = 0, ky1 = 0;
    if (keysDown.has('KeyA')) kx1 -= 1;
    if (keysDown.has('KeyD')) kx1 += 1;
    if (keysDown.has('KeyW')) ky1 -= 1;
    if (keysDown.has('KeyS')) ky1 += 1;
    state.input.keyX = kx1;
    state.input.keyY = ky1;
    if (kx1 !== 0 || ky1 !== 0) state.input.pointerActive = false;

    let kx2 = 0, ky2 = 0;
    if (keysDown.has('ArrowLeft')) kx2 -= 1;
    if (keysDown.has('ArrowRight')) kx2 += 1;
    if (keysDown.has('ArrowUp')) ky2 -= 1;
    if (keysDown.has('ArrowDown')) ky2 += 1;
    state.input2.keyX = kx2;
    state.input2.keyY = ky2;
    if (kx2 !== 0 || ky2 !== 0) state.input2.pointerActive = false;
    return;
  }

  let kx = 0;
  let ky = 0;
  if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) kx -= 1;
  if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) kx += 1;
  if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) ky -= 1;
  if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) ky += 1;
  state.input.keyX = kx;
  state.input.keyY = ky;
  if (kx !== 0 || ky !== 0) {
    state.input.pointerActive = false;
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  audio.unlock();
  if (e.code === 'Escape' && wheelOpen) {
    closePrizeWheel();
    return;
  }
  if (e.code === 'Escape' && snapshotOpen) {
    closeVictorySnapshot();
    return;
  }
  if (e.code === 'Escape' && mapOpen) {
    closeJourneyMap();
    return;
  }
  if (e.code === 'Escape' && albumZoomIndex >= 0) {
    closeAlbumZoom();
    return;
  }
  if (e.code === 'Escape' && trophyOpen) {
    closeTrophyRoom();
    return;
  }
  if (e.code === 'Escape' && atlasOpen) {
    closeAtlas();
    return;
  }
  if (state.phase === 'title' && !atlasOpen && !mapOpen && !trophyOpen && !snapshotOpen && !wheelOpen && (e.code === 'Space' || e.code === 'Enter')) {
    beginPlay();
    return;
  }
  const gameplayActive = state.phase === 'playing' && !atlasOpen && !mapOpen && !trophyOpen && !snapshotOpen && !wheelOpen;
  if (state.isCoop && state.player2) {
    if (e.code === 'Space' || e.code === 'KeyH') {
      if (gameplayActive) state.input.emoteRequested = true;
      return;
    }
    if (e.code === 'KeyJ' || e.code === 'Slash') {
      if (gameplayActive) state.input2.emoteRequested = true;
      return;
    }
    if (e.code === 'ShiftLeft') {
      if (gameplayActive) state.input.dashRequested = true;
      return;
    }
    if (e.code === 'Enter' || e.code === 'ShiftRight') {
      if (gameplayActive) state.input2.dashRequested = true;
      return;
    }
  } else {
    if (e.code === 'Space' || e.code === 'KeyH') {
      if (gameplayActive) state.input.emoteRequested = true;
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (gameplayActive) state.input.dashRequested = true;
      return;
    }
  }
  keysDown.add(e.code);
  recomputeKeyVector();
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
  recomputeKeyVector();
});

function syncOverlays() {
  const isPlaying = state.phase === 'playing';
  hudEl.classList.toggle('hidden', !isPlaying);
  dashBtn.classList.toggle('hidden', !isPlaying);
  dashBtnP2.classList.toggle('hidden', !(isPlaying && state.isCoop));
  if (emoteBtn) emoteBtn.classList.toggle('hidden', !isPlaying);
  if (emoteBtnP2) emoteBtnP2.classList.toggle('hidden', !(isPlaying && state.isCoop));
  if (!isPlaying) {
    eventBanner.classList.add('hidden');
    evoToast.classList.add('hidden');
    if (treasureUnlockToast) treasureUnlockToast.classList.add('hidden');
  }
  overlayTitle.classList.toggle('hidden', state.phase !== 'title');
  overlayVictory.classList.toggle('hidden', state.phase !== 'victory');
  overlayGameOver.classList.toggle('hidden', state.phase !== 'gameover');

  if (state.phase === 'victory') {
    recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
    if (!finalePolaroidSavedForRun) {
      finalePolaroidSavedForRun = true;
      savePolaroidToAlbum(progress, createPolaroidSnapshotData(state, { kind: 'finale' }));
    }
    renderCosmeticPickers();
    victoryScore.textContent = String(state.score);
    if (victorySnapshotCtx) {
      drawVictorySnapshot(victorySnapshotCtx, victorySnapshotCanvas.width, victorySnapshotCanvas.height, state, { kind: 'finale' }, state.time);
    }
  } else if (state.phase === 'gameover') {
    recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
    renderCosmeticPickers();
    gameoverScore.textContent = String(state.score);
    gameoverStageIcon.innerHTML = `<span class="end-icon-svg">${makeStickerImg(state.stageIndex)}</span><span class="end-icon-svg">${getUiIconSvg('star')}</span>`;
  }
}

function syncHud() {
  const stage = STAGES[state.stageIndex] || STAGES[0];
  const progressFrac = getStageProgress(state.player.size, stage);

  if (lastHudStageIdx !== state.stageIndex) {
    lastHudStageIdx = state.stageIndex;
    hudStageCur.innerHTML = makeStickerImg(state.stageIndex);
    hudStageNum.textContent = `${state.stageIndex + 1}/${STAGES.length}`;
    hudStageNext.innerHTML = state.stageIndex + 1 < STAGES.length ? makeStickerImg(state.stageIndex + 1) : crownSvg;

    // Render ONLY the 5-6 progress dots for the CURRENT Realm (clean & never cramped!)
    const realmList = REALM_STAGES[stage.realmIndex] || [];
    hudRealmDots.innerHTML =
      `<span class="realm-pip-label">${stage.realmIndex + 1}/${REALMS.length}</span>` +
      realmList.map((rs) => {
        const cls = rs.index < state.stageIndex ? 'done' : rs.index === state.stageIndex ? 'current' : '';
        return `<span class="stage-dot ${cls}"></span>`;
      }).join('');
  }

  const evoPct = Math.max(5, Math.round(progressFrac * 100));
  if (evoPct !== lastEvoPct) {
    lastEvoPct = evoPct;
    hudEvoFill.style.transform = `scaleX(${evoPct / 100})`;
  }
  if (state.score !== lastHudScore) {
    lastHudScore = state.score;
    hudScore.textContent = String(state.score);
  }

  const inFever = (state.feverTimer || 0) > 0;
  const comboKey = (state.combo >= 3 || inFever)
    ? `${(1 + Math.min(5, Math.floor(state.combo / 3))) * (inFever ? 2 : 1)}:${inFever ? 1 : 0}`
    : 'off';
  if (comboKey !== lastComboKey) {
    lastComboKey = comboKey;
    if (comboKey !== 'off') {
      const mult = (1 + Math.min(5, Math.floor(state.combo / 3))) * (inFever ? 2 : 1);
      hudCombo.classList.remove('hidden');
      hudCombo.classList.toggle('fever', inFever);
      hudComboVal.textContent = `×${mult}`;
    } else {
      hudCombo.classList.add('hidden');
      hudCombo.classList.remove('fever');
    }
  }

  if (lastHudHearts !== state.player.hearts) {
    lastHudHearts = state.player.hearts;
    heartEls.forEach((el, idx) => {
      const alive = idx < state.player.hearts;
      el.innerHTML = alive ? heartFullSvg : heartEmptySvg;
      el.classList.toggle('lost', !alive);
    });
  }
  syncChillModeUi();

  const recharging = state.player.dashEnergy < 0.35 || state.player.dashCooldown > 0;
  if (recharging !== lastDashRecharging) {
    lastDashRecharging = recharging;
    dashBtn.classList.toggle('recharging', recharging);
  }
  const emoteRecharging = (state.player.emoteCooldown || 0) > 0;
  if (emoteBtn && emoteRecharging !== lastEmoteRecharging) {
    lastEmoteRecharging = emoteRecharging;
    emoteBtn.classList.toggle('recharging', emoteRecharging);
  }
  if (state.player2) {
    const recharging2 = state.player2.dashEnergy < 0.35 || state.player2.dashCooldown > 0;
    if (recharging2 !== lastDashP2Recharging) {
      lastDashP2Recharging = recharging2;
      dashBtnP2.classList.toggle('recharging', recharging2);
    }
    const emoteRecharging2 = (state.player2.emoteCooldown || 0) > 0;
    if (emoteBtnP2 && emoteRecharging2 !== lastEmoteP2Recharging) {
      lastEmoteP2Recharging = emoteRecharging2;
      emoteBtnP2.classList.toggle('recharging', emoteRecharging2);
    }
  }

  // Strict Single-Banner Rule: NEVER stack #evo-toast and #event-banner at the same time!
  if (state.evolutionBannerTimer > 0) {
    eventBanner.classList.add('hidden');
    evoToast.classList.remove('hidden');
    if (lastEvoToastStage !== state.evolutionBannerStage) {
      lastEvoToastStage = state.evolutionBannerStage;
      const prevIdx = Math.max(0, state.evolutionBannerFrom ?? (state.evolutionBannerStage - 1));
      evoToastFrom.innerHTML = makeStickerImg(prevIdx);
      evoToastTo.innerHTML = makeStickerImg(state.evolutionBannerStage);
      evoToastNum.textContent = `${state.evolutionBannerStage + 1}/${STAGES.length}`;
    }
  } else {
    evoToast.classList.add('hidden');
    lastEvoToastStage = -1;
    if (state.activeEvent) {
      eventBanner.classList.remove('hidden');
      const eventKey = state.activeEvent.type === 'boss_encounter' && state.boss?.spriteKey
        ? `boss:${state.boss.spriteKey}`
        : state.activeEvent.type;
      if (lastEventType !== eventKey) {
        lastEventType = eventKey;
        if (state.activeEvent.type === 'boss_encounter' && state.boss?.spriteKey) {
          eventIconEl.innerHTML = `<img class="stage-sticker-img" src="assets/sprites/${state.boss.spriteKey}.webp" alt="" draggable="false">`;
        } else {
          eventIconEl.innerHTML = eventSvgCache[state.activeEvent.type] || getUiIconSvg('star');
        }
      }
      const pct = Math.round(Math.max(0, Math.min(100, (state.activeEvent.timer / state.activeEvent.duration) * 100)));
      if (pct !== lastEventPct) {
        lastEventPct = pct;
        eventBarFill.style.transform = `scaleX(${pct / 100})`;
      }
      const col = state.activeEvent.collected || 0;
      const showCount = col > 0 || state.activeEvent.type === 'bubble_frenzy' || state.activeEvent.type === 'pinata_dash' || state.activeEvent.type === 'comet_rush';
      if (showCount) {
        if (lastEventCount !== col) {
          lastEventCount = col;
          eventCountEl.classList.remove('hidden');
          eventCountVal.textContent = String(col);
        }
      } else if (lastEventCount !== -2) {
        lastEventCount = -2;
        eventCountEl.classList.add('hidden');
      }
    } else if (state.megaChompTimer > 0) {
      eventBanner.classList.remove('hidden');
      if (lastEventType !== 'mega_chomp') {
        lastEventType = 'mega_chomp';
        eventIconEl.innerHTML = eventSvgCache.mega_chomp;
      }
      const pct = Math.round(Math.max(0, Math.min(100, (state.megaChompTimer / Math.max(0.5, state.megaChompDuration || 5.5)) * 100)));
      if (pct !== lastEventPct) {
        lastEventPct = pct;
        eventBarFill.style.transform = `scaleX(${pct / 100})`;
      }
      if (lastEventCount !== -2) {
        lastEventCount = -2;
        eventCountEl.classList.add('hidden');
      }
    } else if (state.encounter) {
      eventBanner.classList.remove('hidden');
      const encKey = state.encounter.kind;
      if (lastEventType !== encKey) {
        lastEventType = encKey;
        eventIconEl.innerHTML = eventSvgCache[encKey] || getUiIconSvg('star');
      }
      const pct = Math.round(Math.max(0, Math.min(100, (state.encounter.life / Math.max(1, state.encounter.maxLife || 10)) * 100)));
      if (pct !== lastEventPct) {
        lastEventPct = pct;
        eventBarFill.style.transform = `scaleX(${pct / 100})`;
      }
      if (lastEventCount !== -2) {
        lastEventCount = -2;
        eventCountEl.classList.add('hidden');
      }
    } else {
      eventBanner.classList.add('hidden');
      eventCountEl.classList.add('hidden');
      lastEventType = null;
      lastEventPct = -1;
      lastEventCount = -1;
    }
  }
  syncTreasureUnlockToast();
}

// Deterministic inspection API for automated E2E verification & proof captures
window.__CHOMP__ = {
  state,
  REALMS,
  REALM_BOSSES,
  TOYBOX_PARTY_GAMES,
  PAINTS,
  PETS,
  PET_SIDEKICKS,
  STAGES,
  progress,
  audio,
  areImagesLoaded: () => renderer.areImagesLoaded(),
  areSpritesLoaded: () => renderer.areSpritesLoaded(),
  getPaintedSpriteCacheStats: () => getPaintedSpriteCacheStats(),
  clearPaintedSpriteCache: () => clearPaintedSpriteCache(),
  refreshStickers: () => {
    clearStickerCache();
    mountTitleStickers();
    lastHudStageIdx = -1;
    if (atlasOpen) renderAtlas();
    if (state.phase === 'playing') syncHud();
  },
  selectAtlasTab: (tab) => {
    if (tab === 'realms' || tab === 'bosses' || tab === 'party') {
      atlasTab = tab;
      if (atlasOpen) renderAtlas();
    }
  },
  selectAtlasRealm: (realmIdx) => {
    atlasRealmIdx = Math.max(0, Math.min(REALMS.length - 1, realmIdx));
    if (atlasOpen) renderAtlas();
  },
  setMode: (mode) => setSelectedMode(mode),
  start: (mode) => beginPlay(mode),
  openAtlas,
  closeAtlas,
  openJourneyMap,
  closeJourneyMap,
  openTrophyRoom,
  closeTrophyRoom,
  openVictorySnapshot,
  closeVictorySnapshot,
  WHEEL_SLICES,
  prizeWheel,
  openPrizeWheel,
  closePrizeWheel,
  spinPrizeWheel,
  stepPrizeWheel: (dt) => {
    const events = stepPrizeWheel(prizeWheel, dt, { rng: state.rng });
    handlePrizeWheelEvents(events);
    if (prizeWheelCtx) {
      drawPrizeWheelCanvas(prizeWheelCtx, prizeWheelCanvas.width, prizeWheelCanvas.height, prizeWheel);
    }
    return events;
  },
  triggerJourneyWarp,
  previewMapWarpPortal: (stageIndex) => showMapWarpPortalAt(stageIndex),
  warpToStage: (idx) => {
    if (state.phase !== 'playing') startGame(state, selectedMode);
    warpToStage(state, idx);
    lastHudStageIdx = -1;
    syncOverlays();
    syncHud();
    return state;
  },
  triggerCoopTeamWave: (duration = 3.8) => {
    const ok = triggerCoopTeamWave(state, { duration });
    if (ok) audio.handleEvents(state.tickEvents);
    syncHud();
    return ok;
  },
  triggerSiblingSparkleBurst: (duration = 2.8, triggerSource = 'coop_honk') => {
    const ok = triggerSiblingSparkleBurst(state, { duration, triggerSource });
    if (ok) audio.handleEvents(state.tickEvents);
    syncHud();
    return ok;
  },
  randomizeOutfit: (playerNum = activeDressUpPlayer) => {
    const picked = randomizeSelectedPlayerOutfit(playerNum);
    if (picked) audio.handleEvents([{ type: 'dice_pop', playerNum: picked.playerNum }]);
    return picked;
  },
  launchBossRush: (realmIdx) => {
    if (state.phase !== 'playing') startGame(state, selectedMode);
    const boss = launchBossRush(state, realmIdx);
    lastHudStageIdx = -1;
    syncOverlays();
    syncHud();
    return boss;
  },
  launchPartyGame: (partyId) => {
    if (state.phase !== 'playing') startGame(state, selectedMode);
    const res = launchPartyGame(state, partyId);
    lastHudStageIdx = -1;
    syncOverlays();
    syncHud();
    return res;
  },
  toggleMusic,
  toggleMute,
  setStage: (idx) => {
    setStageForTesting(state, idx);
    lastHudStageIdx = -1;
    syncOverlays();
    syncHud();
  },
  setHat: (hatId, playerNum = 1) => {
    setPlayerLoadoutField(state, playerNum, 'hat', hatId);
    setPlayerLoadoutField(progress, playerNum, 'hat', hatId);
    saveProgress(progress);
    renderCosmeticPickers();
    if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
  },
  setAccessory: (accId, playerNum = 1) => {
    setPlayerLoadoutField(state, playerNum, 'accessory', accId);
    setPlayerLoadoutField(progress, playerNum, 'accessory', accId);
    saveProgress(progress);
    renderCosmeticPickers();
    if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
  },
  setTrail: (trailId) => {
    state.selectedTrail = trailId;
    progress.selectedTrail = trailId;
    saveProgress(progress);
    renderCosmeticPickers();
  },
  setPet: (petId, playerNum = null) => {
    if (playerNum === null && petId === 'none') {
      // Legacy test-isolation shorthand: api.setPet('none') disables both pets cleanly
      setPlayerLoadoutField(state, 1, 'pet', 'none');
      setPlayerLoadoutField(progress, 1, 'pet', 'none');
      setPlayerLoadoutField(state, 2, 'pet', 'none');
      setPlayerLoadoutField(progress, 2, 'pet', 'none');
    } else {
      const targetP = playerNum === 2 ? 2 : 1;
      setPlayerLoadoutField(state, targetP, 'pet', petId);
      setPlayerLoadoutField(progress, targetP, 'pet', petId);
    }
    syncPlayerPets(state);
    saveProgress(progress);
    renderCosmeticPickers();
    if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
  },
  setPaint: (paintId, playerNum = 1) => {
    setPlayerLoadoutField(state, playerNum, 'paint', paintId);
    setPlayerLoadoutField(progress, playerNum, 'paint', paintId);
    saveProgress(progress);
    renderCosmeticPickers();
    if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
  },
  setDressUpPlayer: (playerNum) => setActiveDressUpPlayer(playerNum),
  getActiveDressUpPlayer: () => activeDressUpPlayer,
  setPlayerLook: (playerNum, look = {}) => {
    if (look.hat !== undefined) {
      setPlayerLoadoutField(state, playerNum, 'hat', look.hat);
      setPlayerLoadoutField(progress, playerNum, 'hat', look.hat);
    }
    if (look.accessory !== undefined) {
      setPlayerLoadoutField(state, playerNum, 'accessory', look.accessory);
      setPlayerLoadoutField(progress, playerNum, 'accessory', look.accessory);
    }
    if (look.paint !== undefined) {
      setPlayerLoadoutField(state, playerNum, 'paint', look.paint);
      setPlayerLoadoutField(progress, playerNum, 'paint', look.paint);
    }
    if (look.pet !== undefined) {
      setPlayerLoadoutField(state, playerNum, 'pet', look.pet);
      setPlayerLoadoutField(progress, playerNum, 'pet', look.pet);
      syncPlayerPets(state);
    }
    saveProgress(progress);
    renderCosmeticPickers();
    if (trophyOpen && trophyTab === 'trophies') renderTrophyPreview();
  },
  selectTrophyTab: (tab) => selectTrophyTab(tab),
  openAlbumZoom: (idx) => openAlbumZoom(idx),
  closeAlbumZoom: () => closeAlbumZoom(),
  savePolaroidToAlbum: (entry) => {
    const saved = savePolaroidToAlbum(progress, entry);
    if (trophyOpen && trophyTab === 'album') renderPolaroidAlbum();
    else if (trophyAlbumCount) trophyAlbumCount.textContent = `${progress.polaroidAlbum?.length || 0}/${MAX_POLAROID_ALBUM}`;
    return saved;
  },
  triggerBossWindup: () => {
    const ok = triggerBossWindup(state);
    if (ok) audio.handleEvents(state.tickEvents);
    return ok;
  },
  triggerEmote: (playerNum = 1) => {
    const res = triggerHeroEmote(state, playerNum);
    if (res) audio.handleEvents(state.tickEvents);
    syncHud();
    return res;
  },
  boopTitleAt: (x, y) => {
    const res = boopTitleDioramaAt(state, x, y, state.viewportWidth, state.viewportHeight);
    if (res.booped) {
      audio.handleEvents(state.tickEvents);
      state.tickEvents = [];
      renderer.render(state);
    }
    return res;
  },
  getTitleActors: () => {
    const d = syncTitleDioramaLayout(state, state.viewportWidth, state.viewportHeight);
    return d.actors.map((a) => ({
      id: a.id,
      kind: a.kind,
      key: a.key,
      x: a.x,
      y: a.y,
      drawSize: a.drawSize,
      boopTimer: a.boopTimer,
      boopCount: a.boopCount,
    }));
  },
  setChillMode: (val) => setChillMode(val),
  toggleChillMode: () => toggleChillMode(),
  awardBossTrophy: (bossId) => {
    const res = awardBossTrophy(progress, bossId);
    if (trophyOpen) renderTrophyRoom();
    else syncTrophyTitleBadge();
    return res;
  },
  awardMilestoneSticker: (stickerId) => {
    const res = awardMilestoneSticker(progress, stickerId);
    if (trophyOpen) renderTrophyRoom();
    else syncTrophyTitleBadge();
    return res;
  },
  triggerMiniGame: (type) => {
    triggerMiniGame(state, type);
    syncHud();
  },
  triggerFever: (duration = 6.5) => {
    triggerFever(state, duration);
    syncHud();
  },
  triggerMegaChomp: (duration = 5.5) => {
    triggerMegaChomp(state, duration);
    awardMilestoneSticker(progress, 'mega_chomp');
    syncTrophyTitleBadge();
    syncHud();
  },
  triggerEncounter: (kind) => {
    const enc = triggerRealmEncounter(state, kind);
    syncHud();
    return enc;
  },
  triggerDiscoParty: (duration = 8.0) => {
    triggerDiscoParty(state, duration);
    syncHud();
  },
  triggerMysteryBox: () => {
    triggerMysteryBoxSurprise(state);
    syncHud();
  },
  triggerVictory: () => {
    triggerVictoryFinale(state);
    syncOverlays();
    renderer.render(state);
  },
  triggerEvolutionCinema: (fromStage, toStage) => {
    const prevSt = STAGES[Math.max(0, Math.min(STAGES.length - 1, fromStage))];
    const nextSt = STAGES[Math.max(0, Math.min(STAGES.length - 1, toStage))];
    const isRealmChange = prevSt.realmIndex !== nextSt.realmIndex;
    state.evolutionBannerTimer = 2.0;
    state.evolutionBannerFrom = prevSt.index;
    state.evolutionBannerStage = nextSt.index;
    state.evoCinema = {
      timer: isRealmChange ? 1.05 : 0.85,
      maxTimer: isRealmChange ? 1.2 : 1.0,
      fromStage: prevSt.index,
      toStage: nextSt.index,
      fromRealm: prevSt.realmIndex,
      toRealm: nextSt.realmIndex,
      isRealmChange,
      accent: nextSt.accent,
      accentAlt: nextSt.accentAlt,
    };
    syncHud();
  },
  spawnSpecial: (type, x, y) => spawnSpecial(state, type, x, y),
  spawnHiddenTreasure: (opts) => spawnHiddenTreasure(state, opts),
  spawnHelper: () => spawnHelperBuddy(state),
  spawnBoss: () => spawnBossEncounter(state),
  step: (dt) => {
    stepSimulation(state, dt);
    processTickEvents();
    if (pendingBossSnapshot) {
      pendingBossSnapshot.timer -= dt;
      if (pendingBossSnapshot.timer <= 0) {
        const info = pendingBossSnapshot.info;
        pendingBossSnapshot = null;
        openVictorySnapshot(info);
      }
    }
    syncOverlays();
    syncHud();
    renderer.render(state);
  },
};

const params = new URLSearchParams(window.location.search);
if (params.has('mode')) {
  setSelectedMode(params.get('mode'));
}
if (params.get('autostart') === '1') {
  beginPlay();
  if (params.has('stage')) {
    const idx = Number(params.get('stage'));
    if (Number.isFinite(idx)) {
      setStageForTesting(state, idx);
      syncHud();
    }
  }
  if (params.has('event')) {
    triggerMiniGame(state, params.get('event'));
    syncHud();
  }
}

// Main 60fps Game Loop
let lastTime = performance.now();
let prevPhase = state.phase;
let upgradedStickers = false;

function processTickEvents() {
  let trophyChanged = false;
  let defeatedBossEv = null;
  for (const ev of state.tickEvents) {
    if (ev.type === 'evolve') {
      recordRunProgress(progress, { stageIndex: state.stageIndex, score: state.score });
      renderCosmeticPickers();
    } else if (ev.type === 'boss_defeat' && ev.bossId) {
      if (awardBossTrophy(progress, ev.bossId)) trophyChanged = true;
      defeatedBossEv = ev;
    } else if (ev.type === 'mystery_pop') {
      if (awardMilestoneSticker(progress, 'duck_parade')) trophyChanged = true;
    } else if (ev.type === 'disco_party') {
      if (awardMilestoneSticker(progress, 'disco_party')) trophyChanged = true;
    } else if (ev.type === 'high_five') {
      if (awardMilestoneSticker(progress, 'coop_high_five')) trophyChanged = true;
    } else if (ev.type === 'mega_chomp_start') {
      if (awardMilestoneSticker(progress, 'mega_chomp')) trophyChanged = true;
    } else if (ev.type === 'pepper_sneeze') {
      if (awardMilestoneSticker(progress, 'pepper_sneeze')) trophyChanged = true;
    } else if (ev.type === 'pinata_burst') {
      if (awardMilestoneSticker(progress, 'meteor_pinata')) trophyChanged = true;
    } else if (ev.type === 'encounter_treat') {
      if (ev.encounterKind === 'ice_cream_truck' && awardMilestoneSticker(progress, 'icecream_truck')) trophyChanged = true;
      else if (ev.encounterKind === 'sneezy_pepper' && awardMilestoneSticker(progress, 'pepper_sneeze')) trophyChanged = true;
      else if (ev.encounterKind === 'meteor_pinata' && awardMilestoneSticker(progress, 'meteor_pinata')) trophyChanged = true;
    } else if (ev.type === 'victory') {
      if (awardMilestoneSticker(progress, 'stage_56_finale')) trophyChanged = true;
    } else if (ev.type === 'treasure_pop') {
      const reward = rollTreasureReward(progress, state.rng, { forceReward: Boolean(state._forceTreasureReward) });
      if (reward) {
        trophyChanged = true;
        state.treasureUnlockPop = {
          kind: reward.kind,
          id: reward.id,
          srcKind: ev.kind || 'treasure_chest',
          timer: 2.8,
          maxTimer: 2.8,
        };
        audio.handleEvents([{ type: 'treasure_unlock', realmId: ev.realmId }]);
      }
    }
  }
  if (trophyChanged) {
    renderCosmeticPickers();
  }
  if (defeatedBossEv) {
    const snapInfo = {
      kind: 'boss',
      bossId: defeatedBossEv.bossId,
      bossSpriteKey: defeatedBossEv.bossSpriteKey,
      realmIndex: defeatedBossEv.realmIndex,
    };
    savePolaroidToAlbum(progress, createPolaroidSnapshotData(state, snapInfo));
    if (trophyAlbumCount) {
      trophyAlbumCount.textContent = `${progress.polaroidAlbum?.length || 0}/${MAX_POLAROID_ALBUM}`;
    }
    // Brief playful beat (~0.68s) so Daniel & Gal enjoy the boss's goofy swirling dizzy stars before the Polaroid pops up!
    pendingBossSnapshot = { info: snapInfo, timer: 0.68 };
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Automatically upgrade title/HUD/Atlas stickers to decoded Pixar illustrated WebPs once loaded!
  if (!upgradedStickers) {
    const spr = renderer.areSpritesLoaded();
    if (spr.total > 0 && spr.loaded === spr.total) {
      upgradedStickers = true;
      clearStickerCache();
      mountTitleStickers();
      lastHudStageIdx = -1;
      if (atlasOpen) renderAtlas();
      if (mapOpen) renderJourneyMap();
      if (trophyOpen && trophyTab === 'album') renderPolaroidAlbum();
      if (state.phase === 'playing') syncHud();
    }
  }

  const modalPaused = atlasOpen || mapOpen || trophyOpen || wheelOpen;
  if (!modalPaused && !snapshotOpen) {
    stepSimulation(state, dt);
    audio.handleEvents(state.tickEvents);
    audio.updateMusic(state, dt);
    processTickEvents();
    if (pendingBossSnapshot) {
      pendingBossSnapshot.timer -= dt;
      if (pendingBossSnapshot.timer <= 0) {
        const info = pendingBossSnapshot.info;
        pendingBossSnapshot = null;
        openVictorySnapshot(info);
      }
    }
  } else if (wheelOpen && prizeWheelCtx) {
    state.time += dt;
    audio.updateMusic(state, dt);
    const wheelEvents = stepPrizeWheel(prizeWheel, dt, { rng: state.rng });
    handlePrizeWheelEvents(wheelEvents);
    drawPrizeWheelCanvas(prizeWheelCtx, prizeWheelCanvas.width, prizeWheelCanvas.height, prizeWheel);
  } else if (trophyOpen && trophyTab === 'trophies' && trophyPreviewCtx) {
    state.time += dt;
    renderTrophyPreview();
  } else if (trophyOpen && trophyTab === 'album' && albumZoomIndex >= 0 && albumZoomCtx) {
    state.time += dt;
    const entry = progress.polaroidAlbum?.[albumZoomIndex];
    if (entry) {
      drawVictorySnapshot(albumZoomCtx, albumZoomCanvas.width, albumZoomCanvas.height, entry, { albumEntry: entry }, state.time);
    }
  } else if (snapshotOpen && snapshotCtx) {
    state.time += dt;
    audio.updateMusic(state, dt);
    if (Array.isArray(state.finaleFireworks)) {
      for (const fw of state.finaleFireworks) {
        fw.life -= dt;
        if (fw.life <= 0) fw.life = fw.maxLife;
      }
    }
    drawVictorySnapshot(snapshotCtx, snapshotCanvas.width, snapshotCanvas.height, state, activeSnapshotInfo || { kind: 'boss' }, state.time);
  }

  if (state.phase === 'victory' && victorySnapshotCtx) {
    drawVictorySnapshot(victorySnapshotCtx, victorySnapshotCanvas.width, victorySnapshotCanvas.height, state, { kind: 'finale' }, state.time);
  }

  if (state.phase !== prevPhase) {
    prevPhase = state.phase;
    syncOverlays();
  }
  if (state.phase === 'playing') {
    syncHud();
  }

  // Skip redundant full-viewport background canvas redraws while a paused fullscreen modal
  // (Prize Wheel / Trophy Room / Journey Map / Toybox) is covering the screen so backdrop-filter
  // blur isn't re-computed every frame — keeps Prize Wheel locked at 60fps!
  if (!modalPaused) {
    renderer.render(state);
  }
  requestAnimationFrame(frame);
}

syncOverlays();
requestAnimationFrame(frame);
