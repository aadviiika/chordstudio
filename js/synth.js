// ══════════════════════════════════════════════
//  SYNTH ENGINE v2 — Properly voiced instruments
//  Each instrument uses layered oscillators,
//  correct envelopes, and tuned filter chains
//  to sound as close to the real thing as possible
//  with the Web Audio API / Tone.js
// ══════════════════════════════════════════════

let _synth      = null;
let _synthLayer = null;
let _instNodes  = [];

let _masterReverb  = null;
let _masterChorus  = null;
let _masterDelay   = null;
let _masterLimiter = null;

let _currentInst   = 'grandpiano';

let _fxSettings = {
  reverb:  0.3,
  sustain: 1.5,
  chorus:  0.0,
  delay:   0.0,
};

// ─── Boot master effects chain ────────────────
async function initSynth() {
  await Tone.start();

  _masterLimiter = new Tone.Limiter(-2).toDestination();

  _masterReverb = new Tone.Reverb({ decay: 2.8, preDelay: 0.02, wet: _fxSettings.reverb });
  await _masterReverb.generate();
  _masterReverb.connect(_masterLimiter);

  _masterChorus = new Tone.Chorus({ frequency: 3.2, delayTime: 3.5, depth: 0.5, spread: 180, wet: _fxSettings.chorus });
  _masterChorus.start();
  _masterChorus.connect(_masterReverb);

  _masterDelay = new Tone.FeedbackDelay({ delayTime: '8n', feedback: 0.25, wet: _fxSettings.delay });
  _masterDelay.connect(_masterChorus);

  await buildInstrument('grandpiano');
}

// ─── Dispose helpers ──────────────────────────
function disposeSynth() {
  if (_synth)      { try { _synth.releaseAll(); _synth.disconnect(); _synth.dispose(); } catch(e){} _synth = null; }
  if (_synthLayer) { try { _synthLayer.releaseAll(); _synthLayer.disconnect(); _synthLayer.dispose(); } catch(e){} _synthLayer = null; }
  _instNodes.forEach(n => { try { n.disconnect(); n.dispose(); } catch(e){} });
  _instNodes = [];
}

// ─── Build / switch instrument ────────────────
async function buildInstrument(instId) {
  disposeSynth();
  _currentInst = instId;

  switch (instId) {

    // ══════════════════════════════════════════
    // GRAND PIANO
    // Two layers: bright triangle (attack transient)
    // + sustained sine (body). EQ + lowpass.
    // ══════════════════════════════════════════
    case 'grandpiano': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.003, decay: 1.2, sustain: 0.15, release: 2.5 },
        volume: -8,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.01, decay: 2.0, sustain: 0.08, release: 3.0 },
        volume: -14,
      });
      const pianoEQ     = new Tone.EQ3({ low: 3, mid: -1, high: -4, lowFrequency: 200, highFrequency: 3500 });
      const pianoFilter = new Tone.Filter({ frequency: 5000, type: 'lowpass', rolloff: -24 });
      pianoFilter.connect(_masterDelay);
      pianoEQ.connect(pianoFilter);
      _synth.connect(pianoEQ);
      _synthLayer.connect(pianoEQ);
      _instNodes = [pianoEQ, pianoFilter];
      return;
    }

    // ══════════════════════════════════════════
    // ELECTRIC PIANO (Rhodes-style)
    // FM synthesis tuned to classic tine sound.
    // Tremolo effect for authentic feel.
    // ══════════════════════════════════════════
    case 'electricpiano': {
      _synth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 3.01,
        modulationIndex: 14,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.3, sustain: 0.2, release: 1.8 },
        modulation: { type: 'square' },
        modulationEnvelope: { attack: 0.002, decay: 0.05, sustain: 0.1, release: 0.5 },
        volume: -10,
      });
      const epTremolo = new Tone.Tremolo({ frequency: 4.8, depth: 0.35, spread: 90 });
      epTremolo.start();
      const epEQ = new Tone.EQ3({ low: 2, mid: 1, high: -6 });
      epEQ.connect(_masterDelay);
      epTremolo.connect(epEQ);
      _synth.connect(epTremolo);
      _instNodes = [epTremolo, epEQ];
      return;
    }

    // ══════════════════════════════════════════
    // STRINGS (ensemble)
    // Slow-attack sawtooth + detuned layer.
    // Vibrato + lush chorus for ensemble width.
    // ══════════════════════════════════════════
    case 'strings': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.45, decay: 0.1, sustain: 0.9, release: 2.5 },
        volume: -10,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        detune: 12,
        envelope: { attack: 0.55, decay: 0.1, sustain: 0.85, release: 2.5 },
        volume: -16,
      });
      const strVibrato = new Tone.Vibrato({ frequency: 5, depth: 0.08 });
      const strFilter  = new Tone.Filter({ frequency: 1600, type: 'lowpass', rolloff: -24 });
      const strChorus  = new Tone.Chorus({ frequency: 1.5, delayTime: 6, depth: 0.6, wet: 0.5 });
      strChorus.start();
      strChorus.connect(_masterDelay);
      strFilter.connect(strChorus);
      strVibrato.connect(strFilter);
      _synth.connect(strVibrato);
      _synthLayer.connect(strVibrato);
      _instNodes = [strVibrato, strFilter, strChorus];
      return;
    }

    // ══════════════════════════════════════════
    // ORGAN (Hammond B3-style)
    // Sine harmonics + rotary (phaser + vibrato).
    // Hard on/off envelope, no decay.
    // ══════════════════════════════════════════
    case 'organ': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine4' },
        envelope: { attack: 0.008, decay: 0.0, sustain: 1.0, release: 0.06 },
        volume: -8,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine8' },
        envelope: { attack: 0.008, decay: 0.0, sustain: 0.6, release: 0.06 },
        volume: -14,
      });
      const organPhaser  = new Tone.Phaser({ frequency: 0.8, octaves: 3, baseFrequency: 700, wet: 0.5 });
      const organVibrato = new Tone.Vibrato({ frequency: 5.5, depth: 0.1 });
      const organEQ      = new Tone.EQ3({ low: 4, mid: 2, high: -2 });
      organEQ.connect(_masterDelay);
      organPhaser.connect(organEQ);
      organVibrato.connect(organPhaser);
      _synth.connect(organVibrato);
      _synthLayer.connect(organVibrato);
      _instNodes = [organPhaser, organVibrato, organEQ];
      return;
    }

    // ══════════════════════════════════════════
    // AMBIENT PAD
    // Very slow attack, dual detuned oscillators,
    // deep chorus + heavy reverb.
    // ══════════════════════════════════════════
    case 'ambientpad': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 1.8, decay: 0.5, sustain: 0.85, release: 4.0 },
        volume: -12,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        detune: -7,
        envelope: { attack: 2.2, decay: 0.5, sustain: 0.7, release: 4.5 },
        volume: -16,
      });
      const padChorus = new Tone.Chorus({ frequency: 0.8, delayTime: 8, depth: 0.9, wet: 0.7 });
      padChorus.start();
      const padFilter = new Tone.Filter({ frequency: 700, type: 'lowpass', rolloff: -12 });
      const padDelay  = new Tone.FeedbackDelay({ delayTime: '4n', feedback: 0.45, wet: 0.3 });
      padDelay.connect(_masterDelay);
      padChorus.connect(padDelay);
      padFilter.connect(padChorus);
      _synth.connect(padFilter);
      _synthLayer.connect(padFilter);
      _instNodes = [padChorus, padFilter, padDelay];
      return;
    }

    // ══════════════════════════════════════════
    // ACOUSTIC GUITAR
    // Short attack, fast exponential decay (pluck),
    // bandpass body resonance, low-mid warmth boost.
    // ══════════════════════════════════════════
    case 'acoustic': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.001, decay: 0.55, sustain: 0.04, release: 0.7 },
        volume: -6,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 0.8, sustain: 0.06, release: 1.0 },
        volume: -13,
      });
      const acBodyFilter = new Tone.Filter({ frequency: 2400, type: 'bandpass', Q: 0.8, rolloff: -12 });
      const acHiShelf    = new Tone.Filter({ frequency: 4000, type: 'highshelf', gain: 3 });
      const acLoShelf    = new Tone.Filter({ frequency: 250, type: 'lowshelf', gain: 5 });
      const acEQ = new Tone.EQ3({ low: 4, mid: 2, high: -3, lowFrequency: 300, highFrequency: 3000 });
      acEQ.connect(_masterDelay);
      acLoShelf.connect(acEQ);
      acHiShelf.connect(acLoShelf);
      acBodyFilter.connect(acHiShelf);
      _synth.connect(acBodyFilter);
      _synthLayer.connect(acBodyFilter);
      _instNodes = [acBodyFilter, acHiShelf, acLoShelf, acEQ];
      return;
    }

    // ══════════════════════════════════════════
    // ELECTRIC GUITAR — CLEAN (Strat/Tele)
    // Sawtooth + square layer, high-pass removes mud,
    // presence peak at 2-4kHz, light chorus.
    // ══════════════════════════════════════════
    case 'electricclean': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.003, decay: 0.25, sustain: 0.55, release: 1.0 },
        volume: -9,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'square' },
        envelope: { attack: 0.003, decay: 0.2, sustain: 0.3, release: 0.8 },
        volume: -18,
      });
      const cleanHP     = new Tone.Filter({ frequency: 120, type: 'highpass' });
      const cleanLP     = new Tone.Filter({ frequency: 6000, type: 'lowpass', rolloff: -12 });
      const cleanPeak   = new Tone.Filter({ frequency: 2800, type: 'peaking', gain: 4, Q: 1.5 });
      const cleanChorus = new Tone.Chorus({ frequency: 3.5, delayTime: 2.8, depth: 0.3, wet: 0.25 });
      cleanChorus.start();
      cleanChorus.connect(_masterDelay);
      cleanLP.connect(cleanChorus);
      cleanPeak.connect(cleanLP);
      cleanHP.connect(cleanPeak);
      _synth.connect(cleanHP);
      _synthLayer.connect(cleanHP);
      _instNodes = [cleanHP, cleanLP, cleanPeak, cleanChorus];
      return;
    }

    // ══════════════════════════════════════════
    // ELECTRIC GUITAR — DISTORTION (Marshall/Mesa)
    // High distortion, scooped mid EQ, cabinet
    // simulation (lowpass + presence peak).
    // ══════════════════════════════════════════
    case 'electricdistortion': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.004, decay: 0.12, sustain: 0.85, release: 0.6 },
        volume: -14,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'square' },
        detune: 7,
        envelope: { attack: 0.004, decay: 0.12, sustain: 0.8, release: 0.6 },
        volume: -18,
      });
      const distGain  = new Tone.Distortion({ distortion: 0.75, oversample: '4x', wet: 1.0 });
      const cabLP     = new Tone.Filter({ frequency: 5500, type: 'lowpass', rolloff: -24 });
      const cabHP     = new Tone.Filter({ frequency: 90, type: 'highpass' });
      const presence  = new Tone.Filter({ frequency: 3200, type: 'peaking', gain: 5, Q: 1.2 });
      const midScoop  = new Tone.EQ3({ low: 6, mid: -8, high: 4, lowFrequency: 250, highFrequency: 4000 });
      midScoop.connect(_masterDelay);
      cabLP.connect(midScoop);
      presence.connect(cabLP);
      cabHP.connect(presence);
      distGain.connect(cabHP);
      _synth.connect(distGain);
      _synthLayer.connect(distGain);
      _instNodes = [distGain, cabLP, cabHP, presence, midScoop];
      return;
    }

    // ══════════════════════════════════════════
    // FUNK GUITAR
    // Staccato muted chops: near-zero sustain,
    // auto-wah envelope filter (the quack),
    // mild OD, presence peak at 3kHz.
    // ══════════════════════════════════════════
    case 'funk': {
      _synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.001, decay: 0.12, sustain: 0.0, release: 0.1 },
        volume: -9,
      });
      _synthLayer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'square' },
        envelope: { attack: 0.001, decay: 0.1, sustain: 0.0, release: 0.08 },
        volume: -16,
      });
      const funkWah = new Tone.AutoFilter({
        frequency: '16n',
        baseFrequency: 200,
        octaves: 3.5,
        filter: { type: 'bandpass', rolloff: -24, Q: 5 },
        wet: 0.85,
      });
      funkWah.start();
      const funkOD   = new Tone.Distortion({ distortion: 0.2, oversample: '2x', wet: 0.4 });
      const funkPeak = new Tone.Filter({ frequency: 3000, type: 'peaking', gain: 6, Q: 2 });
      const funkLP   = new Tone.Filter({ frequency: 7000, type: 'lowpass', rolloff: -12 });
      funkLP.connect(_masterDelay);
      funkPeak.connect(funkLP);
      funkOD.connect(funkPeak);
      funkWah.connect(funkOD);
      _synth.connect(funkWah);
      _synthLayer.connect(funkWah);
      _instNodes = [funkWah, funkOD, funkPeak, funkLP];
      return;
    }

    default: {
      _synth = new Tone.PolySynth(Tone.Synth, { volume: -8 });
      _synth.connect(_masterDelay);
    }
  }
}

// ─── Play a chord ─────────────────────────────
function playChord(notes, duration) {
  if (!_synth) return;
  const dur = duration || '2n';
  try {
    _synth.triggerAttackRelease(notes, dur);
    if (_synthLayer) _synthLayer.triggerAttackRelease(notes, dur);
  } catch(e) {
    notes.forEach(n => {
      try { _synth.triggerAttackRelease(n, dur); } catch(ee) {}
      try { if (_synthLayer) _synthLayer.triggerAttackRelease(n, dur); } catch(ee) {}
    });
  }
}

function previewChord(chordObj) {
  const notes = chordToNotes(chordObj, 4);
  playChord(notes, '2n');
}

// ─── Live effect controls ─────────────────────
function setReverb(val) {
  _fxSettings.reverb = val;
  if (_masterReverb) _masterReverb.wet.rampTo(val, 0.15);
}
function setSustain(val) {
  _fxSettings.sustain = val;
  if (_synth && _synth.set) _synth.set({ envelope: { release: val } });
  if (_synthLayer && _synthLayer.set) _synthLayer.set({ envelope: { release: val * 1.3 } });
}
function setChorus(val) {
  _fxSettings.chorus = val;
  if (_masterChorus) _masterChorus.wet.rampTo(val, 0.15);
}
function setDelay(val) {
  _fxSettings.delay = val;
  if (_masterDelay) _masterDelay.wet.rampTo(val, 0.15);
}
