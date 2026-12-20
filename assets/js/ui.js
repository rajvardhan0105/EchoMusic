// Echo Music — Shared UI Shell, Icons, Toasts, Modals, and Track Card Helpers

import {
  getProfile,
  getProfileAvatar,
  getSession,
  isLiked,
  toggleLike,
  getUserPlaylists,
  createUserPlaylist,
  addTrackToPlaylist
} from './storage.js';

export const ICONS = {
  logo: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2" y="9" width="3" height="6" rx="1.5"/><rect x="7" y="5" width="3" height="14" rx="1.5"/><rect x="12" y="2" width="3" height="20" rx="1.5"/><rect x="17" y="7" width="3" height="10" rx="1.5"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/></svg>`,
  prev: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true"><path d="M6 5h2v14H6zm3.5 7 9.5 6.5V5.5z"/></svg>`,
  next: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true"><path d="M16 5h2v14h-2zM5 5.5v13l9.5-6.5z"/></svg>`,
  shuffle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><path d="m18 14 3 3-3 3"/><path d="m18 4 3 3-3 3"/><path d="M3 7h4c4 0 6 10 10 10h4"/><path d="M3 17h4c1.6 0 2.9-1.5 4-3.4"/><path d="M14 9.5C15.1 7.9 16.4 7 18 7h3"/></svg>`,
  repeat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  heartFill: `<svg viewBox="0 0 24 24" fill="currentColor" width="17" height="17" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  qr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h.01"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="17" height="17" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  volume: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>`,
  expand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="20" height="20" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="18" height="18" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------- Toasts ----------
let toastRoot = null;
export function showToast(message, type = 'success', duration = 2800) {
  if (!toastRoot) {
    toastRoot = document.createElement('div');
    toastRoot.className = 'toast-container';
    toastRoot.setAttribute('role', 'status');
    toastRoot.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastRoot);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(16px)';
    el.style.transition = 'all 180ms ease';
    setTimeout(() => el.remove(), 190);
  }, duration);
}

// ---------- Modals ----------
export function openModal({ title, contentEl, onClose }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const modal = document.createElement('div');
  modal.className = 'modal';

  const header = document.createElement('div');
  header.className = 'modal-header';
  const h = document.createElement('h3');
  h.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn-icon';
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close dialog');
  closeBtn.innerHTML = ICONS.close;
  header.append(h, closeBtn);

  modal.append(header, contentEl);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  const close = () => {
    backdrop.remove();
    window.removeEventListener('keydown', onKey);
    if (onClose) onClose();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  window.addEventListener('keydown', onKey);
  return { close, modal };
}

export function openAddToPlaylistModal(track) {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.gap = '14px';

  const sub = document.createElement('p');
  sub.className = 'muted';
  sub.style.fontSize = '0.88rem';
  sub.textContent = `Save "${track.title}" to a custom playlist:`;
  wrap.appendChild(sub);

  const list = document.createElement('div');
  list.className = 'modal-list';

  let modalHandle;
  const renderList = () => {
    list.innerHTML = '';
    const pls = getUserPlaylists();
    if (!pls.length) {
      const empty = document.createElement('p');
      empty.className = 'subtle';
      empty.style.fontSize = '0.86rem';
      empty.textContent = 'No custom playlists yet. Create your first one below.';
      list.appendChild(empty);
      return;
    }
    pls.forEach((pl) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'modal-list-item';
      const hasTrack = pl.trackIds.includes(track.id);
      row.innerHTML = `
        <span style="font-weight:600;text-align:left">${escapeHtml(pl.title)}</span>
        <span class="badge ${hasTrack ? 'badge-accent' : ''}">${hasTrack ? 'Added' : `${pl.trackIds.length} tracks`}</span>
      `;
      row.addEventListener('click', () => {
        if (hasTrack) {
          showToast(`Already in "${pl.title}"`, 'info');
        } else {
          addTrackToPlaylist(pl.id, track.id);
          showToast(`Added "${track.title}" to "${pl.title}"`);
        }
        modalHandle.close();
      });
      list.appendChild(row);
    });
  };
  renderList();
  wrap.appendChild(list);

  const form = document.createElement('form');
  form.style.display = 'flex';
  form.style.gap = '8px';
  form.innerHTML = `
    <input class="input" type="text" placeholder="New playlist name..." maxlength="48" required aria-label="New playlist name" />
    <button class="btn btn-primary btn-sm" type="submit">Create</button>
  `;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = form.querySelector('input');
    try {
      const pl = createUserPlaylist({ title: input.value });
      addTrackToPlaylist(pl.id, track.id);
      showToast(`Created "${pl.title}" and added track`);
      modalHandle.close();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
  wrap.appendChild(form);

  modalHandle = openModal({ title: 'Add to Playlist', contentEl: wrap });
}

// ---------- Navbar & Footer ----------
const NAV_ITEMS = [
  { href: 'index.html', key: 'home', label: 'Home' },
  { href: 'feed.html', key: 'feed', label: 'Discover' },
  { href: 'player.html', key: 'player', label: 'Studio' },
  { href: 'upload.html', key: 'upload', label: 'Upload' },
  { href: 'qr-generator.html', key: 'qr', label: 'QR Share' },
  { href: 'profile.html', key: 'profile', label: 'Profile' }
];

export function renderHeader(activeKey = '') {
  const existing = document.querySelector('.site-header');
  if (existing) existing.remove();
  const existingDrawer = document.querySelector('.mobile-drawer');
  if (existingDrawer) existingDrawer.remove();

  const profile = getProfile();
  const session = getSession();
  const avatar = getProfileAvatar(profile);

  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="brand" aria-label="Echo Music Home">
        <span class="brand-mark">${ICONS.logo}</span>
        <span>Echo<span style="color:var(--accent-bright)">Music</span></span>
      </a>
      <nav aria-label="Primary Navigation">
        <ul class="nav-links">
          ${NAV_ITEMS.map(
            (item) => `<li><a href="${item.href}" class="${item.key === activeKey ? 'active' : ''}">${item.label}</a></li>`
          ).join('')}
        </ul>
      </nav>
      <div class="nav-actions">
        <a href="${session ? 'profile.html' : 'login.html'}" class="user-pill" title="${session ? escapeHtml(profile.name) : 'Sign in to local account'}">
          <img src="${avatar}" alt="" />
          <span>${session ? escapeHtml(profile.name) : 'Sign In'}</span>
        </a>
        <button type="button" class="nav-toggle" aria-label="Toggle navigation menu" aria-expanded="false">
          ${ICONS.menu}
        </button>
      </div>
    </div>
  `;

  const drawer = document.createElement('div');
  drawer.className = 'mobile-drawer';
  drawer.innerHTML = NAV_ITEMS.map(
    (item) => `<a href="${item.href}" class="${item.key === activeKey ? 'active' : ''}">${item.label}</a>`
  ).join('') + `<a href="login.html">${session ? 'Switch / Manage Account' : 'Sign In / Create Account'}</a>`;

  document.body.prepend(drawer);
  document.body.prepend(header);

  const toggle = header.querySelector('.nav-toggle');
  toggle.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = open ? ICONS.close : ICONS.menu;
  });

  // Update pill live when profile or auth changes
  const refreshPill = () => {
    const p = getProfile();
    const s = getSession();
    const pill = header.querySelector('.user-pill');
    if (pill) {
      pill.href = s ? 'profile.html' : 'login.html';
      pill.querySelector('img').src = getProfileAvatar(p);
      pill.querySelector('span').textContent = s ? p.name : 'Sign In';
    }
  };
  window.addEventListener('echo:profile-updated', refreshPill);
  window.addEventListener('echo:auth-changed', refreshPill);
}

export function renderFooter() {
  if (document.querySelector('.site-footer')) return;
  const container = document.querySelector('main .container') || document.querySelector('main');
  if (!container) return;
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div>
      <strong style="color:var(--text)">Echo Music</strong> — Open Web Audio discovery, visualizer &amp; QR studio. Built with zero-dependency ES modules.
    </div>
    <div style="display:flex;gap:16px;flex-wrap:wrap">
      <a href="feed.html">Discover</a>
      <a href="player.html">Studio Player</a>
      <a href="track-player.html">Quick Player</a>
      <a href="upload.html">Upload</a>
      <a href="qr-generator.html">QR Share</a>
      <a href="login.html">Account</a>
    </div>
  `;
  container.appendChild(footer);
}

// ---------- Track Cards & Rows ----------
export function buildTrackCard(track, { onPlay, activeTrackId = null, isPlaying = false } = {}) {
  const card = document.createElement('article');
  const active = activeTrackId === track.id;
  card.className = `track-card${active ? ' is-playing' : ''}`;
  card.dataset.trackId = track.id;

  const liked = isLiked(track.id);
  const badgeText = track.sourceType === 'upload' ? 'Uploaded' : track.origin === 'preadded' ? track.genre : track.sourceType === 'url' ? 'Stream' : track.genre;

  card.innerHTML = `
    <div class="track-cover-wrap">
      <img src="${escapeHtml(track.cover)}" alt="${escapeHtml(track.title)} cover art" loading="lazy" referrerpolicy="no-referrer" />
      <span class="track-badge-overlay">${escapeHtml(badgeText)}</span>
      <button type="button" class="track-play-fab" aria-label="${active && isPlaying ? 'Pause' : 'Play'} ${escapeHtml(track.title)}">
        ${active && isPlaying ? ICONS.pause : ICONS.play}
      </button>
    </div>
    <div class="track-meta">
      <div class="track-title" title="${escapeHtml(track.title)}">${escapeHtml(track.title)}</div>
      <div class="track-artist" title="${escapeHtml(track.artist)}">${escapeHtml(track.artist)}</div>
    </div>
    <div class="track-footer">
      <span class="track-duration">${track.duration ? formatTime(track.duration) : track.origin === 'preadded' ? 'STREAM' : 'LIVE'}</span>
      <div class="track-actions">
        <button type="button" class="btn-icon btn-like${liked ? ' liked' : ''}" data-action="like" aria-label="${liked ? 'Unlike' : 'Like'} ${escapeHtml(track.title)}" title="Like">
          ${liked ? ICONS.heartFill : ICONS.heart}
        </button>
        <button type="button" class="btn-icon" data-action="playlist" aria-label="Add ${escapeHtml(track.title)} to playlist" title="Add to playlist">
          ${ICONS.plus}
        </button>
        <a class="btn-icon" href="qr-generator.html?track=${encodeURIComponent(track.id)}" data-action="qr" aria-label="Share ${escapeHtml(track.title)} via QR" title="Share QR">
          ${ICONS.qr}
        </a>
      </div>
    </div>
  `;

  const imgEl = card.querySelector('.track-cover-wrap img');
  if (imgEl && track.fallbackCover) {
    imgEl.addEventListener('error', () => {
      if (imgEl.src !== track.fallbackCover) imgEl.src = track.fallbackCover;
    }, { once: true });
  }

  card.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const action = actionBtn.dataset.action;
      if (action === 'like') {
        const nowLiked = toggleLike(track.id);
        actionBtn.classList.toggle('liked', nowLiked);
        actionBtn.innerHTML = nowLiked ? ICONS.heartFill : ICONS.heart;
        showToast(nowLiked ? `Saved "${track.title}" to Likes` : `Removed "${track.title}" from Likes`, 'info');
      } else if (action === 'playlist') {
        openAddToPlaylistModal(track);
      }
      return;
    }
    if (onPlay) onPlay(track);
  });

  return card;
}

export function buildTrackRow(track, index, { onPlay, activeTrackId = null, isPlaying = false, onRemove = null } = {}) {
  const row = document.createElement('div');
  const active = activeTrackId === track.id;
  row.className = `track-row${active ? ' is-playing' : ''}`;
  row.dataset.trackId = track.id;
  const liked = isLiked(track.id);

  row.innerHTML = `
    <div class="track-row-num">${active && isPlaying ? `<span class="eq-bars"><i></i><i></i><i></i></span>` : index + 1}</div>
    <img class="track-row-cover" src="${escapeHtml(track.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" />
    <div class="track-row-main">
      <div class="track-title">${escapeHtml(track.title)}</div>
      <div class="track-artist">${escapeHtml(track.artist)}</div>
    </div>
    <div class="track-row-album">${escapeHtml(track.album || 'Echo Originals')}</div>
    <span class="badge track-row-genre">${escapeHtml(track.genre || 'Custom')}</span>
    <span class="track-duration" style="text-align:right">${track.duration ? formatTime(track.duration) : 'LIVE'}</span>
    <div class="track-actions">
      <button type="button" class="btn-icon btn-like${liked ? ' liked' : ''}" data-action="like" aria-label="Like">${liked ? ICONS.heartFill : ICONS.heart}</button>
      <button type="button" class="btn-icon" data-action="playlist" aria-label="Add to playlist">${ICONS.plus}</button>
      <a class="btn-icon" href="qr-generator.html?track=${encodeURIComponent(track.id)}" data-action="qr" aria-label="Share QR">${ICONS.qr}</a>
      ${onRemove ? `<button type="button" class="btn-icon" data-action="remove" aria-label="Remove">${ICONS.trash}</button>` : ''}
    </div>
  `;

  const rowImg = row.querySelector('.track-row-cover');
  if (rowImg && track.fallbackCover) {
    rowImg.addEventListener('error', () => {
      if (rowImg.src !== track.fallbackCover) rowImg.src = track.fallbackCover;
    }, { once: true });
  }

  row.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      e.stopPropagation();
      const action = actionEl.dataset.action;
      if (action === 'like') {
        const nowLiked = toggleLike(track.id);
        actionEl.classList.toggle('liked', nowLiked);
        actionEl.innerHTML = nowLiked ? ICONS.heartFill : ICONS.heart;
        showToast(nowLiked ? `Saved "${track.title}"` : `Removed from Likes`, 'info');
      } else if (action === 'playlist') {
        openAddToPlaylistModal(track);
      } else if (action === 'remove' && onRemove) {
        onRemove(track);
      }
      return;
    }
    if (onPlay) onPlay(track);
  });

  return row;
}
