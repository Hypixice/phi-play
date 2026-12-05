    (() => {
      'use strict';

      /* ========================================================================
         1. 轻量程序化占位曲绘 & 头像生成
         ======================================================================== */
      function makeCover(c1, c2, c3, label) {
        const cv = document.createElement('canvas');
        cv.width = 640; cv.height = 360;
        const g = cv.getContext('2d');
        const grd = g.createLinearGradient(0, 0, 640, 360);
        grd.addColorStop(0, c1); grd.addColorStop(0.55, c2); grd.addColorStop(1, c3);
        g.fillStyle = grd; g.fillRect(0, 0, 640, 360);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.beginPath(); g.moveTo(220, 0); g.lineTo(340, 0); g.lineTo(180, 360); g.lineTo(60, 360); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2;
        g.beginPath(); g.arc(460, 185, 115, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(460, 185, 76, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.74)';
        g.font = '300 42px "Segoe UI", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(label, 320, 180);
        return cv.toDataURL('image/jpeg', 0.84);
      }

      function makeAvatar() {
        const cv = document.createElement('canvas');
        cv.width = 240; cv.height = 160;
        const g = cv.getContext('2d');
        const grd = g.createLinearGradient(0, 0, 240, 160);
        grd.addColorStop(0, '#5a1212'); grd.addColorStop(0.5, '#1d2228'); grd.addColorStop(1, '#0e3c2b');
        g.fillStyle = grd; g.fillRect(0, 0, 240, 160);
        g.fillStyle = 'rgba(255,215,90,0.22)';
        g.beginPath(); g.arc(120, 88, 52, 0, Math.PI * 2); g.fill();
        const letters = [['H','#fff'],['Y','#4ade80'],['P','#60a5fa'],['I','#fff'],['X','#4ade80'],['I','#60a5fa'],['C','#fff'],['E','#60a5fa']];
        g.font = '600 30px "Segoe UI", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        letters.forEach((it, i) => {
          g.fillStyle = it[1];
          g.fillText(it[0], 34 + i * 24.5, 76);
        });
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(26, 102); g.lineTo(214, 102); g.stroke();
        return cv.toDataURL('image/jpeg', 0.9);
      }

      const EMPTY_SONG = {
        id: '__empty', title: '还没有谱面', artist: '点击左上角「导入谱面」开始', charter: '-', illus: '-',
        cover: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#12141a"/></svg>'),
        diffs: { IN: { level: '-', score: 0, acc: 0, grade: '' } }
      };
      const TIPS = [
        'Tip: 判定区间其实很宽容，不宽容的是你突然发僵的大脑。',
        'Tip: 你喜欢上面的曲绘吗？',
        'Tip: 游玩前请适当活动手指，避免长时间高强度打歌造成疲劳。',
        'Tip: 点击右上角用户信息卡可以折叠或展开昵称栏。',
        'Tip: biligros 核心已准备就绪，支持导入 .pez / .zip / .json 谱面。'
      ];

      let CHAPTERS = [
        { id: 'turbogros', title: 'Turbogros', cover: makeCover('#5a2d08', '#8a4f10', '#120a04', 'Turbogros'), stats: { all: 12, clear: 4, fc: 1, phi: 0 } },
        { id: 'default', title: '默认合集', cover: makeCover('#3c5a74', '#587492', '#1c2434', '默认合集'), stats: { all: 17, clear: 0, fc: 0, phi: 0 } },
        { id: 'phigros', title: 'Phigros 合集', cover: makeCover('#3a1b2d', '#542a40', '#160d14', 'Phigros'), stats: { all: 42, clear: 28, fc: 12, phi: 3 } },
        { id: 'special', title: 'Phigros 特殊谱', cover: makeCover('#362c32', '#4c3e44', '#161214', 'Special'), stats: { all: 9, clear: 2, fc: 0, phi: 0 } }
      ];

      const SONGS = [
        { id: 'bloom', title: 'bloom', artist: 'daiki feet.三木谷奈々', charter: 'StarSea - bloom amid all bleak winds', illus: 'Acacia', cover: makeCover('#2a5c8a', '#6ba3cc', '#1a2438', 'bloom'), diffs: { IN: { level: '12', score: 0, acc: 0.0, grade: 'New' }, HD: { level: '9', score: 942100, acc: 96.42, grade: 'S' } } },
        { id: 'lyrith', title: 'Lyrith -迷宮リリス-', artist: 'ユメミド', charter: 'Ctymax vs. Rikko', illus: 'HanK', cover: makeCover('#4a1238', '#8a1c52', '#1a0a16', 'Lyrith'), diffs: { IN: { level: '16', score: 882340, acc: 89.12, grade: 'B' }, HD: { level: '11', score: 961200, acc: 97.45, grade: 'V' } } },
        { id: 'intro', title: 'Introduction', artist: '姜米條&ElousΛ.-FZ', charter: '姜米條 (Sim-Phi Custom)', illus: '姜米條', cover: makeCover('#18289a', '#2c42d4', '#101442', 'Introduction'), diffs: { IN: { level: '14', score: 663722, acc: 73.35, grade: 'F' }, EZ: { level: '6', score: 1000000, acc: 100.0, grade: 'φ' } } },
        { id: 'merikuri', title: '今年も「雪降り、メリクリ」目指して頑張ります！！', artist: 'AiSS vs. 华饭', charter: 'Clutter & Catcats', illus: 'knife', cover: makeCover('#1a3a52', '#3a6c8a', '#0f1c26', 'メリクリ'), diffs: { SP: { level: '?', score: 842100, acc: 85.4, grade: 'C' } } },
        { id: 'hate', title: 'ハテ', artist: 'rN || Frums', charter: 'StardustRay', illus: 'A-Zero', cover: makeCover('#521216', '#8a2228', '#1a080a', 'ハテ'), diffs: { AT: { level: '18', score: 794500, acc: 81.25, grade: 'C' }, IN: { level: '15', score: 928400, acc: 94.1, grade: 'S' } } },
        { id: 'message', title: 'Message', artist: 'Se-U-Ra', charter: 'Barbarianerman', illus: 'Kuro', cover: makeCover('#143832', '#26685c', '#0a1816', 'Message'), diffs: { IN: { level: '17', score: 961400, acc: 97.6, grade: 'V' } } },
        { id: 'rrharil', title: "Rrhar'il", artist: 'Team Grimoire', charter: 'Rikko & Ctymax', illus: 'S.N.', cover: makeCover('#2a1852', '#4c2c8a', '#100a1c', "Rrhar'il"), diffs: { AT: { level: '16', score: 912300, acc: 92.8, grade: 'A' }, IN: { level: '15', score: 988400, acc: 99.12, grade: 'V' } } }
      ];

      /* ========================================================================
         2. 全局状态 & DOM 引用
         ======================================================================== */
      const savedChap = parseInt(localStorage.getItem('phi_last_chap') || '0', 10);
      const initChap = (!isNaN(savedChap) && savedChap >= 0 && savedChap < CHAPTERS.length) ? savedChap : 0;

      const state = {
        view: 'studio',
        prevViewBeforeSettings: 'chapter',
        bootTimers: [],
        sceneTimers: [],
        fadeTimer: null,
        isFadingBlack: false,
        isSceneLoading: false,
        chapExpanded: initChap,
        chapScrollX: 0,
        chapVelX: 0,
        chapDragging: false,
        chapDragMoved: false,
        songList: [],
        chapterSongs: [],
        allSongs: [],
        songViewMode: 'chapter',
        challengePicks: [],
        challengeStartCb: null,
        focusCb: null,
        lastFocusIdx: -1,
        songPos: 0,
        songTarget: 0,
        songVel: 0,
        songDragging: false,
        songDragMoved: false,
        lastFloor: -1,
        lastCeil: -1,
        curSongIdx: 0,
        curDiffKey: 'IN',
        sortMode: 0,
        mods: { mirror: false, autoplay: false, practice: false },
        settings: { offset: 0, notesize: 1.0, bgdim: 54, hitsound: true, bgmvol: 100 },
        statDiffIdx: 2,
        paused: false,
        playCb: null,
        viewCb: null,
        loadingCb: null,
        settingsTabCb: null,
        pauseCb: null,
        quitCb: null,
        settingsCb: null,
        profileCb: null,
      songOpsCb: null,
        sfxCb: null,
        chartLoadingActive: false,
        chartExitTimer: null,
        bgStyle: 'orb',
        bootMusicCb: null
      };

      function emitSfx(name) {
        try { if (typeof state.sfxCb === 'function') state.sfxCb(name); } catch (_) {}
      }

      const SORT_MODES = ['默认', '名称', '定数'];
      const STAT_DIFFS = [
        { key: 'EZ', clear: '12/20', fc: '8/20', phi: '3/20' },
        { key: 'HD', clear: '9/20', fc: '4/20', phi: '1/20' },
        { key: 'IN', clear: '4/20', fc: '1/20', phi: '0/20' },
        { key: 'AT', clear: '1/8', fc: '0/8', phi: '0/8' }
      ];

      const bgA = document.getElementById('bg-layer-a');
      const bgB = document.getElementById('bg-layer-b');
      const bootMask = document.getElementById('bg-boot-mask');
      const fadeBlackEl = document.getElementById('screen-fade-black');
      const userCard = document.getElementById('user-profile-card');
      const particleCanvas = document.getElementById('bg-particles');

      /* ========================================================================
         3. 工具函数
         ======================================================================== */
      function fitText(el, maxPx, basePx, minPx = 10) {
        if (!el) return;
        el.style.fontSize = basePx + 'px';
        let sz = basePx;
        while (el.scrollWidth > maxPx && sz > minPx) {
          sz -= 0.5;
          el.style.fontSize = sz + 'px';
        }
      }

      const easeOutQuart = t => 1 - Math.pow(1 - t, 4);
      const easeInOutCirc = t => t < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * t, 2))) / 2 : (Math.sqrt(1 - Math.pow(-2 * t + 2, 2)) + 1) / 2;
      const easeInOutExpo = t => t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;

      let toastTimer = null;
      function showToast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
      }

      function openModal(title, html) {
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-body').innerHTML = html;
        document.getElementById('modal-box').classList.add('open');
      }
      document.getElementById('modal-close').onclick = () => document.getElementById('modal-box').classList.remove('open');
      document.getElementById('modal-box').onclick = e => { if (e.target.id === 'modal-box') e.target.classList.remove('open'); };

      /* ========================================================================
         4. 背景视觉：散景光球（默认，移植自美术资源/phigros.html）
            与三角网格扫描线（解锁课题模式后）
         ======================================================================== */
      const pCtx = particleCanvas.getContext('2d');
      /** 扫描线（课题模式）用的时间轴 */
      let scanTime = 0;
      const CHALLENGE_KEY = 'biligros-challenge';
      const BG_STYLE_KEY = 'biligros-bgstyle';

      function challengeUnlocked() {
        try { return localStorage.getItem(CHALLENGE_KEY) === '1'; } catch (_) { return false; }
      }

      function setChallengeUnlocked(on) {
        try {
          if (on) localStorage.setItem(CHALLENGE_KEY, '1');
          else localStorage.removeItem(CHALLENGE_KEY);
        } catch (_) { /* 隐私模式忽略 */ }
        document.body.classList.toggle('challenge-mode', on === true);
        if (!on) {
          clearTimeout(titleFlashTimer);
          document.getElementById('title-flash')?.classList.remove('burst');
        }
        applyBgStyle();
        syncChallengeUI();
      }

      function bgStyle() {
        if (challengeUnlocked()) {
          try {
            const saved = localStorage.getItem(BG_STYLE_KEY);
            if (saved === 'scan' || saved === 'orb') return saved;
          } catch (_) { /* 忽略 */ }
          return 'scan';
        }
        return 'orb';
      }

      /** 画布尺寸跟随实际渲染宽高：防止移动端地址栏/旋转导致光球纵横比拉伸 */
      let particleCssW = window.innerWidth;
      let particleCssH = window.innerHeight;
      let particleDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

      function resizeParticles() {
        const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
        const cw = Math.max(320, Math.round(particleCanvas.clientWidth || window.innerWidth));
        const ch = Math.max(240, Math.round(particleCanvas.clientHeight || window.innerHeight));
        const w = Math.round(cw * dpr);
        const h = Math.round(ch * dpr);
        particleCssW = cw;
        particleCssH = ch;
        particleDpr = dpr;
        if (particleCanvas.width !== w || particleCanvas.height !== h) {
          particleCanvas.width = w;
          particleCanvas.height = h;
          if (state.bgStyle === 'orb') {
            orbs.length = 0;
            seedOrbs();
          }
        }
      }
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', resizeParticles);
      }

      function applyBgStyle() {
        const style = bgStyle();
        state.bgStyle = style;
        particleCanvas.classList.toggle('is-scan', style === 'scan');
        orbs.length = 0;
        if (style === 'orb') seedOrbs();
      }

      function syncChallengeUI() {
        const sw = document.getElementById('sw-challenge');
        if (sw != null) sw.classList.toggle('on', challengeUnlocked());
        document.body.classList.toggle('challenge-mode', challengeUnlocked());
      }

      /* ── 4.1 散景光球（四层 + 稀有光球，参数取自 phigros.html） ───────── */
      const ORB_TINTS = [
        [155, 160, 170],
        [178, 182, 190],
        [196, 200, 208],
        [218, 221, 228]
      ];
      const SPRITE_SIZE = 256;
      const orbSprites = [];

      function buildOrbSprites() {
        orbSprites.length = 0;
        for (const tint of ORB_TINTS) {
          const cv = document.createElement('canvas');
          cv.width = SPRITE_SIZE;
          cv.height = SPRITE_SIZE;
          const g = cv.getContext('2d');
          const c = SPRITE_SIZE / 2;
          const coreEnd = 0.65 * c;
          const featherEnd = 0.88 * c;
          const haloEnd = c;
          const grd = g.createRadialGradient(c, c, 0, c, c, haloEnd);
          const [r, gg, b] = tint;
          grd.addColorStop(0, `rgba(${r},${gg},${b},1)`);
          grd.addColorStop(coreEnd / haloEnd, `rgba(${r},${gg},${b},0.96)`);
          grd.addColorStop(featherEnd / haloEnd, `rgba(${r},${gg},${b},0.34)`);
          grd.addColorStop(0.96, `rgba(${r},${gg},${b},0.08)`);
          grd.addColorStop(1, `rgba(${r},${gg},${b},0)`);
          g.fillStyle = grd;
          g.beginPath();
          g.arc(c, c, haloEnd, 0, Math.PI * 2);
          g.fill();
          orbSprites.push(cv);
        }
      }
      buildOrbSprites();

      const orbs = [];
      const ORB_TARGET = 15;
      let rareCooldown = 8;
      let scanPhase = 0;

      function orbRadiusForTier(tier, minDim) {
        if (tier === 3) return (0.027 + Math.random() * 0.009) * minDim;
        if (tier === 1) return (0.008 + Math.random() * 0.007) * minDim;
        if (tier === 2) return (0.016 + Math.random() * 0.009) * minDim;
        return (0.013 + Math.random() * 0.009) * minDim;
      }

      function orbAlphaForTier(tier) {
        if (tier === 3) return 0.52 + Math.random() * 0.14;
        if (tier === 1) return 0.18 + Math.random() * 0.14;
        if (tier === 2) return 0.26 + Math.random() * 0.18;
        return 0.10 + Math.random() * 0.08;
      }

      function spawnOrb(tier, spread) {
        const cw = particleCssW || window.innerWidth;
        const ch = particleCssH || window.innerHeight;
        const minDim = Math.min(cw, ch);
        const radius = orbRadiusForTier(tier, minDim);
        let x;
        let y;
        if (spread === true) {
          x = Math.random() * cw;
          y = Math.random() * ch;
        } else {
          x = Math.random() * cw;
          y = ch + radius * 2;
        }
        orbs.push({
          tier,
          layer: tier === 3 ? 3 : Math.min(3, Math.max(0, tier + (Math.random() < 0.3 ? 1 : 0))),
          x,
          y,
          radius,
          alpha: orbAlphaForTier(tier),
          vy: -(0.55 + Math.random() * 0.9) * (tier === 1 ? 1.7 : 1) * (minDim / 900),
          vx: -0.18 + Math.random() * 0.36,
          wobbleSeed: Math.random() * Math.PI * 2,
          wobbleAmp: 0.35 + Math.random() * 0.75,
          age: 0,
          life: 26 + Math.random() * 22
        });
      }

      function seedOrbs() {
        orbs.length = 0;
        for (let i = 0; i < ORB_TARGET; i++) {
          const roll = Math.random();
          const tier = roll > 0.86 ? 2 : roll > 0.62 ? 1 : 0;
          spawnOrb(tier, true);
        }
      }

      function stepOrbs(dt) {
        const dpr = particleDpr || 1;
        pCtx.setTransform(1, 0, 0, 1, 0, 0);
        pCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
        pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        rareCooldown -= dt;

        if (orbs.length < ORB_TARGET) {
          const roll = Math.random();
          spawnOrb(roll > 0.86 ? 2 : roll > 0.62 ? 1 : 0, false);
        }
        if (rareCooldown <= 0) {
          rareCooldown = 15;
          if (Math.random() < 0.15 && !orbs.some(o => o.tier === 3)) spawnOrb(3, false);
        }

        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          o.age += dt;
          o.y += o.vy * dt * 60;
          o.x += o.vx * 60 * dt + Math.sin(o.age * 0.8 + o.wobbleSeed) * o.wobbleAmp * 0.35;
          // 边缘淡入淡出
          const fadeIn = Math.min(1, o.age / 1.6);
          const fadeOut = Math.min(1, Math.max(0, (o.life - o.age) / 2.4));
          if (o.age > o.life || o.y < -o.radius * 4) {
            orbs.splice(i, 1);
            continue;
          }
          const size = o.radius * 2.15 * 2;
          const sprite = orbSprites[Math.min(3, o.layer)];
          pCtx.globalAlpha = o.alpha * fadeIn * fadeOut;
          pCtx.drawImage(sprite, o.x - size / 2, o.y - size / 2, size, size);
        }
        pCtx.globalAlpha = 1;
        pCtx.setTransform(1, 0, 0, 1, 0, 0);
      }

      /* ── 4.2 三角网格扫描线（WebGL 着色器，复刻 phispler trigrid_preview） ── */

      const TRIGRID_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_time;
uniform vec2 u_res;
uniform float u_glowScale;
uniform float u_isTitle;

void main() {
  vec2 uv = v_uv;
  vec2 p = uv - 0.5;
  float r2 = dot(p, p);

  // 轻度穹顶弧度：以纵向曲率为主、大幅收弱左右边缘的径向畸变，消除左右鱼眼感
  vec2 d = vec2(
    p.x / (1.0 + 0.42 * p.y * p.y + 0.10 * p.x * p.x),
    p.y / (1.0 + 0.20 * p.x * p.x + 0.14 * p.y * p.y)
  );

  // 对应 trigrid_preview 默认 tex_size = (0.2, 0.25)
  vec2 texSize = vec2(0.2, 0.25);
  vec2 gridUv = d / texSize + vec2(0.5, 0.5);

  vec3 mask = texture2D(u_tex, gridUv).rgb;
  float gridLine = mask.r;
  float gridGlow = mask.g;
  float gridFace = mask.b;

  // 扫描波自下而上平滑扫过（WebGL 中 uv.y=0 为底部，uv.y=1 为顶部）
  float yBot = uv.y;
  float cycle = fract(u_time * 0.145);
  float scanPos = -0.58 + cycle * 2.38;
  float dist = yBot - scanPos;
  // 向上推进的前沿较利落，下方拖尾柔和衰减
  float wave = exp(-pow(max(dist, 0.0) / 0.22, 2.0)) * exp(-pow(min(dist, 0.0) / 0.38, 2.0));
  float focus = 0.76 + 0.34 * exp(-dot(p * vec2(1.1, 1.0), p * vec2(1.1, 1.0)) * 2.0);
  float glowEnv = clamp(wave * focus, 0.0, 1.25);

  // 屏幕内扫光存在度：无扫光时为 0，即将进入或经过屏幕时平滑升至 1
  float screenLight = smoothstep(-0.46, 0.24, scanPos) * (1.0 - smoothstep(0.84, 1.48, scanPos));

  // 课题模式「点击屏幕开始」页扫光更亮，且无扫光时背景压暗、扫光来临时背景变亮；其余页面保持现状
  float scanGlow = glowEnv * u_glowScale;

  // trigrid_preview 配色：标题页保持青蓝扫光，其余页面改为克制的偏白微青冷光
  float baseAlpha = u_isTitle > 0.5 ? mix(0.42, 0.0, screenLight) : 0.22;
  vec3 faceColor = u_isTitle > 0.5 ? vec3(0.702, 0.9449554, 1.0) : vec3(0.84, 0.96, 1.0);
  vec3 gridColor = vec3(1.0, 1.0, 1.0);
  vec3 glowColor = u_isTitle > 0.5 ? vec3(0.383, 0.8843222, 1.0) : vec3(0.72, 0.92, 1.0);

  float titleBoost = u_isTitle > 0.5 ? 1.12 : 0.78;
  float baseLine = u_isTitle > 0.5 ? 0.20 : 0.085;
  float lineIntensity = (baseLine + 0.78 * scanGlow * titleBoost) * (u_isTitle > 0.5 ? 0.54 : 0.46) * gridLine;
  float glowIntensity = scanGlow * (u_isTitle > 0.5 ? 0.88 : 0.44) * gridGlow;
  float faceIntensity = scanGlow * (u_isTitle > 0.5 ? 0.12 : 0.05) * gridFace;
  float nodeBloom = pow(gridLine * gridGlow, 1.08) * scanGlow * (u_isTitle > 0.5 ? 0.68 : 0.36);

  vec3 addCol =
    faceColor * faceIntensity +
    glowColor * glowIntensity +
    gridColor * (lineIntensity + nodeBloom);

  // 按标准 straight-alpha 合成（premultipliedAlpha: false）：
  // 先在预乘空间累加暗幕与网格/扫光颜色，再除以 outAlpha 还原纯白/纯青本色，
  // 避免背景变亮（baseAlpha → 0）时非发光区线条因未反预乘而发灰变暗。
  float addLum = max(addCol.r, max(addCol.g, addCol.b));
  float lightAlpha = clamp(addLum * (u_isTitle > 0.5 ? 0.85 : 0.78), 0.0, 1.0);
  float outAlpha = clamp(baseAlpha + lightAlpha * (1.0 - baseAlpha), 0.0, 0.96);
  vec3 premulCol = vec3(0.014, 0.016, 0.022) * baseAlpha + addCol;
  vec3 outCol = outAlpha > 0.001 ? clamp(premulCol / outAlpha, 0.0, 1.0) : vec3(0.0);

  gl_FragColor = vec4(outCol, outAlpha);
}
`;

      let triGlState = null;

      function initTriGridGL() {
        if (triGlState != null) return triGlState;
        const cv = document.createElement('canvas');
        const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
        if (!gl) {
          triGlState = { failed: true };
          return triGlState;
        }

        const vsSrc = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  v_uv = a_pos * 0.5 + 0.5;
}
`;
        const compile = (type, src) => {
          const sh = gl.createShader(type);
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            console.warn('[biligros] trigrid shader compile error:', gl.getShaderInfoLog(sh));
            return null;
          }
          return sh;
        };
        const vs = compile(gl.VERTEX_SHADER, vsSrc);
        const fs = compile(gl.FRAGMENT_SHADER, TRIGRID_FS);
        if (!vs || !fs) {
          triGlState = { failed: true };
          return triGlState;
        }
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          triGlState = { failed: true };
          return triGlState;
        }

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const posLoc = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        // 先放一个 1x1 占位像素，等 TriGridBase.png 加载完立即替换
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        const st = {
          failed: false,
          ready: false,
          cv,
          gl,
          prog,
          tex,
          uTex: gl.getUniformLocation(prog, 'u_tex'),
          uTime: gl.getUniformLocation(prog, 'u_time'),
          uRes: gl.getUniformLocation(prog, 'u_res'),
          uGlowScale: gl.getUniformLocation(prog, 'u_glowScale'),
          uIsTitle: gl.getUniformLocation(prog, 'u_isTitle')
        };

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          const isPow2 = (n) => (n & (n - 1)) === 0;
          if (isPow2(img.naturalWidth) && isPow2(img.naturalHeight)) {
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          }
          st.ready = true;
        };
        img.src = './img/TriGridBase.png';

        triGlState = st;
        return st;
      }

      function stepScanlines(dt) {
        const ctx = pCtx;
        if (!ctx) return;
        const W = particleCanvas.width;
        const H = particleCanvas.height;
        scanTime += dt;

        const st = initTriGridGL();
        if (st.failed || !st.ready) {
          ctx.clearRect(0, 0, W, H);
          return;
        }

        // 限制离屏 WebGL 分辨率上限为 1440px，兼顾清晰度与帧率
        const scale = Math.min(1, 1440 / Math.max(W, H, 1));
        const gw = Math.max(320, Math.round(W * scale));
        const gh = Math.max(180, Math.round(H * scale));
        if (st.cv.width !== gw || st.cv.height !== gh) {
          st.cv.width = gw;
          st.cv.height = gh;
        }

        const gl = st.gl;
        gl.viewport(0, 0, gw, gh);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(st.prog);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, st.tex);
        gl.uniform1i(st.uTex, 0);
        gl.uniform1f(st.uTime, scanTime);
        gl.uniform2f(st.uRes, gw, gh);
        const onTitle = state.view === 'title';
        gl.uniform1f(st.uGlowScale, onTitle ? 1.0 : 0.42);
        gl.uniform1f(st.uIsTitle, onTitle ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(st.cv, 0, 0, W, H);
      }


      function stepParticles(dt) {
        if (!particleCanvas.classList.contains('visible')) return;
        const cw = Math.max(320, Math.round(particleCanvas.clientWidth || window.innerWidth));
        const ch = Math.max(240, Math.round(particleCanvas.clientHeight || window.innerHeight));
        if (cw !== particleCssW || ch !== particleCssH) resizeParticles();
        if (state.bgStyle === 'scan') stepScanlines(dt);
        else stepOrbs(dt);
      }

      /* ========================================================================
         5. 开屏三段引导 & 用户协议弹窗 & 变黑过渡
         ======================================================================== */
      const studioEl = document.getElementById('view-studio');
      const warnEl = document.getElementById('view-warning');
      const titleEl = document.getElementById('view-title');
      const agreeOverlay = document.getElementById('agreement-overlay');

      function clearBootTimers() {
        state.bootTimers.forEach(t => clearTimeout(t));
        state.bootTimers = [];
      }

      function runBlackoutTransition(onBlack) {
        if (state.isFadingBlack) return;
        state.isFadingBlack = true;
        clearTimeout(state.fadeTimer);
        fadeBlackEl.classList.add('active');
        state.fadeTimer = setTimeout(() => {
          if (onBlack) onBlack();
          state.fadeTimer = setTimeout(() => {
            fadeBlackEl.classList.remove('active');
            state.isFadingBlack = false;
          }, 760);
        }, 760);
      }

      let titleFlashTimer = null;
      function triggerTitleFlash() {
        const flash = document.getElementById('title-flash');
        clearTimeout(titleFlashTimer);
        document.body.classList.remove('challenge-reveal');
        if (flash != null) flash.classList.remove('burst');
        if (!challengeUnlocked()) return;
        // 强制回流，保证连续触发也能重放镜头对焦 + 过曝淡化动画
        void document.body.offsetWidth;
        document.body.classList.add('challenge-reveal');
        if (flash != null) flash.classList.add('burst');
        titleFlashTimer = window.setTimeout(() => {
          document.body.classList.remove('challenge-reveal');
          if (flash != null) flash.classList.remove('burst');
        }, 1600);
      }

      function startBootSequence() {
        clearBootTimers();
        state.view = 'studio';
        bootMask.classList.remove('revealed');
        studioEl.classList.remove('active');
        warnEl.classList.remove('active');
        titleEl.classList.remove('active');
        agreeOverlay.classList.remove('open');
        setBgStatic(CHAPTERS[state.chapExpanded].cover);
        syncChallengeUI();
        // 仅课题模式启用 Phigros 3.0 标题曲（8s 渐强入场）；未开课题模式则进标题页后播 TouchToStart0
        if (challengeUnlocked()) {
          try { if (typeof state.bootMusicCb === 'function') state.bootMusicCb('start'); } catch (_) {}
        }
        requestAnimationFrame(() => studioEl.classList.add('active'));
        state.bootTimers.push(setTimeout(() => advanceToWarning(false), 2600));
      }

      function advanceToWarning(early) {
        if (state.view !== 'studio') return;
        clearBootTimers();
        state.view = 'warning';
        studioEl.classList.remove('active');
        if (early === true) {
          advanceToTitle(true);
          return;
        }
        state.bootTimers.push(setTimeout(() => {
          warnEl.classList.add('active');
          // 2.6s（工作室）+ 0.6s（过渡）+ 4.8s（警告）= 8.0s 出标题页
          state.bootTimers.push(setTimeout(() => advanceToTitle(false), 4800));
        }, 600));
      }

      function advanceToTitle(early) {
        if (state.view !== 'warning' && state.view !== 'studio') return;
        clearBootTimers();
        state.view = 'title';
        studioEl.classList.remove('active');
        warnEl.classList.remove('active');
        if (CHAPTERS[state.chapExpanded]) setBgStatic(CHAPTERS[state.chapExpanded].cover);
        const isChallenge = challengeUnlocked();
        if (early === true && isChallenge) {
          // 课题模式提前跳过：音乐不足 8s 就补到 8s，接着按 8s → 结尾循环
          try { if (typeof state.bootMusicCb === 'function') state.bootMusicCb('jump'); } catch (_) {}
        }
        // 仅在课题模式揭示标题页的瞬间触发模糊+变亮闪光（不再提前在黑屏时抢跑）
        state.bootTimers.push(setTimeout(() => {
          document.body.classList.add('is-title-view');
          bootMask.classList.add('revealed');
          particleCanvas.classList.add('visible');
          titleEl.classList.add('active');
          syncChallengeUI();
          if (isChallenge) triggerTitleFlash();
          try { if (typeof state.viewCb === 'function') state.viewCb('title', true); } catch (_) {}
          setTimeout(() => {
            if (state.view === 'title' && !agreementAccepted()) agreeOverlay.classList.add('open');
          }, isChallenge ? 520 : 260);
        }, early === true ? 60 : 320));
      }

      function enterChapterWithBlackFade() {
        if (state.isFadingBlack) return;
        clearBootTimers();
        agreeOverlay.classList.remove('open');
        try { if (typeof state.bootMusicCb === 'function') state.bootMusicCb('stop'); } catch (_) {}
        try { if (typeof state.loadingCb === 'function') state.loadingCb(); } catch (_) {}
        runBlackoutTransition(() => {
          titleEl.classList.remove('active');
          switchView('chapter');
        });
      }

      // 协议没同意之前不允许跳过工作室/警告页；同意之后点这两屏直接进「点击屏幕开始」
      studioEl.addEventListener('click', () => {
        if (!agreementAccepted()) return;
        advanceToTitle(true);
      });
      warnEl.addEventListener('click', () => {
        if (!agreementAccepted()) return;
        advanceToTitle(true);
      });

      titleEl.addEventListener('click', e => {
        if (e.target.closest('#agreement-overlay')) return;
        if (agreeOverlay.classList.contains('open')) return;
        if (state.view === 'title') enterChapterWithBlackFade();
      });

      const AGREEMENT_DETAIL_HTML = `
        <div class="modal-row"><span>1. 本项目（biligros）为非商业同人前端界面与音频可视化技术演示作品，与 Pigeon Games（鸽游）无官方隶属关系。</span></div>
        <div class="modal-row"><span>2. 页面内演示曲目与占位图仅用于界面交互展示；您自行导入的本地谱面与音频文件仅在浏览器本地内存中解析运行，不会上传至任何服务器。</span></div>
        <div class="modal-row"><span>3. 游玩过程中如出现光敏性不适，请立即停止使用并休息。</span></div>
      `;

      document.getElementById('btn-read-agreement').addEventListener('click', e => {
        e.stopPropagation();
        openModal('用户协议与免责声明', AGREEMENT_DETAIL_HTML);
      });

      document.getElementById('btn-agree-accept').addEventListener('click', e => {
        e.stopPropagation();
        agreeOverlay.classList.remove('open');
        rememberAgreement();
        // 同意用户协议后保持在「点击屏幕开始」页，由玩家再次点击进入章节
      });

      document.getElementById('btn-agree-decline').addEventListener('click', e => {
        e.stopPropagation();
        showToast('您已拒绝协议，正在退出...');
        setTimeout(() => {
          try { window.close(); } catch (_) {}
          agreeOverlay.classList.remove('open');
          titleEl.classList.remove('active');
          bootMask.classList.remove('revealed');
          particleCanvas.classList.remove('visible');
          state.view = 'declined';
        }, 650);
      });

      // 课题模式开关（设置 → 其他）
      const challengeSwitch = document.getElementById('sw-challenge');
      if (challengeSwitch != null) {
        challengeSwitch.addEventListener('click', e => {
          e.stopPropagation();
          setChallengeUnlocked(!challengeUnlocked());
          showToast(challengeUnlocked() ? '课题模式已解锁：背景切换为扫描线' : '课题模式已关闭：背景回到散景光球');
        });
      }

      /* ========================================================================
         6. 背景控制
         ======================================================================== */
      /* 背景模糊预生成缓存：首次见到某张曲绘时，在 320px 小图上用 canvas filter
         模糊一次并转成 dataURL，之后所有背景层直接用这张模糊图，省掉每帧的高斯模糊。 */
      const blurCache = new Map();
      const blurResolved = new Map();

      function preblurCover(url) {
        if (url == null || url === '') return Promise.resolve(url);
        const hit = blurCache.get(url);
        if (hit != null) return hit;
        const task = (async () => {
          try {
            const img = new Image();
            img.decoding = 'async';
            img.src = url;
            if (typeof img.decode === 'function') await img.decode();
            else await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
            const w = 320;
            const h = Math.max(1, Math.round(w * (img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1)));
            const cv = document.createElement('canvas');
            cv.width = w;
            cv.height = h;
            const g = cv.getContext('2d');
            if (g == null) return url;
            const supportsCanvasFilter = 'filter' in g && typeof g.filter === 'string';
            if (!supportsCanvasFilter) {
              document.body.classList.add('no-canvas-blur');
              return url;
            }
            g.filter = 'blur(14px)';
            // 边缘多画一圈，避免模糊把四周吃成透明
            g.drawImage(img, -24, -24, w + 48, h + 48);
            const dataUrl = cv.toDataURL('image/jpeg', 0.74);
            blurResolved.set(url, dataUrl);
            return dataUrl;
          } catch {
            return url;
          }
        })();
        blurCache.set(url, task);
        return task;
      }

      function applyPreblurredBg(el, url) {
        el.dataset.src = url;
        const ready = blurResolved.get(url);
        el.style.backgroundImage = `url("${ready || url}")`;
        if (!ready) {
          void preblurCover(url).then(blurred => {
            if (blurred != null && blurred !== url && el.dataset.src === url) {
              el.style.backgroundImage = `url("${blurred}")`;
            }
          });
        }
      }

      function setBgStatic(url) {
        applyPreblurredBg(bgA, url);
        bgB.style.opacity = '0';
        bgB.style.maskImage = 'none';
        bgB.style.webkitMaskImage = 'none';
      }

      function setBgFeatheredWipe(urlA, urlB, frac) {
        if (bgA.dataset.src !== urlA) {
          applyPreblurredBg(bgA, urlA);
        }
        if (frac <= 0.002 || urlA === urlB) {
          bgB.style.opacity = '0';
          return;
        }
        if (bgB.dataset.src !== urlB) {
          applyPreblurredBg(bgB, urlB);
        }
        const splitY = (1 - frac) * 100;
        const grad = `linear-gradient(to bottom, transparent ${splitY - 12}%, black ${splitY + 12}%)`;
        bgB.style.opacity = '1';
        bgB.style.maskImage = grad;
        bgB.style.webkitMaskImage = grad;
      }

      /* ========================================================================
         7. 双层裁切 Loading... 动画器 + 慢速先黑再显/隐全屏过渡
         ======================================================================== */
      let loadAnimRaf = null, loadStart = 0;
      function startLoadingWipe(el) {
        stopLoadingWipe();
        loadStart = performance.now();
        function tick(now) {
          const cycle = (now - loadStart) % 1300;
          if (cycle < 500) {
            const p = easeInOutCirc(cycle / 500) * 100;
            el.style.clipPath = `inset(0 ${100 - p}% 0 0)`;
          } else if (cycle < 650) {
            el.style.clipPath = 'inset(0 0 0 0)';
          } else if (cycle < 1150) {
            const p = easeInOutCirc((cycle - 650) / 500) * 100;
            el.style.clipPath = `inset(0 0 0 ${p}%)`;
          } else {
            el.style.clipPath = 'inset(0 100% 0 0)';
          }
          loadAnimRaf = requestAnimationFrame(tick);
        }
        loadAnimRaf = requestAnimationFrame(tick);
      }
      function stopLoadingWipe() {
        if (loadAnimRaf) cancelAnimationFrame(loadAnimRaf);
        loadAnimRaf = null;
      }

      // 变黑与退黑过渡：在 loading 界面消失前绝不提前播放新视图音乐
      function runSceneLoading(onMid) {
        state.sceneTimers.forEach(t => clearTimeout(t));
        state.sceneTimers = [];
        state.isSceneLoading = true;

        try { if (typeof state.loadingCb === 'function') state.loadingCb(); } catch (_) {}

        const sl = document.getElementById('scene-loading');
        const chap = CHAPTERS[state.chapExpanded];
        const chapSongs = state.allSongs.filter(s => s.id !== '__empty' && (s.chapterId || 'local') === (chap ? chap.id : 'local'));
        const focusSong = (state.view === 'song' && state.songList[state.curSongIdx] && state.songList[state.curSongIdx].id !== '__empty')
          ? state.songList[state.curSongIdx]
          : (chapSongs[0] || null);
        const chapterArt = chap ? chap.cover : null;
        document.getElementById('sl-cover').src = (focusSong && focusSong.cover) || chapterArt || '';
        document.getElementById('sl-tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];

        sl.classList.remove('show-art');
        sl.classList.add('blackout');

        // 1. 850ms 完全变黑后再显示图片与 Loading，并在黑幕下切换底层 DOM
        state.sceneTimers.push(setTimeout(() => {
          sl.classList.add('show-art');
          startLoadingWipe(document.getElementById('sl-full'));
          if (onMid) onMid();
        }, 860));

        // 2. 渐隐图片回到纯黑
        state.sceneTimers.push(setTimeout(() => {
          sl.classList.remove('show-art');
        }, 1780));

        // 3. Loading 画面彻底消失、黑幕开始揭开时再放行新界面的预览曲 / BGM
        state.sceneTimers.push(setTimeout(() => {
          sl.classList.remove('blackout');
          stopLoadingWipe();
          state.isSceneLoading = false;
          try { if (typeof state.viewCb === 'function') state.viewCb(state.view, true); } catch (_) {}
          if (state.view === 'song') {
            state.lastFocusIdx = state.curSongIdx;
            try { if (typeof state.focusCb === 'function') state.focusCb(state.songList[state.curSongIdx]); } catch (_) {}
          }
        }, 2380));
      }

      /* ========================================================================
         8. 视图切换
         ======================================================================== */
      const AGREEMENT_KEY = 'phi_agreed_v1';
      function agreementAccepted() {
        try { return localStorage.getItem(AGREEMENT_KEY) === '1'; } catch (_) { return false; }
      }
      function rememberAgreement() {
        try { localStorage.setItem(AGREEMENT_KEY, '1'); } catch (_) {}
      }

      function switchView(name) {
        state.view = name;
        document.body.classList.toggle('is-title-view', name === 'title');
        // 第二个参数 settled = false 表示「DOM 已切，但 #scene-loading 黑幕还没揭开」：
        // 宿主据此只做「停掉旧声音」，不该在这种情况下起新的音频（校准器曾经就是这么抢跑的）
        if (!state.isSceneLoading) {
          try { if (typeof state.viewCb === 'function') state.viewCb(name, true); } catch (_) {}
        } else {
          try { if (typeof state.viewCb === 'function') state.viewCb(name, false); } catch (_) {}
        }
        bootMask.classList.add('revealed');
        ['view-chapter', 'view-song', 'view-play', 'view-result', 'view-settings'].forEach(id => {
          document.getElementById(id).classList.toggle('active', id === 'view-' + name);
        });
        userCard.classList.toggle('visible', name === 'song' || name === 'result');
        particleCanvas.classList.toggle('visible', name !== 'play' && name !== 'warning' && name !== 'studio' && name !== 'settings' && name !== 'result');

        if (name === 'chapter') {
          if (CHAPTERS[state.chapExpanded]) setBgStatic(CHAPTERS[state.chapExpanded].cover);
          centerExpandedChapter(false);
        } else if (name === 'song') {
          rebuildChapterSongList(false);
          state.lastFloor = -1;
          state.lastCeil = -1;
          bgA.dataset.src = '';
          bgB.dataset.src = '';
          renderSongListFrame(true);
        } else if (name === 'settings') {
          if (CHAPTERS[state.chapExpanded]) setBgStatic(CHAPTERS[state.chapExpanded].cover);
        }
      }

      /* ========================================================================
         9. VIEW 1: 章节选择页
         ======================================================================== */
      const chapStage = document.getElementById('chapter-stage');
      const chapTrack = document.getElementById('chapter-track');

      function buildChapterCards() {
        chapTrack.innerHTML = '';
        CHAPTERS.forEach((ch, idx) => {
          const isHub = ch.id === '__hub';
          const card = document.createElement('div');
          card.className = 'chapter-card' + (isHub ? ' chapter-card--hub' : '') + (idx === state.chapExpanded ? ' expanded' : '');
          const cachedBlur = blurResolved.get(ch.cover) || ch.cover;
          const actionHtml = isHub
            ? `
                <div class="ch-hub-actions">
                  <button class="ch-hub-btn ch-hub-btn--challenge" type="button"><span>课题模式</span></button>
                  <div class="ch-hub-row">
                    <button class="ch-hub-btn ch-hub-btn--all" type="button"><span>全部歌曲</span></button>
                    <button class="ch-hub-btn ch-hub-btn--market" type="button"><span>谱面市场</span></button>
                  </div>
                </div>
              `
            : `
                <button class="ch-play-btn" type="button">
                  <svg viewBox="0 0 24 24"><polygon points="6,4 20,12 6,20"/></svg>
                  <span>PLAY</span>
                </button>
              `;
          card.innerHTML = `
            <div class="chapter-cover-inner">
              <img class="ch-cover-sharp" src="${ch.cover}" alt="${ch.title}"/>
              <img class="ch-cover-blur" src="${cachedBlur}" alt=""/>
            </div>
            <div class="chapter-dim"></div>
            <div class="chapter-strip-title">${ch.title}</div>
            <div class="chapter-expanded-ui">
              <div class="ch-top-title"><span>${ch.title}</span></div>
              <div class="ch-bottom-bar">
                <div class="ch-stats tabular">
                  <div class="ch-stat"><span class="ch-stat-val">${ch.stats.all}</span><span class="ch-stat-lbl">All</span></div>
                  <div class="ch-stat"><span class="ch-stat-val">${ch.stats.clear}</span><span class="ch-stat-lbl">Clear</span></div>
                  <div class="ch-stat"><span class="ch-stat-val">${ch.stats.fc}</span><span class="ch-stat-lbl">Full Combo</span></div>
                  <div class="ch-stat"><span class="ch-stat-val">${ch.stats.phi}</span><span class="ch-stat-lbl">Phi</span></div>
                </div>
                ${actionHtml}
              </div>
            </div>
          `;

          const blurImg = card.querySelector('.ch-cover-blur');
          if (blurImg && !blurResolved.has(ch.cover)) {
            void preblurCover(ch.cover).then(blurred => {
              if (blurred && blurImg.isConnected) blurImg.src = blurred;
            });
          }

          if (isHub) {
            card.querySelectorAll('.ch-hub-btn').forEach(btn => {
              btn.addEventListener('pointerdown', e => e.stopPropagation());
            });
            card.querySelector('.ch-hub-btn--challenge')?.addEventListener('click', e => {
              e.stopPropagation();
              emitSfx('ui-expand');
              state.songViewMode = 'challenge';
              state.challengePicks = [];
              rebuildChapterSongList(true);
              runSceneLoading(() => switchView('song'));
            });
            card.querySelector('.ch-hub-btn--all')?.addEventListener('click', e => {
              e.stopPropagation();
              emitSfx('ui-expand');
              state.songViewMode = 'all';
              rebuildChapterSongList(true);
              runSceneLoading(() => switchView('song'));
            });
            card.querySelector('.ch-hub-btn--market')?.addEventListener('click', e => {
              e.stopPropagation();
              emitSfx('ui-expand');
              if (typeof window.__phiOpenMarket === 'function') {
                window.__phiOpenMarket();
              } else {
                showToast('谱面市场模块尚未初始化');
              }
            });
          } else {
            const playBtn = card.querySelector('.ch-play-btn');
            playBtn.addEventListener('pointerdown', e => e.stopPropagation());
            playBtn.addEventListener('click', e => {
              e.stopPropagation();
              emitSfx('ui-expand');
              state.songViewMode = 'chapter';
              rebuildChapterSongList(true);
              runSceneLoading(() => switchView('song'));
            });
          }

          card.addEventListener('click', () => {
            if (state.chapDragMoved) return;
            if (state.chapExpanded !== idx) {
              emitSfx('ui-expand');
              state.chapExpanded = idx;
              localStorage.setItem('phi_last_chap', String(idx));
              localStorage.setItem('phi_last_chap_id', String(CHAPTERS[idx]?.id || ''));
              Array.from(chapTrack.children).forEach((c, i) => c.classList.toggle('expanded', i === idx));
              setBgStatic(CHAPTERS[idx].cover);
              rebuildChapterSongList(true);
              setTimeout(() => centerExpandedChapter(true), 60);
            }
          });

          chapTrack.appendChild(card);
        });
        centerExpandedChapter(false);
      }

      function getChapterScrollBounds() {
        const trackW = chapTrack.scrollWidth;
        const viewW = window.innerWidth;
        const minX = Math.min(0, viewW - trackW);
        return { minX, maxX: 0 };
      }

      function centerExpandedChapter(smooth) {
        const card = chapTrack.children[state.chapExpanded];
        if (!card) return;
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        let target = window.innerWidth / 2 - cardCenter;
        const { minX, maxX } = getChapterScrollBounds();
        target = Math.max(minX, Math.min(maxX, target));
        if (!smooth) {
          state.chapScrollX = target;
          state.chapVelX = 0;
          chapTrack.style.transform = `translateX(${state.chapScrollX}px)`;
        } else {
          state.chapVelX = (target - state.chapScrollX) * 0.14;
        }
      }

      let chapLastX = 0, chapDownX = 0;
      chapStage.addEventListener('pointerdown', e => {
        if (e.target.closest('.ch-play-btn, .ch-hub-btn')) return;
        state.chapDragging = true;
        state.chapDragMoved = false;
        state.chapVelX = 0;
        chapLastX = chapDownX = e.clientX;
      });
      window.addEventListener('pointermove', e => {
        if (!state.chapDragging) return;
        const dx = e.clientX - chapLastX;
        if (Math.abs(e.clientX - chapDownX) > 6) state.chapDragMoved = true;
        state.chapScrollX += dx;
        state.chapVelX = dx * 0.85;
        chapLastX = e.clientX;
      });
      window.addEventListener('pointerup', () => { state.chapDragging = false; });

      chapStage.addEventListener('wheel', e => {
        if (state.view !== 'chapter') return;
        e.preventDefault();
        state.chapVelX -= (e.deltaY + e.deltaX) * 0.25;
      }, { passive: false });

      /* ========================================================================
         10. VIEW 2: 选曲界面 (更明显的曲绘视差移动)
         ======================================================================== */
      const listTop = document.getElementById('song-list-top');
      const listBot = document.getElementById('song-list-bot');
      const songHit = document.getElementById('song-list-hit');
      const coverA = document.getElementById('cover-layer-a');
      const coverB = document.getElementById('cover-layer-b');
      const coverImgA = document.getElementById('cover-img-a');
      const coverImgB = document.getElementById('cover-img-b');

      let topRows = [], botRows = [];

      function getDiffObj(song) {
        if (song.diffs[state.curDiffKey]) return { key: state.curDiffKey, ...song.diffs[state.curDiffKey] };
        const k = Object.keys(song.diffs)[0];
        return { key: k, ...song.diffs[k] };
      }

      function renderGradeBadge(grade, inRow = false) {
        if (!grade) return '';
        if (grade === 'New') return inRow ? '' : 'New';
        if (typeof window.__phiGradeIcon === 'function') return window.__phiGradeIcon(grade);
        return grade;
      }

      function applySortToChapterSongs() {
        const base = state.chapterSongs.length > 0 ? state.chapterSongs : [EMPTY_SONG];
        if (state.sortMode === 0) {
          state.songList = base.slice();
        } else if (state.sortMode === 1) {
          state.songList = base.slice().sort((a, b) => a.title.localeCompare(b.title));
        } else {
          state.songList = base.slice().sort((a, b) => (parseFloat(getDiffObj(b).level) || 0) - (parseFloat(getDiffObj(a).level) || 0));
        }
      }

      function rebuildChapterSongList(resetPos = false) {
        const chap = CHAPTERS[state.chapExpanded];
        const chapId = chap ? chap.id : 'local';
        const showAll = state.songViewMode === 'all' || state.songViewMode === 'challenge' || chapId === '__hub';
        if (state.allSongs.length > 0) {
          const matched = showAll
            ? state.allSongs.filter(s => s.id !== '__empty')
            : state.allSongs.filter(s => s.id !== '__empty' && (s.chapterId || 'local') === chapId);
          state.chapterSongs = matched.length > 0 ? matched : [EMPTY_SONG];
        } else {
          state.chapterSongs = [EMPTY_SONG];
        }
        applySortToChapterSongs();
        const maxIdx = Math.max(0, state.songList.length - 1);
        if (resetPos) {
          state.songPos = 0;
          state.songTarget = 0;
          state.songVel = 0;
          state.curSongIdx = 0;
          state.lastFocusIdx = -1;
        } else {
          state.songPos = Math.max(0, Math.min(maxIdx, state.songPos));
          state.songTarget = Math.max(0, Math.min(maxIdx, state.songTarget));
          state.curSongIdx = Math.max(0, Math.min(maxIdx, state.curSongIdx));
        }
        buildSongRows();
        syncChallengePickUI();
      }

      function syncChallengePickUI() {
        const songView = document.getElementById('view-song');
        const isPick = state.songViewMode === 'challenge';
        if (songView) songView.classList.toggle('challenge-pick', isPick);
        const startBtn = document.getElementById('btn-start-play');
        if (startBtn) startBtn.classList.toggle('is-disabled', isPick && state.challengePicks.length < 3);
        if (!isPick) return;

        // 更新 1st / 2nd / 3rd 槽位
        const labels = ['1st', '2nd', '3rd'];
        document.querySelectorAll('#ch-pick-tray .ch-pick-slot').forEach((slotEl, i) => {
          const item = state.challengePicks[i];
          if (!item) {
            slotEl.innerHTML = `<span class="ch-pick-slot-lbl">${labels[i]}</span>`;
          } else {
            slotEl.innerHTML = `
              <img src="${item.song.cover}" alt="${item.song.title}"/>
              <span class="ch-pick-slot-lv tabular"><span>${item.level}</span></span>
            `;
          }
        });

        // 更新当前聚焦歌曲的难度切换条
        const diffsEl = document.getElementById('ch-pick-diffs');
        if (!diffsEl) return;
        const song = state.songList[state.curSongIdx] || EMPTY_SONG;
        const cur = getDiffObj(song);
        const keys = Object.keys(song.diffs || {});
        diffsEl.innerHTML = keys.map(k => {
          const lv = song.diffs[k]?.level ?? '?';
          const active = k === cur.key ? ' active' : '';
          return `<button type="button" class="ch-pick-diff-btn${active}" data-diff="${k}"><strong class="tabular">${lv}</strong><small>${k}</small></button>`;
        }).join('');
        diffsEl.querySelectorAll('.ch-pick-diff-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const k = btn.dataset.diff;
            if (!k || k === state.curDiffKey) return;
            state.curDiffKey = k;
            emitSfx('ui-switch');
            buildSongRows();
            renderSongListFrame(true);
            syncChallengePickUI();
          });
        });
      }

      document.getElementById('btn-ch-select')?.addEventListener('click', () => {
        if (state.songViewMode !== 'challenge') return;
        const song = state.songList[state.curSongIdx];
        if (!song || song.id === '__empty') {
          showToast('没有可选择的谱面');
          return;
        }
        if (state.challengePicks.length >= 3) {
          showToast('已选满 3 首，点击右下角开始或按 UNDO 撤销');
          return;
        }
        if (state.challengePicks.some(p => p.song.id === song.id)) {
          showToast('课题模式不能重复选择同一首曲目');
          return;
        }
        const d = getDiffObj(song);
        state.challengePicks.push({ song, diffKey: d.key, level: d.level });
        emitSfx('ui-expand');
        syncChallengePickUI();
      });

      document.getElementById('btn-ch-undo')?.addEventListener('click', () => {
        if (state.challengePicks.length === 0) return;
        state.challengePicks.pop();
        emitSfx('ui-click');
        syncChallengePickUI();
      });

      function buildSongRows() {
        listTop.innerHTML = ''; listBot.innerHTML = '';
        topRows = []; botRows = [];
        const maxTitlePx = window.innerWidth * 0.20;
        state.songList.forEach(song => {
          const d = getDiffObj(song);
          const gradeHtml = renderGradeBadge(d.grade, true);
          const html = `
            <div class="song-row-title-wrap"><span class="song-row-title">${song.title}</span></div>
            <div class="song-row-right">
              <span class="song-row-grade">${gradeHtml}</span>
              <div class="song-row-diff">
                <span class="lvl-num tabular">${d.level}</span>
                <span class="lvl-tag">${d.key}</span>
              </div>
            </div>
          `;
          const r1 = document.createElement('div'); r1.className = 'song-row'; r1.innerHTML = html;
          const r2 = document.createElement('div'); r2.className = 'song-row'; r2.innerHTML = html;
          listTop.appendChild(r1); listBot.appendChild(r2);
          fitText(r1.querySelector('.song-row-title'), maxTitlePx, window.innerHeight * 0.0215, 11);
          fitText(r2.querySelector('.song-row-title'), maxTitlePx, window.innerHeight * 0.0215, 11);
          topRows.push(r1); botRows.push(r2);
        });
      }

      function syncHighlightSong(idx, playSwitchSfx = false) {
        const changed = idx !== state.curSongIdx;
        state.curSongIdx = idx;
        const song = state.songList[idx] || EMPTY_SONG;
        const d = getDiffObj(song);
        const fTitle = document.getElementById('focus-title');
        const fArtist = document.getElementById('focus-artist');
        fTitle.textContent = song.title;
        fArtist.textContent = song.artist;
        fitText(fTitle, window.innerWidth * 0.215, window.innerHeight * 0.0235, 12);
        fitText(fArtist, window.innerWidth * 0.215, window.innerHeight * 0.014, 10);
        document.getElementById('focus-lvl').textContent = d.level;
        document.getElementById('focus-diff').textContent = d.key;

        document.getElementById('cur-diff-lbl').textContent = d.key;
        document.getElementById('cur-score').textContent = String(Math.round(d.score)).padStart(7, '0');
        document.getElementById('cur-acc').textContent = d.acc.toFixed(2) + '%';
        const gEl = document.getElementById('cur-grade');
        gEl.innerHTML = renderGradeBadge(d.grade, false);
        gEl.className = 'score-grade' + (d.grade === 'φ' || d.grade === 'AP' ? ' phi' : d.grade === 'V' ? ' v' : d.grade === 'New' ? ' new-tag' : '');

        if (playSwitchSfx && changed && state.view === 'song' && !state.isSceneLoading) {
          emitSfx('ui-switch');
        }
        if (state.songViewMode === 'challenge') syncChallengePickUI();
      }

      function offsetToCenterY(delta, focusY, H) {
        const absD = Math.abs(delta);
        const sign = delta >= 0 ? 1 : -1;
        const baseStep = H * 0.076;
        const focusExtra = H * 0.024;
        if (absD <= 1) {
          return focusY + delta * (baseStep + focusExtra);
        }
        return focusY + sign * (baseStep + focusExtra) + (delta - sign) * baseStep;
      }

      function renderSongListFrame(force = false) {
        const H = window.innerHeight, W = window.innerWidth;
        const focusY = H * 0.38;
        const tan14 = 0.249328;
        const baseX = W * 0.142;

        const maxIdx = Math.max(0, state.songList.length - 1);
        const clamped = Math.max(0, Math.min(maxIdx, state.songPos));
        const nearest = Math.round(clamped);
        if (force || nearest !== state.curSongIdx) syncHighlightSong(nearest, !force);

        for (let i = 0; i < state.songList.length; i++) {
          const rowCenterY = offsetToCenterY(i - state.songPos, focusY, H);
          const y = rowCenterY - H * 0.037;
          const x = baseX - rowCenterY * tan14;
          const tf = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          topRows[i].style.transform = tf;
          botRows[i].style.transform = tf;
        }

        const floorIdx = Math.floor(clamped);
        const ceilIdx = Math.min(maxIdx, floorIdx + 1);
        const frac = clamped - floorIdx;
        const sA = state.songList[floorIdx];
        const sB = state.songList[ceilIdx];

        if (force || floorIdx !== state.lastFloor || ceilIdx !== state.lastCeil) {
          coverImgA.src = sA.cover;
          coverImgB.src = sB.cover;
          state.lastFloor = floorIdx;
          state.lastCeil = ceilIdx;
        }

        const splitPct = (1 - frac) * 100;
        coverA.style.clipPath = `inset(0 0 ${(frac * 100).toFixed(2)}% 0)`;
        coverB.style.clipPath = `inset(${splitPct.toFixed(2)}% 0 0 0)`;
        // 曲绘视差沿 -14° 斜边方向移动：向上离开时向右偏移（dx = -dy * tan14）
        const dyA = -frac * 64;
        const dxA = -dyA * tan14;
        const dyB = (1 - frac) * 64;
        const dxB = -dyB * tan14;
        coverImgA.style.transform = `skewX(14deg) translate(${dxA.toFixed(1)}px, ${dyA.toFixed(1)}px)`;
        coverImgB.style.transform = `skewX(14deg) translate(${dxB.toFixed(1)}px, ${dyB.toFixed(1)}px)`;

        setBgFeatheredWipe(sA.cover, sB.cover, frac);
      }

      let songLastY = 0, songDownY = 0;
      songHit.addEventListener('pointerdown', e => {
        state.songDragging = true;
        state.songDragMoved = false;
        state.songVel = 0;
        songLastY = songDownY = e.clientY;
      });
      window.addEventListener('pointermove', e => {
        if (!state.songDragging) return;
        const dy = e.clientY - songLastY;
        if (Math.abs(e.clientY - songDownY) > 6) state.songDragMoved = true;
        const stepY = window.innerHeight * 0.082;
        state.songPos -= dy / stepY;
        state.songTarget = Math.max(0, Math.min(state.songList.length - 1, Math.round(state.songPos)));
        state.songVel = -(dy / stepY) * 0.85;
        songLastY = e.clientY;
      });
      window.addEventListener('pointerup', e => {
        if (!state.songDragging) return;
        state.songDragging = false;
        if (!state.songDragMoved) {
          const stepY = window.innerHeight * 0.082;
          const focusY = window.innerHeight * 0.38;
          const clickedIdx = Math.round(state.songPos + (e.clientY - focusY) / stepY);
          state.songTarget = Math.max(0, Math.min(state.songList.length - 1, clickedIdx));
          state.songVel = 0;
        } else {
          state.songTarget = Math.max(0, Math.min(state.songList.length - 1, Math.round(state.songPos + state.songVel * 4)));
        }
      });

      // 选曲界面全屏鼠标滚轮滚动
      document.getElementById('view-song').addEventListener('wheel', e => {
        if (state.view !== 'song') return;
        if (document.getElementById('modal-box')?.classList.contains('open')) return;
        e.preventDefault();
        if (state.songList.length <= 1) return;
        const step = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
        if (step === 0) return;
        state.songTarget = Math.max(0, Math.min(state.songList.length - 1, state.songTarget + step));
      }, { passive: false });

      /* ========================================================================
         11. LOADING B: 谱面加载过渡
         ======================================================================== */
      function startChartLoading(overrideSong, overrideDiffKey, stageLabel) {
        if (state.chartLoadingActive) return;
        // 避免直接作为 DOM onclick 处理器时把 MouseEvent/PointerEvent 误当成 overrideSong
        const hasOverride = overrideSong != null && typeof overrideSong === 'object' && typeof overrideSong.id === 'string';
        const isChallengePick = !hasOverride && state.songViewMode === 'challenge';
        if (isChallengePick) {
          if (state.challengePicks.length < 3) {
            emitSfx('ui-click');
            showToast(`请先选择 3 首不同谱面（当前 ${state.challengePicks.length}/3）`);
            return;
          }
          const picks = state.challengePicks.slice(0, 3);
          const first = picks[0];
          startChartLoading(first.song, first.diffKey, '课题模式 1 / 3');
          if (typeof state.challengeStartCb === 'function') {
            state.challengeStartCb(picks, { ...state.settings });
          }
          return;
        }

        const song = hasOverride ? overrideSong : state.songList[state.curSongIdx];
        if (!song || song.id === '__empty') {
          emitSfx('ui-click');
          showToast('当前章节还没有谱面，请先点击章节页左上角导入谱面');
          return;
        }
        state.chartLoadingActive = true;
        clearTimeout(state.chartExitTimer);
        emitSfx('ui-start');

        const d = hasOverride && overrideDiffKey && song.diffs?.[overrideDiffKey]
          ? { key: overrideDiffKey, ...song.diffs[overrideDiffKey] }
          : getDiffObj(song);
        if (!hasOverride && state.playCb) state.playCb(song, d, { ...state.mods }, { ...state.settings });

        const hlRect = document.getElementById('song-highlight-fixed').getBoundingClientRect();
        const cvRect = document.getElementById('song-cover-frame').getBoundingClientRect();

        const cl = document.getElementById('chart-loading');
        const group = document.getElementById('cl-slide-group');
        const curtain = document.getElementById('cl-curtain');
        const keptHl = document.getElementById('cl-kept-highlight');
        const keptCv = document.getElementById('cl-kept-cover');
        const credits = document.getElementById('cl-credits');
        const cChart = document.getElementById('cl-credit-chart');
        const cIllus = document.getElementById('cl-credit-illus');
        const tipEl = document.getElementById('cl-tip-el');
        const loadBox = document.getElementById('cl-load-box');

        cl.classList.remove('to-play');
        group.style.transition = 'none';
        group.style.transform = 'translateX(0)';
        curtain.classList.remove('wiping');
        curtain.style.transition = 'none';
        curtain.style.opacity = '1';
        curtain.style.clipPath = 'polygon(0% 0%, 0% 0%, -18% 100%, -18% 100%)';
        applyPreblurredBg(curtain, song.cover);

        keptHl.style.left = hlRect.left + 'px';
        keptHl.style.top = hlRect.top + 'px';
        keptHl.style.width = hlRect.width + 'px';
        keptHl.style.height = hlRect.height + 'px';

        const clT = document.getElementById('cl-title');
        const clA = document.getElementById('cl-artist');
        clT.textContent = song.title; clA.textContent = song.artist;
        fitText(clT, window.innerWidth * 0.215, window.innerHeight * 0.0235, 12);
        fitText(clA, window.innerWidth * 0.215, window.innerHeight * 0.014, 10);
        document.getElementById('cl-lvl').textContent = d.level;
        document.getElementById('cl-diff').textContent = d.key;

        const cvEl = document.getElementById('song-cover-frame');
        const cvCenterX = cvRect.left + cvRect.width / 2;
        const cvCenterY = cvRect.top + cvRect.height / 2;
        keptCv.style.width = cvEl.offsetWidth + 'px';
        keptCv.style.height = cvEl.offsetHeight + 'px';
        keptCv.style.left = (cvCenterX - cvEl.offsetWidth / 2) + 'px';
        keptCv.style.top = (cvCenterY - cvEl.offsetHeight / 2) + 'px';
        document.getElementById('cl-cover-img').src = song.cover;

        credits.style.left = (hlRect.left + window.innerWidth * 0.02 - window.innerHeight * 0.04 * 0.2493) + 'px';
        credits.style.top = (hlRect.bottom + window.innerHeight * 0.042) + 'px';
        const chVal = document.getElementById('cl-charter-val');
        const ilVal = document.getElementById('cl-illus-val');
        chVal.textContent = song.charter; ilVal.textContent = song.illus;
        fitText(chVal, window.innerWidth * 0.28, window.innerHeight * 0.021, 11);
        fitText(ilVal, window.innerWidth * 0.28, window.innerHeight * 0.021, 11);

        cChart.classList.remove('show');
        cIllus.classList.remove('show');
        tipEl.classList.remove('show');
        loadBox.classList.remove('show');
        tipEl.textContent = stageLabel ? `${stageLabel} · ${TIPS[Math.floor(Math.random() * TIPS.length)]}` : TIPS[Math.floor(Math.random() * TIPS.length)];

        cl.classList.add('active');
        void curtain.offsetWidth;
        startLoadingWipe(document.getElementById('cl-full'));

        requestAnimationFrame(() => {
          curtain.classList.add('wiping');
          curtain.style.transition = 'clip-path 820ms var(--ease-in-out-cubic)';
          curtain.style.clipPath = 'polygon(0% 0%, 118% 0%, 100% 100%, 0% 100%)';
        });

        clearTimeout(state.creditTimer1);
        clearTimeout(state.creditTimer2);
        void cChart.offsetWidth;
        // 串联定时：谱面作者缓慢淡入，间隔 150ms 后曲绘作者接力缓慢淡入
        state.creditTimer1 = setTimeout(() => {
          tipEl.classList.add('show');
          loadBox.classList.add('show');
          cChart.classList.add('show');
          state.creditTimer2 = setTimeout(() => {
            cIllus.classList.add('show');
          }, 150);
        }, 680);

        if (!window.__phiUseEngine) {
          state.chartExitTimer = setTimeout(() => finishChartLoading(), 2800);
        }
      }

      function finishChartLoading() {
        if (!state.chartLoadingActive) return;
        clearTimeout(state.chartExitTimer);

        const song = state.songList[state.curSongIdx];
        const d = getDiffObj(song);
        document.getElementById('play-hud-title').textContent = song.title;
        document.getElementById('play-hud-diff').textContent = `${d.key} Lv.${d.level}`;
        document.getElementById('play-hud-score').textContent = '0000000';
        switchView('play');
        // 舞台永远由核心 iframe 承载，占位画布一律隐藏（原来的「舞台已就绪 / 模拟结算」
        // 是纯设计稿残稿，会在结算过渡时漏出来，已经删掉）
        const placeholderCanvas = document.getElementById('sim-phi-canvas');
        if (placeholderCanvas != null) placeholderCanvas.style.display = 'none';

        // 只让「字和卡片」滑走，曲绘背景留在原地并淡出：
        // 播放层底下铺的是同一张曲绘（同样的 blur + brightness），所以这一步
        // 视觉上是无缝的；如果把整组一起平移，背景会横着飞走，再接上演奏画面
        // 就变成明显的一跳。
        document.getElementById('chart-loading').classList.add('to-play');

        setTimeout(() => {
          const loading = document.getElementById('chart-loading');
          loading.classList.remove('active');
          loading.classList.remove('to-play');
          stopLoadingWipe();
          state.chartLoadingActive = false;
        }, 980);
      }

      /* ========================================================================
         12. VIEW 4: 结算画面
         ======================================================================== */
      let resultRaf = null;
      function makeGradeSvg(grade) {
        // 成绩图形用美术资源里的 SVG（美术资源/成绩/*.svg → public/grades/）
        const icon = window.__phiGradeIcon;
        if (typeof icon === 'function') return icon(grade);
        const isPhi = grade === 'φ';
        const cTop = isPhi ? '#fff7ae' : '#93c5fd';
        const cBot = isPhi ? '#f59e0b' : '#2563eb';
        const glow = isPhi ? 'rgba(253,224,71,0.55)' : 'rgba(56,189,248,0.55)';
        return `<svg viewBox="0 0 120 120">
          <defs><linearGradient id="gGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${cTop}"/><stop offset="100%" stop-color="${cBot}"/></linearGradient></defs>
          <text x="60" y="96" text-anchor="middle" font-size="108" font-weight="300" fill="url(#gGrad)" style="filter:drop-shadow(0 0 14px ${glow})">${grade}</text>
        </svg>`;
      }

      function showResult(data = {}) {
        const song = state.songList[state.curSongIdx];
        const d = getDiffObj(song);
        const score = Math.round(data.score ?? 987450);
        const best = Math.round(data.best ?? d.score);
        const diffVal = Math.max(0, Math.round(score) - best);
        const acc = data.acc ?? 99.42;
        const grade = data.grade ?? (score >= 1000000 ? 'φ' : score >= 960000 ? 'V' : score >= 920000 ? 'S' : 'A');

        document.getElementById('res-cover-img').src = song.cover;
        const rt = document.getElementById('res-song-title');
        rt.textContent = song.title;
        fitText(rt, window.innerHeight * 0.46, window.innerHeight * 0.028, 14);
        document.getElementById('res-song-diff').textContent = `${d.key} Lv.${d.level}`;
        document.getElementById('res-score').textContent = String(score).padStart(7, '0');
        document.getElementById('res-new-best').textContent = data.unranked === true
          ? 'AUTO PLAY · 本局不计入成绩'
          : `NEW BEST ${String(best).padStart(7, '0')} +${String(diffVal).padStart(7, '0')}`;
        document.getElementById('res-combo').textContent = data.maxCombo ?? 642;
        document.getElementById('res-acc').textContent = acc.toFixed(2) + '%';
        document.getElementById('res-p').textContent = data.perfect ?? 635;
        document.getElementById('res-g').textContent = data.good ?? 7;
        document.getElementById('res-b').textContent = data.bad ?? 0;
        document.getElementById('res-m').textContent = data.miss ?? 0;
        document.getElementById('res-early').textContent = data.early ?? 4;
        document.getElementById('res-late').textContent = data.late ?? 3;

        const stamp = document.getElementById('res-grade-stamp');
        stamp.innerHTML = makeGradeSvg(grade);
        stamp.style.opacity = '0';
        stamp.style.transform = 'scale(1.35)';

        setBgStatic(song.cover);
        switchView('result');

        const els = [0, 1, 2, 3].map(i => document.getElementById('res-anim-' + i));
        const delays = [0, 0, 180, 360];
        const startX = window.innerWidth * 1.1;
        els.forEach(el => { el.style.opacity = '1'; el.style.transform = `translateX(${startX}px)`; });

        if (resultRaf) cancelAnimationFrame(resultRaf);
        const t0 = performance.now();
        function animResult(now) {
          const elapsed = now - t0;
          let active = false;

          els.forEach((el, i) => {
            const local = elapsed - delays[i];
            if (local <= 0) {
              el.style.transform = `translateX(${startX}px)`;
              active = true;
            } else if (local < 1500) {
              const p = easeOutQuart(local / 1500);
              el.style.transform = `translateX(${(startX * (1 - p)).toFixed(1)}px)`;
              active = true;
            } else {
              el.style.transform = 'translateX(0px)';
            }
          });

          if (elapsed >= 1800) {
            const sp = Math.min(1, (elapsed - 1800) / 800);
            const ep = easeInOutExpo(sp);
            const scale = 1.35 - (1.35 - 0.80) * ep;
            stamp.style.opacity = String(Math.min(1, sp * 3));
            stamp.style.transform = `scale(${scale.toFixed(4)})`;
            if (sp < 1) active = true;
          } else {
            active = true;
          }

          if (active) resultRaf = requestAnimationFrame(animResult);
        }
        resultRaf = requestAnimationFrame(animResult);
      }

      /* ========================================================================
         13. VIEW 5: 全屏斜切设置页交互
         ======================================================================== */
      const settingsViewEl = document.getElementById('view-settings');
      const tabSliderEl = document.getElementById('set-tab-slider');

      function syncTabSliderPosition(idx) {
        const isWide = idx !== 0;
        const barWidthVw = isWide ? 76 : 39;
        const tabCount = Math.max(1, document.querySelectorAll('.set-tab').length);
        const singleTabWidthVw = barWidthVw / tabCount;
        tabSliderEl.style.width = singleTabWidthVw + 'vw';
        tabSliderEl.style.transform = `translateX(${(idx * 100).toFixed(2)}%)`;
      }

      function setSettingsTab(tabKey) {
        const tabs = Array.from(document.querySelectorAll('.set-tab'));
        const activeTab = tabs.find(t => t.dataset.tab === tabKey) || tabs[0];
        const idx = parseInt(activeTab.dataset.idx, 10) || 0;

        tabs.forEach(t => t.classList.toggle('active', t === activeTab));
        document.querySelectorAll('.set-panel').forEach(p => p.classList.toggle('active', p.id === 'set-panel-' + tabKey));
        // 用户要求：只有「游玩」设置页是贯穿到谱面左侧的长斜边背景，其他页只到 tab 栏长度
        // 只有「游玩」页是短斜边（背景只铺到 tab 栏长度），账号/其他页背景展开
        settingsViewEl.classList.toggle('wide-mode', tabKey !== 'play');
        syncTabSliderPosition(idx);
        // 打击测试区只在「游玩」tab 前台时才跑，别在账号/其他/MOD 页空转放音
        try { if (typeof state.settingsTabCb === 'function') state.settingsTabCb(tabKey); } catch (_) {}
      }

      function openSettingsView() {
        const fromView = state.view;
        runSceneLoading(() => {
          state.prevViewBeforeSettings = fromView;
          syncModUI();
          setSettingsTab('play');
          switchView('settings');
        });
      }

      function closeSettingsView() {
        const targetView = state.prevViewBeforeSettings || 'chapter';
        runSceneLoading(() => switchView(targetView));
      }

      document.getElementById('btn-chap-settings').onclick = openSettingsView;
      document.getElementById('btn-song-settings').onclick = openSettingsView;
      document.getElementById('btn-close-settings').onclick = closeSettingsView;

      document.querySelectorAll('.set-tab').forEach(tab => {
        tab.onclick = () => setSettingsTab(tab.dataset.tab);
      });

      function updateSettingSlider(key, val, notify = true) {
        const setThumb = (id, pct) => {
          const el = document.getElementById(id);
          if (el == null) return;
          const bias = (0.5 - pct / 100) * 2.5;
          el.style.left = `calc(${pct.toFixed(4)}% + ${bias.toFixed(4)}vh)`;
        };
        if (key === 'offset') {
          val = Math.round(Math.max(-300, Math.min(300, val)));
          state.settings.offset = val;
          document.getElementById('val-offset').textContent = (val > 0 ? '+' : '') + val + 'ms';
          setThumb('thumb-offset', (val + 300) / 600 * 100);
        } else if (key === 'notesize') {
          val = Math.round(Math.max(0.8, Math.min(1.4, val)) * 100) / 100;
          state.settings.notesize = val;
          document.getElementById('val-notesize').textContent = val.toFixed(2) + 'x';
          setThumb('thumb-notesize', (val - 0.8) / 0.6 * 100);
        } else if (key === 'bgdim') {
          val = Math.round(Math.max(10, Math.min(100, val)));
          state.settings.bgdim = val;
          document.getElementById('val-bgdim').textContent = val + '%';
          setThumb('thumb-bgdim', (val - 10) / 90 * 100);
          document.documentElement.style.setProperty('--bg-brightness', (val / 100).toFixed(2));
        } else if (key === 'bgmvol') {
          val = Math.round(Math.max(0, Math.min(100, val)));
          state.settings.bgmvol = val;
          document.getElementById('val-bgmvol').textContent = val + '%';
          setThumb('thumb-bgmvol', val);
        }
        const track = document.querySelector(`.set-track[data-slider="${key}"]`);
        if (track) track.dataset.val = String(val);
        if (notify) {
          try { if (typeof state.settingsCb === 'function') state.settingsCb({ ...state.settings }); } catch (_) {}
        }
      }

      document.getElementById('btn-offset-dec').onclick = () => updateSettingSlider('offset', state.settings.offset - 5);
      document.getElementById('btn-offset-inc').onclick = () => updateSettingSlider('offset', state.settings.offset + 5);

      document.querySelectorAll('.set-track').forEach(track => {
        // 扩大触屏上下点击热区（不改变视觉高度，手指在滑条上下 16px 内都能轻松拖住）
        let hit = track.querySelector('.set-track-hit');
        if (!hit) {
          hit = document.createElement('div');
          hit.className = 'set-track-hit';
          track.appendChild(hit);
        }
        const applyClientX = clientX => {
          const rect = track.getBoundingClientRect();
          if (rect.width <= 0) return;
          const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
          const min = parseFloat(track.dataset.min);
          const max = parseFloat(track.dataset.max);
          updateSettingSlider(track.dataset.slider, min + ratio * (max - min));
        };
        let activePointerId = null;
        const onPointerDown = e => {
          if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();
          activePointerId = e.pointerId;
          try { track.setPointerCapture(e.pointerId); } catch (_) {}
          applyClientX(e.clientX);
          const onMove = ev => {
            if (activePointerId != null && ev.pointerId !== activePointerId) return;
            ev.preventDefault();
            applyClientX(ev.clientX);
          };
          const cleanup = ev => {
            if (activePointerId != null && ev.pointerId !== activePointerId) return;
            activePointerId = null;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', cleanup);
            window.removeEventListener('pointercancel', cleanup);
            try { track.releasePointerCapture(ev.pointerId); } catch (_) {}
          };
          window.addEventListener('pointermove', onMove, { passive: false });
          window.addEventListener('pointerup', cleanup);
          window.addEventListener('pointercancel', cleanup);
        };
        track.addEventListener('pointerdown', onPointerDown, { passive: false });
        // 防止 iOS Safari 触控滑动时触发页面弹性回弹或侧滑返回
        track.addEventListener('touchstart', e => {
          if (e.touches.length === 1) {
            e.preventDefault();
            applyClientX(e.touches[0].clientX);
          }
        }, { passive: false });
        track.addEventListener('touchmove', e => {
          if (e.touches.length === 1) {
            e.preventDefault();
            applyClientX(e.touches[0].clientX);
          }
        }, { passive: false });
        // 用 data-val 把滑块位置重新算一遍：HTML 里写死的 left:100% 会探出轨道
        const initial = parseFloat(track.dataset.val);
        if (Number.isFinite(initial)) updateSettingSlider(track.dataset.slider, initial, false);
      });

      const swHitSound = document.getElementById('sw-hitsound');
      swHitSound.onclick = () => {
        emitSfx('ui-click');
        state.settings.hitsound = !state.settings.hitsound;
        swHitSound.classList.toggle('on', state.settings.hitsound);
        try { if (typeof state.settingsCb === 'function') state.settingsCb({ ...state.settings }); } catch (_) {}
      };

      const swFullscreen = document.getElementById('sw-fullscreen');
      const syncFullscreenSwitch = () => {
        if (swFullscreen) swFullscreen.classList.toggle('on', document.fullscreenElement != null);
      };
      if (swFullscreen) {
        swFullscreen.onclick = () => {
          emitSfx('ui-click');
          void (async () => {
            try {
              if (document.fullscreenElement != null) await document.exitFullscreen();
              else await document.documentElement.requestFullscreen();
            } catch (_) {
              showToast('当前环境不支持全屏切换');
            }
            syncFullscreenSwitch();
          })();
        };
      }
      document.addEventListener('fullscreenchange', syncFullscreenSwitch);
      syncFullscreenSwitch();

      // 打击测试区交给 main.ts 里的 SettingsHitTest 驱动：蓝键掉落、到黄线自动打击、
      // 音效取材质包里的 click.ogg。这里不再合成振荡器音，也不再绑 pointerdown。

      document.getElementById('btn-set-stat-diff').onclick = () => {
        state.statDiffIdx = (state.statDiffIdx + 1) % STAT_DIFFS.length;
        const st = STAT_DIFFS[state.statDiffIdx];
        document.getElementById('set-stat-diff-lbl').textContent = st.key;
        document.getElementById('set-st-clear').textContent = st.clear;
        document.getElementById('set-st-fc').textContent = st.fc;
        document.getElementById('set-st-phi').textContent = st.phi;
      };

      document.getElementById('btn-edit-profile').onclick = () => {
        const curName = document.getElementById('up-name').textContent;
        openModal('编辑玩家信息', `
          <div class="modal-row"><span>当前昵称</span><input id="inp-new-name" value="${curName}" style="background:#1c1e22;border:1px solid rgba(255,255,255,0.25);color:#fff;padding:6px 10px;font-size:14px;"/></div>
          <button id="btn-save-name" style="margin-top:12px;width:100%;height:36px;background:rgba(255,255,255,0.16);color:#fff;">保存昵称</button>
        `);
        document.getElementById('btn-save-name').onclick = () => {
          emitSfx('ui-click');
          const val = document.getElementById('inp-new-name').value.trim();
          if (val) {
            document.getElementById('up-name').textContent = val;
            document.getElementById('set-acc-name').textContent = val;
            try { if (typeof state.profileCb === 'function') state.profileCb({ name: val }); } catch (_) {}
            showToast('昵称已更新');
          }
          document.getElementById('modal-box').classList.remove('open');
        };
      };

      document.getElementById('btn-cloud-login').onclick = () => showToast('云存档接口已就绪，可在核心引擎中绑定账号服务');

      const OTHER_INFO = {
        audio: ['音频问题疑难解答', '<div class="modal-row"><span>若在蓝牙耳机下出现音频延迟，请在「游玩」设置中跟随校准音乐调节谱面延时，使第三拍的声音与按键音恰好重合。</span></div>'],
        tutorial: ['观看教学', '<div class="modal-row"><span>Tap（蓝键）在重合判定线时点击；Drag（黄键）只需接住无需抬手；Hold（长条）需持续按住直到末端；Flick（红键）向任意方向滑动即可判定。</span></div>'],
        license: ['开源许可证', '<div class="modal-row"><span>biligros &amp; Sim-Phi Web Core（GPL-3.0-only）. 仅供学习与非商业谱面游玩使用。</span></div>'],
        privacy: ['隐私政策 / 用户协议', AGREEMENT_DETAIL_HTML]
      };
      document.querySelectorAll('.set-link-row').forEach(row => {
        row.onclick = () => {
          const item = OTHER_INFO[row.dataset.info];
          if (item) openModal(item[0], item[1]);
        };
      });

      const NOISE_MOD_KEY = 'biligros-noise-mod';
      function loadNoiseMod() {
        const defaults = { enabled: true, mechanic: true, precise: false, noDistortion: false, lowPerf: false };
        try {
          const raw = localStorage.getItem(NOISE_MOD_KEY);
          if (!raw) return defaults;
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              enabled: parsed.enabled !== false,
              mechanic: parsed.mechanic !== false,
              precise: parsed.precise === true,
              noDistortion: parsed.noDistortion === true,
              lowPerf: parsed.lowPerf === true,
            };
          }
        } catch (_) {}
        return defaults;
      }
      state.noiseMod = loadNoiseMod();
      function saveNoiseMod() {
        try { localStorage.setItem(NOISE_MOD_KEY, JSON.stringify(state.noiseMod)); } catch (_) {}
      }

      function syncModUI() {
        document.querySelectorAll('.mod-tab[data-mod]').forEach(btn => {
          btn.classList.toggle('active', !!state.mods[btn.dataset.mod]);
        });
        document.querySelectorAll('.set-mod-card[data-set-mod]').forEach(card => {
          const k = card.dataset.setMod;
          const active = !!state.mods[k];
          card.classList.toggle('active', active);
          const sw = card.querySelector('.set-switch');
          if (sw) sw.classList.toggle('on', active);
        });
        document.querySelectorAll('.set-mod-card[data-noise-mod]').forEach(card => {
          const k = card.dataset.noiseMod;
          const active = !!state.noiseMod[k];
          card.classList.toggle('active', active);
          const sw = card.querySelector('.set-switch');
          if (sw) sw.classList.toggle('on', active);
        });
      }

      document.querySelectorAll('.mod-tab[data-mod]').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.mod;
          state.mods[k] = !state.mods[k];
          syncModUI();
        };
      });

      document.querySelectorAll('.set-mod-card[data-set-mod]').forEach(card => {
        card.onclick = () => {
          const k = card.dataset.setMod;
          state.mods[k] = !state.mods[k];
          syncModUI();
        };
      });

      document.querySelectorAll('.set-mod-card[data-noise-mod]').forEach(card => {
        card.onclick = () => {
          const k = card.dataset.noiseMod;
          state.noiseMod[k] = !state.noiseMod[k];
          saveNoiseMod();
          syncModUI();
        };
      });
      syncModUI();

      /* ========================================================================
         14. 其他常规事件绑定
         ======================================================================== */
      userCard.addEventListener('click', () => userCard.classList.toggle('collapsed'));
      document.getElementById('btn-back-chapter').onclick = () => runSceneLoading(() => switchView('chapter'));
      document.getElementById('btn-start-play').onclick = () => startChartLoading();
      document.getElementById('btn-res-restart').onclick = () => startChartLoading();
      document.getElementById('btn-res-next').onclick = () => runSceneLoading(() => switchView('song'));

      document.getElementById('btn-pause').onclick = () => togglePause(true);
      document.getElementById('btn-pause-resume').onclick = () => togglePause(false);
      document.getElementById('btn-pause-restart').onclick = () => { togglePause(false); startChartLoading(); };
      document.getElementById('btn-pause-quit').onclick = () => {
        togglePause(false);
        // 退出必须把宿主播放层一起拆掉，否则回来时 iframe 还盖在选曲页上
        if (typeof state.quitCb === 'function') {
          try {
            state.quitCb();
          } catch (error) {
            console.warn('[biligros] 退出回调失败', error);
          }
        }
        runSceneLoading(() => switchView('song'));
      };

      function applyPauseUI(open) {
        state.paused = open;
        const overlay = document.getElementById('pause-overlay');
        if (overlay == null) return;
        // 播放层的 iframe 是 body 层的 fixed 元素，暂停面板必须挂到 body 才压得住
        if (open && overlay.parentElement !== document.body) document.body.append(overlay);
        overlay.classList.toggle('open', open);
      }

      function togglePause(open) {
        applyPauseUI(open);
        // 通知宿主真的去暂停核心：以前这里只切 DOM，谱面和音乐在后面继续跑
        if (typeof state.pauseCb === 'function') {
          try {
            state.pauseCb(open);
          } catch (error) {
            console.warn('[biligros] 暂停回调失败', error);
          }
        }
      }

      window.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          if (state.view === 'play') togglePause(!state.paused);
          else if (state.view === 'settings') closeSettingsView();
        }
      });

      document.getElementById('btn-cycle-diff').onclick = () => {
        const song = state.songList[state.curSongIdx];
        if (!song) return;
        const keys = Object.keys(song.diffs);
        const cur = keys.indexOf(getDiffObj(song).key);
        state.curDiffKey = keys[(cur + 1) % keys.length];
        emitSfx('ui-switch');
        buildSongRows();
        renderSongListFrame(true);
      };

      document.getElementById('btn-sort').onclick = () => {
        state.sortMode = (state.sortMode + 1) % SORT_MODES.length;
        document.getElementById('sort-label').textContent = SORT_MODES[state.sortMode];
        applySortToChapterSongs();
        buildSongRows();
        renderSongListFrame(true);
      };

      document.getElementById('btn-random').onclick = () => {
        state.songTarget = Math.floor(Math.random() * state.songList.length);
      };

      document.getElementById('btn-import').onclick = () => { if (typeof window.__phiChapterMenu === 'function') window.__phiChapterMenu(); };
      document.getElementById('btn-song-info').onclick = () => {
        const s = state.songList[state.curSongIdx];
        openModal('谱面信息', `
          <div class="modal-row"><span>曲名</span><span>${s.title}</span></div>
          <div class="modal-row"><span>曲师</span><span>${s.artist}</span></div>
          <div class="modal-row"><span>谱师</span><span>${s.charter}</span></div>
          <div class="modal-row"><span>画师</span><span>${s.illus}</span></div>
        `);
      };
      document.getElementById('btn-song-ops').onclick = () => {
        const s = state.songList[state.curSongIdx];
        if (s == null) return;
        openModal(`操作 · ${s.title}`, `
          <div class="modal-row"><span>删除这首谱面</span><button class="song-ops-btn" data-op="delete">删除</button></div>
          <div class="modal-row"><span>清除本曲最佳成绩</span><button class="song-ops-btn" data-op="clear-score">清除</button></div>
          <div class="modal-row"><span>移动到其它章节</span><button class="song-ops-btn" data-op="move">移动</button></div>
          <div class="modal-row"><span>当前成绩</span><span>${s.diffs ? Object.values(s.diffs).map(d => `${d.level == null ? '' : ''}`).join('') : ''}${(function () {
            const d = getDiffObj(s);
            return d.score > 0 ? `${d.key} Lv.${d.level} · ${Math.round(d.score)} · ${(d.acc || 0).toFixed(2)}% · ${d.grade}` : '暂无成绩';
          })()}</span></div>
        `);
        document.querySelectorAll('.song-ops-btn').forEach(btn => {
          btn.onclick = () => {
            const op = btn.dataset.op;
            document.getElementById('modal-box').classList.remove('open');
            emitSfx('ui-click');
            try { if (typeof state.songOpsCb === 'function') state.songOpsCb(s.id, op); } catch (_) {}
          };
        });
      };

      /* ========================================================================
         15. 主循环
         ======================================================================== */
      let lastTs = performance.now();
      function mainLoop(now) {
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;

        if (particleCanvas.classList.contains('visible')) stepParticles(dt);

        if (state.view === 'chapter') {
          if (!state.chapDragging && Math.abs(state.chapVelX) > 0.1) {
            state.chapScrollX += state.chapVelX;
            state.chapVelX *= 0.90;
          }
          const { minX, maxX } = getChapterScrollBounds();
          if (state.chapScrollX > maxX) { state.chapScrollX += (maxX - state.chapScrollX) * 0.2; state.chapVelX *= 0.5; }
          if (state.chapScrollX < minX) { state.chapScrollX += (minX - state.chapScrollX) * 0.2; state.chapVelX *= 0.5; }
          chapTrack.style.transform = `translateX(${state.chapScrollX.toFixed(1)}px)`;
        }

        if (state.view === 'song') {
          if (!state.songDragging) {
            if (Math.abs(state.songVel) > 0.004) {
              state.songPos += state.songVel;
              state.songVel *= 0.90;
              state.songTarget = Math.max(0, Math.min(state.songList.length - 1, Math.round(state.songPos)));
            } else {
              state.songPos += (state.songTarget - state.songPos) * Math.min(1, dt * 11);
            }
          }
          renderSongListFrame(false);
          if (!state.isSceneLoading && state.curSongIdx !== state.lastFocusIdx) {
            state.lastFocusIdx = state.curSongIdx;
            if (typeof state.focusCb === 'function') state.focusCb(state.songList[state.curSongIdx]);
          }
        }

        requestAnimationFrame(mainLoop);
      }

      /* ========================================================================
         16. 公共桥接 API (window.PhigrosUI) & 初始化
         ======================================================================== */
      window.PhigrosUI = {
        getCanvas: () => document.getElementById('sim-phi-canvas'),
        setTitle: text => { document.getElementById('title-logo-text').textContent = text; },
        setUserInfo: ({ name, rks, challenge, avatar } = {}) => {
          if (name !== undefined) {
            document.getElementById('up-name').textContent = name;
            document.getElementById('set-acc-name').textContent = name;
          }
          if (rks !== undefined) {
            document.getElementById('up-rks').textContent = rks;
            document.getElementById('set-acc-rks').textContent = rks;
          }
          if (challenge !== undefined) {
            const code = Math.max(0, Math.floor(Number(challenge) || 0));
            const tier = Math.floor(code / 100);
            const lv = code % 100;
            const wrap = document.querySelector('.up-challenge-wrap');
            const el = document.getElementById('up-challenge');
            if (el) {
              el.textContent = lv > 0 ? String(lv) : '';
              el.className = tier > 0 ? `tier-${Math.min(5, tier)}` : '';
            }
            if (wrap) wrap.classList.toggle('has-badge', tier > 0 && lv > 0);
          }
          if (avatar) {
            document.getElementById('up-avatar').src = avatar;
            document.getElementById('set-acc-avatar-img').src = avatar;
          }
        },
        setChapters: arr => {
          if (Array.isArray(arr) && arr.length > 0) {
            const prevId = (CHAPTERS[state.chapExpanded] && CHAPTERS[state.chapExpanded].id)
              || localStorage.getItem('phi_last_chap_id')
              || '';
            CHAPTERS = arr;
            const foundIdx = prevId ? CHAPTERS.findIndex(c => c.id === prevId) : -1;
            state.chapExpanded = foundIdx >= 0
              ? foundIdx
              : Math.max(0, Math.min(CHAPTERS.length - 1, state.chapExpanded));
            localStorage.setItem('phi_last_chap', String(state.chapExpanded));
            localStorage.setItem('phi_last_chap_id', String(CHAPTERS[state.chapExpanded]?.id || ''));
            buildChapterCards();
            if (state.view === 'chapter' || state.view === 'settings' || state.view === 'title' || state.view === 'studio' || state.view === 'warning') {
              setBgStatic(CHAPTERS[state.chapExpanded].cover);
            }
          }
        },
        setSongs: arr => {
          if (Array.isArray(arr)) {
            state.allSongs = arr.slice();
            rebuildChapterSongList(state.view !== 'song');
            if (state.view === 'song') {
              renderSongListFrame(true);
            }
          }
        },
        getActiveChapter: () => CHAPTERS[state.chapExpanded] ? { ...CHAPTERS[state.chapExpanded] } : null,
        setAccountStats: statsByDiff => {
          if (!Array.isArray(statsByDiff) || statsByDiff.length === 0) return;
          statsByDiff.forEach((item, i) => { if (STAT_DIFFS[i]) Object.assign(STAT_DIFFS[i], item); });
          const cur = STAT_DIFFS[state.statDiffIdx] || STAT_DIFFS[0];
          if (cur) {
            document.getElementById('set-stat-diff-lbl').textContent = cur.key;
            document.getElementById('set-st-clear').textContent = cur.clear;
            document.getElementById('set-st-fc').textContent = cur.fc;
            document.getElementById('set-st-phi').textContent = cur.phi;
          }
        },
        onBootMusic: cb => { state.bootMusicCb = typeof cb === 'function' ? cb : null; },
        onPlayStart: cb => { state.playCb = cb; },
        onChallengeStart: cb => { state.challengeStartCb = typeof cb === 'function' ? cb : null; },
        startChallengeStage: (song, diffKey, label) => {
          state.chartLoadingActive = false;
          startChartLoading(song, diffKey, label);
        },
        returnToSongSelect: () => {
          runSceneLoading(() => switchView('song'));
        },
        onViewChange: cb => { state.viewCb = typeof cb === 'function' ? cb : null; },
        onLoading: cb => { state.loadingCb = typeof cb === 'function' ? cb : null; },
        onSettingsTab: cb => { state.settingsTabCb = typeof cb === 'function' ? cb : null; },
        onPause: cb => { state.pauseCb = typeof cb === 'function' ? cb : null; },
        onQuit: cb => { state.quitCb = typeof cb === 'function' ? cb : null; },
        // 核心自己的画布暂停键被按下时，宿主回调到这里，只同步面板不反向再发暂停指令
        syncPaused: open => applyPauseUI(open === true),
        onSettingsChange: cb => { state.settingsCb = typeof cb === 'function' ? cb : null; },
        onProfileChange: cb => { state.profileCb = typeof cb === 'function' ? cb : null; },
      onSongOps: cb => { state.songOpsCb = typeof cb === 'function' ? cb : null; },
        onUiSfx: cb => { state.sfxCb = typeof cb === 'function' ? cb : null; },
        onSongFocus: cb => { state.focusCb = typeof cb === 'function' ? cb : null; },
        getSettings: () => ({ ...state.settings }),
        setSettings: next => {
          if (!next || typeof next !== 'object') return;
          if (next.offset !== undefined) updateSettingSlider('offset', Number(next.offset), false);
          if (next.notesize !== undefined) updateSettingSlider('notesize', Number(next.notesize), false);
          if (next.bgdim !== undefined) updateSettingSlider('bgdim', Number(next.bgdim), false);
          if (next.bgmvol !== undefined) updateSettingSlider('bgmvol', Number(next.bgmvol), false);
          if (next.hitsound !== undefined) {
            state.settings.hitsound = Boolean(next.hitsound);
            if (swHitSound) swHitSound.classList.toggle('on', state.settings.hitsound);
          }
        },
        setOffset: ms => {
          updateSettingSlider('offset', Number(ms) || 0, false);
        },
        finishChartLoading,
        showResult,
        skipIntro: () => {
          clearBootTimers();
          studioEl.classList.remove('active');
          warnEl.classList.remove('active');
          titleEl.classList.remove('active');
          agreeOverlay.classList.remove('open');
          switchView('chapter');
        }
      };

      const initAv = makeAvatar();
      document.getElementById('up-avatar').src = initAv;
      document.getElementById('set-acc-avatar-img').src = initAv;
      state.allSongs = SONGS.map(s => ({ ...s, chapterId: CHAPTERS[0]?.id || 'local' }));
      syncTabSliderPosition(0);
      buildChapterCards();
      rebuildChapterSongList(true);
      applyBgStyle();
      syncChallengeUI();
      resizeParticles();
      window.addEventListener('resize', resizeParticles);
      startBootSequence();
      requestAnimationFrame(mainLoop);
    })();
