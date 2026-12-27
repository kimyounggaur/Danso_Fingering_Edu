// 단소 양손 3D 화면 (앱용). 앱은 3D 보기를 처음 누를 때에만 이 파일과 GLB를 받는다
//
//   const view = await createDansoView(container, { onProgress });
//   view.play("11h00", true);   // 다섯 자리 운지로 손을 옮긴다. 셋째 인자가 참이면 바로 바꾼다
//   view.setVisible(true);      // 보일 때만 그린다
//
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { DansoRig } from "./danso-rig.js";
import { dressDanso } from "./danso-skin.js";

// 두 손을 마주 본 자리 (README와 같은 값)
const TARGET = new THREE.Vector3(0, -0.184, 0.187);
const HOME = new THREE.Vector3(0, -0.110, 0.789);
const FOV = 20; // 세로 시야 각도(도)

export async function createDansoView(container, { onProgress } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.setAttribute("aria-label", "단소를 쥔 두 손 3D 화면. 끌어서 돌려 볼 수 있습니다");
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
  scene.environmentIntensity = 0.6;

  const light = new THREE.DirectionalLight(0xfff1e2, 2.5);
  light.position.set(-0.34, 0.25, 0.7);
  light.target.position.copy(TARGET);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.0016;
  Object.assign(light.shadow.camera, { left: -0.34, right: 0.34, top: 0.34, bottom: -0.34, near: 0.1, far: 1.8 });
  light.shadow.camera.updateProjectionMatrix();
  scene.add(light, light.target);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 10);
  camera.position.copy(HOME);
  camera.lookAt(TARGET);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 0.3;
  controls.maxDistance = 1.2;
  controls.update();

  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(new URL("./Danso_Hands_web.glb", import.meta.url).href, onProgress);
  dressDanso(gltf); // 2단계 화면과 같은 살결. 불러온 뒤 한 번만 부른다
  scene.add(gltf.scene);

  const rig = new DansoRig(gltf);
  const clock = new THREE.Clock();
  let visible = false;

  // 가로로 좁은 화면에서도 두 손의 폭이 잘리지 않도록 세로 시야를 넓힌다
  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / Math.min(1, aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanHalf));
    camera.updateProjectionMatrix();
  }

  function frame() {
    rig.update(clock.getDelta());
    controls.update();
    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    if (visible) resize();
  });

  return {
    play(code, now = false) {
      return rig.play(code, now);
    },
    setVisible(on) {
      visible = on;
      if (on) {
        resize();
        clock.getDelta();
        renderer.setAnimationLoop(frame);
      } else {
        renderer.setAnimationLoop(null);
      }
    },
  };
}
