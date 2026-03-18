// ══════════════════════════════════════════════
//  CHORD LIBRARY — All 12 roots × all qualities
//  Each chord: array of semitone intervals from root
// ══════════════════════════════════════════════

const ROOTS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

const QUALITIES = {
  // Basic triads
  'maj':     { intervals: [0, 4, 7],          label: 'Major' },
  'min':     { intervals: [0, 3, 7],          label: 'Minor' },
  'dim':     { intervals: [0, 3, 6],          label: 'Diminished' },
  'aug':     { intervals: [0, 4, 8],          label: 'Augmented' },

  // Suspended
  'sus2':    { intervals: [0, 2, 7],          label: 'Sus2' },
  'sus4':    { intervals: [0, 5, 7],          label: 'Sus4' },

  // Sevenths
  '7':       { intervals: [0, 4, 7, 10],      label: 'Dom 7' },
  'maj7':    { intervals: [0, 4, 7, 11],      label: 'Maj 7' },
  'min7':    { intervals: [0, 3, 7, 10],      label: 'Min 7' },
  'dim7':    { intervals: [0, 3, 6, 9],       label: 'Dim 7' },
  'hdim7':   { intervals: [0, 3, 6, 10],      label: 'Half Dim' },
  'minmaj7': { intervals: [0, 3, 7, 11],      label: 'Min/Maj7' },
  'aug7':    { intervals: [0, 4, 8, 10],      label: 'Aug 7' },
  'augmaj7': { intervals: [0, 4, 8, 11],      label: 'Aug Maj7' },

  // Added tones
  'add9':    { intervals: [0, 4, 7, 14],      label: 'Add 9' },
  'madd9':   { intervals: [0, 3, 7, 14],      label: 'mAdd9' },
  '6':       { intervals: [0, 4, 7, 9],       label: '6th' },
  'min6':    { intervals: [0, 3, 7, 9],       label: 'Min 6' },
  '6add9':   { intervals: [0, 4, 7, 9, 14],   label: '6/9' },

  // Extended (voiced in 2 octaves)
  '9':       { intervals: [0, 4, 7, 10, 14],  label: '9th' },
  'maj9':    { intervals: [0, 4, 7, 11, 14],  label: 'Maj 9' },
  'min9':    { intervals: [0, 3, 7, 10, 14],  label: 'Min 9' },
  '11':      { intervals: [0, 4, 7, 10, 14, 17], label: '11th' },
  'min11':   { intervals: [0, 3, 7, 10, 14, 17], label: 'Min 11' },
  '13':      { intervals: [0, 4, 7, 10, 14, 21], label: '13th' },
  'maj13':   { intervals: [0, 4, 7, 11, 14, 21], label: 'Maj 13' },

  // Alterations
  '7b9':     { intervals: [0, 4, 7, 10, 13],  label: '7♭9' },
  '7#9':     { intervals: [0, 4, 7, 10, 15],  label: '7♯9' },
  '7#11':    { intervals: [0, 4, 7, 10, 18],  label: '7♯11' },
  '7b5':     { intervals: [0, 4, 6, 10],      label: '7♭5' },

  // Power
  '5':       { intervals: [0, 7],             label: 'Power' },
};

// Precompute full chord list
const ALL_CHORDS = [];

ROOTS.forEach(root => {
  Object.entries(QUALITIES).forEach(([quality, info]) => {
    ALL_CHORDS.push({
      id: `${root}_${quality}`,
      root,
      quality,
      label: info.label,
      name: `${root}${quality === 'maj' ? '' : quality}`,
      displayName: quality === 'maj' ? root : `${root}${quality}`,
      intervals: info.intervals,
    });
  });
});

// Convert chord intervals to actual note names for Tone.js
function chordToNotes(chord, octave = 4) {
  const rootIdx = ROOTS.indexOf(chord.root);
  return chord.intervals.map(interval => {
    const noteIdx = (rootIdx + interval) % 12;
    const oct = octave + Math.floor((rootIdx + interval) / 12);
    return `${ROOTS[noteIdx]}${oct}`;
  });
}

// Quality groups for filtering UI
const QUALITY_GROUPS = {
  'Triads':    ['maj','min','dim','aug'],
  'Sus':       ['sus2','sus4','5'],
  '7ths':      ['7','maj7','min7','dim7','hdim7','minmaj7','aug7','augmaj7'],
  'Extended':  ['add9','madd9','6','min6','6add9','9','maj9','min9','11','min11','13','maj13'],
  'Altered':   ['7b9','7#9','7#11','7b5'],
};
