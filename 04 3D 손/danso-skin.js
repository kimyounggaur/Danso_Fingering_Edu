// 단소 양손 GLB에 2단계 화면과 같은 살결을 입힌다 (three.js r152 이상, WebGL2). 안 써도 GLB는 그대로 보인다
//
//   dressDanso(gltf);          // GLB를 불러온 뒤 한 번
//
// 살 속으로 번지는 빛은 붉을수록 멀리 간다. 그래서 색마다 다른 만큼 흐린 노멀로 밝기를 구하고, 번들거림만 또렷한 노멀을 쓴다.
import { ShaderChunk, Vector3 } from "three";

const WRAP = { value: new Vector3(0.36, 0.17, 0.11) };

export function dressDanso(gltf) {
  const done = new Set(), arm = { value: 0 };
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.receiveShadow = true; o.castShadow = !/Nails|ArmEnd/.test(o.name); // 손톱과 팔 끝의 그림자는 얼룩처럼 보인다
    if (o.isSkinnedMesh) arm.value = o.skeleton.bones.findIndex((b) => /forearm$/.test(b.name));
    const m = o.material; if (done.has(m)) return; done.add(m);
    for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) m[k].anisotropy = 8;
    if (/^(Skin|SkinEnd|Nail)$/.test(m.name)) { m.normalScale.set(Math.sign(m.normalScale.x), Math.sign(m.normalScale.y)); skin(m, m.name === "Nail" ? 1 : 0, arm); }
  });
}

function skin(m, nail, arm) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWrap = WRAP; sh.uniforms.uArm = arm; const K = nail.toFixed(1);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n uniform float uArm; varying float vArm;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vArm = 0.0;\n #ifdef USE_SKINNING\n vArm = dot(vec4(equal(skinIndex, vec4(uArm))), skinWeight);\n #endif");
    const direct = ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert\( material\.diffuseColor \);\s*\}/, `
      vec3 nl = vec3(dot(gNr, directLight.direction), dot(gNg, directLight.direction), dot(gNb, directLight.direction)), wr = uWrap * (1.0 - 0.7 * ${K}), dw = clamp((nl + wr) / (1.0 + wr), 0.0, 1.0);
      reflectedLight.directDiffuse += dw * dw * (vec3(1.0) + 0.35 * wr) * directLight.color * BRDF_Lambert( material.diffuseColor );
    }`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n uniform vec3 uWrap; varying float vArm; vec3 gNr, gNg, gNb;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        gNr = gNg = gNb = normal;
        #ifdef USE_NORMALMAP_TANGENTSPACE
        { vec2 sz = vec2(textureSize(normalMap, 0)), dx = dFdx(vNormalMapUv) * sz, dy = dFdy(vNormalMapUv) * sz; float lod = 0.5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1e-6)), up = log2(max(sz.x, 1024.0) / 4096.0); vec3 q;
          q = textureLod(normalMap, vNormalMapUv, max(lod, 3.3 + up)).xyz * 2.0 - 1.0; q.xy *= normalScale; gNr = normalize(tbn * q);
          q = textureLod(normalMap, vNormalMapUv, max(lod, 2.4 + up)).xyz * 2.0 - 1.0; q.xy *= normalScale; gNg = normalize(tbn * q);
          q = textureLod(normalMap, vNormalMapUv, max(lod, 1.6 + up)).xyz * 2.0 - 1.0; q.xy *= normalScale; gNb = normalize(tbn * q);
          q = textureLod(normalMap, vNormalMapUv, max(lod + 0.35, 0.9 + up)).xyz * 2.0 - 1.0; q.xy *= normalScale * 0.8; normal = normalize(tbn * q); }
        #endif
        vec3 eye = normalize(vViewPosition); normal = normalize(mix(normal, nonPerturbedNormal, 0.45 * (1.0 - smoothstep(0.02, 0.30, dot(nonPerturbedNormal, eye))))); normal = normalize(normal + eye * max(0.0, 0.1 - dot(normal, eye)));`)
      .replace("#include <lights_fragment_maps>", ShaderChunk.lights_fragment_maps.replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "iblIrradiance += vec3(getIBLIrradiance(gNr).r, getIBLIrradiance(gNg).g, getIBLIrradiance(gNb).b);"))
      .replace("#include <lights_physical_pars_fragment>", direct)
      // 그림자의 가장자리는 붉게 번진다. 손가락이 멀리 아래팔에 드리운 그림자는 얼룩처럼 보여서 고르게 편다
      .replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/g, "directLight.color *= ( directLight.visible && receiveShadow ) ? pow( vec3( mix( $1, 0.80, smoothstep( 0.15, 0.95, vArm ) ) ), vec3( 0.55, 0.95, 1.15 ) ) : vec3( 1.0 );"))
      // 정점 색에 담긴 그늘만큼 번들거림도 줄인다
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
        #if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
          float gloss = clamp((vColor.g - 0.36) / 0.60, 0.0, 1.0); gloss *= gloss; reflectedLight.indirectSpecular *= gloss; reflectedLight.directSpecular *= mix(1.0, gloss, 0.5);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= gloss; clearcoatSpecularDirect *= mix(1.0, gloss, 0.5);
          #endif
        #endif`);
  };
  m.customProgramCacheKey = () => `danso-skin-${nail}`; m.needsUpdate = true;
}
