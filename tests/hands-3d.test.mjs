import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
