import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  createDansoSynth,
  DANSO_SYNTH_VERSION,
} from "../03 모바일 웹앱/danso_synth.mjs";
import {
  buildTable,
  embeddedLiteral,
  tableLiteral,
} from "../03 모바일 웹앱/build_synth_table.mjs";
import { DANSO_NOTES } from "../03 모바일 웹앱/danso_bore_model.mjs";
import { NOTES } from "../02 계이름 운지법 차트/danso_svg_lib.mjs";

const SYNTH_SOURCE = fs.readFileSync(
  new URL("../03 모바일 웹앱/danso_synth.mjs", import.meta.url),
  "utf8",
);

class FakeAudioParam {
  constructor(name, value = 0) {
    this.name = name;
    this.value = value;
    this.events = [];
    this.inputs = [];
  }

  record(method, args) {
    this.events.push({ method, args: [...args] });
    if (method !== "cancelScheduledValues" && method !== "cancelAndHoldAtTime") {
      this.value = args[0];
    }
    return this;
  }

  setValueAtTime(...args) {
    return this.record("setValueAtTime", args);
  }

  linearRampToValueAtTime(...args) {
    return this.record("linearRampToValueAtTime", args);
  }

  exponentialRampToValueAtTime(...args) {
    return this.record("exponentialRampToValueAtTime", args);
  }

  cancelScheduledValues(...args) {
    return this.record("cancelScheduledValues", args);
  }

  cancelAndHoldAtTime(...args) {
    return this.record("cancelAndHoldAtTime", args);
  }

  setTargetAtTime(...args) {
    return this.record("setTargetAtTime", args);
  }
}

class FakeAudioNode {
  constructor(context, kind) {
    this.context = context;
    this.kind = kind;
    this.connections = [];
    this.disconnectCount = 0;
    context.nodes.push(this);
  }

  connect(target) {
    this.connections.push(target);
    if (target instanceof FakeAudioParam) target.inputs.push(this);
    return target;
  }

  disconnect() {
    this.disconnectCount += 1;
  }
}

class FakeAudioBuffer {
  constructor(numberOfChannels, length, sampleRate) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.channels = Array.from(
      { length: numberOfChannels },
      () => new Float32Array(length),
    );
  }

  getChannelData(channel) {
    return this.channels[channel];
  }
}

class FakeAudioContext {
  constructor({ sampleRate = 48_000, currentTime = 1.25 } = {}) {
    this.sampleRate = sampleRate;
    this.currentTime = currentTime;
    this.destination = { kind: "destination" };
    this.nodes = [];
    this.buffers = [];
    this.periodicWaves = [];
  }

  node(kind, properties = {}) {
    return Object.assign(new FakeAudioNode(this, kind), properties);
  }

  param(name, value = 0) {
    return new FakeAudioParam(name, value);
  }

  createBuffer(numberOfChannels, length, sampleRate) {
    const buffer = new FakeAudioBuffer(numberOfChannels, length, sampleRate);
    this.buffers.push(buffer);
    return buffer;
  }

  createGain() {
    return this.node("gain", { gain: this.param("gain", 1) });
  }

  createBiquadFilter() {
    return this.node("biquad-filter", {
      type: "lowpass",
      frequency: this.param("frequency", 350),
      Q: this.param("Q", 1),
      gain: this.param("gain", 0),
    });
  }

  createDelay(maxDelayTime) {
    return this.node("delay", {
      maxDelayTime,
      delayTime: this.param("delayTime", 0),
    });
  }

  createConvolver() {
    return this.node("convolver", { buffer: null, normalize: true });
  }

  createPeriodicWave(real, imaginary, options) {
    const wave = { real, imaginary, options };
    this.periodicWaves.push(wave);
    return wave;
  }

  createStereoPanner() {
    return this.node("stereo-panner", { pan: this.param("pan", 0) });
  }

  createOscillator() {
    const node = this.node("oscillator", {
      type: "sine",
      frequency: this.param("frequency", 440),
      detune: this.param("detune", 0),
      periodicWave: null,
      starts: [],
      stops: [],
    });
    node.setPeriodicWave = (wave) => {
      node.periodicWave = wave;
    };
    node.start = (...args) => node.starts.push(args);
    node.stop = (...args) => node.stops.push(args);
    return node;
  }

  createWaveShaper() {
    return this.node("wave-shaper", {
      curve: null,
      oversample: "none",
    });
  }

  createBufferSource() {
    const node = this.node("buffer-source", {
      buffer: null,
      loop: false,
      playbackRate: this.param("playbackRate", 1),
      starts: [],
      stops: [],
    });
    node.start = (...args) => node.starts.push(args);
    node.stop = (...args) => node.stops.push(args);
    return node;
  }
}

function nodesOf(context, kind) {
  return context.nodes.filter((node) => node.kind === kind);
}

function eventMethods(param) {
  return param.events.map((event) => event.method);
}

function rms(samples) {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / samples.length);
}

function runScheduledCallbacksImmediately(t) {
  t.mock.method(globalThis, "setTimeout", (callback) => {
    callback();
    return 0;
  });
}

const LOW_NOTE = { id: 1, freq: 415.3 };
const HIGH_NOTE = { id: 8, freq: 830.61 };
const SPEC = {
  attack: 0.055,
  level: 0.274,
  air: 0.05,
  brightness: 0,
  chiff: 1.3,
  vibratoRate: 4.9,
  vibratoDepth: 7.5,
};

test("constructs the dry/room output chain and the shared buffers", () => {
  const context = new FakeAudioContext();
  const synth = createDansoSynth(context);

  assert.equal(synth.version, DANSO_SYNTH_VERSION);
  assert.deepEqual(
    Object.keys(synth).sort(),
    ["configure", "destroy", "play", "release", "setEnabled", "version"],
  );

  assert.equal(nodesOf(context, "gain").length, 4);
  assert.equal(nodesOf(context, "delay").length, 1);
  assert.equal(nodesOf(context, "convolver").length, 1);
  assert.equal(nodesOf(context, "wave-shaper").length, 1);

  const [rumbleCut, airCeiling] = nodesOf(context, "biquad-filter");
  assert.equal(rumbleCut.type, "highpass");
  assert.equal(rumbleCut.frequency.value, 120);
  assert.equal(airCeiling.type, "lowpass");
  assert.equal(airCeiling.frequency.value, 13_000);

  const [delay] = nodesOf(context, "delay");
  assert.equal(delay.maxDelayTime, 0.08);
  assert.equal(delay.delayTime.value, 0.022);

  // 평소 크기에서는 소리를 바꾸지 않고, 넘칠 때만 눌러 준다.
  const [safety] = nodesOf(context, "wave-shaper");
  assert.equal(safety.curve.length, 2_049);
  assert.ok(Math.abs(safety.curve[1_024]) < 1e-6);
  assert.ok(Math.abs(safety.curve[1_024 + 512] - 0.5) < 1e-6);
  assert.ok(safety.curve[2_048] < 1 && safety.curve[2_048] > 0.85);

  const master = nodesOf(context, "gain").find(
    (node) => node.gain.value === 0.9,
  );
  assert.ok(master, "master gain should be initialized");
  assert.ok(master.connections.includes(context.destination));
  assert.ok(safety.connections.includes(master));

  assert.equal(context.buffers.length, 3);
  const [breathNoise, wander, roomImpulse] = context.buffers;
  assert.equal(breathNoise.numberOfChannels, 1);
  assert.equal(breathNoise.length, 124_800);
  assert.ok(Math.abs(rms(breathNoise.getChannelData(0)) - 1) < 0.02);

  // 느린 흔들림 곡선은 낮은 표본화율로 만들고, 끝과 처음이 이어져야 한다.
  assert.equal(wander.sampleRate, 8_000);
  assert.equal(wander.length, 96_000);
  const curve = wander.getChannelData(0);
  assert.ok(Math.abs(rms(curve) - 1) < 0.1);
  let largestStep = 0;
  for (let index = 1; index < curve.length; index += 1) {
    largestStep = Math.max(largestStep, Math.abs(curve[index] - curve[index - 1]));
  }
  assert.ok(Math.abs(curve[0] - curve.at(-1)) <= largestStep);

  assert.equal(roomImpulse.numberOfChannels, 2);
  assert.equal(roomImpulse.length, 60_000);
  const right = roomImpulse.getChannelData(1);
  assert.ok(rms(right.subarray(0, 9_600)) > rms(right.subarray(48_000)) * 10);
});

test("builds a voice from separate harmonics, breath and the bore resonance", () => {
  const context = new FakeAudioContext();
  const synth = createDansoSynth(context);
  const input = nodesOf(context, "gain")[0];

  const voice = synth.play(LOW_NOTE, SPEC);
  assert.ok(voice);

  // 기음, 2배음, 3배음, 위쪽 묶음 + 입김 주기 + 시작 공명 + 요성
  const oscillators = nodesOf(context, "oscillator");
  assert.equal(oscillators.length, 7);
  assert.ok(oscillators.every((oscillator) => oscillator.starts.length === 1));
  assert.equal(oscillators[0].frequency.events[0].args[0], LOW_NOTE.freq);
  assert.equal(oscillators[1].frequency.events[0].args[0], LOW_NOTE.freq * 2);
  assert.equal(oscillators[2].frequency.events[0].args[0], LOW_NOTE.freq * 3);
  assert.equal(oscillators[3].frequency.events[0].args[0], LOW_NOTE.freq);
  assert.ok(oscillators[3].periodicWave, "upper harmonics use one periodic wave");
  assert.equal(context.periodicWaves.length, 1);
  assert.equal(context.periodicWaves[0].real[1], 0);
  assert.equal(context.periodicWaves[0].real[3], 0);

  // 입김 + 흔들림 곡선 7개(음높이 2, 배음 4, 입김 1)
  assert.equal(nodesOf(context, "buffer-source").length, 8);
  assert.equal(voice.sources.length, 15);
  assert.equal(voice.envelopes.length, 4);

  // 소리가 켜지기 전에는 값이 0이어야 한 샘플도 새지 않는다.
  for (const envelope of [...voice.envelopes, voice.breathEnvelope, voice.transientGain]) {
    assert.deepEqual(eventMethods(envelope.gain).slice(0, 3), [
      "setValueAtTime",
      "setTargetAtTime",
      "setTargetAtTime",
    ]);
    assert.equal(envelope.gain.events[0].args[0], 0);
    assert.ok(
      !eventMethods(envelope.gain).some((method) => method.includes("Ramp")),
      "envelopes use setTargetAtTime only",
    );
  }

  // 위쪽 배음일수록 늦게 시작하고 작다.
  const starts = voice.envelopes.map((envelope) => envelope.gain.events[1].args[1]);
  const levels = voice.envelopes.map((envelope) => envelope.gain.events[2].args[0]);
  assert.deepEqual([...starts].sort((a, b) => a - b), starts);
  assert.ok(levels[0] > levels[1] && levels[1] > levels[2]);

  // 음높이를 흔드는 신호는 모든 배음에 똑같이 들어간다.
  assert.equal(voice.detunes.length, 5);
  for (const detune of voice.detunes) assert.equal(detune.inputs.length, 3);

  // 그 운지의 관 공명: 한 번 만들어 계속 쓴다.
  const convolvers = nodesOf(context, "convolver");
  assert.equal(convolvers.length, 2);
  const bore = convolvers[1];
  assert.equal(bore.normalize, false);
  assert.equal(bore.buffer.numberOfChannels, 1);
  const response = bore.buffer.getChannelData(0);
  let energy = 0;
  for (const sample of response) energy += sample * sample;
  assert.ok(Math.abs(energy - 1) < 1e-3, "bore response has unit energy");
  assert.ok(bore.connections.includes(input));
  assert.ok(voice.breathEnvelope.connections.includes(bore));

  synth.play(LOW_NOTE, SPEC);
  assert.equal(nodesOf(context, "convolver").length, 2);
  synth.play(HIGH_NOTE, SPEC);
  assert.equal(nodesOf(context, "convolver").length, 3);
  assert.equal(nodesOf(context, "stereo-panner").at(-1).pan.value, 0.02);
});

test("release glides from the current value, so the note never cuts off", (t) => {
  runScheduledCallbacksImmediately(t);
  const context = new FakeAudioContext();
  const synth = createDansoSynth(context);
  const voice = synth.play(HIGH_NOTE, SPEC);
  context.currentTime += 1;

  assert.doesNotThrow(() => synth.release());
  for (const envelope of [...voice.envelopes, voice.breathEnvelope]) {
    const [cancel, glide] = envelope.gain.events.slice(-2);
    assert.equal(cancel.method, "cancelScheduledValues");
    assert.equal(glide.method, "setTargetAtTime");
    assert.equal(glide.args[0], 0);
    assert.equal(glide.args[1], cancel.args[0]);
    assert.ok(glide.args[1] >= context.currentTime);
    assert.ok(glide.args[2] >= 0.02 && glide.args[2] <= 0.09);
    // cancelAndHoldAtTime 뒤의 exponentialRamp는 Chrome에서 값이 바로 0으로 떨어진다(2.0.0의 결함).
    assert.ok(!eventMethods(envelope.gain).includes("cancelAndHoldAtTime"));
    assert.ok(!eventMethods(envelope.gain).includes("exponentialRampToValueAtTime"));
  }
  // 입김이 빠지며 음이 조금 내려앉는다.
  for (const detune of voice.detunes) {
    assert.deepEqual(detune.events.at(-1).args.slice(0, 1), [-26]);
  }
  assert.ok(voice.sources.every((source) => source.stops.length >= 1));
  assert.ok(voice.nodes.every((node) => node.disconnectCount === 1));

  // 다음 음을 바로 누르면 앞 음은 빠르게 잦아든다.
  const first = synth.play(LOW_NOTE, SPEC);
  synth.play(HIGH_NOTE, SPEC);
  assert.equal(first.envelopes[0].gain.events.at(-1).args[2], 0.01);
});

test("toggles, reconfigures and destroys", (t) => {
  runScheduledCallbacksImmediately(t);
  const context = new FakeAudioContext();
  const synth = createDansoSynth(context);
  const master = nodesOf(context, "gain").find(
    (node) => node.gain.value === 0.9,
  );
  const roomGain = nodesOf(context, "gain")[2];
  assert.equal(roomGain.gain.value, 0.12);

  const voice = synth.play(LOW_NOTE, SPEC);
  synth.setEnabled(false);
  assert.ok(voice.sources.every((source) => source.stops.length >= 1));
  assert.equal(synth.play(HIGH_NOTE, SPEC), null);
  assert.deepEqual(master.gain.events.at(-1), {
    method: "setTargetAtTime",
    args: [0.0001, context.currentTime, 0.01],
  });
  synth.setEnabled(true);

  // 듣는 사람이 고르는 값: 입김을 0으로 하면 입김의 목표값이 0이 된다.
  assert.deepEqual(synth.configure({ air: 0, room: 2 }), {
    air: 0,
    brightness: 0,
    vibrato: 1,
    room: 2,
    level: 1,
  });
  assert.equal(roomGain.gain.events.at(-1).args[0], 0.24);
  const quiet = synth.play(HIGH_NOTE, SPEC);
  assert.ok(quiet);
  assert.ok(
    quiet.breathEnvelope.gain.events
      .filter((event) => event.method === "setTargetAtTime")
      .every((event) => event.args[0] === 0),
  );

  assert.doesNotThrow(() => synth.destroy());
  assert.equal(master.disconnectCount, 1);
  assert.ok(nodesOf(context, "convolver").slice(1).every((bore) => bore.disconnectCount === 1));
});

test("falls back cleanly when StereoPannerNode is unavailable", (t) => {
  runScheduledCallbacksImmediately(t);
  const context = new FakeAudioContext();
  context.createStereoPanner = undefined;
  const synth = createDansoSynth(context);

  const voice = synth.play(LOW_NOTE, SPEC);
  assert.ok(voice);
  assert.equal(nodesOf(context, "stereo-panner").length, 0);
  assert.equal(voice.nodes[0].connections.at(-1).kind, "gain");
  assert.doesNotThrow(() => synth.destroy());
});

test("plays notes outside the table from the nearest fingering", () => {
  const context = new FakeAudioContext({ sampleRate: 44_100 });
  const synth = createDansoSynth(context);
  const voice = synth.play({ id: 99, freq: 440 }, {});
  assert.ok(voice);
  assert.equal(nodesOf(context, "oscillator")[0].frequency.events[0].args[0], 440);
});

test("factory is self-contained and stringifiable for standalone embedding", () => {
  const source = createDansoSynth.toString();
  assert.doesNotMatch(source, /\bDANSO_SYNTH_VERSION\b/);

  const embeddedFactory = vm.runInNewContext(`(${source})`, {
    setTimeout(callback) {
      callback();
      return 0;
    },
  });
  const context = new FakeAudioContext();
  const synth = embeddedFactory(context);

  assert.equal(synth.version, DANSO_SYNTH_VERSION);
  assert.ok(synth.play(HIGH_NOTE, SPEC));
  assert.doesNotThrow(() => synth.release(true));
  assert.doesNotThrow(() => synth.destroy());
});

test("the embedded acoustic table is the one the bore model produces", () => {
  assert.equal(
    embeddedLiteral(SYNTH_SOURCE),
    `const NOTE_TABLE = ${tableLiteral(buildTable())};`,
    "run: node \"03 모바일 웹앱/build_synth_table.mjs\" --write",
  );
});

test("the bore model uses the app's fingerings and finds each note's register", () => {
  assert.equal(DANSO_NOTES.length, NOTES.length);
  NOTES.forEach((note, index) => {
    assert.equal(DANSO_NOTES[index].id, note.id);
    assert.equal(DANSO_NOTES[index].freq, note.freq);
    assert.equal(DANSO_NOTES[index].breath, note.breath);
    assert.deepEqual(DANSO_NOTES[index].holes, note.holes);
  });

  const table = buildTable();
  // 기음 6개, 둘째 공명 6개(파와 높은 솔~레), 셋째 공명 2개(높은 미·파), 넷째 공명 1개(최고 솔)
  assert.deepEqual(
    NOTES.map((note) => table[note.id].n),
    [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 4],
  );
  for (const note of NOTES) {
    const row = table[note.id];
    // 실측 치수만으로 계산한 공명이 기준 음높이에서 반음 안에 든다.
    assert.ok(Math.abs(row.model.cents) < 100, `${note.id}: ${row.model.cents} cents`);
    if (row.n === 1) assert.ok(Math.abs(row.model.cents) < 45, `${note.id}: ${row.model.cents} cents`);
    assert.equal(row.h.length, 7);
    assert.ok(row.h.every((level) => level <= -5 && level >= -66));
    assert.ok(row.m.length >= 12);
    assert.ok(Math.abs(row.g) < 2);
    // 입김이 지나는 공명 가운데 하나는 연주하는 음높이에 있다.
    assert.ok(row.m.some((mode) => Math.abs(mode[0] - note.freq) <= 1));
  }
});
