import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Water } from 'three/addons/objects/Water.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// =========================================================================
// 【专属配置区】以后换真照片、改文字、换音乐，只需要改这里
// =========================================================================
const GIFT_CONFIG = {
  title: 'MERRY CHRISTMAS',
  introHint: '轻触，点亮这一夜',
  // 换真照片时，把照片放到同文件夹下，例如填 './photo.jpg'
  photoUrl: './photo.jpg',
  photoCaption: 'MERRY CHRISTMAS · 2026',
  backDate: '2026 · 12 · 08',
  backMessage: '刘小姐：\n\n提前祝你圣诞快乐。\n\n天冷了，记得多穿点，好好吃饭，少熬夜。\n愿你今年冬天和往后的每一天，\n都有好天气、好心情，\n顺顺利利，平安喜乐。',
  backSign: '',
  // 换自定义背景音乐时，把 mp3 放到同文件夹下，例如填 './bgm.mp3'
  musicUrl: ''
};

// =========================================================================
// 1. 内置高审美默认示例图（冬夜冰湖星月剪影，零绿/零橙/零刺眼色）
// =========================================================================
function createFallbackPhotoDataURL() {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 680;
  const g = c.getContext('2d');

  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, '#091229');
  sky.addColorStop(0.55, '#15274a');
  sky.addColorStop(0.72, '#243b63');
  sky.addColorStop(1, '#0b1428');
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, c.height);

  const moonX = 300, moonY = 235;
  const halo = g.createRadialGradient(moonX, moonY, 12, moonX, moonY, 210);
  halo.addColorStop(0, 'rgba(244, 236, 220, 0.92)');
  halo.addColorStop(0.24, 'rgba(218, 228, 248, 0.45)');
  halo.addColorStop(0.6, 'rgba(148, 178, 224, 0.14)');
  halo.addColorStop(1, 'rgba(10, 18, 40, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, c.width, c.height);

  g.beginPath();
  g.arc(moonX, moonY, 46, 0, Math.PI * 2);
  g.fillStyle = '#f4efe4';
  g.fill();

  for (let i = 0; i < 120; i++) {
    const sx = (Math.sin(i * 91.7) * 0.5 + 0.5) * c.width;
    const sy = (Math.cos(i * 47.3) * 0.5 + 0.5) * (c.height * 0.62);
    const sr = 0.6 + (i % 5) * 0.35;
    g.fillStyle = i % 3 === 0 ? 'rgba(243,234,216,0.75)' : 'rgba(220,235,255,0.65)';
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  g.fillStyle = '#0e1a34';
  g.beginPath();
  g.moveTo(0, 445);
  g.quadraticCurveTo(130, 385, 250, 435);
  g.quadraticCurveTo(380, 465, 510, 395);
  g.lineTo(600, 430);
  g.lineTo(600, 490);
  g.lineTo(0, 490);
  g.closePath();
  g.fill();

  const lakeY = 470;
  const lake = g.createLinearGradient(0, lakeY, 0, c.height);
  lake.addColorStop(0, '#172a4d');
  lake.addColorStop(1, '#070d1d');
  g.fillStyle = lake;
  g.fillRect(0, lakeY, c.width, c.height - lakeY);

  for (let i = 0; i < 28; i++) {
    const y = lakeY + 8 + i * 7.2;
    const w = Math.max(12, 110 - i * 3.2) + Math.sin(i * 2.1) * 18;
    g.fillStyle = `rgba(240, 232, 214, ${Math.max(0.04, 0.36 - i * 0.011)})`;
    g.fillRect(moonX - w / 2, y, w, 2.2);
  }

  g.fillStyle = '#060b18';
  g.beginPath();
  g.ellipse(300, 665, 360, 88, 0, Math.PI, Math.PI * 2);
  g.fill();

  g.beginPath();
  g.arc(266, 510, 18, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(234, 620);
  g.quadraticCurveTo(240, 535, 266, 532);
  g.quadraticCurveTo(292, 535, 296, 620);
  g.closePath();
  g.fill();

  g.beginPath();
  g.arc(328, 522, 16.5, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(300, 620);
  g.quadraticCurveTo(304, 545, 328, 542);
  g.quadraticCurveTo(354, 545, 358, 620);
  g.closePath();
  g.fill();

  return c.toDataURL('image/png');
}

// =========================================================================
// 2. 极温柔的内置冬夜八音盒/钢琴音频引擎
// =========================================================================
class GentleMusicEngine {
  constructor(customUrl) {
    this.customUrl = customUrl;
    this.ctx = null;
    this.master = null;
    this.audioEl = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.step = 0;
    this.pulse = 0; // 声画联动脉冲（0~1），每弹响一个音符温柔触发一次微光呼吸
    this.melody = [
      [392.00, 1.5, 196.00], [440.00, 0.5, 0], [392.00, 1.0, 246.94], [329.63, 3.0, 196.00],
      [392.00, 1.5, 196.00], [440.00, 0.5, 0], [392.00, 1.0, 246.94], [329.63, 3.0, 196.00],
      [587.33, 2.0, 146.83], [587.33, 1.0, 220.00], [493.88, 3.0, 196.00],
      [523.25, 2.0, 130.81], [523.25, 1.0, 196.00], [392.00, 3.0, 130.81],
      [440.00, 2.0, 174.61], [440.00, 1.0, 220.00], [523.25, 1.5, 174.61], [493.88, 0.5, 0], [440.00, 1.0, 220.00],
      [392.00, 1.5, 130.81], [440.00, 0.5, 0], [392.00, 1.0, 196.00], [329.63, 3.0, 130.81],
      [587.33, 2.0, 146.83], [587.33, 1.0, 220.00], [659.25, 1.5, 146.83], [587.33, 0.5, 0], [493.88, 1.0, 246.94],
      [523.25, 3.0, 130.81], [659.25, 3.0, 196.00],
      [523.25, 1.5, 130.81], [392.00, 0.5, 0], [329.63, 1.0, 196.00], [392.00, 1.5, 146.83], [349.23, 0.5, 0], [293.66, 1.0, 196.00],
      [261.63, 5.0, 130.81]
    ];
  }

  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    if (this.customUrl) {
      this.audioEl = new Audio(this.customUrl);
      this.audioEl.loop = true;
      this.audioEl.volume = 0.55;
      this.audioEl.play().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.master = this.ctx.createGain();
    this.master.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.master.gain.exponentialRampToValueAtTime(0.28, this.ctx.currentTime + 2.0);

    // 实时合成冬夜音乐厅卷积混响（ConvolverNode），让钢片琴/钢琴音色空灵温暖
    const sampleRate = this.ctx.sampleRate;
    const revLen = Math.floor(sampleRate * 2.8);
    const impulse = this.ctx.createBuffer(2, revLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chData = impulse.getChannelData(ch);
      for (let i = 0; i < revLen; i++) {
        const decay = Math.pow(1 - i / revLen, 2.8);
        chData[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = impulse;
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.setValueAtTime(0.42, this.ctx.currentTime);

    this.master.connect(this.ctx.destination);
    this.master.connect(this.reverb);
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.ctx.destination);
    this._scheduleNext();
  }

  _playBellNote(freq, duration, volume = 0.22) {
    if (!this.ctx || !freq || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.07, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(1.8, duration * 1.45));
    osc1.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(this.master);
    osc1.start(now);
    osc2.start(now);
    const stopAt = now + Math.max(2.0, duration * 1.5);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  _scheduleNext() {
    if (!this.isPlaying) return;
    const [freq, beats, bass] = this.melody[this.step];
    const dur = beats * 0.62;
    if (!this.isMuted && this.ctx && this.ctx.state === 'running') {
      this._playBellNote(freq, dur, 0.21);
      if (bass) this._playBellNote(bass, dur * 1.4, 0.1);
      this.pulse = Math.min(1.0, this.pulse + (bass ? 0.72 : 0.45));
    }
    this.step = (this.step + 1) % this.melody.length;
    setTimeout(() => this._scheduleNext(), dur * 1000);
  }

  // 入水瞬间清透竖琴/风铃滑音，音画卡点
  playSplashChime() {
    if (!this.ctx || this.isMuted) return;
    this.pulse = 1.0;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      setTimeout(() => {
        this._playBellNote(f, 2.2, 0.16 - idx * 0.015);
      }, idx * 55);
    });
  }

  // 点水荡漾时的极轻柔空灵水滴音（随机五声音阶，连点也不会吵）
  playWaterDrop() {
    if (!this.ctx || this.isMuted) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const f = pentatonic[Math.floor(Math.random() * pentatonic.length)];
    this._playBellNote(f, 1.35, 0.13);
  }

  // 点击礼盒掀盖冒星光时的清脆八音盒三音和弦
  playGiftChime() {
    if (!this.ctx || this.isMuted) return;
    this.pulse = Math.min(1.0, this.pulse + 0.65);
    const chords = [
      [523.25, 659.25, 783.99],
      [587.33, 739.99, 880.0],
      [659.25, 783.99, 987.77]
    ];
    const chord = chords[Math.floor(Math.random() * chords.length)];
    chord.forEach((f, idx) => {
      setTimeout(() => this._playBellNote(f, 1.8, 0.15 - idx * 0.02), idx * 65);
    });
  }

  // 点击树顶八芒星触发流星雨与钻石星花时的清透竖琴长琶音
  playStarburstChime() {
    if (!this.ctx || this.isMuted) return;
    this.pulse = 1.0;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98, 1975.53];
    notes.forEach((f, idx) => {
      setTimeout(() => this._playBellNote(f, 2.5, 0.16 - idx * 0.012), idx * 70);
    });
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.audioEl) this.audioEl.muted = this.isMuted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.26, now, 0.2);
    }
    return this.isMuted;
  }
}

// =========================================================================
// 3. UI 元素绑定
// =========================================================================
const container = document.getElementById('webgl-container');
const topBar = document.getElementById('topBar');
const introOverlay = document.getElementById('introOverlay');
const bottomGuide = document.getElementById('bottomGuide');
const modeBtn = document.getElementById('modeBtn');
const modeBtnText = document.getElementById('modeBtnText');
const subTip = document.getElementById('subTip');
const soundBtn = document.getElementById('soundBtn');

document.getElementById('brandTitle').textContent = GIFT_CONFIG.title;
document.getElementById('introHint').textContent = GIFT_CONFIG.introHint;

const music = new GentleMusicEngine(GIFT_CONFIG.musicUrl);

// =========================================================================
// 4. Three.js 场景、相机、HDR 后期泛光与环境光照
// =========================================================================
const isMobile = /Mobi|Android|iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent) || window.innerWidth < 680;
const MAX_DPR = isMobile ? 1.25 : 2;
const scene = new THREE.Scene();
const FOG_COLOR = new THREE.Color('#030712');
scene.background = FOG_COLOR;
// 极克制的指数雾，保持前景与礼盒色彩纯粹通透、不发灰
scene.fog = new THREE.FogExp2('#02050d', 0.011);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 220);
function getIdealCameraZ() {
  const aspect = window.innerWidth / window.innerHeight;
  return aspect < 0.72 ? 22.5 : (aspect < 1.1 ? 18.5 : 16.0);
}
camera.position.set(0, 3.0, getIdealCameraZ() * 0.68); // 开场低机位近景贴近湖面，点亮时电影级拉镜展开宏大视野

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
container.appendChild(renderer.domElement);

// PBR 环境反射（大幅压低环境灰光强度，避免给深色丝绒礼盒蒙上一层白灰膜）
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.28;

// 三点电影布光（高对比度、低环境灰，突出宝石与丝绒浓郁本色）
const ambientLight = new THREE.AmbientLight('#5674a8', 0.24);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight('#f7ebd8', 1.85);
keyLight.position.set(8, 15, 10);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#6c9de8', 1.15);
rimLight.position.set(-10, 8, -8);
scene.add(rimLight);

const treeCoreLight = new THREE.PointLight('#f0e2c8', 2.8, 16, 1.6);
treeCoreLight.position.set(0, 4.8, 0);
scene.add(treeCoreLight);

// 轨道交互控制器（丝滑阻尼、禁止钻到水底）
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.target.set(0, 2.8, 0);
controls.minDistance = 9.5;
controls.maxDistance = 30.0;
controls.minPolarAngle = Math.PI * 0.24;
controls.maxPolarAngle = Math.PI * 0.488; // 视角最低贴近水面，绝不穿帮
controls.autoRotate = true;
controls.autoRotateSpeed = 0.48;

// 后期电影级泛光（UnrealBloomPass）
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(
    Math.floor(window.innerWidth * (isMobile ? 0.5 : 1)),
    Math.floor(window.innerHeight * (isMobile ? 0.5 : 1))
  ),
  0.38, // 克制精准的星芒泛光，绝不再给礼盒糊白雾
  0.38,
  0.76  // 提高泛光阈值：只让最亮的树顶星、碎钻和金属高光泛光
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// =========================================================================
// 5. Shadertoy 殿堂级复刻：Nimitz《Auroras》3D 体积极光幕帘 + 无缝远山雪岭 + 3,500 颗远空繁星
// =========================================================================
const skyGeo = new THREE.SphereGeometry(115, 48, 32);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color('#020510') },
    uMidColor: { value: new THREE.Color('#061128') },
    uHorizonColor: { value: new THREE.Color('#0a1b3b') }
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    varying vec3 vWorldPos;

    // --- Nimitz《Auroras》经典三角折纸波 + 体积射线步进极光核心 ---
    mat2 mm2(in float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, s, -s, c);
    }

    float tri(in float x) {
      return clamp(abs(fract(x) - 0.5), 0.01, 0.49);
    }

    vec2 tri2(in vec2 p) {
      return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x)));
    }

    float triNoise2d(in vec2 p, float spd) {
      float z = 1.8;
      float z2 = 2.5;
      float rz = 0.0;
      p *= mm2(p.x * 0.06);
      vec2 bp = p;
      for (int i = 0; i < ${isMobile ? 3 : 4}; i++) {
        vec2 dg = tri2(bp * 1.85) * 0.75;
        dg *= mm2(uTime * spd);
        p -= dg / z2;
        bp *= 1.3;
        z2 *= 0.45;
        z *= 0.42;
        p *= 1.21 + (rz - 1.0) * 0.02;
        rz += tri(p.x + tri(p.y)) * z;
        p *= -mat2(0.95534, 0.29552, -0.29552, 0.95534);
      }
      return clamp(1.0 / pow(rz * 29.0, 1.3), 0.0, 0.55);
    }

    float hash21(vec2 n) {
      return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
    }

    // 3D 体积射线步进：生成真正垂挂苍穹、带竖直丝绸光柱纹理的立体极光幕帘
    // 配色严格定制为“冰岛罕见冰蓝 -> 星雾紫 -> 柔雾玫瑰粉”（100% 零绿/零橙）
    vec4 volumetricAurora(vec3 rd) {
      vec4 col = vec4(0.0);
      vec4 avgCol = vec4(0.0);
      // 极细腻微抖动，彻底消除顶部噪点颗粒感，呈现丝滑极光绸缎
      float dither = hash21(gl_FragCoord.xy) * 0.018;

      const int STEPS = ${isMobile ? 10 : 28};
      for (int i = 0; i < STEPS; i++) {
        float fi = float(i) * ${isMobile ? '2.7' : '1.0'};
        float pt = ((0.8 + pow(fi, 1.42) * 0.0026) / (rd.y * 2.0 + 0.42));
        pt -= dither;
        vec3 bpos = pt * rd;
        vec2 p = bpos.zx * 0.65;

        float rzt = triNoise2d(p, 0.042);
        vec4 col2 = vec4(0.0, 0.0, 0.0, rzt);

        float layerT = fi / 27.0;
        vec3 cBot = vec3(0.16, 0.46, 0.96); // 璀璨冰晶蓝
        vec3 cMid = vec3(0.44, 0.26, 0.86); // 梦幻星雾紫
        vec3 cTop = vec3(0.72, 0.34, 0.62); // 柔雾玫瑰粉顶梢
        vec3 bandCol = mix(cBot, cMid, smoothstep(0.0, 0.55, layerT));
        bandCol = mix(bandCol, cTop, smoothstep(0.48, 1.0, layerT));

        col2.rgb = bandCol * rzt;
        avgCol = mix(avgCol, col2, 0.5);
        col += avgCol * exp2(-fi * 0.068 - ${isMobile ? '1.38' : '2.38'}) * smoothstep(0.0, 4.5, fi);
      }

      col *= clamp(rd.y * 12.0 + 0.35, 0.0, 1.0);
      return col * 1.45;
    }

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = dir.y;

      // 1) 深邃午夜极夜苍穹底色（地平线自然融入冷蓝湖雾）
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(-0.04, 0.24, h));
      col = mix(col, uTopColor, smoothstep(0.24, 0.82, h));

      // 2) Nimitz 3D 体积极光幕帘（丝滑克制，壮阔又不抢圣诞树主角）
      if (h > 0.005) {
        vec4 aur = volumetricAurora(dir);
        float skyFade = smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.54, 0.90, h));
        col += aur.rgb * skyFade * 0.66;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `
});
const skyDome = new THREE.Mesh(skyGeo, skyMat);
skyDome.renderOrder = -10;
scene.add(skyDome);

// =========================================================================
// 5B. Inigo Quilez《Elevated》风格：真 3D 环绕积雪远山 + 按坡度积雪 + 山脚指数湖雾
// =========================================================================
function createElevatedMountains() {
  const segAngle = 192;
  const segRad = 24;
  const innerR = 40;
  const outerR = 88;

  // CPU 端无接缝 2D 分形山脊高度函数
  function mHash(x, z) {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function mNoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = mHash(ix, iz), b = mHash(ix + 1, iz);
    const c = mHash(ix, iz + 1), d = mHash(ix + 1, iz + 1);
    return (a + (b - a) * ux) + (c - a) * uz + (a - b - c + d) * ux * uz;
  }
  function ridgeFbm(x, z) {
    let v = 0, amp = 0.55, freq = 0.055;
    let weight = 1.0;
    for (let i = 0; i < 5; i++) {
      let n = 1.0 - Math.abs(mNoise(x * freq, z * freq) * 2.0 - 1.0);
      n = n * n * weight;
      weight = Math.min(1.0, Math.max(0.15, n * 1.8));
      v += n * amp;
      const nx = x * 1.6 - z * 1.2;
      const nz = x * 1.2 + z * 1.6;
      x = nx; z = nz;
      amp *= 0.48;
      freq *= 1.04;
    }
    return v;
  }

  const positions = [];
  const indices = [];
  for (let rIdx = 0; rIdx <= segRad; rIdx++) {
    const rv = rIdx / segRad; // 0(湖边) -> 1(极远山脊)
    const rad = innerR + rv * (outerR - innerR);
    // 山势包络：靠近湖边平滑沉入水下，中远段拔起雄伟雪峰，最外缘自然收落
    const radialEnv = Math.sin(rv * Math.PI) * Math.pow(rv, 0.55);

    for (let aIdx = 0; aIdx <= segAngle; aIdx++) {
      const ang = (aIdx / segAngle) * Math.PI * 2;
      const wx = Math.cos(ang) * rad;
      const wz = Math.sin(ang) * rad;

      const ridge = ridgeFbm(wx, wz);
      // 正前方稍微低一点留出更通透的极光天际，左右与后方群峰起伏更有电影构图感
      const viewWindow = 0.72 + 0.28 * (1.0 - Math.exp(-Math.pow(wx * 0.035, 2)));
      const wy = -0.6 + ridge * 19.5 * radialEnv * viewWindow;
      positions.push(wx, wy, wz);
    }
  }

  const stride = segAngle + 1;
  for (let rIdx = 0; rIdx < segRad; rIdx++) {
    for (let aIdx = 0; aIdx < segAngle; aIdx++) {
      const a = rIdx * stride + aIdx;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // 正确逆时针绕序，确保山体表面法线朝向天空
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMoonDir: { value: new THREE.Vector3(-0.32, 0.42, 0.85).normalize() },
      uFogColor: { value: new THREE.Color('#061229') }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uMoonDir;
      uniform vec3 uFogColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      // 细微雪面岩石肌理，让雪山更像真实航拍而非光滑塑料
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (N.y < 0.0) N = -N; // 双重保险确保法线始终朝上
        float h = vWorldPos.y;

        // 1) Elevated 物理积雪法则：平缓坡面与高海拔山脊覆盖清冷白雪，陡峭绝壁露出深蓝暗岩
        float microTex = vNoise(vWorldPos.xz * 0.28) * 0.16 + vNoise(vWorldPos.xz * 0.75) * 0.08;
        float slope = clamp(N.y, 0.0, 1.0);
        float snowLine = smoothstep(1.8, 6.8, h + microTex * 4.5);
        float slopeSnow = smoothstep(0.54, 0.82, slope + microTex * 0.35);
        float snowMask = clamp(snowLine * (0.42 + 0.58 * slopeSnow) + smoothstep(8.2, 13.5, h) * 0.55, 0.0, 1.0);

        vec3 rockCol = vec3(0.015, 0.028, 0.058);
        vec3 snowCol = vec3(0.26, 0.36, 0.56);

        // 2) 克制的冷月漫反射 + 极光紫蓝天光：既看清积雪山脊立体感，又绝不抢圣诞树中段焦点
        float diff = max(0.0, dot(N, uMoonDir));
        vec3 moonLit = vec3(0.62, 0.74, 0.96) * diff * (0.42 + snowMask * 0.68);
        vec3 auroraAmbient = vec3(0.12, 0.15, 0.32) * (0.35 + 0.65 * slope);

        vec3 baseCol = mix(rockCol, snowCol, snowMask);
        vec3 litCol = baseCol * (0.28 + moonLit) + auroraAmbient * (0.22 + snowMask * 0.34);

        // 3) 山脚指数级冬夜冷雾，自然沉入湖面零硬切线
        float lowMist = exp(-max(0.0, h) * 0.44);
        float camDist = length(cameraPosition - vWorldPos);
        float distFog = 1.0 - exp(-pow(camDist * 0.0095, 2.0));
        vec3 finalCol = mix(litCol, uFogColor, clamp(max(lowMist * 0.86, distFog * 0.48), 0.0, 0.92));

        float alpha = smoothstep(-0.35, 1.05, h);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `
  });

  return new THREE.Mesh(geo, mat);
}

const elevatedMountains = createElevatedMountains();
elevatedMountains.renderOrder = -3;
elevatedMountains.frustumCulled = false;
scene.add(elevatedMountains);

// 偶发划过极光夜空的浪漫流星（支持平时偶发 + 点树顶星触发多颗流星雨！）
const METEOR_POOL = 6;
const meteorPool = [];
for (let i = 0; i < METEOR_POOL; i++) {
  const mGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1, 0, 0)
  ]);
  const mMat = new THREE.LineBasicMaterial({
    color: i % 2 === 0 ? '#f7f0e2' : '#d6e8ff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending
  });
  const mLine = new THREE.Line(mGeo, mMat);
  mLine.frustumCulled = false;
  mLine.renderOrder = -8;
  scene.add(mLine);
  meteorPool.push({
    line: mLine,
    geo: mGeo,
    mat: mMat,
    active: false,
    age: 0,
    dur: 1.0,
    delay: 0,
    start: new THREE.Vector3(),
    vel: new THREE.Vector3()
  });
}
let ambientMeteorCooldown = 3.5;

function spawnMeteor(slot, delaySec = 0) {
  const m = meteorPool[slot];
  m.active = true;
  m.age = -delaySec;
  m.dur = 0.78 + Math.random() * 0.45;
  const side = Math.random() < 0.5 ? -1 : 1;
  m.start.set(
    side * (12 + Math.random() * 28),
    20 + Math.random() * 16,
    -38 - Math.random() * 24
  );
  m.vel.set(-side * (24 + Math.random() * 16), -(9 + Math.random() * 9), 4);
  m.mat.opacity = 0;
}

function triggerMeteorShower() {
  for (let i = 0; i < METEOR_POOL; i++) {
    spawnMeteor(i, i * 0.24 + Math.random() * 0.14);
  }
}

// 3,500 颗真正圆润锐利的 3D 远空恒星（彻底替代粗糙网格，绝无马赛克方块！）
const BG_STAR_COUNT = isMobile ? 2200 : 3500;
const bgStarPos = new Float32Array(BG_STAR_COUNT * 3);
const bgStarSize = new Float32Array(BG_STAR_COUNT);
const bgStarPhase = new Float32Array(BG_STAR_COUNT);
const bgStarCol = new Float32Array(BG_STAR_COUNT * 3);
for (let i = 0; i < BG_STAR_COUNT; i++) {
  // 仅分布在上半球与地平线附近，自然均匀球面分布
  const u = Math.random();
  const v = Math.random();
  const theta = u * Math.PI * 2;
  const phi = Math.acos(0.02 + v * 0.98); // y > 0.02
  const r = 92 + Math.random() * 14;
  bgStarPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  bgStarPos[i * 3 + 1] = r * Math.cos(phi);
  bgStarPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

  // 真实星等分布：绝大多数极纤细，极少数略亮
  bgStarSize[i] = Math.pow(Math.random(), 3.2) * 3.2 + 0.85;
  bgStarPhase[i] = Math.random() * Math.PI * 2;

  const tint = Math.random();
  if (tint < 0.55) { // 冷月白
    bgStarCol[i * 3] = 0.88; bgStarCol[i * 3 + 1] = 0.93; bgStarCol[i * 3 + 2] = 1.0;
  } else if (tint < 0.82) { // 淡冰蓝
    bgStarCol[i * 3] = 0.68; bgStarCol[i * 3 + 1] = 0.82; bgStarCol[i * 3 + 2] = 1.0;
  } else { // 极淡香槟暖白
    bgStarCol[i * 3] = 0.98; bgStarCol[i * 3 + 1] = 0.93; bgStarCol[i * 3 + 2] = 0.84;
  }
}
const bgStarGeo = new THREE.BufferGeometry();
bgStarGeo.setAttribute('position', new THREE.BufferAttribute(bgStarPos, 3));
bgStarGeo.setAttribute('aSize', new THREE.BufferAttribute(bgStarSize, 1));
bgStarGeo.setAttribute('aPhase', new THREE.BufferAttribute(bgStarPhase, 1));
bgStarGeo.setAttribute('aColor', new THREE.BufferAttribute(bgStarCol, 3));
const bgStarMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
  },
  vertexShader: `
    attribute float aSize;
    attribute float aPhase;
    attribute vec3 aColor;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vColor = aColor;
      float tw = 0.55 + 0.45 * sin(uTime * (0.9 + fract(aPhase) * 1.4) + aPhase * 6.0);
      vAlpha = tw * smoothstep(2.0, 14.0, position.y);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSize * uPixelRatio, 1.0, 5.5);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float core = exp(-d * d * 22.0);
      gl_FragColor = vec4(vColor, core * vAlpha * 0.85);
    }
  `
});
const bgStars = new THREE.Points(bgStarGeo, bgStarMat);
bgStars.frustumCulled = false;
bgStars.renderOrder = -9;
scene.add(bgStars);

// =========================================================================
// 6. Three.js 官方真实 3D 水面（Water.js + 高清无缝水波法线贴图 + 点水荡漾 + 暗夜月光波路）
// =========================================================================
const MAX_RIPPLES = 6;
const clickRipples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
let nextRippleSlot = 0;

// 加载本地高清无缝真实水波法线贴图
const waterNormalsTex = new THREE.TextureLoader().load('./vendor/three/textures/waternormals.jpg', (tex) => {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
});
waterNormalsTex.wrapS = THREE.RepeatWrapping;
waterNormalsTex.wrapT = THREE.RepeatWrapping;

// 斜照湖面的冷月方向（在远方暗夜里拉出温柔真实的粼粼月光波路）
const moonDir = new THREE.Vector3(-0.32, 0.24, -0.91).normalize();

const waterGeo = new THREE.CircleGeometry(48, isMobile ? 56 : 96);
const waterMirror = new Water(waterGeo, {
  textureWidth: isMobile ? 384 : Math.floor(window.innerWidth * Math.min(window.devicePixelRatio || 1, 1.5)),
  textureHeight: isMobile ? 384 : Math.floor(window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5)),
  waterNormals: waterNormalsTex,
  sunDirection: moonDir,
  sunColor: 0xdbe8ff,
  waterColor: 0x081b3a,
  distortionScale: 1.65,
  alpha: 1.0,
  fog: false
});

// 注入点水荡漾、开场砸水波纹，并适配全屏 HDR 泛光管线（避免双伽马发灰，保持深邃真水与零分割线）
waterMirror.material.uniforms.size.value = 3.2;
waterMirror.material.uniforms.uIgniteRipple = { value: 0 };
waterMirror.material.uniforms.uWaterGlow = { value: 0 };
waterMirror.material.uniforms.uRipples = { value: clickRipples };

waterMirror.material.fragmentShader = waterMirror.material.fragmentShader
  .replace(
    'uniform float size;',
    `uniform float size;
     uniform float uIgniteRipple;
     uniform float uWaterGlow;
     uniform vec4 uRipples[6];

     // TDM《Seascape》核心波浪整形：1.0 - abs(sin) 捏出锐利波峰与宽阔波谷，黄金旋转叠加
     float seascapeOctave(vec2 uv, float choppy) {
       vec2 wv = 1.0 - abs(sin(uv));
       vec2 swv = abs(cos(uv));
       wv = mix(wv, swv, wv);
       return pow(1.0 - pow(wv.x * wv.y, 0.65), choppy);
     }

     vec3 seascapeWaveDetail(vec2 p, float t) {
       mat2 rot = mat2(1.6, 1.2, -1.2, 1.6);
       vec2 uv = p * 0.24;
       float h0 = 0.0, hx = 0.0, hz = 0.0;
       float amp = 0.55;
       float eps = 0.06;
       for (int i = 0; i < ${isMobile ? 1 : 3}; i++) {
         float d = seascapeOctave((uv + t * 0.42), 2.4) + seascapeOctave((uv - t * 0.36), 2.4);
         float dx = seascapeOctave((uv + vec2(eps, 0.0) + t * 0.42), 2.4) + seascapeOctave((uv + vec2(eps, 0.0) - t * 0.36), 2.4);
         float dz = seascapeOctave((uv + vec2(0.0, eps) + t * 0.42), 2.4) + seascapeOctave((uv + vec2(0.0, eps) - t * 0.36), 2.4);
         h0 += d * amp;
         hx += dx * amp;
         hz += dz * amp;
         uv = rot * uv * 1.15;
         amp *= 0.36;
       }
       return vec3((hx - h0) / eps * 0.09, (hz - h0) / eps * 0.09, h0);
     }`
  )
  .replace(
    'vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );',
    `vec3 seaDetail = seascapeWaveDetail(worldPosition.xz, time);
     // 将官方 4 层无缝贴图法线与 Seascape 尖波峰法线融合，彻底告别单一贴图感
     vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.55, 1.0, 1.55 ) + vec3(seaDetail.x, 0.0, seaDetail.y) );
     vec2 wpXZ = worldPosition.xz;
     float distFromCenter = length(wpXZ);
     float clickHighlight = 0.0;

     // 开场砸入水面的真实双层冲击大水浪（删掉硬塑料圆环，纯由真水激起厚重且带破碎月光波峰的水浪）
     if (uIgniteRipple > 0.001 && uIgniteRipple < 1.0) {
       vec2 dir = distFromCenter > 0.001 ? wpXZ / distFromCenter : vec2(0.0);
       float dNoise = distFromCenter + (noise.x - noise.y) * 0.22;
       float waveR1 = uIgniteRipple * 22.0;
       float waveR2 = max(0.0, (uIgniteRipple - 0.09) * 19.5);

       float band1 = exp(-pow(dNoise - waveR1, 2.0) * 1.15);
       float band2 = exp(-pow(dNoise - waveR2, 2.0) * 1.65) * 0.65;
       float osc1 = sin((dNoise - waveR1) * 4.2);
       float osc2 = sin((dNoise - waveR2) * 5.0);

       float fadeOut = pow(1.0 - uIgniteRipple, 1.05);
       float imp = (osc1 * band1 + osc2 * band2) * fadeOut;
       surfaceNormal.xz += dir * imp * 0.68;

       // 波峰破碎的液态水晶月光（绝非实心死白环）
       float brokenTex = smoothstep(0.22, 0.84, noise.y * 0.5 + 0.5) * 0.72 + 0.28;
       float ridge = (pow(max(0.0, osc1), 3.0) * band1 + pow(max(0.0, osc2), 3.0) * band2) * fadeOut;
       clickHighlight += ridge * brokenTex * 0.36;
     }

     // 点水荡漾的“液态水晶涟漪”：纯物理折射 + 仅在迎光波峰闪出断续破碎的细碎水光（有阴阳明暗面，既不死白也不发黑）
     for (int i = 0; i < 6; i++) {
       vec4 rp = uRipples[i];
       float age = (time - rp.z) * 2.05;
       if (age > 0.0 && age < 3.0 && rp.w > 0.01) {
         vec2 dVec = wpXZ - rp.xy;
         float rawD = length(dVec);
         // 受真实水浪自然推歪，绝非圆规死圆
         float d = rawD + (noise.x - noise.y) * 0.16;
         vec2 dir = rawD > 0.001 ? dVec / rawD : vec2(0.0);

         float radius = age * 3.3;
         // 紧致优雅的 1~2 道主波峰
         float env = exp(-pow(d - radius, 2.0) * 3.2) * exp(-age * 1.05) * rp.w;
         float osc = sin((d - radius) * 6.0);
         surfaceNormal.xz += dir * osc * env * 0.52;

         // 迎光面方向因子：朝向圣诞树光源 (0,0) 与镜头方向的一侧才亮起细碎波光，背光侧自然暗下去
         vec2 toTree = normalize(-wpXZ + vec2(0.0001));
         float facingLight = smoothstep(-0.25, 0.85, dot(dir, toTree) * 0.65 + 0.35);
         // 用高频水波噪声把光环打碎成自然粼粼水丝，绝不是一条实心死白带
         float sparkleBreak = smoothstep(0.28, 0.82, noise.y * 0.5 + 0.5) * 0.72 + 0.28;
         float ridge = pow(max(0.0, osc), 4.0) * env;
         clickHighlight += ridge * facingLight * sparkleBreak * 0.34;
       }
     }
     surfaceNormal = normalize(surfaceNormal);`
  )
  .replace(
    'sunLight( surfaceNormal, eyeDirection, 100.0, 2.0, 0.5, diffuseLight, specularLight );',
    `sunLight( surfaceNormal, eyeDirection, 150.0, 1.45, 0.28, diffuseLight, specularLight );
     // 圣诞树主光打在真实水波与涟漪波峰上的细腻粼光
     vec3 treeDir = normalize(vec3(0.0, 5.5, 0.0) - worldPosition.xyz);
     vec3 treeRefl = normalize(reflect(-treeDir, surfaceNormal));
     float treeSpec = pow(max(0.0, dot(eyeDirection, treeRefl)), 76.0) * exp(-distFromCenter * 0.075) * uWaterGlow;
     specularLight += vec3(0.95, 0.91, 0.84) * treeSpec * 1.25;`
  )
  .replace(
    'vec3 albedo = mix( ( sunColor * diffuseLight * 0.3 + scatter ) * getShadowMask(), ( vec3( 0.1 ) + reflectionSample * 0.9 + reflectionSample * specularLight ), reflectance);',
    `vec3 linearRefl = pow(max(vec3(0.0), reflectionSample), vec3(1.52)) * 1.15;
     // TDM《Seascape》深海宝石蓝波峰次表面透光散射（SSS）：赋予湖水真实的清澈液态厚重感
     float crestMask = clamp((seaDetail.z - 0.80) * 0.62, 0.0, 1.0);
     vec3 sssColor = vec3(0.038, 0.125, 0.28) * crestMask * exp(-distFromCenter * 0.048) * (0.45 + 0.55 * uWaterGlow);
     vec3 waterBase = waterColor * 0.88 + sunColor * diffuseLight * 0.075 + sssColor;
     vec3 rippleTint = mix(vec3(0.58, 0.76, 0.98), vec3(0.94, 0.89, 0.80), clamp(clickHighlight * 2.2, 0.0, 1.0));
     vec3 albedo = mix(waterBase, linearRefl, reflectance) + specularLight * 0.32 + rippleTint * clickHighlight;`
  )
  .replace(
    'gl_FragColor = vec4( outgoingLight, alpha );',
    `float radialAlpha = 1.0 - smoothstep(14.0, 42.0, distFromCenter);
     float edgeAlpha = smoothstep(0.0, 0.05, eyeDirection.y);
     gl_FragColor = vec4( outgoingLight, clamp(alpha * radialAlpha * edgeAlpha, 0.0, 1.0) );`
  )
  .replace('#include <tonemapping_fragment>', '')
  .replace('#include <colorspace_fragment>', '');

waterMirror.material.transparent = true;
waterMirror.material.depthWrite = false;
waterMirror.material.needsUpdate = true;
waterMirror.renderOrder = -1;
waterMirror.rotation.x = -Math.PI / 2;
waterMirror.position.y = 0;
scene.add(waterMirror);

// 远方暗夜一轮极温柔的冷月光晕（呼应水面斜照下来的月光波路，克制不抢圣诞树）
const moonCanvas = document.createElement('canvas');
moonCanvas.width = 256;
moonCanvas.height = 256;
const mg = moonCanvas.getContext('2d');
const mGrad = mg.createRadialGradient(128, 128, 8, 128, 128, 124);
mGrad.addColorStop(0, 'rgba(246, 248, 255, 0.95)');
mGrad.addColorStop(0.16, 'rgba(224, 236, 255, 0.55)');
mGrad.addColorStop(0.45, 'rgba(148, 182, 232, 0.14)');
mGrad.addColorStop(1, 'rgba(10, 20, 45, 0)');
mg.fillStyle = mGrad;
mg.fillRect(0, 0, 256, 256);
const moonTex = new THREE.CanvasTexture(moonCanvas);
const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: moonTex,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  opacity: 0.58
}));
moonSprite.position.copy(moonDir).multiplyScalar(78);
moonSprite.scale.set(14, 14, 1);
scene.add(moonSprite);

// =========================================================================
// 7. 高定珠宝级 3D 圣诞树（26,000 颗 GPU 星尘 + 160 颗 3D PBR 珍珠水晶 + 雕塑星顶）
// =========================================================================
const treeGroup = new THREE.Group();
scene.add(treeGroup);

// 严格避雷色板（零绿、零橙、零刺眼荧光；提纯通透度，彻底告别发灰）
const COLOR_HEX = [
  '#f8fbff', // 0 纯净月光白
  '#f7e4be', // 1 高定香槟浅金（温润绝不发橙）
  '#84baff', // 2 透亮冰晶蓝
  '#4f7fd1', // 3 蓝宝石深冰蓝（深邃不发灰）
  '#f0c8de', // 4 法式柔雾玫瑰粉
  '#c4b5f5'  // 5 梦幻星雾紫
];
const COLORS_THREE = COLOR_HEX.map(h => new THREE.Color(h));

// --- (7A) 显卡级自定义 Shader 碎钻星尘（手机端 11,000 颗兼顾密度与 60 帧丝滑） ---
const PARTICLE_COUNT = isMobile ? 11000 : 26000;
const treePosArr = new Float32Array(PARTICLE_COUNT * 3);
const photoPosArr = new Float32Array(PARTICLE_COUNT * 3);
const colorArr = new Float32Array(PARTICLE_COUNT * 3);
const sizeArr = new Float32Array(PARTICLE_COUNT);
const metaArr = new Float32Array(PARTICLE_COUNT * 4); // [phase, speed, delay, role(0=树/1=星环)]
const photoBrightArr = new Float32Array(PARTICLE_COUNT);

function buildTreeParticleGeometry() {
  const TREE_H = 10.6;
  const BASE_R = 4.25;
  const TIERS = 12;

  let idx = 0;
  function setP(tx, ty, tz, colIdx, size, delay, isOrbit = 0) {
    if (idx >= PARTICLE_COUNT) return;
    const i3 = idx * 3;
    treePosArr[i3] = tx;
    treePosArr[i3 + 1] = ty;
    treePosArr[i3 + 2] = tz;

    // 初始占位合照坐标（加载照片后立刻覆写）
    photoPosArr[i3] = tx * 0.6;
    photoPosArr[i3 + 1] = ty;
    photoPosArr[i3 + 2] = tz * 0.2;

    const c = COLORS_THREE[colIdx];
    const jitter = 0.92 + Math.random() * 0.16;
    colorArr[i3] = Math.min(1, c.r * jitter);
    colorArr[i3 + 1] = Math.min(1, c.g * jitter);
    colorArr[i3 + 2] = Math.min(1, c.b * jitter);

    sizeArr[idx] = size;
    const i4 = idx * 4;
    metaArr[i4] = Math.random() * Math.PI * 2;
    metaArr[i4 + 1] = 0.8 + Math.random() * 1.8;
    metaArr[i4 + 2] = delay;
    metaArr[i4 + 3] = isOrbit;
    photoBrightArr[idx] = 0.85;
    idx++;
  }

  // 1) 12 层立体垂弧松枝（~72% 粒子）：底部轻触水面 y ≈ 0.08，层次极其绵密奢华
  const foliageTarget = Math.floor(PARTICLE_COUNT * 0.72);
  for (let i = 0; i < foliageTarget; i++) {
    // 偏向中下部更丰盈，顶部纤细挺拔
    const u = Math.pow(Math.random(), 0.78); // 0(底) -> 1(顶)
    const tierFloat = u * TIERS;
    const tierIdx = Math.floor(tierFloat);
    const tierFrac = tierFloat - tierIdx;

    // 每一层由多根放射状分支构成，呈现真实雪松优雅垂弧
    const branches = Math.max(5, Math.round(14 - u * 8));
    const branchId = Math.floor(Math.random() * branches);
    const branchBaseAngle = (branchId / branches) * Math.PI * 2 + tierIdx * 0.72;

    const radialFrac = Math.pow(Math.random(), 0.62); // 偏向枝条外缘更亮更密
    const maxR = Math.pow(1 - u * 0.95, 1.08) * BASE_R * (0.86 + (1 - tierFrac) * 0.22);
    const r = radialFrac * maxR;

    const angleSpread = (0.06 + radialFrac * 0.26) * (1 - u * 0.25);
    const angle = branchBaseAngle + (Math.random() - 0.5) * angleSpread;

    // 自然垂弧：树冠从 y ≈ 1.15 起向上展开，给底部树干与礼物盒留出优雅空间
    const droop = Math.pow(radialFrac, 2.0) * (0.68 * (1 - u * 0.65));
    const ty = Math.max(0.95, 1.25 + u * (TREE_H - 0.55) - droop + (Math.random() - 0.5) * 0.22);
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;

    // 配色层次：外缘枝梢月光银白与香槟米金，内芯深邃冰雾蓝，立体感拉满
    let colIdx;
    if (radialFrac > 0.82) {
      colIdx = Math.random() < 0.52 ? 0 : (Math.random() < 0.85 ? 1 : 4);
    } else if (radialFrac > 0.48) {
      colIdx = Math.random() < 0.5 ? 2 : (Math.random() < 0.8 ? 0 : 5);
    } else {
      colIdx = 3;
    }

    const sz = radialFrac > 0.85
      ? (1.6 + Math.random() * 2.2)
      : (1.0 + Math.random() * 1.5);

    setP(tx, ty, tz, colIdx, sz, u * 0.72 + Math.random() * 0.2, 0);
  }

  // 2) 双股高定香槟金 & 月光银流光丝带（~18% 粒子）
  const ribbonTarget = Math.floor(PARTICLE_COUNT * 0.18);
  for (let i = 0; i < ribbonTarget; i++) {
    const strand = i % 2;
    const u = i / ribbonTarget;
    const turns = 5.6;
    const angle = u * Math.PI * 2 * turns + strand * Math.PI;
    const r = Math.pow(1 - u * 0.955, 1.07) * (BASE_R + 0.16) + 0.06;

    // 绸带微幅宽度（像细密星尘织成的薄纱丝带）
    const bandY = (Math.random() - 0.5) * (0.38 * (1 - u * 0.55));
    const bandR = (Math.random() - 0.5) * 0.12;
    const ty = Math.max(1.05, 1.2 + u * (TREE_H - 0.42) + bandY);
    const tx = Math.cos(angle) * (r + bandR);
    const tz = Math.sin(angle) * (r + bandR);

    setP(tx, ty, tz, strand === 0 ? 1 : 0, 1.8 + Math.random() * 1.8, u * 0.82, 0);
  }

  // 3) 树周轻盈漂浮的星雾光尘 + 水面星光薄雾（剩余 ~10% 粒子，照片模式化作星环）
  while (idx < PARTICLE_COUNT) {
    const u = Math.random();
    const angle = Math.random() * Math.PI * 2;
    const r = (Math.pow(1 - u * 0.82, 1.0) * (BASE_R + 1.4)) + 0.6 + Math.random() * 2.4;
    const ty = 0.12 + u * (TREE_H + 1.2);
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;
    const colIdx = Math.random() < 0.4 ? 1 : (Math.random() < 0.75 ? 0 : 2);
    setP(tx, ty, tz, colIdx, 1.3 + Math.random() * 2.1, Math.random() * 0.9, 1);
  }
}

buildTreeParticleGeometry();

const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(treePosArr, 3));
particleGeo.setAttribute('aTreePos', new THREE.BufferAttribute(treePosArr, 3));
particleGeo.setAttribute('aPhotoPos', new THREE.BufferAttribute(photoPosArr, 3));
particleGeo.setAttribute('aColor', new THREE.BufferAttribute(colorArr, 3));
particleGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
particleGeo.setAttribute('aMeta', new THREE.BufferAttribute(metaArr, 4));
particleGeo.setAttribute('aPhotoBright', new THREE.BufferAttribute(photoBrightArr, 1));

const particleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uIgnite: { value: 0 }, // 0=水底蛰伏 -> 1=树完全点亮
    uMorph: { value: 0 },  // 0=圣诞树 -> 1=合照星尘拼图
    uPhotoFade: { value: 1 }, // 拍立得显影后轻微柔化后方粒子
    uMusicPulse: { value: 0 } // 声画联动微光呼吸
  },
  vertexShader: `
    attribute vec3 aTreePos;
    attribute vec3 aPhotoPos;
    attribute vec3 aColor;
    attribute float aSize;
    attribute vec4 aMeta;
    attribute float aPhotoBright;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uIgnite;
    uniform float uMorph;
    uniform float uPhotoFade;
    uniform float uMusicPulse;

    varying vec3 vColor;
    varying float vAlpha;

    // =========================================================================
    // Awwwards / Codrops 经典 3D Simplex Noise + 无散度 Curl Noise 流体场
    // =========================================================================
    vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i  = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod(i, 289.0);
      vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
        + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xxyy + s0.xyxy * sh.xxyy;
      vec4 a1 = b1.xxyy + s1.xyxy * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }

    vec3 snoiseVec3(vec3 x) {
      float s  = snoise(x);
      float s1 = snoise(x + vec3(31.416, -47.853, 12.93));
      float s2 = snoise(x + vec3(-15.932, 21.37, -71.28));
      return vec3(s, s1, s2);
    }

    vec3 curlNoise(vec3 p) {
      const float e = 0.12;
      vec3 dx = vec3(e, 0.0, 0.0);
      vec3 dy = vec3(0.0, e, 0.0);
      vec3 dz = vec3(0.0, 0.0, e);
      vec3 px0 = snoiseVec3(p - dx);
      vec3 px1 = snoiseVec3(p + dx);
      vec3 py0 = snoiseVec3(p - dy);
      vec3 py1 = snoiseVec3(p + dy);
      vec3 pz0 = snoiseVec3(p - dz);
      vec3 pz1 = snoiseVec3(p + dz);
      float x = py1.z - py0.z - pz1.y + pz0.y;
      float y = pz1.x - pz0.x - px1.z + px0.z;
      float z = px1.y - px0.y - py1.x + py0.x;
      return normalize(vec3(x, y, z) + vec3(0.0001));
    }

    void main() {
      float phase = aMeta.x;
      float speed = aMeta.y;
      float delay = aMeta.z;
      float isOrbit = aMeta.w;

      // 1) Awwwards 级 3D Curl Noise 流体星云成树：
      // 空间相近的粒子由同一股 3D 流体噪声决定唤醒时机与流场轨迹，像真实烟雾/星河在空气中舒展汇流！
      float spatialNoise = snoise(aTreePos * 0.28) * 0.5 + 0.5;
      float pDelay = spatialNoise * 0.28;
      float tRaw = clamp((uIgnite - pDelay) / (1.0 - pDelay), 0.0, 1.0);
      float easeIgnite = tRaw * tRaw * (3.0 - 2.0 * tRaw);

      // 起点：静卧在宽阔湖面下方的流光层
      vec3 waterOrigin = vec3(aTreePos.x * 1.45, -0.35 - spatialNoise * 0.85, aTreePos.z * 1.45);
      vec3 baseTreePos = mix(waterOrigin, aTreePos, easeIgnite);

      // 过程核心：无散度 Curl Noise 流体湍流（仅在过渡期间计算，静止时零显卡开销）
      float flowEnvelope = sin(easeIgnite * 3.14159265);
      vec3 treePos = baseTreePos;
      if (flowEnvelope > 0.001) {
        float flowAmp = pow(flowEnvelope, 1.25) * 3.85;
        vec3 curlField = curlNoise(baseTreePos * 0.22 + vec3(0.0, -uTime * 0.28, uTime * 0.14));
        treePos += curlField * flowAmp;
      }

      // 成型后极轻柔的呼吸与自然空气流动
      float sway = sin(uTime * 0.85 + phase) * 0.03 * (max(0.0, treePos.y) / 10.0) * easeIgnite;
      treePos.x += sway;
      treePos.z += cos(uTime * 0.78 + phase) * 0.03 * (max(0.0, treePos.y) / 10.0) * easeIgnite;

      float emergeFlash = flowEnvelope * 0.42;

      // 2) 万星聚合变形成合照（同样采用 3D Curl Noise 流体星云过渡！）
      float localMorph = clamp((uMorph - spatialNoise * 0.22) / 0.78, 0.0, 1.0);
      float easeMorph = localMorph * localMorph * (3.0 - 2.0 * localMorph);

      vec3 targetPhoto = aPhotoPos;
      if (isOrbit > 0.5) {
        float oa = uTime * 0.16 + phase;
        float oc = cos(oa), os = sin(oa);
        targetPhoto = vec3(
          aPhotoPos.x * oc - aPhotoPos.z * os,
          aPhotoPos.y + sin(uTime * 0.8 + phase) * 0.25,
          aPhotoPos.z * oc + aPhotoPos.x * os
        );
      }

      vec3 finalPos = mix(treePos, targetPhoto, easeMorph);
      float morphFlowEnv = sin(easeMorph * 3.14159265);
      if (morphFlowEnv > 0.001) {
        vec3 morphCurl = curlNoise(finalPos * 0.26 + vec3(uTime * 0.22, 0.0, -uTime * 0.18));
        finalPos += morphCurl * morphFlowEnv * 3.2;
      }

      vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      // 粒子大小随透视缩放，在流体翻涌中段略微饱满闪烁
      float twinkle = 0.62 + 0.38 * sin(uTime * speed * 2.2 + phase);
      float flowSizeBoost = 1.0 + (flowEnvelope + morphFlowEnv) * 0.28;
      float pSize = aSize * ${isMobile ? '1.18' : '1.0'} * flowSizeBoost * uPixelRatio * (26.0 / max(1.0, -mvPosition.z));
      gl_PointSize = clamp(pSize * (0.82 + 0.35 * twinkle), 1.0, 26.0);

      vColor = aColor * (0.85 + 0.35 * twinkle + emergeFlash + uMusicPulse * 0.16);

      // 透明度控制：水下部分自然隐藏，破水成流体星云时渐亮
      float aboveWater = smoothstep(-0.15, 0.35, finalPos.y);
      float alphaTree = aboveWater * smoothstep(0.0, 0.12, tRaw) * (0.42 + 0.58 * twinkle);
      float alphaPhoto = aPhotoBright * (isOrbit > 0.5 ? 0.65 : uPhotoFade);
      vAlpha = mix(alphaTree, alphaPhoto, easeMorph);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;

      // 锐利碎钻星芯 + 柔和极薄光晕（绝不糊白）
      float core = exp(-d * d * 26.0);
      float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4) * 0.42;
      float intensity = core + halo;

      gl_FragColor = vec4(vColor * intensity, vAlpha * intensity);
    }
  `
});

const treeParticles = new THREE.Points(particleGeo, particleMat);
treeParticles.frustumCulled = false;
treeParticles.renderOrder = 3;
treeGroup.add(treeParticles);

// --- (7B) 高定珠宝微雕挂饰三件套（温润珍珠 + 细长切割水晶泪滴坠 + 微型迪奥幸运星） ---
const PEARL_COUNT = 82;
const CRYSTAL_COUNT = 64;
const STARLET_COUNT = 38;

const pearlGeo = new THREE.SphereGeometry(0.11, 20, 20);
const pearlMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  metalness: 0.78,
  roughness: 0.18,
  envMapIntensity: 1.25
});
const pearlMesh = new THREE.InstancedMesh(pearlGeo, pearlMat, PEARL_COUNT);

// 施华洛世奇风格细长切割水晶泪滴坠（纵向优雅拉长）
const crystalGeo = new THREE.OctahedronGeometry(0.105, 0);
crystalGeo.scale(0.64, 1.95, 0.64);
const crystalMat = new THREE.MeshPhysicalMaterial({
  color: '#e2efff',
  emissive: '#6e9de0',
  emissiveIntensity: 0.36,
  metalness: 0.88,
  roughness: 0.06,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
  envMapIntensity: 1.7
});
const crystalMesh = new THREE.InstancedMesh(crystalGeo, crystalMat, CRYSTAL_COUNT);

// 微型迪奥幸运星吊坠（3D 立体尖锐星芒几何体，香槟浅金）
function createMiniStarGeometry() {
  const s = new THREE.Shape();
  const outer = 0.155, inner = 0.042;
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008
  });
  geo.center();
  return geo;
}
const starletGeo = createMiniStarGeometry();
const starletMat = new THREE.MeshStandardMaterial({
  color: '#f7e6c4',
  emissive: '#d6be92',
  emissiveIntensity: 0.55,
  metalness: 0.94,
  roughness: 0.14,
  envMapIntensity: 1.5
});
const starletMesh = new THREE.InstancedMesh(starletGeo, starletMat, STARLET_COUNT);

const ornamentData = [];
const dummy = new THREE.Object3D();

for (let i = 0; i < PEARL_COUNT; i++) {
  const u = 0.04 + (i / PEARL_COUNT) * 0.85;
  const angle = i * 2.39996 + 0.4;
  const r = Math.pow(1 - u * 0.94, 1.08) * 4.18 * (0.85 + Math.random() * 0.16);
  const y = 1.32 + u * 9.35;
  const s = (0.72 + Math.random() * 0.62) * (1 - u * 0.35);

  dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  pearlMesh.setMatrixAt(i, dummy.matrix);

  const pCol = i % 3 === 0 ? COLORS_THREE[1] : (i % 3 === 1 ? COLORS_THREE[0] : COLORS_THREE[4]);
  pearlMesh.setColorAt(i, pCol);

  ornamentData.push({
    mesh: 'pearl',
    index: i,
    pos: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
    baseScale: s,
    delay: u * 0.6 + 0.2
  });
}
pearlMesh.instanceColor.needsUpdate = true;
treeGroup.add(pearlMesh);

for (let i = 0; i < CRYSTAL_COUNT; i++) {
  const u = 0.06 + (i / CRYSTAL_COUNT) * 0.86;
  const angle = i * 3.88322 + 1.2;
  const r = Math.pow(1 - u * 0.94, 1.08) * 4.24 * (0.88 + Math.random() * 0.15);
  const y = 1.38 + u * 9.42;
  const s = (0.72 + Math.random() * 0.56) * (1 - u * 0.3);

  dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  crystalMesh.setMatrixAt(i, dummy.matrix);

  const cCol = i % 3 === 0 ? COLORS_THREE[2] : (i % 3 === 1 ? COLORS_THREE[0] : COLORS_THREE[5]);
  crystalMesh.setColorAt(i, cCol);

  ornamentData.push({
    mesh: 'crystal',
    index: i,
    pos: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
    baseScale: s,
    delay: u * 0.6 + 0.3
  });
}
crystalMesh.instanceColor.needsUpdate = true;
treeGroup.add(crystalMesh);

for (let i = 0; i < STARLET_COUNT; i++) {
  const u = 0.09 + (i / STARLET_COUNT) * 0.84;
  const angle = i * 1.912 + 0.7;
  const r = Math.pow(1 - u * 0.94, 1.08) * 4.32 * (0.92 + Math.random() * 0.12);
  const y = 1.48 + u * 9.35;
  const s = (0.78 + Math.random() * 0.5) * (1 - u * 0.25);

  dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  starletMesh.setMatrixAt(i, dummy.matrix);

  ornamentData.push({
    mesh: 'starlet',
    index: i,
    pos: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
    baseScale: s,
    delay: u * 0.55 + 0.35
  });
}
treeGroup.add(starletMesh);

// --- (7B-1) 巴黎高定核心：两条 3D 液态流动丝绸缎带 + 5层水晶吊灯垂坠珠宝星链 ---
const coutureGroup = new THREE.Group();
treeGroup.add(coutureGroup);

function createLiquidSilkRibbon(strandOffset, ribbonWidth, baseHex, rimHex) {
  const segs = 260;
  const turns = 5.1;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0(底) -> 1(顶)
    const ang = u * Math.PI * 2 * turns + strandOffset;
    const rad = Math.pow(1 - u * 0.955, 1.07) * 4.46 + 0.12;
    const y = 1.25 + u * 9.65;

    // 丝带宽度在两头自然收尖，中间舒展飘逸
    const taper = Math.sin(u * Math.PI);
    const halfW = ribbonWidth * (0.35 + 0.65 * Math.pow(taper, 0.55)) * (1 - u * 0.42);

    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const outX = Math.cos(ang);
    const outZ = Math.sin(ang);

    // 丝带上下两个边缘顶点（微微向外倾斜，承接高光）
    positions.push(cx + outX * 0.04, y - halfW, cz + outZ * 0.04);
    positions.push(cx - outX * 0.04, y + halfW, cz - outZ * 0.04);

    normals.push(outX, -0.18, outZ);
    normals.push(outX, 0.18, outZ);

    uvs.push(u, 0);
    uvs.push(u, 1);

    if (i < segs) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPulse: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uRimColor: { value: new THREE.Color(rimHex) }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // 丝绸在夜风中的极其轻柔波浪起伏
        float wave = sin(uv.x * 26.0 - uTime * 1.65) * 0.045 * sin(uv.x * 3.14159);
        pos += normal * wave;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vNormalDir = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        // 丝带横截面：中间如薄纱半透，上下边缘带精致金属滚边金辉
        float edgeDist = abs(vUv.y - 0.5) * 2.0;
        float silkBody = pow(1.0 - edgeDist, 1.2) * 0.38;
        float goldEdge = smoothstep(0.68, 0.98, edgeDist) * (1.0 - smoothstep(0.98, 1.0, edgeDist)) * 0.95;

        // 菲涅尔丝绸光泽 + 沿丝带缓缓向上流淌的流光脉冲
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalDir), normalize(vViewDir))), 1.8);
        float flowWave = 0.55 + 0.45 * sin(vUv.x * 22.0 - uTime * 2.1);
        float musicGlow = 1.0 + uPulse * 0.55;

        // 首尾自然渐隐
        float endsFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));

        vec3 col = mix(uBaseColor, uRimColor, clamp(goldEdge + fresnel * 0.65, 0.0, 1.0));
        float alpha = (silkBody + goldEdge * 0.85 + fresnel * 0.25) * flowWave * endsFade * uOpacity * musicGlow;
        gl_FragColor = vec4(col * (0.9 + goldEdge * 0.6) * musicGlow, clamp(alpha, 0.0, 0.88));
      }
    `
  });

  return new THREE.Mesh(geo, mat);
}

const silkRibbonGold = createLiquidSilkRibbon(0.0, 0.145, '#e8cfa0', '#fff7e6');
const silkRibbonSilver = createLiquidSilkRibbon(Math.PI, 0.095, '#8ab6f2', '#eef6ff');
silkRibbonGold.renderOrder = 4;
silkRibbonSilver.renderOrder = 4;
coutureGroup.add(silkRibbonGold);
coutureGroup.add(silkRibbonSilver);

// 5 层水晶吊灯式“垂坠珠宝星链”（自然悬链线弧 + 细密微光珠粒）
const chainBeadPositions = [];
const chainTiers = [
  { u: 0.12, swags: 8, sag: 0.52 },
  { u: 0.28, swags: 7, sag: 0.46 },
  { u: 0.45, swags: 6, sag: 0.40 },
  { u: 0.62, swags: 5, sag: 0.34 },
  { u: 0.77, swags: 4, sag: 0.26 }
];

const chainLineMat = new THREE.LineBasicMaterial({
  color: '#f2e2c2',
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending
});
const chainLines = [];

chainTiers.forEach((tier, tIdx) => {
  const yBase = 1.32 + tier.u * 9.35;
  const rBase = Math.pow(1 - tier.u * 0.94, 1.08) * 4.35;
  const rotOff = tIdx * 0.55;

  for (let s = 0; s < tier.swags; s++) {
    const a0 = rotOff + (s / tier.swags) * Math.PI * 2;
    const a1 = rotOff + ((s + 1) / tier.swags) * Math.PI * 2;
    const pts = [];
    const steps = 16;

    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const a = a0 + (a1 - a0) * f;
      // 悬链线自然下垂弧度
      const sag = Math.sin(f * Math.PI) * tier.sag;
      const r = rBase + Math.sin(f * Math.PI) * 0.14;
      const pt = new THREE.Vector3(Math.cos(a) * r, yBase - sag, Math.sin(a) * r);
      pts.push(pt);
      if (k > 0 && k < steps && k % 2 === 0) {
        chainBeadPositions.push(pt);
      }
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(lineGeo, chainLineMat);
    coutureGroup.add(line);
    chainLines.push(line);
  }
});

// 镶嵌在垂坠星链上的极细香槟碎钻微珠（单次 InstancedMesh 绘制）
const beadGeo = new THREE.SphereGeometry(0.036, 10, 10);
const beadMat = new THREE.MeshStandardMaterial({
  color: '#fff6e4',
  emissive: '#e8d4ad',
  emissiveIntensity: 0.75,
  metalness: 0.9,
  roughness: 0.12
});
const chainBeadsMesh = new THREE.InstancedMesh(beadGeo, beadMat, chainBeadPositions.length);
chainBeadPositions.forEach((pt, idx) => {
  dummy.position.copy(pt);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  chainBeadsMesh.setMatrixAt(idx, dummy.matrix);
});
coutureGroup.add(chainBeadsMesh);

// --- (7B-2) 精致树干 + 浮于湖面的 9 个高定丝带礼物盒 ---
const basePropsGroup = new THREE.Group();
treeGroup.add(basePropsGroup);

// 高定方案 A：交织生长的“香槟金/铂金银雕塑树干 + 贴水舒展流光晶根”（彻底告别透明直柱）
const trunkGroup = new THREE.Group();
basePropsGroup.add(trunkGroup);

// 构造由粗渐细的变半径 3D 雕塑枝干网格（底部树根舒展 -> 中段扭转交织 -> 顶部优雅分叉托起树冠）
function createTaperedBranchGeometry(curve, tubularSegs, radialSegs, rStart, rMid, rEnd) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, P);
    // 根部优雅收尖入水 -> 主干浑厚有力 -> 顶部枝梢纤细融入树冠
    const r = u < 0.25
      ? rStart + (rMid - rStart) * (u / 0.25)
      : rMid + (rEnd - rMid) * Math.pow((u - 0.25) / 0.75, 0.85);

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      positions.push(P.x + r * N.x, P.y + r * N.y, P.z + r * N.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(u, j / radialSegs);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = (radialSegs + 1) * i + j;
      const b = (radialSegs + 1) * (i + 1) + j;
      const c = (radialSegs + 1) * (i + 1) + (j + 1);
      const d = (radialSegs + 1) * i + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

const goldTrunkMat = new THREE.MeshPhysicalMaterial({
  color: '#e6d2ae',
  emissive: '#4d3e26',
  emissiveIntensity: 0.28,
  metalness: 0.88,
  roughness: 0.22,
  clearcoat: 0.35,
  clearcoatRoughness: 0.18,
  envMapIntensity: 0.95
});

const silverTrunkMat = new THREE.MeshPhysicalMaterial({
  color: '#cfe0fa',
  emissive: '#283e63',
  emissiveIntensity: 0.32,
  metalness: 0.86,
  roughness: 0.2,
  clearcoat: 0.4,
  clearcoatRoughness: 0.15,
  envMapIntensity: 1.05
});

// 贴着交织主干缓缓向上流淌的月光冰蓝流光脉络着色器
const rootFlowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPulse: { value: 0 }
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vNormalDir = normalize(mat3(modelMatrix) * normal);
      vViewDir = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uPulse;
    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;
    void main() {
      float fresnel = pow(1.0 - abs(dot(normalize(vNormalDir), normalize(vViewDir))), 2.0);
      float flow = pow(sin(vUv.x * 16.0 - uTime * 2.4) * 0.5 + 0.5, 3.0);
      float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
      vec3 col = mix(vec3(0.48, 0.72, 1.0), vec3(0.96, 0.90, 0.78), flow);
      float alpha = (0.18 + flow * 0.62 + fresnel * 0.38) * ends * (0.72 + uPulse * 0.45);
      gl_FragColor = vec4(col * (1.0 + uPulse * 0.4), clamp(alpha, 0.0, 0.9));
    }
  `
});

// 生成 6 根优雅交织的雕塑主干（4 根香槟浅金 + 2 根铂金月光银）
for (let s = 0; s < 6; s++) {
  const baseAng = (s / 6) * Math.PI * 2 + (s % 2) * 0.18;
  const twist = (s % 2 === 0 ? 1 : 0.85) * 2.35;
  const rootLen = 0.92 + (s % 3) * 0.18;
  const topSpread = 0.72 + (s % 2) * 0.25;
  const topHeight = 2.85 + (s % 3) * 0.28;

  const ctrlPts = [
    // 1. 根梢自然扎进水下
    new THREE.Vector3(Math.cos(baseAng - 0.18) * (rootLen + 0.22), -0.10, Math.sin(baseAng - 0.18) * (rootLen + 0.22)),
    // 2. 贴着水面微微拱起的优雅树根
    new THREE.Vector3(Math.cos(baseAng) * rootLen, 0.12, Math.sin(baseAng) * rootLen),
    // 3. 向中心收束聚拢
    new THREE.Vector3(Math.cos(baseAng + twist * 0.28) * 0.34, 0.72, Math.sin(baseAng + twist * 0.28) * 0.34),
    // 4. 纤细挺拔的扭转交织树腰
    new THREE.Vector3(Math.cos(baseAng + twist * 0.65) * 0.20, 1.55, Math.sin(baseAng + twist * 0.65) * 0.20),
    // 5. 向上微微张开承托树冠
    new THREE.Vector3(Math.cos(baseAng + twist * 0.92) * 0.36, 2.28, Math.sin(baseAng + twist * 0.92) * 0.36),
    // 6. 枝梢舒展融入星尘松枝
    new THREE.Vector3(Math.cos(baseAng + twist * 1.15) * topSpread, topHeight, Math.sin(baseAng + twist * 1.15) * topSpread)
  ];

  const curve = new THREE.CatmullRomCurve3(ctrlPts);
  const isSilver = s % 3 === 1;
  const branchGeo = createTaperedBranchGeometry(curve, 56, 10, 0.025, isSilver ? 0.068 : 0.088, 0.014);
  const branchMesh = new THREE.Mesh(branchGeo, isSilver ? silverTrunkMat : goldTrunkMat);
  trunkGroup.add(branchMesh);

  // 为其中 3 根主干贴身缠绕一缕向上流动的月光晶脉
  if (s % 2 === 0) {
    const veinGeo = createTaperedBranchGeometry(curve, 52, 8, 0.015, 0.032, 0.012);
    const veinMesh = new THREE.Mesh(veinGeo, rootFlowMat);
    veinMesh.position.y += 0.01;
    trunkGroup.add(veinMesh);
  }
}

// 水面根心处极低调的微光星环（柔化树根入水点）
const trunkBaseRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.62, 0.010, 12, 64),
  new THREE.MeshBasicMaterial({
    color: '#e8d8ba',
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending
  })
);
trunkBaseRing.rotation.x = Math.PI / 2;
trunkBaseRing.position.y = 0.03;
trunkGroup.add(trunkBaseRing);

// 程序化高定“丝绒菱格暗纹”凹凸贴图（让礼盒拥有奢侈品织物压花质感，彻底告别平淡纯色块）
function createVelvetPatternTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, s, s);

  // 细腻丝绒纤维噪点
  for (let i = 0; i < 3600; i++) {
    const v = 112 + Math.floor(Math.random() * 32);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * s, Math.random() * s, 2, 1);
  }

  // 优雅菱格暗纹压花线条
  g.strokeStyle = 'rgba(215, 215, 215, 0.35)';
  g.lineWidth = 1.4;
  const step = 32;
  for (let i = -s; i < s * 2; i += step) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + s, s);
    g.stroke();

    g.beginPath();
    g.moveTo(i + s, 0);
    g.lineTo(i, s);
    g.stroke();
  }

  // 菱格交点微压花星点
  g.fillStyle = 'rgba(235, 235, 235, 0.4)';
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      g.beginPath();
      g.arc(x, y, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}
const velvetBumpTex = createVelvetPatternTexture();

// 构造 Awwwards 高定圆角礼盒（RoundedBoxGeometry 微圆角倒角 + 丝绒菱格压花 + 铰链盒盖 + 盒心暖光）
const GIFT_STYLES = [
  { box: '#701228', trim: '#e6cda0', ribbon: '#ead3a8', emissive: '#1a0308' }, // 0 浓郁勃艮第丝绒红酒 + 拉丝香槟金
  { box: '#0c2457', trim: '#d6e5ff', ribbon: '#e0ebff', emissive: '#030a1c' }, // 1 深邃皇室丝绒海蓝   + 铂金星银
  { box: '#ebe1d0', trim: '#c7ac7e', ribbon: '#7c162e', emissive: '#171310' }, // 2 温润香槟奶油白     + 丝绒酒红丝带
  { box: '#87465e', trim: '#e8d5b0', ribbon: '#eeddbe', emissive: '#1c0c13' }, // 3 莫兰迪干枯玫瑰丝绒 + 浅香槟金
  { box: '#351b5e', trim: '#cddeff', ribbon: '#dde9ff', emissive: '#0e061d' }  // 4 浓郁午夜紫罗兰     + 月光银
];

function createGiftBox(w, h, d, style) {
  const g = new THREE.Group();
  const bevel = Math.min(w, h, d) * 0.065;

  // 深邃丝绒菱格压花材质（带真实凹凸纹理与圆润棱边高光）
  const boxMat = new THREE.MeshPhysicalMaterial({
    color: style.box,
    emissive: style.emissive,
    emissiveIntensity: 0.14,
    bumpMap: velvetBumpTex,
    bumpScale: 0.015,
    metalness: 0.08,
    roughness: 0.48,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.38
  });

  // 高反光锻面金属丝带材质
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: style.ribbon,
    emissive: style.ribbon,
    emissiveIntensity: 0.08,
    metalness: 0.86,
    roughness: 0.2,
    clearcoat: 0.4,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.9
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: style.trim,
    emissive: style.trim,
    emissiveIntensity: 0.15,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 0.95
  });

  // 1) 圆角倒角盒身
  const bodyH = h * 0.78;
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, bodyH, d, 3, bevel), boxMat);
  body.position.y = bodyH * 0.5;
  g.add(body);

  // 盒身竖向十字锻面丝带
  const ribW = Math.min(w, d) * 0.14;
  const bodyRibX = new THREE.Mesh(new RoundedBoxGeometry(w * 1.022, bodyH * 0.99, ribW, 2, 0.012), ribbonMat);
  bodyRibX.position.y = bodyH * 0.5;
  g.add(bodyRibX);

  const bodyRibZ = new THREE.Mesh(new RoundedBoxGeometry(ribW, bodyH * 0.99, d * 1.022, 2, 0.012), ribbonMat);
  bodyRibZ.position.y = bodyH * 0.5;
  g.add(bodyRibZ);

  // 盒心暖光内衬（点击掀开盒盖时从里面柔和亮起！）
  const innerGlowMat = new THREE.MeshBasicMaterial({
    color: '#fff3d6',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending
  });
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, d * 0.86), innerGlowMat);
  innerGlow.rotation.x = -Math.PI / 2;
  innerGlow.position.y = bodyH + 0.005;
  g.add(innerGlow);

  // 2) 独立铰链盒盖组（支点位于盒盖后沿，点礼盒时优雅向后掀开！）
  const lidH = h * 0.24;
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, bodyH, -d * 0.53);
  g.add(lidPivot);

  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0, d * 0.53);
  lidPivot.add(lidGroup);

  const lid = new THREE.Mesh(new RoundedBoxGeometry(w * 1.07, lidH, d * 1.07, 3, bevel * 0.85), boxMat);
  lid.position.y = lidH * 0.5;
  lidGroup.add(lid);

  // 盒盖下沿极细金属镶边
  const trim = new THREE.Mesh(new RoundedBoxGeometry(w * 1.088, 0.022, d * 1.088, 2, 0.008), trimMat);
  trim.position.y = 0.014;
  lidGroup.add(trim);

  // 盒盖十字缎面丝带
  const lidRibX = new THREE.Mesh(new RoundedBoxGeometry(w * 1.095, lidH * 1.04, ribW, 2, 0.012), ribbonMat);
  lidRibX.position.y = lidH * 0.52;
  lidGroup.add(lidRibX);

  const lidRibZ = new THREE.Mesh(new RoundedBoxGeometry(ribW, lidH * 1.04, d * 1.095, 2, 0.012), ribbonMat);
  lidRibZ.position.y = lidH * 0.52;
  lidGroup.add(lidRibZ);

  // 3) 蓬松优雅的四瓣立体锻面蝴蝶结 + 两条垂落盒侧的飘带尾
  const bowScale = Math.min(w, d) * 0.23;
  const petalGeo = new THREE.TorusGeometry(bowScale, bowScale * 0.22, 12, 32);
  petalGeo.scale(1.32, 0.82, 0.52);

  const angles = [0, Math.PI, Math.PI * 0.36, -Math.PI * 0.64];
  angles.forEach((ang, idx) => {
    const petal = new THREE.Mesh(petalGeo, ribbonMat);
    const isMain = idx < 2;
    const dist = bowScale * (isMain ? 0.84 : 0.64);
    petal.position.set(
      Math.cos(ang) * dist,
      lidH + bowScale * (isMain ? 0.38 : 0.30),
      Math.sin(ang) * dist
    );
    petal.rotation.set(0.32, -ang, isMain ? 0.4 : 0.24);
    if (!isMain) petal.scale.setScalar(0.76);
    lidGroup.add(petal);
  });

  // 两条沿盒盖延伸并微微垂向盒侧的飘逸丝带尾
  const tailGeo = new THREE.BoxGeometry(bowScale * 1.48, 0.016, ribW * 0.72);
  const tail1 = new THREE.Mesh(tailGeo, ribbonMat);
  tail1.position.set(bowScale * 0.82, lidH + 0.025, bowScale * 0.44);
  tail1.rotation.set(0.08, -0.52, -0.1);
  lidGroup.add(tail1);

  const tail2 = new THREE.Mesh(tailGeo, ribbonMat);
  tail2.position.set(-bowScale * 0.82, lidH + 0.025, -bowScale * 0.40);
  tail2.rotation.set(-0.08, -0.58, 0.1);
  lidGroup.add(tail2);

  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(bowScale * 0.33, 16, 16), ribbonMat);
  bowKnot.scale.set(1, 0.76, 1);
  bowKnot.position.y = lidH + bowScale * 0.24;
  lidGroup.add(bowKnot);

  g.userData.lidPivot = lidPivot;
  g.userData.innerGlowMat = innerGlowMat;
  g.userData.openTimer = 0; // > 0 时保持优雅掀盖状态
  g.userData.openAmount = 0;
  g.userData.boxHeight = h;

  return g;
}

// 礼盒掀盖时涌出的魔法星尘粒子系统（支持同时点开多个礼盒！）
const GIFT_SPARK_COUNT = 220;
const gSparkPos = new Float32Array(GIFT_SPARK_COUNT * 3);
const gSparkVel = new Float32Array(GIFT_SPARK_COUNT * 3);
const gSparkCol = new Float32Array(GIFT_SPARK_COUNT * 3);
const gSparkLife = new Float32Array(GIFT_SPARK_COUNT);
let gSparkCursor = 0;

const gSparkGeo = new THREE.BufferGeometry();
gSparkGeo.setAttribute('position', new THREE.BufferAttribute(gSparkPos, 3));
gSparkGeo.setAttribute('aColor', new THREE.BufferAttribute(gSparkCol, 3));
gSparkGeo.setAttribute('aLife', new THREE.BufferAttribute(gSparkLife, 1));

const gSparkMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
  vertexShader: `
    attribute vec3 aColor;
    attribute float aLife;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vLife;
    void main() {
      vColor = aColor;
      vLife = clamp(aLife, 0.0, 1.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((12.0 + vLife * 26.0) * uPixelRatio / max(1.0, -mv.z), 1.0, 22.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vLife;
    void main() {
      if (vLife <= 0.01) discard;
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float core = exp(-d * d * 20.0);
      gl_FragColor = vec4(vColor * (1.0 + core * 0.8), core * vLife);
    }
  `
});
const giftSparkPoints = new THREE.Points(gSparkGeo, gSparkMat);
giftSparkPoints.frustumCulled = false;
giftSparkPoints.renderOrder = 5;
scene.add(giftSparkPoints);

// 9 个礼盒各自的“冬夜盲盒好运签”（温馨、克制、零压力、朋友阶段最舒服的表达）
const GIFT_WISHES = [
  '✦ 今日份好运已签收',
  '✦ 愿你这个冬天手脚暖暖的',
  '✦ 记得好好吃饭，别总熬夜',
  '✦ 坏天气退散，好心情常驻',
  '✦ 一切都会顺顺利利的',
  '✦ 提前祝刘小姐圣诞快乐',
  '✦ 愿你永远自在、开心',
  '✦ 下雪天也要有热奶茶',
  '✦ 所有的期待都会慢慢实现'
];

// 为每个礼盒生成高定半透明悬浮微光盲盒签 Sprite
function createWishLabelSprite(text) {
  const cw = 640, ch = 128;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d');

  // 极克制的磨砂玻璃胶囊底 + 香槟金细边
  const r = 42, padX = 24, padY = 22, bw = cw - padX * 2, bh = ch - padY * 2;
  g.beginPath();
  g.moveTo(padX + r, padY);
  g.lineTo(padX + bw - r, padY);
  g.quadraticCurveTo(padX + bw, padY, padX + bw, padY + r);
  g.lineTo(padX + bw, padY + bh - r);
  g.quadraticCurveTo(padX + bw, padY + bh, padX + bw - r, padY + bh);
  g.lineTo(padX + r, padY + bh);
  g.quadraticCurveTo(padX, padY + bh, padX, padY + bh - r);
  g.lineTo(padX, padY + r);
  g.quadraticCurveTo(padX, padY, padX + r, padY);
  g.closePath();

  g.fillStyle = 'rgba(7, 15, 34, 0.72)';
  g.fill();
  g.strokeStyle = 'rgba(238, 224, 196, 0.62)';
  g.lineWidth = 2.2;
  g.stroke();

  g.fillStyle = '#f8f2e6';
  g.font = '400 32px "PingFang SC", "Songti SC", "Microsoft YaHei", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, cw / 2, ch / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(3.4, 0.68, 1);
  sp.renderOrder = 10;
  sp.visible = false;
  return sp;
}

// 树顶八芒星点击彩蛋：慢动作钻石星花（月光银 + 香槟金 + 冰晶蓝，绝不土味）
const STARBURST_COUNT = 260;
const sbPos = new Float32Array(STARBURST_COUNT * 3);
const sbVel = new Float32Array(STARBURST_COUNT * 3);
const sbCol = new Float32Array(STARBURST_COUNT * 3);
const sbLife = new Float32Array(STARBURST_COUNT);
let starburstActive = false;

const sbGeo = new THREE.BufferGeometry();
sbGeo.setAttribute('position', new THREE.BufferAttribute(sbPos, 3));
sbGeo.setAttribute('aColor', new THREE.BufferAttribute(sbCol, 3));
sbGeo.setAttribute('aLife', new THREE.BufferAttribute(sbLife, 1));
const sbMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
  vertexShader: `
    attribute vec3 aColor;
    attribute float aLife;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vLife;
    void main() {
      vColor = aColor;
      vLife = clamp(aLife, 0.0, 1.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((14.0 + vLife * 30.0) * uPixelRatio / max(1.0, -mv.z), 1.0, 24.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vLife;
    void main() {
      if (vLife <= 0.01) discard;
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float core = exp(-d * d * 20.0);
      gl_FragColor = vec4(vColor * (1.0 + core * 0.9), core * vLife);
    }
  `
});
const starburstPoints = new THREE.Points(sbGeo, sbMat);
starburstPoints.frustumCulled = false;
starburstPoints.renderOrder = 6;
starburstPoints.visible = false;
scene.add(starburstPoints);

function triggerTopStarCelebration() {
  starburstActive = true;
  starburstPoints.visible = true;
  triggerMeteorShower();
  music.playStarburstChime();

  const originY = 11.45;
  for (let i = 0; i < STARBURST_COUNT; i++) {
    const i3 = i * 3;
    // 球面优雅绽放，随后像慢动作细碎钻石雨缓缓飘落
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const spd = 1.6 + Math.random() * 3.8;

    sbPos[i3] = 0;
    sbPos[i3 + 1] = originY;
    sbPos[i3 + 2] = 0;

    sbVel[i3] = Math.sin(phi) * Math.cos(theta) * spd;
    sbVel[i3 + 1] = Math.cos(phi) * spd * 0.85 + 1.2;
    sbVel[i3 + 2] = Math.sin(phi) * Math.sin(theta) * spd;

    const c = i % 3 === 0 ? COLORS_THREE[1] : (i % 3 === 1 ? COLORS_THREE[0] : (i % 5 === 0 ? COLORS_THREE[4] : COLORS_THREE[2]));
    sbCol[i3] = c.r;
    sbCol[i3 + 1] = c.g;
    sbCol[i3 + 2] = c.b;
    sbLife[i] = 1.0 + Math.random() * 0.7;
  }
  sbGeo.attributes.position.needsUpdate = true;
  sbGeo.attributes.aColor.needsUpdate = true;
  sbGeo.attributes.aLife.needsUpdate = true;
}

function triggerGiftBoxOpen(box) {
  box.userData.openTimer = 3.6; // 优雅掀开 3.6 秒后缓缓合上
  box.userData.wishAge = 0.001; // 激活对应盲盒暖心签缓缓飘升
  music.playGiftChime();

  // 从礼盒顶部涌出 45 颗香槟金与月光星尘
  const worldOrigin = new THREE.Vector3();
  box.getWorldPosition(worldOrigin);
  worldOrigin.y += (box.userData.boxHeight || 0.7) * 0.82;

  for (let i = 0; i < 45; i++) {
    const idx = gSparkCursor;
    gSparkCursor = (gSparkCursor + 1) % GIFT_SPARK_COUNT;
    const i3 = idx * 3;
    const ang = Math.random() * Math.PI * 2;
    const spread = 0.25 + Math.random() * 0.95;

    gSparkPos[i3] = worldOrigin.x + Math.cos(ang) * 0.16;
    gSparkPos[i3 + 1] = worldOrigin.y;
    gSparkPos[i3 + 2] = worldOrigin.z + Math.sin(ang) * 0.16;

    gSparkVel[i3] = Math.cos(ang) * spread;
    gSparkVel[i3 + 1] = 1.45 + Math.random() * 1.9;
    gSparkVel[i3 + 2] = Math.sin(ang) * spread;

    const c = i % 3 === 0 ? COLORS_THREE[1] : (i % 3 === 1 ? COLORS_THREE[0] : COLORS_THREE[4]);
    gSparkCol[i3] = c.r;
    gSparkCol[i3 + 1] = c.g;
    gSparkCol[i3 + 2] = c.b;
    gSparkLife[idx] = 0.9 + Math.random() * 0.45;
  }
  gSparkGeo.attributes.position.needsUpdate = true;
  gSparkGeo.attributes.aColor.needsUpdate = true;
  gSparkGeo.attributes.aLife.needsUpdate = true;
}

// 树底专属温柔暖月补光（照出礼盒的丝绒红、深海蓝、玫瑰粉与漆面高光，绝不发灰）
const giftFillLight = new THREE.PointLight('#f7ead4', 4.2, 11, 1.4);
giftFillLight.position.set(0.8, 2.2, 3.2);
basePropsGroup.add(giftFillLight);

const giftRimLight = new THREE.PointLight('#c6dcff', 2.6, 10, 1.5);
giftRimLight.position.set(-2.6, 1.8, -2.2);
basePropsGroup.add(giftRimLight);

const giftSpecs = [
  { x: 1.35, z: 1.55, w: 0.92, h: 0.78, d: 0.86, rot: 0.38, style: 0 },
  { x: -1.45, z: 1.35, w: 0.84, h: 0.95, d: 0.84, rot: -0.42, style: 1 },
  { x: 0.25, z: 2.25, w: 0.72, h: 0.56, d: 0.68, rot: 0.22, style: 2 },
  { x: 2.25, z: 0.25, w: 0.78, h: 0.64, d: 0.76, rot: 0.92, style: 4 },
  { x: -2.25, z: -0.2, w: 0.88, h: 0.72, d: 0.82, rot: -0.85, style: 3 },
  { x: 1.55, z: -1.5, w: 0.82, h: 0.86, d: 0.78, rot: 1.35, style: 1 },
  { x: -1.3, z: -1.65, w: 0.95, h: 0.68, d: 0.9, rot: -1.25, style: 0 },
  { x: -0.45, z: 1.65, w: 0.54, h: 0.46, d: 0.54, rot: 0.68, style: 3 },
  { x: 0.88, z: 0.95, w: 0.58, h: 0.52, d: 0.58, rot: -0.3, style: 2 }
];

const giftBoxes = [];
giftSpecs.forEach((sp, i) => {
  const box = createGiftBox(sp.w, sp.h, sp.d, GIFT_STYLES[sp.style]);
  box.position.set(sp.x, 0.02, sp.z);
  box.rotation.y = sp.rot;
  const wishSprite = createWishLabelSprite(GIFT_WISHES[i % GIFT_WISHES.length]);
  scene.add(wishSprite);
  box.userData = {
    ...box.userData,
    baseY: 0.015,
    baseRotY: sp.rot,
    phase: i * 1.15 + Math.random(),
    delay: 0.25 + (i % 4) * 0.1,
    wishSprite,
    wishAge: 0
  };
  box.scale.setScalar(0.0001);
  basePropsGroup.add(box);
  giftBoxes.push(box);
});

// --- (7C) 雕塑级 3D 八芒钻石树顶星 + 倾斜香槟金星环 ---
const starGroup = new THREE.Group();
starGroup.position.set(0, 11.18, 0);
starGroup.scale.setScalar(0.001);

const starCoreMat = new THREE.MeshStandardMaterial({
  color: '#fffcf5',
  emissive: '#f2e8d5',
  emissiveIntensity: 1.55,
  metalness: 0.9,
  roughness: 0.1
});

// 立体纵横尖锐四芒 + 45度副芒
const spikeGeoV = new THREE.OctahedronGeometry(0.45, 0);
spikeGeoV.scale(0.24, 1.45, 0.24);
const spikeV = new THREE.Mesh(spikeGeoV, starCoreMat);
starGroup.add(spikeV);

const spikeH = new THREE.Mesh(spikeGeoV, starCoreMat);
spikeH.rotation.z = Math.PI / 2;
spikeH.scale.setScalar(0.84);
starGroup.add(spikeH);

const spikeZ = new THREE.Mesh(spikeGeoV, starCoreMat);
spikeZ.rotation.x = Math.PI / 2;
spikeZ.scale.setScalar(0.84);
starGroup.add(spikeZ);

const diagMat = new THREE.MeshStandardMaterial({
  color: '#d8e8ff',
  emissive: '#9dc0f2',
  emissiveIntensity: 1.1,
  metalness: 0.85,
  roughness: 0.15
});
const spikeD1 = new THREE.Mesh(spikeGeoV, diagMat);
spikeD1.rotation.z = Math.PI / 4;
spikeD1.scale.setScalar(0.56);
starGroup.add(spikeD1);

const spikeD2 = new THREE.Mesh(spikeGeoV, diagMat);
spikeD2.rotation.z = -Math.PI / 4;
spikeD2.scale.setScalar(0.56);
starGroup.add(spikeD2);

// 外绕倾斜细金环
const ringGeo = new THREE.TorusGeometry(0.62, 0.014, 12, 64);
const ringMat = new THREE.MeshStandardMaterial({
  color: '#f0e4ce',
  emissive: '#d8c7aa',
  emissiveIntensity: 0.7,
  metalness: 0.95,
  roughness: 0.15
});
const starRing = new THREE.Mesh(ringGeo, ringMat);
starRing.rotation.x = Math.PI * 0.38;
starRing.rotation.y = 0.4;
starGroup.add(starRing);

const starLight = new THREE.PointLight('#f5ecdc', 2.4, 10, 1.6);
starGroup.add(starLight);
// 树顶星隐形点击判定球，点一下触发流星雨与钻石星花彩蛋
const topStarHitbox = new THREE.Mesh(
  new THREE.SphereGeometry(1.25, 12, 12),
  new THREE.MeshBasicMaterial({ visible: false })
);
starGroup.add(topStarHitbox);
treeGroup.add(starGroup);

// （树心光核已取消，直接点击树顶八芒星即可绽放流星雨并化成 3D 合照）

// --- (7E) 开场悬浮引星 + 坠落流星尾迹 + 入水星光水花 + 3道发光扩散水波环 ---
const introStar = starGroup.clone();
introStar.position.set(0, 5.2, 0);
introStar.scale.setScalar(0.88);
scene.add(introStar);

// 坠落流星拖尾（90 颗丝滑尾迹粒子）
const TRAIL_COUNT = 90;
const trailPos = new Float32Array(TRAIL_COUNT * 3);
const trailAlpha = new Float32Array(TRAIL_COUNT);
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(trailAlpha, 1));
const trailMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
  vertexShader: `
    attribute float aAlpha;
    uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      vAlpha = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((16.0 + aAlpha * 28.0) * uPixelRatio / max(1.0, -mv.z), 1.0, 20.0);
    }
  `,
  fragmentShader: `
    varying float vAlpha;
    void main() {
      if (vAlpha <= 0.01) discard;
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float g = exp(-d * d * 18.0);
      gl_FragColor = vec4(0.95, 0.91, 0.84, g * vAlpha);
    }
  `
});
const trailPoints = new THREE.Points(trailGeo, trailMat);
trailPoints.visible = false;
trailPoints.frustumCulled = false;
trailPoints.renderOrder = 5;
scene.add(trailPoints);

// 入水瞬间飞溅的晶莹星光水花（380 颗抛物线水珠+星尘）
const SPLASH_COUNT = 380;
const splashPos = new Float32Array(SPLASH_COUNT * 3);
const splashVel = new Float32Array(SPLASH_COUNT * 3);
const splashColor = new Float32Array(SPLASH_COUNT * 3);
const splashLife = new Float32Array(SPLASH_COUNT);
const splashMaxLife = new Float32Array(SPLASH_COUNT);
const splashGeo = new THREE.BufferGeometry();
splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
splashGeo.setAttribute('aColor', new THREE.BufferAttribute(splashColor, 3));
splashGeo.setAttribute('aLife', new THREE.BufferAttribute(splashLife, 1));

const splashMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
  vertexShader: `
    attribute vec3 aColor;
    attribute float aLife;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vColor = aColor;
      vAlpha = clamp(aLife, 0.0, 1.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((14.0 + vAlpha * 28.0) * uPixelRatio / max(1.0, -mv.z), 1.0, 22.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      if (vAlpha <= 0.01) discard;
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float core = exp(-d * d * 20.0);
      gl_FragColor = vec4(vColor * (0.9 + core * 0.8), core * vAlpha);
    }
  `
});
const splashPoints = new THREE.Points(splashGeo, splashMat);
splashPoints.visible = false;
splashPoints.frustumCulled = false;
splashPoints.renderOrder = 5;
scene.add(splashPoints);

let splashActive = false;
let splashTriggered = false;

function triggerWaterSplash() {
  splashTriggered = true;
  splashActive = true;
  splashPoints.visible = true;
  music.playSplashChime();

  for (let i = 0; i < SPLASH_COUNT; i++) {
    const i3 = i * 3;
    const angle = Math.random() * Math.PI * 2;
    const isCrown = i < SPLASH_COUNT * 0.65; // 内圈高抛水冠 + 外圈贴水星雾
    const speedXZ = isCrown ? (1.2 + Math.random() * 3.4) : (2.8 + Math.random() * 5.2);
    const speedY = isCrown ? (3.8 + Math.random() * 4.6) : (1.1 + Math.random() * 2.2);

    splashPos[i3] = Math.cos(angle) * (Math.random() * 0.25);
    splashPos[i3 + 1] = 0.06;
    splashPos[i3 + 2] = Math.sin(angle) * (Math.random() * 0.25);

    splashVel[i3] = Math.cos(angle) * speedXZ;
    splashVel[i3 + 1] = speedY;
    splashVel[i3 + 2] = Math.sin(angle) * speedXZ;

    const c = i % 3 === 0 ? COLORS_THREE[0] : (i % 3 === 1 ? COLORS_THREE[1] : COLORS_THREE[2]);
    splashColor[i3] = c.r;
    splashColor[i3 + 1] = c.g;
    splashColor[i3 + 2] = c.b;

    splashMaxLife[i] = 1.0 + Math.random() * 0.95;
    splashLife[i] = 1.0;
  }
  splashGeo.attributes.position.needsUpdate = true;
  splashGeo.attributes.aColor.needsUpdate = true;
  splashGeo.attributes.aLife.needsUpdate = true;
}

// 入水瞬间点亮湖面的动态闪光灯
const splashLight = new THREE.PointLight('#eef4ff', 0, 24, 1.5);
splashLight.position.set(0, 0.8, 0);
scene.add(splashLight);

// --- (7F) 漫天 3D 立体微雪（1,000 颗） ---
const SNOW_COUNT = isMobile ? 700 : 1050;
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowSpeed = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 44;
  snowPos[i * 3 + 1] = Math.random() * 24 + 0.2;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
  snowSpeed[i] = 0.4 + Math.random() * 0.85;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
  },
  vertexShader: `
    uniform float uPixelRatio;
    varying float vFade;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float dist = max(1.0, -mv.z);
      gl_PointSize = clamp(24.0 * uPixelRatio / dist, 1.2, 8.5);
      vFade = smoothstep(0.0, 1.2, position.y) * smoothstep(42.0, 10.0, dist);
    }
  `,
  fragmentShader: `
    varying float vFade;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float a = pow(1.0 - d * 2.0, 1.8) * 0.55 * vFade;
      gl_FragColor = vec4(0.9, 0.94, 1.0, a);
    }
  `
});
const snowMesh = new THREE.Points(snowGeo, snowMat);
snowMesh.frustumCulled = false;
snowMesh.renderOrder = 4;
scene.add(snowMesh);

// =========================================================================
// 8. 真 3D 实体拍立得相框（360°自由旋转缩放 + 湖水实时倒影） & 合照像素采样
// =========================================================================
const polaroidGroup = new THREE.Group();
polaroidGroup.position.set(0, 5.15, 0);
polaroidGroup.visible = false;
scene.add(polaroidGroup);

// 适配横版合照的宽幅拍立得（Instax Wide 经典比例，完整保留画面绝不裁人）
const CARD_W = 5.35;
const CARD_H = 4.42;
const CARD_D = 0.085;

// 生成拍立得正面高分质感相纸纹理（宽幅相纸细纹 + 完整合照 + 底部极简落款）
function createPolaroidFrontTexture(img) {
  const cw = 1120, ch = 925;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d');

  // 温润米白相纸底
  const paperGrad = g.createLinearGradient(0, 0, cw, ch);
  paperGrad.addColorStop(0, '#f8f5ef');
  paperGrad.addColorStop(1, '#ece5d8');
  g.fillStyle = paperGrad;
  g.fillRect(0, 0, cw, ch);

  // 细微相纸颗粒感
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(120, 110, 95, 0.025)' : 'rgba(255, 255, 255, 0.04)';
    g.fillRect(Math.random() * cw, Math.random() * ch, 2, 2);
  }

  // 横版 4:3 宽幅合照区域（完整展示，不裁切人物）
  const padX = 54, padTop = 48, frameW = cw - padX * 2, frameH = 735;
  g.save();
  g.beginPath();
  g.rect(padX, padTop, frameW, frameH);
  g.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = frameW / frameH;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  g.drawImage(img, sx, sy, sw, sh, padX, padTop, frameW, frameH);

  // 柔和胶片暗角
  const vig = g.createRadialGradient(cw / 2, padTop + frameH * 0.45, frameW * 0.28, cw / 2, padTop + frameH * 0.5, frameW * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6, 12, 26, 0.20)');
  g.fillStyle = vig;
  g.fillRect(padX, padTop, frameW, frameH);
  g.restore();

  // 相框极细内描边
  g.strokeStyle = 'rgba(40, 35, 30, 0.14)';
  g.lineWidth = 2;
  g.strokeRect(padX, padTop, frameW, frameH);

  // 底部极简文字
  g.fillStyle = '#4a453f';
  g.font = '300 28px "PingFang SC", "Songti SC", "Microsoft YaHei", serif';
  g.textBaseline = 'middle';
  g.fillText(GIFT_CONFIG.photoCaption, padX + 4, padTop + frameH + 74);

  g.fillStyle = 'rgba(74, 69, 63, 0.48)';
  g.font = '300 22px "PingFang SC", "Songti SC", "Microsoft YaHei", serif';
  g.textAlign = 'right';
  g.fillText('自由拖动 360° 翻转', cw - padX - 4, padTop + frameH + 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 生成拍立得背面横版复古明信片高分纹理
function createPolaroidBackTexture() {
  const cw = 1120, ch = 925;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d');

  const paperGrad = g.createLinearGradient(0, 0, cw, ch);
  paperGrad.addColorStop(0, '#f5f0e6');
  paperGrad.addColorStop(1, '#e8dfd0');
  g.fillStyle = paperGrad;
  g.fillRect(0, 0, cw, ch);

  for (let i = 0; i < 1600; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(110, 98, 82, 0.03)' : 'rgba(255, 255, 255, 0.04)';
    g.fillRect(Math.random() * cw, Math.random() * ch, 2, 2);
  }

  // 外圈极细淡金装帧线
  g.strokeStyle = 'rgba(155, 134, 102, 0.28)';
  g.lineWidth = 2;
  g.strokeRect(42, 42, cw - 84, ch - 84);

  // 顶部日期与星芒邮戳
  g.fillStyle = 'rgba(72, 65, 58, 0.62)';
  g.font = '400 28px "Songti SC", serif';
  g.fillText(GIFT_CONFIG.backDate, 92, 122);

  g.strokeStyle = 'rgba(130, 112, 86, 0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cw - 118, 112, 34, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(130, 112, 86, 0.75)';
  g.font = '32px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('✦', cw - 118, 113);

  // 顶部分隔细线
  g.strokeStyle = 'rgba(72, 65, 58, 0.14)';
  g.beginPath();
  g.moveTo(90, 168);
  g.lineTo(cw - 90, 168);
  g.stroke();

  // 正文祝福语（横版明信片黄金排版，疏朗温柔）
  g.textAlign = 'left';
  g.fillStyle = '#38332e';
  g.font = '400 35px "PingFang SC", "Songti SC", "Microsoft YaHei", serif';
  const lines = GIFT_CONFIG.backMessage.split('\n');
  let y = 278;
  lines.forEach((line) => {
    if (line.trim() === '') {
      y += 32;
    } else {
      g.fillText(line, 102, y);
      y += 66;
    }
  });

  // 右下部落款
  if (GIFT_CONFIG.backSign) {
    g.textAlign = 'right';
    g.fillStyle = 'rgba(72, 65, 58, 0.62)';
    g.font = '400 30px "PingFang SC", "Songti SC", "Microsoft YaHei", serif';
    g.fillText(GIFT_CONFIG.backSign, cw - 102, ch - 112);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 3D 拍立得材质（自带极温润的纸张自发光底亮，确保正反两面在暗夜里绝不发灰、字迹清晰）
const polaroidBackTex = createPolaroidBackTexture();
const cardEdgeMat = new THREE.MeshStandardMaterial({
  color: '#ecdcb8',
  emissive: '#806e4d',
  emissiveIntensity: 0.45,
  metalness: 0.85,
  roughness: 0.24,
  transparent: true,
  opacity: 0
});
const cardFrontMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  emissive: '#ffffff',
  emissiveIntensity: 0.44,
  roughness: 0.46,
  metalness: 0.02,
  envMapIntensity: 0.25,
  transparent: true,
  opacity: 0
});
const cardBackMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  map: polaroidBackTex,
  emissive: '#ffffff',
  emissiveMap: polaroidBackTex,
  emissiveIntensity: 0.46,
  roughness: 0.72,
  metalness: 0.02,
  envMapIntensity: 0.2,
  transparent: true,
  opacity: 0
});

// 6 面材质顺序：[+x, -x, +y, -y, +z(正面), -z(背面)]
const polaroidMesh = new THREE.Mesh(
  new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D),
  [cardEdgeMat, cardEdgeMat, cardEdgeMat, cardEdgeMat, cardFrontMat, cardBackMat]
);
polaroidGroup.add(polaroidMesh);

// 拍立得专属柔和补光（照片显影时照亮正反两面，文字与合照都清澈温润）
const polaroidFrontLight = new THREE.PointLight('#fff6e8', 0, 14, 1.4);
polaroidFrontLight.position.set(1.5, 6.2, 5.2);
scene.add(polaroidFrontLight);

const polaroidBackLight = new THREE.PointLight('#e8f1ff', 0, 14, 1.4);
polaroidBackLight.position.set(-1.5, 5.8, -5.2);
scene.add(polaroidBackLight);

// --- (8B) 指尖画星光：3D 空间自由星尘光丝轨迹 ---
const DRAW_COUNT = 160;
const drawPos = new Float32Array(DRAW_COUNT * 3);
const drawLife = new Float32Array(DRAW_COUNT);
const drawCol = new Float32Array(DRAW_COUNT * 3);
let drawCursor = 0;

const drawGeo = new THREE.BufferGeometry();
drawGeo.setAttribute('position', new THREE.BufferAttribute(drawPos, 3));
drawGeo.setAttribute('aLife', new THREE.BufferAttribute(drawLife, 1));
drawGeo.setAttribute('aColor', new THREE.BufferAttribute(drawCol, 3));

const drawMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
  vertexShader: `
    attribute float aLife;
    attribute vec3 aColor;
    uniform float uPixelRatio;
    varying float vLife;
    varying vec3 vColor;
    void main() {
      vLife = clamp(aLife, 0.0, 1.0);
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((10.0 + vLife * 26.0) * uPixelRatio / max(1.0, -mv.z), 1.0, 22.0);
    }
  `,
  fragmentShader: `
    varying float vLife;
    varying vec3 vColor;
    void main() {
      if (vLife <= 0.01) discard;
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      float core = exp(-d * d * 20.0);
      gl_FragColor = vec4(vColor * (0.9 + core * 0.7), core * vLife * 0.85);
    }
  `
});
const drawPoints = new THREE.Points(drawGeo, drawMat);
drawPoints.frustumCulled = false;
drawPoints.renderOrder = 6;
scene.add(drawPoints);

const drawRay = new THREE.Raycaster();
const drawPlane = new THREE.Plane();
const drawPlaneNormal = new THREE.Vector3();
const drawHit = new THREE.Vector3();

function spawnFingerStardust(clientX, clientY) {
  if (state === 'intro') return;
  const ndcX = (clientX / window.innerWidth) * 2 - 1;
  const ndcY = -(clientY / window.innerHeight) * 2 + 1;
  drawRay.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

  // 在距离相机约 9.5 单位的垂直平面上落笔，视觉上正好贴合指尖在夜空画星光
  camera.getWorldDirection(drawPlaneNormal);
  const planeCenter = camera.position.clone().addScaledVector(drawPlaneNormal, 9.5);
  drawPlane.setFromNormalAndCoplanarPoint(drawPlaneNormal.negate(), planeCenter);

  if (drawRay.ray.intersectPlane(drawPlane, drawHit)) {
    for (let k = 0; k < 2; k++) {
      const idx = drawCursor;
      drawCursor = (drawCursor + 1) % DRAW_COUNT;
      const i3 = idx * 3;
      drawPos[i3] = drawHit.x + (Math.random() - 0.5) * 0.14;
      drawPos[i3 + 1] = drawHit.y + (Math.random() - 0.5) * 0.14;
      drawPos[i3 + 2] = drawHit.z + (Math.random() - 0.5) * 0.14;
      drawLife[idx] = 1.0;
      const c = idx % 3 === 0 ? COLORS_THREE[1] : (idx % 3 === 1 ? COLORS_THREE[0] : COLORS_THREE[2]);
      drawCol[i3] = c.r;
      drawCol[i3 + 1] = c.g;
      drawCol[i3 + 2] = c.b;
    }
    drawGeo.attributes.position.needsUpdate = true;
    drawGeo.attributes.aLife.needsUpdate = true;
    drawGeo.attributes.aColor.needsUpdate = true;
  }
}

function samplePhotoToParticles(img) {
  const sw = 144, sh = 108;
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const og = off.getContext('2d');

  const imgRatio = img.width / img.height;
  const boxRatio = sw / sh;
  let sx = 0, sy = 0, sWidth = img.width, sHeight = img.height;
  if (imgRatio > boxRatio) {
    sWidth = img.height * boxRatio;
    sx = (img.width - sWidth) / 2;
  } else {
    sHeight = img.width / boxRatio;
    sy = (img.height - sHeight) / 2;
  }
  og.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, sw, sh);

  let data;
  try {
    data = og.getImageData(0, 0, sw, sh).data;
  } catch (e) {
    return;
  }

  const candidates = [];
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const idx = (y * sw + x) * 4;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      let edge = 0;
      if (x > 0 && y > 0) {
        const idxL = (y * sw + (x - 1)) * 4;
        const lumL = (0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2]) / 255;
        edge = Math.abs(lum - lumL);
      }
      if (lum * 0.72 + edge * 2.2 > 0.2 || Math.random() < 0.08) {
        candidates.push({
          nx: x / sw - 0.5,
          ny: 0.5 - y / sh,
          lum: Math.min(1, lum + 0.24)
        });
      }
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const pPosAttr = particleGeo.attributes.aPhotoPos;
  const pBrightAttr = particleGeo.attributes.aPhotoBright;
  const metaAttrRef = particleGeo.attributes.aMeta;

  const worldW = CARD_W;
  const worldH = CARD_H;
  const centerY = 5.15;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const isOrbit = metaAttrRef.array[i * 4 + 3] > 0.5;
    if (isOrbit) {
      const ang = (i / PARTICLE_COUNT) * Math.PI * 36;
      const rad = 4.2 + Math.random() * 4.5;
      pPosAttr.setXYZ(i, Math.cos(ang) * rad, centerY + (Math.random() - 0.5) * 4.2, Math.sin(ang) * rad);
      pBrightAttr.setX(i, 0.58);
    } else if (candidates.length > 0) {
      const c = candidates[i % candidates.length];
      pPosAttr.setXYZ(
        i,
        c.nx * worldW + (Math.random() - 0.5) * 0.05,
        centerY + c.ny * worldH + (Math.random() - 0.5) * 0.05,
        (Math.random() - 0.5) * 0.35
      );
      pBrightAttr.setX(i, 0.35 + c.lum * 0.65);
    }
  }
  pPosAttr.needsUpdate = true;
  pBrightAttr.needsUpdate = true;
}

function loadMemoryPhoto() {
  const src = GIFT_CONFIG.photoUrl || createFallbackPhotoDataURL();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const frontTex = createPolaroidFrontTexture(img);
    cardFrontMat.map = frontTex;
    cardFrontMat.emissiveMap = frontTex;
    cardFrontMat.needsUpdate = true;
    samplePhotoToParticles(img);
  };
  img.onerror = () => {
    const fb = createFallbackPhotoDataURL();
    const fImg = new Image();
    fImg.onload = () => {
      const frontTex = createPolaroidFrontTexture(fImg);
      cardFrontMat.map = frontTex;
      cardFrontMat.emissiveMap = frontTex;
      cardFrontMat.needsUpdate = true;
      samplePhotoToParticles(fImg);
    };
    fImg.src = fb;
  };
  img.src = src;
}
loadMemoryPhoto();

// =========================================================================
// 9. 三幕状态机与交互控制
// =========================================================================
let state = 'intro'; // 'intro' | 'ignite' | 'tree' | 'photo'
let stateTime = 0;
let igniteProgress = 0;
let morphProgress = 0;
let guideShown = false;

function igniteTree() {
  if (state !== 'intro') return;
  state = 'ignite';
  stateTime = 0;
  controls.autoRotate = false; // 开场破水凝结时镜头沉静凝视，绝不乱晃
  splashTriggered = false;
  trailPoints.visible = true;
  for (let i = 0; i < TRAIL_COUNT; i++) {
    trailPos[i * 3] = 0;
    trailPos[i * 3 + 1] = introStar.position.y;
    trailPos[i * 3 + 2] = 0;
    trailAlpha[i] = 0;
  }
  introOverlay.classList.add('hidden');
  topBar.classList.add('visible');
  music.start();
}

let photoReveal = 0; // 真 3D 拍立得显影进度 (0 -> 1)
let photoCameraSettled = false;
let treeCameraResetting = false; // 从照片返回圣诞树时，平滑把镜头拉回完整构图距离

function enterPhotoMode() {
  if (state !== 'tree') return;
  state = 'photo';
  stateTime = 0;
  photoReveal = 0;
  photoCameraSettled = false;
  treeCameraResetting = false;
  controls.autoRotate = false;
  // 变合照瞬间伴随一波浪漫流星雨与清透风铃滑音，仪式感拉满
  triggerMeteorShower();
  music.playStarburstChime();
  // 照片模式下允许上下更大角度自由端详 3D 拍立得正反面，且不穿入水底
  controls.minPolarAngle = Math.PI * 0.14;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.minDistance = 6.2;
  polaroidGroup.visible = true;
  polaroidGroup.rotation.set(0, -0.18, -0.02);
  modeBtnText.textContent = '回到圣诞树';
  subTip.textContent = '360° 自由拖动看正反面 · 双指缩放';
}

function backToTreeMode() {
  if (state !== 'photo') return;
  state = 'tree';
  stateTime = 0;
  treeCameraResetting = true;
  controls.autoRotate = true;
  controls.minPolarAngle = Math.PI * 0.24;
  controls.minDistance = 9.5;
  modeBtnText.textContent = '触碰树顶的星';
  subTip.textContent = '滑动旋转 · 轻点水面泛起涟漪';
}

introOverlay.addEventListener('click', igniteTree);

modeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state === 'tree') enterPhotoMode();
  else if (state === 'photo') backToTreeMode();
});

soundBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const muted = music.toggleMute();
  soundBtn.classList.toggle('muted', muted);
});

// 点击树心、点水荡漾，以及滑动时指尖画星光
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const waterHitPoint = new THREE.Vector3();
let downPos = { x: 0, y: 0 };
let isPointerDown = false;
let lastTrailTime = 0;

function triggerLocalWaterTap(hitX, hitZ) {
  const nowT = waterMirror.material.uniforms.time.value;
  clickRipples[nextRippleSlot].set(hitX, hitZ, nowT, 1.0);
  nextRippleSlot = (nextRippleSlot + 1) % MAX_RIPPLES;
  music.playWaterDrop();

  // 在落水点轻跳出一小簇晶莹水珠（复用 splashPoints 的一小段粒子，零性能开销）
  splashActive = true;
  splashPoints.visible = true;
  const startIdx = (nextRippleSlot * 40) % (SPLASH_COUNT - 36);
  for (let i = startIdx; i < startIdx + 36; i++) {
    const i3 = i * 3;
    const ang = Math.random() * Math.PI * 2;
    const spdXZ = 0.55 + Math.random() * 1.45;
    splashPos[i3] = hitX + Math.cos(ang) * 0.08;
    splashPos[i3 + 1] = 0.05;
    splashPos[i3 + 2] = hitZ + Math.sin(ang) * 0.08;
    splashVel[i3] = Math.cos(ang) * spdXZ;
    splashVel[i3 + 1] = 1.6 + Math.random() * 1.9;
    splashVel[i3 + 2] = Math.sin(ang) * spdXZ;
    const c = i % 2 === 0 ? COLORS_THREE[0] : COLORS_THREE[2];
    splashColor[i3] = c.r;
    splashColor[i3 + 1] = c.g;
    splashColor[i3 + 2] = c.b;
    splashMaxLife[i] = 0.55 + Math.random() * 0.4;
    splashLife[i] = 0.92;
  }
  splashGeo.attributes.position.needsUpdate = true;
  splashGeo.attributes.aColor.needsUpdate = true;
  splashGeo.attributes.aLife.needsUpdate = true;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  isPointerDown = true;
  downPos = { x: e.clientX, y: e.clientY };
  // 一旦用户主动拖动，停止自动归正相机，完全交由用户自由旋转缩放
  if (state === 'photo') photoCameraSettled = true;
  if (state === 'tree') treeCameraResetting = false;
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!isPointerDown) return;
  const now = performance.now();
  if (now - lastTrailTime > 18) {
    lastTrailTime = now;
    spawnFingerStardust(e.clientX, e.clientY);
  }
});

renderer.domElement.addEventListener('pointerup', (e) => {
  isPointerDown = false;
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (dist > 6) return;

  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  if (state === 'tree') {
    // 直接点击最顶上的八芒星：触发流星雨并化成 3D 合照！
    const hitTopStar = raycaster.intersectObject(topStarHitbox);
    if (hitTopStar.length > 0) {
      enterPhotoMode();
      return;
    }

    // 检测是否点中任意一个高定礼盒：掀开盒盖冒星光 + 飘出专属冬夜盲盒签！
    const hitGifts = raycaster.intersectObjects(giftBoxes, true);
    if (hitGifts.length > 0) {
      let cur = hitGifts[0].object;
      while (cur && !giftBoxes.includes(cur)) cur = cur.parent;
      if (cur) {
        triggerGiftBoxOpen(cur);
        return;
      }
    }
  }

  // 在树模式和 3D 照片模式下，点中水面都能激起液态水晶涟漪！
  if (state === 'tree' || state === 'photo') {
    if (state === 'photo') {
      // 如果点在 3D 拍立得上，不触发点水
      const hitCard = raycaster.intersectObject(polaroidMesh);
      if (hitCard.length > 0) return;
    }
    if (raycaster.ray.intersectPlane(waterPlane, waterHitPoint)) {
      if (Math.hypot(waterHitPoint.x, waterHitPoint.z) < 22) {
        triggerLocalWaterTap(waterHitPoint.x, waterHitPoint.z);
      }
    }
  }
});

window.addEventListener('pointercancel', () => {
  isPointerDown = false;
});

// 窗口尺寸变化自适应（同步更新所有着色器像素比，适配手机横竖屏切换）
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(Math.floor(w * (isMobile ? 0.5 : 1)), Math.floor(h * (isMobile ? 0.5 : 1)));
  particleMat.uniforms.uPixelRatio.value = dpr;
  snowMat.uniforms.uPixelRatio.value = dpr;
  bgStarMat.uniforms.uPixelRatio.value = dpr;
  trailMat.uniforms.uPixelRatio.value = dpr;
  splashMat.uniforms.uPixelRatio.value = dpr;
  drawMat.uniforms.uPixelRatio.value = dpr;
  gSparkMat.uniforms.uPixelRatio.value = dpr;
  sbMat.uniforms.uPixelRatio.value = dpr;
});

// =========================================================================
// 10. 主动画循环
// =========================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  stateTime += dt;

  // 声画联动：音乐脉冲温柔衰减，静音时也带极轻柔的自然呼吸
  music.pulse *= Math.pow(0.14, dt);
  const ambientBeat = 0.15 + Math.sin(t * 1.4) * 0.15;
  const activePulse = Math.max(music.pulse, ambientBeat * 0.35);

  // 更新天空极光、远空星辰、官方 Water.js 时间与粒子、3D 液态丝绸光带参数
  skyMat.uniforms.uTime.value = t;
  bgStarMat.uniforms.uTime.value = t;
  waterMirror.material.uniforms.time.value = t * 0.45;
  particleMat.uniforms.uTime.value = t;
  particleMat.uniforms.uMusicPulse.value = activePulse;
  silkRibbonGold.material.uniforms.uTime.value = t;
  silkRibbonSilver.material.uniforms.uTime.value = t;
  silkRibbonGold.material.uniforms.uPulse.value = activePulse;
  silkRibbonSilver.material.uniforms.uPulse.value = activePulse;
  rootFlowMat.uniforms.uTime.value = t;
  rootFlowMat.uniforms.uPulse.value = activePulse;

  // 飘雪立体下落
  const sArr = snowGeo.attributes.position.array;
  for (let i = 0; i < SNOW_COUNT; i++) {
    const i3 = i * 3;
    sArr[i3 + 1] -= snowSpeed[i] * dt * 1.15;
    sArr[i3] += Math.sin(t * 0.45 + i) * dt * 0.22;
    if (sArr[i3 + 1] < 0.05) {
      sArr[i3 + 1] = 22 + Math.random() * 4;
      sArr[i3] = (Math.random() - 0.5) * 44;
      sArr[i3 + 2] = (Math.random() - 0.5) * 44;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;

  // 状态驱动
  if (state === 'intro') {
    introStar.visible = true;
    introStar.position.y = 5.2 + Math.sin(t * 1.8) * 0.18;
    introStar.rotation.y = t * 0.45;
    waterMirror.material.uniforms.uWaterGlow.value = 0.25;
  } else if (state === 'ignite') {
    // 0 ~ 0.16s：微微上提蓄力；0.16 ~ 0.68s：拖着流星星尘尾迹加速坠入湖心
    const liftDur = 0.16;
    const dropDur = 0.52;
    const impactTime = liftDur + dropDur; // 0.68s 精准入水

    if (stateTime < impactTime) {
      introStar.visible = true;
      let starY;
      if (stateTime < liftDur) {
        const lt = stateTime / liftDur;
        starY = 5.2 + Math.sin(lt * Math.PI * 0.5) * 0.65;
        introStar.scale.setScalar(0.88 + lt * 0.22);
      } else {
        const dtNorm = (stateTime - liftDur) / dropDur;
        const easeDrop = dtNorm * dtNorm * dtNorm; // 重力加速俯冲感
        starY = 5.85 * (1 - easeDrop);
        introStar.scale.setScalar(1.1 * (1 - dtNorm * 0.25));
      }
      introStar.position.y = starY;
      introStar.rotation.y = t * 4.2;

      // 更新流星拖尾粒子
      for (let i = TRAIL_COUNT - 1; i > 0; i--) {
        trailPos[i * 3] = trailPos[(i - 1) * 3] + (Math.random() - 0.5) * 0.015;
        trailPos[i * 3 + 1] = trailPos[(i - 1) * 3 + 1] + 0.012;
        trailPos[i * 3 + 2] = trailPos[(i - 1) * 3 + 2] + (Math.random() - 0.5) * 0.015;
        trailAlpha[i] = trailAlpha[i - 1] * 0.94;
      }
      trailPos[0] = (Math.random() - 0.5) * 0.06;
      trailPos[1] = starY;
      trailPos[2] = (Math.random() - 0.5) * 0.06;
      trailAlpha[0] = 0.95;
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.aAlpha.needsUpdate = true;
    } else {
      introStar.visible = false;
      // 尾迹残光温柔消散
      let anyTrail = false;
      for (let i = 0; i < TRAIL_COUNT; i++) {
        trailAlpha[i] *= 0.88;
        trailPos[i * 3 + 1] += 0.015;
        if (trailAlpha[i] > 0.02) anyTrail = true;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.aAlpha.needsUpdate = true;
      if (!anyTrail) trailPoints.visible = false;

      // 入水刹那爆发：水花四溅 + 3道发光涟漪 + 水面强波纹 + 风铃滑音 + 湖面亮光
      if (!splashTriggered) {
        triggerWaterSplash();
        splashLight.intensity = 14.0;
      }

      const afterImpact = stateTime - impactTime;
      const rippleT = Math.min(1, afterImpact / 3.6);
      waterMirror.material.uniforms.uIgniteRipple.value = rippleT;
      // 约 4.4 秒电影级节奏：涌空悬停 -> 四面八方聚拢定格成树
      igniteProgress = Math.min(1, Math.max(0, afterImpact - 0.04) / 4.4);
      particleMat.uniforms.uIgnite.value = igniteProgress;
      waterMirror.material.uniforms.uWaterGlow.value = 0.25 + igniteProgress * 0.75;

      // 电影级拉镜运镜（Pull-back Reveal）：从低机位贴近湖面，丝滑拉远并微微抬升展开整片星空与湖面
      const camT = Math.min(1, afterImpact / 4.4);
      const camEase = camT * camT * (3 - 2 * camT);
      const startZ = getIdealCameraZ() * 0.68;
      const endZ = getIdealCameraZ();
      camera.position.x += (0 - camera.position.x) * dt * 2.5;
      camera.position.y = 3.0 + (4.6 - 3.0) * camEase;
      camera.position.z = startZ + (endZ - startZ) * camEase;
      controls.target.y = 2.8 + (4.5 - 2.8) * camEase;
    }

    if (stateTime > 5.25) {
      state = 'tree';
      stateTime = 0;
      controls.autoRotate = true;
      igniteProgress = 1;
      particleMat.uniforms.uIgnite.value = 1;
      waterMirror.material.uniforms.uWaterGlow.value = 1;
    }
  } else if (state === 'tree') {
    introStar.visible = false;
    morphProgress += (0 - morphProgress) * Math.min(1, dt * 3.2);
    particleMat.uniforms.uMorph.value = morphProgress;
    particleMat.uniforms.uPhotoFade.value += (1 - particleMat.uniforms.uPhotoFade.value) * dt * 2.5;
    waterMirror.material.uniforms.uWaterGlow.value += (1 - waterMirror.material.uniforms.uWaterGlow.value) * dt * 2;
    controls.target.y += (4.5 - controls.target.y) * dt * 2.5;

    // 从拍立得返回圣诞树时，平滑把镜头拉回到完整构图距离（绝不裁掉树顶星）
    if (treeCameraResetting) {
      const idealDist = getIdealCameraZ();
      const offset = camera.position.clone().sub(controls.target);
      const curDist = offset.length();
      if (curDist > 0.01) {
        const nextDist = curDist + (idealDist - curDist) * Math.min(1, dt * 3.0);
        offset.setLength(nextDist);
        camera.position.copy(controls.target).add(offset);
      }
      camera.position.y += (4.6 - camera.position.y) * Math.min(1, dt * 2.6);
      if (Math.abs(curDist - idealDist) < 0.15 || stateTime > 2.0) {
        treeCameraResetting = false;
      }
    }

    if (!guideShown && stateTime > 1.4) {
      guideShown = true;
      bottomGuide.classList.add('visible');
    }
  } else if (state === 'photo') {
    introStar.visible = false;
    // 用丝滑统一的 1.85 秒电影时间轴，彻底消除“粒子先卡停、相框才冒出”的割裂感
    const rawMorph = Math.min(1, stateTime / 1.85);
    morphProgress = rawMorph * rawMorph * (3 - 2 * rawMorph);
    particleMat.uniforms.uMorph.value = morphProgress;

    // 当星云流到 55% 还在优雅收拢时，相框同步无缝凝实，中心粒子同步化入相框淡出（零停顿！）
    const revealT = Math.max(0, Math.min(1, (stateTime - 0.72) / 1.05));
    photoReveal = revealT * revealT * (3 - 2 * revealT);
    particleMat.uniforms.uPhotoFade.value = 1 - photoReveal;
    waterMirror.material.uniforms.uWaterGlow.value += (0.62 - waterMirror.material.uniforms.uWaterGlow.value) * dt * 2;

    // 刚进入照片模式的前 1.4 秒丝滑把镜头带到正面；一旦归位或用户拖动，100% 交给用户自由 360° 旋转缩放！
    if (!photoCameraSettled) {
      const idealZ = getIdealCameraZ() * 0.64;
      camera.position.x += (0 - camera.position.x) * dt * 3.0;
      camera.position.y += (5.15 - camera.position.y) * dt * 3.0;
      camera.position.z += (idealZ - camera.position.z) * dt * 3.0;
      controls.target.y += (5.15 - controls.target.y) * dt * 3.0;
      if (stateTime > 1.45) photoCameraSettled = true;
    }
  }

  // 非照片模式下，相框平滑淡出回到圣诞树
  if (state !== 'photo') {
    photoReveal += (0 - photoReveal) * Math.min(1, dt * 5.0);
  }

  // 真 3D 实体拍立得相框显影、悬浮呼吸与湖面实时倒影联动
  if (photoReveal > 0.005) {
    polaroidGroup.visible = true;
    const s = 0.88 + photoReveal * 0.12;
    polaroidGroup.scale.setScalar(s);
    polaroidGroup.position.y = 5.15 + Math.sin(t * 1.25) * 0.12;
    polaroidGroup.rotation.z = -0.025 + Math.sin(t * 0.7) * 0.012;
    cardFrontMat.opacity = photoReveal;
    cardBackMat.opacity = photoReveal;
    cardEdgeMat.opacity = photoReveal;
    polaroidFrontLight.intensity = photoReveal * 2.8;
    polaroidBackLight.intensity = photoReveal * 2.6;
  } else {
    polaroidGroup.visible = false;
    polaroidFrontLight.intensity = 0;
    polaroidBackLight.intensity = 0;
  }

  // 多颗极光流星池动画（支持平时偶发 + 点树顶星触发流星雨）
  ambientMeteorCooldown -= dt;
  if (ambientMeteorCooldown <= 0 && state !== 'intro') {
    const idleIdx = meteorPool.findIndex(m => !m.active);
    if (idleIdx !== -1) spawnMeteor(idleIdx, 0);
    ambientMeteorCooldown = 5.0 + Math.random() * 5.5;
  }
  for (let i = 0; i < METEOR_POOL; i++) {
    const m = meteorPool[i];
    if (!m.active) continue;
    m.age += dt;
    if (m.age < 0) {
      m.mat.opacity = 0;
      continue;
    }
    const mp = m.age / m.dur;
    if (mp >= 1) {
      m.active = false;
      m.mat.opacity = 0;
    } else {
      const head = m.start.clone().addScaledVector(m.vel, m.age);
      const tail = m.start.clone().addScaledVector(m.vel, Math.max(0, m.age - 0.16));
      const mArr = m.geo.attributes.position.array;
      mArr[0] = head.x; mArr[1] = head.y; mArr[2] = head.z;
      mArr[3] = tail.x; mArr[4] = tail.y; mArr[5] = tail.z;
      m.geo.attributes.position.needsUpdate = true;
      m.mat.opacity = Math.sin(mp * Math.PI) * 0.88;
    }
  }

  // 树顶八芒星慢动作钻石星花物理飘落
  if (starburstActive) {
    let aliveSb = 0;
    for (let i = 0; i < STARBURST_COUNT; i++) {
      if (sbLife[i] <= 0.005) continue;
      const i3 = i * 3;
      sbLife[i] -= dt * 0.42;
      sbVel[i3 + 1] -= 1.65 * dt; // 极慢动作优雅下落，如钻石雨飘洒
      sbVel[i3] *= 0.982;
      sbVel[i3 + 2] *= 0.982;
      sbPos[i3] += sbVel[i3] * dt;
      sbPos[i3 + 1] += sbVel[i3 + 1] * dt;
      sbPos[i3 + 2] += sbVel[i3 + 2] * dt;
      if (sbPos[i3 + 1] < 0.05) sbLife[i] = 0;
      if (sbLife[i] > 0.005) aliveSb++;
    }
    sbGeo.attributes.position.needsUpdate = true;
    sbGeo.attributes.aLife.needsUpdate = true;
    if (aliveSb === 0) {
      starburstActive = false;
      starburstPoints.visible = false;
    }
  }

  // 指尖画星光轨迹粒子缓慢上浮消散
  let anyDraw = false;
  for (let i = 0; i < DRAW_COUNT; i++) {
    if (drawLife[i] <= 0.005) continue;
    drawLife[i] -= dt * 0.72;
    drawPos[i * 3 + 1] += dt * 0.25;
    anyDraw = true;
  }
  if (anyDraw) {
    drawGeo.attributes.position.needsUpdate = true;
    drawGeo.attributes.aLife.needsUpdate = true;
  }

  // 珍珠、细长切割水晶泪滴坠、微型迪奥幸运星在星云聚拢定格的后半段同步璀璨凝结
  const ornamentBase = Math.max(0, Math.min(1, (igniteProgress - 0.52) / 0.48));
  const ornamentVis = Math.max(0, ornamentBase * (1 - morphProgress * 1.45));
  for (let i = 0; i < ornamentData.length; i++) {
    const o = ornamentData[i];
    const localScale = Math.max(0.0001, Math.min(1, (ornamentVis - (o.delay - 0.2) * 0.45) / 0.55)) * o.baseScale;
    dummy.position.copy(o.pos);
    if (o.mesh === 'crystal') {
      dummy.rotation.set(0, t * 0.65 + i, Math.sin(t * 0.9 + i) * 0.08);
    } else if (o.mesh === 'starlet') {
      dummy.rotation.set(0, t * 0.85 + i * 1.3, Math.sin(t * 1.1 + i) * 0.12);
    } else {
      dummy.rotation.set(0, 0, 0);
    }
    dummy.scale.setScalar(localScale);
    dummy.updateMatrix();
    if (o.mesh === 'pearl') pearlMesh.setMatrixAt(o.index, dummy.matrix);
    else if (o.mesh === 'crystal') crystalMesh.setMatrixAt(o.index, dummy.matrix);
    else starletMesh.setMatrixAt(o.index, dummy.matrix);
  }
  pearlMesh.instanceMatrix.needsUpdate = true;
  crystalMesh.instanceMatrix.needsUpdate = true;
  starletMesh.instanceMatrix.needsUpdate = true;

  // 3D 液态流动丝绸缎带 & 水晶吊灯垂坠星链同步渐显与呼吸（柔化成巴黎薄纱金绸质感）
  const coutureVis = Math.max(0, Math.min(1, (igniteProgress - 0.60) / 0.40) * (1 - morphProgress * 1.55));
  silkRibbonGold.material.uniforms.uOpacity.value = coutureVis * 0.68;
  silkRibbonSilver.material.uniforms.uOpacity.value = coutureVis * 0.52;
  chainLineMat.opacity = coutureVis * (0.30 + activePulse * 0.20);

  const beadScale = Math.max(0.0001, coutureVis * (0.9 + activePulse * 0.28));
  for (let i = 0; i < chainBeadPositions.length; i++) {
    dummy.position.copy(chainBeadPositions[i]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(beadScale);
    dummy.updateMatrix();
    chainBeadsMesh.setMatrixAt(i, dummy.matrix);
  }
  chainBeadsMesh.instanceMatrix.needsUpdate = true;

  // 冰晶流光树干与 9 个丝绒礼盒在漫天星云向中心聚拢时（0.45 -> 0.92）优雅浮出水面
  const trunkRise = Math.max(0, Math.min(1, (igniteProgress - 0.42) / 0.45));
  const trunkEase = 1 - Math.pow(1 - trunkRise, 3);
  const trunkVis = Math.max(0.0001, trunkEase * (1 - morphProgress * 1.5));
  trunkGroup.scale.set(trunkVis, trunkVis, trunkVis);
  trunkGroup.position.y = (1 - trunkEase) * -1.4;
  trunkGroup.rotation.y = t * 0.12;
  giftFillLight.intensity = 2.6 * trunkVis;
  giftRimLight.intensity = 1.6 * trunkVis;

  for (let i = 0; i < giftBoxes.length; i++) {
    const box = giftBoxes[i];
    const ud = box.userData;
    const rawG = Math.max(0, Math.min(1, (igniteProgress - 0.48 - ud.delay * 0.45) / 0.35));
    const easeG = 1 - Math.pow(1 - rawG, 3);
    const gVis = Math.max(0.0001, easeG * (1 - morphProgress * 1.55));
    box.scale.setScalar(gVis);

    // 计算点水波纹扫过礼物盒时的额外轻晃
    const waterT = waterMirror.material.uniforms.time.value;
    let rippleLift = 0;
    let rippleTilt = 0;
    for (let r = 0; r < MAX_RIPPLES; r++) {
      const rp = clickRipples[r];
      const age = (waterT - rp.z) * 2.1;
      if (age > 0 && age < 3.0 && rp.w > 0.01) {
        const d = Math.hypot(box.position.x - rp.x, box.position.z - rp.z);
        const radius = age * 3.3;
        const env = Math.exp(-Math.pow(d - radius, 2) * 1.4) * Math.exp(-age * 1.05);
        rippleLift += Math.sin((d - radius) * 6.0) * env * 0.09;
        rippleTilt += Math.cos((d - radius) * 6.0) * env * 0.11;
      }
    }

    // 随冬夜湖水极其轻微地呼吸起伏，并在开场时从水下轻轻浮出水面
    const emergeOffset = (1 - easeG) * -0.9;
    box.position.y = ud.baseY + emergeOffset + (Math.sin(t * 1.35 + ud.phase) * 0.028 + rippleLift) * gVis;
    box.rotation.x = Math.sin(t * 1.05 + ud.phase) * 0.022 + rippleTilt;
    box.rotation.z = Math.cos(t * 0.92 + ud.phase) * 0.022 + rippleTilt * 0.6;

    // 礼盒掀盖冒星光彩蛋动画（优雅向后弹开并点亮盒心暖光）
    if (ud.openTimer > 0) {
      ud.openTimer = Math.max(0, ud.openTimer - dt);
    }
    const targetOpen = ud.openTimer > 0 ? 1 : 0;
    ud.openAmount += (targetOpen - ud.openAmount) * Math.min(1, dt * (targetOpen > 0 ? 6.5 : 3.2));
    if (ud.lidPivot) {
      ud.lidPivot.rotation.x = -ud.openAmount * 0.68; // 优雅向后掀开约 39 度
    }
    if (ud.innerGlowMat) {
      ud.innerGlowMat.opacity = ud.openAmount * 0.85;
    }

    // 礼盒专属冬夜盲盒签缓缓上浮、定格展示、再化光消散
    if (ud.wishSprite) {
      if (ud.wishAge > 0 && state === 'tree') {
        ud.wishAge += dt;
        const dur = 3.8;
        if (ud.wishAge >= dur) {
          ud.wishAge = 0;
          ud.wishSprite.visible = false;
          ud.wishSprite.material.opacity = 0;
        } else {
          const p = ud.wishAge / dur;
          const worldP = new THREE.Vector3();
          box.getWorldPosition(worldP);
          ud.wishSprite.visible = true;
          ud.wishSprite.position.set(
            worldP.x,
            worldP.y + (ud.boxHeight || 0.7) + 0.55 + Math.pow(p, 0.7) * 1.45,
            worldP.z
          );
          const fadeIn = Math.min(1, p / 0.18);
          const fadeOut = Math.min(1, (1 - p) / 0.25);
          ud.wishSprite.material.opacity = fadeIn * fadeOut * 0.96;
        }
      } else {
        ud.wishSprite.visible = false;
        ud.wishSprite.material.opacity = 0;
      }
    }
  }

  // 更新礼盒涌出的星尘粒子
  let anyGSpark = false;
  for (let i = 0; i < GIFT_SPARK_COUNT; i++) {
    if (gSparkLife[i] <= 0.005) continue;
    const i3 = i * 3;
    gSparkLife[i] -= dt * 0.58;
    gSparkPos[i3] += gSparkVel[i3] * dt;
    gSparkPos[i3 + 1] += gSparkVel[i3 + 1] * dt;
    gSparkPos[i3 + 2] += gSparkVel[i3 + 2] * dt;
    gSparkVel[i3] *= 0.96;
    gSparkVel[i3 + 1] *= 0.975;
    gSparkVel[i3 + 2] *= 0.96;
    anyGSpark = true;
  }
  if (anyGSpark) {
    gSparkGeo.attributes.position.needsUpdate = true;
    gSparkGeo.attributes.aLife.needsUpdate = true;
  }

  // 雕塑树顶星在星尘织到最高点时（最后 18%）璀璨绽放，并随音乐心跳呼吸
  const starVis = Math.max(0.0001, Math.min(1, (igniteProgress - 0.78) / 0.22) * (1 - morphProgress * 1.6));
  starGroup.scale.setScalar(starVis * (0.94 + Math.sin(t * 2.1) * 0.04 + activePulse * 0.08));
  starCoreMat.emissiveIntensity = 1.45 + activePulse * 0.65;
  starGroup.rotation.y = t * 0.35;
  starRing.rotation.z = t * 0.55;

  // 彻底隐藏隐退后的树身附属物体，杜绝照片模式下的任何穿模
  const showTreeAccessories = (igniteProgress > 0.05) && (morphProgress < 0.72);
  basePropsGroup.visible = showTreeAccessories;
  coutureGroup.visible = showTreeAccessories;
  starGroup.visible = showTreeAccessories && igniteProgress > 0.76;
  pearlMesh.visible = showTreeAccessories;
  crystalMesh.visible = showTreeAccessories;
  starletMesh.visible = showTreeAccessories;

  // 更新入水飞溅水花物理抛物线与发光涟漪环
  if (splashLight.intensity > 0.02) {
    splashLight.intensity *= Math.pow(0.08, dt);
  } else {
    splashLight.intensity = 0;
  }

  if (splashActive) {
    let aliveCount = 0;
    for (let i = 0; i < SPLASH_COUNT; i++) {
      if (splashLife[i] <= 0) continue;
      const i3 = i * 3;
      splashVel[i3 + 1] -= 9.2 * dt; // 真实重力下落
      splashPos[i3] += splashVel[i3] * dt;
      splashPos[i3 + 1] += splashVel[i3 + 1] * dt;
      splashPos[i3 + 2] += splashVel[i3 + 2] * dt;
      splashVel[i3] *= 0.985;
      splashVel[i3 + 2] *= 0.985;

      // 落回水面后轻微弹起并化为水雾消散
      if (splashPos[i3 + 1] < 0.04) {
        splashPos[i3 + 1] = 0.04;
        splashVel[i3 + 1] *= -0.22;
        splashLife[i] -= dt * 1.9;
      } else {
        splashLife[i] -= dt / splashMaxLife[i];
      }
      if (splashLife[i] > 0) aliveCount++;
    }
    splashGeo.attributes.position.needsUpdate = true;
    splashGeo.attributes.aLife.needsUpdate = true;
    if (aliveCount === 0) {
      splashActive = false;
      splashPoints.visible = false;
    }
  }

  controls.update();
  composer.render();
}

animate();
