// Echo Music — Unified Audio Engine, Persistent Dock, 5-Band EQ & Visualizer
// Drives playback cleanly across built-in Web Audio synth tracks, IndexedDB uploads,
// and external HTTP/HTTPS streams with graceful CORS fallback.

import {
  getAllTracks,
  getTrackById,
  getUploadedBlob,
  getPlayerState,
  savePlayerState,
  isLiked,
  toggleLike,
  recordPlay,
  addListeningSeconds
} from './storage.js';
import { renderTrackToWavUrl } from './synth-engine.js';
import { ICONS, escapeHtml, formatTime, showToast } from './ui.js';

export const EQ_BANDS = [
  { freq: 60, label: '60Hz' },
  { freq: 230, label: '230Hz' },
  { freq: 910, label: '910Hz' },
  { freq: 3600, label: '3.6k' },
  { freq: 14000, label: '14k' }
];

export const EQ_PRESETS = {
  flat: [0, 0, 0, 0, 0],
  bass: [7, 4, 0, -1, 1],
  vocal: [-2, 0, 4, 5, 2],
  synthwave: [5, 2, -1, 4, 6],
  lofi: [3, 2, 1, -4, -6],
  electronic: [6, 3, 0, 3, 5]
};

class EchoPlayerEngine {
  constructor() {
    this.state = getPlayerState();
    this.graphAudio = new Audio();
    this.graphAudio.preload = 'metadata';
    this.streamAudio = new Audio();
    this.streamAudio.preload = 'metadata';
    this.audio = this.graphAudio;
    this.graphAudio.volume = this.state.volume;
    this.graphAudio.muted = this.state.muted;
    this.streamAudio.volume = this.state.volume;
    this.streamAudio.muted = this.state.muted;

    this.audioCtx = null;
    this.sourceNode = null;
    this.filters = [];
    this.analyser = null;
    this.freqData = null;
    this.timeData = null;
    this.corsSafeConnected = false;
    this.isCorsBlocked = false;

    this.currentTrack = getTrackById(this.state.trackId) || getAllTracks()[0];
    this.blobUrls = new Map();
    this.isLoading = false;
    this.listeners = new Set();
    this.lastTimeTick = 0;
    this.accumulatedSec = 0;
    this.dockEl = null;

    this._bindAudioEvents(this.graphAudio);
    this._bindAudioEvents(this.streamAudio);
    this._bindKeyboardShortcuts();
    this._listenCrossEvents();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(event = 'state') {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(event, snap));
    this._updateDock();
    window.dispatchEvent(new CustomEvent('echo:player-state', { detail: { event, ...snap } }));
  }

  getSnapshot() {
    return {
      track: this.currentTrack,
      isPlaying: !this.audio.paused && !this.audio.ended,
      isLoading: this.isLoading,
      currentTime: this.audio.currentTime || 0,
      duration: this.audio.duration || this.currentTrack?.duration || 0,
      volume: this.audio.volume,
      muted: this.audio.muted,
      shuffle: this.state.shuffle,
      repeat: this.state.repeat,
      visualizer: this.state.visualizer,
      eqPreset: this.state.eqPreset,
      eqGains: [...(this.state.eqGains || [0, 0, 0, 0, 0])],
      queue: [...(this.state.queue || [])],
      isCorsBlocked: this.isCorsBlocked,
      playbackRate: this.audio.playbackRate
    };
  }

  _ensureAudioGraph() {
    if (this.audioCtx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AC();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeData = new Uint8Array(this.analyser.fftSize);

      this.filters = EQ_BANDS.map((band, idx) => {
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = band.freq;
        filter.Q.value = 1.05;
        filter.gain.value = (this.state.eqGains && this.state.eqGains[idx]) || 0;
        return filter;
      });

      this.sourceNode = this.audioCtx.createMediaElementSource(this.graphAudio);
      let node = this.sourceNode;
      for (const f of this.filters) {
        node.connect(f);
        node = f;
      }
      node.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.corsSafeConnected = true;
      return true;
    } catch {
      return false;
    }
  }

  async _resolveSrc(track) {
    if (track.sourceType === 'synth') {
      return renderTrackToWavUrl(track);
    }
    if (track.sourceType === 'upload') {
      if (this.blobUrls.has(track.id)) return this.blobUrls.get(track.id);
      const blob = await getUploadedBlob(track.id);
      if (!blob) throw new Error('Uploaded file not found in local browser storage.');
      const url = URL.createObjectURL(blob);
      this.blobUrls.set(track.id, url);
      return url;
    }
    return track.url || track.audio || '';
  }

  async loadTrack(trackOrId, { autoplay = true, startTime = 0, queueIds = null } = {}) {
    const track = typeof trackOrId === 'string' ? getTrackById(trackOrId) : trackOrId;
    if (!track) {
      showToast('Track could not be found in your library.', 'error');
      return;
    }

    if (queueIds && Array.isArray(queueIds) && queueIds.length) {
      this.state.queue = queueIds;
      savePlayerState({ queue: queueIds });
    }

    const sameTrack = this.currentTrack && this.currentTrack.id === track.id && this.audio.src;
    if (sameTrack && startTime === 0 && autoplay) {
      this.togglePlay();
      return;
    }

    this.currentTrack = track;
    this.isLoading = true;
    this.isCorsBlocked = track.sourceType === 'url';
    this._emit('loading');

    try {
      const src = await this._resolveSrc(track);
      if (!src) throw new Error('Track has no audio source.');

      // Pause the inactive element and route CORS-safe vs external stream cleanly
      const nextAudio = track.sourceType === 'url' ? this.streamAudio : this.graphAudio;
      if (this.audio !== nextAudio) {
        this.audio.pause();
        this.audio = nextAudio;
      }
      this.audio.volume = this.state.volume;
      this.audio.muted = this.state.muted;

      if (track.sourceType !== 'url') {
        this._ensureAudioGraph();
        this.isCorsBlocked = false;
      } else {
        this.isCorsBlocked = true;
      }

      this.audio.src = src;
      this.audio.load();
      if (startTime > 0) {
        this.audio.addEventListener(
          'loadedmetadata',
          () => {
            if (startTime < (this.audio.duration || Infinity)) {
              this.audio.currentTime = startTime;
            }
          },
          { once: true }
        );
      }

      savePlayerState({ trackId: track.id, currentTime: startTime });
      this._updateMediaSession(track);
      this.isLoading = false;
      this._emit('loaded');

      if (autoplay) {
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          try { await this.audioCtx.resume(); } catch { /* ignore */ }
        }
        await this.audio.play();
        recordPlay(track.id);
      }
    } catch (err) {
      this.isLoading = false;
      this._emit('error');
      showToast(err.message || 'Could not play this track.', 'error');
    }
  }

  async togglePlay() {
    if (!this.audio.src && this.currentTrack) {
      await this.loadTrack(this.currentTrack, { autoplay: true, startTime: this.state.currentTime || 0 });
      return;
    }
    if (this.audio.paused || this.audio.ended) {
      try {
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          await this.audioCtx.resume();
        }
        await this.audio.play();
      } catch {
        showToast('Playback was blocked by the browser. Click play again.', 'info');
      }
    } else {
      this.audio.pause();
    }
  }

  seekTo(seconds) {
    if (!Number.isFinite(this.audio.duration) || this.audio.duration <= 0) return;
    this.audio.currentTime = Math.max(0, Math.min(this.audio.duration, seconds));
    savePlayerState({ currentTime: this.audio.currentTime });
    this._emit('time');
  }

  seekPercent(percent) {
    if (!Number.isFinite(this.audio.duration) || this.audio.duration <= 0) return;
    this.seekTo(Math.max(0, Math.min(1, percent)) * this.audio.duration);
  }

  setVolume(val) {
    const v = Math.max(0, Math.min(1, val));
    this.state.volume = v;
    this.graphAudio.volume = v;
    this.streamAudio.volume = v;
    if (v > 0 && this.state.muted) {
      this.state.muted = false;
      this.graphAudio.muted = false;
      this.streamAudio.muted = false;
    }
    savePlayerState({ volume: v, muted: this.state.muted });
    this._emit('volume');
  }

  toggleMute() {
    this.state.muted = !this.state.muted;
    this.graphAudio.muted = this.state.muted;
    this.streamAudio.muted = this.state.muted;
    savePlayerState({ muted: this.state.muted });
    this._emit('volume');
  }

  toggleShuffle() {
    this.state.shuffle = !this.state.shuffle;
    savePlayerState({ shuffle: this.state.shuffle });
    showToast(`Shuffle ${this.state.shuffle ? 'enabled' : 'off'}`, 'info', 1600);
    this._emit('mode');
  }

  cycleRepeat() {
    const order = ['all', 'one', 'none'];
    const idx = (order.indexOf(this.state.repeat) + 1) % order.length;
    this.state.repeat = order[idx];
    savePlayerState({ repeat: this.state.repeat });
    const label = { all: 'Repeat All', one: 'Repeat One', none: 'Repeat Off' }[this.state.repeat];
    showToast(label, 'info', 1600);
    this._emit('mode');
  }

  setVisualizer(mode) {
    this.state.visualizer = mode;
    savePlayerState({ visualizer: mode });
    this._emit('visualizer');
  }

  setPlaybackRate(rate) {
    const r = Math.max(0.5, Math.min(2, rate));
    this.graphAudio.playbackRate = r;
    this.streamAudio.playbackRate = r;
    this._emit('rate');
  }

  setEqGain(index, gainDb) {
    const gains = [...(this.state.eqGains || [0, 0, 0, 0, 0])];
    gains[index] = Math.max(-12, Math.min(12, gainDb));
    this.state.eqGains = gains;
    this.state.eqPreset = 'custom';
    if (this.filters[index]) {
      this.filters[index].gain.value = gains[index];
    }
    savePlayerState({ eqGains: gains, eqPreset: 'custom' });
    this._emit('eq');
  }

  applyEqPreset(presetName) {
    const preset = EQ_PRESETS[presetName];
    if (!preset) return;
    this.state.eqPreset = presetName;
    this.state.eqGains = [...preset];
    this.filters.forEach((f, i) => {
      f.gain.value = preset[i];
    });
    savePlayerState({ eqPreset: presetName, eqGains: this.state.eqGains });
    this._emit('eq');
  }

  getQueueTracks() {
    const all = getAllTracks();
    const map = new Map(all.map((t) => [t.id, t]));
    const queue = (this.state.queue || []).map((id) => map.get(id)).filter(Boolean);
    return queue.length ? queue : all;
  }

  setQueue(trackIds) {
    this.state.queue = trackIds;
    savePlayerState({ queue: trackIds });
    this._emit('queue');
  }

  addToQueue(trackId) {
    if (!this.state.queue.includes(trackId)) {
      this.state.queue = [...this.state.queue, trackId];
      savePlayerState({ queue: this.state.queue });
      this._emit('queue');
      showToast('Added to Up Next queue', 'info', 1800);
    }
  }

  removeFromQueue(trackId) {
    this.state.queue = this.state.queue.filter((id) => id !== trackId);
    savePlayerState({ queue: this.state.queue });
    this._emit('queue');
  }

  async nextTrack(fromEnded = false) {
    if (fromEnded && this.state.repeat === 'one') {
      this.seekTo(0);
      await this.audio.play();
      return;
    }
    const q = this.getQueueTracks();
    if (!q.length) return;
    if (this.state.shuffle && q.length > 1) {
      const candidates = q.filter((t) => t.id !== this.currentTrack?.id);
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      await this.loadTrack(pick, { autoplay: true });
      return;
    }
    const idx = q.findIndex((t) => t.id === this.currentTrack?.id);
    if (idx === -1) {
      await this.loadTrack(q[0], { autoplay: true });
    } else if (idx < q.length - 1) {
      await this.loadTrack(q[idx + 1], { autoplay: true });
    } else if (this.state.repeat === 'all' || !fromEnded) {
      await this.loadTrack(q[0], { autoplay: true });
    }
  }

  async prevTrack() {
    if (this.audio.currentTime > 3) {
      this.seekTo(0);
      return;
    }
    const q = this.getQueueTracks();
    if (!q.length) return;
    const idx = q.findIndex((t) => t.id === this.currentTrack?.id);
    const prevIdx = idx <= 0 ? q.length - 1 : idx - 1;
    await this.loadTrack(q[prevIdx], { autoplay: true });
  }

  async downloadCurrentTrack() {
    if (!this.currentTrack) return;
    try {
      const url = await this._resolveSrc(this.currentTrack);
      const a = document.createElement('a');
      a.href = url;
      const ext = this.currentTrack.sourceType === 'synth' ? 'wav' : 'mp3';
      a.download = `${this.currentTrack.title.replace(/[^a-z0-9-_ ]+/gi, '').trim() || 'echo-track'}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`Downloading "${this.currentTrack.title}"`, 'success');
    } catch {
      showToast('Download unavailable for this track source.', 'error');
    }
  }

  _bindAudioEvents(el) {
    el.addEventListener('play', () => {
      if (el !== this.audio) return;
      this.lastTimeTick = performance.now();
      this._emit('play');
    });
    el.addEventListener('pause', () => {
      if (el !== this.audio) return;
      if (this.accumulatedSec >= 1) {
        addListeningSeconds(this.accumulatedSec);
        this.accumulatedSec = 0;
      }
      savePlayerState({ currentTime: this.audio.currentTime || 0 });
      this._emit('pause');
    });
    el.addEventListener('timeupdate', () => {
      if (el !== this.audio) return;
      if (!this.audio.paused) {
        const now = performance.now();
        if (this.lastTimeTick) {
          const dt = (now - this.lastTimeTick) / 1000;
          if (dt > 0 && dt < 2) this.accumulatedSec += dt;
          if (this.accumulatedSec >= 5) {
            addListeningSeconds(this.accumulatedSec);
            this.accumulatedSec = 0;
          }
        }
        this.lastTimeTick = now;
      }
      this._emit('time');
    });
    el.addEventListener('loadedmetadata', () => {
      if (el !== this.audio) return;
      this._emit('metadata');
    });
    el.addEventListener('ended', () => {
      if (el !== this.audio) return;
      this.nextTrack(true);
    });
    el.addEventListener('error', () => {
      if (el !== this.audio) return;
      if (this.audio.src) {
        const msg =
          this.currentTrack?.origin === 'preadded'
            ? `"${this.currentTrack.title}" upstream link is offline/410. Try Ilahi, Echo Originals, or upload your own MP3.`
            : 'Audio stream failed to load. Check URL or CORS headers.';
        showToast(msg, 'error', 4200);
      }
      this._emit('error');
    });
  }

  _bindKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePlay();
      } else if (e.key === 'ArrowRight' && e.shiftKey) {
        this.nextTrack(false);
      } else if (e.key === 'ArrowLeft' && e.shiftKey) {
        this.prevTrack();
      } else if (e.key === 'ArrowRight') {
        this.seekTo(this.audio.currentTime + 5);
      } else if (e.key === 'ArrowLeft') {
        this.seekTo(this.audio.currentTime - 5);
      } else if (e.key.toLowerCase() === 'm') {
        this.toggleMute();
      } else if (e.key.toLowerCase() === 'l' && this.currentTrack) {
        const added = toggleLike(this.currentTrack.id);
        showToast(added ? `Liked "${this.currentTrack.title}"` : `Removed from Likes`, 'info', 1600);
        this._emit('like');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.setVolume(this.audio.volume + 0.08);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.setVolume(this.audio.volume - 0.08);
      }
    });
  }

  _listenCrossEvents() {
    window.addEventListener('echo:likes-updated', () => this._updateDock());
    window.addEventListener('beforeunload', () => {
      if (this.accumulatedSec >= 1) addListeningSeconds(this.accumulatedSec);
      savePlayerState({ currentTime: this.audio.currentTime || 0 });
    });
  }

  _updateMediaSession(track) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'Echo Music'
      });
      navigator.mediaSession.setActionHandler('play', () => this.togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => this.togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.nextTrack(false));
    } catch {
      // Ignore unsupported handlers
    }
  }

  // ---------- Visualizer ----------
  attachVisualizer(canvas, getMode = () => this.state.visualizer) {
    if (!canvas) return () => {};
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let phase = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 600;
      const h = canvas.clientHeight || 180;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      const w = canvas.clientWidth || 600;
      const h = canvas.clientHeight || 180;
      ctx.clearRect(0, 0, w, h);

      const mode = getMode();
      const playing = !this.audio.paused && !this.audio.ended;
      const hasLiveData = playing && this.analyser && !this.isCorsBlocked;

      phase += playing ? 0.055 : 0.015;

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1ed760');
      grad.addColorStop(0.52, '#22d3ee');
      grad.addColorStop(1, '#a78bfa');

      if (hasLiveData) {
        this.analyser.getByteFrequencyData(this.freqData);
        this.analyser.getByteTimeDomainData(this.timeData);
      }

      const sampleFreq = (idx, total) => {
        if (hasLiveData) {
          const bin = Math.floor((idx / total) * (this.freqData.length * 0.62));
          return this.freqData[bin] / 255;
        }
        const wave = Math.sin(phase * 1.4 + idx * 0.34) * 0.5 + 0.5;
        const env = Math.sin((idx / total) * Math.PI);
        return (playing ? 0.25 + 0.45 * wave : 0.1 + 0.14 * wave) * env;
      };

      if (mode === 'wave') {
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = grad;
        ctx.shadowColor = 'rgba(29, 185, 84, 0.55)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        const points = hasLiveData ? 140 : 96;
        for (let i = 0; i <= points; i++) {
          const x = (i / points) * w;
          let y = h / 2;
          if (hasLiveData) {
            const idx = Math.floor((i / points) * (this.timeData.length - 1));
            const v = (this.timeData[idx] - 128) / 128;
            y = h / 2 + v * (h * 0.44);
          } else {
            const env = Math.sin((i / points) * Math.PI);
            const amp = playing ? h * 0.22 : h * 0.085;
            y = h / 2 + Math.sin(i * 0.22 + phase * 1.8) * amp * env + Math.cos(i * 0.09 - phase) * amp * 0.4 * env;
          }
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (mode === 'mirror') {
        const bars = Math.max(32, Math.min(84, Math.floor(w / 10)));
        const step = w / bars;
        const bw = step * 0.62;
        ctx.fillStyle = grad;
        for (let i = 0; i < bars; i++) {
          const val = sampleFreq(i, bars);
          const bh = Math.max(4, val * h * 0.84);
          const x = i * step + (step - bw) / 2;
          ctx.beginPath();
          ctx.roundRect(x, h / 2 - bh / 2, bw, bh, Math.min(4, bw / 2));
          ctx.fill();
        }
      } else if (mode === 'radial') {
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.24;
        const spokes = 64;

        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR - 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = grad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
          const val = sampleFreq(i, spokes);
          const len = 6 + val * Math.min(w, h) * 0.2;
          const x1 = cx + Math.cos(angle) * baseR;
          const y1 = cy + Math.sin(angle) * baseR;
          const x2 = cx + Math.cos(angle) * (baseR + len);
          const y2 = cy + Math.sin(angle) * (baseR + len);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(29, 185, 84, 0.14)';
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.72 + sampleFreq(4, 32) * 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // spectrum bars
        const bars = Math.max(28, Math.min(72, Math.floor(w / 12)));
        const step = w / bars;
        const bw = step * 0.66;
        ctx.fillStyle = grad;
        for (let i = 0; i < bars; i++) {
          const val = sampleFreq(i, bars);
          const bh = Math.max(4, val * (h - 14));
          const x = i * step + (step - bw) / 2;
          ctx.beginPath();
          ctx.roundRect(x, h - bh - 4, bw, bh, [4, 4, 1, 1]);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }

  // ---------- Persistent Bottom Dock ----------
  mountDock() {
    if (this.dockEl) return;
    const dock = document.createElement('aside');
    dock.className = 'player-dock';
    dock.setAttribute('aria-label', 'Audio Player Dock');
    dock.innerHTML = `
      <div class="dock-progress-edge" title="Seek"><div></div></div>
      <div class="dock-track">
        <img class="dock-cover" src="" alt="" />
        <div class="dock-info">
          <a href="player.html" class="dock-title">Select a Track</a>
          <div class="dock-artist">Echo Music</div>
        </div>
        <button type="button" class="btn-icon" data-dock="like" aria-label="Like current track">${ICONS.heart}</button>
      </div>
      <div class="dock-center">
        <div class="dock-controls">
          <button type="button" class="btn-icon" data-dock="shuffle" aria-label="Toggle shuffle">${ICONS.shuffle}</button>
          <button type="button" class="btn-icon" data-dock="prev" aria-label="Previous track">${ICONS.prev}</button>
          <button type="button" class="btn-icon solid" data-dock="play" aria-label="Play or pause" style="width:40px;height:40px">${ICONS.play}</button>
          <button type="button" class="btn-icon" data-dock="next" aria-label="Next track">${ICONS.next}</button>
          <button type="button" class="btn-icon" data-dock="repeat" aria-label="Cycle repeat mode">${ICONS.repeat}</button>
        </div>
        <div class="dock-seek">
          <span data-dock="cur">0:00</span>
          <input type="range" class="range" data-dock="seek" min="0" max="1000" value="0" aria-label="Seek position" />
          <span data-dock="dur">0:00</span>
        </div>
      </div>
      <div class="dock-right">
        <a href="qr-generator.html" class="btn-icon" data-dock="qr" aria-label="Share current track via QR" title="Share QR">${ICONS.qr}</a>
        <div class="dock-volume-wrap" style="display:flex;align-items:center;gap:6px">
          <button type="button" class="btn-icon" data-dock="mute" aria-label="Mute">${ICONS.volume}</button>
          <input type="range" class="range dock-volume" data-dock="volume" min="0" max="1" step="0.01" value="${this.audio.volume}" aria-label="Volume" />
        </div>
        <a href="player.html" class="btn-icon" data-dock="expand" aria-label="Open Studio Player" title="Studio Player">${ICONS.expand}</a>
      </div>
    `;
    document.body.appendChild(dock);
    this.dockEl = dock;

    dock.querySelector('.dock-cover').addEventListener('click', () => {
      if (this.currentTrack) location.href = `player.html?track=${encodeURIComponent(this.currentTrack.id)}`;
    });
    dock.querySelector('[data-dock="play"]').addEventListener('click', () => this.togglePlay());
    dock.querySelector('[data-dock="prev"]').addEventListener('click', () => this.prevTrack());
    dock.querySelector('[data-dock="next"]').addEventListener('click', () => this.nextTrack(false));
    dock.querySelector('[data-dock="shuffle"]').addEventListener('click', () => this.toggleShuffle());
    dock.querySelector('[data-dock="repeat"]').addEventListener('click', () => this.cycleRepeat());
    dock.querySelector('[data-dock="mute"]').addEventListener('click', () => this.toggleMute());
    dock.querySelector('[data-dock="like"]').addEventListener('click', () => {
      if (!this.currentTrack) return;
      const liked = toggleLike(this.currentTrack.id);
      showToast(liked ? `Liked "${this.currentTrack.title}"` : `Removed from Likes`, 'info', 1600);
    });
    dock.querySelector('[data-dock="seek"]').addEventListener('input', (e) => {
      this.seekPercent(Number(e.target.value) / 1000);
    });
    dock.querySelector('.dock-progress-edge').addEventListener('click', (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      this.seekPercent((e.clientX - rect.left) / rect.width);
    });
    dock.querySelector('[data-dock="volume"]').addEventListener('input', (e) => {
      this.setVolume(Number(e.target.value));
    });

    this._updateDock();
  }

  _updateDock() {
    if (!this.dockEl || !this.currentTrack) return;
    const t = this.currentTrack;
    const playing = !this.audio.paused && !this.audio.ended;
    const dur = this.audio.duration || t.duration || 0;
    const cur = this.audio.currentTime || 0;
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;

    const dockCover = this.dockEl.querySelector('.dock-cover');
    dockCover.referrerPolicy = 'no-referrer';
    dockCover.onerror = () => {
      if (t.fallbackCover && dockCover.src !== t.fallbackCover) dockCover.src = t.fallbackCover;
    };
    dockCover.src = t.cover;
    this.dockEl.querySelector('.dock-title').textContent = t.title;
    this.dockEl.querySelector('.dock-title').href = `player.html?track=${encodeURIComponent(t.id)}`;
    this.dockEl.querySelector('.dock-artist').textContent = this.isLoading ? 'Synthesizing audio...' : t.artist;
    this.dockEl.querySelector('[data-dock="play"]').innerHTML = playing ? ICONS.pause : ICONS.play;
    this.dockEl.querySelector('[data-dock="cur"]').textContent = formatTime(cur);
    this.dockEl.querySelector('[data-dock="dur"]').textContent = dur ? formatTime(dur) : 'LIVE';
    this.dockEl.querySelector('[data-dock="seek"]').value = Math.round(pct * 10);
    this.dockEl.querySelector('.dock-progress-edge > div').style.width = `${pct}%`;

    const likeBtn = this.dockEl.querySelector('[data-dock="like"]');
    const liked = isLiked(t.id);
    likeBtn.classList.toggle('liked', liked);
    likeBtn.innerHTML = liked ? ICONS.heartFill : ICONS.heart;

    this.dockEl.querySelector('[data-dock="shuffle"]').classList.toggle('active', this.state.shuffle);
    const repBtn = this.dockEl.querySelector('[data-dock="repeat"]');
    repBtn.classList.toggle('active', this.state.repeat !== 'none');
    repBtn.title = `Repeat: ${this.state.repeat}`;

    this.dockEl.querySelector('[data-dock="mute"]').innerHTML =
      this.audio.muted || this.audio.volume === 0 ? ICONS.mute : ICONS.volume;
    this.dockEl.querySelector('[data-dock="volume"]').value = this.audio.muted ? 0 : this.audio.volume;
    this.dockEl.querySelector('[data-dock="qr"]').href = `qr-generator.html?track=${encodeURIComponent(t.id)}`;
    this.dockEl.querySelector('[data-dock="expand"]').href = `player.html?track=${encodeURIComponent(t.id)}`;
  }
}

export const echoPlayer = new EchoPlayerEngine();
export { escapeHtml };
