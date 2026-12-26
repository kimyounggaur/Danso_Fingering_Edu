// 단소 양손 GLB의 손가락을 지공 다섯 개로 움직이는 도우미 (three.js)
//
//   const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("Danso_Hands_web.glb");
//   const rig = new DansoRig(gltf);
//   rig.play("높은 솔");      // 계이름, 번호(1~15), 다섯 자리 운지("11h00") 가운데 하나
//   rig.hole(3, "h");         // 지공 하나만: "1" 막음, "0" 엶, "h" 반막음(3공만)
//   rig.update(dt);           // 화면을 그릴 때마다 부른다. dt는 초. 움직였으면 참을 돌려준다
//
import { Quaternion } from "three";

const ease = (u) => u * u * (3 - 2 * u), clamp = (x) => Math.min(1, Math.max(0, x));
const GOAL = { 1: [1, 0, 0], 0: [0, 1, 0], h: [0, 0, 1] }; // (막음, 엶, 반막음)의 무게

export class DansoRig {
  constructor(gltf) {
    const data = gltf.scene.userData.danso, find = (name) => gltf.scene.getObjectByName(name), quat = (a) => new Quaternion(...a);
    this.notes = data.notes || []; // 15음: id, name, yul, hanja, fingering, breath, freq, midi, clip
    this.seconds = data.rig.seconds; // 손가락 하나가 다 움직이는 시간
    this.seconds5 = data.rig.seconds5; // 약지로 5공을 막으러 가는 시간
    this.fingers = {};
    for (const [n, f] of Object.entries(data.rig.fingers)) {
      this.fingers[n] = { release: f.release_until, press: f.press_from, joints: Object.entries(f.joints).map(([name, q]) => ({ node: find(name), q: Object.fromEntries(Object.entries(q).map(([k, v]) => [k, quat(v)])) })) };
    }
    this.meshes = []; gltf.scene.traverse((o) => { if (o.morphTargetDictionary) this.meshes.push(o); });
    // 지공마다 지금의 무게(at), 떠난 자리(from), 갈 자리(to), 지나온 정도(t). 처음은 1번 솔(11110)이다
    this.state = {}; for (const n of [1, 2, 3, 4, 5]) { const g = GOAL[n < 5 ? 1 : 0]; this.state[n] = { key: n < 5 ? "1" : "0", at: [...g], from: g, to: g, t: 1 }; }
    this.pose();
  }

  // 계이름("높은 파"), 번호, 다섯 자리 운지로 음을 찾는다
  find(key) { return this.notes.find((n) => n.id === key || n.name === key || n.fingering === key); }

  // 지금 막고 있는(또는 막으러 가는) 모양. 예: "11h00"
  get fingering() { return [1, 2, 3, 4, 5].map((n) => this.state[n].key).join(""); }

  // 고른 음이나 운지로 손가락을 보낸다. now가 참이면 바로 바꾼다
  play(key, now = false) {
    const code = /^[01]{2}[01h][01]{2}$/.test(key) ? key : this.find(key)?.fingering;
    if (!code) throw new Error(`단소 운지표에 없는 음입니다: ${key}`);
    [...code].forEach((c, i) => this.hole(i + 1, c, now)); return code;
  }

  // 지공 하나만 막거나 연다
  hole(n, c, now = false) {
    c = String(c); if (!GOAL[c] || (c === "h" && n !== 3)) throw new Error(`${n}공에 쓸 수 없는 값입니다: ${c}`);
    const s = this.state[n]; if (s.key !== c) { s.key = c; s.from = [...s.at]; s.to = GOAL[c]; s.t = 0; }
    if (now) { s.at = [...GOAL[c]]; s.from = s.to = GOAL[c]; s.t = 1; this.pose(); }
  }

  // 손가락을 든 정도를 직접 정한다(0 막음 ~ 1 엶). 천천히 살펴볼 때 쓴다
  lift(n, x) { const s = this.state[n]; s.at = [1 - x, x, 0]; s.from = s.to = s.at; s.t = 1; s.key = x < 0.5 ? "1" : "0"; this.pose(); }

  update(dt) {
    let moved = false;
    for (const n of [1, 2, 3, 4, 5]) {
      const s = this.state[n]; if (s.t >= 1) continue; moved = true; s.t = Math.min(1, s.t + dt / (n === 5 ? this.seconds5 : this.seconds)); const e = ease(s.t); s.at = s.from.map((a, i) => a + (s.to[i] - a) * e);
    }
    if (moved) this.pose();
    return moved;
  }

  // 지금의 무게를 뼈와 차이 모양에 넣는다
  pose() {
    const mix = (node, parts) => { let x = 0, y = 0, z = 0, w = 0; for (const [q, k] of parts) if (q && k) { x += q.x * k; y += q.y * k; z += q.z * k; w += q.w * k; } node.quaternion.set(x, y, z, w).normalize(); };
    const m = {}, F = this.fingers, at = (n) => this.state[n].at;
    for (const n of [1, 2, 4]) { const [c, o] = at(n), f = F[n]; for (const j of f.joints) mix(j.node, [[j.q.closed, c], [j.q.open, o]]); m[`release${n}`] = clamp(o / f.release); m[`open${n}`] = o; }
    { const [c, o, h] = at(3), f = F[3], touch = 1 - clamp(o / f.release), g = o < 1 ? h / Math.max(1 - o, 1e-9) : 0; for (const j of f.joints) mix(j.node, [[j.q.closed, c], [j.q.open, o], [j.q.half, h]]); m.release3 = 1 - touch * (1 - g); m.open3 = o; m.half3 = h; m.halfpress3 = touch * g; }
    { const u = 2 * at(5)[0], f = F[5]; for (const j of f.joints) mix(j.node, u <= 1 ? [[j.q.rest, 1 - u], [j.q.via, u]] : [[j.q.via, 2 - u], [j.q.closed, u - 1]]); m.via5 = 1 - Math.abs(u - 1); m.close5 = Math.max(0, u - 1); m.press5 = clamp((u - 2 + f.press) / f.press); }
    for (const o of this.meshes) for (const [name, i] of Object.entries(o.morphTargetDictionary)) if (name in m) o.morphTargetInfluences[i] = m[name];
  }
}
