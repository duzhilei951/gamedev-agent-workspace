window.HZ = window.HZ || {};

// 3D 程序化写实材质 & 高清 3D 靶牌贴图工厂（零外部图片依赖）
window.HZ.Textures3D = (function () {
  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  // 1. 靶场风化混凝土地面贴图（接缝 + 颗粒 + 油渍 + 战术刻度）
  function createConcreteTexture() {
    var c = makeCanvas(512, 512);
    var g = c.getContext("2d");
    g.fillStyle = "#6c706b";
    g.fillRect(0, 0, 512, 512);

    for (var i = 0; i < 16000; i++) {
      var x = Math.random() * 512;
      var y = Math.random() * 512;
      var v = 90 + Math.floor(Math.random() * 44);
      g.fillStyle = "rgba(" + v + "," + (v + 2) + "," + (v - 2) + ",0.35)";
      g.fillRect(x, y, 2, 2);
    }

    // 混凝土伸缩缝
    g.strokeStyle = "rgba(38,42,40,0.48)";
    g.lineWidth = 3;
    g.strokeRect(2, 2, 508, 508);
    g.beginPath();
    g.moveTo(256, 0); g.lineTo(256, 512);
    g.moveTo(0, 256); g.lineTo(512, 256);
    g.stroke();

    // 柔和风化斑块
    for (var j = 0; j < 14; j++) {
      var rx = Math.random() * 512, ry = Math.random() * 512, rr = 20 + Math.random() * 60;
      var rg = g.createRadialGradient(rx, ry, 2, rx, ry, rr);
      rg.addColorStop(0, "rgba(45,48,44,0.18)");
      rg.addColorStop(1, "rgba(45,48,44,0)");
      g.fillStyle = rg;
      g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.anisotropy = 8;
    return tex;
  }

  // 2. 军工瓦楞集装箱贴图（竖向钢肋 + 编号喷涂 + 边缘磨损）
  function createContainerTexture(baseHex, darkHex, stencilText) {
    var c = makeCanvas(512, 256);
    var g = c.getContext("2d");
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 512, 256);

    // 瓦楞铁皮竖纹
    for (var x = 0; x < 512; x += 24) {
      g.fillStyle = "rgba(0,0,0,0.22)";
      g.fillRect(x, 18, 7, 220);
      g.fillStyle = "rgba(255,255,255,0.10)";
      g.fillRect(x + 7, 18, 5, 220);
    }

    // 上下钢框横梁
    g.fillStyle = darkHex;
    g.fillRect(0, 0, 512, 22);
    g.fillRect(0, 234, 512, 22);
    g.fillRect(0, 0, 18, 256);
    g.fillRect(494, 0, 18, 256);

    // 工业磨损颗粒
    for (var i = 0; i < 3200; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(30,22,16,0.14)" : "rgba(240,235,220,0.08)";
      g.fillRect(Math.random() * 512, Math.random() * 256, 3, 2);
    }

    // 喷漆军工编号与游戏主题标识
    g.fillStyle = "rgba(244, 238, 220, 0.88)";
    g.font = "bold 36px 'Microsoft YaHei', Consolas, sans-serif";
    g.fillText(stencilText || "汉字焕新 · 01", 34, 92);
    g.font = "bold 20px 'Microsoft YaHei', Consolas, sans-serif";
    g.fillStyle = "rgba(245, 184, 61, 0.90)";
    g.fillText("汉字焕新 2026 // TACTICAL RANGE", 34, 130);

    // 右下黄黑警戒斜条
    g.save();
    g.beginPath();
    g.rect(368, 198, 112, 24);
    g.clip();
    g.fillStyle = "#e0a224";
    g.fillRect(368, 198, 112, 24);
    g.fillStyle = "#1a1e22";
    for (var s = -20; s < 140; s += 20) {
      g.beginPath();
      g.moveTo(368 + s, 198); g.lineTo(378 + s, 198);
      g.lineTo(364 + s, 222); g.lineTo(354 + s, 222);
      g.fill();
    }
    g.restore();

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // 3. 混凝土防爆墙 / 掩体贴图（含顶部黄黑警示条）
  function createBarrierTexture() {
    var c = makeCanvas(256, 128);
    var g = c.getContext("2d");
    g.fillStyle = "#8a8d86";
    g.fillRect(0, 0, 256, 128);
    for (var i = 0; i < 2400; i++) {
      var v = 110 + Math.floor(Math.random() * 45);
      g.fillStyle = "rgba(" + v + "," + v + "," + (v - 4) + ",0.35)";
      g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
    }
    g.save();
    g.beginPath(); g.rect(0, 0, 256, 22); g.clip();
    g.fillStyle = "#d99d26"; g.fillRect(0, 0, 256, 22);
    g.fillStyle = "#222629";
    for (var s = -24; s < 280; s += 24) {
      g.beginPath();
      g.moveTo(s, 0); g.lineTo(s + 12, 0); g.lineTo(s - 2, 22); g.lineTo(s - 14, 22);
      g.fill();
    }
    g.restore();
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // 4. 撤离点停机坪地面贴图
  function createExtractPadTexture() {
    var c = makeCanvas(512, 512);
    var g = c.getContext("2d");
    g.clearRect(0, 0, 512, 512);

    var rg = g.createRadialGradient(256, 256, 40, 256, 256, 245);
    rg.addColorStop(0, "rgba(36, 224, 138, 0.30)");
    rg.addColorStop(0.75, "rgba(36, 224, 138, 0.14)");
    rg.addColorStop(1, "rgba(36, 224, 138, 0)");
    g.fillStyle = rg;
    g.beginPath(); g.arc(256, 256, 245, 0, Math.PI * 2); g.fill();

    g.strokeStyle = "#24e08a";
    g.lineWidth = 10;
    g.beginPath(); g.arc(256, 256, 220, 0, Math.PI * 2); g.stroke();

    g.setLineDash([22, 16]);
    g.lineWidth = 5;
    g.strokeStyle = "rgba(245, 255, 248, 0.82)";
    g.beginPath(); g.arc(256, 256, 185, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);

    g.fillStyle = "#e8fff3";
    g.font = "bold 46px 'Microsoft YaHei', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("撤离组字大本营", 256, 224);
    g.font = "bold 26px Consolas, 'Microsoft YaHei', sans-serif";
    g.fillStyle = "#24e08a";
    g.fillText("SPAWN & EXTRACTION ZONE", 256, 286);
    g.font = "bold 22px 'Microsoft YaHei', sans-serif";
    g.fillStyle = "#f5b83d";
    g.fillText("满载偏旁 · 冲回绿烟拼字", 256, 336);

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  // 5. 高清 3D 钢制战术靶牌正面贴图（512×512，远距离也能一眼看清偏旁/笔画！）
  function createTargetFaceTexture(mode, spec) {
    var c = makeCanvas(512, 512);
    var g = c.getContext("2d");

    // 钢制外框
    g.fillStyle = "#2b343e";
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = spec.shielded ? "#32d6ff" : "#d99d26";
    g.lineWidth = 14;
    g.strokeRect(10, 10, 492, 492);

    // 顶部军工标牌条
    g.fillStyle = "#1c232b";
    g.fillRect(24, 24, 464, 54);
    g.fillStyle = spec.shielded ? "#32d6ff" : "#f5b83d";
    g.font = "bold 24px Consolas, 'Microsoft YaHei', sans-serif";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(spec.shielded ? "ARMOR TARGET // 刀斩破盾" : "TACTICAL TARGET // 偏旁靶", 40, 52);

    // 高对比暖宣纸白靶面（防深色背景难看清细微点画）
    g.fillStyle = "#f7f1e3";
    g.fillRect(32, 92, 448, 388);

    // 淡灰靶场同心瞄准环 + 十字参考线
    g.strokeStyle = "rgba(40,52,64,0.11)";
    g.lineWidth = 3;
    g.beginPath(); g.arc(256, 286, 165, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(256, 286, 105, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(256, 108); g.lineTo(256, 462);
    g.moveTo(52, 286); g.lineTo(460, 286);
    g.stroke();

    // 四个角铆钉
    [[48, 108], [464, 108], [48, 464], [464, 464]].forEach(function (pt) {
      g.fillStyle = "#5b646e";
      g.beginPath(); g.arc(pt[0], pt[1], 7, 0, Math.PI * 2); g.fill();
    });

    if (mode === "stroke" && HZ.DATA.strokes.stroke_catalog[spec.key]) {
      var st = HZ.DATA.strokes.stroke_catalog[spec.key];
      g.save();
      g.translate(106, 118);
      g.scale(4.7, 4.7);
      var p2d = new Path2D(st.svg_path);
      g.strokeStyle = "#141c24";
      g.lineWidth = 6.2;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.stroke(p2d);
      g.restore();

      g.fillStyle = "#26323e";
      g.font = "bold 54px 'Microsoft YaHei', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(st.name, 256, 434);
    } else {
      // 超大楷体偏旁字形（极清晰分辨 衤 vs 礻、刀 vs 力）
      g.fillStyle = "#121921";
      g.font = "bold 285px 'KaiTi', 'STKaiti', '楷体', 'Microsoft YaHei', serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(spec.label, 256, 294);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return { texture: tex, canvas: c };
  }

  // 在靶牌正面动态打出一个弹孔痕迹
  function stampBulletHole(canvas, tex, uv) {
    var g = canvas.getContext("2d");
    var x = uv ? uv.x * 512 : 140 + Math.random() * 230;
    var y = uv ? (1 - uv.y) * 512 : 160 + Math.random() * 220;
    g.fillStyle = "rgba(255, 165, 50, 0.45)";
    g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1c1f22";
    g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#7a828a";
    g.lineWidth = 2;
    g.stroke();
    tex.needsUpdate = true;
  }

  // 6. 大本营龙门架原创主招牌（双面立在出生/撤离基地正上方，录屏天然带署名！）
  function createBaseArchTexture() {
    var c = makeCanvas(1024, 240);
    var g = c.getContext("2d");
    g.fillStyle = "#141f29";
    g.fillRect(0, 0, 1024, 240);
    g.strokeStyle = "#24e08a";
    g.lineWidth = 10;
    g.strokeRect(8, 8, 1008, 224);

    // 顶部黄黑警示条
    g.save();
    g.beginPath(); g.rect(14, 14, 996, 22); g.clip();
    g.fillStyle = "#e5a627"; g.fillRect(14, 14, 996, 22);
    g.fillStyle = "#181e24";
    for (var s = -20; s < 1040; s += 28) {
      g.beginPath();
      g.moveTo(s, 14); g.lineTo(s + 14, 14); g.lineTo(s, 36); g.lineTo(s - 14, 36);
      g.fill();
    }
    g.restore();

    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#24e08a";
    g.font = "bold 26px Consolas, 'Microsoft YaHei', sans-serif";
    g.fillText("SPAWN & EXTRACTION // 出生点 · 撤离组字区", 512, 70);

    g.fillStyle = "#fff8e6";
    g.font = "bold 50px 'Microsoft YaHei', sans-serif";
    g.fillText("汉字焕新 · 代号：造字突围 3D", 512, 138);

    g.fillStyle = "#f5b83d";
    g.font = "bold 24px 'Microsoft YaHei', Consolas, sans-serif";
    g.fillText("3D 第一人称汉字战术靶场 // 2026", 512, 198);

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  // 7. 枪身侧小军工铭牌（低调精工刻字：体验官01）
  function createGunTagTexture() {
    var c = makeCanvas(256, 64);
    var g = c.getContext("2d");
    g.fillStyle = "#1a222b";
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = "rgba(245, 184, 61, 0.85)";
    g.lineWidth = 3;
    g.strokeRect(4, 4, 248, 56);
    g.fillStyle = "#f5b83d";
    g.font = "bold 26px 'Microsoft YaHei', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("体验官01 · 军工", 128, 34);
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // 8. 柔和烟雾粒子贴图（绿色撤离信号烟 + 枪口硝烟）
  function createSmokeTexture(rgbStr) {
    var c = makeCanvas(128, 128);
    var g = c.getContext("2d");
    var rg = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    rg.addColorStop(0, "rgba(" + rgbStr + ", 0.85)");
    rg.addColorStop(0.45, "rgba(" + rgbStr + ", 0.45)");
    rg.addColorStop(1, "rgba(" + rgbStr + ", 0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  return {
    createConcreteTexture: createConcreteTexture,
    createContainerTexture: createContainerTexture,
    createBarrierTexture: createBarrierTexture,
    createExtractPadTexture: createExtractPadTexture,
    createTargetFaceTexture: createTargetFaceTexture,
    stampBulletHole: stampBulletHole,
    createBaseArchTexture: createBaseArchTexture,
    createGunTagTexture: createGunTagTexture,
    createSmokeTexture: createSmokeTexture
  };
})();
