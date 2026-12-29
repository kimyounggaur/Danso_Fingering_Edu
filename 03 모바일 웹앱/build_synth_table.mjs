/**
 * danso_synth.mjs에 들어가는 음별 음향 표를 만든다.
 *
 *   node "03 모바일 웹앱/build_synth_table.mjs"          표를 화면에 출력
 *   node "03 모바일 웹앱/build_synth_table.mjs" --write  danso_synth.mjs의 표를 새 값으로 바꿈
 *
 * 표의 뜻
 *   f  기준 음높이(Hz). 앱 운지표의 값과 같다.
 *   n  그 음이 울리는 관 공명의 차수(1 = 기음, 2 = 옥타브 위 …)
 *   h  2~8배음의 세기(dB, 기음 = 0)
 *   m  입김이 지나는 관 공명들 [주파수 Hz, 너비 Hz, 세기 dB]
 *   x  소리가 시작될 때 잠깐 섞이는 이웃 공명의 주파수(Hz)
 *   g  음 사이 크기를 고르게 하는 보정(dB)
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DANSO_NOTES,
  cents,
  findResonances,
  jetHarmonics,
  solveBore,
} from './danso_bore_model.mjs';

// 취구: 입술이 덮고 남은 틈의 길이 보정. 15음의 기준 음높이에 가장 잘 맞는 값(0.050 m)을 썼다.
export const MOUTH = Object.freeze({ length: 0.05, loss: 0.08 });
// 취법마다 제트가 흔들리는 크기(제트 폭 기준)와 치우침.
const DRIVE = Object.freeze({ 저취: [1.0, 0.35], 평취: [1.5, 0.5], 역취: [2.0, 0.6] });
const HARMONICS = 8;
const db = (value) => 20 * Math.log10(value);

function playedResonance(resonances, frequency) {
  let best = null;
  resonances.forEach((resonance, index) => {
    const distance = Math.abs(cents(resonance.frequency / frequency));
    if (!best || distance < best.distance) best = { distance, index, resonance };
  });
  return best;
}

// ITU-R BS.1770 K 가중(48 kHz 계수)의 크기 응답. 음 사이 크기를 맞출 때 쓴다.
function kWeightDb(frequency) {
  const response = (b, a) => {
    const w = (2 * Math.PI * frequency) / 48000;
    const re = (c) => c[0] + c[1] * Math.cos(w) + c[2] * Math.cos(2 * w);
    const im = (c) => -c[1] * Math.sin(w) - c[2] * Math.sin(2 * w);
    return Math.hypot(re(b), im(b)) / Math.hypot(re(a), im(a));
  };
  const shelf = response(
    [1.53512485958697, -2.69169618940638, 1.19839281085285],
    [1, -1.69065929318241, 0.73248077421585],
  );
  const highpass = response([1, -2, 1], [1, -1.99004745483398, 0.99007225036621]);
  return db(shelf * highpass);
}

export function buildTable() {
  const raw = DANSO_NOTES.map((note) => {
    const resonances = findResonances(note.holes, MOUTH, { from: 150, to: 9000, step: 2 });
    const played = playedResonance(resonances, note.freq);
    const base = played.resonance.frequency;
    const [amplitude, offset] = DRIVE[note.breath];
    const source = jetHarmonics(amplitude, offset, HARMONICS);
    const reference = source[0] * solveBore(note.holes, base, MOUTH).radiated;
    const harmonics = [];
    for (let k = 2; k <= HARMONICS; k += 1) {
      harmonics.push(db((source[k - 1] * solveBore(note.holes, base * k, MOUTH).radiated) / reference));
    }
    return { note, resonances, played, harmonics };
  });

  // 같은 음역의 평균 경향과 섞고, 모델의 불확실한 깊은 골은 평균에서 6 dB 안으로 묶는다.
  const groupOf = (entry) => (entry.played.index === 0 ? 'low' : 'high');
  const trend = {};
  for (const group of ['low', 'high']) {
    const members = raw.filter((entry) => groupOf(entry) === group);
    trend[group] = Array.from({ length: HARMONICS - 1 }, (_, i) =>
      members.reduce((sum, entry) => sum + entry.harmonics[i], 0) / members.length);
  }

  const table = {};
  for (const entry of raw) {
    const { note, resonances, played } = entry;
    const ratio = note.freq / played.resonance.frequency;
    const base = trend[groupOf(entry)];
    const harmonics = entry.harmonics.map((level, i) => {
      const mixed = 0.6 * level + 0.4 * base[i];
      const clamped = Math.max(base[i] - 6, Math.min(base[i] + 6, mixed));
      // 배음이 기음에 너무 가까워지지 않게 위를 막고(한 배음에 5 dB), -66 dB 아래는 버린다.
      return Math.max(-66, Math.min(clamped, -5 * (i + 1)));
    });

    const strongest = Math.max(...resonances.map((r) => r.radiated));
    const modes = resonances
      .filter((r) => r.frequency * ratio < 8800 && r.q > 4)
      .map((r) => {
        const frequency = r.frequency * ratio;
        const width = Math.max(frequency / r.q, 60);
        return [Math.round(frequency), Math.round(width), Math.round(db(r.radiated / strongest) * 10) / 10];
      });

    // 시작할 때 잠깐 섞이는 공명: 기음 운지는 바로 위 공명, 높은 음역은 바로 아래 공명.
    const neighbour = played.index === 0 ? resonances[1] : resonances[played.index - 1];

    // 크기 보정: 기음과 배음의 K 가중 세기를 더해 음마다 같은 크기가 되게 한다.
    let power = 10 ** (kWeightDb(note.freq) / 10);
    harmonics.forEach((level, i) => {
      power += 10 ** ((level + kWeightDb(note.freq * (i + 2))) / 10);
    });
    const loudness = 10 * Math.log10(power);

    table[note.id] = {
      f: note.freq,
      n: played.index + 1,
      h: harmonics.map((level) => Math.round(level * 10) / 10),
      m: modes,
      x: Math.round(neighbour.frequency * ratio * 10) / 10,
      loudness,
      model: {
        resonance: Math.round(played.resonance.frequency * 10) / 10,
        cents: Math.round(cents(played.resonance.frequency / note.freq) * 10) / 10,
        q: Math.round(played.resonance.q * 10) / 10,
      },
    };
  }

  const average = Object.values(table).reduce((sum, row) => sum + row.loudness, 0) / DANSO_NOTES.length;
  for (const row of Object.values(table)) {
    row.g = Math.round((average - row.loudness) * 10) / 10;
    delete row.loudness;
  }
  return table;
}

export function tableLiteral(table = buildTable()) {
  const lines = Object.entries(table).map(([id, row]) => {
    const modes = row.m.map((mode) => `[${mode.join(',')}]`).join(',');
    return `    ${id}: { f: ${row.f}, n: ${row.n}, g: ${row.g}, x: ${row.x}, h: [${row.h.join(', ')}], m: [${modes}] },`;
  });
  return `{\n${lines.join('\n')}\n  }`;
}

const START = '/* 관 공명 표 시작: build_synth_table.mjs가 만든다. 손으로 고치지 않는다. */';
const END = '/* 관 공명 표 끝 */';

export function embeddedLiteral(source) {
  const from = source.indexOf(START);
  const to = source.indexOf(END);
  if (from < 0 || to < 0) return null;
  return source.slice(from + START.length, to).trim();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const table = buildTable();
  const literal = tableLiteral(table);
  if (process.argv.includes('--write')) {
    const target = new URL('./danso_synth.mjs', import.meta.url);
    const source = fs.readFileSync(target, 'utf8');
    const from = source.indexOf(START);
    const to = source.indexOf(END);
    if (from < 0 || to < 0) throw new Error('danso_synth.mjs에서 표의 시작과 끝 표시를 찾지 못했습니다.');
    const next = `${source.slice(0, from + START.length)}\n  const NOTE_TABLE = ${literal};\n  ${source.slice(to)}`;
    fs.writeFileSync(target, next);
    console.log('danso_synth.mjs의 표를 새로 썼습니다.');
  } else if (process.argv.includes('--report')) {
    console.table(Object.entries(table).map(([id, row]) => ({
      id: Number(id), 기준Hz: row.f, 공명차수: row.n, 모델Hz: row.model.resonance, 차이센트: row.model.cents,
      Q: row.model.q, 보정dB: row.g, 이웃Hz: row.x, 배음dB: row.h.slice(0, 5).join(' '), 공명수: row.m.length,
    })));
  } else {
    console.log(`const NOTE_TABLE = ${literal};`);
  }
}
