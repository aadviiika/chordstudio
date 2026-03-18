// ══════════════════════════════════════════════
//  SEQUENCER — Loop builder, playback, save/load
//  + QUEUE ENGINE — play saved loops in sequence
// ══════════════════════════════════════════════

// ─────────────────────────────────────────────
//  PART 1: LOOP BUILDER (unchanged)
// ─────────────────────────────────────────────

let _sequence     = [];
let _isPlaying    = false;
let _currentIndex = 0;
let _playTimeout  = null;
let _beatInterval = null;
let _currentBeat  = 0;

let _bpm          = 90;
let _timeSig      = 4;
let _barsPerChord = 1;

function seqAddChord(chordObj, barsOverride) {
  // barsOverride: a number (0.5/1/2/4) or null/undefined = use global _barsPerChord
  const entry = { ...chordObj };
  if (barsOverride != null) entry._bars = barsOverride;
  _sequence.push(entry);
  renderSequence();
}

function seqRemoveAt(index) {
  _sequence.splice(index, 1);
  renderSequence();
}

function seqClear() {
  _sequence = [];
  stopLoop();
  renderSequence();
}

function renderSequence() {
  const zone = document.getElementById('sequence-slots');
  const hint = document.getElementById('seq-hint');
  if (!zone) return;
  zone.innerHTML = '';
  hint.style.display = _sequence.length === 0 ? 'flex' : 'none';

  _sequence.forEach((chord, i) => {
    const slot = document.createElement('div');
    slot.className = 'seq-slot' + (i === _currentIndex && _isPlaying ? ' active-slot' : '');
    slot.innerHTML = `
      <span class="slot-num">${i + 1}</span>
      <span class="seq-slot-name">${chord.displayName}</span>
      <span style="font-size:0.6rem;color:var(--text3)">${chord.label}</span>
      ${chord._bars != null ? `<span class="slot-bars-badge">${chord._bars === 0.5 ? '½' : chord._bars}b</span>` : ''}
      <button class="seq-slot-del" title="Remove">✕</button>
    `;
    slot.querySelector('.seq-slot-del').addEventListener('click', e => { e.stopPropagation(); seqRemoveAt(i); });
    slot.addEventListener('click', () => previewChord(chord));
    zone.appendChild(slot);
  });
}

function startLoop() {
  if (_sequence.length === 0) return;
  _isPlaying    = true;
  _currentIndex = 0;
  _currentBeat  = 0;
  updatePlayBtn(true);
  buildBeatDots('beat-dots');
  playCurrentChord();
}

function stopLoop() {
  _isPlaying = false;
  if (_playTimeout)  clearTimeout(_playTimeout);
  if (_beatInterval) clearInterval(_beatInterval);
  _playTimeout = _beatInterval = null;
  _currentIndex = _currentBeat = 0;
  updatePlayBtn(false);
  const cd = document.getElementById('current-chord-display');
  if (cd) cd.textContent = '—';
  clearBeatDots('beat-dots');
  renderSequence();
}

function toggleLoop() {
  if (_isPlaying) stopLoop(); else startLoop();
}

function playCurrentChord() {
  if (!_isPlaying || _sequence.length === 0) return;

  const chord          = _sequence[_currentIndex];
  const notes          = chordToNotes(chord, 4);
  const chordBars      = chord._bars != null ? chord._bars : _barsPerChord;
  const secondsPerBeat = 60 / _bpm;
  const chordDuration  = secondsPerBeat * _timeSig * chordBars;
  const toneDuration   = (chordDuration * 0.92).toFixed(3);

  // Capture audio clock time right before triggering so metronome is phase-locked
  const audioNow = Tone.now();
  playChord(notes, toneDuration);

  // Sync metronome: beat 1 fires exactly when chord fires
  metSyncChordStart(audioNow, _bpm, _timeSig, chordBars);

  const cd = document.getElementById('current-chord-display');
  if (cd) cd.textContent = chord.displayName;
  renderSequence();
  startBeatDots('beat-dots', chordDuration);

  _playTimeout = setTimeout(() => {
    if (!_isPlaying) return;
    _currentIndex = (_currentIndex + 1) % _sequence.length;
    playCurrentChord();
  }, chordDuration * 1000);
}

function buildBeatDots(containerId) {
  const c = document.getElementById(containerId);
  if (!c) return;
  c.innerHTML = '';
  for (let i = 0; i < _timeSig; i++) {
    const d = document.createElement('div');
    d.className = 'beat-dot';
    c.appendChild(d);
  }
}

function startBeatDots(containerId, chordDuration) {
  if (_beatInterval) clearInterval(_beatInterval);
  flashBeat(containerId, 0);
  const beatMs = (chordDuration / _timeSig) * 1000;
  let beat = 1;
  _beatInterval = setInterval(() => { flashBeat(containerId, beat % _timeSig); beat++; }, beatMs);
}

function flashBeat(containerId, idx) {
  const c = document.getElementById(containerId);
  if (!c) return;
  c.querySelectorAll('.beat-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
}

function clearBeatDots(containerId) {
  const c = document.getElementById(containerId);
  if (!c) return;
  c.querySelectorAll('.beat-dot').forEach(d => d.classList.remove('active'));
}

function updatePlayBtn(playing) {
  const btn   = document.getElementById('play-btn');
  const icon  = document.getElementById('play-icon');
  const label = document.getElementById('play-label');
  if (!btn) return;
  btn.classList.toggle('playing', playing);
  icon.textContent  = playing ? '■' : '▶';
  label.textContent = playing ? 'STOP' : 'PLAY LOOP';
}

function setBPM(val)          { _bpm = parseInt(val); }
function setTimeSig(val)      { _timeSig = parseInt(val); }
function setBarsPerChord(val) { _barsPerChord = parseFloat(val); }

// ─────────────────────────────────────────────
//  PART 2: SAVE / LOAD
// ─────────────────────────────────────────────

const STORAGE_KEY = 'vocalstudio_loops';

function getSavedLoops() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch(e) { return []; }
}

function saveLoop(name) {
  const loops = getSavedLoops();
  loops.unshift({
    id:           Date.now(),
    name,
    sequence:     _sequence.map(c => ({ id: c.id, _bars: c._bars != null ? c._bars : null })),
    bpm:          _bpm,
    timeSig:      _timeSig,
    barsPerChord: _barsPerChord,
    instrument:   _currentInst,
    created:      new Date().toLocaleDateString(),
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(loops));
  renderSavedLoops();
  renderQueueAvailable();   // keep queue panel in sync
}

function loadLoop(loopId) {
  stopLoop();
  const loop = getSavedLoops().find(l => l.id === loopId);
  if (!loop) return;

  _sequence     = loop.sequence.map(entry => {
    // Support both old format (string id) and new format ({id, _bars})
    const id    = typeof entry === 'string' ? entry : entry.id;
    const _bars = typeof entry === 'string' ? null  : entry._bars;
    const chord = ALL_CHORDS.find(c => c.id === id);
    if (!chord) return null;
    return { ...chord, _bars };
  }).filter(Boolean);
  _bpm          = loop.bpm;
  _timeSig      = loop.timeSig;
  _barsPerChord = loop.barsPerChord;

  const bpmEl = document.getElementById('ctrl-bpm');
  if (bpmEl) { bpmEl.value = _bpm; document.getElementById('bpm-val').textContent = _bpm; }
  const tsEl = document.getElementById('ctrl-timesig');
  if (tsEl) tsEl.value = _timeSig;
  const barEl = document.getElementById('ctrl-bars');
  if (barEl) barEl.value = _barsPerChord;

  buildInstrument(loop.instrument);
  document.querySelectorAll('.inst-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.inst === loop.instrument)
  );

  renderSequence();
}

function deleteLoop(loopId) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(getSavedLoops().filter(l => l.id !== loopId)));
  renderSavedLoops();
  renderQueueAvailable();
  // Remove from queue if it's there
  _queueItems = _queueItems.filter(q => q.loopId !== loopId);
  renderQueueList();
}

function renderSavedLoops() {
  const container = document.getElementById('saved-loops');
  if (!container) return;
  const loops = getSavedLoops();

  if (loops.length === 0) {
    container.innerHTML = '<div class="no-loops">No saved loops yet.</div>';
    return;
  }

  container.innerHTML = '';
  loops.forEach(loop => {
    const card = document.createElement('div');
    card.className = 'loop-card';
    card.innerHTML = `
      <div class="loop-card-name">${loop.name}</div>
      <div class="loop-card-meta">${loop.bpm} BPM · ${loop.timeSig}/4 · ${loop.created}</div>
      <div class="loop-card-chords">${loop.sequence.map(e => typeof e === 'string' ? e : e.id.split('_')[0]).join(' → ')}</div>
      <div class="loop-card-actions">
        <button class="load-loop" data-id="${loop.id}">▶ LOAD</button>
        <button class="del-loop"  data-id="${loop.id}">✕</button>
      </div>
    `;
    card.querySelector('.load-loop').addEventListener('click', () => loadLoop(loop.id));
    card.querySelector('.del-loop').addEventListener('click', e => { e.stopPropagation(); deleteLoop(loop.id); });
    container.appendChild(card);
  });
}

function openSaveDialog() {
  if (_sequence.length === 0) { alert('Add some chords to the sequence first!'); return; }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <h2>💾 SAVE LOOP</h2>
      <input type="text" id="loop-name-input" placeholder="Loop name…" maxlength="40" />
      <div class="modal-actions">
        <button class="btn-sm" id="modal-cancel">Cancel</button>
        <button class="btn-primary" id="modal-save" style="font-size:0.68rem;padding:0.5rem 1rem">Save</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const input = overlay.querySelector('#loop-name-input');
  input.focus();
  overlay.querySelector('#modal-cancel').addEventListener('click', () => overlay.remove());
  overlay.querySelector('#modal-save').addEventListener('click', () => {
    const name = input.value.trim() || `Loop ${getSavedLoops().length + 1}`;
    saveLoop(name);
    overlay.remove();
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') overlay.querySelector('#modal-save').click();
    if (e.key === 'Escape') overlay.remove();
  });
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
}

// ─────────────────────────────────────────────
//  PART 3: LOOP QUEUE ENGINE
// ─────────────────────────────────────────────
// Each item in _queueItems:
// { qid: unique id, loopId, name, sequence[], bpm, timeSig, barsPerChord, instrument }

let _queueItems       = [];       // ordered list of loops to play
let _queuePlaying     = false;
let _queueLoopIndex   = 0;        // which loop in the queue we're on
let _queueChordIndex  = 0;        // which chord within that loop
let _queueTimeout     = null;
let _queueBeatInterval= null;
let _queueBpm         = 90;
let _queueTimeSig     = 4;
let _queueBarsPerChord= 1;

// Add a saved loop to the queue
function queueAddLoop(loopId) {
  const loop = getSavedLoops().find(l => l.id === loopId);
  if (!loop) return;
  _queueItems.push({
    qid:          Date.now() + Math.random(),
    loopId:       loop.id,
    name:         loop.name,
    sequence:     loop.sequence.map(entry => {
      const id    = typeof entry === 'string' ? entry : entry.id;
      const _bars = typeof entry === 'string' ? null  : entry._bars;
      const chord = ALL_CHORDS.find(c => c.id === id);
      if (!chord) return null;
      return { ...chord, _bars };
    }).filter(Boolean),
    bpm:          loop.bpm,
    timeSig:      loop.timeSig,
    barsPerChord: loop.barsPerChord,
    instrument:   loop.instrument,
  });
  renderQueueList();
  renderQueueProgressStrip();
}

function queueRemoveAt(idx) {
  _queueItems.splice(idx, 1);
  renderQueueList();
  renderQueueProgressStrip();
}

function queueMoveUp(idx) {
  if (idx === 0) return;
  [_queueItems[idx - 1], _queueItems[idx]] = [_queueItems[idx], _queueItems[idx - 1]];
  renderQueueList();
  renderQueueProgressStrip();
}

function queueMoveDown(idx) {
  if (idx === _queueItems.length - 1) return;
  [_queueItems[idx], _queueItems[idx + 1]] = [_queueItems[idx + 1], _queueItems[idx]];
  renderQueueList();
  renderQueueProgressStrip();
}

function queueClear() {
  stopQueue();
  _queueItems = [];
  renderQueueList();
  renderQueueProgressStrip();
}

// ── Queue playback ────────────────────────────
function startQueue() {
  if (_queueItems.length === 0) return;
  if (_queuePlaying) return;
  _queuePlaying    = true;
  _queueLoopIndex  = 0;
  _queueChordIndex = 0;
  updateQueuePlayBtn(true);
  buildBeatDots('queue-beat-dots');
  _loadQueueInstrument(_queueLoopIndex);
  _playQueueChord();
}

function stopQueue() {
  _queuePlaying = false;
  if (_queueTimeout)      clearTimeout(_queueTimeout);
  if (_queueBeatInterval) clearInterval(_queueBeatInterval);
  _queueTimeout = _queueBeatInterval = null;
  _queueLoopIndex = _queueChordIndex = 0;
  updateQueuePlayBtn(false);
  clearBeatDots('queue-beat-dots');
  const qnl = document.getElementById('qnp-loop');
  const qnc = document.getElementById('qnp-chord');
  if (qnl) qnl.textContent = '—';
  if (qnc) qnc.textContent = '';
  renderQueueProgressStrip();
}

function toggleQueue() {
  if (_queuePlaying) stopQueue(); else startQueue();
}

function _loadQueueInstrument(loopIdx) {
  const item = _queueItems[loopIdx];
  if (!item) return;
  _queueBpm          = item.bpm;
  _queueTimeSig      = item.timeSig;
  _queueBarsPerChord = item.barsPerChord;
  buildInstrument(item.instrument);
  buildBeatDots('queue-beat-dots');
}

function _playQueueChord() {
  if (!_queuePlaying) return;

  const item  = _queueItems[_queueLoopIndex];
  if (!item || item.sequence.length === 0) { _advanceQueueLoop(); return; }

  const chord          = item.sequence[_queueChordIndex];
  const notes          = chordToNotes(chord, 4);
  const chordBars      = chord._bars != null ? chord._bars : _queueBarsPerChord;
  const secondsPerBeat = 60 / _queueBpm;
  const chordDuration  = secondsPerBeat * _queueTimeSig * chordBars;
  const toneDuration   = (chordDuration * 0.92).toFixed(3);

  const audioNow = Tone.now();
  playChord(notes, toneDuration);

  // Sync metronome to queue chord
  metSyncChordStart(audioNow, _queueBpm, _queueTimeSig, chordBars);
  const qnl = document.getElementById('qnp-loop');
  const qnc = document.getElementById('qnp-chord');
  if (qnl) qnl.textContent = item.name;
  if (qnc) qnc.textContent = chord.displayName;

  renderQueueProgressStrip();
  startQueueBeatDots(chordDuration);

  _queueTimeout = setTimeout(() => {
    if (!_queuePlaying) return;
    _queueChordIndex++;
    if (_queueChordIndex >= item.sequence.length) {
      _advanceQueueLoop();
    } else {
      _playQueueChord();
    }
  }, chordDuration * 1000);
}

function _advanceQueueLoop() {
  _queueLoopIndex++;
  _queueChordIndex = 0;

  if (_queueLoopIndex >= _queueItems.length) {
    // Reached end — stop (no looping of the full queue, user can hit play again)
    stopQueue();
    return;
  }
  _loadQueueInstrument(_queueLoopIndex);
  _playQueueChord();
}

function startQueueBeatDots(chordDuration) {
  if (_queueBeatInterval) clearInterval(_queueBeatInterval);
  flashBeat('queue-beat-dots', 0);
  const beatMs = (chordDuration / _queueTimeSig) * 1000;
  let beat = 1;
  _queueBeatInterval = setInterval(() => {
    flashBeat('queue-beat-dots', beat % _queueTimeSig);
    beat++;
  }, beatMs);
}

function updateQueuePlayBtn(playing) {
  const btn   = document.getElementById('queue-play-btn');
  const icon  = document.getElementById('queue-play-icon');
  const label = document.getElementById('queue-play-label');
  if (!btn) return;
  btn.classList.toggle('playing', playing);
  icon.textContent  = playing ? '■' : '▶';
  label.textContent = playing ? 'STOP' : 'PLAY QUEUE';
}

// ── Queue UI rendering ────────────────────────
function renderQueueAvailable() {
  const container = document.getElementById('queue-available');
  if (!container) return;
  const loops = getSavedLoops();

  if (loops.length === 0) {
    container.innerHTML = '<div class="no-loops">No saved loops yet. Build some in Chord Builder first.</div>';
    return;
  }

  container.innerHTML = '';
  loops.forEach(loop => {
    const card = document.createElement('div');
    card.className = 'queue-avail-card';
    // Show how many times this loop is already in queue
    const count = _queueItems.filter(q => q.loopId === loop.id).length;
    card.innerHTML = `
      <div class="qac-info">
        <div class="qac-name">${loop.name}</div>
        <div class="qac-meta">${loop.bpm} BPM · ${loop.timeSig}/4 · ${loop.sequence.length} chords</div>
        <div class="qac-chords">${loop.sequence.slice(0, 6).join(' · ')}${loop.sequence.length > 6 ? ' …' : ''}</div>
      </div>
      <button class="btn-add-queue" data-id="${loop.id}">
        + ADD${count > 0 ? ` <span class="q-count">${count}</span>` : ''}
      </button>
    `;
    card.querySelector('.btn-add-queue').addEventListener('click', () => queueAddLoop(loop.id));
    container.appendChild(card);
  });
}

function renderQueueList() {
  const list  = document.getElementById('queue-list');
  const empty = document.getElementById('queue-empty-hint');
  if (!list) return;

  list.innerHTML = '';
  empty.style.display = _queueItems.length === 0 ? 'flex' : 'none';

  _queueItems.forEach((item, i) => {
    const row = document.createElement('div');
    const isActive = _queuePlaying && i === _queueLoopIndex;
    row.className = 'queue-row' + (isActive ? ' queue-row-active' : '');

    row.innerHTML = `
      <div class="queue-row-num">${i + 1}</div>
      <div class="queue-row-info">
        <div class="queue-row-name">${item.name}</div>
        <div class="queue-row-meta">${item.bpm} BPM · ${item.timeSig}/4 · ${item.sequence.length} chords · ${item.instrument}</div>
        <div class="queue-row-chords">${item.sequence.map(c => c.displayName).slice(0, 8).join(' → ')}${item.sequence.length > 8 ? ' …' : ''}</div>
      </div>
      <div class="queue-row-actions">
        <button class="qr-btn" data-action="up"   title="Move up">↑</button>
        <button class="qr-btn" data-action="down" title="Move down">↓</button>
        <button class="qr-btn qr-del" data-action="del" title="Remove">✕</button>
      </div>
    `;

    row.querySelector('[data-action="up"]').addEventListener('click',   () => queueMoveUp(i));
    row.querySelector('[data-action="down"]').addEventListener('click', () => queueMoveDown(i));
    row.querySelector('[data-action="del"]').addEventListener('click',  () => queueRemoveAt(i));

    list.appendChild(row);
  });

  // Keep available list badge counts fresh
  renderQueueAvailable();
}

function renderQueueProgressStrip() {
  const strip = document.getElementById('queue-progress-strip');
  if (!strip) return;
  if (_queueItems.length === 0) { strip.innerHTML = ''; return; }

  strip.innerHTML = '';
  _queueItems.forEach((item, i) => {
    const pill = document.createElement('div');
    const isActive  = _queuePlaying && i === _queueLoopIndex;
    const isPast    = _queuePlaying && i < _queueLoopIndex;
    pill.className  = 'progress-pill'
      + (isActive ? ' progress-pill-active' : '')
      + (isPast   ? ' progress-pill-past'   : '');

    pill.innerHTML = `<span class="pp-num">${i + 1}</span><span class="pp-name">${item.name}</span>`;
    strip.appendChild(pill);

    if (i < _queueItems.length - 1) {
      const arrow = document.createElement('span');
      arrow.className = 'progress-arrow';
      arrow.textContent = '→';
      strip.appendChild(arrow);
    }
  });
}
