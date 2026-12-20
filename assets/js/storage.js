// Echo Music — Client-Side Persistence (localStorage + IndexedDB)
// Stores user profile, local accounts (salted SHA-256), likes, custom playlists,
// listening stats, external stream URLs, and binary uploaded audio files.

import { BUILTIN_TRACKS, PREADDED_TRACKS, generateAvatarSvg, generateCoverArt } from './tracks.js';

const KEYS = {
  PROFILE: 'echo_profile_v2',
  ACCOUNTS: 'echo_accounts_v2',
  SESSION: 'echo_session_v2',
  LIKES: 'echo_likes_v2',
  PLAYLISTS: 'echo_playlists_v2',
  EXTERNAL_TRACKS: 'echo_external_tracks_v2',
  HISTORY: 'echo_history_v2',
  STATS: 'echo_stats_v2',
  PLAYER_STATE: 'echo_player_state_v2',
  UPLOAD_META: 'echo_upload_meta_v2'
};

const DB_NAME = 'echo-music-library';
const DB_VERSION = 1;
const STORE_FILES = 'audio_files';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// ---------- Profile & Local Accounts ----------
export function getProfile() {
  const fallback = {
    name: 'Echo Listener',
    handle: '@echolistener',
    bio: 'Exploring late-night synthwave, warm tape lo-fi, and original beats.',
    avatarSeed: 0,
    avatarData: '',
    joinedAt: new Date().toISOString()
  };
  return { ...fallback, ...readJson(KEYS.PROFILE, {}) };
}

export function getProfileAvatar(profile = getProfile()) {
  if (profile.avatarData) return profile.avatarData;
  return generateAvatarSvg(profile.avatarSeed || 0, profile.name || 'E');
}

export function saveProfile(partial) {
  const updated = { ...getProfile(), ...partial };
  writeJson(KEYS.PROFILE, updated);
  window.dispatchEvent(new CustomEvent('echo:profile-updated', { detail: updated }));
  return updated;
}

export function getSession() {
  return readJson(KEYS.SESSION, null);
}

export function signOut() {
  localStorage.removeItem(KEYS.SESSION);
  window.dispatchEvent(new CustomEvent('echo:auth-changed', { detail: null }));
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function registerAccount({ name, email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  if (!cleanName || !cleanEmail || password.length < 6) {
    throw new Error('Please provide a name, valid email, and password (6+ characters).');
  }
  const accounts = readJson(KEYS.ACCOUNTS, []);
  if (accounts.some((a) => a.email === cleanEmail)) {
    throw new Error('An account with that email already exists in this browser.');
  }
  const salt = randomHex(16);
  const passwordHash = await sha256Hex(`${salt}:${password}`);
  const account = {
    id: `usr_${randomHex(6)}`,
    name: cleanName,
    email: cleanEmail,
    salt,
    passwordHash,
    createdAt: new Date().toISOString()
  };
  accounts.push(account);
  writeJson(KEYS.ACCOUNTS, accounts);
  const session = { userId: account.id, email: account.email, name: account.name, mode: 'account' };
  writeJson(KEYS.SESSION, session);
  saveProfile({
    name: cleanName,
    handle: '@' + cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || '@listener'
  });
  window.dispatchEvent(new CustomEvent('echo:auth-changed', { detail: session }));
  return session;
}

export async function signInAccount({ email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const accounts = readJson(KEYS.ACCOUNTS, []);
  const account = accounts.find((a) => a.email === cleanEmail);
  if (!account) {
    throw new Error('No local account found for that email. Create one below or continue as Guest.');
  }
  const attemptHash = await sha256Hex(`${account.salt}:${password}`);
  if (attemptHash !== account.passwordHash) {
    throw new Error('Incorrect password. Please try again.');
  }
  const session = { userId: account.id, email: account.email, name: account.name, mode: 'account' };
  writeJson(KEYS.SESSION, session);
  saveProfile({ name: account.name });
  window.dispatchEvent(new CustomEvent('echo:auth-changed', { detail: session }));
  return session;
}

export function continueAsGuest() {
  const session = { userId: 'guest', email: '', name: getProfile().name, mode: 'guest' };
  writeJson(KEYS.SESSION, session);
  window.dispatchEvent(new CustomEvent('echo:auth-changed', { detail: session }));
  return session;
}

// ---------- Likes / Favorites ----------
export function getLikes() {
  return readJson(KEYS.LIKES, []);
}

export function isLiked(trackId) {
  return getLikes().includes(trackId);
}

export function toggleLike(trackId) {
  const likes = new Set(getLikes());
  let added = false;
  if (likes.has(trackId)) {
    likes.delete(trackId);
  } else {
    likes.add(trackId);
    added = true;
  }
  const next = Array.from(likes);
  writeJson(KEYS.LIKES, next);
  window.dispatchEvent(new CustomEvent('echo:likes-updated', { detail: { trackId, liked: added, likes: next } }));
  return added;
}

// ---------- Custom User Playlists ----------
export function getUserPlaylists() {
  return readJson(KEYS.PLAYLISTS, []);
}

export function createUserPlaylist({ title, description = '' }) {
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error('Playlist title is required.');
  const playlists = getUserPlaylists();
  const seed = Math.floor(Math.random() * 900) + 300;
  const paletteChoices = [
    ['#1db954', '#22d3ee', '#0a181e'],
    ['#a78bfa', '#f472b6', '#181028'],
    ['#38bdf8', '#818cf8', '#0a1224'],
    ['#fbbf24', '#fb7185', '#1d1016']
  ];
  const pl = {
    id: `upl_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: cleanTitle,
    description: description.trim() || 'Custom Echo Music playlist',
    cover: generateCoverArt({ title: cleanTitle, seed, palette: paletteChoices[seed % paletteChoices.length], motif: 'rings' }),
    trackIds: [],
    createdAt: new Date().toISOString()
  };
  playlists.unshift(pl);
  writeJson(KEYS.PLAYLISTS, playlists);
  window.dispatchEvent(new CustomEvent('echo:playlists-updated', { detail: playlists }));
  return pl;
}

export function renameUserPlaylist(id, { title, description }) {
  const playlists = getUserPlaylists().map((pl) => {
    if (pl.id !== id) return pl;
    return {
      ...pl,
      title: (title || pl.title).trim(),
      description: description !== undefined ? description.trim() : pl.description
    };
  });
  writeJson(KEYS.PLAYLISTS, playlists);
  window.dispatchEvent(new CustomEvent('echo:playlists-updated', { detail: playlists }));
  return playlists;
}

export function deleteUserPlaylist(id) {
  const playlists = getUserPlaylists().filter((pl) => pl.id !== id);
  writeJson(KEYS.PLAYLISTS, playlists);
  window.dispatchEvent(new CustomEvent('echo:playlists-updated', { detail: playlists }));
  return playlists;
}

export function addTrackToPlaylist(playlistId, trackId) {
  const playlists = getUserPlaylists().map((pl) => {
    if (pl.id !== playlistId) return pl;
    if (pl.trackIds.includes(trackId)) return pl;
    return { ...pl, trackIds: [...pl.trackIds, trackId] };
  });
  writeJson(KEYS.PLAYLISTS, playlists);
  window.dispatchEvent(new CustomEvent('echo:playlists-updated', { detail: playlists }));
  return playlists;
}

export function removeTrackFromPlaylist(playlistId, trackId) {
  const playlists = getUserPlaylists().map((pl) => {
    if (pl.id !== playlistId) return pl;
    return { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) };
  });
  writeJson(KEYS.PLAYLISTS, playlists);
  window.dispatchEvent(new CustomEvent('echo:playlists-updated', { detail: playlists }));
  return playlists;
}

// ---------- History & Stats ----------
export function getHistory() {
  return readJson(KEYS.HISTORY, []);
}

export function recordPlay(trackId) {
  const hist = getHistory().filter((item) => item.trackId !== trackId);
  hist.unshift({ trackId, playedAt: new Date().toISOString() });
  writeJson(KEYS.HISTORY, hist.slice(0, 40));

  const stats = getStats();
  stats.totalPlays += 1;
  writeJson(KEYS.STATS, stats);
}

export function addListeningSeconds(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  const stats = getStats();
  stats.totalSeconds = Math.round((stats.totalSeconds || 0) + seconds);
  writeJson(KEYS.STATS, stats);
}

export function getStats() {
  return { totalPlays: 0, totalSeconds: 0, ...readJson(KEYS.STATS, {}) };
}

// ---------- Player State ----------
export function getPlayerState() {
  return {
    trackId: BUILTIN_TRACKS[0].id,
    currentTime: 0,
    volume: 0.8,
    muted: false,
    shuffle: false,
    repeat: 'all', // 'none' | 'one' | 'all'
    visualizer: 'spectrum', // 'spectrum' | 'wave' | 'mirror' | 'radial'
    eqPreset: 'flat',
    eqGains: [0, 0, 0, 0, 0],
    queue: BUILTIN_TRACKS.map((t) => t.id),
    ...readJson(KEYS.PLAYER_STATE, {})
  };
}

export function savePlayerState(partial) {
  const next = { ...getPlayerState(), ...partial };
  writeJson(KEYS.PLAYER_STATE, next);
  return next;
}

// ---------- External Stream Tracks ----------
export function getExternalTracks() {
  return readJson(KEYS.EXTERNAL_TRACKS, []);
}

export function addExternalTrack({ title, artist, album = 'External Stream', genre = 'Custom', url, cover = '' }) {
  const cleanUrl = url.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Please enter a valid http:// or https:// audio URL.');
  }
  const id = `ext_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const seed = Math.floor(Math.random() * 500) + 400;
  const track = {
    id,
    title: title.trim() || 'Untitled Stream',
    artist: artist.trim() || 'Unknown Artist',
    album: album.trim() || 'External Stream',
    genre,
    mood: 'Custom',
    bpm: null,
    duration: 0,
    sourceType: 'url',
    url: cleanUrl,
    cover: cover.trim() || generateCoverArt({ title: title || 'Stream', seed, palette: ['#22d3ee', '#1db954', '#0b1620'], motif: 'bars' }),
    addedAt: new Date().toISOString()
  };
  const all = getExternalTracks();
  all.unshift(track);
  writeJson(KEYS.EXTERNAL_TRACKS, all);
  window.dispatchEvent(new CustomEvent('echo:library-updated', { detail: { type: 'external', track } }));
  return track;
}

export function deleteExternalTrack(id) {
  const next = getExternalTracks().filter((t) => t.id !== id);
  writeJson(KEYS.EXTERNAL_TRACKS, next);
  window.dispatchEvent(new CustomEvent('echo:library-updated', { detail: { type: 'delete', id } }));
}

// ---------- IndexedDB Upload Storage ----------
function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open local storage database.'));
  });
}

export function getUploadMetas() {
  return readJson(KEYS.UPLOAD_META, []);
}

export async function saveUploadedTrack({ file, title, artist, album = 'My Uploads', genre = 'Custom', mood = 'Custom', duration = 0, coverData = '' }) {
  const db = await openDb();
  const id = `upltrack_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const seed = Math.floor(Math.random() * 900) + 500;
  const cover = coverData || generateCoverArt({ title: title || file.name, seed, palette: ['#1ed760', '#a78bfa', '#111125'], motif: 'prism' });

  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).put({
      id,
      blob: file,
      mimeType: file.type || 'audio/mpeg',
      fileName: file.name,
      size: file.size
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save audio file.'));
  });
  db.close();

  const meta = {
    id,
    title: (title || file.name.replace(/\.[^.]+$/, '')).trim(),
    artist: (artist || getProfile().name || 'Local Artist').trim(),
    album: album.trim() || 'My Uploads',
    genre,
    mood,
    duration: Math.round(duration || 0),
    sourceType: 'upload',
    fileName: file.name,
    fileSize: file.size,
    cover,
    addedAt: new Date().toISOString()
  };
  const metas = getUploadMetas();
  metas.unshift(meta);
  writeJson(KEYS.UPLOAD_META, metas);
  window.dispatchEvent(new CustomEvent('echo:library-updated', { detail: { type: 'upload', track: meta } }));
  return meta;
}

export async function getUploadedBlob(id) {
  const db = await openDb();
  const record = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const req = tx.objectStore(STORE_FILES).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return record ? record.blob : null;
}

export async function deleteUploadedTrack(id) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Still clean up metadata
  }
  const metas = getUploadMetas().filter((m) => m.id !== id);
  writeJson(KEYS.UPLOAD_META, metas);
  window.dispatchEvent(new CustomEvent('echo:library-updated', { detail: { type: 'delete', id } }));
}

// ---------- Combined Library Lookup ----------
export function getAllTracks() {
  return [...getUploadMetas(), ...getExternalTracks(), ...PREADDED_TRACKS, ...BUILTIN_TRACKS];
}

export function getTrackById(id) {
  return getAllTracks().find((t) => t.id === id) || null;
}

// ---------- Export / Import JSON ----------
export function exportLibraryJson() {
  return JSON.stringify(
    {
      app: 'Echo Music',
      version: 2,
      exportedAt: new Date().toISOString(),
      profile: getProfile(),
      likes: getLikes(),
      playlists: getUserPlaylists(),
      externalTracks: getExternalTracks(),
      stats: getStats(),
      history: getHistory()
    },
    null,
    2
  );
}

export function importLibraryJson(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || typeof data !== 'object') throw new Error('Invalid library backup file.');
  if (data.profile) saveProfile(data.profile);
  if (Array.isArray(data.likes)) writeJson(KEYS.LIKES, data.likes);
  if (Array.isArray(data.playlists)) writeJson(KEYS.PLAYLISTS, data.playlists);
  if (Array.isArray(data.externalTracks)) writeJson(KEYS.EXTERNAL_TRACKS, data.externalTracks);
  if (data.stats) writeJson(KEYS.STATS, data.stats);
  if (Array.isArray(data.history)) writeJson(KEYS.HISTORY, data.history);
  window.dispatchEvent(new CustomEvent('echo:library-updated', { detail: { type: 'import' } }));
  return true;
}
