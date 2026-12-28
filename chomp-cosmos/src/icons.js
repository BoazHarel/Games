/**
 * Chomp Cosmos v2 — Custom Handcrafted Inline SVG Icon Suite
 *
 * Crisp, glossy, OS-independent vector icons for all 7 evolution stages,
 * HUD controls, mini-games, modes, hats, and swim trails.
 * Zero external assets; unique gradient IDs prevent DOM collisions.
 */

let uidCounter = 1;
function uid(prefix) {
  return `${prefix}_${uidCounter++}`;
}

function wrap(inner, cls = 'cc-svg') {
  return `<svg class="${cls}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}

export function getStageSvg(stageIndex, cls = 'cc-svg') {
  const g1 = uid('st1');
  const g2 = uid('st2');
  switch (stageIndex) {
    case 0: // Microbe
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#e4fffb"/>
            <stop offset="48%" stop-color="#4ef2dc"/>
            <stop offset="100%" stop-color="#088a9e"/>
          </radialGradient>
        </defs>
        <path d="M12 34 C4 28, 6 44, 15 40" stroke="#7ef9e8" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="36" cy="33" rx="21" ry="17" fill="url(#${g1})" stroke="#d8fffb" stroke-width="2.5"/>
        <circle cx="28" cy="34" r="7" fill="#b7ff70" fill-opacity="0.65"/>
        <ellipse cx="30" cy="23" rx="9" ry="3.5" fill="#fff" fill-opacity="0.45" transform="rotate(-12 30 23)"/>
        <circle cx="43" cy="29" r="5.2" fill="#fff"/><circle cx="44.5" cy="29" r="2.9" fill="#0f172a"/><circle cx="45.6" cy="27.6" r="1.2" fill="#fff"/>
        <path d="M41 38 Q46 42 50 38" stroke="#064e5e" stroke-width="2.6" stroke-linecap="round"/>
      `, cls);

    case 1: // Reef Fish
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffbe3b"/>
            <stop offset="55%" stop-color="#ff6b2b"/>
            <stop offset="100%" stop-color="#ffd166"/>
          </linearGradient>
          <linearGradient id="${g2}" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stop-color="#ff7b29"/>
            <stop offset="100%" stop-color="#ffe66d"/>
          </linearGradient>
        </defs>
        <path d="M19 32 Q7 17 5 22 Q11 32 5 42 Q7 47 19 32 Z" fill="url(#${g2})"/>
        <path d="M24 20 Q34 8 44 21 Z" fill="#38f2d8"/>
        <ellipse cx="37" cy="33" rx="20" ry="15" fill="url(#${g1})"/>
        <path d="M31 19 Q35 33 31 47" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity="0.9"/>
        <path d="M40 20 Q43 33 40 46" stroke="#38f2d8" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>
        <circle cx="48" cy="29" r="5" fill="#fff"/><circle cx="49.5" cy="29" r="2.8" fill="#0f172a"/><circle cx="50.5" cy="27.5" r="1.2" fill="#fff"/>
        <path d="M48 37 Q52 40 55 36" stroke="#7a1c1c" stroke-width="2.4" stroke-linecap="round"/>
      `, cls);

    case 2: // Ocean Shark
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="58%" stop-color="#1d6fd8"/>
            <stop offset="72%" stop-color="#e0f7ff"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
        </defs>
        <path d="M16 33 Q6 16 4 20 Q10 33 6 47 Q10 43 16 33 Z" fill="#1a68c4"/>
        <path d="M26 22 Q34 6 41 22 Z" fill="#1a68c4"/>
        <path d="M59 33 Q47 18 28 21 Q15 24 12 33 Q16 43 29 45 Q47 47 59 33 Z" fill="url(#${g1})"/>
        <path d="M31 29 L30 35 M35 29 L34 35" stroke="#ffd54f" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="47" cy="29" r="4.6" fill="#fff"/><circle cx="48.4" cy="29" r="2.6" fill="#0f172a"/><circle cx="49.3" cy="27.7" r="1.1" fill="#fff"/>
        <path d="M46 37 Q51 40 56 36" stroke="#7c1a2e" stroke-width="2.4" stroke-linecap="round"/>
      `, cls);

    case 3: // Abyss Sea Dragon
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="55%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#5ef2ff"/>
            <stop offset="55%" stop-color="#9d4edd"/>
            <stop offset="100%" stop-color="#3a0ca3"/>
          </radialGradient>
        </defs>
        <path d="M7 39 Q15 24 23 36 Q30 44 37 33" stroke="#7b2cbf" stroke-width="9" stroke-linecap="round"/>
        <path d="M10 31 L14 21 L18 31 M20 30 L24 19 L28 30" fill="#38f8ff"/>
        <ellipse cx="40" cy="34" rx="18" ry="13.5" fill="url(#${g1})"/>
        <path d="M38 22 Q33 9 22 14" stroke="#ff52d9" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="32" cy="36" r="2.2" fill="#38f8ff"/><circle cx="39" cy="37" r="2.2" fill="#38f8ff"/>
        <circle cx="48" cy="30" r="4.8" fill="#fff"/><circle cx="49.3" cy="30" r="2.8" fill="#38f8ff"/><circle cx="50.2" cy="28.6" r="1.3" fill="#fff"/>
      `, cls);

    case 4: // Mega Whale
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0284c7"/>
            <stop offset="56%" stop-color="#38bdf8"/>
            <stop offset="72%" stop-color="#fef3c7"/>
            <stop offset="100%" stop-color="#fde68a"/>
          </linearGradient>
        </defs>
        <path d="M14 35 Q4 21 3 25 Q10 35 4 46 Q8 49 14 35 Z" fill="#0ea5e9"/>
        <path d="M58 36 Q56 17 34 19 Q17 21 11 35 Q18 47 36 48 Q55 49 58 36 Z" fill="url(#${g1})"/>
        <path d="M34 20 L32 11 L38 15 L42 9 L46 15 L51 11 L49 20 Z" fill="#ffd166" stroke="#f59e0b" stroke-width="1.5"/>
        <circle cx="48" cy="31" r="4.6" fill="#fff"/><circle cx="49.4" cy="31" r="2.6" fill="#0f172a"/><circle cx="50.4" cy="29.7" r="1.1" fill="#fff"/>
      `, cls);

    case 5: // Space Whale / Star Ocean
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#4c1d95"/>
            <stop offset="55%" stop-color="#7c3aed"/>
            <stop offset="100%" stop-color="#06b6d4"/>
          </linearGradient>
        </defs>
        <ellipse cx="32" cy="34" rx="28" ry="8" stroke="#fde047" stroke-width="3" transform="rotate(-18 32 34)" opacity="0.85"/>
        <path d="M14 34 Q4 20 3 24 Q10 34 4 44 Q8 47 14 34 Z" fill="#38f8ff"/>
        <ellipse cx="36" cy="34" rx="20" ry="14" fill="url(#${g1})" stroke="#bae6fd" stroke-width="1.8"/>
        <circle cx="26" cy="30" r="1.8" fill="#fff9c4"/><circle cx="33" cy="27" r="2" fill="#fff9c4"/><circle cx="36" cy="36" r="1.7" fill="#fff9c4"/>
        <path d="M26 30 L33 27 L36 36" stroke="#fff9c4" stroke-width="1.1" opacity="0.6"/>
        <circle cx="47" cy="30" r="4.6" fill="#fff"/><circle cx="48.3" cy="30" r="2.7" fill="#f59e0b"/><circle cx="49.2" cy="28.6" r="1.2" fill="#fff"/>
      `, cls);

    case 6: // Supermassive Black Hole
    default:
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffb84d"/>
            <stop offset="48%" stop-color="#f97316" stop-opacity="0.7"/>
            <stop offset="75%" stop-color="#c026d3" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#${g1})"/>
        <ellipse cx="32" cy="32" rx="27" ry="9" stroke="#ffe66d" stroke-width="4" transform="rotate(-18 32 32)"/>
        <ellipse cx="32" cy="32" rx="22" ry="7" stroke="#ff7a29" stroke-width="2.5" transform="rotate(-18 32 32)"/>
        <circle cx="32" cy="32" r="14" fill="#04010d" stroke="#fff3b0" stroke-width="2.8"/>
        <ellipse cx="27" cy="30" rx="2.6" ry="3.4" fill="#fef08a"/>
        <ellipse cx="37" cy="30" rx="2.6" ry="3.4" fill="#fef08a"/>
        <path d="M27 36 Q32 41 37 36" stroke="#ff9e3d" stroke-width="2.4" stroke-linecap="round"/>
      `, cls);
  }
}

export function getUiIconSvg(name, cls = 'cc-svg') {
  const g1 = uid('ui1');
  switch (name) {
    case 'home':
      return wrap(`
        <path d="M10 31 L32 12 L54 31" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M17 28 V52 H47 V28" fill="#38bdf8" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
        <rect x="27" y="37" width="10" height="15" rx="2.5" fill="#fde047"/>
      `, cls);

    case 'sound_on':
      return wrap(`
        <path d="M13 24 H23 L37 13 V51 L23 40 H13 Z" fill="#7bf1a8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
        <path d="M44 23 Q50 32 44 41" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
        <path d="M50 16 Q60 32 50 48" stroke="#5ef2ff" stroke-width="4" stroke-linecap="round"/>
      `, cls);

    case 'sound_off':
      return wrap(`
        <path d="M13 24 H23 L37 13 V51 L23 40 H13 Z" fill="#94a3b8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
        <path d="M44 24 L56 40 M56 24 L44 40" stroke="#ff6b6b" stroke-width="4.5" stroke-linecap="round"/>
      `, cls);

    case 'music_on':
      return wrap(`
        <path d="M25 44 V18 L51 12 V38" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M25 25 L51 19" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="19" cy="45" rx="8.5" ry="6.5" transform="rotate(-18 19 45)" fill="#ff79c6" stroke="#fff" stroke-width="2.6"/>
        <ellipse cx="45" cy="39" rx="8.5" ry="6.5" transform="rotate(-18 45 39)" fill="#38f8ff" stroke="#fff" stroke-width="2.6"/>
      `, cls);

    case 'music_off':
      return wrap(`
        <path d="M25 44 V18 L51 12 V38" stroke="#94a3b8" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="19" cy="45" rx="8.5" ry="6.5" transform="rotate(-18 19 45)" fill="#64748b" stroke="#cbd5e1" stroke-width="2.4"/>
        <ellipse cx="45" cy="39" rx="8.5" ry="6.5" transform="rotate(-18 45 39)" fill="#64748b" stroke="#cbd5e1" stroke-width="2.4"/>
        <path d="M12 12 L52 52" stroke="#ff6b6b" stroke-width="5.2" stroke-linecap="round"/>
      `, cls);

    case 'boss_tab':
      return wrap(`
        <circle cx="32" cy="37" r="18" fill="#c026d3" stroke="#fff" stroke-width="2.8"/>
        <path d="M18 22 L15 11 L25 17 L32 8 L39 17 L49 11 L46 22 Z" fill="#fde047" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M21 34 L28 38 M43 34 L36 38" stroke="#1e1b4b" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="25" cy="39" r="3.8" fill="#fff"/><circle cx="25.5" cy="39" r="2" fill="#0f172a"/>
        <circle cx="39" cy="39" r="3.8" fill="#fff"/><circle cx="38.5" cy="39" r="2" fill="#0f172a"/>
        <path d="M25 47 Q32 52 39 47" stroke="#fde047" stroke-width="2.8" stroke-linecap="round"/>
      `, cls);

    case 'party_tab':
      return wrap(`
        <path d="M12 52 L24 22 L42 40 Z" fill="#ff52d9" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M18 37 L30 49 M22 29 L35 42" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M36 10 L38.5 17 L46 18.5 L40.5 23 L42 30 L36 26.5 L30 30 L31.5 23 L26 18.5 L33.5 17 Z" fill="#fde047" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="52" cy="14" r="4" fill="#38f8ff"/>
        <circle cx="54" cy="30" r="3.5" fill="#7bf1a8"/>
        <circle cx="21" cy="12" r="3.5" fill="#ff9e3d"/>
      `, cls);

    case 'camera':
      return wrap(`
        <rect x="8" y="18" width="48" height="34" rx="9" fill="#38bdf8" stroke="#fff" stroke-width="3"/>
        <path d="M21 18 L25 11 H39 L43 18 Z" fill="#fde047" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="32" cy="35" r="11" fill="#1e1b4b" stroke="#fff" stroke-width="3"/>
        <circle cx="32" cy="35" r="5" fill="#5ef2ff"/>
        <circle cx="48" cy="25" r="3" fill="#ff52d9"/>
      `, cls);

    case 'restart':
      return wrap(`
        <path d="M49 26 A18 18 0 1 0 50 39" stroke="#5ef2ff" stroke-width="6" stroke-linecap="round"/>
        <path d="M41 15 L52 26 L40 31 Z" fill="#ffe66d"/>
      `, cls);

    case 'star':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff7b0"/>
            <stop offset="55%" stop-color="#ffd166"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <path d="M32 6 L39.5 22 L57 24.2 L44 36.2 L47.4 54 L32 45.2 L16.6 54 L20 36.2 L7 24.2 L24.5 22 Z" fill="url(#${g1})" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
      `, cls);

    case 'crown':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff3a0"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <path d="M10 47 L6 20 L21 31 L32 13 L43 31 L58 20 L54 47 Z" fill="url(#${g1})" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="32" cy="36" r="4" fill="#ff4d6d"/>
        <circle cx="19" cy="38" r="3" fill="#38f8ff"/>
        <circle cx="45" cy="38" r="3" fill="#7bf1a8"/>
      `, cls);

    case 'heart_full':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#ffb3c6"/>
            <stop offset="50%" stop-color="#ff4d79"/>
            <stop offset="100%" stop-color="#c9184a"/>
          </radialGradient>
        </defs>
        <path d="M32 54 C14 42 7 32 7 22 C7 13 14 8 22 8 C27 8 30 11 32 15 C34 11 37 8 42 8 C50 8 57 13 57 22 C57 32 50 42 32 54 Z" fill="url(#${g1})" stroke="#fff" stroke-width="2.5"/>
        <ellipse cx="21" cy="19" rx="5" ry="3" fill="#fff" fill-opacity="0.55" transform="rotate(-25 21 19)"/>
      `, cls);

    case 'heart_empty':
      return wrap(`
        <circle cx="32" cy="32" r="21" fill="rgba(148,248,255,0.16)" stroke="#bae6fd" stroke-width="3" stroke-dasharray="6 5"/>
        <ellipse cx="24" cy="23" rx="5" ry="2.6" fill="#fff" fill-opacity="0.55" transform="rotate(-30 24 23)"/>
      `, cls);

    case 'dash':
      return wrap(`
        <path d="M37 7 L15 36 H31 L25 57 L50 27 H34 Z" fill="#ffe66d" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
        <path d="M7 22 H17 M5 32 H12 M9 42 H18" stroke="#7ef9ff" stroke-width="3.5" stroke-linecap="round"/>
      `, cls);

    case 'emote_horn':
      return wrap(`
        <!-- Cheerful cartoon brass party-horn + floating musical note! -->
        <path d="M11 39 L37 18 L43 44 L13 44 Z" fill="#fde047" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="40" cy="31" rx="6" ry="13.5" transform="rotate(-12 40 31)" fill="#ff52d9" stroke="#ffffff" stroke-width="2.6"/>
        <circle cx="11" cy="41.5" r="5.5" fill="#38f8ff" stroke="#ffffff" stroke-width="2.2"/>
        <path d="M49 20 L57 14 M51 30 L59 30 M49 40 L57 45" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M23 22 V10 L33 7 V17" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="20.5" cy="22" r="3.8" fill="#38f8ff" stroke="#ffffff" stroke-width="1.6"/>
      `, cls);

    case 'play':
      return wrap(`
        <path d="M20 12 L52 32 L20 52 Z" fill="#ffffff" stroke="#fff7c2" stroke-width="3" stroke-linejoin="round"/>
      `, cls);

    case 'trophy':
      return wrap(`
        <path d="M18 12 H46 V26 C46 36 39 42 32 42 C25 42 18 36 18 26 Z" fill="#ffd166" stroke="#fff" stroke-width="2.8"/>
        <path d="M18 16 H9 C9 26 13 30 18 30 M46 16 H55 C55 26 51 30 46 30" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/>
        <rect x="28" y="42" width="8" height="9" fill="#f59e0b"/>
        <rect x="20" y="50" width="24" height="6" rx="3" fill="#ffd166" stroke="#fff" stroke-width="2"/>
      `, cls);

    case 'infinity':
      return wrap(`
        <path d="M20 32 C20 23 30 23 32 32 C34 41 44 41 44 32 C44 23 34 23 32 32 C30 41 20 41 20 32 Z" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/>
      `, cls);

    case 'arrow_right':
      return wrap(`
        <path d="M14 32 H48 M36 19 L49 32 L36 45" stroke="#ffe66d" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      `, cls);

    case 'arrow_left':
      return wrap(`
        <path d="M50 32 H16 M28 19 L15 32 L28 45" stroke="#ffe66d" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      `, cls);

    case 'mode_adventure':
      return wrap(`
        <circle cx="20" cy="20" r="10" fill="#ffe66d"/>
        <path d="M20 5 V8 M20 32 V35 M5 20 H8 M32 20 H35" stroke="#ffe66d" stroke-width="3" stroke-linecap="round"/>
        <path d="M24 41 Q15 31 14 35 Q18 41 14 47 Q16 50 24 41 Z" fill="#ffd166"/>
        <ellipse cx="39" cy="41" rx="16" ry="11" fill="#ff7b29" stroke="#fff" stroke-width="2"/>
        <circle cx="47" cy="38" r="3.6" fill="#fff"/><circle cx="48" cy="38" r="2" fill="#0f172a"/>
      `, cls);

    case 'mode_turbo':
      return wrap(`
        <path d="M24 7 L9 32 H20 L16 52 L34 25 H22 Z" fill="#ffe66d" stroke="#fff" stroke-width="2"/>
        <path d="M57 38 Q48 26 33 28 Q24 31 21 38 Q25 46 35 48 Q48 49 57 38 Z" fill="#38bdf8" stroke="#fff" stroke-width="2"/>
        <path d="M35 28 Q41 17 46 28 Z" fill="#1d6fd8"/>
        <circle cx="48" cy="35" r="3.3" fill="#fff"/><circle cx="49" cy="35" r="1.9" fill="#0f172a"/>
      `, cls);

    case 'mode_coop':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#38f8ff"/>
            <stop offset="100%" stop-color="#fde047"/>
          </linearGradient>
        </defs>
        <!-- Glowing P1 (cyan-gold) & P2 (coral-magenta) buddy halos -->
        <circle cx="19" cy="37" r="16.5" fill="rgba(56,248,255,0.16)" stroke="#38f8ff" stroke-width="2.4"/>
        <circle cx="45" cy="37" r="16.5" fill="rgba(255,82,217,0.18)" stroke="#ff52d9" stroke-width="2.4"/>
        <!-- Sparkling High-Five Heart between the two brothers! -->
        <path d="M32 23 C26 18 24 14 27 11 C29 9 31 10.5 32 12.5 C33 10.5 35 9 37 11 C40 14 38 18 32 23 Z" fill="#ff4d79" stroke="#fff7c2" stroke-width="1.8"/>
        <!-- Left Buddy Fish (P1: Sunny Gold/Orange + Cyan Crown) -->
        <path d="M10 37 L4 31 V43 Z" fill="#fde047"/>
        <ellipse cx="19" cy="37" rx="10.5" ry="7.8" fill="#ff9f43" stroke="#fff" stroke-width="1.8"/>
        <path d="M14 29 L13 24 L17 27 L19 23 L21 27 L25 24 L24 29 Z" fill="#fde047" stroke="#0284c7" stroke-width="1"/>
        <circle cx="24" cy="35.2" r="2.7" fill="#fff"/><circle cx="24.8" cy="35.2" r="1.5" fill="#0f172a"/>
        <!-- Right Buddy Fish (P2: Coral-Magenta + Pink Heart Crown) -->
        <path d="M54 37 L60 31 V43 Z" fill="#ff79c6"/>
        <ellipse cx="45" cy="37" rx="10.5" ry="7.8" fill="#ff52d9" stroke="#fff" stroke-width="1.8"/>
        <path d="M40 29 L39 24 L43 27 L45 23 L47 27 L51 24 L50 29 Z" fill="#ff79c6" stroke="#ffffff" stroke-width="1"/>
        <circle cx="40" cy="35.2" r="2.7" fill="#fff"/><circle cx="39.2" cy="35.2" r="1.5" fill="#0f172a"/>
        <!-- Cute '2P' twin-dot pill underneath -->
        <circle cx="27" cy="56" r="3.2" fill="#38f8ff" stroke="#fff" stroke-width="1.4"/>
        <circle cx="37" cy="56" r="3.2" fill="#ff52d9" stroke="#fff" stroke-width="1.4"/>
      `, cls);

    case 'lock':
      return wrap(`
        <path d="M21 29 V22 C21 15 26 11 32 11 C38 11 43 15 43 22 V29" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>
        <rect x="15" y="28" width="34" height="26" rx="7" fill="#64748b" stroke="#e2e8f0" stroke-width="2.5"/>
        <circle cx="32" cy="40" r="4" fill="#fde047"/>
      `, cls);

    case 'atlas':
      return wrap(`
        <rect x="10" y="12" width="44" height="40" rx="8" fill="#6366f1" stroke="#fff" stroke-width="3"/>
        <path d="M32 12 V52" stroke="#fff" stroke-width="3"/>
        <circle cx="21" cy="28" r="5.5" fill="#fde047"/>
        <path d="M38 24 H48 M38 33 H48 M38 42 H45" stroke="#5ef2ff" stroke-width="3.5" stroke-linecap="round"/>
      `, cls);

    case 'key':
      return wrap(`
        <circle cx="22" cy="26" r="11" fill="#fde047" stroke="#fff" stroke-width="3"/>
        <circle cx="22" cy="26" r="4" fill="#7c2d12"/>
        <path d="M31 33 L52 52 M43 43 L49 37 M48 48 L54 42" stroke="#fde047" stroke-width="5.5" stroke-linecap="round"/>
      `, cls);

    case 'toybox':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffe66d"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <path d="M12 26 L20 14 H44 L52 26 Z" fill="#ff6b9d" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="10" y="26" width="44" height="27" rx="7" fill="url(#${g1})" stroke="#fff" stroke-width="2.8"/>
        <rect x="26" y="34" width="12" height="9" rx="3" fill="#38bdf8" stroke="#fff" stroke-width="2"/>
        <path d="M32 6 L34.8 13 L42 14.5 L36.5 19 L38 26 L32 22.5 L26 26 L27.5 19 L22 14.5 L29.2 13 Z" fill="#5ef2ff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
      `, cls);

    case 'close':
      return wrap(`
        <path d="M18 18 L46 46 M46 18 L18 46" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
      `, cls);

    case 'chill_shield':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7ef9ff"/>
            <stop offset="52%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
        </defs>
        <path d="M32 6 L54 15 V31 C54 45 44 54 32 59 C20 54 10 45 10 31 V15 Z" fill="url(#${g1})" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M32 45 C22 38 18 32 18 26.5 C18 21.5 22 18.5 26.5 18.5 C29.2 18.5 31 20 32 22.2 C33 20 34.8 18.5 37.5 18.5 C42 18.5 46 21.5 46 26.5 C46 32 42 38 32 45 Z" fill="#ff5ca8" stroke="#fff7c2" stroke-width="2.2"/>
        <path d="M49 9 L51 14 L56 15.5 L51 17 L49 22 L47 17 L42 15.5 L47 14 Z" fill="#fde047"/>
      `, cls);

    case 'journey_map':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="55%" stop-color="#fde047"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <!-- Folded storybook treasure map -->
        <path d="M8 16 L24 11 L40 16 L56 11 V48 L40 53 L24 48 L8 53 Z" fill="url(#${g1})" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>
        <path d="M24 11 V48 M40 16 V53" stroke="#b45309" stroke-width="2" opacity="0.45"/>
        <!-- Winding adventure path across realms -->
        <path d="M15 41 C20 26, 28 24, 33 34 C38 43, 45 36, 48 25" stroke="#0284c7" stroke-width="4" stroke-linecap="round" stroke-dasharray="5 5"/>
        <!-- Starting coral dot & destination crown star -->
        <circle cx="15" cy="41" r="4.5" fill="#22c55e" stroke="#ffffff" stroke-width="2"/>
        <!-- Glowing red/pink location pin at current spot! -->
        <path d="M48 14 C43 14 40 17.5 40 21.5 C40 27 48 34 48 34 C48 34 56 27 56 21.5 C56 17.5 53 14 48 14 Z" fill="#ff4d6d" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="48" cy="21" r="3.4" fill="#fffbeb"/>
      `, cls);

    case 'surprise_egg':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="38%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#fffbeb"/>
            <stop offset="48%" stop-color="#f472b6"/>
            <stop offset="100%" stop-color="#7c3aed"/>
          </radialGradient>
        </defs>
        <path d="M32 8 C46 8 54 27 54 40 C54 51 44 57 32 57 C20 57 10 51 10 40 C10 27 18 8 32 8 Z" fill="url(#${g1})" stroke="#fde047" stroke-width="3.2"/>
        <path d="M13 35 L20 29 L26 36 L32 28 L38 36 L44 29 L51 35" stroke="#fde047" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="23" cy="21" r="3.5" fill="#38f8ff"/>
        <circle cx="41" cy="22" r="3" fill="#fde047"/>
        <circle cx="32" cy="46" r="4" fill="#7bf1a8"/>
      `, cls);

    case 'prize_wheel':
      return wrap(`
        <!-- Colorful 8-slice carnival Surprise Prize Wheel icon -->
        <circle cx="32" cy="34" r="24" fill="#1e1b4b" stroke="#fde047" stroke-width="3.6"/>
        <path d="M32 34 L32 12 A22 22 0 0 1 47.6 18.4 Z" fill="#fde047"/>
        <path d="M32 34 L47.6 18.4 A22 22 0 0 1 54 34 Z" fill="#fb7185"/>
        <path d="M32 34 L54 34 A22 22 0 0 1 47.6 49.6 Z" fill="#c084fc"/>
        <path d="M32 34 L47.6 49.6 A22 22 0 0 1 32 56 Z" fill="#38bdf8"/>
        <path d="M32 34 L32 56 A22 22 0 0 1 16.4 49.6 Z" fill="#4ade80"/>
        <path d="M32 34 L16.4 49.6 A22 22 0 0 1 10 34 Z" fill="#f472b6"/>
        <path d="M32 34 L10 34 A22 22 0 0 1 16.4 18.4 Z" fill="#22d3ee"/>
        <path d="M32 34 L16.4 18.4 A22 22 0 0 1 32 12 Z" fill="#fb923c"/>
        <circle cx="32" cy="34" r="22" stroke="#ffffff" stroke-width="2" fill="none"/>
        <!-- Rim pegs -->
        <circle cx="32" cy="12" r="2.1" fill="#fffbeb"/>
        <circle cx="47.6" cy="18.4" r="2.1" fill="#fffbeb"/>
        <circle cx="54" cy="34" r="2.1" fill="#fffbeb"/>
        <circle cx="47.6" cy="49.6" r="2.1" fill="#fffbeb"/>
        <circle cx="32" cy="56" r="2.1" fill="#fffbeb"/>
        <circle cx="16.4" cy="49.6" r="2.1" fill="#fffbeb"/>
        <circle cx="10" cy="34" r="2.1" fill="#fffbeb"/>
        <circle cx="16.4" cy="18.4" r="2.1" fill="#fffbeb"/>
        <!-- Center gold hub + top pointer -->
        <circle cx="32" cy="34" r="7.5" fill="#fde047" stroke="#ffffff" stroke-width="2.4"/>
        <circle cx="32" cy="34" r="3" fill="#ef4444"/>
        <path d="M26 5 H38 L32 16 Z" fill="#ff4d6d" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
      `, cls);

    case 'spin_arrow':
      return wrap(`
        <path d="M49 28 A18 18 0 1 0 47 43" stroke="#ffffff" stroke-width="6.2" stroke-linecap="round"/>
        <path d="M41 14 L55 28 L39 33 Z" fill="#fde047" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M25 26 L39 34 L25 42 Z" fill="#ff52d9" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
      `, cls);

    case 'dice':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="60%" stop-color="#fef9c3"/>
            <stop offset="100%" stop-color="#fde68a"/>
          </linearGradient>
        </defs>
        <!-- Glossy rounded playful cartoon die with rainbow pips & sparkle glint! -->
        <rect x="9" y="11" width="46" height="46" rx="12" fill="url(#${g1})" stroke="#ffffff" stroke-width="3.2"/>
        <rect x="12" y="14" width="40" height="40" rx="9" fill="none" stroke="#f59e0b" stroke-width="2" opacity="0.45"/>
        <!-- 5 cheerful colorful pips -->
        <circle cx="22" cy="24" r="4.4" fill="#ff595e"/>
        <circle cx="42" cy="24" r="4.4" fill="#38bdf8"/>
        <circle cx="32" cy="34" r="4.8" fill="#a855f7"/>
        <circle cx="22" cy="44" r="4.4" fill="#22c55e"/>
        <circle cx="42" cy="44" r="4.4" fill="#ec4899"/>
        <!-- Tiny golden sparkle at top-right corner -->
        <path d="M53 5 L54.8 9.8 L59.5 11.5 L54.8 13.2 L53 18 L51.2 13.2 L46.5 11.5 L51.2 9.8 Z" fill="#fde047" stroke="#ffffff" stroke-width="1"/>
      `, cls);

    case 'portal':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="38%" stop-color="#38f8ff"/>
            <stop offset="72%" stop-color="#c084fc"/>
            <stop offset="100%" stop-color="#ec4899" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="26" fill="url(#${g1})"/>
        <path d="M32 10 A22 22 0 1 1 12 41" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
        <path d="M32 17 A15 15 0 1 0 47 32" stroke="#38f8ff" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M32 23 A9 9 0 1 1 24 35" stroke="#ff79c6" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="32" cy="32" r="4.5" fill="#ffffff"/>
      `, cls);

    default:
      return wrap(`<circle cx="32" cy="32" r="18" fill="#5ef2ff"/>`, cls);
  }
}

export function getEventSvg(eventType, cls = 'cc-svg') {
  switch (eventType) {
    case 'bubble_frenzy':
      return wrap(`
        <circle cx="24" cy="36" r="16" fill="rgba(94,242,255,0.45)" stroke="#fff" stroke-width="3"/>
        <circle cx="44" cy="22" r="11" fill="rgba(255,140,220,0.5)" stroke="#fff" stroke-width="2.5"/>
        <circle cx="45" cy="46" r="8" fill="rgba(255,230,109,0.55)" stroke="#fff" stroke-width="2"/>
        <ellipse cx="19" cy="30" rx="5" ry="2.5" fill="#fff" transform="rotate(-35 19 30)"/>
      `, cls);

    case 'rainbow_rush':
      return wrap(`
        <path d="M9 44 A23 23 0 0 1 55 44" stroke="#ff595e" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M14 44 A18 18 0 0 1 50 44" stroke="#ffca3a" stroke-width="5" stroke-linecap="round"/>
        <path d="M19 44 A13 13 0 0 1 45 44" stroke="#38f8ff" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M35 16 L24 35 H33 L29 52 L44 31 H35 Z" fill="#fff" stroke="#ffd166" stroke-width="2"/>
      `, cls);

    case 'vortex_feast':
      return wrap(`
        <path d="M32 32 m-22 0 a22 22 0 1 1 36 16" stroke="#d946ef" stroke-width="5" stroke-linecap="round"/>
        <path d="M32 32 m-14 0 a14 14 0 1 1 22 10" stroke="#38f8ff" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="32" cy="32" r="6" fill="#fde047"/>
      `, cls);

    case 'comet_rush':
      return wrap(`
        <path d="M10 50 L36 24" stroke="#38f8ff" stroke-width="10" stroke-linecap="round" opacity="0.5"/>
        <path d="M16 44 L40 20" stroke="#ffe66d" stroke-width="6" stroke-linecap="round"/>
        <circle cx="44" cy="18" r="10" fill="#fff" stroke="#ffd166" stroke-width="3"/>
      `, cls);

    case 'supernova_chain':
      return wrap(`
        <circle cx="32" cy="32" r="24" fill="rgba(255,165,40,0.28)" stroke="#ffe66d" stroke-width="3" stroke-dasharray="6 5"/>
        <path d="M32 8 L37 25 L54 27 L41 37 L45 54 L32 44 L19 54 L23 37 L10 27 L27 25 Z" fill="#ff9e00" stroke="#fff" stroke-width="2.5"/>
        <circle cx="32" cy="32" r="7" fill="#fff"/>
      `, cls);

    case 'pinata_dash':
      return wrap(`
        <path d="M32 6 L39 22 L56 24 L43 35 L47 52 L32 43 L17 52 L21 35 L8 24 L25 22 Z" fill="#ff52d9" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="32" cy="31" r="9" fill="#fde047" stroke="#fff" stroke-width="2"/>
        <circle cx="14" cy="14" r="3.5" fill="#38f8ff"/>
        <circle cx="52" cy="15" r="3.5" fill="#7bf1a8"/>
      `, cls);

    case 'mega_chomp':
      return wrap(`
        <path d="M12 34 C12 15 52 15 52 34 Z" fill="#ff4d6d" stroke="#fff" stroke-width="2.8"/>
        <circle cx="24" cy="24" r="4.5" fill="#fde047"/>
        <circle cx="40" cy="23" r="4" fill="#38f8ff"/>
        <circle cx="32" cy="17" r="3.2" fill="#ffffff"/>
        <rect x="22" y="33" width="20" height="20" rx="8" fill="#fff3c4" stroke="#fff" stroke-width="2.6"/>
        <circle cx="28" cy="42" r="2.6" fill="#0f172a"/>
        <circle cx="36" cy="42" r="2.6" fill="#0f172a"/>
        <path d="M28 47 Q32 51 36 47" stroke="#be123c" stroke-width="2.2" stroke-linecap="round"/>
      `, cls);

    case 'ice_cream_truck':
      return wrap(`
        <rect x="8" y="24" width="44" height="22" rx="6" fill="#fda4af" stroke="#fff" stroke-width="2.6"/>
        <rect x="34" y="28" width="13" height="9" rx="2.5" fill="#bae6fd"/>
        <path d="M22 24 L26 11 L30 24 Z" fill="#fbbf24" stroke="#fff" stroke-width="1.8"/>
        <circle cx="26" cy="11" r="6" fill="#ff79c6" stroke="#fff" stroke-width="1.8"/>
        <circle cx="18" cy="48" r="6" fill="#1e293b" stroke="#fff" stroke-width="2.4"/>
        <circle cx="42" cy="48" r="6" fill="#1e293b" stroke="#fff" stroke-width="2.4"/>
      `, cls);

    case 'sneezy_pepper':
      return wrap(`
        <path d="M10 38 C8 27 18 22 24 25 C28 16 44 16 47 26 C55 26 57 38 49 43 H16 C11 43 10 41 10 38 Z" fill="#fef3c7" stroke="#f59e0b" stroke-width="3"/>
        <path d="M44 26 L58 18 M46 33 L60 33 M44 40 L57 48" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="24" cy="31" r="2.5" fill="#0f172a"/>
        <circle cx="35" cy="31" r="2.5" fill="#0f172a"/>
        <path d="M26 38 Q30 34 34 38" stroke="#ea580c" stroke-width="2.6" stroke-linecap="round"/>
      `, cls);

    case 'meteor_pinata':
      return wrap(`
        <path d="M6 52 L22 36" stroke="#ff52d9" stroke-width="7" stroke-linecap="round" opacity="0.65"/>
        <path d="M10 56 L26 40" stroke="#38f8ff" stroke-width="5" stroke-linecap="round" opacity="0.75"/>
        <path d="M36 9 L42 23 L57 25 L46 35 L49 50 L36 42 L23 50 L26 35 L15 25 L30 23 Z" fill="#fde047" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M24 28 H48 M26 36 H46" stroke="#ff52d9" stroke-width="3.5" stroke-linecap="round"/>
      `, cls);

    case 'boss_encounter':
      return wrap(`
        <path d="M14 48 Q18 38 22 48 M26 50 Q32 40 38 50 M42 48 Q46 38 50 48" stroke="#ff52d9" stroke-width="5" stroke-linecap="round"/>
        <circle cx="32" cy="31" r="17" fill="#c026d3" stroke="#fff" stroke-width="2.5"/>
        <path d="M22 16 L20 9 L27 13 L32 7 L37 13 L44 9 L42 16 Z" fill="#ffd166"/>
        <circle cx="26" cy="31" r="4" fill="#fff"/><circle cx="26" cy="31" r="2" fill="#0f172a"/>
        <circle cx="38" cy="31" r="4" fill="#fff"/><circle cx="38" cy="31" r="2" fill="#0f172a"/>
      `, cls);

    default:
      return getUiIconSvg('star', cls);
  }
}

export function getHatSvg(hatId, cls = 'cc-svg') {
  switch (hatId) {
    case 'none':
      return wrap(`
        <circle cx="32" cy="32" r="18" stroke="#94a3b8" stroke-width="4" stroke-dasharray="6 5"/>
        <circle cx="32" cy="32" r="5" fill="#cbd5e1"/>
      `, cls);
    case 'crown':
      return getUiIconSvg('crown', cls);
    case 'propeller':
      return wrap(`
        <path d="M14 48 A18 18 0 0 1 50 48 Z" fill="#38bdf8" stroke="#fff" stroke-width="2.6"/>
        <path d="M24 48 A14 18 0 0 1 40 48 Z" fill="#fde047"/>
        <path d="M14 48 H50" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/>
        <rect x="29.5" y="18" width="5" height="12" rx="2" fill="#e2e8f0"/>
        <ellipse cx="20" cy="18" rx="11" ry="4" fill="#ff595e" stroke="#fff" stroke-width="2"/>
        <ellipse cx="44" cy="18" rx="11" ry="4" fill="#22c55e" stroke="#fff" stroke-width="2"/>
        <circle cx="32" cy="18" r="4.5" fill="#fde047" stroke="#fff" stroke-width="2"/>
      `, cls);
    case 'firefighter':
      return wrap(`
        <path d="M10 46 Q32 40 54 46 L50 52 Q32 48 14 52 Z" fill="#b91c1c" stroke="#fff" stroke-width="2.2"/>
        <path d="M16 44 C16 20 48 20 48 44 Z" fill="#ef4444" stroke="#fff" stroke-width="2.6"/>
        <path d="M32 14 V44" stroke="#fca5a5" stroke-width="3" stroke-linecap="round"/>
        <path d="M25 27 H39 L37 39 L32 43 L27 39 Z" fill="#fde047" stroke="#92400e" stroke-width="2"/>
      `, cls);
    case 'viking':
      return wrap(`
        <path d="M16 32 C6 28 5 14 14 10 C12 18 15 24 21 26 Z" fill="#fffbeb" stroke="#d97706" stroke-width="2.2"/>
        <path d="M48 32 C58 28 59 14 50 10 C52 18 49 24 43 26 Z" fill="#fffbeb" stroke="#d97706" stroke-width="2.2"/>
        <path d="M16 46 C16 22 48 22 48 46 Z" fill="#94a3b8" stroke="#fff" stroke-width="2.6"/>
        <rect x="14" y="42" width="36" height="8" rx="4" fill="#fbbf24" stroke="#fff" stroke-width="2"/>
        <circle cx="24" cy="46" r="2" fill="#fff"/><circle cx="32" cy="46" r="2" fill="#fff"/><circle cx="40" cy="46" r="2" fill="#fff"/>
      `, cls);
    case 'pirate':
      return wrap(`
        <path d="M8 44 Q32 10 56 44 Q32 50 8 44 Z" fill="#1e293b" stroke="#f8fafc" stroke-width="2.8"/>
        <path d="M14 42 Q32 47 50 42" stroke="#ffd166" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="32" cy="31" r="6" fill="#fff"/>
        <path d="M24 38 L40 27 M24 27 L40 38" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
      `, cls);
    case 'party':
      return wrap(`
        <path d="M16 50 L32 12 L48 50 Z" fill="#ff52d9" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M21 38 L43 38 M26 26 L38 26" stroke="#ffe66d" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="32" cy="11" r="6" fill="#38f8ff" stroke="#fff" stroke-width="2"/>
      `, cls);
    case 'astro':
      return wrap(`
        <circle cx="32" cy="34" r="20" fill="rgba(186,230,253,0.28)" stroke="#e2e8f0" stroke-width="4"/>
        <path d="M20 26 Q32 18 44 26" stroke="#38f8ff" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="24" cy="27" rx="5" ry="2.6" fill="#fff" opacity="0.8" transform="rotate(-25 24 27)"/>
      `, cls);
    case 'dino':
      return wrap(`
        <path d="M16 46 C14 24 28 16 42 20 C52 23 54 36 52 46 Z" fill="#22c55e" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M17 26 L10 18 L22 20 L22 10 L32 18 L38 10 L42 21" fill="#fde047" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="40" cy="32" r="4.6" fill="#ffffff"/><circle cx="41.4" cy="32" r="2.5" fill="#0f172a"/>
        <path d="M36 42 L39 46 L42 42 L45 46 L48 42" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      `, cls);
    case 'halo':
      return wrap(`
        <ellipse cx="32" cy="34" rx="22" ry="9" stroke="#fde047" stroke-width="5.5"/>
        <ellipse cx="32" cy="34" rx="22" ry="9" stroke="#fff" stroke-width="2"/>
        <path d="M32 12 L34.5 19 L42 21 L34.5 23 L32 30 L29.5 23 L22 21 L29.5 19 Z" fill="#38f8ff"/>
      `, cls);
    default:
      return getUiIconSvg('crown', cls);
  }
}

export function getTrailSvg(trailId, cls = 'cc-svg') {
  switch (trailId) {
    case 'bubbles':
      return wrap(`
        <circle cx="16" cy="42" r="6" fill="rgba(94,242,255,0.45)" stroke="#fff" stroke-width="2.5"/>
        <circle cx="32" cy="32" r="9.5" fill="rgba(94,242,255,0.5)" stroke="#fff" stroke-width="2.8"/>
        <circle cx="48" cy="21" r="7.5" fill="rgba(186,255,255,0.6)" stroke="#fff" stroke-width="2.5"/>
      `, cls);
    case 'rainbow':
      return wrap(`
        <path d="M10 44 Q28 18 54 22" stroke="#ff595e" stroke-width="5" stroke-linecap="round"/>
        <path d="M12 49 Q30 24 54 28" stroke="#ffca3a" stroke-width="5" stroke-linecap="round"/>
        <path d="M14 54 Q32 30 54 34" stroke="#38f8ff" stroke-width="5" stroke-linecap="round"/>
      `, cls);
    case 'stardust':
      return wrap(`
        <path d="M16 44 L18 39 L23 37 L18 35 L16 30 L14 35 L9 37 L14 39 Z" fill="#fde047"/>
        <path d="M34 36 L37 27 L46 24 L37 21 L34 12 L31 21 L22 24 L31 27 Z" fill="#fff3b0" stroke="#ffd166" stroke-width="1.5"/>
        <path d="M49 48 L51 43 L56 41 L51 39 L49 34 L47 39 L42 41 L47 43 Z" fill="#38f8ff"/>
      `, cls);
    case 'neon':
      return wrap(`
        <path d="M10 42 C22 18, 36 48, 54 22" stroke="#ff52d9" stroke-width="8" stroke-linecap="round" opacity="0.5"/>
        <path d="M10 42 C22 18, 36 48, 54 22" stroke="#38f8ff" stroke-width="3.5" stroke-linecap="round"/>
      `, cls);
    case 'galaxy':
      return wrap(`
        <path d="M12 44 C20 18, 42 46, 52 20" stroke="#c026d3" stroke-width="9" stroke-linecap="round" opacity="0.55"/>
        <path d="M12 44 C20 18, 42 46, 52 20" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="24" cy="26" r="3" fill="#fff"/><circle cx="44" cy="36" r="2.8" fill="#38f8ff"/>
      `, cls);
    default:
      return getTrailSvg('bubbles', cls);
  }
}

export function getAccessorySvg(accId, cls = 'cc-svg') {
  switch (accId) {
    case 'none':
      return wrap(`
        <circle cx="32" cy="32" r="18" stroke="#94a3b8" stroke-width="4" stroke-dasharray="6 5"/>
        <circle cx="32" cy="32" r="5" fill="#cbd5e1"/>
      `, cls);
    case 'cape':
      return wrap(`
        <path d="M20 18 Q32 23 44 18 L54 52 Q32 46 10 52 Z" fill="#ef4444" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M24 20 Q32 24 40 20 L46 47 Q32 43 18 47 Z" fill="#dc2626"/>
        <path d="M32 26 L34.6 33 L42 34 L36.4 38.6 L38 46 L32 42 L26 46 L27.6 38.6 L22 34 L29.4 33 Z" fill="#fde047"/>
        <circle cx="22" cy="18" r="4.5" fill="#fde047" stroke="#fff" stroke-width="1.8"/>
        <circle cx="42" cy="18" r="4.5" fill="#fde047" stroke="#fff" stroke-width="1.8"/>
      `, cls);
    case 'shades':
      return wrap(`
        <rect x="8" y="22" width="21" height="16" rx="5" fill="#0f172a" stroke="#38f8ff" stroke-width="3.2"/>
        <rect x="35" y="22" width="21" height="16" rx="5" fill="#0f172a" stroke="#ff52d9" stroke-width="3.2"/>
        <path d="M29 29 H35" stroke="#fde047" stroke-width="3.5"/>
        <path d="M13 26 L21 34 M40 26 L48 34" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
      `, cls);
    case 'bowtie':
      return wrap(`
        <path d="M10 20 L31 32 L10 44 Z" fill="#ff52d9" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M54 20 L33 32 L54 44 Z" fill="#38f8ff" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="32" cy="32" r="7.5" fill="#fde047" stroke="#fff" stroke-width="2.4"/>
      `, cls);
    case 'wings':
      return wrap(`
        <path d="M30 34 C22 12 6 14 8 28 C9 37 18 42 30 39 Z" fill="#38f8ff" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M30 38 C20 40 12 48 18 53 C24 57 30 48 31 41 Z" fill="#ff52d9" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M34 34 C42 12 58 14 56 28 C55 37 46 42 34 39 Z" fill="#38f8ff" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M34 38 C44 40 52 48 46 53 C40 57 34 48 33 41 Z" fill="#ff52d9" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="32" cy="36" r="5.5" fill="#fde047" stroke="#ffffff" stroke-width="2.2"/>
      `, cls);
    default:
      return getAccessorySvg('none', cls);
  }
}

export function getStickerSvg(stickerId, cls = 'cc-svg') {
  switch (stickerId) {
    case 'duck_parade':
      return wrap(`
        <ellipse cx="28" cy="40" rx="18" ry="12" fill="#facc15" stroke="#fff" stroke-width="2.4"/>
        <circle cx="40" cy="24" r="11" fill="#fde047" stroke="#fff" stroke-width="2.4"/>
        <path d="M49 23 L58 26 L49 29 Z" fill="#f97316" stroke="#fff" stroke-width="1.8"/>
        <circle cx="43" cy="22" r="2.8" fill="#0f172a"/>
        <path d="M33 13 L32 8 L37 11 L40 6 L43 11 L48 8 L47 13 Z" fill="#ff52d9" stroke="#fff" stroke-width="1.4"/>
      `, cls);
    case 'disco_party':
      return wrap(`
        <line x1="32" y1="6" x2="32" y2="15" stroke="#fff" stroke-width="3"/>
        <circle cx="32" cy="34" r="19" fill="#cbd5e1" stroke="#fff" stroke-width="2.8"/>
        <rect x="20" y="24" width="7" height="7" fill="#ff52d9"/>
        <rect x="29" y="24" width="7" height="7" fill="#38f8ff"/>
        <rect x="38" y="24" width="6" height="7" fill="#fde047"/>
        <rect x="22" y="34" width="7" height="7" fill="#fde047"/>
        <rect x="31" y="34" width="7" height="7" fill="#a855f7"/>
        <circle cx="11" cy="18" r="3.5" fill="#fde047"/>
        <circle cx="53" cy="19" r="3.5" fill="#38f8ff"/>
      `, cls);
    case 'coop_high_five':
      return getUiIconSvg('mode_coop', cls);
    case 'mega_chomp':
      return getEventSvg('mega_chomp', cls);
    case 'icecream_truck':
      return getEventSvg('ice_cream_truck', cls);
    case 'pepper_sneeze':
      return getEventSvg('sneezy_pepper', cls);
    case 'meteor_pinata':
      return getEventSvg('meteor_pinata', cls);
    case 'stage_56_finale':
      return wrap(`
        <circle cx="32" cy="34" r="20" fill="#7c3aed" stroke="#fde047" stroke-width="3"/>
        <ellipse cx="32" cy="34" rx="27" ry="8" stroke="#38f8ff" stroke-width="3" transform="rotate(-20 32 34)"/>
        <path d="M19 22 L16 10 L26 16 L32 7 L38 16 L48 10 L45 22 Z" fill="#fde047" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="25" cy="34" r="3" fill="#fff"/><circle cx="39" cy="34" r="3" fill="#fff"/>
        <path d="M25 41 Q32 47 39 41" stroke="#fde047" stroke-width="2.8" stroke-linecap="round"/>
      `, cls);
    default:
      return getUiIconSvg('star', cls);
  }
}

export function getPetSvg(petId, cls = 'cc-svg') {
  const g1 = uid('pet1');
  switch (petId) {
    case 'none':
      return wrap(`
        <circle cx="32" cy="32" r="18" stroke="#94a3b8" stroke-width="4" stroke-dasharray="6 5"/>
        <circle cx="32" cy="32" r="5" fill="#cbd5e1"/>
      `, cls);

    case 'ducky':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#fff9b0"/>
            <stop offset="55%" stop-color="#fde047"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </radialGradient>
        </defs>
        <path d="M12 46 Q32 54 52 46" stroke="#7ef9ff" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
        <ellipse cx="29" cy="40" rx="18" ry="12" fill="url(#${g1})" stroke="#fff" stroke-width="2.4"/>
        <path d="M14 38 Q9 31 15 33" fill="#fde047" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="40" cy="24" r="12" fill="url(#${g1})" stroke="#fff" stroke-width="2.4"/>
        <path d="M36 12 Q39 7 42 12" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M50 23 L60 26.5 L50 30 Z" fill="#f97316" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="43.5" cy="22" r="3.4" fill="#0f172a"/><circle cx="44.6" cy="20.8" r="1.2" fill="#fff"/>
        <ellipse cx="38" cy="28" rx="3" ry="1.8" fill="#fb7185" opacity="0.72"/>
      `, cls);

    case 'baby_shark':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#5ef2ff"/>
            <stop offset="58%" stop-color="#0ea5e9"/>
            <stop offset="72%" stop-color="#e0f7ff"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
        </defs>
        <path d="M16 35 Q7 22 6 26 Q11 35 6 44 Q9 47 16 35 Z" fill="#0284c7" stroke="#fff" stroke-width="2"/>
        <path d="M27 23 Q34 9 41 23 Z" fill="#0284c7" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="36" cy="35" rx="20" ry="14.5" fill="url(#${g1})" stroke="#fff" stroke-width="2.4"/>
        <circle cx="45" cy="31" r="4.6" fill="#fff"/><circle cx="46.2" cy="31" r="2.6" fill="#0f172a"/><circle cx="47.2" cy="29.7" r="1.1" fill="#fff"/>
        <ellipse cx="42" cy="37" rx="3" ry="1.8" fill="#ff79c6" opacity="0.72"/>
        <path d="M44 41 Q50 44 54 39" stroke="#0f172a" stroke-width="2.3" stroke-linecap="round"/>
      `, cls);

    case 'tiny_truck':
      return wrap(`
        <rect x="10" y="24" width="44" height="19" rx="6" fill="#ef4444" stroke="#fff" stroke-width="2.6"/>
        <path d="M22 24 L27 14 H44 L49 24 Z" fill="#38bdf8" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M16 33 H48" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="20" cy="46" r="9.5" fill="#1e293b" stroke="#fff" stroke-width="2.4"/>
        <circle cx="20" cy="46" r="4" fill="#fde047"/>
        <circle cx="44" cy="46" r="9.5" fill="#1e293b" stroke="#fff" stroke-width="2.4"/>
        <circle cx="44" cy="46" r="4" fill="#fde047"/>
        <circle cx="52" cy="31" r="3" fill="#fff7b0"/>
      `, cls);

    case 'happy_pizza':
      return wrap(`
        <path d="M32 54 L10 18 Q32 10 54 18 Z" fill="#fde047" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M9 19 Q32 9 55 19" stroke="#d97706" stroke-width="8" stroke-linecap="round"/>
        <circle cx="23" cy="27" r="4.2" fill="#ef4444"/>
        <circle cx="41" cy="28" r="4.2" fill="#ef4444"/>
        <circle cx="32" cy="42" r="3.6" fill="#ef4444"/>
        <circle cx="26" cy="33" r="3" fill="#0f172a"/><circle cx="27" cy="32" r="1.1" fill="#fff"/>
        <circle cx="38" cy="33" r="3" fill="#0f172a"/><circle cx="39" cy="32" r="1.1" fill="#fff"/>
        <path d="M28 38 Q32 42 36 38" stroke="#7c2d12" stroke-width="2.2" stroke-linecap="round"/>
      `, cls);

    case 'pocket_ufo':
      return wrap(`
        <path d="M21 29 C21 15 43 15 43 29 Z" fill="rgba(125,249,255,0.58)" stroke="#fff" stroke-width="2.5"/>
        <circle cx="32" cy="23" r="5.5" fill="#84cc16"/>
        <circle cx="30" cy="22" r="1.5" fill="#0f172a"/><circle cx="34" cy="22" r="1.5" fill="#0f172a"/>
        <ellipse cx="32" cy="35" rx="24" ry="10" fill="#a855f7" stroke="#fff" stroke-width="2.6"/>
        <circle cx="17" cy="36" r="3.2" fill="#fde047"/>
        <circle cx="27" cy="39" r="3.2" fill="#38f8ff"/>
        <circle cx="37" cy="39" r="3.2" fill="#ff52d9"/>
        <circle cx="47" cy="36" r="3.2" fill="#7bf1a8"/>
      `, cls);

    case 'mini_planet':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#f9a8d4"/>
            <stop offset="55%" stop-color="#c084fc"/>
            <stop offset="100%" stop-color="#6d28d9"/>
          </radialGradient>
        </defs>
        <ellipse cx="32" cy="34" rx="27" ry="8.5" stroke="#fde047" stroke-width="4.5" transform="rotate(-20 32 34)"/>
        <circle cx="32" cy="33" r="16" fill="url(#${g1})" stroke="#fff" stroke-width="2.5"/>
        <path d="M12 41 Q32 46 52 27" stroke="#38f8ff" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="27" cy="31" r="2.8" fill="#0f172a"/><circle cx="28" cy="30" r="1" fill="#fff"/>
        <circle cx="37" cy="31" r="2.8" fill="#0f172a"/><circle cx="38" cy="30" r="1" fill="#fff"/>
        <path d="M29 36 Q32 39 35 36" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/>
        <circle cx="51" cy="17" r="4.5" fill="#fde047" stroke="#fff" stroke-width="1.6"/>
      `, cls);

    default:
      return getPetSvg('ducky', cls);
  }
}

export function getPaintSvg(paintId, cls = 'cc-svg') {
  const g1 = uid('pnt1');
  switch (paintId) {
    case 'original':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="36%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="55%" stop-color="#bae6fd"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </radialGradient>
        </defs>
        <path d="M32 9 C32 9 14 29 14 41 C14 51 22 57 32 57 C42 57 50 51 50 41 C50 29 32 9 32 9 Z" fill="url(#${g1})" stroke="#ffffff" stroke-width="3"/>
        <ellipse cx="25" cy="36" rx="4.5" ry="7" transform="rotate(-18 25 36)" fill="#ffffff" opacity="0.72"/>
      `, cls);

    case 'golden':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fffbeb"/>
            <stop offset="48%" stop-color="#fde047"/>
            <stop offset="100%" stop-color="#d97706"/>
          </linearGradient>
        </defs>
        <path d="M32 9 C32 9 14 29 14 41 C14 51 22 57 32 57 C42 57 50 51 50 41 C50 29 32 9 32 9 Z" fill="url(#${g1})" stroke="#ffffff" stroke-width="3"/>
        <path d="M32 25 L34.8 32.5 L42.5 34 L34.8 35.8 L32 43.5 L29.2 35.8 L21.5 34 L29.2 32.5 Z" fill="#ffffff"/>
        <circle cx="48" cy="18" r="4" fill="#fde047" stroke="#ffffff" stroke-width="1.6"/>
      `, cls);

    case 'rainbow':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ff595e"/>
            <stop offset="28%" stop-color="#ffca3a"/>
            <stop offset="55%" stop-color="#4ade80"/>
            <stop offset="78%" stop-color="#38f8ff"/>
            <stop offset="100%" stop-color="#c084fc"/>
          </linearGradient>
        </defs>
        <path d="M32 9 C32 9 14 29 14 41 C14 51 22 57 32 57 C42 57 50 51 50 41 C50 29 32 9 32 9 Z" fill="url(#${g1})" stroke="#ffffff" stroke-width="3"/>
        <path d="M47 12 L49 17 L54 18.5 L49 20 L47 25 L45 20 L40 18.5 L45 17 Z" fill="#fde047"/>
        <ellipse cx="25" cy="36" rx="4.2" ry="7" transform="rotate(-18 25 36)" fill="#ffffff" opacity="0.65"/>
      `, cls);

    case 'cosmic_neon':
      return wrap(`
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#38f8ff"/>
            <stop offset="52%" stop-color="#8b5cf6"/>
            <stop offset="100%" stop-color="#ff52d9"/>
          </linearGradient>
        </defs>
        <path d="M32 9 C32 9 14 29 14 41 C14 51 22 57 32 57 C42 57 50 51 50 41 C50 29 32 9 32 9 Z" fill="url(#${g1})" stroke="#7ef9ff" stroke-width="3.2"/>
        <circle cx="32" cy="39" r="7.5" fill="none" stroke="#ffffff" stroke-width="2.4" opacity="0.9"/>
        <circle cx="32" cy="39" r="3" fill="#fde047"/>
      `, cls);

    case 'bubblegum':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#fff1f2"/>
            <stop offset="48%" stop-color="#ff85c0"/>
            <stop offset="100%" stop-color="#db2777"/>
          </radialGradient>
        </defs>
        <path d="M32 9 C32 9 14 29 14 41 C14 51 22 57 32 57 C42 57 50 51 50 41 C50 29 32 9 32 9 Z" fill="url(#${g1})" stroke="#ffffff" stroke-width="3"/>
        <circle cx="24" cy="37" r="4.5" fill="#ffffff" opacity="0.65"/>
        <circle cx="38" cy="45" r="3.2" fill="#fbcfe8" opacity="0.85"/>
      `, cls);

    case 'slime_green':
      return wrap(`
        <defs>
          <radialGradient id="${g1}" cx="36%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#ecfccb"/>
            <stop offset="50%" stop-color="#84cc16"/>
            <stop offset="100%" stop-color="#15803d"/>
          </radialGradient>
        </defs>
        <path d="M32 9 C32 9 14 29 14 41 C14 51 22 57 32 57 C42 57 50 51 50 41 C50 29 32 9 32 9 Z" fill="url(#${g1})" stroke="#d9f99d" stroke-width="3"/>
        <circle cx="26" cy="42" r="4.5" fill="#ecfccb" opacity="0.72"/>
        <circle cx="38" cy="35" r="3.2" fill="#ecfccb" opacity="0.75"/>
      `, cls);

    default:
      return getPaintSvg('original', cls);
  }
}
