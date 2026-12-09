/**
 * Motor de Trilha Sonora e Mixagem de Áudio em Tempo Real
 * Produz 20 trilhas musicais distintas nos estilos Rock, Pop, Funky e Groove
 */

export interface SoundtrackTrack {
  id: string;
  name: string;
  category: string;
  badge: string;
  description: string;
  tempo: number; // BPM
  key: string;
  iconName: string;
}

export const SOUNDTRACKS: SoundtrackTrack[] = [
  {
    id: 'none',
    name: 'Sem Trilha (Apenas Voz)',
    category: 'Voz Pura',
    badge: 'Padrão',
    description: 'Áudio limpo focado 100% na locução vocal.',
    tempo: 0,
    key: '-',
    iconName: 'Mic',
  },

  // ======================== ROCK (5) ========================
  {
    id: 'rock_arena',
    name: 'Arena Rock Clássico',
    category: 'Rock',
    badge: 'Estádio',
    description: 'Power chords abertos em estéreo, bateria de estádio marcante e baixo firme para chamadas épicas.',
    tempo: 124,
    key: 'A Maior',
    iconName: 'Radio',
  },
  {
    id: 'rock_indie',
    name: 'Indie Rock Alternativo',
    category: 'Rock',
    badge: 'Moderno',
    description: 'Riff brilhante de guitarra limpa, batida dançante e energia jovem para marcas criativas.',
    tempo: 136,
    key: 'D Maior',
    iconName: 'Music',
  },
  {
    id: 'rock_hard',
    name: 'Hard Rock & Riff Pesado',
    category: 'Rock',
    badge: 'Pesado',
    description: 'Riff grave com distorção valvulada, bumbo duplo e pegada agressiva de impacto.',
    tempo: 110,
    key: 'E Menor',
    iconName: 'Film',
  },
  {
    id: 'rock_punk',
    name: 'Pop Punk Acelerado',
    category: 'Rock',
    badge: 'Velocidade',
    description: 'Guitarras rápidas em alta rotação, bateria frenética e muita adrenalina para ação e esportes.',
    tempo: 162,
    key: 'C Maior',
    iconName: 'Disc',
  },
  {
    id: 'rock_blues',
    name: 'Blues Rock Vintage',
    category: 'Rock',
    badge: 'Swingado',
    description: 'Levada shuffle em tercinas, guitarra com timbre quente vintage e condução clássica de prato.',
    tempo: 88,
    key: 'G Menor',
    iconName: 'Coffee',
  },

  // ======================== POP (5) ========================
  {
    id: 'pop_modern',
    name: 'Pop Moderno & Brilhante',
    category: 'Pop',
    badge: 'Atual',
    description: 'Plucks cristalinos, sub grave limpo e estalos modernos ideais para anúncios dinâmicos.',
    tempo: 118,
    key: 'A Maior',
    iconName: 'Sparkles',
  },
  {
    id: 'pop_dance',
    name: 'Dance Pop Club',
    category: 'Pop',
    badge: 'Festa',
    description: 'Supersaws com bombeamento sidechain, kick 909 pulsante e sintetizador de pista.',
    tempo: 128,
    key: 'C Menor',
    iconName: 'Music',
  },
  {
    id: 'pop_synth',
    name: 'Synth Pop Retrô 80s',
    category: 'Pop',
    badge: 'Anos 80',
    description: 'Arpejos analógicos nostálgicos, caixa gated reverb clássica e atmosfera neon.',
    tempo: 114,
    key: 'A Menor',
    iconName: 'Disc',
  },
  {
    id: 'pop_tropical',
    name: 'Tropical Pop & Verão',
    category: 'Pop',
    badge: 'Solar',
    description: 'Marimba tropical ensolarada, percussão leve de ilha e clima alegre para ofertas e viagens.',
    tempo: 102,
    key: 'F Maior',
    iconName: 'Sparkles',
  },
  {
    id: 'pop_rnb',
    name: 'Pop R&B Suave',
    category: 'Pop',
    badge: 'Sofisticado',
    description: 'Acordes aveludados de Rhodes, sub grave profundo e chimbal moderno com swing suave.',
    tempo: 90,
    key: 'Eb Maior',
    iconName: 'Headphones',
  },

  // ======================== FUNKY (5) ========================
  {
    id: 'funk_classic',
    name: 'Funk Clássico 70s',
    category: 'Funky',
    badge: 'Anos 70',
    description: 'Clavinete com filtro wah-wah sincopado, slap bass estalado e bateria seca cheia de suingue.',
    tempo: 108,
    key: 'E Menor',
    iconName: 'Disc',
  },
  {
    id: 'funk_disco',
    name: 'Disco Funk & Boogie',
    category: 'Funky',
    badge: 'Pista Retrô',
    description: 'Baixo oitavado dançante, cordas brilhantes e batida disco contagiante.',
    tempo: 120,
    key: 'D Menor',
    iconName: 'Sparkles',
  },
  {
    id: 'funk_nu',
    name: 'Nu-Funk & Electro Funk',
    category: 'Funky',
    badge: 'Eletrônico',
    description: 'Lead synth estilo talkbox, baixo funk encorpado e palmas eletrônicas modernas.',
    tempo: 115,
    key: 'G Menor',
    iconName: 'Headphones',
  },
  {
    id: 'funk_brass',
    name: 'Funk Brass & Big Band',
    category: 'Funky',
    badge: 'Metais',
    description: 'Ataques enérgicos de metais em staccato, baixo pulsante e percussão vibrante de palco.',
    tempo: 112,
    key: 'Bb Maior',
    iconName: 'Radio',
  },
  {
    id: 'funk_carioca',
    name: 'Funk Melody & Brasil',
    category: 'Funky',
    badge: 'Urbano',
    description: 'Bumbo sincopado marcante estilo tamborzão com melodia sintetizada cativante.',
    tempo: 130,
    key: 'C Menor',
    iconName: 'Music',
  },

  // ======================== GROOVE (5) ========================
  {
    id: 'groove_neo_soul',
    name: 'Neo-Soul & Groove Urbano',
    category: 'Groove',
    badge: 'Aveludado',
    description: 'Piano elétrico quente com leve balanço swingado, baixo profundo e batida relaxada.',
    tempo: 82,
    key: 'Ab Maior',
    iconName: 'Coffee',
  },
  {
    id: 'groove_acid_jazz',
    name: 'Acid Jazz & Lounge',
    category: 'Groove',
    badge: 'Elegante',
    description: 'Contrabaixo grooveado, condução de prato jazz e acordes sofisticados de bistrô.',
    tempo: 104,
    key: 'F Menor',
    iconName: 'Headphones',
  },
  {
    id: 'groove_afrobeat',
    name: 'Afro Groove & Percussivo',
    category: 'Groove',
    badge: 'Orgânico',
    description: 'Polirritmia envolvente de surdo e shakers com ostinato hipnótico de marimba.',
    tempo: 106,
    key: 'G Menor',
    iconName: 'Music',
  },
  {
    id: 'groove_house',
    name: 'Deep House Groove',
    category: 'Groove',
    badge: 'Club',
    description: 'Baixo clássico de órgão FM, acordes profundos e ritmo house contínuo e envolvente.',
    tempo: 122,
    key: 'A Menor',
    iconName: 'Disc',
  },
  {
    id: 'groove_chill',
    name: 'Chill Groove & Guitarra',
    category: 'Groove',
    badge: 'Leve',
    description: 'Guitarra limpa abafada, baixo melódico macio e batida descontraída para storytelling.',
    tempo: 94,
    key: 'D Maior',
    iconName: 'Sparkles',
  },
];

// Helper to write string to DataView
const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

/**
 * Converte um AudioBuffer estéreo/mono em um Blob WAV 16-bit PCM de alta fidelidade
 */
export const audioBufferToWav = (buffer: AudioBuffer): Blob => {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2; // 16-bit
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;

  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');

  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);

  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      let sample = channels[c][i];
      sample = Math.max(-1, Math.min(1, sample));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
};

const loopCache = new Map<string, AudioBuffer>();

const createSeededRandom = (seed: number) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const makeDistortionCurve = (amount: number): Float32Array<ArrayBuffer> => {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
};

/**
 * Cria os elementos de síntese sonora dedicados para cada um dos 20 estilos
 */
export async function renderSoundtrackLoop(
  styleId: string,
  sampleRate: number = 44100
): Promise<AudioBuffer | null> {
  if (styleId === 'none') return null;

  const cacheKey = `${styleId}_v3_${sampleRate}`;
  if (loopCache.has(cacheKey)) {
    return loopCache.get(cacheKey)!;
  }

  const track = SOUNDTRACKS.find((t) => t.id === styleId);
  const bpm = track?.tempo || 115;
  const beatSec = 60 / bpm;
  const totalDuration = beatSec * 16; // 4 bars of 4/4
  const numFrames = Math.ceil(totalDuration * sampleRate);

  const ctx = new OfflineAudioContext(2, numFrames, sampleRate);
  const rand = createSeededRandom(
    styleId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 37, 2027)
  );

  // Master compressor
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -13;
  compressor.knee.value = 16;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.16;

  const master = ctx.createGain();
  master.gain.value = 0.88;
  master.connect(compressor);
  compressor.connect(ctx.destination);

  // Stereo delay/space bus tailored per category
  const delayL = ctx.createDelay(2.0);
  const delayR = ctx.createDelay(2.0);
  const panL = ctx.createStereoPanner();
  const panR = ctx.createStereoPanner();
  panL.pan.value = -0.6;
  panR.pan.value = 0.6;

  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  const delaySendGain = ctx.createGain();
  const delayFeedback = ctx.createGain();

  const isDryFunk = styleId.startsWith('funk_') && styleId !== 'funk_disco';
  const isLushPop = styleId === 'pop_synth' || styleId === 'pop_rnb' || styleId === 'groove_neo_soul';

  delayL.delayTime.value = isLushPop ? beatSec * 0.75 : beatSec * 0.5;
  delayR.delayTime.value = isLushPop ? beatSec * 1.125 : beatSec * 0.75;
  delayFilter.frequency.value = isDryFunk ? 1800 : 2800;
  delayFeedback.gain.value = isDryFunk ? 0.12 : isLushPop ? 0.34 : 0.22;
  delaySendGain.gain.value = isDryFunk ? 0.15 : 0.36;

  delaySendGain.connect(delayL);
  delaySendGain.connect(delayR);
  delayL.connect(delayFilter);
  delayR.connect(delayFilter);
  delayFilter.connect(delayFeedback);
  delayFeedback.connect(delayL);
  delayL.connect(panL);
  delayR.connect(panR);
  panL.connect(master);
  panR.connect(master);

  const noteFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

  const connectPanned = (node: AudioNode, panVal: number = 0, sendAmount: number = 0.2) => {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, panVal));
    node.connect(panner);
    panner.connect(master);
    if (sendAmount > 0) {
      const send = ctx.createGain();
      send.gain.value = sendAmount;
      panner.connect(send);
      send.connect(delaySendGain);
    }
  };

  const createNoiseBuffer = (dur: number, pinkish: boolean = false) => {
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = rand() * 2 - 1;
      if (pinkish) {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
      } else {
        data[i] = white;
      }
    }
    return buf;
  };

  // ==========================================================
  // DEDICATED INSTRUMENT ENGINES
  // ==========================================================

  const playGuitar = (
    midiNotes: number[],
    time: number,
    dur: number,
    mode: 'arena' | 'hard' | 'punk' | 'blues' | 'indie' | 'chill',
    vol = 0.16,
    pan = 0
  ) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    if (mode === 'indie' || mode === 'chill') {
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    } else {
      gain.gain.setValueAtTime(vol * 0.85, time + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    }

    if (mode === 'indie' || mode === 'chill') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(mode === 'indie' ? 4200 : 2100, time);
      bp.frequency.exponentialRampToValueAtTime(650, time + dur);
      bp.connect(gain);
      connectPanned(gain, pan, 0.25);

      midiNotes.forEach((m) => {
        const osc = ctx.createOscillator();
        osc.type = mode === 'indie' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(noteFreq(m), time);
        osc.connect(bp);
        osc.start(time);
        osc.stop(time + dur + 0.02);
      });
      return;
    }

    const shaper = ctx.createWaveShaper();
    const drive = mode === 'hard' ? 65 : mode === 'punk' ? 42 : mode === 'blues' ? 16 : 28;
    shaper.curve = makeDistortionCurve(drive);
    shaper.oversample = '2x';

    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = mode === 'hard' ? 850 : mode === 'blues' ? 1400 : 1200;
    mid.gain.value = mode === 'hard' ? 5.5 : 3.5;

    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = mode === 'hard' ? 2300 : mode === 'blues' ? 2600 : 3200;

    shaper.connect(mid);
    mid.connect(cab);
    cab.connect(gain);
    connectPanned(gain, pan, mode === 'arena' ? 0.22 : 0.1);

    midiNotes.forEach((m) => {
      const osc = ctx.createOscillator();
      osc.type = mode === 'blues' ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(noteFreq(m), time);
      osc.connect(shaper);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    });
  };

  const playClavinetWah = (midiNotes: number[], time: number, dur: number, vol = 0.16, pan = -0.25) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.6;
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(2800, time + Math.min(dur * 0.45, 0.12));
    filter.frequency.exponentialRampToValueAtTime(650, time + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    filter.connect(gain);
    connectPanned(gain, pan, 0.14);

    midiNotes.forEach((m) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(noteFreq(m), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    });
  };

  const playBrassStab = (midiNotes: number[], time: number, dur: number, vol = 0.13, pan = 0.25) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, time);
    filter.frequency.linearRampToValueAtTime(3800, time + 0.035);
    filter.frequency.exponentialRampToValueAtTime(1100, time + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    filter.connect(gain);
    connectPanned(gain, pan, 0.22);

    midiNotes.forEach((m) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(noteFreq(m), time);
      osc2.frequency.setValueAtTime(noteFreq(m) * 1.004, time);
      osc1.connect(filter);
      osc2.connect(filter);
      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.02);
      osc2.stop(time + dur + 0.02);
    });
  };

  const playRhodes = (midi: number, time: number, dur: number, vol = 0.14, pan = 0, wobble = false) => {
    const f = noteFreq(midi);
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(f, time);
    if (wobble) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 1.8;
      lfoGain.gain.value = f * 0.004;
      lfo.connect(lfoGain);
      lfoGain.connect(carrier.frequency);
      lfo.start(time);
      lfo.stop(time + dur);
    }

    mod.type = 'sine';
    mod.frequency.setValueAtTime(f * 7, time);
    modGain.gain.setValueAtTime(f * 1.2, time);
    modGain.gain.exponentialRampToValueAtTime(0.1, time + 0.14);

    filter.type = 'lowpass';
    filter.frequency.value = 2800;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filter);
    filter.connect(gain);
    connectPanned(gain, pan, 0.28);

    carrier.start(time);
    mod.start(time);
    carrier.stop(time + dur + 0.02);
    mod.stop(time + 0.16);
  };

  const playMarimba = (midi: number, time: number, dur: number, vol = 0.2, pan = 0.2) => {
    const f = noteFreq(midi);
    const osc = ctx.createOscillator();
    const over = ctx.createOscillator();
    const overGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, time);
    over.type = 'sine';
    over.frequency.setValueAtTime(f * 3.98, time);
    overGain.gain.setValueAtTime(vol * 0.35, time);
    overGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(gain);
    over.connect(overGain);
    overGain.connect(gain);
    connectPanned(gain, pan, 0.26);

    osc.start(time);
    over.start(time);
    osc.stop(time + dur + 0.02);
    over.stop(time + 0.06);
  };

  const playSupersawPumped = (midiNotes: number[], time: number, beats: number, vol = 0.13) => {
    const dur = beats * beatSec;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3400;

    const pump = ctx.createGain();
    for (let b = 0; b < beats; b++) {
      const bt = time + b * beatSec;
      pump.gain.setValueAtTime(0.07, bt);
      pump.gain.exponentialRampToValueAtTime(vol, bt + beatSec * 0.35);
      pump.gain.setValueAtTime(vol, bt + beatSec * 0.88);
      pump.gain.linearRampToValueAtTime(0.07, bt + beatSec);
    }
    filter.connect(pump);
    connectPanned(pump, 0, 0.28);

    midiNotes.forEach((m, idx) => {
      const f = noteFreq(m);
      [-8, 0, 8].forEach((c) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(c, time);
        const p = ctx.createStereoPanner();
        p.pan.value = (idx % 2 === 0 ? -1 : 1) * 0.35;
        osc.connect(p);
        p.connect(filter);
        osc.start(time);
        osc.stop(time + dur + 0.02);
      });
    });
  };

  const playSynthPluck = (
    midi: number,
    time: number,
    dur: number,
    vol = 0.18,
    wave: OscillatorType = 'sawtooth',
    cutoff = 3600,
    pan = 0
  ) => {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(noteFreq(midi), time);
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(240, time + dur);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    connectPanned(gain, pan, 0.25);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  };

  const playBass = (
    midi: number,
    time: number,
    dur: number,
    type: 'rock' | 'slap' | 'houseOrgan' | 'sub808' | 'analog' | 'upright',
    vol = 0.34
  ) => {
    const f = noteFreq(midi);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (type === 'sub808') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 1.15, time);
      osc.frequency.exponentialRampToValueAtTime(f, time + 0.04);
      filter.type = 'lowpass';
      filter.frequency.value = 220;
    } else if (type === 'houseOrgan') {
      // Classic M1 deep house organ bass (carrier + 2x harmonic)
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(f * 2, time);
      modGain.gain.setValueAtTime(f * 1.8, time);
      modGain.gain.exponentialRampToValueAtTime(0.1, time + 0.16);
      mod.connect(modGain);
      modGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(gain);
      connectPanned(gain, 0, 0.05);
      osc.start(time);
      mod.start(time);
      osc.stop(time + dur + 0.02);
      mod.stop(time + 0.18);
      return;
    } else if (type === 'slap') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      filter.type = 'lowpass';
      filter.Q.value = 6;
      filter.frequency.setValueAtTime(2800, time);
      filter.frequency.exponentialRampToValueAtTime(260, time + Math.min(dur, 0.2));
    } else if (type === 'upright') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(560, time);
      filter.frequency.exponentialRampToValueAtTime(160, time + Math.min(dur, 0.35));
    } else if (type === 'rock') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1250, time);
      filter.frequency.exponentialRampToValueAtTime(320, time + dur);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      filter.type = 'lowpass';
      filter.Q.value = 3;
      filter.frequency.setValueAtTime(1100, time);
      filter.frequency.exponentialRampToValueAtTime(180, time + dur);
    }

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    connectPanned(gain, 0, 0);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  };

  // ==========================================================
  // DRUM KIT VARIATIONS
  // ==========================================================

  const playKick = (
    time: number,
    kit: 'rock' | 'heavy' | 'club909' | 'funk' | 'tamborzao' | 'neosoul' | 'surdo',
    vol = 0.52
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kit === 'tamborzao') {
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(48, time + 0.16);
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    } else if (kit === 'surdo') {
      osc.frequency.setValueAtTime(95, time);
      osc.frequency.exponentialRampToValueAtTime(56, time + 0.22);
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    } else if (kit === 'neosoul') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 280;
      osc.frequency.setValueAtTime(110, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.14);
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      osc.connect(lp);
      lp.connect(gain);
      connectPanned(gain, 0, 0);
      osc.start(time);
      osc.stop(time + 0.2);
      return;
    } else {
      const startF = kit === 'club909' ? 170 : kit === 'heavy' ? 150 : 135;
      const endF = kit === 'funk' ? 48 : 38;
      osc.frequency.setValueAtTime(startF, time);
      osc.frequency.exponentialRampToValueAtTime(endF, time + 0.12);
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);
    }
    osc.connect(gain);
    connectPanned(gain, 0, 0);
    osc.start(time);
    osc.stop(time + 0.23);
  };

  const playSnare = (
    time: number,
    variant: 'rock' | 'funk' | 'clap' | 'gated80s' | 'rim' | 'snap' | 'brush',
    vol = 0.28,
    pan = 0
  ) => {
    if (variant === 'rim' || variant === 'snap') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(variant === 'snap' ? 1450 : 850, time);
      osc.frequency.exponentialRampToValueAtTime(variant === 'snap' ? 620 : 360, time + 0.03);
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      osc.connect(gain);
      connectPanned(gain, pan, 0.2);
      osc.start(time);
      osc.stop(time + 0.05);
      return;
    }

    const dur = variant === 'gated80s' ? 0.24 : 0.14;
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(dur, variant === 'brush');

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      variant === 'gated80s' ? 2300 : variant === 'rock' ? 1900 : variant === 'brush' ? 3800 : 1550;
    filter.Q.value = variant === 'clap' ? 1.8 : 0.9;

    const gain = ctx.createGain();
    if (variant === 'gated80s') {
      gain.gain.setValueAtTime(vol, time);
      gain.gain.setValueAtTime(vol * 0.85, time + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.21);
    } else {
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    }

    noise.connect(filter);
    filter.connect(gain);
    connectPanned(gain, pan, variant === 'gated80s' ? 0.32 : 0.1);
    noise.start(time);
    noise.stop(time + dur + 0.01);

    if (variant === 'rock' || variant === 'funk') {
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.frequency.setValueAtTime(variant === 'funk' ? 235 : 195, time);
      body.frequency.exponentialRampToValueAtTime(105, time + 0.065);
      bodyGain.gain.setValueAtTime(vol * 0.78, time);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
      body.connect(bodyGain);
      connectPanned(bodyGain, pan, 0);
      body.start(time);
      body.stop(time + 0.08);
    }
  };

  const playHat = (
    time: number,
    variant: 'closed' | 'open' | 'shaker' | 'ride',
    vol = 0.09,
    pan = 0.25
  ) => {
    const dur =
      variant === 'open' ? 0.2 : variant === 'ride' ? 0.26 : variant === 'shaker' ? 0.06 : 0.032;
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(dur, variant === 'shaker');
    const filter = ctx.createBiquadFilter();
    filter.type = variant === 'shaker' ? 'bandpass' : 'highpass';
    filter.frequency.value = variant === 'shaker' ? 5200 : variant === 'ride' ? 6000 : 8200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(variant === 'shaker' ? 0.001 : vol, time);
    if (variant === 'shaker') gain.gain.linearRampToValueAtTime(vol, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + dur);
    noise.connect(filter);
    filter.connect(gain);
    connectPanned(gain, pan, variant === 'ride' ? 0.2 : 0.05);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  };

  // ==========================================================
  // 20 UNIQUE MUSICAL COMPOSITIONS (ROCK / POP / FUNKY / GROOVE)
  // ==========================================================

  if (styleId === 'rock_arena') {
    const bars = [
      { bass: 33, power: [57, 64, 69] }, // A5
      { bass: 40, power: [52, 59, 64] }, // E5
      { bass: 42, power: [54, 61, 66] }, // F#5
      { bass: 38, power: [50, 57, 62] }, // D5
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      playGuitar(bar.power, bt, beatSec * 3.8, 'arena', 0.14, -0.45);
      playGuitar(bar.power, bt + 0.008, beatSec * 3.8, 'arena', 0.14, 0.45);
      for (let s = 0; s < 8; s++) {
        playBass(bar.bass, bt + s * (beatSec / 2), beatSec * 0.44, 'rock', 0.34);
        playHat(bt + s * (beatSec / 2), s === 0 ? 'open' : 'closed', 0.09, 0.25);
      }
      playKick(bt, 'rock', 0.6);
      playKick(bt + beatSec * 2, 'rock', 0.56);
      playSnare(bt + beatSec * 1, 'rock', 0.36, 0);
      playSnare(bt + beatSec * 3, 'rock', 0.36, 0);
    });
  } else if (styleId === 'rock_indie') {
    const bars = [
      { bass: 38, riff: [62, 66, 69, 74, 69, 66, 71, 69] }, // D
      { bass: 33, riff: [61, 64, 69, 73, 69, 64, 71, 69] }, // A
      { bass: 35, riff: [59, 62, 66, 71, 66, 62, 69, 66] }, // Bm
      { bass: 31, riff: [55, 59, 62, 67, 62, 59, 66, 62] }, // G
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.riff.forEach((n, s) => {
        const st = bt + s * (beatSec / 2);
        playGuitar([n], st, beatSec * 0.45, 'indie', 0.19, s % 2 === 0 ? -0.3 : 0.3);
        playBass(bar.bass, st, beatSec * 0.4, 'rock', 0.28);
        playHat(st, 'closed', s % 2 === 0 ? 0.1 : 0.05, 0.3);
      });
      for (let b = 0; b < 4; b++) {
        playKick(bt + b * beatSec, 'rock', 0.5);
        if (b === 1 || b === 3) playSnare(bt + b * beatSec, 'rock', 0.3, 0);
      }
    });
  } else if (styleId === 'rock_hard') {
    const bars = [
      { riff: [40, 40, 43, 45, 40, 46, 45, 43] }, // E minor heavy riff
      { riff: [40, 40, 43, 45, 40, 43, 45, 40] },
      { riff: [36, 36, 39, 41, 36, 43, 41, 39] }, // C heavy shift
      { riff: [38, 38, 41, 43, 45, 43, 41, 40] }, // D turnaround
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.riff.forEach((n, s) => {
        const st = bt + s * (beatSec / 2);
        const power = [n + 12, n + 19, n + 24];
        playGuitar(power, st, beatSec * 0.36, 'hard', 0.16, -0.35);
        playGuitar(power, st + 0.005, beatSec * 0.36, 'hard', 0.16, 0.35);
        playBass(n, st, beatSec * 0.38, 'rock', 0.38);
      });
      playKick(bt, 'heavy', 0.65);
      playKick(bt + beatSec * 0.5, 'heavy', 0.52);
      playKick(bt + beatSec * 2, 'heavy', 0.62);
      playKick(bt + beatSec * 2.5, 'heavy', 0.5);
      playSnare(bt + beatSec * 1, 'rock', 0.4, 0);
      playSnare(bt + beatSec * 3, 'rock', 0.4, 0);
    });
  } else if (styleId === 'rock_punk') {
    const bars = [
      { bass: 36, power: [48, 55, 60] }, // C5
      { bass: 43, power: [55, 62, 67] }, // G5
      { bass: 33, power: [45, 52, 57] }, // A5
      { bass: 41, power: [53, 60, 65] }, // F5
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      for (let s = 0; s < 8; s++) {
        const st = bt + s * (beatSec / 2);
        playGuitar(bar.power, st, beatSec * 0.42, 'punk', 0.14, s % 2 === 0 ? -0.4 : 0.4);
        playBass(bar.bass, st, beatSec * 0.4, 'rock', 0.33);
        playHat(st, 'open', 0.08, 0.2);
      }
      playKick(bt, 'rock', 0.56);
      playSnare(bt + beatSec * 0.5, 'rock', 0.3, 0);
      playKick(bt + beatSec * 1, 'rock', 0.5);
      playSnare(bt + beatSec * 1.5, 'rock', 0.32, 0);
      playKick(bt + beatSec * 2, 'rock', 0.56);
      playSnare(bt + beatSec * 2.5, 'rock', 0.3, 0);
      playKick(bt + beatSec * 3, 'rock', 0.5);
      playSnare(bt + beatSec * 3.5, 'rock', 0.34, 0);
    });
  } else if (styleId === 'rock_blues') {
    // 12/8 triplet shuffle feel
    const bars = [
      { bass: 31, chord: [55, 58, 62, 65], lick: [67, 70, 72, 73, 72, 70] }, // Gm7
      { bass: 31, chord: [55, 58, 62, 65], lick: [67, 70, 72, 70, 67, 65] },
      { bass: 36, chord: [60, 63, 67, 70], lick: [72, 75, 72, 70, 67, 63] }, // Cm7
      { bass: 38, chord: [62, 66, 69, 72], lick: [74, 72, 70, 69, 67, 62] }, // D7
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      for (let b = 0; b < 4; b++) {
        const t = bt + b * beatSec;
        const shuffle = t + beatSec * 0.66;
        playGuitar(bar.chord, t, beatSec * 0.5, 'blues', 0.11, -0.3);
        playGuitar(bar.chord, shuffle, beatSec * 0.25, 'blues', 0.08, -0.3);
        playBass(bar.bass + (b === 2 ? 7 : b === 3 ? 5 : 0), t, beatSec * 0.85, 'upright', 0.34);
        playHat(t, 'ride', 0.09, 0.35);
        playHat(shuffle, 'ride', 0.06, 0.35);
      }
      playGuitar([bar.lick[0]], bt + beatSec * 0.66, beatSec * 0.5, 'blues', 0.16, 0.32);
      playGuitar([bar.lick[2]], bt + beatSec * 2, beatSec * 0.6, 'blues', 0.17, 0.32);
      playKick(bt, 'rock', 0.5);
      playKick(bt + beatSec * 2, 'rock', 0.48);
      playSnare(bt + beatSec * 1, 'rock', 0.28, 0);
      playSnare(bt + beatSec * 3, 'rock', 0.28, 0);
    });
  } else if (styleId === 'pop_modern') {
    const bars = [
      { bass: 33, chord: [69, 73, 76], hook: [81, 79, 76, 81] }, // A
      { bass: 40, chord: [64, 68, 71], hook: [79, 76, 75, 79] }, // E
      { bass: 42, chord: [66, 69, 73], hook: [81, 78, 76, 73] }, // F#m
      { bass: 38, chord: [62, 66, 69], hook: [78, 76, 74, 73] }, // D
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      playBass(bar.bass, bt, beatSec * 1.4, 'sub808', 0.38);
      playBass(bar.bass, bt + beatSec * 1.5, beatSec * 0.4, 'sub808', 0.3);
      playBass(bar.bass, bt + beatSec * 2.5, beatSec * 1.3, 'sub808', 0.36);

      [0, 0.75, 1.5, 2.5, 3.25].forEach((pos) => {
        bar.chord.forEach((n) =>
          playSynthPluck(n, bt + pos * beatSec, beatSec * 0.32, 0.11, 'triangle', 4200, -0.25)
        );
      });
      bar.hook.forEach((n, hi) => {
        playMarimba(n, bt + hi * beatSec + beatSec * 0.5, beatSec * 0.38, 0.18, 0.3);
      });
      playKick(bt, 'club909', 0.52);
      playKick(bt + beatSec * 1.5, 'club909', 0.4);
      playKick(bt + beatSec * 2.5, 'club909', 0.46);
      playSnare(bt + beatSec * 1, 'snap', 0.28, 0);
      playSnare(bt + beatSec * 3, 'clap', 0.28, 0);
    });
  } else if (styleId === 'pop_dance') {
    const bars = [
      { bass: 36, chord: [60, 63, 67, 70] }, // Cm7
      { bass: 44, chord: [68, 72, 75, 79] }, // Ab
      { bass: 39, chord: [63, 67, 70, 74] }, // Eb
      { bass: 46, chord: [70, 74, 77, 81] }, // Bb
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      playSupersawPumped(bar.chord, bt, 4, 0.14);
      for (let b = 0; b < 4; b++) {
        const t = bt + b * beatSec;
        playKick(t, 'club909', 0.6);
        playHat(t + beatSec * 0.5, 'open', 0.12, 0.22);
        if (b === 1 || b === 3) playSnare(t, 'clap', 0.34, 0);
      }
      for (let s = 0; s < 8; s++) {
        const st = bt + s * (beatSec / 2);
        if (s % 2 === 1) playBass(bar.bass, st, beatSec * 0.4, 'analog', 0.4);
        playSynthPluck(bar.chord[s % 4] + 12, st, beatSec * 0.25, 0.14, 'square', 4500, s % 2 === 0 ? -0.3 : 0.3);
      }
    });
  } else if (styleId === 'pop_synth') {
    const bars = [
      { bass: 33, arp: [57, 60, 64, 69] }, // Am
      { bass: 29, arp: [53, 57, 60, 65] }, // F
      { bass: 36, arp: [60, 64, 67, 72] }, // C
      { bass: 31, arp: [55, 59, 62, 67] }, // G
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      for (let s = 0; s < 16; s++) {
        const st = bt + s * (beatSec / 4);
        playBass(bar.bass + (s % 4 === 2 ? 12 : 0), st, beatSec * 0.22, 'analog', 0.34);
        if (s % 2 === 0) {
          playSynthPluck(bar.arp[(s / 2) % 4] + 12, st, beatSec * 0.3, 0.16, 'sawtooth', 3200, s % 4 === 0 ? -0.35 : 0.35);
        }
      }
      for (let b = 0; b < 4; b++) {
        const t = bt + b * beatSec;
        playKick(t, 'club909', 0.54);
        playHat(t + beatSec * 0.5, 'closed', 0.1, 0.25);
        if (b === 1 || b === 3) playSnare(t, 'gated80s', 0.34, 0);
      }
    });
  } else if (styleId === 'pop_tropical') {
    const bars = [
      { bass: 41, marimba: [69, 72, 77, 76, 72, 74, 72, 69] }, // F
      { bass: 36, marimba: [67, 72, 76, 74, 72, 71, 69, 67] }, // C
      { bass: 38, marimba: [69, 74, 77, 76, 74, 72, 70, 69] }, // Dm
      { bass: 34, marimba: [65, 70, 74, 72, 70, 69, 67, 65] }, // Bb
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.marimba.forEach((n, s) => {
        playMarimba(n, bt + s * (beatSec / 2), beatSec * 0.45, 0.22, s % 2 === 0 ? -0.25 : 0.25);
      });
      // Dembow / tropical island kick + rimshot
      playKick(bt, 'club909', 0.48);
      playSnare(bt + beatSec * 0.75, 'rim', 0.22, 0.2);
      playKick(bt + beatSec * 1, 'club909', 0.44);
      playSnare(bt + beatSec * 1.5, 'rim', 0.2, -0.2);
      playKick(bt + beatSec * 2, 'club909', 0.48);
      playSnare(bt + beatSec * 2.75, 'rim', 0.22, 0.2);
      playKick(bt + beatSec * 3, 'club909', 0.44);
      playBass(bar.bass, bt, beatSec * 1.8, 'sub808', 0.34);
      playBass(bar.bass, bt + beatSec * 2, beatSec * 1.8, 'sub808', 0.32);
    });
  } else if (styleId === 'pop_rnb') {
    const bars = [
      { bass: 39, chord: [63, 67, 70, 74] }, // Ebmaj7
      { bass: 36, chord: [62, 63, 67, 70] }, // Cm9
      { bass: 44, chord: [67, 68, 72, 75] }, // Abmaj7
      { bass: 34, chord: [62, 65, 68, 72] }, // Bb13
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.chord.forEach((n, ni) =>
        playRhodes(n, bt + ni * 0.03, beatSec * 3.6, 0.13, -0.2 + ni * 0.12, false)
      );
      playBass(bar.bass, bt, beatSec * 2.2, 'sub808', 0.4);
      playBass(bar.bass + 7, bt + beatSec * 2.75, beatSec * 0.9, 'sub808', 0.32);
      playKick(bt, 'neosoul', 0.5);
      playKick(bt + beatSec * 2.5, 'neosoul', 0.42);
      playSnare(bt + beatSec * 1, 'snap', 0.28, 0);
      playSnare(bt + beatSec * 3, 'snap', 0.28, 0);
      for (let h = 0; h < 8; h++) {
        playHat(bt + h * (beatSec / 2), 'closed', h % 2 === 0 ? 0.07 : 0.04, 0.25);
      }
    });
  } else if (styleId === 'funk_classic') {
    const bars = [
      { bass: 40, clav: [64, 67, 70, 74] }, // Em7
      { bass: 33, clav: [61, 64, 67, 71] }, // A9
      { bass: 40, clav: [64, 67, 70, 74] }, // Em7
      { bass: 35, clav: [62, 66, 69, 72] }, // B7#9 vibe
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      // Syncopated 70s wah clavinet stabs
      [0, 0.75, 1.5, 2.25, 3, 3.75].forEach((pos) => {
        playClavinetWah(bar.clav, bt + pos * beatSec, beatSec * 0.28, 0.16, -0.28);
      });
      // Slap bass groove
      [0, 0.5, 1.5, 2, 2.75, 3.5].forEach((pos, idx) => {
        playBass(bar.bass + (idx % 3 === 2 ? 12 : 0), bt + pos * beatSec, beatSec * 0.32, 'slap', 0.36);
      });
      playKick(bt, 'funk', 0.56);
      playKick(bt + beatSec * 1.5, 'funk', 0.42);
      playKick(bt + beatSec * 2.5, 'funk', 0.48);
      playSnare(bt + beatSec * 1, 'funk', 0.34, 0);
      playSnare(bt + beatSec * 3, 'funk', 0.34, 0);
      for (let s = 0; s < 16; s++) {
        playHat(bt + s * (beatSec / 4), 'closed', s % 4 === 0 ? 0.1 : 0.05, 0.3);
      }
    });
  } else if (styleId === 'funk_disco') {
    const bars = [
      { bass: 38, chord: [62, 65, 69, 72] }, // Dm7
      { bass: 43, chord: [65, 67, 71, 74] }, // G7
      { bass: 34, chord: [62, 65, 69, 74] }, // Bbmaj7
      { bass: 33, chord: [61, 64, 67, 72] }, // A7
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.chord.forEach((n) => playBrassStab([n + 12], bt, beatSec * 1.8, 0.08, 0.25));
      for (let s = 0; s < 8; s++) {
        const st = bt + s * (beatSec / 2);
        playBass(bar.bass + (s % 2 === 1 ? 12 : 0), st, beatSec * 0.38, 'slap', 0.34);
        playHat(st, s % 2 === 1 ? 'open' : 'closed', s % 2 === 1 ? 0.12 : 0.06, 0.3);
      }
      for (let b = 0; b < 4; b++) {
        playKick(bt + b * beatSec, 'funk', 0.54);
        if (b === 1 || b === 3) playSnare(bt + b * beatSec, 'clap', 0.3, 0);
      }
    });
  } else if (styleId === 'funk_nu') {
    const bars = [
      { bass: 43, lead: [67, 70, 74, 72, 70] }, // Gm7
      { bass: 36, lead: [67, 72, 75, 74, 72] }, // Cm7
      { bass: 41, lead: [69, 72, 75, 74, 72] }, // F9
      { bass: 38, lead: [69, 72, 74, 77, 74] }, // D7#9
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      [0, 0.75, 1.5, 2.25, 3.25].forEach((pos, idx) => {
        playSynthPluck(bar.lead[idx], bt + pos * beatSec, beatSec * 0.35, 0.18, 'sawtooth', 3800, 0.3);
        playBass(bar.bass, bt + pos * beatSec, beatSec * 0.32, 'slap', 0.35);
      });
      for (let b = 0; b < 4; b++) {
        playKick(bt + b * beatSec, 'club909', 0.52);
        if (b === 1 || b === 3) playSnare(bt + b * beatSec, 'clap', 0.32, 0);
        playHat(bt + b * beatSec + beatSec * 0.5, 'shaker', 0.08, -0.25);
      }
    });
  } else if (styleId === 'funk_brass') {
    const bars = [
      { bass: 34, brass: [58, 62, 65, 68] }, // Bb7
      { bass: 39, brass: [63, 67, 70, 73] }, // Eb7
      { bass: 41, brass: [65, 69, 72, 75] }, // F7
      { bass: 39, brass: [63, 67, 70, 75] }, // Eb9
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      // Punchy Big Band Brass stabs
      [0, 0.75, 2, 2.5, 3.5].forEach((pos) => {
        playBrassStab(bar.brass, bt + pos * beatSec, beatSec * 0.32, 0.14, 0.22);
      });
      [0, 0.5, 1.5, 2, 2.75, 3.5].forEach((pos) => {
        playBass(bar.bass, bt + pos * beatSec, beatSec * 0.38, 'slap', 0.36);
      });
      playKick(bt, 'funk', 0.56);
      playKick(bt + beatSec * 2, 'funk', 0.52);
      playSnare(bt + beatSec * 1, 'funk', 0.34, 0);
      playSnare(bt + beatSec * 3, 'funk', 0.34, 0);
      for (let s = 0; s < 8; s++) {
        playHat(bt + s * (beatSec / 2), 'shaker', 0.08, -0.3);
      }
    });
  } else if (styleId === 'funk_carioca') {
    const bars = [
      { bass: 36, melody: [72, 75, 79, 75] }, // Cm
      { bass: 32, melody: [72, 75, 80, 75] }, // Ab
      { bass: 29, melody: [72, 77, 80, 77] }, // Fm
      { bass: 31, melody: [71, 74, 79, 74] }, // G
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      // Tamborzao syncopated pattern: 0, 0.75, 1.5, 2.25, 3.0
      [0, 0.75, 1.5, 2.25, 3].forEach((pos) => {
        playKick(bt + pos * beatSec, 'tamborzao', 0.62);
      });
      playSnare(bt + beatSec * 1, 'clap', 0.32, 0);
      playSnare(bt + beatSec * 3, 'clap', 0.32, 0);
      bar.melody.forEach((n, mi) => {
        playSynthPluck(n, bt + mi * beatSec + beatSec * 0.25, beatSec * 0.45, 0.18, 'square', 4200, mi % 2 === 0 ? -0.25 : 0.25);
      });
      playBass(bar.bass, bt, beatSec * 3.8, 'sub808', 0.42);
    });
  } else if (styleId === 'groove_neo_soul') {
    const bars = [
      { bass: 32, chord: [60, 63, 67, 70] }, // Abmaj9
      { bass: 29, chord: [60, 63, 67, 68] }, // Fm9
      { bass: 37, chord: [61, 65, 68, 72] }, // Dbmaj9
      { bass: 39, chord: [61, 65, 67, 70] }, // Eb13
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.chord.forEach((n, ni) =>
        playRhodes(n, bt + ni * 0.04, beatSec * 3.7, 0.14, -0.22 + ni * 0.12, true)
      );
      playBass(bar.bass, bt + 0.03, beatSec * 2.4, 'sub808', 0.4);
      playBass(bar.bass + 7, bt + beatSec * 2.8, beatSec * 1.0, 'sub808', 0.32);

      // J-Dilla slightly late pocket
      playKick(bt, 'neosoul', 0.5);
      playKick(bt + beatSec * 1.78, 'neosoul', 0.38);
      playSnare(bt + beatSec * 1.04, 'rim', 0.22, 0.05);
      playSnare(bt + beatSec * 3.04, 'rim', 0.22, 0.05);
      for (let h = 0; h < 8; h++) {
        const swing = h % 2 === 1 ? beatSec * 0.08 : 0;
        playHat(bt + h * (beatSec / 2) + swing, 'shaker', 0.05, 0.25);
      }
    });
  } else if (styleId === 'groove_acid_jazz') {
    const bars = [
      { walk: [41, 44, 48, 46], chord: [60, 63, 67, 68] }, // Fm9
      { walk: [34, 38, 41, 44], chord: [60, 62, 65, 68] }, // Bb13
      { walk: [39, 43, 46, 50], chord: [58, 62, 65, 67] }, // Ebmaj9
      { walk: [36, 40, 43, 46], chord: [58, 63, 64, 69] }, // C7alt
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      for (let b = 0; b < 4; b++) {
        const t = bt + b * beatSec;
        playBass(bar.walk[b], t, beatSec * 0.85, 'upright', 0.36);
        playHat(t, 'ride', 0.09, 0.35);
        if (b === 1 || b === 3) {
          playHat(t + beatSec * 0.66, 'ride', 0.06, 0.35);
          playSnare(t, 'brush', 0.14, -0.2);
        }
      }
      [0, 1.5, 2.75].forEach((pos) => {
        bar.chord.forEach((n, ni) =>
          playRhodes(n, bt + pos * beatSec, beatSec * 0.6, 0.11, -0.25 + ni * 0.12, false)
        );
      });
    });
  } else if (styleId === 'groove_afrobeat') {
    const bars = [
      { bass: 43, arp: [67, 70, 74, 72, 70, 67, 74, 72] }, // Gm7
      { bass: 36, arp: [67, 70, 72, 76, 72, 70, 67, 72] }, // C9
      { bass: 43, arp: [67, 70, 74, 77, 74, 70, 72, 67] },
      { bass: 36, arp: [64, 67, 70, 74, 72, 70, 67, 64] },
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      bar.arp.forEach((n, s) => {
        playMarimba(n, bt + s * (beatSec / 2), beatSec * 0.45, 0.19, s % 2 === 0 ? -0.3 : 0.3);
      });
      // Polyrhythmic surdo + rimshot + dense shaker
      playKick(bt, 'surdo', 0.48);
      playKick(bt + beatSec * 1.5, 'surdo', 0.36);
      playKick(bt + beatSec * 2, 'surdo', 0.44);
      playSnare(bt + beatSec * 0.75, 'rim', 0.16, 0.25);
      playSnare(bt + beatSec * 2.5, 'rim', 0.16, -0.25);
      playBass(bar.bass, bt, beatSec * 1.4, 'upright', 0.32);
      playBass(bar.bass, bt + beatSec * 2, beatSec * 1.4, 'upright', 0.3);
      for (let s = 0; s < 16; s++) {
        playHat(bt + s * (beatSec / 4), 'shaker', s % 4 === 0 ? 0.08 : 0.04, 0.35);
      }
    });
  } else if (styleId === 'groove_house') {
    const bars = [
      { bass: 45, chord: [60, 64, 67, 71] }, // Am9
      { bass: 38, chord: [62, 65, 69, 72] }, // Dm7
      { bass: 41, chord: [60, 64, 65, 69] }, // Fmaj7
      { bass: 40, chord: [59, 64, 68, 71] }, // E7
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      // Classic bouncing M1 Organ Bassline
      [0, 0.75, 1.5, 2.25, 2.75, 3.5].forEach((pos) => {
        playBass(bar.bass, bt + pos * beatSec, beatSec * 0.36, 'houseOrgan', 0.36);
      });
      [0.75, 2.5].forEach((pos) => {
        bar.chord.forEach((n, ni) =>
          playRhodes(n, bt + pos * beatSec, beatSec * 0.8, 0.11, -0.25 + ni * 0.15, false)
        );
      });
      for (let b = 0; b < 4; b++) {
        const t = bt + b * beatSec;
        playKick(t, 'club909', 0.56);
        playHat(t + beatSec * 0.5, 'open', 0.1, 0.28);
        if (b === 1 || b === 3) playSnare(t, 'clap', 0.25, 0);
      }
    });
  } else if (styleId === 'groove_chill') {
    const bars = [
      { bass: 38, chord: [61, 64, 66, 69] }, // Dmaj9
      { bass: 35, chord: [59, 62, 66, 69] }, // Bm7
      { bass: 43, chord: [59, 62, 66, 67] }, // Gmaj7
      { bass: 33, chord: [61, 64, 66, 69] }, // A6
    ];
    bars.forEach((bar, i) => {
      const bt = i * beatSec * 4;
      [0, 0.75, 1.5, 2.5, 3.25].forEach((pos) => {
        playGuitar(bar.chord, bt + pos * beatSec, beatSec * 0.48, 'chill', 0.14, -0.28);
      });
      playBass(bar.bass, bt, beatSec * 1.4, 'upright', 0.3);
      playBass(bar.bass + 7, bt + beatSec * 1.5, beatSec * 0.4, 'upright', 0.24);
      playBass(bar.bass, bt + beatSec * 2, beatSec * 1.4, 'upright', 0.3);

      playKick(bt, 'neosoul', 0.44);
      playKick(bt + beatSec * 2.5, 'neosoul', 0.38);
      playSnare(bt + beatSec * 1, 'rim', 0.18, 0.22);
      playSnare(bt + beatSec * 3, 'rim', 0.18, 0.22);
      for (let s = 0; s < 8; s++) {
        playHat(bt + s * (beatSec / 2), 'shaker', s % 2 === 0 ? 0.06 : 0.03, 0.3);
      }
    });
  }

  const renderedBuffer = await ctx.startRendering();
  loopCache.set(cacheKey, renderedBuffer);
  return renderedBuffer;
}

/**
 * Mixa a locução vocal gerada com a trilha sonora selecionada e gera um novo Blob WAV
 */
export async function mixVoiceWithSoundtrack(
  voiceBlob: Blob,
  soundtrackId: string,
  musicVolume: number = 0.22,
  ducking: boolean = true
): Promise<{ mixedBlob: Blob; duration: number }> {
  if (!soundtrackId || soundtrackId === 'none' || musicVolume <= 0) {
    return { mixedBlob: voiceBlob, duration: 0 };
  }

  const voiceArrayBuffer = await voiceBlob.arrayBuffer();
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const voiceBuffer = await audioCtx.decodeAudioData(voiceArrayBuffer);

  const sampleRate = voiceBuffer.sampleRate || 44100;
  const voiceDuration = voiceBuffer.duration;
  const totalDuration = voiceDuration + 1.2;
  const totalFrames = Math.ceil(totalDuration * sampleRate);

  const musicLoop = await renderSoundtrackLoop(soundtrackId, sampleRate);
  if (!musicLoop) {
    return { mixedBlob: voiceBlob, duration: voiceDuration };
  }

  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const masterComp = offlineCtx.createDynamicsCompressor();
  masterComp.threshold.value = -10;
  masterComp.knee.value = 12;
  masterComp.ratio.value = 3;
  masterComp.attack.value = 0.005;
  masterComp.release.value = 0.15;
  masterComp.connect(offlineCtx.destination);

  const voiceSource = offlineCtx.createBufferSource();
  voiceSource.buffer = voiceBuffer;
  const voiceGain = offlineCtx.createGain();
  voiceGain.gain.value = 1.0;
  voiceSource.connect(voiceGain);
  voiceGain.connect(masterComp);

  const musicEq = offlineCtx.createBiquadFilter();
  musicEq.type = 'peaking';
  musicEq.frequency.value = 2200;
  musicEq.Q.value = 1.1;
  musicEq.gain.value = ducking ? -3.5 : 0;

  const musicGain = offlineCtx.createGain();
  musicGain.gain.setValueAtTime(0.001, 0);
  const effectiveVolume = Math.max(0.05, Math.min(0.8, musicVolume));
  const speakingVolume = ducking ? effectiveVolume * 0.62 : effectiveVolume;

  musicGain.gain.linearRampToValueAtTime(speakingVolume, 0.25);
  musicGain.gain.setValueAtTime(speakingVolume, voiceDuration);
  musicGain.gain.linearRampToValueAtTime(effectiveVolume * 0.9, voiceDuration + 0.3);
  musicGain.gain.exponentialRampToValueAtTime(0.0001, totalDuration);

  const loopDuration = musicLoop.duration;
  const numLoopsNeeded = Math.ceil(totalDuration / loopDuration);

  for (let l = 0; l < numLoopsNeeded; l++) {
    const musicSource = offlineCtx.createBufferSource();
    musicSource.buffer = musicLoop;
    musicSource.connect(musicEq);
    musicSource.start(l * loopDuration);
  }

  musicEq.connect(musicGain);
  musicGain.connect(masterComp);

  voiceSource.start(0);

  const masterBuffer = await offlineCtx.startRendering();
  const mixedBlob = audioBufferToWav(masterBuffer);

  return {
    mixedBlob,
    duration: totalDuration,
  };
}

let previewSourceNode: AudioBufferSourceNode | null = null;
let previewAudioContext: AudioContext | null = null;

export async function stopSoundtrackPreview() {
  if (previewSourceNode) {
    try {
      previewSourceNode.stop();
      previewSourceNode.disconnect();
    } catch (e) {
      // Ignorar erros caso já tenha parado
    }
    previewSourceNode = null;
  }
}

export async function playSoundtrackPreview(
  trackId: string,
  volume: number = 0.35,
  onEnded?: () => void
): Promise<boolean> {
  await stopSoundtrackPreview();

  if (trackId === 'none') {
    return false;
  }

  if (!previewAudioContext) {
    previewAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  if (previewAudioContext.state === 'suspended') {
    await previewAudioContext.resume();
  }

  const buffer = await renderSoundtrackLoop(trackId, previewAudioContext.sampleRate);
  if (!buffer) return false;

  const source = previewAudioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const gain = previewAudioContext.createGain();
  gain.gain.setValueAtTime(0.001, previewAudioContext.currentTime);
  gain.gain.linearRampToValueAtTime(volume, previewAudioContext.currentTime + 0.15);

  source.connect(gain);
  gain.connect(previewAudioContext.destination);

  source.start(0);
  previewSourceNode = source;

  source.onended = () => {
    onEnded?.();
  };

  return true;
}
