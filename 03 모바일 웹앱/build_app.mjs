// 단소 계이름 운지법 배우기 — 오프라인 단일 HTML 생성기
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOTES, C, FONT } from '../02 계이름 운지법 차트/danso_svg_lib.mjs';
import { animatedReferencePanel, animatedReferenceCss, animatedHolePoints } from './danso_hand_animation.mjs';
import { createDansoSynth, DANSO_SYNTH_VERSION } from './danso_synth.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..');
const PUBLIC_DIR = join(ROOT, 'public');

const referenceImages = Array.from({ length: 5 }, (_, i) => {
  const file = `danso-reference-${String(i + 1).padStart(2, '0')}.webp`;
  const url = 'data:image/webp;base64,' + readFileSync(join(DIR, 'assets', file)).toString('base64');
  return `<img src="${url}" alt="단소 잡는 자세 참고 이미지 ${i + 1}" loading="lazy">`;
}).join('');

// Native, independently articulated line drawing from the supplied reference.
// The reconstructed hole locations are omitted; the chart below is the authority.
const lineSource = readFileSync(join(DIR, 'assets', 'pose01-line-rig.svg'), 'utf8');
const lineManifest = JSON.parse(readFileSync(join(DIR, 'assets', 'pose01-line-rig.json'), 'utf8'));
const sceneStart = lineSource.indexOf('<g id="scene">');
const sceneEnd = lineSource.indexOf('<metadata id="rig-metadata">');
if (sceneStart < 0 || sceneEnd < 0) throw new Error('라인 SVG의 장면을 찾을 수 없습니다');
const lineScene = lineSource.slice(sceneStart, sceneEnd)
  .replace(/<ellipse[^>]*data-hole-reference="approximate"[^>]*\/>/g, '');
const lineFingers = {2:'left-index',3:'left-middle',4:'right-middle',5:'right-ring'};
const lineJointCss = Object.entries(lineFingers).map(([hole, finger]) => {
  const direction = Number(hole) < 4 ? 1 : -1;
  return ['mcp','pip','dip'].map((joint, index) => {
    const {pivot} = lineManifest.joints.find(item => item.id === `${finger}-${joint}`);
    const id = `${finger}-${joint}`;
    const angle = [8,5,3][index] * direction;
    const half = [3,2,1][index] * direction;
    return `#${id}{transform-box:view-box;transform-origin:${pivot[0]}px ${pivot[1]}px;transition:transform 260ms var(--ease)}
      #${finger}-mcp.lifted${index ? ` #${id}` : ''}{transform:rotate(${angle}deg)}
      #${finger}-mcp.half${index ? ` #${id}` : ''}{transform:rotate(${half}deg)}`;
  }).join('\n');
}).join('\n');
const lineStates = Array.from({length:5},(_,i)=>{
  return `<div class="finger-state"><span class="finger-state-name">${i===0?'① 뒤':`${i+1}공`}</span><span class="finger-state-symbol" id="lineStateH${i+1}">○</span></div>`;
}).join('');
const linePanel = `<g id="line-visual" class="line-illustration">${lineScene}</g>`;
const lineInfo = `<aside class="stage-info" aria-label="선택한 음의 지공 상태">
  <div class="motion-info"><h2>손가락 움직임 참고</h2><p>지공 상태는 아래 운지표를 확인하세요</p></div>
  <div class="fingering-info"><h2>선택한 음의 운지 <span>· ①은 뒷면</span></h2>
    <div class="finger-states" aria-hidden="true">${lineStates}</div>
    <p class="state-legend">● 막음&nbsp; ◐ 반 막음&nbsp; ○ 열림</p>
  </div>
</aside>`;

const ripplePoints = animatedHolePoints;

const rippleSvg = Object.entries(ripplePoints)
  .map(([hole, [x, y]]) => `<circle id="rippleH${hole}" class="hole-ripple" cx="${x}" cy="${y}" r="15"/>`)
  .join('');

// Keep the rear-thumb inset, every front hole, open fingers and wrist context in focus.
const STAGE_VIEWS = { focus: '24 230 350 640', full: '24 178 350 980' };
const LINE_VIEWS = { focus: '0 0 1241 1267', full: '-60 -40 1361 1347' };
const panelSvg = `<svg id="handPanel" xmlns="http://www.w3.org/2000/svg" viewBox="${LINE_VIEWS.focus}" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="stageTitle stageDesc">
  <title id="stageTitle">단소를 잡은 양손 운지 애니메이션</title>
  <desc id="stageDesc">손가락 관절 움직임은 참고 그림이며, 선택한 음의 정확한 지공 상태는 운지표에 표시됩니다. 운지 그림 보기를 선택하면 지공과 손가락 위치를 자세히 볼 수 있습니다.</desc>
  ${linePanel}
  <g id="standard-visual" style="display:none">${animatedReferencePanel()}
  <g class="ripple-layer" aria-hidden="true">${rippleSvg}</g></g>
</svg>`;

const notesJson = JSON.stringify(NOTES);
const audioEngineSource = createDansoSynth.toString();
const css = `
:root{
  color-scheme:light;
  --paper:${C.paper};--card:${C.card};--card-line:${C.cardLine};--ink:${C.ink};--sub:${C.sub};
  --low:${C.low};--low-bg:${C.lowBg};--high:${C.high};--high-bg:${C.highBg};
  --bamboo:#b9874e;--shadow:0 16px 42px rgba(74,54,28,.13);
  --ease:cubic-bezier(.2,.8,.2,1);--safe-bottom:env(safe-area-inset-bottom,0px);
}
*{box-sizing:border-box}
html,body{width:100%;height:100%;height:100dvh;overflow:hidden;overscroll-behavior:none}
body{margin:0;background:var(--paper);color:var(--ink);font-family:${FONT};-webkit-font-smoothing:antialiased}
body::before{content:"";position:fixed;inset:0;pointer-events:none;background:
  radial-gradient(circle at 10% 16%,rgba(61,107,46,.1),transparent 28%),
  radial-gradient(circle at 92% 78%,rgba(180,101,47,.09),transparent 30%)}
button{font:inherit;color:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
button:focus-visible{outline:3px solid #1769aa;outline-offset:3px}
.skip-link{position:fixed;z-index:30;left:12px;top:8px;transform:translateY(-150%);background:#fff;padding:8px 12px;border-radius:8px;color:var(--ink)}
.skip-link:focus{transform:none}
.app-shell{position:relative;z-index:1;height:100dvh;display:flex;flex-direction:column}
.appbar{height:48px;min-height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 16px;border-bottom:1px solid rgba(92,98,71,.18);background:rgba(253,251,245,.92);backdrop-filter:blur(12px)}
.brand{display:flex;align-items:center;gap:9px;min-width:0}
.brand-mark{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;background:var(--low-bg);border:1px solid rgba(61,107,46,.3);color:var(--low);font-family:serif;font-weight:800;box-shadow:inset 0 0 0 4px rgba(255,255,255,.55)}
.brand-copy{min-width:0}
.brand-copy h1{margin:0;font-size:15.5px;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand-copy p{display:none;margin:1px 0 0;color:var(--sub);font-size:10.5px}
.icon-button{width:44px;height:44px;border:0;border-radius:50%;display:grid;place-items:center;background:transparent;font-size:19px;cursor:pointer}
.icon-button:hover{background:rgba(92,98,71,.08)}
.workspace{flex:1;min-height:0;display:flex;flex-direction:column}
.stage{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;padding:0 8px 4px;overflow:hidden}
.stage:fullscreen,.stage.panel-expanded{position:fixed;inset:0;z-index:100;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;border:0;border-radius:0;background:var(--paper);padding:0 8px 4px}
.stage-toolbar{flex-wrap:wrap}
.stage::before{content:"";position:absolute;width:min(72vw,310px);aspect-ratio:1;border:1px solid rgba(61,107,46,.14);border-radius:50%;box-shadow:0 0 0 18px rgba(61,107,46,.025),0 0 0 38px rgba(61,107,46,.018)}
.stage::before{left:50%;top:50%;transform:translate(-50%,-50%)}
.stage-toolbar{position:relative;z-index:1;flex:none;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 4px}
.stage-actions{display:flex;gap:6px;flex-shrink:0}.stage-label{margin:0;font-size:12px;font-weight:750;color:var(--sub)}
.view-toggle{min-height:44px;padding:0 13px;border:1px solid rgba(92,98,71,.25);border-radius:999px;background:var(--card);font-size:12px;font-weight:750;cursor:pointer}
.view-toggle[aria-pressed="true"]{color:var(--low);background:var(--low-bg);border-color:var(--low)}
.icon-button:focus-visible,.view-toggle:focus-visible{outline-offset:-4px}
.stage-viewport{position:relative;flex:1;min-height:0;width:100%;display:flex;align-items:stretch;gap:clamp(4px,1.5vw,18px)}
.stage-art{position:relative;flex:1 1 auto;min-width:0;min-height:0;height:100%}
.stage-info{position:relative;flex:0 0 clamp(130px,29%,280px);min-width:0;display:flex;flex-direction:column;justify-content:center;gap:clamp(20px,5vh,52px);color:#35483e;text-align:center}
.stage-info h2{margin:0;font-size:clamp(13px,1.4vw,18px);line-height:1.35;word-break:keep-all}
.stage-info h2 span{white-space:nowrap}
.stage-info p{margin:7px 0 0;font-size:clamp(10px,.95vw,13px);line-height:1.45;color:#53655a;word-break:keep-all}
.finger-states{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;margin-top:14px}
.finger-state{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.finger-state-name{font-size:clamp(10px,1vw,14px);color:#53655a;white-space:nowrap}
.finger-state-symbol{font-size:clamp(23px,2.1vw,32px);line-height:1;color:#263733}
.stage-info .state-legend{font-size:clamp(10px,.85vw,12px);white-space:normal}
@media (max-width:639px){
  .stage-viewport{gap:4px}
  .stage-info{flex-basis:clamp(112px,32%,155px);gap:12px}
  .stage-info h2{font-size:12px}.stage-info p{font-size:10px;margin-top:4px}
  .finger-states{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px 1px;margin-top:7px}
  .finger-state{gap:1px}.finger-state-name{font-size:10px}.finger-state-symbol{font-size:22px}
}
.stage #handPanel{height:100%;width:100%;display:block;filter:drop-shadow(0 12px 24px rgba(74,54,28,.08))}
.hands3d{position:absolute;inset:0;z-index:2;overflow:hidden;border-radius:18px;touch-action:none}
.hands3d canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;outline:none}
.view3d-status,.view3d-note{position:absolute;left:0;right:0;z-index:1;margin:0;padding:0 14px;text-align:center;font-size:12px;line-height:1.5;color:var(--sub);pointer-events:none}
.view3d-status{top:46%}
.view3d-note{top:0;padding:6px 12px;background:rgba(253,251,245,.88);font-size:11px}
.view-toggle:disabled{opacity:.45;cursor:default}
.play-hint{margin:0;padding:0 12px 7px;color:var(--sub);font-size:11px;line-height:1.5;text-align:center}
.deck{flex:0 0 auto;border-top:1px solid rgba(92,98,71,.18);background:rgba(253,251,245,.95);box-shadow:0 -12px 36px rgba(74,54,28,.06)}
.info-strip{min-height:66px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:1px 10px;padding:5px 14px;border-bottom:1px solid rgba(92,98,71,.15)}
.note-id{display:flex;align-items:baseline;gap:7px;min-width:0}
.note-name{font-size:25px;font-weight:800;letter-spacing:-.06em;white-space:nowrap}
.note-yul{color:var(--sub);font-size:15px;font-weight:650;white-space:nowrap}
.note-yul small{font-size:10.5px;font-weight:500}
.hole-state{grid-column:1 / -1;grid-row:2;display:flex;gap:9px;justify-content:center;white-space:nowrap}
.hole-state span{width:14px;height:14px;display:grid;place-items:center;font-size:14px;line-height:1}
.breath{grid-column:2;grid-row:1;justify-self:end;display:flex;align-items:center;gap:7px;color:var(--low);min-width:0}
.breath-copy{text-align:right;line-height:1.05}
.breath-copy strong{display:block;font-size:12px}
.breath-copy small{color:var(--sub);font-size:9.5px;white-space:nowrap}
.breath-waves{width:30px;display:flex;flex-direction:column;gap:2px}
.breath-waves i{display:block;height:4px;border-top:2px solid currentColor;border-radius:50%;opacity:.2}
.breath-waves i.on{opacity:.85}
.breath-waves.sustaining i.on{animation:breathPulse 1.2s ease-in-out infinite}
.breath-waves.sustaining i:nth-child(2){animation-delay:.12s}.breath-waves.sustaining i:nth-child(3){animation-delay:.24s}
@keyframes breathPulse{0%,100%{opacity:.35;transform:translateX(-2px)}50%{opacity:1;transform:translateX(2px)}}
.controls{min-height:54px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px}
.control{min-height:44px;border:1px solid rgba(92,98,71,.23);border-radius:999px;background:#fff;padding:0 11px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:750;cursor:pointer;box-shadow:0 3px 10px rgba(74,54,28,.05)}
.control[aria-pressed="true"]{border-color:currentColor;background:var(--low-bg);color:var(--low)}
body[data-octave="true"] .control.octave[aria-pressed="true"]{background:var(--high-bg);color:var(--high)}
.control-glyph{font-size:16px;line-height:1}
.control-hint{color:var(--sub);font-size:10px;font-weight:500}
.keypad{position:relative;display:grid;grid-template-columns:repeat(4,minmax(64px,1fr));gap:7px;padding:0 10px calc(10px + var(--safe-bottom))}
.note-key{position:relative;min-width:64px;min-height:64px;border:1.5px solid rgba(61,107,46,.38);border-radius:16px;background:linear-gradient(150deg,#fff,var(--low-bg));color:var(--low);display:grid;grid-template-columns:auto 1fr;grid-template-rows:1fr 1fr;column-gap:6px;align-items:center;padding:7px 8px;cursor:pointer;box-shadow:0 5px 0 rgba(61,107,46,.12),0 8px 16px rgba(74,54,28,.06);transition:transform .12s ease,box-shadow .12s ease,border-color .12s ease}
.note-key .number{grid-row:1 / 3;font-size:27px;font-weight:850;line-height:1;letter-spacing:-.06em}
.note-key .sol{align-self:end;font-size:11px;font-weight:800;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note-key .yul{align-self:start;color:var(--sub);font-size:9.5px;line-height:1.2;white-space:nowrap}
.note-key.selected{border-color:currentColor;box-shadow:0 5px 0 currentColor,0 10px 18px rgba(74,54,28,.08)}
.note-key.pressed{transform:translateY(4px);box-shadow:0 1px 0 currentColor,0 4px 8px rgba(74,54,28,.06)}
body[data-octave="true"] .note-key{border-color:rgba(180,101,47,.42);background:linear-gradient(150deg,#fff,var(--high-bg));color:var(--high);box-shadow:0 5px 0 rgba(180,101,47,.14),0 8px 16px rgba(74,54,28,.06)}
body[data-octave="true"] .note-key.selected{box-shadow:0 5px 0 currentColor,0 10px 18px rgba(74,54,28,.08)}
.float-note{position:absolute;left:50%;top:12px;z-index:3;transform:translateX(-50%);font-size:12px;font-weight:850;color:currentColor;pointer-events:none}
.finger{transition-property:transform;transition-duration:260ms;transition-timing-function:var(--ease);will-change:transform}
.finger .ring{transition:opacity 200ms ease}.finger.lifted .ring{opacity:0}
${animatedReferenceCss}
${lineJointCss}
.line-illustration [stroke]:not([stroke="none"]) { vector-effect:non-scaling-stroke }
.line-illustration .joint-guide {display:none}
body:not(.ready) .line-illustration [data-joint] {transition:none!important}
.hole-ripple{fill:none;stroke:var(--low);stroke-width:2.5;opacity:0;transform-box:fill-box;transform-origin:center}
body[data-tone="high"] .hole-ripple{stroke:var(--high)}
body:not(.ready) .finger{transition:none!important}
.settings-dialog{width:min(92vw,390px);border:0;border-radius:22px;padding:0;background:var(--paper);color:var(--ink);box-shadow:0 28px 80px rgba(38,48,27,.3)}
.settings-dialog::backdrop{background:rgba(38,48,27,.38);backdrop-filter:blur(3px)}
.sheet-head{display:flex;align-items:center;justify-content:space-between;padding:15px 16px;border-bottom:1px solid var(--card-line)}
.sheet-head h2{margin:0;font-size:17px}.sheet-body{padding:16px;max-height:75dvh;overflow-y:auto}
.reference-photo{margin:14px 0;color:var(--ink);font-size:12px}.reference-photo summary{cursor:pointer;font-weight:750;color:var(--low)}.reference-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.reference-photo img{display:block;width:100%;height:145px;object-fit:contain;border-radius:12px;background:var(--card)}.reference-photo p{color:var(--sub);line-height:1.5}
.sheet-body h3{margin:0 0 9px;font-size:13px;color:var(--low)}
.key-guide{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;margin:0 0 16px;font-size:12px}
.key-guide dt{font-weight:800}.key-guide dd{margin:0;color:var(--sub)}
.tip-card{padding:12px 13px;border-radius:14px;background:var(--low-bg);color:var(--sub);font-size:11.5px;line-height:1.55}
.tip-card strong{color:var(--ink)}
.close-sheet{border:0;background:var(--card);border-radius:50%;width:44px;height:44px;cursor:pointer;font-size:18px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media (max-height:700px) and (orientation:portrait){
  .info-strip{min-height:60px}.keypad{gap:6px;padding-bottom:calc(7px + var(--safe-bottom))}
  .note-key{min-height:56px;border-radius:14px;padding:6px 7px}.note-key .number{font-size:25px}
}
@media (min-width:640px) and (orientation:landscape){
  .appbar{padding-inline:22px}.brand-copy h1{font-size:17px}.brand-copy p{display:block}
  .workspace{flex-direction:row;padding:10px;gap:10px}
  .stage{flex:1;min-width:0;border:1px solid rgba(92,98,71,.16);border-radius:22px;background:rgba(255,255,255,.28)}
  .stage-toolbar{padding:6px 8px;min-height:56px}
  .deck{flex:0 0 clamp(280px,27vw,328px);min-width:0;display:flex;flex-direction:column;border:1px solid rgba(92,98,71,.16);border-radius:22px;overflow-y:auto;overscroll-behavior:contain;box-shadow:var(--shadow)}
  .info-strip{min-height:104px;padding:12px 16px;gap:8px 10px}
  .note-name{font-size:30px}.hole-state{gap:16px}.hole-state span{font-size:18px;width:18px;height:18px}
  .controls{padding:8px 12px}.play-hint{padding:0 10px 10px}
  .keypad{flex:1;grid-template-columns:repeat(2,minmax(64px,1fr));grid-template-rows:repeat(4,minmax(64px,1fr));gap:10px;padding:0 12px calc(14px + var(--safe-bottom))}
  .note-key{min-height:64px}.note-key .number{font-size:31px}.note-key .sol{font-size:12px}.note-key .yul{font-size:10.5px}
}
@media (min-width:640px) and (orientation:landscape) and (max-height:540px){
  .deck{flex-basis:300px}.info-strip{min-height:66px;padding:5px 12px;gap:1px 8px}
  .note-name{font-size:25px}.controls{padding:5px 10px}.play-hint{padding-bottom:7px}
  .keypad{flex:none;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(60px,1fr));gap:6px;padding-inline:8px}
  .note-key{min-width:0;min-height:60px;column-gap:3px;padding:6px 4px;border-radius:12px}
  .note-key .number{font-size:24px}.note-key .sol{font-size:10px}.note-key .yul{font-size:9px}
}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{scroll-behavior:auto!important;animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}
}
`;

const jsFor = (view3dBlock) => `
const NOTES=${notesJson};
const FING={1:'fingL1',2:'fingL2',3:'fingL3',4:'fingR4',5:'fingR5'};
const LINE_FING={2:'left-index-mcp',3:'left-middle-mcp',4:'right-middle-mcp',5:'right-ring-mcp'};
const SYMBOL={1:'●',0.5:'◐',0:'○'};
// 소리 값의 뜻(danso_synth.mjs): attack 음이 자라는 시간(초), level 기음의 크기, air 음에 대한 입김의 비,
// chiff 시작할 때 입김이 더 세지는 정도, brightness 배음 한 단계에 더하는 dB, vibratoRate·vibratoDepth 요성의 빠르기(Hz)와 폭(센트)
const BREATH={
  '저취':{desc:'여리게',waves:1,tone:'low',attack:.07,level:.274,air:.062,chiff:1,brightness:0,vibratoRate:4.7,vibratoDepth:6},
  '평취':{desc:'보통 세기',waves:2,tone:'low',attack:.055,level:.274,air:.049,chiff:1.3,brightness:0,vibratoRate:4.9,vibratoDepth:7.5},
  '역취':{desc:'세고 빠르게',waves:3,tone:'high',attack:.036,level:.274,air:.046,chiff:1.5,brightness:0,vibratoRate:5.1,vibratoDepth:8.5}
};
const DANSO_SYNTH_VERSION='${DANSO_SYNTH_VERSION}';
const STAGE_VIEWS=${JSON.stringify(STAGE_VIEWS)};
const LINE_VIEWS=${JSON.stringify(LINE_VIEWS)};
${audioEngineSource}
let octaveOn=false,shiftOctave=false,soundOn=true,currentNote=null,selectedButton=1;
let audioContext=null,audioEngine=null,activePointer=null,activeButton=null,keyboardButton=null;

const byId=(id)=>document.getElementById(id);
const reducedMotion=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const effectiveOctave=()=>octaveOn||shiftOctave;
const noteForButton=(buttonNo)=>NOTES[(effectiveOctave()?buttonNo+7:buttonNo)-1];
const fullSol=(note)=>note.id===15?'최고 솔':note.id>=8?'높은 '+note.sol:note.sol;
const holesText=(holes)=>holes.map((value)=>SYMBOL[value]).join(' ');

function renderKeys(){
  const high=effectiveOctave();
  document.body.dataset.octave=String(high);
  byId('octaveToggle').setAttribute('aria-pressed',String(octaveOn));
  byId('octaveState').textContent=high?'높은음':'기본음';
  document.querySelectorAll('.note-key').forEach((button)=>{
    const buttonNo=Number(button.dataset.button);
    const note=noteForButton(buttonNo);
    button.querySelector('.sol').textContent=fullSol(note);
    button.querySelector('.yul').textContent=note.yul+' ('+note.read+')';
    button.setAttribute('aria-label',buttonNo+'번 '+fullSol(note)+' '+note.read);
    button.classList.toggle('selected',buttonNo===selectedButton);
    if(buttonNo===selectedButton)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
  });
}

function renderInfo(note){
  const breath=BREATH[note.breath];
  byId('noteName').textContent=fullSol(note);
  byId('noteYul').innerHTML=note.yul+' <small>('+note.read+')</small>';
  const holeState=byId('holeState');
  holeState.innerHTML=note.holes.map((value)=>'<span>'+SYMBOL[value]+'</span>').join('');
  holeState.setAttribute('aria-label','운지 '+holesText(note.holes));
  note.holes.forEach((value,index)=>{const marker=byId('lineStateH'+(index+1));if(marker)marker.textContent=SYMBOL[value];});
  byId('breathName').textContent=note.breath;
  byId('breathDesc').textContent=breath.desc;
  byId('breathWaves').querySelectorAll('i').forEach((wave,index)=>wave.classList.toggle('on',index<breath.waves));
  document.body.dataset.tone=breath.tone;
  byId('liveDetail').textContent=fullSol(note)+', '+note.yul+' '+note.read+', '+holesText(note.holes)+', '+note.breath;
}

function rippleAt(hole){
  const circle=byId('rippleH'+hole);
  if(!circle||!circle.animate||reducedMotion())return;
  circle.animate(
    [{opacity:.58,transform:'scale(.55)'},{opacity:0,transform:'scale(1.75)'}],
    {duration:400,easing:'cubic-bezier(.2,.8,.2,1)'}
  );
}

function applyFingering(note,previous,animate=true){
  for(let hole=1;hole<=5;hole++){
    const finger=byId(FING[hole]);
    if(!finger)continue;
    const state=note.holes[hole-1];
    const before=previous?previous.holes[hole-1]:null;
    if(state===before)continue;
    finger.style.transitionDelay=(40*Math.max(0,hole-2))+'ms';
    finger.style.transitionDuration=(state===1?220:260)+'ms';
    finger.classList.toggle('lifted',state===0);
    finger.classList.toggle('half',state===.5);
    const lineFinger=LINE_FING[hole]?byId(LINE_FING[hole]):null;
    if(lineFinger){lineFinger.classList.toggle('lifted',state===0);lineFinger.classList.toggle('half',state===.5);}
    if(animate&&state===1&&before!==1)rippleAt(hole);
    const clear=()=>{finger.style.transitionDelay='';finger.style.transitionDuration='';};
    finger.addEventListener('transitionend',clear,{once:true});
    window.setTimeout(clear,520);
  }
}

function updateUrl(note){
  try{
    const url=new URL(location.href);
    url.searchParams.set('note',String(note.id));
    history.replaceState(null,'',url);
  }catch(_error){}
}

function selectNote(note,{animate=true,updateHistory=true}={}){
  const previous=currentNote;
  currentNote=note;
  applyFingering(note,previous,animate);
  renderInfo(note);
  renderKeys();
  if(updateHistory)updateUrl(note);
  if(typeof syncView3d==='function')syncView3d(note,false);
}

function ensureAudio(){
  if(!soundOn)return null;
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor)return null;
  if(!audioContext){
    try{audioContext=new AudioCtor({latencyHint:'interactive'});}
    catch(_error){audioContext=new AudioCtor();}
    audioEngine=createDansoSynth(audioContext);
    document.body.dataset.synthVersion=DANSO_SYNTH_VERSION;
  }
  if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
  return audioContext;
}

function releaseVoice(immediate=false){
  if(audioEngine)audioEngine.release(immediate);
  byId('breathWaves').classList.remove('sustaining');
}

function startSound(note){
  if(!soundOn)return;
  const ctx=ensureAudio();
  if(!ctx||!audioEngine)return;
  const spec=BREATH[note.breath];
  audioEngine.play(note,spec);
  byId('breathWaves').classList.add('sustaining');
}

function floatLabel(button,note){
  if(!button.animate||reducedMotion())return;
  const label=document.createElement('span');
  label.className='float-note';label.textContent=fullSol(note);button.appendChild(label);
  const animation=label.animate(
    [{opacity:0,transform:'translate(-50%,6px)'},{opacity:1,offset:.22},{opacity:0,transform:'translate(-50%,-12px)'}],
    {duration:430,easing:'ease-out'}
  );
  animation.finished.finally(()=>label.remove());
}

function beginButton(button,source='pointer'){
  const buttonNo=Number(button.dataset.button);
  selectedButton=buttonNo;
  const note=noteForButton(buttonNo);
  if(activeButton&&activeButton!==button)activeButton.classList.remove('pressed');
  activeButton=button;button.classList.add('pressed');
  selectNote(note);
  startSound(note);
  floatLabel(button,note);
  if(source==='pointer'&&navigator.vibrate)navigator.vibrate(10);
}

function endButton(button){
  if(button)button.classList.remove('pressed');
  if(activeButton===button)activeButton=null;
  releaseVoice(false);
}

function setOctave(value,updateCurrent=true){
  octaveOn=value;
  renderKeys();
  if(updateCurrent){
    const next=noteForButton(selectedButton);
    selectNote(next,{animate:true,updateHistory:true});
  }
}

document.querySelectorAll('.note-key').forEach((button)=>{
  button.addEventListener('pointerdown',(event)=>{
    event.preventDefault();activePointer=event.pointerId;
    try{button.setPointerCapture(event.pointerId);}catch(_error){}
    beginButton(button,'pointer');
  });
  const release=(event)=>{
    if(activePointer!==null&&event.pointerId!==activePointer)return;
    activePointer=null;endButton(button);
  };
  button.addEventListener('pointerup',release);
  button.addEventListener('pointercancel',release);
  button.addEventListener('lostpointercapture',(event)=>{if(activePointer===event.pointerId)release(event);});
  button.addEventListener('click',(event)=>{
    if(event.detail!==0)return;
    beginButton(button,'keyboard');window.setTimeout(()=>endButton(button),560);
  });
});

byId('octaveToggle').addEventListener('click',()=>setOctave(!octaveOn));
const stage=byId('fingeringStage');
const fullscreenButton=byId('fullscreenToggle');
function syncFullscreen(){
  const active=document.fullscreenElement===stage||stage.classList.contains('panel-expanded');
  fullscreenButton.setAttribute('aria-pressed',String(active));
  fullscreenButton.textContent=active?'전체화면 나가기':'전체화면';
}
fullscreenButton.addEventListener('click',async()=>{
  if(document.fullscreenElement===stage){await document.exitFullscreen();return;}
  if(stage.classList.contains('panel-expanded')){stage.classList.remove('panel-expanded');syncFullscreen();return;}
  try {if(!stage.requestFullscreen)throw new Error('unsupported');await stage.requestFullscreen();}
  catch(_error){stage.classList.add('panel-expanded');syncFullscreen();}
});
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('keydown',(event)=>{
  if(event.key==='Escape'&&stage.classList.contains('panel-expanded')){stage.classList.remove('panel-expanded');syncFullscreen();}
});
byId('viewToggle').addEventListener('click',()=>{
  const full=byId('viewToggle').getAttribute('aria-pressed')!=='true';
  byId('viewToggle').setAttribute('aria-pressed',String(full));
  updateStageView();
  byId('stageLabel').textContent=full?'전체 단소 자세':'손·지공 확대';
});
function updateStageView(){
  const standard=byId('illustrationToggle').getAttribute('aria-pressed')==='true';
  const full=byId('viewToggle').getAttribute('aria-pressed')==='true';
  const views=standard?STAGE_VIEWS:LINE_VIEWS;
  byId('handPanel').setAttribute('viewBox',full?views.full:views.focus);
}
byId('illustrationToggle').addEventListener('click',()=>{
  const standard=byId('illustrationToggle').getAttribute('aria-pressed')!=='true';
  byId('standard-visual').style.display=standard?'':'none';
  byId('line-visual').style.display=standard?'none':'';
  byId('illustrationToggle').setAttribute('aria-pressed',String(standard));
  byId('illustrationToggle').textContent=standard?'관절 그림':'운지 그림';
  updateStageView();
});
byId('soundToggle').addEventListener('click',()=>{
  soundOn=!soundOn;
  byId('soundToggle').setAttribute('aria-pressed',String(soundOn));
  byId('soundIcon').textContent=soundOn?'🔊':'🔇';
  byId('soundState').textContent=soundOn?'소리 켬':'소리 끔';
  if(audioEngine)audioEngine.setEnabled(soundOn);
  if(!soundOn)byId('breathWaves').classList.remove('sustaining');
});

const settingsDialog=byId('settingsDialog');
byId('settingsButton').addEventListener('click',()=>settingsDialog.showModal());
byId('closeSettings').addEventListener('click',()=>settingsDialog.close());
settingsDialog.addEventListener('click',(event)=>{if(event.target===settingsDialog)settingsDialog.close();});

document.addEventListener('keydown',(event)=>{
  if(event.target.closest('button,dialog')&&event.key===' ')return;
  if(event.key==='Shift'&&!shiftOctave){shiftOctave=true;renderKeys();return;}
  if(event.repeat)return;
  if((event.key==='0'||event.code==='Numpad0')&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.shiftKey&&!event.target.closest('input,textarea,select,[contenteditable],dialog')){
    event.preventDefault();fullscreenButton.click();return;
  }
  if(/^[1-8]$/.test(event.key)){
    event.preventDefault();const button=document.querySelector('[data-button="'+event.key+'"]');
    keyboardButton=button;beginButton(button,'keyboard');return;
  }
  if(event.key.toLowerCase()==='o'){
    event.preventDefault();setOctave(!octaveOn);return;
  }
  if(event.code==='Space'){
    event.preventDefault();if(currentNote)startSound(currentNote);
  }
});
document.addEventListener('keyup',(event)=>{
  if(event.key==='Shift'){shiftOctave=false;renderKeys();return;}
  if(/^[1-8]$/.test(event.key)&&keyboardButton){endButton(keyboardButton);keyboardButton=null;return;}
  if(event.code==='Space')releaseVoice(false);
});
window.addEventListener('blur',()=>{if(activeButton)activeButton.classList.remove('pressed');activeButton=null;releaseVoice(true);});
window.addEventListener('pagehide',()=>{if(audioEngine)audioEngine.destroy();});

${view3dBlock}
(function init(){
  const raw=Number(new URLSearchParams(location.search).get('note'));
  const noteId=Number.isInteger(raw)&&raw>=1&&raw<=15?raw:1;
  if(noteId>=9){octaveOn=true;selectedButton=noteId-7;}
  else if(noteId===8){octaveOn=false;selectedButton=8;}
  else{selectedButton=noteId;}
  renderKeys();selectNote(NOTES[noteId-1],{animate:false,updateHistory:false});
  requestAnimationFrame(()=>document.body.classList.add('ready'));${view3dBlock ? "\n  if(typeof showView3d==='function')showView3d();" : ''}
})();
`;

// 배포 앱(public/danso-app.html)에만 3D 보기를 넣는다. 배포 앱은 열면 3D 손이 기본 화면이고, 오프라인 단일 파일은 2D만 쓴다
const IMPORT_MAP = '<script type="importmap">{"imports":{"three":"./3d/three.module.min.js","three/addons/":"./3d/addons/"}}</script>';
const VIEW3D_BUTTON = '<button class="view-toggle" id="view3dToggle" type="button" aria-pressed="false" aria-controls="hands3d">3D 손</button>';
const HANDS3D = '<div class="hands3d" id="hands3d" hidden><p class="view3d-status" id="view3dStatus"></p><p class="view3d-note">쥐는 자세는 강사 확인 전입니다</p></div>';
const VIEW3D_BLOCK = `
const view3d={loaded:null,promise:null,on:false};
const hands3d=byId('hands3d'),view3dButton=byId('view3dToggle'),view3dStatus=byId('view3dStatus');
function fingeringOf(note){return note.holes.map((value)=>value===0.5?'h':String(value)).join('');}
function syncView3d(note,now){
  if(view3d.loaded&&view3d.on){try{view3d.loaded.play(fingeringOf(note),now);}catch(_error){}}
}
function applyView3dUi(){
  hands3d.hidden=!view3d.on;
  byId('handPanel').style.display=view3d.on?'none':'';
  view3dButton.setAttribute('aria-pressed',String(view3d.on));
  byId('viewToggle').disabled=view3d.on;
  byId('illustrationToggle').disabled=view3d.on;
  if(!view3d.on&&view3d.loaded)view3d.loaded.setVisible(false);
}
function loadView3d(){
  if(!view3d.promise){
    view3dStatus.textContent='3D 손을 불러오는 중';
    view3d.promise=import('./3d/danso-view.js').then((module)=>module.createDansoView(hands3d,{
      onProgress:(event)=>{if(event.total)view3dStatus.textContent='3D 손을 불러오는 중 '+Math.round(event.loaded/event.total*100)+'%';}
    }));
  }
  return view3d.promise;
}
async function showView3d(){
  view3d.on=true;applyView3dUi();
  try{view3d.loaded=view3d.loaded||await loadView3d();}
  catch(_error){
    view3d.promise=null;view3d.on=false;view3dStatus.textContent='';applyView3dUi();
    byId('playHint').textContent='이 기기에서는 3D 손을 열 수 없어요. 2D 운지표는 그대로 볼 수 있어요.';
    return;
  }
  if(!view3d.on)return;
  view3dStatus.textContent='';
  view3d.loaded.setVisible(true);
  view3d.loaded.play(fingeringOf(currentNote),true);
}
view3dButton.addEventListener('click',()=>{
  if(view3d.on){view3d.on=false;applyView3dUi();}
  else showView3d();
});
`;

const HANDS_DIR = join(ROOT, '04 3D 손');
const THREE_DIR = join(ROOT, 'node_modules', 'three');
const THREE_ADDONS = ['controls/OrbitControls.js', 'environments/RoomEnvironment.js', 'libs/meshopt_decoder.module.js', 'loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js'];

// 3D 보기에 쓰는 파일을 public/3d로 옮긴다. three.js는 node_modules에서 가져온다
function copy3d() {
  if (!existsSync(THREE_DIR)) throw new Error('three.js가 없습니다. npm install을 먼저 실행하세요.');
  const out = join(PUBLIC_DIR, '3d');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'addons'), { recursive: true });
  for (const file of ['danso-view.js', 'danso-rig.js', 'danso-skin.js', 'Danso_Hands_web.glb', 'LICENSES.txt']) {
    copyFileSync(join(HANDS_DIR, file), join(out, file));
  }
  copyFileSync(join(THREE_DIR, 'build', 'three.module.min.js'), join(out, 'three.module.min.js'));
  copyFileSync(join(THREE_DIR, 'LICENSE'), join(out, 'LICENSE-three.txt'));
  for (const file of THREE_ADDONS) {
    mkdirSync(dirname(join(out, 'addons', file)), { recursive: true });
    copyFileSync(join(THREE_DIR, 'examples', 'jsm', file), join(out, 'addons', file));
  }
}

const buttons = Array.from({ length: 8 }, (_, index) => {
  const buttonNo = index + 1;
  const note = NOTES[index];
  return `<button class="note-key" type="button" data-button="${buttonNo}" aria-label="${buttonNo}번 ${note.sol} ${note.read}">
    <span class="number">${buttonNo}</span><span class="sol">${note.sol}</span><span class="yul">${note.yul} (${note.read})</span>
  </button>`;
}).join('');

const pageFor = (threeD) => `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="${C.paper}">
  <meta name="description" content="숫자 버튼을 누르며 단소의 계이름, 운지법, 실제 음을 함께 익히는 모바일 학습 웹앱">
  <title>단소 운지법 배우기</title>
  <style>${css}</style>
  ${threeD ? IMPORT_MAP : ''}
</head>
<body data-tone="low" data-octave="false">
  <a class="skip-link" href="#keypad">숫자 키패드로 이동</a>
  <div class="app-shell">
    <header class="appbar">
      <div class="brand"><span class="brand-mark" aria-hidden="true">簫</span><div class="brand-copy"><h1>단소 운지법 배우기</h1><p>손가락으로 익히고, 귀로 확인해요</p></div></div>
      <button class="icon-button" id="settingsButton" type="button" aria-label="사용 안내 열기">⚙</button>
    </header>
    <main class="workspace">
      <section class="stage" id="fingeringStage" aria-label="단소 운지 애니메이션 스테이지">
        <div class="stage-toolbar"><p class="stage-label" id="stageLabel">손·지공 확대</p><div class="stage-actions"><button class="view-toggle" id="fullscreenToggle" type="button" aria-pressed="false" aria-controls="fingeringStage">전체화면</button><button class="view-toggle" id="illustrationToggle" type="button" aria-pressed="false" aria-controls="handPanel">운지 그림</button>${threeD ? VIEW3D_BUTTON : ''}<button class="view-toggle" id="viewToggle" type="button" aria-pressed="false" aria-controls="handPanel">전체 보기</button></div></div>
        <div class="stage-viewport"><div class="stage-art">${panelSvg}${threeD ? HANDS3D : ''}</div>${lineInfo}</div>
      </section>
      <section class="deck" aria-label="음 선택과 연주 컨트롤">
        <div class="info-strip" aria-live="polite" aria-atomic="true">
          <div class="note-id"><span class="note-name" id="noteName">솔</span><span class="note-yul" id="noteYul">仲 <small>(중)</small></span></div>
          <div class="hole-state" id="holeState" role="img" aria-label="운지 ● ● ● ● ○"></div>
          <div class="breath"><div class="breath-copy"><strong id="breathName">저취</strong><small id="breathDesc">여리게</small></div><span class="breath-waves" id="breathWaves" aria-hidden="true"><i></i><i></i><i></i></span></div>
          <span class="sr-only" id="liveDetail"></span>
        </div>
        <div class="controls">
          <button class="control octave" id="octaveToggle" type="button" aria-pressed="false"><span class="control-glyph">▲</span><span>옥타브</span><span class="control-hint" id="octaveState">기본음</span></button>
          <button class="control sound" id="soundToggle" type="button" aria-pressed="true"><span class="control-glyph" id="soundIcon">🔊</span><span id="soundState">소리 켬</span></button>
        </div>
        <p class="play-hint" id="playHint">숫자 버튼을 누르는 동안 소리가 이어져요</p>
        <div class="keypad" id="keypad" aria-label="계이름 숫자 키패드" aria-describedby="playHint">${buttons}</div>
      </section>
    </main>
  </div>
  <dialog class="settings-dialog" id="settingsDialog" aria-labelledby="settingsTitle">
    <div class="sheet-head"><h2 id="settingsTitle">연주 사용 안내</h2><button class="close-sheet" id="closeSettings" type="button" aria-label="닫기">×</button></div>
    <div class="sheet-body">
      <h3>키보드로도 연주할 수 있어요</h3>
      <dl class="key-guide"><dt>0</dt><dd>운지 패널 전체화면 전환</dd><dt>1–8</dt><dd>계이름 선택</dd><dt>Shift + 숫자</dt><dd>누르는 동안 높은음</dd><dt>O</dt><dd>옥타브 고정 전환</dd><dt>Space</dt><dd>마지막 음 다시 듣기</dd></dl>
      <details class="reference-photo"><summary>단소 잡는 자세 참고하기</summary><div class="reference-grid">${referenceImages}</div><p>제공된 이미지는 단소를 잡는 자세를 살펴보기 위한 참고 자료입니다. 선택한 음의 운지는 애니메이션을 확인하세요.</p></details>
      <div class="tip-card"><strong>고품질 단소 합성음</strong><br>단소의 실제 치수로 계산한 관의 울림에 배음과 입김을 실어, 기기 안에서 실시간으로 합성합니다. 처음 재생할 때 브라우저의 소리를 허용해 주세요.</div>
    </div>
  </dialog>
  <script>${jsFor(threeD ? VIEW3D_BLOCK : '')}</script>
</body>
</html>`;

function verify(html) {
  const errors = [];
  if (NOTES.length !== 15) errors.push(`음 데이터가 ${NOTES.length}개입니다.`);
  for (let button = 1; button <= 8; button += 1) {
    if (NOTES[button - 1]?.id !== button) errors.push(`기본 ${button}번 매핑 오류`);
    if (NOTES[button + 6]?.id !== button + 7) errors.push(`옥타브 ${button}번 매핑 오류`);
  }
  if (NOTES[2].holes[2] !== 0.5 || NOTES[9].holes[2] !== 0.5) errors.push('시 반막음 데이터 오류');
  if (NOTES[5].holes.some((value) => value !== 0)) errors.push('미 전부 엶 데이터 오류');
  if (NOTES[0].holes.join() !== NOTES[7].holes.join()) errors.push('솔/높은 솔 동일 운지 오류');
  if (NOTES[6].holes.some((value) => value !== 1)) errors.push('파 모두 막음 데이터 오류');
  if (!html.includes(`const DANSO_SYNTH_VERSION='${DANSO_SYNTH_VERSION}'`)) errors.push('단소 합성 엔진 버전 누락');
  if (!html.includes('createPeriodicWave') || !html.includes('createConvolver')) errors.push('단소 합성 음향 그래프 누락');
  if (html.includes('\uFFFD')) errors.push('U+FFFD 문자가 포함되었습니다.');
  if (/(?:src|href)=["']https?:/i.test(html)) errors.push('외부 네트워크 자원이 포함되었습니다.');
  return errors;
}

const html = pageFor(false);      // 오프라인 단일 파일: 3D 보기 없음
const publicHtml = pageFor(true); // 배포 앱: 3D 보기 포함
const errors = [...verify(html), ...verify(publicHtml)];
if (errors.length) {
  console.error('앱 자체 검증 실패\n' + errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}

mkdirSync(PUBLIC_DIR, { recursive: true });
writeFileSync(join(DIR, '단소_운지법_배우기.html'), html, 'utf8');
writeFileSync(join(PUBLIC_DIR, 'danso-app.html'), publicHtml, 'utf8');
copy3d();
console.log('✅ 모바일 웹앱 생성 + 데이터/매핑/오프라인 자체 검증 통과');
