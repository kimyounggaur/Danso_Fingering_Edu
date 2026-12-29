/**
 * 단소 관의 음향 모델 (전달 행렬법).
 *
 * 실측 치수(황죽 단소 평균값)로 운지마다 관의 공명과, 취구에서 낸 소리가
 * 밖으로 나가는 정도를 계산한다. danso_synth.mjs에 들어가는 음별 표
 * (배음 세기, 입김이 지나는 공명)를 이 파일이 만든다.
 *
 * 치수 출처: 박수홍 외, 「국악관악기 품질평가를 위한 음고특성분석」(2011) 표 8,
 * 계면조단소 황죽 평균.
 * 지공과 관 끝의 식: Lefebvre, "Computational Acoustic Methods for the Design of Woodwind
 * Instruments"(McGill 박사논문, 2010) 1.3절에 정리된 식과 대조했다.
 *   - 직렬 길이 보정(열림 tanh, 닫힘 coth): Dubos 외(1999)
 *   - 열린 지공의 안쪽 길이 보정: Dubos 외(1999), 맞춤 부피: Nederveen 외(1998)
 *   - 닫힌 지공: Nederveen 외(1998)
 *   - 관 끝의 방사: Caussé 외(1984), 벽 두께에 따른 길이 보정: Dalmont·Nederveen
 * 대조하지 못한 식: 관 벽의 점성·열 손실 근사(Keefe 1984), 원통 겉면에 난 구멍의 방사 길이
 * (Dalmont 외 2001), 열린 지공의 저항(Keefe 1990). 널리 쓰는 꼴을 그대로 적었다.
 * 배음 생성: Fletcher·Douglas(1980)의 제트 포화 모델(tanh).
 *
 * 실행: node "03 모바일 웹앱/danso_bore_model.mjs"  → 음별 표를 JSON으로 출력
 */

export const DANSO_GEOMETRY = Object.freeze({
  name: '황죽',
  length: 0.39479, // 전체 길이 (m)
  boreDiameter: 0.01325, // 안지름
  outerDiameter: 0.02106, // 바깥지름
  holeDiameter: 0.00613, // 지공 지름
  // 취구 쪽 끝에서 지공 가운데까지. 1공은 뒤(엄지), 2~5공은 앞.
  holes: [0.17997, 0.2084, 0.24356, 0.29987, 0.33633],
});

// 앱 운지표(danso_svg_lib.mjs의 NOTES)와 같은 15음. holes는 1공→5공, 1 막음, 0 엶, 0.5 반막음.
export const DANSO_NOTES = Object.freeze([
  { id: 1, sol: '솔', breath: '저취', freq: 415.3, holes: [1, 1, 1, 1, 0] },
  { id: 2, sol: '라', breath: '저취', freq: 466.16, holes: [1, 1, 1, 0, 0] },
  { id: 3, sol: '시', breath: '저취', freq: 523.25, holes: [1, 1, 0.5, 0, 0] },
  { id: 4, sol: '도', breath: '저취', freq: 554.37, holes: [1, 1, 0, 0, 0] },
  { id: 5, sol: '레', breath: '저취', freq: 622.25, holes: [1, 0, 0, 0, 0] },
  { id: 6, sol: '미', breath: '저취', freq: 698.46, holes: [0, 0, 0, 0, 0] },
  { id: 7, sol: '파', breath: '평취', freq: 739.99, holes: [1, 1, 1, 1, 1] },
  { id: 8, sol: '높은 솔', breath: '역취', freq: 830.61, holes: [1, 1, 1, 1, 0] },
  { id: 9, sol: '높은 라', breath: '역취', freq: 932.33, holes: [1, 1, 1, 0, 0] },
  { id: 10, sol: '높은 시', breath: '역취', freq: 1046.5, holes: [1, 1, 0.5, 0, 0] },
  { id: 11, sol: '높은 도', breath: '역취', freq: 1108.73, holes: [1, 1, 0, 0, 0] },
  { id: 12, sol: '높은 레', breath: '역취', freq: 1244.51, holes: [1, 0, 0, 0, 0] },
  { id: 13, sol: '높은 미', breath: '역취', freq: 1396.91, holes: [1, 0, 1, 0, 0] },
  { id: 14, sol: '높은 파', breath: '역취', freq: 1479.98, holes: [0, 1, 1, 0, 0] },
  { id: 15, sol: '최고 솔', breath: '역취', freq: 1661.22, holes: [1, 1, 0, 1, 0] },
]);

// 연주 중 관 속 공기(입김으로 데워진 상태, 약 26도)
const AIR = Object.freeze({ c: 346.7, rho: 1.18, eta: 1.846e-5 });

/* ---------- 복소수 ---------- */
const cx = (re, im = 0) => [re, im];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const scale = (a, s) => [a[0] * s, a[1] * s];
const div = (a, b) => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const abs = (a) => Math.hypot(a[0], a[1]);
const cosh = (a) => [Math.cosh(a[0]) * Math.cos(a[1]), Math.sinh(a[0]) * Math.sin(a[1])];
const sinh = (a) => [Math.sinh(a[0]) * Math.cos(a[1]), Math.cosh(a[0]) * Math.sin(a[1])];
const ONE = cx(1);
const ZERO = cx(0);

// 2×2 행렬 [A, B, C, D]
const matMul = (m, n) => [
  add(mul(m[0], n[0]), mul(m[1], n[2])),
  add(mul(m[0], n[1]), mul(m[1], n[3])),
  add(mul(m[2], n[0]), mul(m[3], n[2])),
  add(mul(m[2], n[1]), mul(m[3], n[3])),
];

/* ---------- 관의 요소 ---------- */
function cylinder(length, radius, omega) {
  const area = Math.PI * radius * radius;
  const rv = radius * Math.sqrt((AIR.rho * omega) / AIR.eta);
  const k = omega / AIR.c;
  const gamma = cx(k * (1.045 / rv), k * (1 + 1.045 / rv));
  const zc = scale(cx(1 + 0.369 / rv, -0.369 / rv), (AIR.rho * AIR.c) / area);
  const gl = scale(gamma, length);
  const ch = cosh(gl);
  const sh = sinh(gl);
  return [ch, mul(zc, sh), div(sh, zc), ch];
}

function toneHole(state, geometry, omega) {
  const a = geometry.boreDiameter / 2;
  const fullRadius = geometry.holeDiameter / 2;
  const wall = (geometry.outerDiameter - geometry.boreDiameter) / 2;
  const k = omega / AIR.c;
  // 반막음: 열린 넓이만큼 작은 구멍으로 본다(열린 비율 55%).
  const openFraction = state === 0.5 ? 0.55 : 1;
  const b = fullRadius * Math.sqrt(openFraction);
  const delta = b / a;
  // 아래 임피던스는 모두 지공의 특성 임피던스(z0) 기준이다.
  const z0 = (AIR.rho * AIR.c) / (Math.PI * b * b);
  const open = state !== 1;

  // 직렬 길이 보정. 관의 특성 임피던스 기준으로는 -bδ²/(…), 지공 기준으로는 δ²를 한 번 더 곱한다.
  const hyperbolic = Math.tanh((1.84 * wall) / b);
  const seriesDenominator = 1.78 * (open ? hyperbolic : 1 / hyperbolic) + 0.94 + 0.54 * delta + 0.285 * delta * delta;
  const seriesInBore = (-b * delta * delta) / seriesDenominator;
  const za = cx(0, z0 * k * seriesInBore * delta * delta);

  // 벽 두께에 맞춤 부피를 더한 높이, 안쪽 길이 보정
  const height = wall + (b / 8) * delta * (1 + 0.207 * delta ** 3);
  const inner = b * (0.82 - 0.193 * delta - 1.09 * delta ** 2 + 1.27 * delta ** 3 - 0.71 * delta ** 4) - seriesInBore / 4;

  let zs;
  if (open) {
    // 원통 겉면(반지름 a + 벽)에 난 구멍의 방사 길이: 테 없는 관(0.6133b)과 평판에 난 구멍(0.8216b) 사이
    const radiation = b * (0.8216 - 0.47 * (b / (a + wall)) ** 0.8);
    const rv = b * Math.sqrt((AIR.rho * omega) / AIR.eta);
    const boundary = Math.sqrt((2 * AIR.eta) / (AIR.rho * omega));
    const resistance = 0.25 * (k * b) ** 2 + (1.045 / rv) * k * wall + 0.25 * k * boundary * Math.log((2 * b) / 0.0005);
    zs = scale(cx(resistance, k * inner + Math.tan(k * (height + radiation))), z0);
  } else {
    zs = cx(0, z0 * (k * inner - 1 / Math.tan(k * height)));
  }
  const half = [ONE, scale(za, 0.5), ZERO, ONE];
  const shunt = [ONE, ZERO, div(ONE, zs), ONE];
  return { matrix: matMul(matMul(half, shunt), half), zs, open };
}

function footRadiation(radius, outerRadius, omega) {
  const ka = (omega / AIR.c) * radius;
  const zc = (AIR.rho * AIR.c) / (Math.PI * radius * radius);
  const lnka = Math.log(ka);
  // 관 끝의 길이 보정은 벽이 두꺼울수록 길다(테 없는 관 0.6133a, 무한 평판 0.8216a 사이).
  const thin = radius / outerRadius;
  const endCorrection = 0.8216 + thin * (0.6133 - 0.8216) + 0.057 * thin * (1 - thin ** 5);
  const re = ka ** 2 / 4 + 0.0127 * ka ** 4 + 0.082 * ka ** 4 * lnka - 0.023 * ka ** 6;
  const im = endCorrection * ka - 0.036 * ka ** 3 + 0.034 * ka ** 3 * lnka - 0.0187 * ka ** 5;
  return scale(cx(Math.max(re, 1e-9), im), zc);
}

/**
 * 한 주파수에서 관을 푼다.
 * 돌려주는 값: zTotal(취구에서 본 관 + 입술 쪽 임피던스), radiated(단위 구동 압력당 밖으로 나가는 소리 세기)
 */
export function solveBore(holes, frequency, mouth, geometry = DANSO_GEOMETRY) {
  const omega = 2 * Math.PI * frequency;
  const radius = geometry.boreDiameter / 2;
  const area = Math.PI * radius * radius;
  const elements = [];
  let position = 0;
  geometry.holes.forEach((holePosition, index) => {
    elements.push({ matrix: cylinder(holePosition - position, radius, omega) });
    elements.push(toneHole(holes[index], geometry, omega));
    position = holePosition;
  });
  elements.push({ matrix: cylinder(geometry.length - position, radius, omega) });

  // 끝에서 취구 쪽으로 거슬러 올라가며 각 자리의 임피던스를 구한다.
  const zLoad = footRadiation(radius, geometry.outerDiameter / 2, omega);
  const impedances = new Array(elements.length + 1);
  impedances[elements.length] = zLoad;
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const [A, B, C, D] = elements[index].matrix;
    const z = impedances[index + 1];
    impedances[index] = div(add(mul(A, z), B), add(mul(C, z), D));
  }
  const zPipe = impedances[0];
  // 입술이 덮고 남은 취구 틈: 공기 덩어리의 관성(길이 보정)과 손실.
  const zc = (AIR.rho * AIR.c) / area;
  const zMouth = cx(zc * mouth.loss, (omega * AIR.rho * mouth.length) / area);
  const zTotal = add(zPipe, zMouth);

  // 단위 구동 압력으로 흐름을 내려보내며 밖으로 새는 흐름을 모은다.
  let pressure = div(zPipe, zTotal);
  let flow = div(ONE, zTotal);
  let leak = abs(flow) ** 2; // 취구 틈으로 나가는 흐름
  for (const element of elements) {
    const [A, B, C, D] = element.matrix;
    // [p_in, u_in] = M [p_out, u_out] → 역행렬(det = 1)
    const pOut = add(mul(D, pressure), scale(mul(B, flow), -1));
    const uOut = add(scale(mul(C, pressure), -1), mul(A, flow));
    if (element.open) leak += abs(add(flow, scale(uOut, -1))) ** 2;
    pressure = pOut;
    flow = uOut;
  }
  leak += abs(flow) ** 2; // 관 끝
  return { zTotal, radiated: omega * Math.sqrt(leak) };
}

/** 공명(취구에서 본 임피던스의 극소)을 찾는다. */
export function findResonances(holes, mouth, { from = 150, to = 9000, step = 1 } = {}) {
  const frequencies = [];
  const magnitudes = [];
  for (let f = from; f <= to; f += step) {
    frequencies.push(f);
    magnitudes.push(abs(solveBore(holes, f, mouth).zTotal));
  }
  const admittance = (f) => 1 / abs(solveBore(holes, f, mouth).zTotal);
  const resonances = [];
  for (let i = 1; i < magnitudes.length - 1; i += 1) {
    if (!(magnitudes[i] < magnitudes[i - 1] && magnitudes[i] <= magnitudes[i + 1])) continue;
    // 황금 분할로 극소를 다듬는다.
    let lo = frequencies[i - 1];
    let hi = frequencies[i + 1];
    for (let iteration = 0; iteration < 40; iteration += 1) {
      const m1 = lo + (hi - lo) * 0.382;
      const m2 = lo + (hi - lo) * 0.618;
      if (admittance(m1) > admittance(m2)) hi = m2;
      else lo = m1;
    }
    const f0 = (lo + hi) / 2;
    const peak = admittance(f0);
    // 반값 너비로 Q를 잰다.
    const target = peak / Math.SQRT2;
    const edge = (direction) => {
      let near = f0;
      let far = f0 + direction * 2;
      while (admittance(far) > target && Math.abs(far - f0) < f0 * 0.5) far += direction * 2;
      for (let iteration = 0; iteration < 30; iteration += 1) {
        const mid = (near + far) / 2;
        if (admittance(mid) > target) near = mid;
        else far = mid;
      }
      return (near + far) / 2;
    };
    const width = edge(1) - edge(-1);
    resonances.push({ frequency: f0, q: f0 / width, radiated: solveBore(holes, f0, mouth).radiated });
  }
  return resonances;
}

/** 제트가 포화하며 만드는 배음(tanh 모델)의 푸리에 계수. amplitude는 제트 폭에 대한 흔들림 크기. */
export function jetHarmonics(amplitude, offset, count) {
  const samples = 4096;
  const real = new Float64Array(count + 1);
  const imaginary = new Float64Array(count + 1);
  for (let n = 0; n < samples; n += 1) {
    const theta = (2 * Math.PI * n) / samples;
    const value = Math.tanh(amplitude * Math.sin(theta) - offset);
    for (let harmonic = 1; harmonic <= count; harmonic += 1) {
      real[harmonic] += value * Math.cos(harmonic * theta);
      imaginary[harmonic] += value * Math.sin(harmonic * theta);
    }
  }
  const result = [];
  for (let harmonic = 1; harmonic <= count; harmonic += 1) {
    // 구동 압력은 흐름의 시간 미분에 비례한다 → 차수를 곱한다.
    result.push((harmonic * Math.hypot(real[harmonic], imaginary[harmonic]) * 2) / samples);
  }
  return result;
}

export const cents = (ratio) => 1200 * Math.log2(ratio);
