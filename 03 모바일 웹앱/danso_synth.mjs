export const DANSO_SYNTH_VERSION = '3.0.0';

/**
 * 단소 소리를 기기 안에서 실시간으로 합성한다.
 *
 * 소리의 구성
 * - 기음과 배음: 음마다 세기가 다르고(관 공명 표), 배음마다 따로 조금씩 흔들린다.
 * - 입김: 흰 잡음이 그 운지의 관 공명을 지나며, 음높이의 주기에 맞춰 세기가 흔들린다.
 * - 시작과 끝: 입김이 먼저 나오고 음이 뒤따라 자라며, 끝에서는 음이 먼저 잦아든다.
 * - 요성: 음을 길게 누르면 느리게 시작해 조금씩 빨라진다.
 *
 * 이 함수는 build_app.mjs에서 문자열로 직렬화되어 오프라인 HTML에 포함되므로
 * 함수 바깥의 값에 의존하지 않아야 한다.
 */
export function createDansoSynth(context, options) {
  const VERSION = '3.0.0';
  const ctx = context;
  const sampleRate = ctx.sampleRate;

  /* 관 공명 표 시작: build_synth_table.mjs가 만든다. 손으로 고치지 않는다. */
  const NOTE_TABLE = {
    1: { f: 415.3, n: 1, g: 0.6, x: 841.5, h: [-9.9, -18.2, -24.8, -41.2, -48.1, -66, -65.6], m: [[415,60,-7.3],[842,60,-2.8],[1270,60,-0.9],[1683,60,0],[2056,60,-0.4],[2421,60,-1.4],[2824,60,-2.7],[3275,60,-3.9],[3719,60,-4.6],[4139,81,-5.6],[4573,105,-6.3],[4958,137,-7.5],[5415,138,-7.8],[5797,198,-9.2],[6263,165,-9.2],[6690,245,-10.2],[7146,291,-11.1],[7526,339,-11.4],[8369,345,-12]] },
    2: { f: 466.16, n: 1, g: 0.5, x: 943.6, h: [-9.9, -17, -29.6, -48.6, -51.2, -66, -66], m: [[466,60,-6.5],[944,60,-2.1],[1418,60,0],[1787,60,0],[2094,60,-0.3],[2527,60,-1.4],[2944,60,-2.6],[3350,60,-3.7],[3789,60,-4.6],[4246,73,-5.5],[4705,119,-6.3],[5064,178,-8],[5518,121,-7.6],[5941,185,-9.1],[6417,189,-9.2],[6831,289,-10.6],[7276,291,-10.9],[7687,324,-11.1],[8538,393,-12.2]] },
    3: { f: 523.25, n: 1, g: 0.4, x: 1039.3, h: [-9.2, -23.7, -23.5, -47.6, -51.4, -66, -64.7], m: [[523,60,-6],[1039,60,-1.7],[1454,60,-0.4],[1773,60,0],[2100,60,-1.4],[2494,60,-1.9],[2945,60,-3.2],[3305,60,-4.5],[3759,60,-4.9],[4223,86,-6.3],[4635,116,-6.8],[5024,171,-8.4],[5442,134,-8.4],[5868,158,-9.3],[6355,202,-9.8],[6730,296,-11.1],[7201,267,-11],[7596,356,-12.1],[8049,346,-12.4]] },
    4: { f: 554.37, n: 1, g: 0.3, x: 1108.4, h: [-8.5, -24.3, -28.9, -49.3, -49.7, -66, -66], m: [[554,60,-5.4],[1108,60,-0.9],[1525,60,-0.7],[1829,60,0],[2179,60,-2],[2565,60,-2.1],[3048,60,-3.3],[3398,60,-4.8],[3873,60,-5],[4356,97,-6.6],[4763,119,-7],[5174,176,-8.6],[5594,143,-8.6],[6033,159,-9.4],[6537,212,-10],[6915,307,-11.3],[7404,272,-11.2],[7808,376,-12.4],[8271,354,-12.5]] },
    5: { f: 622.25, n: 1, g: 0.2, x: 1241.3, h: [-8.6, -18.9, -34.4, -48.4, -51.8, -66, -66], m: [[622,60,-4.6],[1241,60,0],[1511,60,-2.7],[1895,60,-0.4],[2147,60,-1.8],[2611,60,-2.4],[2999,60,-3.7],[3400,64,-5.5],[3811,60,-5.4],[4337,97,-6.8],[4688,127,-7.6],[5137,168,-8.9],[5504,146,-9.1],[5985,152,-9.5],[6440,243,-11],[6838,273,-11.2],[7297,300,-12.1],[7708,336,-12.3],[8571,373,-13]] },
    6: { f: 698.46, n: 1, g: 0.4, x: 1375, h: [-11.1, -25.5, -35.1, -49.2, -53.5, -66, -66], m: [[698,60,-4.1],[1375,60,0],[1516,60,-1],[1939,60,-4.1],[2219,60,-1.3],[2608,60,-3.5],[3056,60,-4.2],[3391,60,-5.4],[3859,61,-6.1],[4326,87,-6.8],[4701,163,-9.1],[5142,141,-8.6],[5493,176,-10.2],[6007,138,-9.6],[6422,278,-11.9],[6860,259,-11.6],[7271,316,-12.5],[7726,336,-13.1],[8132,376,-13.5]] },
    7: { f: 739.99, n: 2, g: 0.7, x: 364.2, h: [-17, -25.7, -28.5, -44.5, -37.2, -54, -52], m: [[364,60,-6.4],[740,60,-1.9],[1122,60,-0.3],[1518,60,0],[1917,60,-0.4],[2322,60,-1],[2723,60,-1.8],[3142,60,-2.8],[3544,61,-3.8],[3937,70,-4.7],[4370,81,-5.6],[4764,102,-6.6],[5223,129,-7.1],[5587,212,-8.6],[6022,187,-8.6],[6416,243,-9.5],[6847,269,-10.4],[7232,280,-10.3],[7678,318,-11.5],[8073,342,-11.3]] },
    8: { f: 830.61, n: 2, g: 0.2, x: 409.9, h: [-11.4, -22.4, -23.8, -39, -33.1, -51.3, -44], m: [[410,60,-7.3],[831,60,-2.8],[1254,60,-0.9],[1661,60,0],[2029,60,-0.4],[2389,60,-1.4],[2787,60,-2.7],[3233,60,-3.9],[3671,60,-4.6],[4085,80,-5.6],[4514,103,-6.3],[4894,136,-7.5],[5345,136,-7.8],[5722,195,-9.2],[6181,163,-9.2],[6603,241,-10.2],[7053,287,-11.1],[7428,334,-11.4],[8260,340,-12]] },
    9: { f: 932.33, n: 2, g: 0.3, x: 460.6, h: [-18, -23.5, -18.9, -36, -34.3, -52.2, -46], m: [[461,60,-6.5],[932,60,-2.1],[1401,60,0],[1766,60,0],[2069,60,-0.3],[2497,60,-1.4],[2908,60,-2.6],[3310,60,-3.7],[3744,60,-4.6],[4195,72,-5.5],[4649,118,-6.3],[5004,176,-8],[5452,120,-7.6],[5870,183,-9.1],[6341,187,-9.2],[6749,286,-10.6],[7189,287,-10.9],[7595,320,-11.1],[8436,388,-12.2]] },
    10: { f: 1046.5, n: 2, g: -0.1, x: 526.9, h: [-12.8, -24.1, -23.5, -42.1, -34.9, -51.7, -46.5], m: [[527,60,-6],[1047,60,-1.7],[1464,60,-0.4],[1785,60,0],[2115,60,-1.4],[2511,60,-1.9],[2966,60,-3.2],[3328,60,-4.5],[3785,60,-4.9],[4252,87,-6.3],[4668,117,-6.8],[5059,172,-8.4],[5480,135,-8.4],[5908,160,-9.3],[6399,204,-9.8],[6777,299,-11.1],[7251,269,-11],[7648,359,-12.1],[8105,348,-12.4]] },
    11: { f: 1108.73, n: 2, g: -0.1, x: 554.5, h: [-16.5, -22.7, -24.6, -38.7, -34.9, -49.8, -47.8], m: [[555,60,-5.4],[1109,60,-0.9],[1526,60,-0.7],[1829,60,0],[2180,60,-2],[2566,60,-2.1],[3049,60,-3.3],[3399,60,-4.8],[3874,60,-5],[4357,97,-6.6],[4764,119,-7],[5175,176,-8.6],[5595,143,-8.6],[6035,159,-9.4],[6539,212,-10],[6917,308,-11.3],[7406,272,-11.2],[7810,376,-12.4],[8274,354,-12.5]] },
    12: { f: 1244.51, n: 2, g: -0.3, x: 623.8, h: [-22.3, -25.3, -27.3, -43.7, -36.4, -54, -47.5], m: [[624,60,-4.6],[1245,60,0],[1515,60,-2.7],[1900,60,-0.4],[2152,60,-1.8],[2618,60,-2.4],[3007,60,-3.7],[3408,64,-5.5],[3820,60,-5.4],[4349,97,-6.8],[4700,128,-7.6],[5151,168,-8.9],[5518,147,-9.1],[6001,152,-9.5],[6457,244,-11],[6856,273,-11.2],[7316,301,-12.1],[7727,337,-12.3],[8593,374,-13]] },
    13: { f: 1396.91, n: 3, g: -0.8, x: 1094, h: [-20.5, -21.9, -26.8, -42.8, -32.7, -52.6, -47.3], m: [[599,60,-3.3],[1094,60,0],[1397,60,-0.1],[1825,60,-1.2],[2078,60,0],[2563,60,-2],[2904,60,-2.3],[3361,60,-4.3],[3734,60,-4.5],[4244,80,-5.5],[4636,129,-6.7],[5035,174,-8.1],[5435,122,-7.8],[5897,179,-9],[6325,211,-9.6],[6763,263,-10.3],[7172,317,-11.4],[7604,291,-10.8],[8438,352,-11.8]] },
    14: { f: 1479.98, n: 3, g: -1, x: 1021, h: [-17.1, -25.7, -23.9, -43.2, -36.7, -53.1, -48.8], m: [[662,60,-2.7],[1021,60,-2.7],[1480,60,0],[1804,60,-3.1],[2178,60,-1.2],[2524,60,-2.1],[3002,60,-4.2],[3357,60,-3.9],[3830,71,-6.3],[4260,64,-5.6],[4728,163,-8.5],[5090,141,-7.9],[5517,147,-9],[5975,171,-9.6],[6409,208,-10.2],[6862,281,-11.5],[7265,292,-11.4],[7716,339,-12.4],[8157,358,-12.6]] },
    15: { f: 1661.22, n: 4, g: -1.4, x: 1227.8, h: [-22.4, -25.5, -27.6, -43.2, -35.1, -51.4, -47.9], m: [[507,60,-4.6],[968,60,-0.1],[1228,60,-0.9],[1661,60,0],[2014,60,-2],[2334,60,-1.3],[2769,60,-2.9],[3135,60,-4.2],[3589,60,-4.4],[3999,104,-6.5],[4374,90,-6.2],[4788,139,-7.7],[5183,153,-8.4],[5564,160,-8.9],[6021,185,-9.6],[6395,238,-10.4],[6867,262,-10.8],[7211,684,-12.2],[7634,312,-12],[8046,347,-12.4]] },
  };
  /* 관 공명 표 끝 */

  const settings = { air: 1, brightness: 0, vibrato: 1, room: 1, level: 1 };
  const MASTER_LEVEL = 0.9;
  const ROOM_LEVEL = 0.12;
  const voices = new Set();
  const bores = new Map();
  let activeVoice = null;
  let enabled = true;
  let randomState = 0x6d2b79f5;

  function random() {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    return (randomState >>> 0) / 4294967296;
  }

  function setValue(param, value) {
    if (param) param.value = value;
  }

  // 소리가 시작되기 전에는 반드시 0이게 한다. 기본값(1)인 채로 두면 소스가 켜지는 순간 한 샘플이 새어 '딱' 소리가 난다.
  function startSilent(param, time) {
    param.value = 0;
    param.setValueAtTime(0, time);
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function fromDb(value) {
    return Math.pow(10, value / 20);
  }

  function applySettings(next) {
    if (!next) return;
    for (const key of Object.keys(settings)) {
      if (Number.isFinite(next[key])) settings[key] = next[key];
    }
  }
  applySettings(options);

  /* ---------- 미리 만들어 두는 버퍼 ---------- */

  // 입김의 바탕이 되는 흰 잡음(실효값 1).
  function makeNoiseBuffer(seconds) {
    const length = Math.max(1, Math.floor(sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    const gain = Math.sqrt(3);
    for (let index = 0; index < length; index += 1) {
      data[index] = (random() * 2 - 1) * gain;
    }
    return buffer;
  }

  // 느리게 흔들리는 무작위 곡선(실효값 1). 처음과 끝이 이어져 반복해도 튀지 않는다.
  // 느린 흔들림이 필요한 곳은 같은 곡선을 더 느리게 돌려 쓴다.
  function makeWanderBuffer(seconds, pointsPerSecond) {
    const points = Math.max(8, Math.round(seconds * pointsPerSecond));
    const values = new Float32Array(points);
    for (let index = 0; index < points; index += 1) values[index] = random() * 2 - 1;
    // 두 번 매끄럽게 한다. 한 바퀴를 먼저 돌려 상태를 맞춘 뒤 다시 돌려, 끝과 처음이 매끄럽게 이어지게 한다.
    for (let pass = 0; pass < 2; pass += 1) {
      let state = 0;
      for (let index = 0; index < points; index += 1) state += (values[index] - state) * 0.55;
      for (let index = 0; index < points; index += 1) {
        state += (values[index] - state) * 0.55;
        values[index] = state;
      }
    }
    let mean = 0;
    for (let index = 0; index < points; index += 1) mean += values[index];
    mean /= points;
    let power = 0;
    for (let index = 0; index < points; index += 1) {
      values[index] -= mean;
      power += values[index] * values[index];
    }
    const normalizer = 1 / Math.sqrt(power / points || 1);

    let rate = 8000;
    let buffer;
    try {
      buffer = ctx.createBuffer(1, Math.round(seconds * rate), rate);
    } catch {
      rate = sampleRate;
      buffer = ctx.createBuffer(1, Math.round(seconds * rate), rate);
    }
    const data = buffer.getChannelData(0);
    const step = points / data.length;
    for (let index = 0; index < data.length; index += 1) {
      const position = index * step;
      const base = Math.floor(position);
      const t = position - base;
      const p0 = values[(base - 1 + points) % points];
      const p1 = values[base % points];
      const p2 = values[(base + 1) % points];
      const p3 = values[(base + 2) % points];
      data[index] = normalizer * (p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))));
    }
    return buffer;
  }

  // 작은 연주실의 울림: 이른 반사 몇 개와, 높은 소리부터 먼저 잦아드는 잔향.
  function makeRoomImpulse() {
    const duration = 1.25;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const impulse = ctx.createBuffer(2, length, sampleRate);
    const earlyReflections = [
      [0.0113, 0.14], [0.0197, -0.11], [0.0289, 0.09], [0.0371, -0.07], [0.0463, 0.05], [0.0587, -0.04],
    ];
    const brightStep = Math.exp(-Math.log(1000) / (0.55 * sampleRate));
    const warmStep = Math.exp(-Math.log(1000) / (1.05 * sampleRate));
    const fadeLength = sampleRate * 0.012;
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      let warm = 0;
      let brightLevel = 0.2;
      let warmLevel = 0.62;
      for (let index = 0; index < length; index += 1) {
        const white = random() * 2 - 1;
        warm += (white - warm) * 0.16;
        const fadeIn = index < fadeLength ? index / fadeLength : 1;
        data[index] = fadeIn * (white * brightLevel + warm * warmLevel);
        brightLevel *= brightStep;
        warmLevel *= warmStep;
      }
      for (const reflection of earlyReflections) {
        const spread = channel === 0 ? 0 : 0.0019;
        const sample = Math.floor((reflection[0] + spread) * sampleRate);
        if (sample < length) data[sample] += reflection[1] * (channel === 0 ? 1 : 0.9);
      }
      const tail = Math.floor(sampleRate * 0.08);
      for (let index = 0; index < tail; index += 1) data[length - 1 - index] *= index / tail;
    }
    return impulse;
  }

  // 넘칠 때만 부드럽게 눌러 주는 곡선. 평소 크기(±0.6 안)에서는 소리를 바꾸지 않는다.
  function makeSafetyCurve() {
    const length = 2049;
    const curve = new Float32Array(length);
    const knee = 0.6;
    for (let index = 0; index < length; index += 1) {
      const x = (index / (length - 1)) * 2 - 1;
      const magnitude = Math.abs(x);
      const shaped = magnitude <= knee ? magnitude : knee + (1 - knee) * Math.tanh((magnitude - knee) / (1 - knee));
      curve[index] = Math.sign(x) * shaped;
    }
    return curve;
  }

  const noiseBuffer = makeNoiseBuffer(2.6);
  const wander = makeWanderBuffer(12, 36);

  /* ---------- 출력단 ---------- */

  const input = ctx.createGain();
  const rumbleCut = ctx.createBiquadFilter();
  const airCeiling = ctx.createBiquadFilter();
  const dryGain = ctx.createGain();
  const preDelay = ctx.createDelay(0.08);
  const room = ctx.createConvolver();
  const roomGain = ctx.createGain();
  const safety = ctx.createWaveShaper();
  const master = ctx.createGain();

  rumbleCut.type = 'highpass';
  setValue(rumbleCut.frequency, 120);
  setValue(rumbleCut.Q, 0.62);
  airCeiling.type = 'lowpass';
  setValue(airCeiling.frequency, 13000);
  setValue(airCeiling.Q, 0.5);
  setValue(dryGain.gain, 1);
  setValue(preDelay.delayTime, 0.022);
  room.buffer = makeRoomImpulse();
  setValue(roomGain.gain, ROOM_LEVEL * settings.room);
  safety.curve = makeSafetyCurve();
  setValue(master.gain, MASTER_LEVEL);

  input.connect(rumbleCut);
  rumbleCut.connect(airCeiling);
  airCeiling.connect(dryGain);
  dryGain.connect(safety);
  airCeiling.connect(preDelay);
  preDelay.connect(room);
  room.connect(roomGain);
  roomGain.connect(safety);
  safety.connect(master);
  master.connect(ctx.destination);

  /* ---------- 음별 자료 ---------- */

  function rowFor(note) {
    if (NOTE_TABLE[note.id]) return NOTE_TABLE[note.id];
    let best = null;
    for (const key of Object.keys(NOTE_TABLE)) {
      const row = NOTE_TABLE[key];
      if (!best || Math.abs(Math.log(row.f / note.freq)) < Math.abs(Math.log(best.f / note.freq))) best = row;
    }
    return best || { f: note.freq, n: 1, g: 0, x: note.freq * 2, h: [-12, -22, -30], m: [[note.freq, 42, 0]] };
  }

  // 그 운지의 관이 입김에 답하는 소리(공명마다 잦아드는 사인파의 합). 음마다 한 번 만들어 계속 쓴다.
  function boreFor(note, row, corner) {
    const key = `${note.id}:${Math.round(note.freq)}:${Math.round(corner)}`;
    if (bores.has(key)) return bores.get(key);
    const scale = note.freq / row.f;
    const length = Math.max(64, Math.floor(sampleRate * 0.07));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let sign = 1;
    for (const mode of row.m) {
      const frequency = mode[0] * scale;
      if (frequency >= sampleRate * 0.45) continue;
      const radius = Math.exp((-Math.PI * mode[1]) / sampleRate);
      const theta = (2 * Math.PI * frequency) / sampleRate;
      // 입김(난류)은 높은 쪽으로 갈수록 약하다. 봉우리 높이가 표의 값이 되도록 너비만큼 줄인다.
      const gain = (sign * fromDb(mode[2]) * (1 - radius)) / (1 + Math.pow(frequency / corner, 2));
      sign = -sign;
      const a1 = 2 * radius * Math.cos(theta);
      const a2 = radius * radius;
      // 대역 통과 공명기(직류와 가장 높은 주파수에서 0)의 임펄스 응답
      let y2 = gain;
      let y1 = a1 * y2;
      data[0] += y2;
      data[1] += y1;
      for (let index = 2; index < length; index += 1) {
        const y0 = a1 * y1 - a2 * y2 - (index === 2 ? gain : 0);
        data[index] += y0;
        y2 = y1;
        y1 = y0;
      }
    }
    let energy = 0;
    const fade = Math.floor(length * 0.2);
    for (let index = 0; index < length; index += 1) {
      if (index >= length - fade) data[index] *= (length - index) / fade;
      energy += data[index] * data[index];
    }
    const normalizer = 1 / Math.sqrt(energy || 1);
    for (let index = 0; index < length; index += 1) data[index] *= normalizer;

    const convolver = ctx.createConvolver();
    convolver.normalize = false;
    convolver.buffer = buffer;
    convolver.connect(input);
    bores.set(key, convolver);
    return convolver;
  }

  // 넷째 배음부터 위쪽을 한 파형으로 묶는다. 브라우저가 파형의 최댓값을 1로 맞추므로 원래 최댓값을 함께 돌려준다.
  function makeUpperWave(row, frequency, tilt, amplitudeOf) {
    const count = row.h.length + 2;
    const real = new Float32Array(count);
    const imaginary = new Float32Array(count);
    const phasePattern = [0, 0, 0, 0, 0.9, -1.3, 2.1, -0.6, 1.7, -2.2, 0.4, -1.1];
    let any = false;
    for (let harmonic = 4; harmonic < count; harmonic += 1) {
      if (frequency * harmonic >= sampleRate * 0.42) continue;
      const amplitude = amplitudeOf(harmonic, tilt);
      if (amplitude < 1e-5) continue;
      const phase = phasePattern[harmonic % phasePattern.length];
      real[harmonic] = amplitude * Math.sin(phase);
      imaginary[harmonic] = amplitude * Math.cos(phase);
      any = true;
    }
    if (!any) return null;
    let peak = 0;
    for (let step = 0; step < 512; step += 1) {
      const angle = (2 * Math.PI * step) / 512;
      let value = 0;
      for (let harmonic = 4; harmonic < count; harmonic += 1) {
        value += real[harmonic] * Math.cos(harmonic * angle) + imaginary[harmonic] * Math.sin(harmonic * angle);
      }
      peak = Math.max(peak, Math.abs(value));
    }
    return { wave: ctx.createPeriodicWave(real, imaginary), peak };
  }

  function connectWithPan(node, panValue) {
    if (typeof ctx.createStereoPanner !== 'function') {
      node.connect(input);
      return null;
    }
    const panner = ctx.createStereoPanner();
    setValue(panner.pan, panValue);
    node.connect(panner);
    panner.connect(input);
    return panner;
  }

  function wanderSource(buffer, rate, when) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    setValue(source.playbackRate, rate);
    source.start(when, random() * 11);
    return source;
  }

  function cleanupVoice(voice, end) {
    const delay = Math.max(0, (end - ctx.currentTime + 0.12) * 1000);
    globalThis.setTimeout(() => {
      for (const node of voice.nodes) {
        try {
          node.disconnect();
        } catch {
          // 이미 정리된 노드는 무시한다.
        }
      }
      voices.delete(voice);
    }, delay);
  }

  // 지금 값에서 목표로 부드럽게 다가간다. 예약된 뒤쪽 변화만 지우므로 값이 튀지 않는다.
  function glide(param, target, time, timeConstant) {
    param.cancelScheduledValues(time);
    param.setTargetAtTime(target, time, timeConstant);
  }

  function release(immediate = false) {
    const voice = activeVoice;
    if (!voice || voice.released) return;
    activeVoice = null;
    voice.released = true;

    const now = ctx.currentTime + 0.003;
    const releaseAt = immediate ? now : Math.max(now, voice.startedAt + 0.36);
    const fade = immediate ? 0.01 : voice.fade;
    const end = releaseAt + (immediate ? 0.1 : fade * 9 + 0.12);

    try {
      voice.envelopes.forEach((gain, index) => {
        glide(gain.gain, 0, releaseAt, fade / (1 + 0.28 * index));
      });
      glide(voice.breathEnvelope.gain, 0, releaseAt, immediate ? 0.01 : fade * 1.5);
      glide(voice.transientGain.gain, 0, releaseAt, 0.008);
      if (!immediate) {
        // 입김이 빠지며 음이 조금 내려앉는다.
        for (const detune of voice.detunes) glide(detune, -26, releaseAt, 0.1);
      }
      for (const source of voice.sources) {
        try {
          source.stop(end);
        } catch {
          // 한 번 정지된 AudioScheduledSourceNode는 다시 정지하지 않는다.
        }
      }
    } catch {
      // 브라우저가 종료 중이면 예약 실패를 무시하고 다음 음을 허용한다.
    }
    cleanupVoice(voice, end);
  }

  function play(note, spec) {
    if (!enabled) return null;
    release(true);

    const row = rowFor(note);
    const frequency = note.freq;
    const now = ctx.currentTime + 0.005;
    const attack = clamp(spec.attack || 0.06, 0.02, 0.2);
    // 세게 부는 음일수록 1에 가깝다(저취 ≈ 0.1, 역취 ≈ 1).
    const force = clamp((0.09 - attack) / 0.055, 0, 1);
    const toneStart = now + clamp(attack * 0.22, 0.008, 0.02);
    const level = Math.max(0.02, spec.level || 0.22) * fromDb(row.g) * settings.level;
    const tilt = (spec.brightness || 0) + settings.brightness;
    const airAmount = Math.max(0, spec.air === undefined ? 0.1 : spec.air) * settings.air;
    const chiff = Math.max(0, spec.chiff === undefined ? 1.2 : spec.chiff);
    const vibratoRate = spec.vibratoRate || 4.9;
    const vibratoCents = (spec.vibratoDepth === undefined ? 7 : spec.vibratoDepth) * settings.vibrato;

    const amplitudeOf = (harmonic, extraTilt) => {
      if (harmonic === 1) return 1;
      const base = row.h[harmonic - 2];
      if (base === undefined) return 0;
      return fromDb(base + extraTilt * (harmonic - 1));
    };

    const voiceBus = ctx.createGain();
    const sources = [];
    const nodes = [voiceBus];
    const detunes = [];
    const envelopes = [];
    const fluctuations = [];

    /* --- 기음과 배음: 1, 2, 3배음은 하나씩, 그 위는 한 묶음 --- */
    const upper = makeUpperWave(row, frequency, tilt, amplitudeOf);
    const groups = [
      { harmonic: 1, amplitude: 1, wave: null },
      { harmonic: 2, amplitude: amplitudeOf(2, tilt), wave: null },
      { harmonic: 3, amplitude: amplitudeOf(3, tilt), wave: null },
      { harmonic: 1, amplitude: upper ? upper.peak : 0, wave: upper ? upper.wave : null },
    ];
    const timeConstant = attack / 2.2;
    groups.forEach((group, index) => {
      if (index > 0 && (group.amplitude < 1e-5 || frequency * group.harmonic >= sampleRate * 0.45)) return;
      const oscillator = ctx.createOscillator();
      const fluctuation = ctx.createGain();
      const envelope = ctx.createGain();
      if (group.wave) oscillator.setPeriodicWave(group.wave);
      else oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency * group.harmonic, now);

      // 위쪽 배음일수록 조금 늦게, 조금 천천히 자란다. 세게 부는 음은 처음에 살짝 넘쳤다가 자리 잡는다.
      const start = toneStart + attack * 0.12 * index;
      const rise = timeConstant * (1 + 0.22 * index);
      const sustain = level * group.amplitude;
      const peak = sustain * (1 + Math.max(0, force - 0.4) * (index === 0 ? 0.1 : 0.3));
      startSilent(envelope.gain, now);
      envelope.gain.setTargetAtTime(peak, start, rise);
      envelope.gain.setTargetAtTime(sustain, start + rise * 3.2, 0.16);

      oscillator.connect(fluctuation);
      fluctuation.connect(envelope);
      envelope.connect(voiceBus);
      oscillator.start(now);
      sources.push(oscillator);
      nodes.push(oscillator, fluctuation, envelope);
      detunes.push(oscillator.detune);
      envelopes.push(envelope);
      fluctuations.push({ gain: fluctuation.gain, index });
    });

    /* --- 입김 --- */
    const corner = 2600 + 4200 * force;
    const breathSource = ctx.createBufferSource();
    const breathPulse = ctx.createGain();
    const pulseOscillator = ctx.createOscillator();
    const pulseDepth = ctx.createGain();
    const breathEnvelope = ctx.createGain();
    const hissHighpass = ctx.createBiquadFilter();
    const hissLowpass = ctx.createBiquadFilter();
    const hissGain = ctx.createGain();

    breathSource.buffer = noiseBuffer;
    breathSource.loop = true;
    // 제트가 관 안팎으로 넘나드는 주기에 맞춰 입김의 세기가 흔들린다. 음과 입김이 한 소리로 들리게 한다.
    pulseOscillator.type = 'sine';
    pulseOscillator.frequency.setValueAtTime(frequency, now);
    setValue(pulseDepth.gain, 0.55);
    pulseOscillator.connect(pulseDepth);
    pulseDepth.connect(breathPulse.gain);
    detunes.push(pulseOscillator.detune);

    const toneRms = level / Math.SQRT2;
    const breathSustain = toneRms * airAmount;
    // 음이 시작할 때 입김이 한 번 세게 나갔다 가라앉는다. 빠르고 세게 올리면 고역이 튀므로 조금 천천히, 조금 약하게 올린다.
    const breathBurst = breathSustain * (1 + chiff * 0.5);
    startSilent(breathEnvelope.gain, now);
    breathEnvelope.gain.setTargetAtTime(breathBurst, now, 0.012);
    breathEnvelope.gain.setTargetAtTime(breathSustain, now + 0.014 + attack * 0.25, 0.03 + attack * 0.35);

    hissHighpass.type = 'highpass';
    setValue(hissHighpass.frequency, 2400);
    setValue(hissHighpass.Q, 0.6);
    hissLowpass.type = 'lowpass';
    setValue(hissLowpass.frequency, corner * 1.7);
    setValue(hissLowpass.Q, 0.5);
    setValue(hissGain.gain, 0.3 + 0.2 * force);

    breathSource.connect(breathPulse);
    breathPulse.connect(breathEnvelope);
    breathEnvelope.connect(boreFor(note, row, corner));
    breathEnvelope.connect(hissHighpass);
    hissHighpass.connect(hissLowpass);
    hissLowpass.connect(hissGain);
    hissGain.connect(voiceBus);
    breathSource.start(now, random() * 2.4);
    pulseOscillator.start(now);
    sources.push(breathSource, pulseOscillator);
    nodes.push(breathSource, breathPulse, pulseOscillator, pulseDepth, breathEnvelope, hissHighpass, hissLowpass, hissGain);

    /* --- 시작할 때 잠깐 울리는 이웃 공명 --- */
    const transientOscillator = ctx.createOscillator();
    const transientGain = ctx.createGain();
    transientOscillator.type = 'sine';
    transientOscillator.frequency.setValueAtTime(row.x * (frequency / row.f), now);
    startSilent(transientGain.gain, now);
    transientGain.gain.setTargetAtTime(level * (0.05 + 0.09 * force), toneStart, 0.004);
    transientGain.gain.setTargetAtTime(0, toneStart + 0.012, 0.03 - 0.012 * force);
    transientOscillator.connect(transientGain);
    transientGain.connect(voiceBus);
    transientOscillator.start(now);
    transientOscillator.stop(toneStart + 0.5);
    sources.push(transientOscillator);
    nodes.push(transientOscillator, transientGain);

    /* --- 음높이: 시작할 때 살짝 낮게 들어와 자리 잡는다 --- */
    const scoop = -14 - 10 * force;
    const settle = attack / 2.6;
    for (const detune of detunes) {
      detune.setValueAtTime(scoop, now);
      detune.setTargetAtTime(4 * force, toneStart, settle);
      detune.setTargetAtTime(0, toneStart + settle * 3, 0.07);
    }

    /* --- 요성: 떨림 없이 시작해, 느리게 시작한 떨림이 조금씩 빨라진다 --- */
    const vibrato = ctx.createOscillator();
    const vibratoAmount = ctx.createGain();
    const vibratoPitch = ctx.createGain();
    const vibratoStart = toneStart + 0.95 - 0.2 * force;
    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(vibratoRate * 0.64, now);
    vibrato.frequency.setValueAtTime(vibratoRate * 0.64, vibratoStart);
    vibrato.frequency.linearRampToValueAtTime(vibratoRate, vibratoStart + 2);
    startSilent(vibratoAmount.gain, now);
    vibratoAmount.gain.setValueAtTime(0, vibratoStart);
    vibratoAmount.gain.linearRampToValueAtTime(1, vibratoStart + 1.2);
    setValue(vibratoPitch.gain, vibratoCents);
    vibrato.connect(vibratoAmount);
    vibratoAmount.connect(vibratoPitch);
    vibrato.start(now);
    sources.push(vibrato);
    nodes.push(vibrato, vibratoAmount, vibratoPitch);

    /* --- 사람이 부는 소리의 작은 흔들림 --- */
    const drift = wanderSource(wander, 0.13 + random() * 0.07, now);
    const driftDepth = ctx.createGain();
    const jitter = wanderSource(wander, 0.8 + random() * 0.5, now);
    const jitterDepth = ctx.createGain();
    const vibratoWobble = ctx.createGain();
    setValue(driftDepth.gain, 1.4);
    setValue(jitterDepth.gain, 0.6);
    setValue(vibratoWobble.gain, vibratoRate * 0.06);
    drift.connect(driftDepth);
    jitter.connect(jitterDepth);
    drift.connect(vibratoWobble);
    vibratoWobble.connect(vibrato.frequency);
    for (const detune of detunes) {
      vibratoPitch.connect(detune);
      driftDepth.connect(detune);
      jitterDepth.connect(detune);
    }
    sources.push(drift, jitter);
    nodes.push(drift, driftDepth, jitter, jitterDepth, vibratoWobble);

    // 배음마다 세기가 따로 흔들린다. 위쪽 배음일수록 더 크게 흔들리고, 요성에도 더 크게 반응한다.
    const shimmerDepths = [0.02, 0.05, 0.08, 0.11];
    const vibratoDepths = [0.03, 0.09, 0.14, 0.18];
    for (const fluctuation of fluctuations) {
      const shimmer = wanderSource(wander, 0.75 + random() * 0.6, now);
      const shimmerDepth = ctx.createGain();
      const swell = ctx.createGain();
      setValue(shimmerDepth.gain, shimmerDepths[fluctuation.index]);
      setValue(swell.gain, vibratoDepths[fluctuation.index] * clamp(settings.vibrato, 0, 2));
      shimmer.connect(shimmerDepth);
      shimmerDepth.connect(fluctuation.gain);
      vibratoAmount.connect(swell);
      swell.connect(fluctuation.gain);
      sources.push(shimmer);
      nodes.push(shimmer, shimmerDepth, swell);
    }
    const puff = wanderSource(wander, 0.7 + random() * 0.5, now);
    const puffDepth = ctx.createGain();
    setValue(puffDepth.gain, 0.13);
    puff.connect(puffDepth);
    puffDepth.connect(breathPulse.gain);
    sources.push(puff);
    nodes.push(puff, puffDepth);

    const panner = connectWithPan(voiceBus, row.n > 1 ? 0.02 : -0.02);
    if (panner) nodes.push(panner);

    const voice = {
      sources,
      nodes,
      envelopes,
      detunes,
      breathEnvelope,
      transientGain,
      fade: 0.055 - 0.015 * force,
      startedAt: toneStart,
      released: false,
    };
    voices.add(voice);
    activeVoice = voice;
    return voice;
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    const now = ctx.currentTime;
    if (!enabled) release(true);
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(enabled ? MASTER_LEVEL : 0.0001, now, enabled ? 0.018 : 0.01);
  }

  // 듣는 사람이 고르는 값: air(입김), brightness(밝기, 배음 한 단계에 더하는 dB), vibrato(요성), room(울림), level(크기)
  function configure(next) {
    applySettings(next);
    roomGain.gain.setTargetAtTime(ROOM_LEVEL * settings.room, ctx.currentTime, 0.03);
    return { ...settings };
  }

  function destroy() {
    release(true);
    for (const voice of voices) {
      for (const source of voice.sources) {
        try {
          source.stop();
        } catch {
          // 이미 정지된 소스는 무시한다.
        }
      }
    }
    globalThis.setTimeout(() => {
      try {
        input.disconnect();
        master.disconnect();
        for (const bore of bores.values()) bore.disconnect();
      } catch {
        // 문서가 닫히는 중의 해제 오류는 무시한다.
      }
      bores.clear();
      voices.clear();
    }, 90);
  }

  return {
    version: VERSION,
    play,
    release,
    setEnabled,
    configure,
    destroy,
  };
}
