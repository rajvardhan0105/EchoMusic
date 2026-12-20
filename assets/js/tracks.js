// Echo Music — Curated Original Catalog & Procedural SVG Cover Generator
// Every built-in track is an original, royalty-free Web Audio studio composition
// synthesized client-side with zero external CDN dependencies or CORS issues.

export function generateCoverArt({ title = 'Echo', seed = 1, palette = ['#1db954', '#22d3ee', '#0a1020'], motif = 'rings' }) {
  const [c1, c2, bg] = palette;
  const s = (n) => {
    const x = Math.sin(seed * 9301 + n * 49297 + 233280) * 43758.5453;
    return x - Math.floor(x);
  };
  const safeId = `cv${seed}`;

  let art = '';
  if (motif === 'rings') {
    const cx = 140 + Math.round(s(1) * 120);
    const cy = 120 + Math.round(s(2) * 140);
    art = `
      <circle cx="${cx}" cy="${cy}" r="165" fill="none" stroke="${c1}" stroke-width="2" opacity="0.22"/>
      <circle cx="${cx}" cy="${cy}" r="128" fill="none" stroke="${c2}" stroke-width="3" opacity="0.32"/>
      <circle cx="${cx}" cy="${cy}" r="92" fill="url(#orb${safeId})" opacity="0.9"/>
      <circle cx="${cx}" cy="${cy}" r="56" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.35"/>
      <circle cx="${cx}" cy="${cy}" r="22" fill="${bg}" opacity="0.88"/>
    `;
  } else if (motif === 'bars') {
    const bars = [];
    for (let i = 0; i < 16; i++) {
      const h = 42 + Math.round(s(i + 3) * 195);
      const x = 36 + i * 21;
      const y = 200 - h / 2;
      bars.push(`<rect x="${x}" y="${y}" width="11" height="${h}" rx="5.5" fill="url(#orb${safeId})" opacity="${(0.35 + s(i + 30) * 0.65).toFixed(2)}"/>`);
    }
    art = bars.join('');
  } else if (motif === 'waves') {
    const paths = [];
    for (let w = 0; w < 5; w++) {
      const y0 = 155 + w * 32;
      const amp = 26 + s(w + 5) * 44;
      const p1 = 100 + s(w + 15) * 80;
      const p2 = 240 + s(w + 25) * 90;
      paths.push(
        `<path d="M -20 ${y0} Q ${p1} ${y0 - amp} 200 ${y0} T 420 ${y0} L 420 420 L -20 420 Z" fill="${w % 2 === 0 ? c1 : c2}" opacity="${(0.11 + w * 0.06).toFixed(2)}"/>`
      );
    }
    art = `<circle cx="${260 - Math.round(s(2) * 110)}" cy="126" r="56" fill="url(#orb${safeId})" opacity="0.85"/>${paths.join('')}`;
  } else if (motif === 'grid') {
    const lines = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const xTop = 120 + t * 160;
      const xBot = -80 + t * 560;
      lines.push(`<line x1="${xTop}" y1="220" x2="${xBot}" y2="410" stroke="${c2}" stroke-width="1.5" opacity="0.38"/>`);
    }
    for (let i = 0; i < 6; i++) {
      const y = 228 + Math.pow(i / 5, 1.5) * 180;
      lines.push(`<line x1="0" y1="${y.toFixed(1)}" x2="400" y2="${y.toFixed(1)}" stroke="${c1}" stroke-width="1.4" opacity="0.4"/>`);
    }
    art = `
      <circle cx="200" cy="175" r="88" fill="url(#orb${safeId})" opacity="0.92"/>
      <rect x="0" y="220" width="400" height="180" fill="${bg}" opacity="0.72"/>
      ${lines.join('')}
      <line x1="0" y1="220" x2="400" y2="220" stroke="${c2}" stroke-width="2.5" opacity="0.75"/>
    `;
  } else {
    // prism
    art = `
      <polygon points="200,56 340,295 60,295" fill="none" stroke="url(#orb${safeId})" stroke-width="4" opacity="0.88"/>
      <polygon points="200,104 300,275 100,275" fill="url(#orb${safeId})" opacity="0.22"/>
      <line x1="20" y1="196" x2="200" y2="178" stroke="#ffffff" stroke-width="2.5" opacity="0.5"/>
      <line x1="200" y1="178" x2="390" y2="132" stroke="${c1}" stroke-width="4" opacity="0.8"/>
      <line x1="200" y1="178" x2="390" y2="210" stroke="${c2}" stroke-width="4" opacity="0.7"/>
      <circle cx="200" cy="178" r="14" fill="#ffffff" opacity="0.75"/>
    `;
  }

  const label = title.replace(/[<>&"']/g, '').slice(0, 18).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="bg${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="#06070c"/>
      </linearGradient>
      <linearGradient id="orb${safeId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
      <radialGradient id="glow${safeId}" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="${c1}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="400" fill="url(#bg${safeId})"/>
    <rect width="400" height="400" fill="url(#glow${safeId})"/>
    ${art}
    <rect x="0" y="330" width="400" height="70" fill="rgba(5,6,11,0.55)"/>
    <text x="24" y="366" font-family="Segoe UI,system-ui,sans-serif" font-size="18" font-weight="700" letter-spacing="2.4" fill="#f3f5f8" opacity="0.92">${label}</text>
    <circle cx="364" cy="359" r="6" fill="${c1}"/>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const BUILTIN_TRACKS = [
  {
    id: 'echo-neon-drift',
    title: 'Neon Drift',
    artist: 'Echo Originals',
    album: 'Midnight Frequencies',
    genre: 'Synthwave',
    mood: 'Night Drive',
    bpm: 102,
    duration: 38,
    key: 'A Minor',
    sourceType: 'synth',
    palette: ['#22d3ee', '#a78bfa', '#0f1029'],
    motif: 'grid',
    seed: 11,
    recipe: 'synthwave',
    rootMidi: 57, // A3
    chordMode: 'minor'
  },
  {
    id: 'echo-rainy-lofi',
    title: 'Rainy Window Lo-Fi',
    artist: 'Kuro & Echo Lab',
    album: 'Warm Tape Vol. 1',
    genre: 'Lo-Fi Chill',
    mood: 'Focus',
    bpm: 78,
    duration: 42,
    key: 'F Major',
    sourceType: 'synth',
    palette: ['#1ed760', '#2dd4bf', '#0d1a1a'],
    motif: 'waves',
    seed: 22,
    recipe: 'lofi',
    rootMidi: 53, // F3
    chordMode: 'major7'
  },
  {
    id: 'echo-aurora-pulse',
    title: 'Aurora Pulse',
    artist: 'Mira Vance',
    album: 'Polar Horizons',
    genre: 'Ambient',
    mood: 'Calm',
    bpm: 72,
    duration: 44,
    key: 'C Major',
    sourceType: 'synth',
    palette: ['#38bdf8', '#1db954', '#081726'],
    motif: 'rings',
    seed: 33,
    recipe: 'ambient',
    rootMidi: 60, // C4
    chordMode: 'major7'
  },
  {
    id: 'echo-emerald-groove',
    title: 'Emerald Groove',
    artist: 'Echo Originals',
    album: 'Club Minimal',
    genre: 'Deep House',
    mood: 'Energy',
    bpm: 118,
    duration: 34,
    key: 'D Minor',
    sourceType: 'synth',
    palette: ['#1db954', '#a3e635', '#0a1912'],
    motif: 'bars',
    seed: 44,
    recipe: 'house',
    rootMidi: 50, // D3
    chordMode: 'minor'
  },
  {
    id: 'echo-velvet-horizon',
    title: 'Velvet Horizon',
    artist: 'Sora Takeda',
    album: 'Afterglow Sessions',
    genre: 'Lo-Fi Chill',
    mood: 'Relax',
    bpm: 84,
    duration: 39,
    key: 'G Major',
    sourceType: 'synth',
    palette: ['#f472b6', '#a78bfa', '#1b1026'],
    motif: 'waves',
    seed: 55,
    recipe: 'lofi',
    rootMidi: 55, // G3
    chordMode: 'major7'
  },
  {
    id: 'echo-glass-piano',
    title: 'Glass Piano',
    artist: 'Nolan Brooks',
    album: 'Quiet Architecture',
    genre: 'Focus Piano',
    mood: 'Focus',
    bpm: 80,
    duration: 42,
    key: 'E Minor',
    sourceType: 'synth',
    palette: ['#93c5fd', '#22d3ee', '#0c1322'],
    motif: 'prism',
    seed: 66,
    recipe: 'piano',
    rootMidi: 52, // E3
    chordMode: 'minor'
  },
  {
    id: 'echo-chrome-highway',
    title: 'Chrome Highway',
    artist: 'Pulse Runner',
    album: 'Retro Telemetry',
    genre: 'Synthwave',
    mood: 'Energy',
    bpm: 112,
    duration: 36,
    key: 'C Minor',
    sourceType: 'synth',
    palette: ['#fb7185', '#fbbf24', '#1f0d1b'],
    motif: 'grid',
    seed: 77,
    recipe: 'synthwave',
    rootMidi: 48, // C3
    chordMode: 'minor'
  },
  {
    id: 'echo-solstice-chimes',
    title: 'Solstice Chimes',
    artist: 'Anya Rao',
    album: 'Stillwater',
    genre: 'Ambient',
    mood: 'Calm',
    bpm: 68,
    duration: 46,
    key: 'D Major',
    sourceType: 'synth',
    palette: ['#34d399', '#60a5fa', '#07191f'],
    motif: 'rings',
    seed: 88,
    recipe: 'ambient',
    rootMidi: 50, // D3
    chordMode: 'major7'
  },
  {
    id: 'echo-midnight-sub',
    title: 'Midnight Sub',
    artist: 'Vektro',
    album: 'Lowpass District',
    genre: 'Deep House',
    mood: 'Night Drive',
    bpm: 122,
    duration: 33,
    key: 'F Minor',
    sourceType: 'synth',
    palette: ['#1ed760', '#22d3ee', '#07151b'],
    motif: 'bars',
    seed: 99,
    recipe: 'house',
    rootMidi: 53, // F3
    chordMode: 'minor'
  },
  {
    id: 'echo-paper-lanterns',
    title: 'Paper Lanterns',
    artist: 'Nolan Brooks',
    album: 'Warm Keys',
    genre: 'Focus Piano',
    mood: 'Relax',
    bpm: 88,
    duration: 40,
    key: 'A Major',
    sourceType: 'synth',
    palette: ['#fbbf24', '#fb7185', '#1b1114'],
    motif: 'prism',
    seed: 108,
    recipe: 'piano',
    rootMidi: 57, // A3
    chordMode: 'major7'
  }
].map((track) => ({
  ...track,
  cover: generateCoverArt(track)
}));

export const CURATED_PLAYLISTS = [
  {
    id: 'pl-night-drive',
    title: 'Night Drive & Neon',
    description: 'Late-night synthwave and deep lowpass grooves built for glowing dashboards.',
    cover: generateCoverArt({ title: 'Night Drive', seed: 201, palette: ['#22d3ee', '#a78bfa', '#0c0d24'], motif: 'grid' }),
    trackIds: ['echo-neon-drift', 'echo-chrome-highway', 'echo-midnight-sub', 'echo-emerald-groove']
  },
  {
    id: 'pl-deep-focus',
    title: 'Deep Focus Studio',
    description: 'Soft tape lo-fi, glass keys, and calm ambient beds for coding and study.',
    cover: generateCoverArt({ title: 'Deep Focus', seed: 202, palette: ['#1ed760', '#38bdf8', '#08181f'], motif: 'prism' }),
    trackIds: ['echo-rainy-lofi', 'echo-glass-piano', 'echo-paper-lanterns', 'echo-aurora-pulse']
  },
  {
    id: 'pl-calm-horizons',
    title: 'Calm Horizons',
    description: 'Breathing harmonic pads and resonant chimes to slow the tempo down.',
    cover: generateCoverArt({ title: 'Horizons', seed: 203, palette: ['#34d399', '#60a5fa', '#071722'], motif: 'rings' }),
    trackIds: ['echo-aurora-pulse', 'echo-solstice-chimes', 'echo-velvet-horizon', 'echo-rainy-lofi']
  },
  {
    id: 'pl-pulse-energy',
    title: 'Pulse & Momentum',
    description: 'Crisp four-on-the-floor house cuts and upbeat retro arpeggios.',
    cover: generateCoverArt({ title: 'Momentum', seed: 204, palette: ['#1db954', '#fbbf24', '#0d1812'], motif: 'bars' }),
    trackIds: ['echo-emerald-groove', 'echo-midnight-sub', 'echo-chrome-highway', 'echo-neon-drift']
  }
];

export const GENRES = ['All', 'Synthwave', 'Lo-Fi Chill', 'Ambient', 'Deep House', 'Focus Piano'];
export const MOODS = ['All', 'Night Drive', 'Focus', 'Calm', 'Energy', 'Relax'];

export function generateAvatarSvg(seed = 1, label = 'E') {
  const palettes = [
    ['#1ed760', '#0ea5e9'],
    ['#22d3ee', '#a78bfa'],
    ['#f472b6', '#fb923c'],
    ['#34d399', '#6366f1'],
    ['#fbbf24', '#1db954'],
    ['#38bdf8', '#ec4899']
  ];
  const [c1, c2] = palettes[Math.abs(seed) % palettes.length];
  const letter = (label || 'E').trim().charAt(0).toUpperCase().replace(/[<>&"']/g, 'E');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="av${seed}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="60" fill="url(#av${seed})"/>
    <circle cx="90" cy="28" r="24" fill="#ffffff" opacity="0.16"/>
    <text x="60" y="75" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="50" font-weight="800" fill="#071014">${letter}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
