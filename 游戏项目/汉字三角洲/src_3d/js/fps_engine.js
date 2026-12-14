window.HZ = window.HZ || {};

// =========================================================================
// 《代号：造字突围》3D 第一人称战术射击引擎（Three.js + CC0 真实 GLB 武器）
// =========================================================================
window.HZ.Arena = (function () {
  var WORLD_HALF = 45;          // 90m × 90m 大型 3D 战术集装箱靶场
  var BASE_X = 0;               // 出生点与撤离结算点合一：南侧大本营！
  var BASE_Z = 34;
  var EYE_STAND = 1.70;
  var EYE_SLIDE = 0.92;
  var EXTRACT_RADIUS = 5.4;
  var PLAYER_RADIUS = 0.65;

  var containerEl = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var rafId = null;
  var lastTime = 0;
  var running = false;
  var paused = false;

  // 状态
  var level = null;
  var mode = "radical";
  var blindMode = false;
  var cb = {};

  // 玩家状态
  var player = {
    x: 0, z: 14, y: EYE_STAND,
    yaw: 0, pitch: -0.02, roll: 0,
    vx: 0, vz: 0,
    weapon: "rifle",          // "rifle" | "knife"
    ammo: 30, maxAmmo: 30,
    reloading: 0,
    fireCd: 0,
    ads: false, adsBlend: 0,
    slashAnim: 0, slashDir: 1,
    slideTimer: 0, slideCd: 0, slideMaxCd: 1.8,
    slideDirX: 0, slideDirZ: -1,
    speedBoost: 0,
    stepTimer: 0, bobPhase: 0,
    inExtract: false, extractDwell: 0,
    switchAnim: 0,
    autoReturnRifleTimer: 0
  };

  // 输入（PC 键鼠 + PointerLock + iPad 双指触控）
  var keys = {};
  var mouse = { locked: false, leftDown: false, rightDown: false, dragLook: false, lastX: 0, lastY: 0 };
  var touch = {
    active: false,
    joyId: null, joyX: 0, joyY: 0, joyOriginX: 0, joyOriginY: 0,
    lookId: null, lookLastX: 0, lookLastY: 0,
    fireHeld: false
  };

  // 3D 对象组与共享资源池（防 iPad 显存泄漏）
  var worldGroup = null;
  var obstacles = [];         // { x, z, hx, hz, h }
  var obstacleMeshes = [];    // 实体掩体 Mesh（用于射线与近战防穿墙遮挡）
  var targets = [];           // 3D 立靶实体
  var lootDrops = [];         // 3D 发光战利品芯片
  var particles = [];         // 3D 火星/弹壳/残片
  var tracers = [];           // 3D 弹道激光线
  var smokeSprites = [];      // 中央撤离绿烟
  var extractRingMesh = null;
  var sharedGeo = null;
  var sharedMat = null;
  var sharedGeoSet = new Set();
  var sharedMatSet = new Set();
  var cachedTexSet = new Set();
  var contextLost = false;
  var inputsBound = false;

  // 第一人称武器持械 Rig
  var vmRoot = null;
  var rifleRig = null;
  var knifeRig = null;
  var muzzleLight = null;
  var muzzleFlashMesh = null;
  var slashArcMesh = null;
  var recoilZ = 0, recoilPitch = 0;
  var swayX = 0, swayY = 0;
  var shakeTime = 0, shakeMag = 0;
  var hitstopTimer = 0;
  var hitmarkerTimer = 0;

  // 模型缓存（已解析的 GLTF Scene）
  var parsedModels = {};
  var modelsLoading = false;
  var texCache = {};

  // 背包、进度与统计
  var backpack = [];
  var completedKeys = new Set();
  var respawnTimer = 0;
  var uidSeq = 1;
  var stats = { elapsedSec: 0, totalPicked: 0, correctUsed: 0, slashKills: 0, shotsFired: 0 };

  var raycaster = new THREE.Raycaster();
  var centerNDC = new THREE.Vector2(0, 0);

  // =========================================================
  // 1. 解析内联 CC0 .glb 3D 模型（file:// & https:// 零 CORS）
  // =========================================================
  function b64ToArrayBuffer(b64) {
    var bin = window.atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function loadAllModelsOnce(onDone) {
    if (Object.keys(parsedModels).length >= 2) {
      if (onDone) onDone();
      return;
    }
    if (modelsLoading) {
      var poll = setInterval(function () {
        if (!modelsLoading) { clearInterval(poll); if (onDone) onDone(); }
      }, 40);
      return;
    }
    modelsLoading = true;
    var loader = new THREE.GLTFLoader();
    var map = window.HZ.MODELS_B64 || {};
    var names = Object.keys(map);
    var pending = names.length;
    if (!pending) { modelsLoading = false; if (onDone) onDone(); return; }

    names.forEach(function (name) {
      try {
        var buf = b64ToArrayBuffer(map[name]);
        loader.parse(buf, "", function (gltf) {
          parsedModels[name] = gltf.scene;
          gltf.scene.traverse(function (o) {
            if (o.geometry) sharedGeoSet.add(o.geometry);
            if (o.material) {
              var mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach(function (m) {
                sharedMatSet.add(m);
                if (m && m.map) cachedTexSet.add(m.map);
              });
            }
          });
          pending--;
          if (pending <= 0) { modelsLoading = false; if (onDone) onDone(); }
        }, function () {
          pending--;
          if (pending <= 0) { modelsLoading = false; if (onDone) onDone(); }
        });
      } catch (e) {
        pending--;
        if (pending <= 0) { modelsLoading = false; if (onDone) onDone(); }
      }
    });
  }

  // =========================================================
  // 2. 初始化渲染器与第一人称 3D 场景
  // =========================================================
  function ensureRenderer() {
    containerEl = document.getElementById("arena-3d-mount");
    if (renderer && !contextLost) return true;
    if (renderer && contextLost) {
      try { renderer.dispose(); } catch (e) {}
      renderer = null;
      contextLost = false;
    }

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (err) {
      containerEl.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:#0d161f;color:#edf5fa;padding:24px;text-align:center;">' +
          '<div><h2 style="color:#f5b83d;margin-bottom:10px;">⚠️ 当前浏览器未开启 3D WebGL 加速</h2>' +
          '<p style="color:#93a9bd;font-size:14px;">请关闭低电量模式，或使用最新版 Safari / Chrome 打开本页面。</p></div>' +
        "</div>";
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    containerEl.innerHTML = "";
    containerEl.appendChild(renderer.domElement);

    // iPad Safari 切后台 WebGL 上下文丢失兜底监听
    renderer.domElement.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      contextLost = true;
      paused = true;
      var ov = document.getElementById("context-lost-overlay");
      if (ov) ov.classList.remove("hidden");
    }, false);
    renderer.domElement.addEventListener("webglcontextrestored", function () {
      contextLost = false;
      var ov = document.getElementById("context-lost-overlay");
      if (ov) ov.classList.add("hidden");
      if (running && level) {
        buildScene();
        for (var i = 0; i < level.arena_config.max_targets_on_field; i++) spawnTarget(i < 2);
        paused = false;
        lastTime = performance.now();
      }
    }, false);

    if (!sharedGeo) {
      texCache.concrete = HZ.Textures3D.createConcreteTexture();
      texCache.concrete.repeat.set(24, 24);
      texCache.barrier = HZ.Textures3D.createBarrierTexture();
      texCache.extractPad = HZ.Textures3D.createExtractPadTexture();
      texCache.baseArch = HZ.Textures3D.createBaseArchTexture();
      texCache.gunTag = HZ.Textures3D.createGunTagTexture();
      texCache.greenSmoke = HZ.Textures3D.createSmokeTexture("48, 235, 145");
      texCache.containers = [
        HZ.Textures3D.createContainerTexture("#475744", "#2d382b", "汉字焕新 · 01"),
        HZ.Textures3D.createContainerTexture("#854736", "#572c20", "造字突围 2026"),
        HZ.Textures3D.createContainerTexture("#384c60", "#22303e", "汉字靶场 · 02"),
        HZ.Textures3D.createContainerTexture("#8d795a", "#5f503a", "SECTOR · 2026")
      ];
      [texCache.concrete, texCache.barrier, texCache.extractPad, texCache.baseArch, texCache.gunTag, texCache.greenSmoke]
        .concat(texCache.containers)
        .forEach(function (tx) { if (tx) cachedTexSet.add(tx); });

      // 共享粒子 / 弹壳 / 靶架 / 光柱几何体与材质（零逐发泄漏！）
      sharedGeo = {
        sparkBox: new THREE.BoxGeometry(0.06, 0.06, 0.06),
        shellCyl: new THREE.CylinderGeometry(0.012, 0.012, 0.048, 6),
        targetBase: new THREE.BoxGeometry(1.5, 0.14, 1.0),
        targetPost: new THREE.CylinderGeometry(0.08, 0.10, 1.05, 8),
        targetPlate: new THREE.BoxGeometry(1.65, 1.65, 0.14),
        targetShield: new THREE.IcosahedronGeometry(1.32, 1),
        lootChip: new THREE.BoxGeometry(0.62, 0.62, 0.10),
        lootBeam: new THREE.CylinderGeometry(0.18, 0.36, 4.2, 10, 1, true)
      };
      Object.keys(sharedGeo).forEach(function (k) { sharedGeoSet.add(sharedGeo[k]); });

      sharedMat = {
        sparkGold: new THREE.MeshBasicMaterial({ color: 0xffaa33 }),
        sparkCyan: new THREE.MeshBasicMaterial({ color: 0x32d6ff }),
        sparkWall: new THREE.MeshBasicMaterial({ color: 0xd9d2c5 }),
        shellBrass: new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.25 }),
        steelDark: new THREE.MeshStandardMaterial({ color: 0x353d47, metalness: 0.7, roughness: 0.4 }),
        targetSide: new THREE.MeshStandardMaterial({ color: 0x2a323b, metalness: 0.65, roughness: 0.45 }),
        shieldWire: new THREE.MeshBasicMaterial({ color: 0x32d6ff, wireframe: true, transparent: true, opacity: 0.55 }),
        lootBeam: new THREE.MeshBasicMaterial({ color: 0xf5b83d, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
      };
      Object.keys(sharedMat).forEach(function (k) { sharedMatSet.add(sharedMat[k]); });
    }

    if (!inputsBound) {
      inputsBound = true;
      window.addEventListener("resize", onResize);
      bindInputs();
    }
    return true;
  }

  // 安全释放非共享动态几何/材质/贴图（防多次重开显存单调增长）
  function disposeMaterialSafe(m) {
    if (!m || sharedMatSet.has(m)) return;
    if (m.map && !cachedTexSet.has(m.map)) m.map.dispose();
    m.dispose();
  }

  function disposeTarget(t) {
    if (!t) return;
    if (worldGroup && t.group) worldGroup.remove(t.group);
    if (t.faceTex && !cachedTexSet.has(t.faceTex)) t.faceTex.dispose();
    if (t.faceMat) disposeMaterialSafe(t.faceMat);
  }

  function disposeLoot(ld) {
    if (!ld) return;
    if (worldGroup && ld.group) worldGroup.remove(ld.group);
    if (ld.faceTex && !cachedTexSet.has(ld.faceTex)) ld.faceTex.dispose();
    if (ld.chipMat) disposeMaterialSafe(ld.chipMat);
  }

  function disposeCurrentScene() {
    if (!scene) return;
    targets.forEach(disposeTarget);
    lootDrops.forEach(disposeLoot);
    tracers.forEach(function (tr) {
      if (worldGroup && tr.line) worldGroup.remove(tr.line);
      if (tr.line && tr.line.geometry) tr.line.geometry.dispose();
      if (tr.line && tr.line.material) disposeMaterialSafe(tr.line.material);
    });
    particles.forEach(function (p) { if (worldGroup && p.mesh) worldGroup.remove(p.mesh); });
    targets = []; lootDrops = []; particles = []; tracers = []; obstacleMeshes = []; smokeSprites = [];

    scene.traverse(function (obj) {
      if (obj.shadow && obj.shadow.map) {
        obj.shadow.map.dispose();
        obj.shadow.map = null;
      }
      if (obj.geometry && !sharedGeoSet.has(obj.geometry)) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(disposeMaterialSafe);
        else disposeMaterialSafe(obj.material);
      }
    });
    scene = null;
    worldGroup = null;
    vmRoot = null;
    rifleRig = null;
    knifeRig = null;
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function buildScene() {
    disposeCurrentScene();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xb8c8d4);
    scene.fog = new THREE.FogExp2(0xc4bfb0, 0.0085);

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 220);
    camera.rotation.order = "YXZ";
    scene.add(camera);

    // 午后阳光天空渐变穹顶（《三角洲·零号大坝》干爽战术光照）
    var skyGeo = new THREE.SphereGeometry(180, 24, 16);
    var skyCanvas = document.createElement("canvas");
    skyCanvas.width = 16; skyCanvas.height = 256;
    var sg = skyCanvas.getContext("2d");
    var grad = sg.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#3b6ea5");
    grad.addColorStop(0.42, "#7aa8cc");
    grad.addColorStop(0.54, "#e6d8bd");
    grad.addColorStop(0.65, "#c4baa4");
    grad.addColorStop(1.0, "#8c8474");
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 16, 256);
    var skyTex = new THREE.CanvasTexture(skyCanvas);
    var skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // 光照：天光 + 强午后太阳平行光阴影
    var hemi = new THREE.HemisphereLight(0xe0f2fe, 0x6c5e4e, 0.85);
    scene.add(hemi);

    var sun = new THREE.DirectionalLight(0xfff3d8, 1.38);
    sun.position.set(36, 52, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    var d = 54;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    buildTacticalYard();
    buildViewmodels();
    scene.updateMatrixWorld(true);
  }

  // =========================================================
  // 3. 建造 3D 零号集装箱靶场 + 标志性绿色撤离信号烟柱
  // =========================================================
  function addBoxObstacle(x, y, z, w, h, d, mat, recordCollision) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    obstacleMeshes.push(mesh);
    if (recordCollision) {
      obstacles.push({ x: x, z: z, hx: w / 2, hz: d / 2, h: h });
    }
    return mesh;
  }

  function buildTacticalYard() {
    obstacles = [];
    obstacleMeshes = [];
    smokeSprites = [];

    // 90m × 90m 大型混凝土地面
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(108, 108),
      new THREE.MeshStandardMaterial({ map: texCache.concrete, roughness: 0.88, metalness: 0.06 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    worldGroup.add(floor);

    // 四周围防爆混凝土高墙 + 四角岗哨塔
    var wallMat = new THREE.MeshStandardMaterial({ color: 0x7e827b, roughness: 0.92, metalness: 0.05 });
    var towerMat = new THREE.MeshStandardMaterial({ color: 0x4b535b, roughness: 0.75, metalness: 0.25 });
    addBoxObstacle(0, 3.2, -WORLD_HALF - 0.8, 94, 6.4, 1.6, wallMat, false);
    addBoxObstacle(0, 3.2, WORLD_HALF + 0.8, 94, 6.4, 1.6, wallMat, false);
    addBoxObstacle(-WORLD_HALF - 0.8, 3.2, 0, 1.6, 6.4, 94, wallMat, false);
    addBoxObstacle(WORLD_HALF + 0.8, 3.2, 0, 1.6, 6.4, 94, wallMat, false);

    // 四角岗哨塔 + 远处大坝山脊剪影
    [[-42, -42], [42, -42], [-42, 42], [42, 42]].forEach(function (c) {
      addBoxObstacle(c[0], 6.0, c[1], 4.0, 12, 4.0, towerMat, true);
      addBoxObstacle(c[0], 12.4, c[1], 5.4, 0.8, 5.4, towerMat, false);
    });
    var ridgeMat = new THREE.MeshStandardMaterial({ color: 0x869098, roughness: 0.96, metalness: 0.02 });
    [
      { x: -72, z: -92, r: 28, h: 20, sx: 2.8 }, { x: 8, z: -98, r: 34, h: 24, sx: 3.4 },
      { x: 78, z: -86, r: 26, h: 18, sx: 2.8 },  { x: -94, z: 8, r: 30, h: 18, sx: 2.6 },
      { x: 96, z: 12, r: 30, h: 20, sx: 2.6 },   { x: 0, z: 96, r: 32, h: 18, sx: 3.0 }
    ].forEach(function (m) {
      var hill = new THREE.Mesh(new THREE.ConeGeometry(m.r, m.h, 7), ridgeMat);
      hill.scale.set(m.sx, 0.72, 1.2);
      hill.position.set(m.x, m.h * 0.36 - 1.5, m.z);
      worldGroup.add(hill);
    });

    // 三区 12 组战术集装箱布局（南侧大本营翼侧 + 中路巷战区 + 北侧深纵深区）
    var containerSpecs = [
      // 南侧大本营左右护翼
      { x: -16, z: 32,  w: 7.4, d: 2.9, tex: 0, stack: false },
      { x: 16,  z: 32,  w: 7.4, d: 2.9, tex: 2, stack: false },
      // 中南前哨区
      { x: -25, z: 14,  w: 2.9, d: 7.6, tex: 1, stack: true },
      { x: 25,  z: 14,  w: 2.9, d: 7.6, tex: 3, stack: false },
      { x: -10, z: 10,  w: 6.8, d: 2.8, tex: 0, stack: false },
      { x: 11,  z: 8,   w: 6.8, d: 2.8, tex: 2, stack: true },
      // 中北交火区
      { x: -22, z: -8,  w: 7.4, d: 2.9, tex: 3, stack: true },
      { x: 22,  z: -8,  w: 7.4, d: 2.9, tex: 1, stack: true },
      { x: 0,   z: -4,  w: 7.6, d: 3.0, tex: 0, stack: false },
      // 北侧深处高价值靶区
      { x: -15, z: -26, w: 7.4, d: 2.9, tex: 2, stack: true },
      { x: 15,  z: -26, w: 7.4, d: 2.9, tex: 1, stack: false },
      { x: 0,   z: -34, w: 8.6, d: 3.0, tex: 0, stack: true }
    ];
    containerSpecs.forEach(function (cs) {
      var mat = new THREE.MeshStandardMaterial({
        map: texCache.containers[cs.tex % texCache.containers.length],
        roughness: 0.62, metalness: 0.35
      });
      addBoxObstacle(cs.x, 1.45, cs.z, cs.w, 2.9, cs.d, mat, true);
      if (cs.stack) {
        var topMat = new THREE.MeshStandardMaterial({
          map: texCache.containers[(cs.tex + 1) % texCache.containers.length],
          roughness: 0.65, metalness: 0.32
        });
        addBoxObstacle(cs.x + 0.3, 4.35, cs.z, cs.w * 0.92, 2.9, cs.d, topMat, false);
      }
    });

    // 10 块低矮防爆混凝土掩体（齐腰高度 1.15m，掩护 + 露头点射）
    var barMat = new THREE.MeshStandardMaterial({ map: texCache.barrier, roughness: 0.85, metalness: 0.1 });
    [
      [-9, 21, 3.8, 0.8],  [9, 21, 3.8, 0.8],
      [-18, 2, 3.8, 0.8],  [18, 2, 3.8, 0.8],
      [-8, -14, 3.8, 0.8], [8, -14, 3.8, 0.8],
      [-28, -20, 0.8, 3.8],[28, -20, 0.8, 3.8],
      [-10, -2, 0.8, 3.6], [10, -2, 0.8, 3.6]
    ].forEach(function (b) {
      addBoxObstacle(b[0], 0.58, b[1], b[2], 1.16, b[3], barMat, true);
    });

    // 军工金属油桶簇
    var drumOlive = new THREE.MeshStandardMaterial({ color: 0x455644, roughness: 0.55, metalness: 0.42 });
    var drumRust = new THREE.MeshStandardMaterial({ color: 0x8f3f2d, roughness: 0.58, metalness: 0.38 });
    [
      [-13, 12, 0], [15, 10, 1], [-18, -6, 1], [18, -6, 0],
      [-6, -24, 0], [8, -24, 1], [-30, 6, 1], [30, 6, 0]
    ].forEach(function (pt) {
      var drum = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.10, 16), pt[2] ? drumRust : drumOlive);
      drum.position.set(pt[0], 0.55, pt[1]);
      drum.castShadow = true; drum.receiveShadow = true;
      worldGroup.add(drum);
      obstacleMeshes.push(drum);
      obstacles.push({ x: pt[0], z: pt[1], hx: 0.5, hz: 0.5, h: 1.1 });
    });

    // ========== 南侧大本营：出生点 & 绿烟撤离结算点合一 ==========
    var pad = new THREE.Mesh(
      new THREE.PlaneGeometry(EXTRACT_RADIUS * 2.1, EXTRACT_RADIUS * 2.1),
      new THREE.MeshBasicMaterial({ map: texCache.extractPad, transparent: true, depthWrite: false })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(BASE_X, 0.03, BASE_Z);
    worldGroup.add(pad);

    extractRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(EXTRACT_RADIUS - 0.22, EXTRACT_RADIUS + 0.14, 56),
      new THREE.MeshBasicMaterial({ color: 0x24e08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    extractRingMesh.rotation.x = -Math.PI / 2;
    extractRingMesh.position.set(BASE_X, 0.05, BASE_Z);
    worldGroup.add(extractRingMesh);

    // 3D 大本营龙门主招牌（立在大本营北门 z = BASE_Z - 9.2，出征与凯旋全幅完整呈现，绝不裁字！）
    var pillarMat = new THREE.MeshStandardMaterial({ color: 0x2c3640, metalness: 0.65, roughness: 0.38 });
    var archZ = BASE_Z - 9.2;
    addBoxObstacle(-5.8, 2.5, archZ, 0.65, 5.0, 0.65, pillarMat, true);
    addBoxObstacle(5.8, 2.5, archZ, 0.65, 5.0, 0.65, pillarMat, true);
    var signMat = new THREE.MeshStandardMaterial({ map: texCache.baseArch, roughness: 0.42, metalness: 0.15 });
    var signBox = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, 2.45, 0.42),
      [pillarMat, pillarMat, pillarMat, pillarMat, signMat, signMat]
    );
    signBox.position.set(0, 4.9, archZ);
    signBox.castShadow = true;
    worldGroup.add(signBox);

    // 撤离绿烟发烟筒（立在基地右前柱旁，不挡视线，14m 绿烟柱全图可见！）
    var flareX = 4.2, flareZ = BASE_Z - 4.2;
    var flareMat = new THREE.MeshStandardMaterial({ color: 0x2a352f, metalness: 0.5, roughness: 0.4 });
    var flareCan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.46, 12), flareMat);
    flareCan.position.set(flareX, 0.23, flareZ);
    flareCan.castShadow = true;
    worldGroup.add(flareCan);

    var flareLight = new THREE.PointLight(0x24e08a, 2.2, 16);
    flareLight.position.set(flareX, 1.5, flareZ);
    worldGroup.add(flareLight);

    for (var s = 0; s < 30; s++) {
      var smat = new THREE.SpriteMaterial({
        map: texCache.greenSmoke, transparent: true, opacity: 0.58, depthWrite: false
      });
      var sp = new THREE.Sprite(smat);
      var phase = s / 30;
      sp.position.set(flareX, 0.5 + phase * 14.5, flareZ);
      worldGroup.add(sp);
      smokeSprites.push({
        sprite: sp, baseX: flareX, baseZ: flareZ, phase: phase,
        driftX: (Math.random() - 0.5) * 0.8, driftZ: (Math.random() - 0.5) * 0.8
      });
    }
  }

  // =========================================================
  // 4. 构建第一人称 3D 真实持枪 + 战术直刀 + 战术手套手臂 Rig
  // =========================================================
  function buildViewmodels() {
    vmRoot = new THREE.Group();
    camera.add(vmRoot);

    // 专属持械近景金属补光（让 M4A1 皮卡汀尼导轨与战术刀锋在任何朝向都呈现军工金属光泽！）
    var vmFill = new THREE.PointLight(0xe6f2ff, 1.15, 2.8);
    vmFill.position.set(-0.25, 0.35, 0.15);
    camera.add(vmFill);

    var sleeveMat = new THREE.MeshStandardMaterial({ color: 0x455443, roughness: 0.80, metalness: 0.08 });
    var gloveMat = new THREE.MeshStandardMaterial({ color: 0x262d34, roughness: 0.68, metalness: 0.18 });
    var sightMat = new THREE.MeshStandardMaterial({ color: 0x2a333d, roughness: 0.32, metalness: 0.75 });

    // ---------- 武器 1：真实 CC0 M4A1 突击步枪 + 全息红点瞄具 + 贴合战术手套 ----------
    rifleRig = new THREE.Group();
    rifleRig.position.set(0.24, -0.23, -0.44);
    vmRoot.add(rifleRig);

    if (parsedModels.rifle) {
      var gun = parsedModels.rifle.clone();
      // 经实测 bounds: 枪口朝 +X（长度 5.17），绕 Y 旋转 +90° 后枪口正指 -Z（正前方！）
      gun.rotation.y = Math.PI / 2;
      gun.scale.setScalar(0.142);
      gun.position.set(0, -0.02, 0.08);
      gun.traverse(function (o) {
        if (o.isMesh && o.material) {
          o.material = o.material.clone();
          o.material.metalness = 0.58;
          o.material.roughness = 0.36;
          if (o.material.color && o.material.color.r < 0.18 && o.material.color.g < 0.18) {
            o.material.color.setHex(0x46515c);
          }
        }
      });
      rifleRig.add(gun);
    } else {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.58), sightMat);
      rifleRig.add(body);
    }

    // 加装顶部 EOTech 风格全息红点瞄具（右键开镜直接看进红点框！）
    var holoGroup = new THREE.Group();
    holoGroup.position.set(0, 0.084, 0.02);
    var holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.085), sightMat);
    var holoL = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.040, 0.052), sightMat);
    holoL.position.set(-0.021, 0.024, 0);
    var holoR = holoL.clone(); holoR.position.x = 0.021;
    var holoTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.0055, 0.052), sightMat);
    holoTop.position.set(0, 0.044, 0);
    var holoGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.036, 0.036),
      new THREE.MeshBasicMaterial({ color: 0x32d6ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    holoGlass.position.set(0, 0.024, 0);
    var redDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0022, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3030 })
    );
    redDot.position.set(0, 0.024, -0.004);
    holoGroup.add(holoBase, holoL, holoR, holoTop, holoGlass, redDot);
    rifleRig.add(holoGroup);

    // 紧凑贴合的战术手套双臂（紧托下护木与握把，干净无穿模）
    var rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.040, 0.28, 12), sleeveMat);
    rArm.rotation.x = Math.PI / 2.25; rArm.rotation.z = -0.10;
    rArm.position.set(0.045, -0.155, 0.24);
    var rHand = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.08, 10), gloveMat);
    rHand.rotation.x = 0.25;
    rHand.position.set(0.002, -0.095, 0.11);
    var lHand = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.085, 10), gloveMat);
    lHand.rotation.x = Math.PI / 2;
    lHand.position.set(0, -0.052, -0.13);
    rifleRig.add(rArm, rHand, lHand);

    // 枪身左侧专属定制金属铭牌（「体验官01 · 军工」，第一人称视角清晰可见！）
    var gunTagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.125, 0.032),
      new THREE.MeshBasicMaterial({ map: texCache.gunTag, side: THREE.DoubleSide })
    );
    gunTagMesh.rotation.y = -Math.PI / 2;
    gunTagMesh.position.set(-0.044, 0.015, 0.04);
    rifleRig.add(gunTagMesh);

    // 枪口火光星芒 + 瞬态点光源
    var mfGeo = new THREE.PlaneGeometry(0.24, 0.24);
    var mfCanvas = document.createElement("canvas");
    mfCanvas.width = 128; mfCanvas.height = 128;
    var mg = mfCanvas.getContext("2d");
    var mrg = mg.createRadialGradient(64, 64, 4, 64, 64, 60);
    mrg.addColorStop(0, "rgba(255,255,240,1)");
    mrg.addColorStop(0.35, "rgba(255,190,65,0.92)");
    mrg.addColorStop(1, "rgba(255,110,20,0)");
    mg.fillStyle = mrg;
    mg.beginPath(); mg.arc(64, 64, 60, 0, Math.PI * 2); mg.fill();
    var mfMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(mfCanvas),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    muzzleFlashMesh = new THREE.Group();
    var p1 = new THREE.Mesh(mfGeo, mfMat);
    var p2 = new THREE.Mesh(mfGeo, mfMat); p2.rotation.z = Math.PI / 4;
    var p3 = new THREE.Mesh(mfGeo, mfMat); p3.rotation.y = Math.PI / 2;
    muzzleFlashMesh.add(p1, p2, p3);
    muzzleFlashMesh.position.set(0, 0.032, -0.49);
    muzzleFlashMesh.visible = false;
    rifleRig.add(muzzleFlashMesh);

    muzzleLight = new THREE.PointLight(0xffae3d, 0, 10);
    muzzleLight.position.set(0, 0.04, -0.52);
    rifleRig.add(muzzleLight);

    // ---------- 武器 2：真实 CC0 战术直刀（Tanto Combat Knife）+ 战术右手 ----------
    knifeRig = new THREE.Group();
    knifeRig.position.set(0.24, -0.08, -0.44);
    knifeRig.visible = false;
    vmRoot.add(knifeRig);

    if (parsedModels.knife) {
      var kn = parsedModels.knife.clone();
      kn.scale.setScalar(0.56);
      // 倾斜向前上方举刀，刀身与刀尖完整呈现在右下方第一人称视野中！
      kn.rotation.set(-0.55, 0.42, 0.48);
      kn.position.set(0.02, -0.14, -0.02);
      kn.traverse(function (o) {
        if (o.isMesh) {
          var isHandle = o.name.toLowerCase().indexOf("handle") >= 0 || o.name.toLowerCase().indexOf("grip") >= 0;
          o.material = new THREE.MeshStandardMaterial({
            color: isHandle ? 0x2a313a : 0xe4edf5,
            metalness: isHandle ? 0.25 : 0.88,
            roughness: isHandle ? 0.72 : 0.18
          });
        }
      });
      knifeRig.add(kn);
    } else {
      var blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.015, 0.36, 0.048),
        new THREE.MeshStandardMaterial({ color: 0xe4edf5, metalness: 0.9, roughness: 0.18 })
      );
      blade.rotation.set(-0.55, 0.4, 0.45);
      knifeRig.add(blade);
    }

    var kArm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.34, 12), sleeveMat);
    kArm.rotation.x = Math.PI / 2.2; kArm.rotation.z = -0.25;
    kArm.position.set(0.09, -0.22, 0.14);
    var kHand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.10, 10), gloveMat);
    kHand.rotation.set(-0.55, 0.42, 0.48);
    kHand.position.set(0.02, -0.12, 0.0);
    knifeRig.add(kArm, kHand);

    // 3D 挥刀弧形光刃特效
    var arcGeo = new THREE.RingGeometry(0.24, 0.56, 24, 1, -0.9, 1.8);
    var arcMat = new THREE.MeshBasicMaterial({
      color: 0xffc845, transparent: true, opacity: 0,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    slashArcMesh = new THREE.Mesh(arcGeo, arcMat);
    slashArcMesh.position.set(0, -0.05, -0.58);
    slashArcMesh.rotation.x = Math.PI / 2.2;
    vmRoot.add(slashArcMesh);
  }

  // =========================================================
  // 5. 3D 战术机械立靶生成 & 防死锁保底刷怪
  // =========================================================
  // 90m × 90m 大战场 18 条立体靶道（分布在中路与北侧深处，鼓励冲锋绕后搜打！）
  var TARGET_LANES = [
    { x: -16, z: 19,  axis: "x", span: 3.5 },
    { x: 16,  z: 19,  axis: "x", span: 3.5 },
    { x: 0,   z: 15,  axis: "x", span: 4.5 },
    { x: -32, z: 10,  axis: "z", span: 4.5 },
    { x: 32,  z: 10,  axis: "z", span: 4.5 },
    { x: -14, z: 2,   axis: "x", span: 3.5 },
    { x: 14,  z: 2,   axis: "x", span: 3.5 },
    { x: -34, z: -4,  axis: "z", span: 4.5 },
    { x: 34,  z: -4,  axis: "z", span: 4.5 },
    { x: -12, z: -10, axis: "x", span: 3.8 },
    { x: 12,  z: -10, axis: "x", span: 3.8 },
    { x: 0,   z: -16, axis: "x", span: 5.0 },
    { x: -26, z: -18, axis: "x", span: 4.0 },
    { x: 26,  z: -18, axis: "x", span: 4.0 },
    { x: -20, z: -33, axis: "x", span: 4.0 },
    { x: 20,  z: -33, axis: "x", span: 4.0 },
    { x: -35, z: -28, axis: "z", span: 4.0 },
    { x: 35,  z: -28, axis: "z", span: 4.0 }
  ];

  function getMissingRequiredSpecs() {
    var countsInBag = {};
    backpack.forEach(function (it) {
      if (!it.isDecoy) countsInBag[it.key] = (countsInBag[it.key] || 0) + 1;
    });
    var missing = [];
    if (mode === "radical") {
      var needMap = {};
      level.targets.forEach(function (t) {
        if (completedKeys.has(t.char)) return;
        t.slots.forEach(function (sl) {
          needMap[sl.part] = needMap[sl.part] || { count: 0, part_name: sl.part_name };
          needMap[sl.part].count += 1;
        });
      });
      Object.keys(needMap).forEach(function (part) {
        var have = countsInBag[part] || 0;
        var diff = needMap[part].count - have;
        if (diff > 0) {
          var poolItem = level.required_pool.find(function (p) { return p.part === part; });
          missing.push({
            key: part, label: part, subLabel: needMap[part].part_name,
            isDecoy: false, trapTip: "",
            shielded: poolItem ? Boolean(poolItem.shielded) : false
          });
        }
      });
    } else {
      var doneN = typeof completedKeys === "number" ? completedKeys : 0;
      var remMap = {};
      level.strokes_in_order.slice(doneN).forEach(function (st) {
        remMap[st.type] = (remMap[st.type] || 0) + 1;
      });
      var cat = HZ.DATA.strokes.stroke_catalog;
      Object.keys(remMap).forEach(function (tKey) {
        if (remMap[tKey] - (countsInBag[tKey] || 0) > 0) {
          missing.push({
            key: tKey, label: cat[tKey] ? cat[tKey].name : tKey, subLabel: cat[tKey] ? cat[tKey].name : tKey,
            isDecoy: false, trapTip: "",
            shielded: Math.random() < level.arena_config.shielded_target_ratio
          });
        }
      });
    }
    return missing;
  }

  function pickTargetSpec(forceRequired) {
    var missing = getMissingRequiredSpecs();
    if (forceRequired && missing.length > 0) {
      return missing[Math.floor(Math.random() * missing.length)];
    }
    var isDecoy = Math.random() < level.arena_config.decoy_ratio;
    if (isDecoy) {
      if (mode === "radical" && level.decoys.length) {
        var d = level.decoys[Math.floor(Math.random() * level.decoys.length)];
        return { key: d.part, label: d.part, subLabel: d.part_name, isDecoy: true, trapTip: d.trap_tip, shielded: false };
      }
      if (mode === "stroke" && level.decoy_types.length) {
        var dt = level.decoy_types[Math.floor(Math.random() * level.decoy_types.length)];
        var cat = HZ.DATA.strokes.stroke_catalog;
        var dn = cat[dt] ? cat[dt].name : dt;
        return { key: dt, label: dn, subLabel: dn, isDecoy: true, trapTip: "「" + level.char + "」字里没有「" + dn + "」这个笔画！", shielded: false };
      }
    }
    if (missing.length > 0 && Math.random() < 0.78) {
      return missing[Math.floor(Math.random() * missing.length)];
    }
    if (mode === "radical") {
      var rp = level.required_pool[Math.floor(Math.random() * level.required_pool.length)];
      return { key: rp.part, label: rp.part, subLabel: rp.part_name, isDecoy: false, trapTip: "", shielded: Boolean(rp.shielded) };
    }
    var reqKeys = Object.keys(level.required_counts);
    var rk = reqKeys[Math.floor(Math.random() * reqKeys.length)];
    var rName = HZ.DATA.strokes.stroke_catalog[rk].name;
    return { key: rk, label: rName, subLabel: rName, isDecoy: false, trapTip: "", shielded: Math.random() < level.arena_config.shielded_target_ratio };
  }

  function spawnTarget(forceRequired) {
    var spec = pickTargetSpec(forceRequired);

    // 挑选距离现有存活靶子和玩家都有间距的轨道点
    var lane = TARGET_LANES[Math.floor(Math.random() * TARGET_LANES.length)];
    for (var attempt = 0; attempt < 12; attempt++) {
      var cand = TARGET_LANES[Math.floor(Math.random() * TARGET_LANES.length)];
      var busy = targets.some(function (t) {
        return t.alive && Math.hypot(t.baseX - cand.x, t.baseZ - cand.z) < 4.0;
      });
      var farFromPlayer = Math.hypot(cand.x - player.x, cand.z - player.z) > 6.5;
      if (!busy && farFromPlayer) { lane = cand; break; }
    }

    var group = new THREE.Group();
    group.position.set(lane.x, 0, lane.z);

    // 钢制靶架底座（复用共享几何/材质，零泄漏）
    var basePlate = new THREE.Mesh(sharedGeo.targetBase, sharedMat.steelDark);
    basePlate.position.y = 0.07;
    basePlate.castShadow = true; basePlate.receiveShadow = true;
    group.add(basePlate);

    // 可向后倒地的铰链支架组
    var hinge = new THREE.Group();
    hinge.position.y = 0.14;
    group.add(hinge);

    var post = new THREE.Mesh(sharedGeo.targetPost, sharedMat.steelDark);
    post.position.y = 0.52;
    post.castShadow = true;
    hinge.add(post);

    // 靶牌正面 + 背面高清材质（512×512 CanvasTexture，离场时精准 dispose）
    var facePack = HZ.Textures3D.createTargetFaceTexture(mode, spec);
    var faceMat = new THREE.MeshStandardMaterial({ map: facePack.texture, roughness: 0.48, metalness: 0.12 });
    var plateMats = [sharedMat.targetSide, sharedMat.targetSide, sharedMat.targetSide, sharedMat.targetSide, faceMat, faceMat];
    var plate = new THREE.Mesh(sharedGeo.targetPlate, plateMats);
    plate.position.y = 1.68;
    plate.castShadow = true;
    plate.receiveShadow = true;
    hinge.add(plate);

    // 护盾重甲靶：半透明 3D 能量蓝六角光罩（共享几何/材质）
    var shieldMesh = null;
    if (spec.shielded) {
      shieldMesh = new THREE.Mesh(sharedGeo.targetShield, sharedMat.shieldWire);
      shieldMesh.position.y = 1.68;
      hinge.add(shieldMesh);
    }

    worldGroup.add(group);

    var tObj = {
      id: "t_" + (uidSeq++),
      group: group, hinge: hinge, plate: plate, shieldMesh: shieldMesh,
      faceCanvas: facePack.canvas, faceTex: facePack.texture, faceMat: faceMat,
      baseX: lane.x, baseZ: lane.z,
      axis: lane.axis, span: lane.span,
      phase: Math.random() * Math.PI * 2,
      speed: (level.arena_config.target_speed || 55) * 0.016,
      spec: spec,
      hp: spec.shielded ? 4 : 2,
      maxHp: spec.shielded ? 4 : 2,
      shieldHp: spec.shielded ? 3 : 0,
      alive: true,
      age: 0,
      hitTilt: 0,
      fallAngle: 0,
      deadTimer: 0
    };
    plate.userData.targetRef = tObj;
    targets.push(tObj);
  }

  function ensureGuaranteedTargets() {
    var missing = getMissingRequiredSpecs();
    var aliveTargets = targets.filter(function (t) { return t.alive; });
    var onFieldReq = aliveTargets.filter(function (t) {
      return !t.spec.isDecoy && missing.some(function (m) { return m.key === t.spec.key; });
    }).length;
    var needForce = missing.length > 0 && onFieldReq < 2;
    if (aliveTargets.length < level.arena_config.max_targets_on_field) {
      spawnTarget(needForce);
    } else if (needForce) {
      // 防干扰靶占满死锁：顶掉场上存活最久的一个干扰靶，强制刷出急需真部件！
      var decoys = aliveTargets.filter(function (t) { return t.spec.isDecoy; });
      if (decoys.length > 0) {
        decoys.sort(function (a, b) { return b.age - a.age; });
        var oldDecoy = decoys[0];
        var idx = targets.indexOf(oldDecoy);
        if (idx !== -1) targets.splice(idx, 1);
        disposeTarget(oldDecoy);
        spawnTarget(true);
      }
    }
  }

  // =========================================================
  // 6. 掉落 3D 发光战利品芯片（带竖直光柱，共享几何体防显存泄漏）
  // =========================================================
  function spawnLootDrop(wx, wz, spec, instantPickup) {
    var item = {
      uid: "chip_" + (uidSeq++),
      key: spec.key,
      label: spec.label,
      subLabel: spec.subLabel,
      isDecoy: spec.isDecoy,
      trapTip: spec.trapTip
    };

    if (instantPickup) {
      tryAddBackpack(item);
      return;
    }

    var g = new THREE.Group();
    g.position.set(wx, 0.75, wz);

    var facePack = HZ.Textures3D.createTargetFaceTexture(mode, { key: spec.key, label: spec.label, shielded: false });
    var chipMat = new THREE.MeshStandardMaterial({ map: facePack.texture, emissive: 0x3b2a08, emissiveIntensity: 0.45, roughness: 0.35 });
    var chipMesh = new THREE.Mesh(sharedGeo.lootChip, chipMat);
    g.add(chipMesh);

    var beam = new THREE.Mesh(sharedGeo.lootBeam, sharedMat.lootBeam);
    beam.position.y = 2.0;
    g.add(beam);

    worldGroup.add(g);
    lootDrops.push({ group: g, chipMesh: chipMesh, faceTex: facePack.texture, chipMat: chipMat, item: item, age: 0 });
  }

  function tryAddBackpack(item) {
    if (backpack.length >= level.backpack_slots) {
      HZ.Audio.playAlarm();
      if (cb.onToast) cb.onToast("背包已满！按 X 或点击底部 × 丢弃多余件，或去绿烟撤离台拼字！", "warn");
      return false;
    }
    backpack.push(item);
    stats.totalPicked += 1;
    HZ.Audio.playPickup();
    if (cb.onBackpackChange) cb.onBackpackChange(backpack.slice());
    if (cb.onToast) cb.onToast("+ 已收入背包：「" + item.label + "」", "info");
    return true;
  }

  // =========================================================
  // 7. 射击、弹壳、刀斩与滑铲机制
  // =========================================================
  function fireRifle() {
    if (player.reloading > 0) return;
    if (player.ammo <= 0) { startReload(); return; }

    player.ammo -= 1;
    player.fireCd = 0.13;
    stats.shotsFired += 1;
    HZ.Audio.playShoot();

    // 后坐力 + 枪口火光 + 屏幕微震
    recoilZ = Math.min(0.11, recoilZ + (player.ads ? 0.045 : 0.068));
    recoilPitch = Math.min(0.08, recoilPitch + (player.ads ? 0.016 : 0.028));
    player.pitch = Math.min(1.25, player.pitch + (player.ads ? 0.008 : 0.014));
    muzzleFlashMesh.visible = true;
    muzzleFlashMesh.rotation.z = Math.random() * Math.PI * 2;
    muzzleLight.intensity = 3.6;
    setTimeout(function () { if (muzzleFlashMesh) muzzleFlashMesh.visible = false; }, 45);
    addShake(0.016, 0.07);

    // 抛出 3D 金色黄铜弹壳
    spawnShellCasing();

    // 检查视线是否被集装箱/墙体遮挡（防穿墙）
    function isLineBlocked(origin, targetPos) {
      var dir = targetPos.clone().sub(origin);
      var dist = dir.length();
      if (dist < 0.1) return false;
      raycaster.set(origin, dir.normalize());
      raycaster.far = dist - 0.25;
      var obsHits = raycaster.intersectObjects(obstacleMeshes, false);
      raycaster.far = Infinity;
      return obsHits.length > 0;
    }

    // 1) 屏幕准星中心射线：同时检测靶牌与实体障碍物，取最近交点（彻底杜绝隔墙打靶！）
    raycaster.setFromCamera(centerNDC, camera);
    var alivePlates = targets.filter(function (t) { return t.alive; }).map(function (t) { return t.plate; });
    var targetHits = raycaster.intersectObjects(alivePlates, false);
    var wallHits = raycaster.intersectObjects(obstacleMeshes, false);
    var nearestWall = wallHits.length > 0 ? wallHits[0] : null;
    var nearestTarget = targetHits.length > 0 ? targetHits[0] : null;

    var muzzleWorld = new THREE.Vector3(0, 0.03, -0.5);
    rifleRig.localToWorld(muzzleWorld);
    var endWorld = new THREE.Vector3();
    raycaster.ray.at(55, endWorld);

    var hitTarget = null;
    var hitPoint = null;
    var hitUv = null;

    if (nearestTarget && (!nearestWall || nearestTarget.distance < nearestWall.distance)) {
      hitTarget = nearestTarget.object.userData.targetRef;
      hitPoint = nearestTarget.point;
      hitUv = nearestTarget.uv;
      endWorld.copy(hitPoint);
    } else {
      // 2) 轻度智能磁吸锁敌（腰射 9° / 开镜 5.5°，仅锁定无墙体遮挡的靶心，极大提升 iPad 一年级手感！）
      var camPos = new THREE.Vector3();
      var camDir = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      camera.getWorldDirection(camDir);
      var minCos = Math.cos((player.ads ? 5.5 : 9.0) * Math.PI / 180);
      var bestCos = minCos;
      var assistTarget = null;
      var assistPos = null;

      for (var ai = 0; ai < targets.length; ai++) {
        var cand = targets[ai];
        if (!cand.alive) continue;
        var tPos = new THREE.Vector3();
        cand.plate.getWorldPosition(tPos);
        var toT = tPos.clone().sub(camPos);
        var distT = toT.length();
        if (distT > 50 || distT < 0.8) continue;
        var cosA = toT.normalize().dot(camDir);
        if (cosA > bestCos && !isLineBlocked(camPos, tPos)) {
          bestCos = cosA;
          assistTarget = cand;
          assistPos = tPos;
        }
      }

      if (assistTarget) {
        hitTarget = assistTarget;
        hitPoint = assistPos;
        endWorld.copy(hitPoint);
      } else if (nearestWall) {
        endWorld.copy(nearestWall.point);
        spawnSparks(nearestWall.point, 0xd9d2c5, 6);
      }
    }

    if (hitTarget && hitTarget.alive) {
      var dmg = hitTarget.shieldHp > 0 ? 0.5 : 1.0;
      damageTarget(hitTarget, dmg, hitPoint, hitUv, false);
    }

    spawnTracer(muzzleWorld, endWorld, 0xffe07a);
    updateHudAmmo();
    if (player.ammo <= 0) startReload();
  }

  function startReload() {
    if (player.weapon !== "rifle" || player.reloading > 0 || player.ammo >= player.maxAmmo) return;
    player.reloading = 1.05;
    player.ads = false;
    HZ.Audio.playReload();
    updateHudAmmo();
  }

  // 近战伤害（v1.3.1 平衡优化）：
  //   护盾靶 → 一刀破盾并将剩余血量压至 2（与普通靶一致，补 2 枪即可），同时缩短回枪等待至 0.45s 且计入战术刀建功；
  //   普通靶 → 近战造成 1 点伤害（需 2 刀），避免滑铲一招无脑清场。
  var MELEE_DMG_NORMAL = 1;
  var SHIELD_BROKEN_HP = 2;

  function performKnifeSlash(isSlide) {
    if (player.slashAnim > 0.12) return;
    player.slashAnim = 0.34;
    player.slashDir *= -1;
    HZ.Audio.playSlash(isSlide);
    addShake(isSlide ? 0.045 : 0.022, isSlide ? 0.16 : 0.10);

    // 扇形近战范围检测 + 射线防穿墙遮挡校验
    var fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
    var eyeOrigin = new THREE.Vector3(player.x, 1.35, player.z);
    var hitAny = false;
    targets.forEach(function (t) {
      if (!t.alive) return;
      var pos = new THREE.Vector3();
      t.plate.getWorldPosition(pos);
      var dx = pos.x - player.x;
      var dz = pos.z - player.z;
      var dist = Math.hypot(dx, dz);
      if (dist <= (isSlide ? 5.2 : 4.2)) {
        var dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.001, dist);
        if (dot > 0.25 || dist < 2.2) {
          // 防穿墙：中间有集装箱/墙体阻挡则不可隔墙砍
          var dirV = pos.clone().sub(eyeOrigin);
          var lenV = dirV.length();
          raycaster.set(eyeOrigin, dirV.normalize());
          raycaster.far = Math.max(0.2, lenV - 0.3);
          var blocked = raycaster.intersectObjects(obstacleMeshes, false).length > 0;
          raycaster.far = Infinity;
          if (!blocked) {
            // 护盾靶由 damageTarget 内部一刀破盾后直接返回；普通靶只吃 1 点（需 2 刀）
            damageTarget(t, MELEE_DMG_NORMAL, pos, null, true);
            hitAny = true;
          }
        }
      }
    });
    if (hitAny && isSlide) {
      player.speedBoost = 1.6;
      hitstopTimer = 0.04;
    }
  }

  function triggerSlideSlash() {
    if (player.slideCd > 0 || player.slideTimer > 0) return;
    player.slideTimer = 0.42;
    player.slideCd = player.slideMaxCd;
    player.ads = false;

    // 若原本持步枪：自动拔出 3D 战术直刀滑铲劈砍，并在 1.25s 后自动切回步枪（孩子不会困惑）
    if (player.weapon !== "knife") {
      player.weapon = "knife";
      player.autoReturnRifleTimer = 1.25;
      rifleRig.visible = false;
      knifeRig.visible = true;
      updateHudWeapon();
      updateHudAmmo();
    }

    var fwdX = -Math.sin(player.yaw);
    var fwdZ = -Math.cos(player.yaw);
    player.slideDirX = fwdX;
    player.slideDirZ = fwdZ;
    performKnifeSlash(true);
  }

  function switchWeapon(targetWeapon) {
    var next = targetWeapon || (player.weapon === "rifle" ? "knife" : "rifle");
    player.autoReturnRifleTimer = 0; // 玩家主动切枪/刀后取消自动切回
    if (next === player.weapon) return;
    player.weapon = next;
    player.ads = false;
    player.reloading = 0;
    player.switchAnim = 0.25;
    rifleRig.visible = next === "rifle";
    knifeRig.visible = next === "knife";
    HZ.Audio.playSwitch(next === "knife");
    updateHudWeapon();
    updateHudAmmo();
  }

  function damageTarget(tObj, dmg, hitPoint, uv, isMelee) {
    hitmarkerTimer = 0.16;
    if (!isMelee) {
      HZ.Textures3D.stampBulletHole(tObj.faceCanvas, tObj.faceTex, uv);
    }

    if (tObj.shieldHp > 0) {
      if (isMelee) {
        tObj.shieldHp = 0;
        tObj.hp = Math.min(tObj.hp, SHIELD_BROKEN_HP);
        if (tObj.shieldMesh) { tObj.shieldMesh.visible = false; }
        stats.slashKills += 1;
        if (player.autoReturnRifleTimer > 0.45) player.autoReturnRifleTimer = 0.45;
        spawnSparks(hitPoint, 0x32d6ff, 18);
        if (cb.onToast) cb.onToast("⚡ 战术刀一击破盾！补 2 枪拿下它！", "success");
        // 破盾后本次近战不再直接击杀，需配合步枪收尾（防滑铲一招通吃，又保持补枪丝滑）
        tObj.hitTilt = 0.26;
        HZ.Audio.playHit(true);
        return;
      } else {
        tObj.shieldHp -= dmg;
        tObj.hitTilt = 0.14;
        HZ.Audio.playHit(true);
        spawnSparks(hitPoint, 0x32d6ff, 9);
        if (tObj.shieldHp <= 0 && tObj.shieldMesh) tObj.shieldMesh.visible = false;
        if (cb.onToast) cb.onToast("护盾靶！按 空格/滑铲斩 贴近一刀秒破！", "info");
        return;
      }
    }

    tObj.hp -= dmg;
    tObj.hitTilt = 0.26;
    spawnSparks(hitPoint, 0xffaa33, isMelee ? 16 : 8);

    if (tObj.hp <= 0) {
      tObj.alive = false;
      tObj.deadTimer = 0;
      if (isMelee) stats.slashKills += 1;
      HZ.Audio.playBreak();
      addShake(isMelee ? 0.05 : 0.025, 0.13);
      var wp = new THREE.Vector3();
      tObj.group.getWorldPosition(wp);
      spawnLootDrop(wp.x, wp.z, tObj.spec, isMelee);
    } else {
      HZ.Audio.playHit(false);
    }
  }

  // =========================================================
  // 8. 3D 粒子：火星、黄铜弹壳、激光弹道（全复用共享几何/材质，零泄漏）
  // =========================================================
  function spawnSparks(pos, colorHex, count) {
    var mat = colorHex === 0x32d6ff ? sharedMat.sparkCyan : (colorHex === 0xd9d2c5 ? sharedMat.sparkWall : sharedMat.sparkGold);
    for (var i = 0; i < count; i++) {
      if (particles.length >= 160) break;
      var m = new THREE.Mesh(sharedGeo.sparkBox, mat);
      m.position.copy(pos);
      worldGroup.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 8,
        vy: 1.5 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 8,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.45,
        isShell: false
      });
    }
  }

  function spawnShellCasing() {
    if (particles.length >= 160) return;
    var shell = new THREE.Mesh(sharedGeo.shellCyl, sharedMat.shellBrass);
    var origin = new THREE.Vector3(0.08, 0.03, -0.02);
    rifleRig.localToWorld(origin);
    shell.position.copy(origin);
    worldGroup.add(shell);

    var right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
    particles.push({
      mesh: shell,
      vx: right.x * (2.6 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.6,
      vy: 1.8 + Math.random() * 0.8,
      vz: right.z * (2.6 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.6,
      life: 0.9, maxLife: 0.9, isShell: true
    });
  }

  function spawnTracer(p0, p1, colorHex) {
    var geo = new THREE.BufferGeometry().setFromPoints([p0, p1]);
    var mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    var line = new THREE.Line(geo, mat);
    worldGroup.add(line);
    tracers.push({ line: line, life: 0.06, maxLife: 0.06 });
  }

  function addShake(mag, dur) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, dur);
  }

  // =========================================================
  // 9. 输入绑定（PC PointerLock + 备用拖动 + iPad 双指触控）
  // =========================================================
  function bindInputs() {
    window.addEventListener("keydown", function (e) {
      if (!running || paused) return;
      HZ.Audio.unlock();
      keys[e.code] = true;
      if (e.code === "Digit1") switchWeapon("rifle");
      if (e.code === "Digit2" || e.code === "KeyQ") switchWeapon();
      if (e.code === "KeyR") startReload();
      if (e.code === "Space" || e.code === "KeyC") { e.preventDefault(); triggerSlideSlash(); }
      if (e.code === "KeyE" && player.inExtract) requestWorkbench();
      if (e.code === "KeyX" && backpack.length > 0) dropBackpackIndex(backpack.length - 1);
    });
    window.addEventListener("keyup", function (e) { keys[e.code] = false; });

    document.addEventListener("pointerlockchange", function () {
      mouse.locked = Boolean(renderer && document.pointerLockElement === renderer.domElement);
      var hint = document.getElementById("lock-overlay");
      if (hint) hint.classList.toggle("hidden", mouse.locked || paused || !running || touch.active);
    });

    window.addEventListener("mousemove", function (e) {
      if (!running || paused) return;
      var sens = player.ads ? 0.0014 : 0.0022;
      if (mouse.locked) {
        player.yaw -= e.movementX * sens;
        player.pitch = Math.max(-1.2, Math.min(1.25, player.pitch - e.movementY * sens));
        swayX = Math.max(-0.04, Math.min(0.04, swayX - e.movementX * 0.0005));
        swayY = Math.max(-0.03, Math.min(0.03, swayY + e.movementY * 0.0005));
      } else if (mouse.dragLook) {
        var dx = e.clientX - mouse.lastX, dy = e.clientY - mouse.lastY;
        mouse.lastX = e.clientX; mouse.lastY = e.clientY;
        player.yaw -= dx * sens * 1.4;
        player.pitch = Math.max(-1.2, Math.min(1.25, player.pitch - dy * sens * 1.4));
      }
    });

    containerEl.addEventListener("mousedown", function (e) {
      if (!running || paused) return;
      HZ.Audio.unlock();
      if (e.button === 0) {
        if (!mouse.locked && !touch.active && renderer && renderer.domElement.requestPointerLock) {
          try { renderer.domElement.requestPointerLock(); } catch (err) {}
        }
        mouse.leftDown = true;
        if (player.weapon === "knife") performKnifeSlash(false);
        else if (player.fireCd <= 0) fireRifle();
      } else if (e.button === 2) {
        if (player.weapon === "rifle") player.ads = true;
        else performKnifeSlash(false);
      }
    });
    window.addEventListener("mouseup", function (e) {
      if (e.button === 0) { mouse.leftDown = false; mouse.dragLook = false; }
      if (e.button === 2) player.ads = false;
    });
    containerEl.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    window.addEventListener("wheel", function () {
      if (!running || paused) return;
      switchWeapon();
    }, { passive: true });

    // iPad / 触屏：仅在粗指针触屏设备（iPad/手机）默认展开触控层，PC 默认纯键鼠界面
    var touchRoot = document.getElementById("touch-controls");
    var isCoarseTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (isCoarseTouch) {
      touch.active = true;
      if (touchRoot) touchRoot.classList.remove("hidden");
      document.body.classList.add("touch-ui-open");
    }

    // 右半屏触摸划动 360° 上下左右转视角
    containerEl.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
      touch.active = true;
      if (touchRoot) touchRoot.classList.remove("hidden");
      document.body.classList.add("touch-ui-open");
      HZ.Audio.unlock();
      if (e.clientX > window.innerWidth * 0.35 && touch.lookId === null) {
        touch.lookId = e.pointerId;
        touch.lookLastX = e.clientX;
        touch.lookLastY = e.clientY;
        try { containerEl.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    containerEl.addEventListener("pointermove", function (e) {
      if (e.pointerId !== touch.lookId || !running || paused) return;
      var sens = player.ads ? 0.0032 : 0.0048;
      player.yaw -= (e.clientX - touch.lookLastX) * sens;
      player.pitch = Math.max(-1.2, Math.min(1.25, player.pitch - (e.clientY - touch.lookLastY) * sens));
      touch.lookLastX = e.clientX;
      touch.lookLastY = e.clientY;
    });
    var endLook = function (e) {
      if (e.pointerId === touch.lookId) touch.lookId = null;
    };
    containerEl.addEventListener("pointerup", endLook);
    containerEl.addEventListener("pointercancel", endLook);

    // 左下虚拟摇杆（独立 pointerId）
    var joyZone = document.getElementById("joystick-zone");
    var joyKnob = document.getElementById("joystick-knob");
    if (joyZone && joyKnob) {
      joyZone.addEventListener("pointerdown", function (e) {
        e.preventDefault(); e.stopPropagation();
        HZ.Audio.unlock();
        if (touch.joyId !== null) return;
        touch.joyId = e.pointerId;
        var r = joyZone.getBoundingClientRect();
        touch.joyOriginX = r.left + r.width / 2;
        touch.joyOriginY = r.top + r.height / 2;
        try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
        updateJoy(e.clientX, e.clientY);
      });
      joyZone.addEventListener("pointermove", function (e) {
        if (e.pointerId !== touch.joyId) return;
        e.preventDefault();
        updateJoy(e.clientX, e.clientY);
      });
      var resetJoy = function (e) {
        if (e.pointerId !== touch.joyId) return;
        touch.joyId = null; touch.joyX = 0; touch.joyY = 0;
        joyKnob.style.transform = "translate(-50%, -50%)";
      };
      joyZone.addEventListener("pointerup", resetJoy);
      joyZone.addEventListener("pointercancel", resetJoy);

      function updateJoy(cx, cy) {
        var maxR = 54;
        var dx = cx - touch.joyOriginX, dy = cy - touch.joyOriginY;
        var d = Math.hypot(dx, dy);
        if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
        touch.joyX = dx / maxR;
        touch.joyY = dy / maxR;
        joyKnob.style.transform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px))";
      }
    }

    // 右下触控战术按键
    var bindBtn = function (id, onDown, onUp) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("pointerdown", function (e) {
        e.preventDefault(); e.stopPropagation();
        HZ.Audio.unlock();
        el.classList.add("pressed");
        if (onDown) onDown();
      });
      var up = function (e) {
        el.classList.remove("pressed");
        if (onUp) onUp();
      };
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    };
    bindBtn("touch-btn-fire", function () {
      touch.fireHeld = true;
      if (player.weapon === "knife") performKnifeSlash(false);
      else if (player.fireCd <= 0) fireRifle();
    }, function () { touch.fireHeld = false; });
    bindBtn("touch-btn-ads", function () { if (player.weapon === "rifle") player.ads = !player.ads; });
    bindBtn("touch-btn-dash", function () { triggerSlideSlash(); });
    bindBtn("touch-btn-switch", function () { switchWeapon(); });
    bindBtn("touch-btn-reload", function () { startReload(); });
  }

  function requestWorkbench() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (e) {}
    }
    mouse.leftDown = false;
    touch.fireHeld = false;
    player.ads = false;
    if (cb.onRequestWorkbench) cb.onRequestWorkbench();
  }

  // =========================================================
  // 10. 主循环 Update & Render
  // =========================================================
  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!paused) {
      if (hitstopTimer > 0) {
        hitstopTimer -= dt;
      } else {
        update(dt);
      }
    }
    renderer.render(scene, camera);
  }

  function resolvePlayerCollision(nx, nz) {
    nx = Math.max(-WORLD_HALF + PLAYER_RADIUS, Math.min(WORLD_HALF - PLAYER_RADIUS, nx));
    nz = Math.max(-WORLD_HALF + PLAYER_RADIUS, Math.min(WORLD_HALF - PLAYER_RADIUS, nz));
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var cx = Math.max(o.x - o.hx, Math.min(nx, o.x + o.hx));
      var cz = Math.max(o.z - o.hz, Math.min(nz, o.z + o.hz));
      var dx = nx - cx, dz = nz - cz;
      var dist = Math.hypot(dx, dz);
      if (dist < PLAYER_RADIUS) {
        if (dist < 0.0001) { nx += PLAYER_RADIUS; }
        else { nx = cx + (dx / dist) * PLAYER_RADIUS; nz = cz + (dz / dist) * PLAYER_RADIUS; }
      }
    }
    return { x: nx, z: nz };
  }

  function update(dt) {
    stats.elapsedSec += dt;
    if (player.fireCd > 0) player.fireCd -= dt;
    if (player.slideCd > 0) player.slideCd = Math.max(0, player.slideCd - dt);
    if (player.speedBoost > 0) player.speedBoost -= dt;
    if (player.switchAnim > 0) player.switchAnim = Math.max(0, player.switchAnim - dt);
    if (hitmarkerTimer > 0) hitmarkerTimer = Math.max(0, hitmarkerTimer - dt);

    // 滑铲斩自动切回步枪计时（防 6 岁孩子滑铲完停在刀上困惑）
    if (player.autoReturnRifleTimer > 0) {
      player.autoReturnRifleTimer -= dt;
      if (player.autoReturnRifleTimer <= 0 && player.weapon === "knife") {
        player.autoReturnRifleTimer = 0;
        switchWeapon("rifle");
      }
    }

    if (player.reloading > 0) {
      player.reloading -= dt;
      if (player.reloading <= 0) {
        player.reloading = 0;
        player.ammo = player.maxAmmo;
        updateHudAmmo();
      }
    }

    // 连续开火
    if ((mouse.leftDown || touch.fireHeld) && player.weapon === "rifle" && player.fireCd <= 0 && player.reloading <= 0) {
      fireRifle();
    }

    // 玩家移动 / 滑铲
    var moving = false;
    var speedLinesEl = document.getElementById("slide-speedlines");
    if (player.slideTimer > 0) {
      player.slideTimer -= dt;
      var sSpeed = 17.0;
      var resS = resolvePlayerCollision(player.x + player.slideDirX * sSpeed * dt, player.z + player.slideDirZ * sSpeed * dt);
      player.x = resS.x; player.z = resS.z;
      player.y += (EYE_SLIDE - player.y) * Math.min(1, dt * 16);
      player.roll += (-0.13 - player.roll) * Math.min(1, dt * 14);
      if (speedLinesEl) speedLinesEl.style.opacity = "0.75";
      moving = true;
    } else {
      player.y += (EYE_STAND - player.y) * Math.min(1, dt * 10);
      player.roll += (0 - player.roll) * Math.min(1, dt * 12);
      if (speedLinesEl) speedLinesEl.style.opacity = "0";

      var inF = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.joyY;
      var inR = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.joyX;
      var mag = Math.hypot(inF, inR);
      if (mag > 0.08) {
        moving = true;
        if (mag > 1) { inF /= mag; inR /= mag; }
        var spd = (player.ads ? 4.6 : 9.0) * (player.speedBoost > 0 ? 1.35 : 1.0);
        var sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
        var vx = (-sinY * inF + cosY * inR) * spd;
        var vz = (-cosY * inF - sinY * inR) * spd;
        var res = resolvePlayerCollision(player.x + vx * dt, player.z + vz * dt);
        player.x = res.x; player.z = res.z;
        player.bobPhase += dt * (player.ads ? 6.5 : 10.5);
        player.stepTimer -= dt;
        if (player.stepTimer <= 0) { player.stepTimer = 0.38; HZ.Audio.playStep(); }
      }
    }

    // 摄像机 FOV（开镜拉近 / 滑铲拉宽）
    var targetFov = player.slideTimer > 0 ? 85 : (player.ads ? 46 : 72);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
    camera.updateProjectionMatrix();

    // 震屏衰减 + 摄像机位置/旋转写入
    var shX = 0, shY = 0;
    if (shakeTime > 0) {
      shakeTime -= dt;
      shX = (Math.random() - 0.5) * shakeMag;
      shY = (Math.random() - 0.5) * shakeMag;
    } else { shakeMag = 0; }

    var bobY = moving && player.slideTimer <= 0 ? Math.sin(player.bobPhase) * (player.ads ? 0.014 : 0.042) : Math.sin(stats.elapsedSec * 1.8) * 0.008;
    camera.position.set(player.x + shX, player.y + bobY + shY, player.z);
    camera.rotation.set(player.pitch + recoilPitch * 0.35, player.yaw, player.roll);

    // 武器视图模型动态（ADS、呼吸、后坐力回复、换弹、挥刀）
    player.adsBlend += ((player.ads ? 1 : 0) - player.adsBlend) * Math.min(1, dt * 14);
    recoilZ *= Math.pow(0.001, dt);
    recoilPitch *= Math.pow(0.002, dt);
    swayX *= Math.pow(0.005, dt);
    swayY *= Math.pow(0.005, dt);
    if (muzzleLight.intensity > 0) muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 52);

    var rBaseX = 0.24 * (1 - player.adsBlend) + 0.0 * player.adsBlend;
    var rBaseY = -0.23 * (1 - player.adsBlend) + (-0.108) * player.adsBlend;
    var rBaseZ = -0.44 * (1 - player.adsBlend) + (-0.30) * player.adsBlend;
    var relDip = player.reloading > 0 ? Math.sin((1 - player.reloading / 1.05) * Math.PI) * 0.24 : 0;
    var swDip = player.switchAnim > 0 ? (player.switchAnim / 0.25) * 0.28 : 0;

    rifleRig.position.set(
      rBaseX + swayX + (moving ? Math.cos(player.bobPhase * 0.5) * 0.012 * (1 - player.adsBlend) : 0),
      rBaseY + swayY - relDip - swDip + (moving ? Math.abs(Math.sin(player.bobPhase * 0.5)) * 0.012 * (1 - player.adsBlend) : 0),
      rBaseZ + recoilZ
    );
    rifleRig.rotation.set(recoilPitch - relDip * 1.4, 0, relDip * 1.1);

    // 战术直刀挥砍动画
    if (player.slashAnim > 0) {
      player.slashAnim = Math.max(0, player.slashAnim - dt);
      var sp = 1 - player.slashAnim / 0.34;
      var swing = Math.sin(sp * Math.PI);
      knifeRig.position.set(0.24 - swing * 0.44 * player.slashDir, -0.08 + swing * 0.06, -0.44 - swing * 0.22);
      knifeRig.rotation.set(-swing * 0.6, swing * 1.3 * player.slashDir, swing * 0.8 * player.slashDir);
      slashArcMesh.material.opacity = swing * 0.72;
      slashArcMesh.rotation.z = (sp - 0.5) * 2.2 * player.slashDir;
    } else {
      knifeRig.position.set(0.24 + swayX, -0.08 + swayY - swDip, -0.44);
      knifeRig.rotation.set(0, 0, 0);
      slashArcMesh.material.opacity = 0;
    }

    // 更新 3D 靶子（轨道巡逻、存活计时、受击弹回、倒地精准 dispose 回收）
    for (var i = targets.length - 1; i >= 0; i--) {
      var t = targets[i];
      if (t.alive) {
        t.age += dt;
        t.phase += dt * t.speed;
        var off = Math.sin(t.phase) * t.span;
        t.group.position.x = t.baseX + (t.axis === "x" ? off : 0);
        t.group.position.z = t.baseZ + (t.axis === "z" ? off : 0);
        t.group.rotation.y = Math.atan2(player.x - t.group.position.x, player.z - t.group.position.z);
        t.hitTilt *= Math.pow(0.002, dt);
        t.hinge.rotation.x = -t.hitTilt;
        if (t.shieldMesh && t.shieldMesh.visible) {
          t.shieldMesh.rotation.y += dt * 1.6;
          t.shieldMesh.rotation.x += dt * 0.8;
        }
      } else {
        t.deadTimer += dt;
        t.fallAngle = Math.min(Math.PI * 0.46, t.fallAngle + dt * 6.5);
        t.hinge.rotation.x = -t.fallAngle;
        if (t.deadTimer > 1.8) {
          disposeTarget(t);
          targets.splice(i, 1);
        }
      }
    }

    // 定时补刷靶子
    respawnTimer -= dt;
    if (respawnTimer <= 0) {
      respawnTimer = level.arena_config.respawn_interval_sec || 2.0;
      ensureGuaranteedTargets();
    }

    // 更新 3D 战利品芯片（旋转 + 靠近磁吸进包 + dispose 回收）
    for (var j = lootDrops.length - 1; j >= 0; j--) {
      var ld = lootDrops[j];
      ld.age += dt;
      ld.chipMesh.rotation.y += dt * 2.4;
      ld.chipMesh.position.y = Math.sin(ld.age * 3.5) * 0.14;
      var d2 = Math.hypot(ld.group.position.x - player.x, ld.group.position.z - player.z);
      if (d2 < 3.6 && backpack.length < level.backpack_slots) {
        ld.group.position.x += (player.x - ld.group.position.x) * Math.min(1, dt * 10);
        ld.group.position.z += (player.z - ld.group.position.z) * Math.min(1, dt * 10);
        if (d2 < 1.35) {
          if (tryAddBackpack(ld.item)) {
            disposeLoot(ld);
            lootDrops.splice(j, 1);
          }
        }
      }
    }

    // 更新南侧大本营绿色撤离信号烟柱
    smokeSprites.forEach(function (s) {
      s.phase = (s.phase + dt * 0.20) % 1;
      s.sprite.position.y = 0.5 + s.phase * 14.5;
      s.sprite.position.x = s.baseX + s.driftX * s.phase * 2.8;
      s.sprite.position.z = s.baseZ + s.driftZ * s.phase * 2.8;
      var sc = 1.0 + s.phase * 4.4;
      s.sprite.scale.set(sc, sc, 1);
      s.sprite.material.opacity = Math.sin(s.phase * Math.PI) * 0.58;
    });
    if (extractRingMesh) {
      var ready = getMissingRequiredSpecs().length === 0;
      var pulse = 1 + Math.sin(stats.elapsedSec * (ready ? 7 : 3)) * 0.04;
      extractRingMesh.scale.set(pulse, pulse, 1);
      extractRingMesh.material.color.setHex(ready ? 0xf5b83d : 0x24e08a);
    }

    // 撤离圈进出判定（出生点即大本营：仅在背包已有物资或已锁定进度时弹出组字台提示，出生空包时不挡屏！）
    var distEx = Math.hypot(player.x - BASE_X, player.z - BASE_Z);
    var hasProgress = backpack.length > 0 || (mode === "radical" ? completedKeys.size > 0 : completedKeys > 0);
    var inside = distEx <= EXTRACT_RADIUS && hasProgress;
    if (inside !== player.inExtract) {
      player.inExtract = inside;
      if (cb.onEnterExtractZone) cb.onEnterExtractZone(inside);
    }

    // 更新 3D 火星/弹壳粒子
    for (var k = particles.length - 1; k >= 0; k--) {
      var p = particles[k];
      p.life -= dt;
      if (p.life <= 0) {
        worldGroup.remove(p.mesh);
        particles.splice(k, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.isShell) {
        p.mesh.rotation.x += dt * 16;
        p.mesh.rotation.z += dt * 12;
        if (p.mesh.position.y < 0.03) {
          p.mesh.position.y = 0.03;
          p.vy = -p.vy * 0.42;
          p.vx *= 0.65; p.vz *= 0.65;
        }
      }
    }

    // 更新激光弹道（到期立即 dispose 几何与材质）
    for (var m = tracers.length - 1; m >= 0; m--) {
      var tr = tracers[m];
      tr.life -= dt;
      if (tr.life <= 0) {
        worldGroup.remove(tr.line);
        if (tr.line.geometry) tr.line.geometry.dispose();
        if (tr.line.material) disposeMaterialSafe(tr.line.material);
        tracers.splice(m, 1);
      } else {
        tr.line.material.opacity = tr.life / tr.maxLife;
      }
    }

    updateLiveHud(distEx);
  }

  // =========================================================
  // 11. 实时战术 HUD（罗盘、最近目标方位提示、准星、命中红叉、滑铲冷却）
  // =========================================================
  function getNearestTargetHint() {
    var missing = getMissingRequiredSpecs();
    if (missing.length === 0) return "";
    var best = null, bestD = Infinity;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (!t.alive || t.spec.isDecoy) continue;
      if (!missing.some(function (m) { return m.key === t.spec.key; })) continue;
      var d = Math.hypot(t.group.position.x - player.x, t.group.position.z - player.z);
      if (d < bestD) { bestD = d; best = t; }
    }
    if (!best) return "";
    var dx = best.group.position.x - player.x;
    var dz = best.group.position.z - player.z;
    var targetYaw = Math.atan2(-dx, -dz);
    var rel = ((targetYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    var arrow = Math.abs(rel) < 0.45 ? "↑ 正前" : (rel > 2.3 || rel < -2.3 ? "↓ 身后" : (rel > 0 ? "← 左侧" : "→ 右侧"));
    return '<span class="compass-sep">|</span><span style="color:var(--accent-gold);">🎯 目标 ' + arrow + " " + Math.round(bestD) + "m</span>";
  }

  function updateLiveHud(distEx) {
    // 顶部 360° 军用罗盘 + 撤离点距离 + 最近目标方向指引（防 90m 大地图迷路）
    var deg = ((-player.yaw * 180 / Math.PI) % 360 + 360) % 360;
    var compassTrack = document.getElementById("compass-deg");
    if (compassTrack) {
      var dirs = ["N 北", "NE 东北", "E 东", "SE 东南", "S 南", "SW 西南", "W 西", "NW 西北"];
      var dIdx = Math.round(deg / 45) % 8;
      var ready = getMissingRequiredSpecs().length === 0;
      compassTrack.innerHTML =
        '<span class="compass-dir">' + dirs[dIdx] + " " + Math.round(deg) + "°</span>" +
        '<span class="compass-sep">|</span>' +
        '<span class="compass-ex ' + (ready ? "ready" : "") + '">◆ 绿烟大本营 ' + Math.round(distEx) + "m" + (ready ? "（已集齐·冲回基地撤离!）" : "") + "</span>" +
        (ready ? "" : getNearestTargetHint());
    }

    // 准星缩放 & 命中红叉
    var ch = document.getElementById("crosshair");
    if (ch) {
      var spread = player.ads ? 4 : (10 + recoilZ * 180);
      ch.style.setProperty("--spread", spread.toFixed(1) + "px");
      ch.classList.toggle("ads-mode", player.ads);
      ch.classList.toggle("knife-mode", player.weapon === "knife");
    }
    var hm = document.getElementById("hitmarker");
    if (hm) hm.style.opacity = hitmarkerTimer > 0 ? "1" : "0";

    // 滑铲冷却条
    var cdBar = document.getElementById("slide-cd-fill");
    if (cdBar) {
      var pct = player.slideCd <= 0 ? 100 : Math.round((1 - player.slideCd / player.slideMaxCd) * 100);
      cdBar.style.width = pct + "%";
    }
  }

  function updateHudWeapon() {
    var el = document.getElementById("hud-weapon-name");
    if (el) el.textContent = player.weapon === "rifle" ? "M4A1 突击步枪" : "北极星 战术直刀";
  }

  function updateHudAmmo() {
    var el = document.getElementById("hud-ammo");
    if (!el) return;
    if (player.weapon === "knife") el.textContent = "近战破盾 · 无限";
    else if (player.reloading > 0) el.textContent = "换弹中...";
    else el.textContent = player.ammo + " / ∞";
  }

  // =========================================================
  // 12. 对外标准接口（与 workbench.js / main.js 无缝对接）
  // =========================================================
  function start(lv, gameMode, opts, callbacks) {
    level = lv;
    mode = gameMode;
    blindMode = Boolean(opts && opts.blindMode);
    cb = callbacks || {};

    disposeCurrentScene();
    var ctxOv = document.getElementById("context-lost-overlay");
    if (ctxOv) ctxOv.classList.add("hidden");

    backpack = [];
    completedKeys = mode === "radical" ? new Set() : 0;
    targets = [];
    lootDrops = [];
    particles = [];
    tracers = [];
    stats = { elapsedSec: 0, totalPicked: 0, correctUsed: 0, slashKills: 0, shotsFired: 0 };

    player.x = BASE_X; player.z = BASE_Z; player.y = EYE_STAND;
    player.yaw = 0; player.pitch = -0.02; player.roll = 0;
    player.weapon = "rifle"; player.ammo = 30; player.reloading = 0;
    player.ads = false; player.adsBlend = 0; player.slideTimer = 0; player.slideCd = 0;
    player.inExtract = false; player.autoReturnRifleTimer = 0;
    recoilZ = 0; recoilPitch = 0; shakeTime = 0; shakeMag = 0; hitstopTimer = 0; hitmarkerTimer = 0;

    if (!ensureRenderer()) return;
    loadAllModelsOnce(function () {
      buildScene();
      for (var i = 0; i < level.arena_config.max_targets_on_field; i++) {
        spawnTarget(i < 2);
      }
      updateHudWeapon();
      updateHudAmmo();
      if (cb.onBackpackChange) cb.onBackpackChange([]);
      if (cb.onEnterExtractZone) cb.onEnterExtractZone(false);

      running = true;
      paused = false;
      lastTime = performance.now();
      var hint = document.getElementById("lock-overlay");
      if (hint) hint.classList.toggle("hidden", touch.active);
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    });
  }

  function pause() {
    paused = true;
    mouse.leftDown = false;
    touch.fireHeld = false;
    player.ads = false;
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (e) {}
    }
  }

  function resume() {
    paused = false;
    lastTime = performance.now();
    var hint = document.getElementById("lock-overlay");
    if (hint) hint.classList.toggle("hidden", mouse.locked || touch.active);
    if (cb.onEnterExtractZone) cb.onEnterExtractZone(player.inExtract);
  }

  function stop() {
    running = false;
    paused = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (e) {}
    }
    disposeCurrentScene();
  }

  function consumeBackpackItems(uids) {
    var set = new Set(uids);
    var before = backpack.length;
    backpack = backpack.filter(function (it) { return !set.has(it.uid); });
    stats.correctUsed += (before - backpack.length);
    if (cb.onBackpackChange) cb.onBackpackChange(backpack.slice());
  }

  function dropBackpackIndex(idx) {
    if (idx < 0 || idx >= backpack.length) return;
    backpack.splice(idx, 1);
    HZ.Audio.playDrop();
    if (cb.onBackpackChange) cb.onBackpackChange(backpack.slice());
  }

  function dropBackpackByUid(uid) {
    var idx = backpack.findIndex(function (it) { return it.uid === uid; });
    if (idx === -1) return false;
    backpack.splice(idx, 1);
    HZ.Audio.playDrop();
    if (cb.onBackpackChange) cb.onBackpackChange(backpack.slice());
    return true;
  }

  return {
    start: start,
    pause: pause,
    resume: resume,
    stop: stop,
    switchWeapon: switchWeapon,
    triggerSlideSlash: triggerSlideSlash,
    requestWorkbench: requestWorkbench,
    consumeBackpackItems: consumeBackpackItems,
    dropBackpackIndex: dropBackpackIndex,
    dropBackpackByUid: dropBackpackByUid,
    getBackpack: function () { return backpack.slice(); },
    getStats: function () { return Object.assign({}, stats); },
    setCompletedKeys: function (v) { completedKeys = v; },
    _debugGetPlayer: function () { return player; },
    _debugGetTargets: function () { return targets; },
    _debugGetViewmodels: function () { return { rifleRig: rifleRig, knifeRig: knifeRig }; },
    _debugFireRifle: fireRifle,
    _debugEnsureTargets: ensureGuaranteedTargets,
    _debugGetMemory: function () { return renderer ? Object.assign({}, renderer.info.memory) : null; },
    _debugAddLoot: function (spec) { tryAddBackpack({ uid: "dbg_" + (uidSeq++), key: spec.key, label: spec.label, subLabel: spec.subLabel || spec.label, isDecoy: Boolean(spec.isDecoy), trapTip: spec.trapTip || "" }); }
  };
})();
