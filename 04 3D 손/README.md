# 단소 양손 3D (앱용)

단소를 쥔 두 손을 15음의 운지로 움직이는 GLB와, three.js에서 이 손을 움직이는 코드입니다. 배포 앱의 **3D 손** 버튼은 `danso-view.js`로 이 파일들을 엽니다. 빌드할 때 이 폴더의 파일을 `public/3d/`로 옮기고, 앱을 열면 바로 불러와 3D 손을 처음 화면으로 보여 줍니다. 오프라인 단일 파일(`단소_운지법_배우기.html`)에는 들어가지 않습니다.

> **쥐는 자세는 강사 확인 전입니다.** 확인한 답에 따라 자세가 바뀌면 파일 이름은 그대로 두고 GLB만 다시 만듭니다. 앱의 3D 화면에도 이 사실을 적어 둡니다.

| 파일 | 내용 |
|---|---|
| `Danso_Hands_web.glb` | 두 손과 황죽 단소, 동작 17개. 2.8MB, 삼각형 106,604개. meshopt 압축과 WebP 그림을 씁니다 |
| `danso-rig.js` | 계이름이나 지공으로 손가락을 움직이는 코드 |
| `danso-skin.js` | 살결과 그림자를 다듬는 코드. 쓰지 않아도 GLB는 열립니다 |
| `fingerings.json` | 15음의 운지, 율명, 부는 세기, 소리의 높이와 클립 이름 |
| `LICENSES.txt` | 손 모델(Meta MHR, Apache-2.0)과 자료의 사용 허락. GLB를 쓰는 곳에 함께 둡니다 |

블렌더용 파일, 한 손 파일, 악기 파일은 크기가 커서 저장소에 넣지 않았습니다.

## 쓰는 법

three.js r170에서 확인했습니다. 앱은 `three@0.170.0`을 의존성으로 쓰고, 빌드가 `node_modules/three`에서 필요한 파일만 `public/3d/`로 옮깁니다.

```js
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DansoRig } from "./danso-rig.js";
import { dressDanso } from "./danso-skin.js";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.6;
const light = new THREE.DirectionalLight(0xfff1e2, 2.5);
light.position.set(-0.34, 0.25, 0.7);
light.target.position.set(0, -0.184, 0.187);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
light.shadow.bias = -0.0006;
light.shadow.normalBias = 0.0016;
Object.assign(light.shadow.camera, { left: -0.34, right: 0.34, top: 0.34, bottom: -0.34, near: 0.1, far: 1.8 });
scene.add(light, light.target);

// 두 손을 마주 본 자리입니다. 지공 2~5가 잘 보입니다
const camera = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 0.01, 10);
camera.position.set(0, -0.110, 0.789);
camera.lookAt(0, -0.184, 0.187);

const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("Danso_Hands_web.glb");
dressDanso(gltf);                // 2단계 화면과 같은 살결. 불러온 뒤 한 번만 부릅니다
scene.add(gltf.scene);

const rig = new DansoRig(gltf), clock = new THREE.Clock();
rig.play("높은 솔");             // 계이름으로 고르기
rig.play(3);                     // 음 번호(1~15)로 고르기
rig.play("11h00");               // 다섯 자리 운지로 고르기
rig.hole(3, "1");                // 지공 하나만 바꾸기: "1" 막음, "0" 엶, "h" 반막음(3공만)

renderer.setAnimationLoop(() => {
  rig.update(clock.getDelta());
  renderer.render(scene, camera);
});
```

- 솔부터 레까지는 낮은 음과 높은 음의 손 모양이 같습니다. 화면에 음 이름과 부는 세기(`breath`)를 함께 보여 주어야 두 음이 구분됩니다.
- 1번 솔에서 15번 최고 솔까지 차례로 짚는 클립은 `Scale_UpDown`입니다. 클립은 `THREE.AnimationMixer`로 재생하며, 클립과 `DansoRig`는 같은 뼈를 움직이므로 동시에 쓰지 않습니다.
- 단위는 m이고, 원점은 취구 쪽 끝의 관 가운데입니다. 맨 위의 `Danso_Hold45`가 몸과 45도로 든 자세를 만듭니다.

## 운지표를 고칠 때

운지표의 원본은 `02 계이름 운지법 차트/danso_svg_lib.mjs`의 `NOTES`입니다. GLB 안에도 같은 표가 들어 있고, `tests/hands-3d.test.mjs`가 두 표와 `fingerings.json`이 같은지 확인합니다. 운지를 바꾸면 이 테스트가 실패하므로 GLB도 다시 만들어야 합니다.

## 확인한 것과 남은 것

- 막은 지공은 손끝이 모두 덮고, 3공 반막음은 지공의 58%가 열립니다.
- three.js에서 연 손은 처음 계산한 손과 0.11mm 안에서 같습니다. glTF 규격 오류는 없습니다.
- 실제 휴대전화에서의 속도는 아직 재지 못했습니다.
