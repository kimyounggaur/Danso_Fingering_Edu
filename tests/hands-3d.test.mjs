import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import { NOTES } from "../02 계이름 운지법 차트/danso_svg_lib.mjs";

const HANDS = new URL("../04 3D 손/", import.meta.url);

async function readGltf(name) {
  const glb = await readFile(new URL(name, HANDS));
  assert.equal(glb.toString("latin1", 0, 4), "glTF");
  assert.equal(glb.readUInt32LE(8), glb.length);
  return JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
}

const fingeringCode = (holes) =>
  holes.map((hole) => (hole === 0.5 ? "h" : hole)).join("");

test("3D hands carry the same 15 fingerings as the chart", async () => {
  const gltf = await readGltf("Danso_Hands_web.glb");
  const { notes } = gltf.scenes[0].extras.danso;
  const data = JSON.parse(
    await readFile(new URL("fingerings.json", HANDS), "utf8"),
  );
  const clips = new Set(gltf.animations.map(({ name }) => name));

  assert.deepEqual(data.notes, notes);
  assert.equal(notes.length, NOTES.length);
  for (const [index, note] of NOTES.entries()) {
    const hand = notes[index];
    assert.equal(hand.id, note.id);
    assert.equal(hand.sol, note.sol);
    assert.equal(hand.hanja, note.yul);
    assert.equal(hand.breath, note.breath);
    assert.equal(hand.freq, note.freq);
    assert.equal(hand.fingering, fingeringCode(note.holes));
    assert.ok(clips.has(hand.clip), `missing clip ${hand.clip}`);
  }
});

const PUBLIC_3D = new URL("../public/3d/", import.meta.url);
const PUBLIC_APP = new URL("../public/danso-app.html", import.meta.url);
const OFFLINE_APP = new URL("../03 모바일 웹앱/단소_운지법_배우기.html", import.meta.url);

test("the built app ships the 3D view and its files beside the page", async () => {
  for (const file of [
    "danso-view.js",
    "danso-rig.js",
    "danso-skin.js",
    "Danso_Hands_web.glb",
    "LICENSES.txt",
    "LICENSE-three.txt",
    "three.module.min.js",
    "addons/controls/OrbitControls.js",
    "addons/environments/RoomEnvironment.js",
    "addons/libs/meshopt_decoder.module.js",
    "addons/loaders/GLTFLoader.js",
    "addons/utils/BufferGeometryUtils.js",
  ]) {
    await access(new URL(file, PUBLIC_3D));
  }
  for (const file of ["danso-view.js", "danso-rig.js", "danso-skin.js", "Danso_Hands_web.glb"]) {
    assert.deepEqual(
      await readFile(new URL(file, PUBLIC_3D)),
      await readFile(new URL(file, HANDS)),
    );
  }
});

test("the public page loads three.js from its own folder; the offline page stays 2D", async () => {
  const page = await readFile(PUBLIC_APP, "utf8");
  assert.ok(
    page.includes(
      '<script type="importmap">{"imports":{"three":"./3d/three.module.min.js","three/addons/":"./3d/addons/"}}</script>',
    ),
  );
  assert.match(page, /id="view3dToggle"/);
  assert.match(page, /import\('\.\/3d\/danso-view\.js'\)/);
  assert.doesNotMatch(page, /(?:src|href)=["']https?:/i);

  const offline = await readFile(OFFLINE_APP, "utf8");
  assert.doesNotMatch(offline, /importmap|view3dToggle|danso-view/);
});

test("the public app opens on the 3D hands; the offline page does not load them", async () => {
  const page = await readFile(PUBLIC_APP, "utf8");
  assert.ok(page.includes("if(typeof showView3d==='function')showView3d();"));
  const offline = await readFile(OFFLINE_APP, "utf8");
  assert.doesNotMatch(offline, /import\('\.\/3d\/danso-view\.js'\)/);
});
