// Chiptune-Jukebox: kleine eigene Songs, live per Web Audio erzeugt (keine Sounddateien).
// Jeder Song = Tempo + Akkordfolge + Muster. Bass, Melodie (Arpeggio) und Schlagzeug
// werden daraus automatisch gebaut.

// Halbtöne über A2 (110 Hz) -> Frequenz
const hz = (semi) => 110 * 2 ** (semi / 12);

// Akkorde als Grundton (Halbtöne über A) + Dur/Moll
const CH = {
  Am: [0, 'm'], C: [3, ''], D: [5, ''], Dm: [5, 'm'], Em: [7, 'm'], E: [7, ''],
  F: [8, ''], G: [10, ''], Bb: [1, ''], Gm: [10, 'm'], Cm: [3, 'm'],
};
const chordTones = ([root, kind]) => [root, root + (kind === 'm' ? 3 : 4), root + 7, root + 12];

export const SONGS = [
  {
    name: 'NEON NIGHTS',
    bpm: 118,
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'],
    arp: [0, 1, 2, 3, 2, 1, 2, 1],          // Reihenfolge der Akkordtöne pro Achtel
    lead: [3, null, 2, null, 1, 2, 3, null], // jede 2. Runde eine Melodie obendrauf
    wave: 'square',
  },
  {
    name: 'PIXEL PARTY',
    bpm: 138,
    chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'],
    arp: [0, 2, 1, 2, 3, 2, 1, 2],
    lead: [3, 3, null, 2, null, 3, 1, null],
    wave: 'square',
  },
  {
    name: 'MIDNIGHT RUN',
    bpm: 100,
    chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'Am'],
    arp: [0, 1, 2, 1, 3, 1, 2, 1],
    lead: [2, null, null, 3, null, 2, 1, null],
    wave: 'triangle',
  },
  // ---- Diese drei gibt es erst, wenn man die Schallplatte im VINYL-Laden kauft ----
  {
    name: 'SYNTH SUNSET',
    locked: true,
    bpm: 96,
    chords: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'],
    arp: [0, 2, 3, 2, 1, 2, 3, 2],
    lead: [3, null, 2, 3, null, 1, 2, null],
    wave: 'sawtooth',
  },
  {
    name: 'ROBO FUNK',
    locked: true,
    bpm: 112,
    chords: ['Em', 'Em', 'G', 'D', 'Em', 'Em', 'C', 'D'],
    arp: [0, 0, 2, 0, 3, 0, 2, 1],
    lead: [null, 3, null, 3, 2, null, 1, 2],
    wave: 'square',
  },
  {
    name: 'STARDUST',
    locked: true,
    bpm: 150,
    chords: ['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E'],
    arp: [0, 1, 2, 3, 3, 2, 1, 0],
    lead: [3, 2, 1, null, 3, 2, 3, null],
    wave: 'square',
  },
];

// isUnlocked(song) sagt, ob ein gesperrter Song schon gekauft ist
export function createJukebox(getAudio, isUnlocked = () => true) {
  let song = -1;          // -1 = aus
  let timer = null;
  let master = null;
  let step = 0;           // aktuelle Achtelnote
  let nextTime = 0;       // wann die nächste Achtelnote gespielt wird
  let startTime = 0;
  let noiseBuf = null;

  function voice(ac, freq, t, dur, type, vol) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(ac, t, dur, vol, highpass) {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = highpass;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function kick(ac, t) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.16);
  }

  // spielt eine Achtelnote des aktuellen Songs
  function playStep(ac, s, i, t) {
    const eighth = 60 / s.bpm / 2;
    const bar = Math.floor(i / 8) % s.chords.length;
    const pos = i % 8;
    const tones = chordTones(CH[s.chords[bar]]);
    const round = Math.floor(i / (8 * s.chords.length));

    // Bass: Grundton, jede zweite Achtel eine Oktave höher
    voice(ac, hz(tones[0] - 12 + (pos % 2 ? 12 : 0)), t, eighth * 0.9, 'triangle', 0.35);
    // Arpeggio
    voice(ac, hz(tones[s.arp[pos]] + 12), t, eighth * 0.8, s.wave, 0.07);
    // Melodie (ab der 2. Runde, jede zweite Runde)
    const leadNote = s.lead[pos];
    if (round % 2 === 1 && leadNote !== null) {
      voice(ac, hz(tones[leadNote] + 24), t, eighth * 1.6, 'square', 0.06);
    }
    // Schlagzeug
    if (pos % 4 === 0) kick(ac, t);
    if (pos % 4 === 2) noise(ac, t, 0.12, 0.25, 1500);   // Snare
    noise(ac, t, 0.03, 0.12, 7000);                       // Hi-Hat
  }

  function schedule() {
    const ac = getAudio();
    const s = SONGS[song];
    const eighth = 60 / s.bpm / 2;
    while (nextTime < ac.currentTime + 0.2) {
      playStep(ac, s, step, nextTime);
      nextTime += eighth;
      step++;
    }
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    if (master) {
      const ac = getAudio();
      master.gain.setTargetAtTime(0, ac.currentTime, 0.05);
      const old = master;
      setTimeout(() => old.disconnect(), 400);
      master = null;
    }
    song = -1;
  }

  function play(index) {
    stop();
    const ac = getAudio();
    song = index;
    master = ac.createGain();
    master.gain.value = 0.18;
    master.connect(ac.destination);
    step = 0;
    startTime = nextTime = ac.currentTime + 0.05;
    timer = setInterval(schedule, 50);
    schedule();
  }

  return {
    // nächster Song; nach dem letzten wieder aus. Gibt den Namen zurück (oder null = aus)
    next() {
      let n = song + 1;
      while (n < SONGS.length && SONGS[n].locked && !isUnlocked(SONGS[n])) n++;   // gesperrte überspringen
      if (n >= SONGS.length) { stop(); return null; }
      play(n);
      return SONGS[n].name;
    },
    // Song per Name spielen (z. B. direkt nach dem Kauf der Platte)
    playName(name) {
      const i = SONGS.findIndex((s) => s.name === name);
      if (i >= 0) play(i);
      return i >= 0;
    },
    play(index) { play(index); return SONGS[index].name; },
    stop,
    // leiser, solange ein Minispiel läuft
    duck(on) {
      if (master) master.gain.setTargetAtTime(on ? 0.05 : 0.18, getAudio().currentTime, 0.2);
    },
    get playing() { return song >= 0; },
    get songName() { return song >= 0 ? SONGS[song].name : null; },
    // Takt-Position 0..1 innerhalb eines Schlags (für blinkende Lichter)
    beat() {
      if (song < 0) return 0;
      const ac = getAudio();
      const quarter = 60 / SONGS[song].bpm;
      const p = ((ac.currentTime - startTime) / quarter) % 1;
      return p < 0 ? 0 : 1 - p;
    },
  };
}
