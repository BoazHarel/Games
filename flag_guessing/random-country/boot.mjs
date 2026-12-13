import { COUNTRIES, createCountryDeck } from './countries.mjs';
import { drawWorldMap } from './map.mjs';

let deck = null;
let current = null;
let world = null;
let worldPromise = null;
let paintQueued = false;
let watching = false;

function els() {
  return {
    screen: document.getElementById('random-screen'),
    flag: document.getElementById('rc-flag'),
    nameHe: document.getElementById('rc-name-he'),
    nameEn: document.getElementById('rc-name-en'),
    capHe: document.getElementById('rc-cap-he'),
    capEn: document.getElementById('rc-cap-en'),
    names: document.getElementById('rc-names'),
    canvas: document.getElementById('rc-map'),
    wrap: document.getElementById('rc-map-wrap'),
  };
}

function loadWorld() {
  if (!worldPromise) {
    worldPromise = fetch(new URL('./world.geojson', import.meta.url))
      .then((res) => {
        if (!res.ok) throw new Error('map ' + res.status);
        return res.json();
      })
      .then((data) => {
        world = data;
        return data;
      });
  }
  return worldPromise;
}

function paintMap() {
  const { screen, canvas, wrap } = els();
  if (!screen || screen.classList.contains('hidden') || !current || !world || !canvas || !wrap) return;
  const rect = wrap.getBoundingClientRect();
  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  if (width < 20 || height < 20) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawWorldMap(ctx, width, height, world, current);
}

function schedulePaint() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    paintMap();
  });
}

function watchMap() {
  if (watching) return;
  watching = true;
  const { wrap } = els();
  if (wrap && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => schedulePaint());
    observer.observe(wrap);
  } else {
    window.addEventListener('resize', schedulePaint);
  }
}

function show(country) {
  current = country;
  const ui = els();
  ui.screen.dataset.iso = country.iso2;
  ui.nameHe.textContent = country.nameHe;
  ui.nameEn.textContent = country.nameEn;
  ui.capHe.textContent = country.capitalHe;
  ui.capEn.textContent = country.capitalEn;
  ui.flag.src = new URL(country.flag, import.meta.url).href;
  ui.flag.alt = country.nameEn;
  ui.canvas.setAttribute('aria-label', country.nameEn + ' on the world map');
  ui.names.classList.remove('rc-pop');
  void ui.names.offsetWidth;
  ui.names.classList.add('rc-pop');
  schedulePaint();
}

function enterRandomCountry() {
  deck = createCountryDeck(COUNTRIES);
  watchMap();
  const ui = els();
  ui.screen.classList.remove('hidden');
  show(deck.next());
  loadWorld().then(() => schedulePaint()).catch((err) => {
    console.error(err);
  });
}

function nextRandomCountry() {
  if (!deck) return;
  show(deck.next());
}

window.enterRandomCountry = enterRandomCountry;
window.nextRandomCountry = nextRandomCountry;
