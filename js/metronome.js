// ══════════════════════════════════════════════
//  METRONOME — Sequencer-driven, phase-locked
//
//  The metronome does NOT run its own clock.
//  Instead, the sequencer calls metSyncChordStart()
//  every time a new chord begins, passing:
//    - audioTime   : the Web Audio context time of beat 1
//    - bpm         : current BPM
//    - timeSig     : beats per bar
//    - barsPerChord: how many bars this chord lasts
//
//  The metronome then schedules all clicks for
//  the entire chord duration starting from that
//  anchor. This guarantees beat 1 is always
//  perfectly aligned with the chord change.
// ══════════════════════════════════════════════

let _metCtx      = null;
let _metEnabled  = false;
let _metTimeSig  = 4;   // kept in sync for pip UI

// ─── Init / boot ─────────────────────────────
// Called once when synth is first started.
// Shares the Tone.js AudioContext so both use the same clock.
function initMetCtx() {
  if (_metCtx) return;
  // Use the same AudioContext as Tone.js for zero clock drift
  try {
    _metCtx = Tone.getContext().rawContext;
  } catch(e) {
    _metCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// ─── Single click sound ───────────────────────
function _metClick(audioTime, isAccent) {
  if (!_metCtx || !_metEnabled) return;
  const freq = isAccent ? 1200 : 800;
  const vol  = isAccent ? 0.55 : 0.30;

  const osc  = _metCtx.createOscillator();
  const gain = _metCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, audioTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.5, audioTime + 0.025);
  gain.gain.setValueAtTime(0.0001, audioTime);
  gain.gain.linearRampToValueAtTime(vol, audioTime + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioTime + 0.07);

  osc.connect(gain);
  gain.connect(_metCtx.destination);
  osc.start(audioTime);
  osc.stop(audioTime + 0.08);
}

// ─── Visual flash (scheduled via setTimeout) ──
function _metFlash(beatIdx, isAccent) {
  const ind = document.getElementById('met-beat-indicator');
  if (ind) {
    ind.className = 'met-beat-indicator met-flash' + (isAccent ? ' accent' : '');
    setTimeout(() => { ind.className = 'met-beat-indicator'; }, 80);
  }
  document.querySelectorAll('.met-pip').forEach((p, i) => p.classList.toggle('lit', i === beatIdx));
  setTimeout(() => document.querySelectorAll('.met-pip').forEach(p => p.classList.remove('lit')), 130);
}

// ─── KEY FUNCTION: called by sequencer on each chord start ──
// audioTime    = Tone.now() at moment chord fires (Web Audio clock)
// bpm          = current BPM
// timeSig      = beats per bar (e.g. 4)
// barsPerChord = bars this chord lasts (e.g. 1, 2, 4)
function metSyncChordStart(audioTime, bpm, timeSig, barsPerChord) {
  if (!_metEnabled) return;
  initMetCtx();

  const secPerBeat    = 60.0 / bpm;
  const totalBeats    = timeSig * barsPerChord;

  for (let beat = 0; beat < totalBeats; beat++) {
    const t         = audioTime + beat * secPerBeat;
    const beatIdx   = beat % timeSig;
    const isAccent  = beatIdx === 0;

    // Schedule audio click
    _metClick(t, isAccent);

    // Schedule visual flash — offset from NOW (performance.now() equivalent)
    const nowAudio  = _metCtx.currentTime;
    const delayMs   = Math.max(0, (t - nowAudio) * 1000);
    setTimeout(() => _metFlash(beatIdx, isAccent), delayMs);
  }
}

// ─── Toggle on/off ────────────────────────────
function toggleMetronome() {
  _metEnabled = !_metEnabled;
  updateMetUI(_metEnabled);
  if (!_metEnabled) {
    document.querySelectorAll('.met-pip').forEach(p => p.classList.remove('lit'));
    const ind = document.getElementById('met-beat-indicator');
    if (ind) ind.className = 'met-beat-indicator';
  }
}

// ─── BPM / time sig setters (for pip rebuild) ─
function metSetBPM(bpm) { /* BPM is passed per-chord, nothing to store */ }
function metSetTimeSig(sig) { _metTimeSig = sig; buildMetPips(); }

// ─── UI ───────────────────────────────────────
function updateMetUI(on) {
  const btn = document.getElementById('met-toggle');
  if (!btn) return;
  btn.classList.toggle('met-on', on);
  btn.innerHTML = on
    ? `<span class="met-icon">🥁</span> METRO <span class="met-badge">ON</span>`
    : `<span class="met-icon">🥁</span> METRO <span class="met-badge off">OFF</span>`;
}

function buildMetPips() {
  const c = document.getElementById('met-pips');
  if (!c) return;
  c.innerHTML = '';
  const sig = _metTimeSig || 4;
  for (let i = 0; i < sig; i++) {
    const p = document.createElement('span');
    p.className = 'met-pip' + (i === 0 ? ' accent-pip' : '');
    c.appendChild(p);
  }
}

function initMetronomeUI() {
  buildMetPips();
  updateMetUI(false);
}
