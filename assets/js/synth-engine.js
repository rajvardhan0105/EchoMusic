// Echo Music — Web Audio Offline Studio Synthesizer
// Renders rich, royalty-free stereo musical compositions into cached 16-bit WAV
// Blob URLs so native <audio>, seeking, EQ, downloads, and FFT visualizers all
// work reliably offline with zero CORS restrictions.

const SAMPLE_RATE = 22050;
const wavCache = new Map();
const pendingCache = new Map();

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createNoiseBuffer(ctx, seconds = 1.5, seed = 7) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  const rnd = seededRandom(seed);
  for (let i = 0; i < len; i++) {
    data[i] = rnd() * 2 - 1;
  }
  return buf;
}

function getChordProgression(rootMidi, mode) {
  // Returns 4 lush 4-note chords in MIDI
  if (mode === 'minor') {
    return [
      [rootMidi, rootMidi + 3, rootMidi + 7, rootMidi + 10], // i7
      [rootMidi - 4, rootMidi, rootMidi + 3, rootMidi + 7],  // VI maj7
      [rootMidi - 2, rootMidi + 2, rootMidi + 5, rootMidi + 9], // VII
      [rootMidi - 5, rootMidi - 2, rootMidi + 2, rootMidi + 5]  // v7
    ];
  }
  // major7 dreamy progression (I - vi - IV - V)
  return [
    [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 11],     // Imaj7
    [rootMidi - 3, rootMidi, rootMidi + 4, rootMidi + 7],      // vi7
    [rootMidi + 5, rootMidi + 9, rootMidi + 12, rootMidi + 16], // IVmaj7
    [rootMidi + 7, rootMidi + 11, rootMidi + 14, rootMidi + 17] // V7
  ];
}

function schedulePadChord(ctx, dest, notes, start, duration, { type = 'sawtooth', gain = 0.045, cutoff = 1100, detune = 6, attack = 0.35 }) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.max(260, cutoff * 0.65), start);
  filter.frequency.linearRampToValueAtTime(cutoff, start + duration * 0.45);
  filter.frequency.linearRampToValueAtTime(Math.max(280, cutoff * 0.7), start + duration);
  filter.Q.value = 1.1;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + attack);
  env.gain.setValueAtTime(gain * 0.85, Math.max(start + attack, start + duration - 0.55));
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.08);

  filter.connect(env);
  env.connect(dest);

  notes.forEach((midi, idx) => {
    const freq = midiToFreq(midi);
    [-detune, detune].forEach((d, side) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      osc.detune.setValueAtTime(d + (idx - 1.5) * 1.1, start);
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = side === 0 ? 0.55 : 0.45;
      osc.connect(voiceGain);
      voiceGain.connect(filter);
      osc.start(start);
      osc.stop(start + duration + 0.12);
    });
  });
}

function scheduleBass(ctx, dest, midi, start, duration, { gain = 0.2, cutoff = 420, wave = 'sawtooth' }) {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  const freq = midiToFreq(midi - 12);
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff * 1.8, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(110, cutoff * 0.55), start + Math.min(duration, 0.35));
  filter.Q.value = 1.6;

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.015);
  env.gain.exponentialRampToValueAtTime(gain * 0.55, start + Math.min(duration * 0.5, 0.18));
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  const subMix = ctx.createGain();
  subMix.gain.value = 0.55;

  osc.connect(filter);
  sub.connect(subMix);
  subMix.connect(filter);
  filter.connect(env);
  env.connect(dest);

  osc.start(start);
  sub.start(start);
  osc.stop(start + duration + 0.04);
  sub.stop(start + duration + 0.04);
}

function schedulePluck(ctx, dest, midi, start, duration, { gain = 0.11, wave = 'triangle', brightness = 2400 }) {
  const osc = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  const freq = midiToFreq(midi);
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(freq * 2, start);

  const otGain = ctx.createGain();
  otGain.gain.setValueAtTime(0.28, start);
  otGain.gain.exponentialRampToValueAtTime(0.001, start + Math.min(duration, 0.45));

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(brightness, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, brightness * 0.25), start + duration);

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(filter);
  overtone.connect(otGain);
  otGain.connect(filter);
  filter.connect(env);
  env.connect(dest);

  osc.start(start);
  overtone.start(start);
  osc.stop(start + duration + 0.06);
  overtone.stop(start + duration + 0.06);
}

function scheduleKick(ctx, dest, start, { gain = 0.55, pitch = 138, decay = 0.26 }) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitch, start);
  osc.frequency.exponentialRampToValueAtTime(42, start + 0.11);
  osc.frequency.exponentialRampToValueAtTime(34, start + decay);

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay);

  osc.connect(env);
  env.connect(dest);
  osc.start(start);
  osc.stop(start + decay + 0.02);
}

function scheduleSnare(ctx, dest, noiseBuf, start, { gain = 0.18, tone = 1900, decay = 0.16 }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = tone;
  bp.Q.value = 1.1;

  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, start);
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay);

  src.connect(bp);
  bp.connect(env);
  env.connect(dest);
  src.start(start);
  src.stop(start + decay + 0.03);
}

function scheduleHat(ctx, dest, noiseBuf, start, { gain = 0.055, decay = 0.045, freq = 6800 }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = freq;

  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, start);
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay);

  src.connect(hp);
  hp.connect(env);
  env.connect(dest);
  src.start(start);
  src.stop(start + decay + 0.02);
}

function audioBufferToWavBlob(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let sample = channels[ch][i];
      if (sample > 1) sample = 1;
      else if (sample < -1) sample = -1;
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderTrackToWavUrl(track) {
  if (wavCache.has(track.id)) return wavCache.get(track.id);
  if (pendingCache.has(track.id)) return pendingCache.get(track.id);

  const promise = (async () => {
    const duration = track.duration || 36;
    const totalSamples = Math.floor(SAMPLE_RATE * duration);
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OfflineCtx(2, totalSamples, SAMPLE_RATE);

    // Master chain: compressor -> gentle stereo warmth gain -> fade in/out -> destination
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, 0);
    masterGain.gain.linearRampToValueAtTime(0.88, 0.8);
    masterGain.gain.setValueAtTime(0.88, Math.max(1.2, duration - 1.8));
    masterGain.gain.exponentialRampToValueAtTime(0.001, duration);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.22;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.86;

    // Lush lightweight stereo echo/space network (10x faster than ConvolverNode in browsers)
    const wetBus = ctx.createGain();
    wetBus.gain.value = track.recipe === 'ambient' ? 0.48 : track.recipe === 'piano' ? 0.34 : 0.22;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = track.recipe === 'lofi' ? 1600 : 2600;

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.value = track.recipe === 'ambient' ? 0.37 : 0.26;
    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.value = track.recipe === 'ambient' ? 0.52 : 0.39;

    const fbL = ctx.createGain();
    fbL.gain.value = track.recipe === 'ambient' ? 0.46 : 0.32;
    const fbR = ctx.createGain();
    fbR.gain.value = track.recipe === 'ambient' ? 0.44 : 0.28;

    const merger = ctx.createChannelMerger(2);

    dryBus.connect(comp);
    wetBus.connect(wetFilter);
    wetFilter.connect(delayL);
    wetFilter.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);
    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(comp);
    comp.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Master send wrapper so pad chords play once and feed both dry + wet
    const chordBus = ctx.createGain();
    chordBus.gain.value = 1;
    chordBus.connect(dryBus);
    const chordWet = ctx.createGain();
    chordWet.gain.value = 0.65;
    chordBus.connect(chordWet);
    chordWet.connect(wetBus);

    const noiseBuf = createNoiseBuffer(ctx, 0.5, (track.seed || 5) + 19);
    const rnd = seededRandom((track.seed || 11) * 17);
    const bpm = track.bpm || 96;
    const beat = 60 / bpm;
    const bar = beat * 4;
    const numBars = Math.ceil(duration / bar);
    const progression = getChordProgression(track.rootMidi || 57, track.chordMode || 'minor');
    const recipe = track.recipe || 'synthwave';

    for (let b = 0; b < numBars; b++) {
      const barStart = b * bar;
      if (barStart >= duration - 0.1) break;
      const chord = progression[b % progression.length];
      const barLen = Math.min(bar, duration - barStart);
      const energy = b === 0 ? 0.6 : b < numBars - 1 ? 1.0 : 0.65;

      // Pads (single voice bank routed to both dry and stereo space send)
      const padType = recipe === 'lofi' || recipe === 'piano' ? 'triangle' : recipe === 'ambient' ? 'sine' : 'sawtooth';
      const padCutoff = recipe === 'lofi' ? 780 : recipe === 'ambient' ? 1200 : recipe === 'house' ? 1050 : 1400;
      const padGain = recipe === 'ambient' ? 0.095 : recipe === 'piano' ? 0.036 : 0.058;
      schedulePadChord(ctx, chordBus, chord, barStart, barLen, { type: padType, gain: padGain * energy, cutoff: padCutoff, detune: recipe === 'synthwave' ? 9 : 5 });

      if (recipe === 'synthwave') {
        // Driving 8th-note synth bass
        for (let step = 0; step < 8; step++) {
          const t = barStart + step * (beat / 2);
          if (t >= duration - 0.1) break;
          scheduleBass(ctx, dryBus, chord[0] + (step % 4 === 3 ? 12 : 0), t, beat * 0.45, { gain: 0.16 * energy, cutoff: step % 2 === 0 ? 640 : 420 });
        }
        // Retro arpeggio
        const arpPattern = [0, 1, 2, 3, 2, 1, 3, 2];
        for (let step = 0; step < 8; step++) {
          const t = barStart + step * (beat / 2);
          if (t >= duration - 0.1) break;
          const note = chord[arpPattern[step]] + 12;
          schedulePluck(ctx, wetBus, note, t, beat * 0.55, { gain: 0.085 * energy, wave: 'sawtooth', brightness: 2600 });
          if (b >= 1 && step % 2 === 0) {
            schedulePluck(ctx, dryBus, note, t, beat * 0.35, { gain: 0.045 * energy, wave: 'triangle', brightness: 1900 });
          }
        }
        // Drums
        if (b >= 1) {
          scheduleKick(ctx, dryBus, barStart, { gain: 0.52, pitch: 132 });
          scheduleKick(ctx, dryBus, barStart + beat * 2, { gain: 0.5, pitch: 128 });
          scheduleSnare(ctx, dryBus, noiseBuf, barStart + beat, { gain: 0.15, tone: 1650, decay: 0.2 });
          scheduleSnare(ctx, wetBus, noiseBuf, barStart + beat, { gain: 0.12, tone: 1900, decay: 0.28 });
          scheduleSnare(ctx, dryBus, noiseBuf, barStart + beat * 3, { gain: 0.15, tone: 1650, decay: 0.2 });
          for (let h = 0; h < 8; h++) {
            scheduleHat(ctx, dryBus, noiseBuf, barStart + h * (beat / 2), { gain: h % 2 === 1 ? 0.05 : 0.028 });
          }
        }
      } else if (recipe === 'lofi') {
        // Warm sub bass on beats 1 and 3
        scheduleBass(ctx, dryBus, chord[0], barStart, beat * 1.9, { gain: 0.18 * energy, cutoff: 260, wave: 'triangle' });
        scheduleBass(ctx, dryBus, chord[0] + (rnd() > 0.5 ? 7 : 0), barStart + beat * 2.5, beat * 1.4, { gain: 0.14 * energy, cutoff: 240, wave: 'triangle' });
        // Relaxed Rhodes-like melody notes with slight swing
        const melodySteps = [0, 1.5, 2, 3.25];
        melodySteps.forEach((st, idx) => {
          const swing = idx % 2 === 1 ? 0.035 : 0;
          const t = barStart + st * beat + swing;
          if (t >= duration - 0.2 || (idx === 3 && rnd() < 0.35)) return;
          const note = chord[Math.floor(rnd() * chord.length)] + 12;
          schedulePluck(ctx, dryBus, note, t, beat * 1.15, { gain: 0.075 * energy, wave: 'sine', brightness: 1400 });
          schedulePluck(ctx, wetBus, note, t, beat * 1.35, { gain: 0.055 * energy, wave: 'triangle', brightness: 1200 });
        });
        // Dusty chill beat
        scheduleKick(ctx, dryBus, barStart, { gain: 0.42, pitch: 105, decay: 0.28 });
        scheduleKick(ctx, dryBus, barStart + beat * 2.5, { gain: 0.34, pitch: 98, decay: 0.24 });
        scheduleSnare(ctx, dryBus, noiseBuf, barStart + beat, { gain: 0.11, tone: 1150, decay: 0.13 });
        scheduleSnare(ctx, dryBus, noiseBuf, barStart + beat * 3, { gain: 0.11, tone: 1150, decay: 0.13 });
        for (let h = 0; h < 8; h++) {
          const swing = h % 2 === 1 ? 0.03 : 0;
          scheduleHat(ctx, dryBus, noiseBuf, barStart + h * (beat / 2) + swing, { gain: h % 2 === 0 ? 0.025 : 0.018, freq: 4400 });
        }
      } else if (recipe === 'house') {
        // Deep four-on-the-floor pulse
        for (let q = 0; q < 4; q++) {
          const t = barStart + q * beat;
          if (t >= duration - 0.1) break;
          scheduleKick(ctx, dryBus, t, { gain: 0.56, pitch: 145, decay: 0.24 });
          if (q === 1 || q === 3) {
            scheduleSnare(ctx, dryBus, noiseBuf, t, { gain: 0.11, tone: 2100, decay: 0.12 });
          }
          scheduleHat(ctx, dryBus, noiseBuf, t + beat / 2, { gain: 0.065, decay: 0.08, freq: 7200 });
          scheduleBass(ctx, dryBus, chord[0] + (q === 2 ? 3 : 0), t + beat * 0.5, beat * 0.42, { gain: 0.19 * energy, cutoff: 520 });
        }
        // Chord stabs
        if (b >= 1) {
          [0.75, 2.25, 3.5].forEach((pos) => {
            const t = barStart + pos * beat;
            if (t >= duration - 0.2) return;
            chord.slice(1).forEach((note) => {
              schedulePluck(ctx, wetBus, note + 12, t, beat * 0.48, { gain: 0.05 * energy, wave: 'sawtooth', brightness: 1850 });
            });
          });
        }
      } else if (recipe === 'piano') {
        // Warm broken-chord acoustic/glass piano phrasing
        const pattern = [0, 1, 2, 3, 2, 1, 0, 2];
        for (let step = 0; step < 8; step++) {
          const t = barStart + step * (beat / 2);
          if (t >= duration - 0.2) break;
          const oct = step % 4 === 3 ? 24 : 12;
          const note = chord[pattern[step]] + oct;
          const vel = (step === 0 ? 0.11 : 0.072 + rnd() * 0.025) * energy;
          schedulePluck(ctx, dryBus, note, t, beat * 1.45, { gain: vel, wave: 'triangle', brightness: 2200 });
          schedulePluck(ctx, wetBus, note, t, beat * 1.9, { gain: vel * 0.65, wave: 'sine', brightness: 1700 });
        }
        scheduleBass(ctx, dryBus, chord[0], barStart, barLen * 0.9, { gain: 0.12 * energy, cutoff: 260, wave: 'sine' });
      } else {
        // Ambient crystalline chimes & slow breathing sub
        scheduleBass(ctx, dryBus, chord[0], barStart, barLen, { gain: 0.13 * energy, cutoff: 200, wave: 'sine' });
        for (let c = 0; c < 3; c++) {
          const t = barStart + (c * 1.2 + rnd() * 0.6) * beat;
          if (t >= duration - 0.3) break;
          const note = chord[Math.floor(rnd() * chord.length)] + (rnd() > 0.4 ? 24 : 12);
          schedulePluck(ctx, wetBus, note, t, beat * 2.6, { gain: 0.068 * energy, wave: 'sine', brightness: 2900 });
        }
      }
    }

    const rendered = await ctx.startRendering();
    const blob = audioBufferToWavBlob(rendered);
    const url = URL.createObjectURL(blob);
    wavCache.set(track.id, url);
    pendingCache.delete(track.id);
    return url;
  })();

  pendingCache.set(track.id, promise);
  return promise;
}
