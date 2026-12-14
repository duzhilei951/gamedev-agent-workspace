window.HZ = window.HZ || {};

// =========================================================================
// 田字格手写确认引擎（v1.3.1：2遍分步 描红+自主写 / 1遍速通 + 离线防乱划校验）
// 支持 iPad Apple Pencil / 手指触控 + PC 鼠标，零外链 CDN
// =========================================================================
window.HZ.Handwrite = (function () {
  // 笔画数唯一真源：window.HZ.STROKE_COUNTS（由 data/stroke_counts.json 生成，勿在此硬编码）
  function strokeCountOf(ch) {
    var tbl = window.HZ.STROKE_COUNTS || {};
    return typeof tbl[ch] === "number" ? tbl[ch] : 6;
  }

  var LOGICAL_SIZE = 300;
  var EVAL_SIZE = 150;
  var FONT_STACK = "'KaiTi', 'STKaiti', '楷体', 'Songti SC', 'Microsoft YaHei', serif";

  var activeTarget = null;
  var totalPasses = 2;
  var currentPass = 1;       // 1-indexed
  var blindMode = false;
  var callbacks = {};

  var canvas = null;
  var ctx = null;
  var dpr = 1;
  var drawing = false;
  var activePointerId = null;
  var strokes = [];          // [ [ {x, y}, ... ], ... ] in LOGICAL_SIZE coords
  var currentStroke = null;
  var advanceTimerId = null;
  var tickTimerId = null;
  var openStartMs = 0;
  var bound = false;

  function $(id) { return document.getElementById(id); }

  function bindOnce() {
    if (bound) return;
    canvas = $("hw-canvas");
    if (!canvas) return;
    bound = true;

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);

    $("hw-btn-undo").onclick = function () {
      if (!strokes.length) return;
      strokes.pop();
      redrawCanvas();
      setHint("已撤销上一笔，继续书写～", "info");
    };

    $("hw-btn-clear").onclick = function () {
      strokes = [];
      redrawCanvas();
      setHint("已清空田字格，请重新书写「" + (activeTarget ? activeTarget.char : "") + "」", "info");
    };

    $("hw-btn-speak").onclick = function () {
      if (activeTarget) {
        HZ.Audio.speakChar(activeTarget.char + "，" + (activeTarget.meaning || ""));
      }
    };

    $("hw-btn-submit").onclick = function () {
      submitCurrentPass();
    };

    $("hw-btn-later").onclick = function () {
      close(false);
      if (callbacks.onDefer) callbacks.onDefer(currentPass - 1);
    };
  }

  function open(targetObj, opts, cb) {
    bindOnce();
    activeTarget = targetObj;
    totalPasses = (opts && opts.writeCount === 1) ? 1 : 2;
    var doneSoFar = (opts && typeof opts.donePasses === "number") ? opts.donePasses : 0;
    currentPass = Math.min(totalPasses, Math.max(1, doneSoFar + 1));
    blindMode = Boolean(opts && opts.blindMode);
    callbacks = cb || {};
    strokes = [];
    currentStroke = null;
    drawing = false;
    activePointerId = null;

    if (advanceTimerId) { clearTimeout(advanceTimerId); advanceTimerId = null; }

    // 初始化高清 Canvas
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_SIZE * dpr;
    canvas.height = LOGICAL_SIZE * dpr;
    ctx = canvas.getContext("2d");

    $("hw-char-title").textContent = "「" + targetObj.char + "」";
    $("hw-char-pinyin").textContent = targetObj.pinyin + " · 共 " + strokeCountOf(targetObj.char) + " 笔";
    $("hw-char-meaning").textContent = targetObj.meaning || "";
    $("hw-seal-flash").classList.add("hidden");

    updatePassUI();
    redrawCanvas();

    $("hw-modal").classList.remove("hidden");
    HZ.Audio.speakChar(targetObj.char);

    openStartMs = performance.now();
    if (tickTimerId) clearInterval(tickTimerId);
    $("hw-live-timer").textContent = "0.0s";
    tickTimerId = setInterval(function () {
      var sec = (performance.now() - openStartMs) / 1000;
      $("hw-live-timer").textContent = sec.toFixed(1) + "s";
    }, 100);
  }

  function close(silent) {
    if (advanceTimerId) { clearTimeout(advanceTimerId); advanceTimerId = null; }
    if (tickTimerId) { clearInterval(tickTimerId); tickTimerId = null; }
    drawing = false;
    activePointerId = null;
    var modal = $("hw-modal");
    if (modal) modal.classList.add("hidden");
    if (!silent && openStartMs > 0 && callbacks.onWriteElapsed) {
      var spent = (performance.now() - openStartMs) / 1000;
      openStartMs = 0;
      callbacks.onWriteElapsed(spent);
    } else {
      openStartMs = 0;
    }
  }

  function updatePassUI() {
    var stepsEl = $("hw-pass-steps");
    stepsEl.innerHTML = "";
    for (var i = 1; i <= totalPasses; i++) {
      var pill = document.createElement("span");
      var cls = "hw-step-pill";
      if (i < currentPass) cls += " done";
      else if (i === currentPass) cls += " active";
      pill.className = cls;
      if (totalPasses === 2) {
        pill.textContent = i === 1 ? (i < currentPass ? "✓ 第1遍·描红" : "① 第1遍·描红定结构") : "② 第2遍·自主写确认";
      } else {
        pill.textContent = "① 独立手写确认";
      }
      stepsEl.appendChild(pill);
    }

    var isTracePass = (totalPasses === 2 && currentPass === 1);
    if (isTracePass) {
      setHint("第 1 遍：沿着红色描红字形，在田字格里认真写一遍「" + activeTarget.char + "」！", "info");
    } else if (totalPasses === 2) {
      setHint(blindMode
        ? "第 2 遍（盲打空白格）：凭记忆独立把「" + activeTarget.char + "」工整写出来！"
        : "第 2 遍：现在底影变淡啦，独立写出工整的「" + activeTarget.char + "」完成确认！", "info");
    } else {
      setHint("在田字格里把「" + activeTarget.char + "」工整写 1 遍即可完成确认！", "info");
    }

    $("hw-btn-submit").textContent = "✅ 确认提交（第 " + currentPass + "/" + totalPasses + " 遍）";
    $("hw-btn-submit").disabled = false;
  }

  function setHint(msg, type) {
    var el = $("hw-hint");
    if (!el) return;
    el.textContent = msg;
    el.className = "hw-hint" + (type === "error" ? " error" : (type === "success" ? " success" : ""));
  }

  function getCanvasPoint(e) {
    var rect = canvas.getBoundingClientRect();
    var x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_SIZE;
    var y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_SIZE;
    return {
      x: Math.max(2, Math.min(LOGICAL_SIZE - 2, x)),
      y: Math.max(2, Math.min(LOGICAL_SIZE - 2, y))
    };
  }

  function onPointerDown(e) {
    if (!activeTarget || advanceTimerId) return;
    e.preventDefault();
    if (activePointerId !== null) return;
    HZ.Audio.unlock();
    activePointerId = e.pointerId;
    drawing = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    var pt = getCanvasPoint(e);
    currentStroke = [pt];
    strokes.push(currentStroke);
    redrawCanvas();
  }

  function onPointerMove(e) {
    if (!drawing || e.pointerId !== activePointerId || !currentStroke) return;
    e.preventDefault();
    var pt = getCanvasPoint(e);
    var prev = currentStroke[currentStroke.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 2.2) {
      currentStroke.push(pt);
      redrawCanvas();
    }
  }

  function onPointerUp(e) {
    if (e.pointerId !== activePointerId) return;
    drawing = false;
    activePointerId = null;
    currentStroke = null;
  }

  function drawTianzigeAndGuide(g, size, char, guideAlpha) {
    // 暖宣纸底色
    g.fillStyle = "#fbf5e6";
    g.fillRect(0, 0, size, size);

    // 红色米字格 / 田字格参考线
    g.save();
    g.strokeStyle = "rgba(206, 72, 66, 0.28)";
    g.lineWidth = 1.5;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(size / 2, 6); g.lineTo(size / 2, size - 6);
    g.moveTo(6, size / 2); g.lineTo(size - 6, size / 2);
    g.stroke();

    g.strokeStyle = "rgba(206, 72, 66, 0.13)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(6, 6); g.lineTo(size - 6, size - 6);
    g.moveTo(size - 6, 6); g.lineTo(6, size - 6);
    g.stroke();
    g.restore();

    // 描红 / 淡影楷体底字
    if (guideAlpha > 0.005 && char) {
      g.save();
      g.fillStyle = "rgba(198, 56, 56, " + guideAlpha + ")";
      g.font = "700 " + Math.round(size * 0.74) + "px " + FONT_STACK;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(char, size / 2, size * 0.53);
      g.restore();
    }
  }

  function drawUserStrokes(g, scale, strokeList, lineW, color) {
    g.save();
    g.strokeStyle = color || "#15202b";
    g.fillStyle = color || "#15202b";
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = lineW;

    strokeList.forEach(function (pts) {
      if (!pts.length) return;
      if (pts.length === 1) {
        g.beginPath();
        g.arc(pts[0].x * scale, pts[0].y * scale, lineW * 0.52, 0, Math.PI * 2);
        g.fill();
        return;
      }
      g.beginPath();
      g.moveTo(pts[0].x * scale, pts[0].y * scale);
      for (var i = 1; i < pts.length; i++) {
        var midX = ((pts[i - 1].x + pts[i].x) * 0.5) * scale;
        var midY = ((pts[i - 1].y + pts[i].y) * 0.5) * scale;
        g.quadraticCurveTo(pts[i - 1].x * scale, pts[i - 1].y * scale, midX, midY);
      }
      var last = pts[pts.length - 1];
      g.lineTo(last.x * scale, last.y * scale);
      g.stroke();
    });
    g.restore();
  }

  function redrawCanvas() {
    if (!ctx || !activeTarget) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var guideAlpha = 0.28;
    if (totalPasses === 2) {
      if (currentPass === 1) guideAlpha = 0.30;
      else guideAlpha = blindMode ? 0.0 : 0.09;
    } else {
      guideAlpha = blindMode ? 0.0 : 0.16;
    }

    drawTianzigeAndGuide(ctx, LOGICAL_SIZE, activeTarget.char, guideAlpha);
    drawUserStrokes(ctx, 1, strokes, 11.5, "#15202b");
    ctx.restore();
  }

  // =========================================================================
  // 温和防乱划离线校验：字形骨架覆盖 + 容差带精准度 + 防涂黑 + 最低笔数
  // =========================================================================
  function countValidStrokes(strokeList) {
    var n = 0;
    strokeList.forEach(function (pts) {
      if (!pts.length) return;
      var len = 0;
      for (var i = 1; i < pts.length; i++) {
        len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      }
      if (len >= 5 || pts.length === 1) n++;
    });
    return n;
  }

  // 统计用户笔画的方向分布：汉字笔画以「从左上到右下 / 从上到下」为主，
  // 逆向（从右下往左上、从下往上）成规模出现时，几乎可以断定是在乱画或倒着写。
  function measureDirectionStats(strokeList) {
    var total = 0, reverse = 0;
    strokeList.forEach(function (pts) {
      if (pts.length < 2) return;
      var a = pts[0], b = pts[pts.length - 1];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.hypot(dx, dy);
      if (len < 12) return;               // 太短的笔画（如点）不判方向
      total++;
      // 明显逆向：整体向上（dy<-len*0.6）或整体向左上（dx<0 且 dy<0 且两者都占相当比例）
      if (dy < -len * 0.6 || (dx < -len * 0.6 && dy < 0)) reverse++;
    });
    return { directional: total, reverse: reverse };
  }

  // 四象限墨迹分布：把田字格按参考字质心切成 4 块，比较用户墨迹与参考字的分布比例。
  // 「三道横线」「一个大十字」这类糊弄写法覆盖率能过关，但墨迹分布必然与真字严重不符。
  function quadrantDistribution(dataA, dataB, S, cx, cy) {
    var qa = [0, 0, 0, 0], qb = [0, 0, 0, 0];
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var i = (y * S + x) * 4 + 3;
        var q = (y < cy ? 0 : 2) + (x < cx ? 0 : 1);
        if (dataA[i] > 40) qa[q]++;
        if (dataB[i] > 40) qb[q]++;
      }
    }
    var sa = qa.reduce(function (s, v) { return s + v; }, 0);
    var sb = qb.reduce(function (s, v) { return s + v; }, 0);
    if (!sa || !sb) return { diff: 1, qa: qa, qb: qb };
    var diff = 0;
    for (var k = 0; k < 4; k++) diff += Math.abs(qa[k] / sa - qb[k] / sb);
    return { diff: diff / 2, qa: qa, qb: qb };   // 0=完全一致 1=完全不同
  }

  function evaluateHandwriting(char, strokeList, allowCenterShift) {
    var stdStrokes = strokeCountOf(char);
    // 笔数下限：常规字（≤9笔）允许少 1 笔（如「初」7→6、「礼」5→4）；
    // ≥10 笔复杂字（如「晴」12→9、「清」11→8）放宽至 78%，照顾一年级触屏偶发连笔，同时仍稳拦糊弄写法。
    var minStrokes = stdStrokes >= 10
      ? Math.max(2, Math.floor(stdStrokes * 0.78))
      : Math.max(2, stdStrokes - Math.max(1, Math.floor(stdStrokes * 0.15)));
    var maxStrokes = stdStrokes + Math.max(2, Math.ceil(stdStrokes * 0.35));
    var validStrokeCount = countValidStrokes(strokeList);

    if (validStrokeCount < minStrokes) {
      return {
        ok: false,
        reason: "strokes",
        msg: "笔数太少啦！「" + char + "」要写 " + stdStrokes + " 笔，请一笔一画写完整（至少 " + minStrokes + " 笔，当前 " + validStrokeCount + " 笔）",
        metrics: { validStrokeCount: validStrokeCount, minStrokes: minStrokes, stdStrokes: stdStrokes }
      };
    }

    if (validStrokeCount > maxStrokes) {
      return {
        ok: false,
        reason: "toomany",
        msg: "笔数太多啦！「" + char + "」只有 " + stdStrokes + " 笔，当前写了 " + validStrokeCount + " 笔，请点「清空重写」一笔一画来写～",
        metrics: { validStrokeCount: validStrokeCount, maxStrokes: maxStrokes, stdStrokes: stdStrokes }
      };
    }

    // 笔画方向检查：拦截倒着写 / 逆向乱画
    var dirStats = measureDirectionStats(strokeList);
    var reverseRatio = dirStats.directional > 0 ? dirStats.reverse / dirStats.directional : 0;
    if (dirStats.directional >= 3 && reverseRatio > 0.5) {
      return {
        ok: false,
        reason: "reversed",
        msg: "笔画方向不对哦！汉字要从上往下、从左往右写，请点「清空重写」按顺序再写一遍「" + char + "」～",
        metrics: { validStrokeCount: validStrokeCount, reverseRatio: Number(reverseRatio.toFixed(2)), directional: dirStats.directional }
      };
    }

    var S = EVAL_SIZE;
    var scale = S / LOGICAL_SIZE;

    // 1. 生成标准楷体核心掩码 (refCore) 与宽容度外扩光环 (refHalo)
    var refCoreC = document.createElement("canvas");
    refCoreC.width = S; refCoreC.height = S;
    var rcg = refCoreC.getContext("2d");
    rcg.fillStyle = "#000";
    rcg.font = "700 " + Math.round(S * 0.74) + "px " + FONT_STACK;
    rcg.textAlign = "center";
    rcg.textBaseline = "middle";
    rcg.fillText(char, S / 2, S * 0.53);
    var refCoreData = rcg.getImageData(0, 0, S, S).data;

    var refHaloC = document.createElement("canvas");
    refHaloC.width = S; refHaloC.height = S;
    var rhg = refHaloC.getContext("2d");
    rhg.fillStyle = "#000";
    rhg.strokeStyle = "#000";
    rhg.lineJoin = "round";
    rhg.lineCap = "round";
    rhg.lineWidth = 22;
    rhg.font = "700 " + Math.round(S * 0.74) + "px " + FONT_STACK;
    rhg.textAlign = "center";
    rhg.textBaseline = "middle";
    rhg.strokeText(char, S / 2, S * 0.53);
    rhg.fillText(char, S / 2, S * 0.53);
    var refHaloData = rhg.getImageData(0, 0, S, S).data;

    // 计算参考字质心（用于第 2 遍自主写时允许适度平移偏移）
    var refSumX = 0, refSumY = 0, refCoreCount = 0;
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        if (refCoreData[(y * S + x) * 4 + 3] > 40) {
          refSumX += x; refSumY += y; refCoreCount++;
        }
      }
    }
    var refCx = refCoreCount ? refSumX / refCoreCount : S / 2;
    var refCy = refCoreCount ? refSumY / refCoreCount : S / 2;

    // 2. 渲染用户原始墨迹，计算质心与总占比
    var userRawC = document.createElement("canvas");
    userRawC.width = S; userRawC.height = S;
    var urg = userRawC.getContext("2d");
    drawUserStrokes(urg, scale, strokeList, 6, "#000");
    var userRawData = urg.getImageData(0, 0, S, S).data;

    var uSumX = 0, uSumY = 0, uRawCount = 0;
    for (var uy = 0; uy < S; uy++) {
      for (var ux = 0; ux < S; ux++) {
        if (userRawData[(uy * S + ux) * 4 + 3] > 40) {
          uSumX += ux; uSumY += uy; uRawCount++;
        }
      }
    }

    var inkFillRatio = uRawCount / (S * S);
    if (inkFillRatio > 0.36) {
      return {
        ok: false,
        reason: "scribble",
        msg: "涂得太满啦！请点「清空重写」，一笔一画工整写出「" + char + "」哦～",
        metrics: { validStrokeCount: validStrokeCount, inkFillRatio: Number(inkFillRatio.toFixed(3)) }
      };
    }

    // 始终做质心对齐（最多 ±24px）：孩子写字普遍偏离格心，不对齐会把「写对了但略偏」误判成结构错误。
    // 实测：真实 7 笔未对齐象限差 0.27（会被误拦），对齐后 0.06；偏移 (10,8) 对齐后 0.09。
    var shiftX = 0, shiftY = 0;
    if (uRawCount > 20) {
      var rawDx = refCx - (uSumX / uRawCount);
      var rawDy = refCy - (uSumY / uRawCount);
      var maxShift = allowCenterShift ? 24 : 18;
      shiftX = Math.max(-maxShift, Math.min(maxShift, Math.round(rawDx)));
      shiftY = Math.max(-maxShift, Math.min(maxShift, Math.round(rawDy)));
    }

    // 3. 渲染带容差加粗的用户墨迹用于覆盖率评估，以及平移后的原始墨迹用于精准度评估
    var userDilC = document.createElement("canvas");
    userDilC.width = S; userDilC.height = S;
    var udg = userDilC.getContext("2d");
    udg.translate(shiftX, shiftY);
    drawUserStrokes(udg, scale, strokeList, 20, "#000");
    var userDilData = udg.getImageData(0, 0, S, S).data;

    var userShiftC = document.createElement("canvas");
    userShiftC.width = S; userShiftC.height = S;
    var usg = userShiftC.getContext("2d");
    usg.translate(shiftX, shiftY);
    drawUserStrokes(usg, scale, strokeList, 6, "#000");
    var userShiftData = usg.getImageData(0, 0, S, S).data;

    var coveredCore = 0;
    var userInHalo = 0;
    var userShiftedTotal = 0;
    for (var i = 0; i < S * S; i++) {
      var aIdx = i * 4 + 3;
      if (refCoreData[aIdx] > 40 && userDilData[aIdx] > 40) coveredCore++;
      if (userShiftData[aIdx] > 40) {
        userShiftedTotal++;
        if (refHaloData[aIdx] > 40) userInHalo++;
      }
    }

    var coverage = refCoreCount > 0 ? coveredCore / refCoreCount : 1;
    var precision = userShiftedTotal > 0 ? userInHalo / userShiftedTotal : 0;

    // 4. 四象限墨迹分布比对（拦截「三道横线」「大十字」这类覆盖率能骗过、但结构完全不对的写法）
    var quad = quadrantDistribution(refCoreData, userShiftData, S, refCx, refCy);

    var minCov = allowCenterShift ? 0.42 : 0.48;
    var minPrec = allowCenterShift ? 0.45 : 0.50;
    // 象限差阈值：真实书写对齐后 0.05~0.09，镜像 0.07、少写 2 笔 0.11、上下颠倒 0.19。
    // 「三道横线/大十字」象限差同样很低（0.05），但它们已被上面的笔数检查拦住，不会走到这里。
    var maxQuadDiff = 0.14;

    var baseMetrics = {
      validStrokeCount: validStrokeCount,
      stdStrokes: stdStrokes,
      coverage: Number(coverage.toFixed(2)),
      precision: Number(precision.toFixed(2)),
      inkFillRatio: Number(inkFillRatio.toFixed(3)),
      quadDiff: Number(quad.diff.toFixed(2)),
      reverseRatio: Number(reverseRatio.toFixed(2))
    };

    if (coverage < minCov) {
      return {
        ok: false,
        reason: "incomplete",
        msg: "还有笔画没写全哦！对照田字格把「" + char + "」补写完整再提交吧～",
        metrics: baseMetrics
      };
    }

    if (precision < minPrec) {
      return {
        ok: false,
        reason: "offshape",
        msg: "字形偏出格啦！对照「" + char + "」的结构，点「清空重写」再认真写一遍吧～",
        metrics: baseMetrics
      };
    }

    if (quad.diff > maxQuadDiff) {
      return {
        ok: false,
        reason: "structure",
        msg: "字的结构不对哦！田字格四个区域的笔画分布和「" + char + "」差得太多，请点「清空重写」照着结构再写一遍～",
        metrics: baseMetrics
      };
    }

    return { ok: true, metrics: baseMetrics };
  }

  function submitCurrentPass() {
    if (!activeTarget || advanceTimerId) return;
    var allowShift = !(totalPasses === 2 && currentPass === 1);
    var res = evaluateHandwriting(activeTarget.char, strokes, allowShift);
    if (!res.ok) {
      HZ.Audio.playAlarm();
      setHint("⚠️ " + res.msg, "error");
      return res;
    }

    // 通过当前遍！
    $("hw-btn-submit").disabled = true;
    var seal = $("hw-seal-flash");
    var isFinalPass = currentPass >= totalPasses;

    if (isFinalPass) {
      HZ.Audio.playCharComplete();
      HZ.Audio.speakChar(activeTarget.char + "，写得真棒！");
      seal.textContent = "✓ 确认完成！";
      seal.classList.remove("hidden");
      setHint("✨ 太棒了！「" + activeTarget.char + "」已完成 " + totalPasses + "/" + totalPasses + " 遍手写确认！", "success");

      var finishedTarget = activeTarget;
      advanceTimerId = setTimeout(function () {
        advanceTimerId = null;
        close(false);
        if (callbacks.onConfirmed) callbacks.onConfirmed(finishedTarget);
      }, 650);
    } else {
      HZ.Audio.playStampOk();
      seal.textContent = "✓ 第 1 遍过关！";
      seal.classList.remove("hidden");
      setHint("👍 第 1 遍描红很工整！马上进入第 2 遍自主书写…", "success");
      if (callbacks.onPassDone) callbacks.onPassDone(activeTarget, currentPass);

      advanceTimerId = setTimeout(function () {
        advanceTimerId = null;
        seal.classList.add("hidden");
        currentPass += 1;
        strokes = [];
        currentStroke = null;
        updatePassUI();
        redrawCanvas();
      }, 620);
    }
    return res;
  }

  // 供自动化测试注入规范笔画或涂黑笔画验证防乱划引擎
  function _debugSetStrokes(list) {
    strokes = list || [];
    redrawCanvas();
  }

  function _debugTraceFromGuide() {
    if (!activeTarget) return;
    // 在参考字轮廓上沿多条笔画采样真实点列（模拟工整手写）
    var S = LOGICAL_SIZE;
    var tmp = document.createElement("canvas");
    tmp.width = S; tmp.height = S;
    var tg = tmp.getContext("2d");
    tg.fillStyle = "#000";
    tg.font = "700 " + Math.round(S * 0.74) + "px " + FONT_STACK;
    tg.textAlign = "center";
    tg.textBaseline = "middle";
    tg.fillText(activeTarget.char, S / 2, S * 0.53);
    var d = tg.getImageData(0, 0, S, S).data;
    var sampled = [];
    for (var y = 24; y < S - 24; y += 16) {
      var seg = [];
      for (var x = 24; x < S - 24; x += 4) {
        if (d[(y * S + x) * 4 + 3] > 40) {
          seg.push({ x: x, y: y });
        } else if (seg.length >= 2) {
          sampled.push(seg);
          seg = [];
        } else {
          seg = [];
        }
      }
      if (seg.length >= 2) sampled.push(seg);
    }
    strokes = sampled;
    redrawCanvas();
  }

  return {
    open: open,
    close: close,
    evaluateHandwriting: evaluateHandwriting,
    _debugSetStrokes: _debugSetStrokes,
    _debugTraceFromGuide: _debugTraceFromGuide,
    _debugSubmit: submitCurrentPass,
    _debugGetState: function () {
      return {
        char: activeTarget ? activeTarget.char : null,
        currentPass: currentPass,
        totalPasses: totalPasses,
        strokeCount: strokes.length
      };
    }
  };
})();
