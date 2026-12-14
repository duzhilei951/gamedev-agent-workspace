window.HZ = window.HZ || {};

window.HZ.Audio = (function () {
  var ctx = null;
  var noiseBuf = null;
  var muted = false;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && !noiseBuf) {
      var len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }

  function unlock() {
    var c = ensureCtx();
    if (!c) return;
    if (c.state === "suspended") c.resume().catch(function () {});
    try {
      var b = c.createBuffer(1, 1, 22050);
      var s = c.createBufferSource();
      s.buffer = b;
      s.connect(c.destination);
      s.start(0);
    } catch (e) {}
  }

  function setMuted(v) { muted = Boolean(v); }
  function isMuted() { return muted; }

  function tone(freq0, freq1, dur, type, vol, delay) {
    if (muted) return;
    var c = ensureCtx();
    if (!c) return;
    var t = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq0, t);
    if (freq1 && freq1 !== freq0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.14, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, filterType, freq0, freq1, q, vol, delay) {
    if (muted) return;
    var c = ensureCtx();
    if (!c || !noiseBuf) return;
    var t = c.currentTime + (delay || 0);
    var src = c.createBufferSource();
    src.buffer = noiseBuf;
    var flt = c.createBiquadFilter();
    flt.type = filterType || "bandpass";
    flt.frequency.setValueAtTime(freq0 || 1200, t);
    if (freq1) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), t + dur);
    flt.Q.value = q || 1.2;
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // 写实 M4A1 步枪击发（低频枪膛冲力 + 高频气浪爆裂 + 弹壳落地微响）
  function playShoot() {
    tone(155, 38, 0.095, "triangle", 0.28);
    noise(0.085, "bandpass", 1800, 420, 0.9, 0.30);
    noise(0.16, "lowpass", 900, 180, 0.7, 0.14, 0.015);
    // 弹壳落混凝土清脆微响
    tone(3600 + Math.random() * 500, 3200, 0.035, "sine", 0.035, 0.26);
    tone(4400 + Math.random() * 400, 3900, 0.025, "sine", 0.025, 0.34);
  }

  // 真实靶场钢板命中清脆 PING / 能量护盾弹开
  function playHit(isShielded) {
    if (isShielded) {
      tone(520, 980, 0.11, "sawtooth", 0.10);
      tone(1320, 760, 0.10, "sine", 0.09, 0.02);
    } else {
      tone(1280, 1180, 0.14, "sine", 0.13);
      tone(1920, 1860, 0.11, "triangle", 0.09);
      noise(0.04, "highpass", 2400, 1200, 1.0, 0.09);
    }
  }

  // 战术刀挥砍 / 滑铲破风
  function playSlash(isSlide) {
    noise(0.20, "bandpass", 2600, 480, 1.8, 0.28);
    tone(1450, 260, 0.16, "sawtooth", 0.10);
    if (isSlide) {
      noise(0.32, "lowpass", 650, 180, 0.8, 0.22);
    }
  }

  // 切武器机械声
  function playSwitch(toKnife) {
    if (toKnife) {
      tone(2200, 3400, 0.09, "sine", 0.08);
      noise(0.07, "highpass", 3200, 1800, 1.5, 0.08);
    } else {
      tone(420, 220, 0.06, "square", 0.08);
      tone(680, 480, 0.05, "triangle", 0.07, 0.06);
    }
  }

  // 换弹三段机械咔嗒声
  function playReload() {
    tone(360, 180, 0.07, "square", 0.08, 0.05);
    tone(520, 740, 0.08, "triangle", 0.10, 0.48);
    noise(0.06, "bandpass", 1900, 900, 2.0, 0.12, 0.78);
    tone(760, 420, 0.07, "square", 0.09, 0.80);
  }

  // 靶牌击倒爆裂
  function playBreak() {
    noise(0.18, "bandpass", 950, 220, 0.8, 0.24);
    tone(660, 310, 0.16, "triangle", 0.14);
    tone(980, 1480, 0.12, "sine", 0.11, 0.05);
  }

  function playStep() {
    noise(0.045, "lowpass", 240, 90, 0.9, 0.07);
  }

  function playPickup() {
    tone(880, 1046, 0.08, "sine", 0.12);
    tone(1174, 1568, 0.11, "sine", 0.13, 0.06);
  }

  function playDrop() {
    tone(540, 260, 0.10, "triangle", 0.10);
  }

  function playSnapOk() {
    tone(660, 880, 0.08, "sine", 0.12);
    tone(990, 1320, 0.10, "sine", 0.10, 0.06);
  }

  function playStampOk() {
    tone(587.33, 880, 0.09, "triangle", 0.14);
    tone(880, 1174.66, 0.12, "sine", 0.13, 0.06);
  }

  function playCharComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
      tone(f, f * 1.01, 0.18, "triangle", 0.14, i * 0.065);
    });
  }

  function playAlarm() {
    tone(340, 300, 0.11, "sawtooth", 0.09);
    tone(320, 270, 0.12, "sawtooth", 0.09, 0.14);
  }

  function playExtractWin() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
      tone(f, f, 0.28, "triangle", 0.15, i * 0.08);
    });
  }

  function speakChar(text) {
    if (muted || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = "zh-CN";
      u.rate = 0.92;
      u.pitch = 1.04;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  return {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    playShoot: playShoot,
    playHit: playHit,
    playSlash: playSlash,
    playSwitch: playSwitch,
    playReload: playReload,
    playBreak: playBreak,
    playStep: playStep,
    playPickup: playPickup,
    playDrop: playDrop,
    playSnapOk: playSnapOk,
    playStampOk: playStampOk,
    playCharComplete: playCharComplete,
    playAlarm: playAlarm,
    playExtractWin: playExtractWin,
    speakChar: speakChar
  };
})();
