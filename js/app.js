// ══════════════════════════════════════════════
//  APP — Chord Builder + Queue controller
// ══════════════════════════════════════════════

// ─── Tab switching ────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');

    // Refresh queue available panel whenever we enter the queue tab
    if (btn.dataset.tab === 'queue') {
      renderQueueAvailable();
      renderQueueList();
      renderQueueProgressStrip();
    }
  });
});

// ─── Synth init ───────────────────────────────
let synthReady = false;

async function ensureSynth() {
  if (!synthReady) {
    await initSynth();
    initMetCtx();   // share Tone.js AudioContext with metronome
    synthReady = true;
  }
}

// ─── Instrument selector ──────────────────────
document.querySelectorAll('.inst-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    await ensureSynth();
    document.querySelectorAll('.inst-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    await buildInstrument(btn.dataset.inst);
  });
});

// ─── Effects sliders ──────────────────────────
const sliders = [
  { id: 'fx-reverb',  valId: 'fx-reverb-val',  fn: v => { setReverb(v);  return Math.round(v * 100) + '%'; } },
  { id: 'fx-sustain', valId: 'fx-sustain-val',  fn: v => { setSustain(v); return v + 's'; } },
  { id: 'fx-chorus',  valId: 'fx-chorus-val',   fn: v => { setChorus(v);  return Math.round(v * 100) + '%'; } },
  { id: 'fx-delay',   valId: 'fx-delay-val',    fn: v => { setDelay(v);   return Math.round(v * 100) + '%'; } },
];

sliders.forEach(({ id, valId, fn }) => {
  const el = document.getElementById(id);
  const vl = document.getElementById(valId);
  el.addEventListener('input', async () => {
    await ensureSynth();
    vl.textContent = fn(parseFloat(el.value));
  });
});

// ─── Tempo / time controls ────────────────────
document.getElementById('ctrl-bpm').addEventListener('input', e => {
  setBPM(e.target.value);
  metSetBPM(parseInt(e.target.value));
  document.getElementById('bpm-val').textContent = e.target.value;
});
document.getElementById('ctrl-timesig').addEventListener('change', e => {
  setTimeSig(e.target.value);
  _metTimeSig = parseInt(e.target.value);
  buildMetPips();
});
document.getElementById('ctrl-bars').addEventListener('change', e => setBarsPerChord(e.target.value));

// ─── Root & Quality filters ───────────────────
let _activeRoot      = 'C';
let _activeQualGroup = 'Triads';

function buildFilterUI() {
  const rootSel = document.getElementById('root-selector');
  ROOTS.forEach(r => {
    const btn = document.createElement('button');
    btn.className = `filter-btn${r === _activeRoot ? ' active' : ''}`;
    btn.textContent = r;
    btn.addEventListener('click', () => {
      document.querySelectorAll('#root-selector .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      _activeRoot = r;
      renderChordGrid();
    });
    rootSel.appendChild(btn);
  });

  const qualSel = document.getElementById('quality-selector');
  Object.keys(QUALITY_GROUPS).forEach(group => {
    const btn = document.createElement('button');
    btn.className = `filter-btn${group === _activeQualGroup ? ' active' : ''}`;
    btn.textContent = group;
    btn.addEventListener('click', () => {
      document.querySelectorAll('#quality-selector .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      _activeQualGroup = group;
      renderChordGrid();
    });
    qualSel.appendChild(btn);
  });
}

// ─── Per-chord bar override picker ───────────
// null = use global default, or a number (0.5/1/2/4)
let _chordBarsOverride = null;

document.querySelectorAll('.cbp-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.cbp-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const v = btn.dataset.bars;
    _chordBarsOverride = v === 'default' ? null : parseFloat(v);
  });
});

// ─── Chord grid ───────────────────────────────
function renderChordGrid() {
  const grid      = document.getElementById('chord-grid');
  const qualities = QUALITY_GROUPS[_activeQualGroup] || [];
  const chords    = ALL_CHORDS.filter(c => c.root === _activeRoot && qualities.includes(c.quality));

  grid.innerHTML = '';
  chords.forEach(chord => {
    const tile = document.createElement('div');
    tile.className = 'chord-tile';
    tile.innerHTML = `
      <div class="chord-tile-name">${chord.displayName}</div>
      <div class="chord-tile-quality">${chord.label}</div>
    `;
    tile.addEventListener('click', async () => {
      await ensureSynth();
      tile.classList.add('playing');
      setTimeout(() => tile.classList.remove('playing'), 500);
      previewChord(chord);
      seqAddChord(chord, _chordBarsOverride);
    });
    grid.appendChild(tile);
  });
}

// ─── Sequence controls ────────────────────────
document.getElementById('seq-clear').addEventListener('click', seqClear);
document.getElementById('seq-save').addEventListener('click', openSaveDialog);
document.getElementById('play-btn').addEventListener('click', async () => {
  await ensureSynth();
  toggleLoop();
});

// ─── Queue controls ───────────────────────────
document.getElementById('queue-clear-btn').addEventListener('click', queueClear);
document.getElementById('queue-play-btn').addEventListener('click', async () => {
  await ensureSynth();
  toggleQueue();
});

// ─── Init ─────────────────────────────────────
renderSavedLoops();
initMetronomeUI();
document.getElementById('met-toggle').addEventListener('click', toggleMetronome);

buildFilterUI();
renderChordGrid();
renderSequence();
