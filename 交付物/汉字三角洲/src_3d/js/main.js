window.HZ = window.HZ || {};

window.HZ.Main = (function () {
  var currentMode = "radical";
  var currentLevel = null;
  var profile = null;
  var briefTimerId = null;
  var hudTimerId = null;
  var toastTimerId = null;

  var completedTargets = new Set();
  var pendingWrite = {};        // { [char]: donePasses }
  var filledStrokeOrders = 0;
  var workbenchTotalSec = 0;    // 组字台打开期间累计耗时（含手写，算入总通关用时）
  var handwriteTotalSec = 0;    // 其中田字格手写耗时（拆项显示用）
  var assembleTotalSec = 0;     // 其中纯拼字耗时（拆项显示用 = workbench - handwrite）
  var wbOpenedAtMs = 0;
  var lastExtractSummary = null;
  var lbActiveTab = "local";

  var SEC_PER_STROKE = 1.1;   // 每笔每遍的评级宽限秒数

  // 笔画数唯一真源：window.HZ.STROKE_COUNTS（由 data/stroke_counts.json 生成）
  function strokeCountOf(ch) {
    var tbl = window.HZ.STROKE_COUNTS || {};
    if (typeof tbl[ch] === "number") return tbl[ch];
    // 兜底：笔画模式关卡自带 stroke_count
    var lv = HZ.DATA.strokes.levels.find(function (l) { return l.char === ch; });
    return lv ? lv.stroke_count : 6;
  }

  function totalStrokesOfLevel(lv) {
    if (lv.targets && lv.targets.length) {
      return lv.targets.reduce(function (sum, t) { return sum + strokeCountOf(t.char); }, 0);
    }
    return lv.stroke_count || strokeCountOf(lv.char);
  }

  function $(id) { return document.getElementById(id); }

  function showOnly(screenId) {
    ["screen-lobby", "screen-briefing", "screen-arena"].forEach(function (id) {
      $(id).classList.toggle("hidden", id !== screenId);
    });
    document.body.classList.toggle("in-arena", screenId === "screen-arena");
    if (HZ.BiliToy) {
      if (screenId === "screen-arena") HZ.BiliToy.enterArenaMode();
      else if (screenId === "screen-lobby") HZ.BiliToy.exitArenaMode();
    }
    $("screen-workbench").classList.add("hidden");
    $("screen-extracted").classList.add("hidden");
    $("modal-pause").classList.add("hidden");
  }

  function init() {
    profile = HZ.Storage.getProfile();
    HZ.Audio.setMuted(profile.muted);

    $("agent-name-input").value = profile.playerName || "体验官01";
    $("agent-name-input").addEventListener("change", function (e) {
      var val = (e.target.value || "").trim() || "体验官01";
      profile.playerName = val;
      e.target.value = val;
      HZ.Storage.saveProfile(profile);
    });

    updateToggleButtons();

    $("btn-write-toggle").onclick = function () {
      profile.writeCount = profile.writeCount === 2 ? 1 : 2;
      HZ.Storage.saveProfile(profile);
      updateToggleButtons();
    };
    $("btn-blind-toggle").onclick = function () {
      profile.blindMode = !profile.blindMode;
      HZ.Storage.saveProfile(profile);
      updateToggleButtons();
    };
    $("btn-mute-toggle").onclick = function () {
      profile.muted = !profile.muted;
      HZ.Audio.setMuted(profile.muted);
      HZ.Storage.saveProfile(profile);
      updateToggleButtons();
    };

    $("mode-btn-radical").onclick = function () { selectMode("radical"); };
    $("mode-btn-stroke").onclick = function () { selectMode("stroke"); };

    $("btn-open-lb").onclick = openLeaderboardModal;
    $("lb-close").onclick = function () { $("modal-lb").classList.add("hidden"); };
    $("btn-open-vault").onclick = openVaultModal;
    $("vault-close").onclick = function () { $("modal-vault").classList.add("hidden"); };

    $("btn-briefing-back").onclick = function () {
      clearBriefTimer();
      showOnly("screen-lobby");
      renderLobbyLevels();
    };
    $("btn-briefing-start").onclick = function () {
      HZ.Audio.unlock();
      clearBriefTimer();
      launchArena();
    };

    $("btn-toggle-touch-ui").onclick = function () {
      var hidden = $("touch-controls").classList.toggle("hidden");
      document.body.classList.toggle("touch-ui-open", !hidden);
      if (!hidden) $("lock-overlay").classList.add("hidden");
    };
    $("btn-arena-pause").onclick = function () {
      HZ.Arena.pause();
      $("modal-pause").classList.remove("hidden");
    };
    $("pause-resume").onclick = function () {
      $("modal-pause").classList.add("hidden");
      HZ.Arena.resume();
    };
    $("pause-restart").onclick = function () {
      $("modal-pause").classList.add("hidden");
      HZ.Arena.stop();
      clearHudTimer();
      launchArena();
    };
    $("pause-lobby").onclick = function () {
      $("modal-pause").classList.add("hidden");
      HZ.Arena.stop();
      clearHudTimer();
      showOnly("screen-lobby");
      renderLobbyLevels();
    };

    $("btn-open-workbench").onclick = function () {
      HZ.Arena.requestWorkbench();
    };

    $("lock-overlay").onclick = function () {
      HZ.Audio.unlock();
      var canvas = $("arena-3d-mount").querySelector("canvas");
      if (canvas && canvas.requestPointerLock) {
        try { canvas.requestPointerLock(); } catch (e) {}
      }
      $("lock-overlay").classList.add("hidden");
    };

    var recoverBtn = $("btn-context-recover");
    if (recoverBtn) {
      recoverBtn.onclick = function () {
        $("context-lost-overlay").classList.add("hidden");
        HZ.Arena.stop();
        clearHudTimer();
        launchArena();
      };
    }

    // 微信竖屏环境检测 + 一键竖屏直玩入口（彻底解决微信内转不过来卡死问题）
    var isWeChat = /MicroMessenger/i.test(navigator.userAgent || "");
    var wxTip = $("portrait-wechat-tip");
    if (wxTip && isWeChat) wxTip.classList.remove("hidden");
    var portraitBtn = $("btn-portrait-continue");
    if (portraitBtn) {
      portraitBtn.onclick = function () {
        document.body.classList.add("portrait-allowed");
        $("touch-controls").classList.remove("hidden");
        document.body.classList.add("touch-ui-open");
        $("lock-overlay").classList.add("hidden");
        HZ.Audio.unlock();
      };
    }
    var biliLandBtn = $("btn-portrait-bili-landscape");
    if (biliLandBtn) {
      biliLandBtn.onclick = function () {
        HZ.Audio.unlock();
        if (HZ.BiliToy) HZ.BiliToy.enterArenaMode();
        $("touch-controls").classList.remove("hidden");
        document.body.classList.add("touch-ui-open");
        $("lock-overlay").classList.add("hidden");
      };
    }

    $("ext-btn-lobby").onclick = function () {
      showOnly("screen-lobby");
      renderLobbyLevels();
    };
    $("ext-btn-replay").onclick = function () { openBriefing(currentLevel); };
    var posterBtn = $("ext-btn-poster");
    if (posterBtn) {
      posterBtn.onclick = function () {
        if (!lastExtractSummary || !HZ.BiliToy) return;
        posterBtn.disabled = true;
        posterBtn.textContent = "⏳ 生成中...";
        HZ.BiliToy.exportResultCard(lastExtractSummary).then(function (res) {
          posterBtn.disabled = false;
          posterBtn.textContent = "📸 战绩海报";
          var tip = $("ext-cloud-status");
          if (tip && res) {
            tip.classList.remove("hidden");
            if (res.mode === "bili_share_picture") tip.textContent = "📸 已拉起 B站分享面板，快发给好友比比手速！";
            else if (res.mode === "bili_album") tip.textContent = "📸 战绩海报已保存到系统相册！";
            else if (res.mode === "download") tip.textContent = "📸 战绩海报 PNG 已开始下载！";
          }
        });
      };
    }
    var shareBtn = $("ext-btn-share");
    if (shareBtn) {
      shareBtn.onclick = function () {
        if (!HZ.BiliToy) return;
        HZ.BiliToy.shareToy().then(function (res) {
          var tip = $("ext-cloud-status");
          if (!tip) return;
          tip.classList.remove("hidden");
          if (res && res.mode === "bili_app") tip.textContent = "📤 已打开 B站分享面板！";
          else if (res && res.mode === "clipboard") tip.textContent = "🔗 游戏链接已复制，直接发给好友即可开玩！";
          else tip.textContent = "📤 请点击浏览器或右上角菜单分享当前页面～";
        });
      };
    }

    var lbTabLocal = $("lb-tab-local");
    var lbTabBili = $("lb-tab-bili");
    if (lbTabLocal) lbTabLocal.onclick = function () { switchLeaderboardTab("local"); };
    if (lbTabBili) lbTabBili.onclick = function () { switchLeaderboardTab("bili"); };
    var lbBiliBoard = $("lb-bili-board");
    var lbBiliPeriod = $("lb-bili-period");
    var lbBiliRefresh = $("lb-bili-refresh");
    if (lbBiliBoard) lbBiliBoard.onchange = function () { renderBiliRankBoard(false); };
    if (lbBiliPeriod) lbBiliPeriod.onchange = function () { renderBiliRankBoard(false); };
    if (lbBiliRefresh) lbBiliRefresh.onclick = function () { renderBiliRankBoard(true); };

    $("ext-btn-stroke-jump").onclick = function () {
      selectMode("stroke");
      openBriefing(HZ.DATA.strokes.levels[0]);
    };
    $("ext-btn-next").onclick = function () {
      var list = getLevelList(currentMode);
      var idx = list.findIndex(function (x) { return x.id === currentLevel.id; });
      if (idx >= 0 && idx + 1 < list.length) {
        openBriefing(list[idx + 1]);
      } else {
        showOnly("screen-lobby");
        renderLobbyLevels();
      }
    };

    renderLobbyLevels();
    showOnly("screen-lobby");

    // 静默初始化 B 站 Toy SDK（仅在 B 站环境生效，离线/微信/外部站点零请求零报错）
    if (HZ.BiliToy) {
      HZ.BiliToy.init().then(function (st) {
        if (st && st.supportsContainer && biliLandBtn) {
          biliLandBtn.classList.remove("hidden");
        }
        if (st && st.ready) {
          HZ.BiliToy.syncFromCloud().then(function (syncRes) {
            if (syncRes && syncRes.merged) {
              renderLobbyLevels();
            }
          });
        }
      });
    }
  }

  function updateToggleButtons() {
    var wBtn = $("btn-write-toggle");
    if (wBtn) {
      wBtn.textContent = profile.writeCount === 1 ? "✍️ 手写1遍(速通)" : "✍️ 手写2遍(描+写)";
    }
    $("btn-blind-toggle").textContent = profile.blindMode ? "🕶 盲打冲榜 (-20%用时)" : "🧭 新兵辅助";
    $("btn-mute-toggle").textContent = profile.muted ? "🔇 音效关" : "🔊 音效开";
  }

  function getLevelList(modeName) {
    return modeName === "radical" ? HZ.DATA.radicals.levels : HZ.DATA.strokes.levels;
  }

  function selectMode(modeName) {
    currentMode = modeName;
    $("mode-btn-radical").classList.toggle("active", modeName === "radical");
    $("mode-btn-stroke").classList.toggle("active", modeName === "stroke");
    renderLobbyLevels();
  }

  function renderLobbyLevels() {
    var grid = $("levels-grid");
    grid.innerHTML = "";
    var list = getLevelList(currentMode);

    list.forEach(function (lv) {
      var recs = HZ.Storage.getRecords(lv.id);
      var best = recs.length ? recs[0].timeSec.toFixed(1) + "s (" + recs[0].rank + ")" : "未通关";
      var charsHtml = currentMode === "radical"
        ? lv.targets.map(function (t) { return '<span class="lv-char-pill">' + t.char + "</span>"; }).join("")
        : '<span class="lv-char-pill">' + lv.char + '</span><span style="font-size:12px;color:var(--text-muted);align-self:center;">共 ' + lv.stroke_count + " 笔</span>";

      var card = document.createElement("div");
      card.className = "level-card";
      card.innerHTML =
        '<div>' +
          '<div class="lv-title">' + lv.codename + "</div>" +
          '<div class="lv-sub">' + (lv.subtitle || lv.meaning) + "</div>" +
          '<div class="lv-chars">' + charsHtml + "</div>" +
        "</div>" +
        '<div>' +
          '<div class="lv-meta"><span>背包 ' + lv.backpack_slots + " 格</span><span>最快：" + best + "</span></div>" +
          '<button type="button" class="btn btn-primary" style="width:100%;margin-top:10px;">接受行动 →</button>' +
        "</div>";
      card.querySelector("button").onclick = function () {
        HZ.Audio.unlock();
        openBriefing(lv);
      };
      grid.appendChild(card);
    });
  }

  function clearBriefTimer() {
    if (briefTimerId) { clearInterval(briefTimerId); briefTimerId = null; }
  }

  function openBriefing(lv) {
    currentLevel = lv;
    showOnly("screen-briefing");
    $("brief-title").textContent = lv.codename;
    var cards = $("brief-cards");
    cards.innerHTML = "";

    if (currentMode === "radical") {
      lv.targets.forEach(function (t) {
        var c = document.createElement("div");
        c.className = "brief-char-card";
        c.innerHTML =
          '<div style="font-size:13px;color:var(--accent-cyan);">' + t.pinyin + "</div>" +
          '<div class="brief-big-char">' + t.char + "</div>" +
          '<div class="brief-parts">' + t.slots.map(function (s) {
            return '<span class="brief-part-badge">' + s.part + "</span>";
          }).join('<span style="align-self:center;color:var(--text-muted);">+</span>') + "</div>" +
          '<div style="font-size:12px;color:var(--text-muted);line-height:1.4;">' + t.meaning + "</div>";
        c.onclick = function () { HZ.Audio.speakChar(t.char + "，" + t.meaning); };
        cards.appendChild(c);
      });
    } else {
      var cat = HZ.DATA.strokes.stroke_catalog;
      var parts = Object.keys(lv.required_counts).map(function (k) {
        return '<span class="brief-part-badge" style="font-size:15px;">' + cat[k].name + "×" + lv.required_counts[k] + "</span>";
      }).join("");
      var sc = document.createElement("div");
      sc.className = "brief-char-card";
      sc.innerHTML =
        '<div style="font-size:14px;color:var(--accent-cyan);">' + lv.pinyin + " · 共 " + lv.stroke_count + " 笔</div>" +
        '<div class="brief-big-char">' + lv.char + "</div>" +
        '<div class="brief-parts">' + parts + "</div>" +
        '<div style="font-size:13px;color:var(--text-muted);margin-top:6px;">' + lv.meaning + "</div>";
      sc.onclick = function () { HZ.Audio.speakChar(lv.char + "，" + lv.meaning); };
      cards.appendChild(sc);
    }

    var sec = lv.prep_seconds || 6;
    $("brief-countdown").textContent = sec + "s";
    clearBriefTimer();
    briefTimerId = setInterval(function () {
      sec -= 1;
      $("brief-countdown").textContent = Math.max(0, sec) + "s";
      if (sec <= 0) {
        clearBriefTimer();
        launchArena();
      }
    }, 1000);
  }

  function clearHudTimer() {
    if (hudTimerId) { clearInterval(hudTimerId); hudTimerId = null; }
  }

  function formatClock(sec) {
    var m = Math.floor(sec / 60);
    var s = (sec % 60).toFixed(1);
    return (m < 10 ? "0" + m : m) + ":" + (Number(s) < 10 ? "0" + s : s);
  }

  function getLiveWorkbenchSec() {
    return workbenchTotalSec + (wbOpenedAtMs > 0 ? (performance.now() - wbOpenedAtMs) / 1000 : 0);
  }

  function syncArenaCompletedKeys() {
    if (currentMode === "radical") {
      var union = new Set(completedTargets);
      Object.keys(pendingWrite).forEach(function (ch) { union.add(ch); });
      HZ.Arena.setCompletedKeys(union);
    } else {
      HZ.Arena.setCompletedKeys(filledStrokeOrders);
    }
  }

  function launchArena() {
    completedTargets = new Set();
    pendingWrite = {};
    filledStrokeOrders = 0;
    workbenchTotalSec = 0;
    handwriteTotalSec = 0;
    assembleTotalSec = 0;
    wbOpenedAtMs = 0;
    if (HZ.Handwrite) HZ.Handwrite.close(true);
    showOnly("screen-arena");
    $("hud-level-name").textContent = currentLevel.codename;
    $("btn-open-workbench").classList.add("hidden");

    HZ.Arena.start(currentLevel, currentMode, { blindMode: profile.blindMode }, {
      onBackpackChange: function (items) {
        renderBackpackDock(items);
        renderHudMission(items);
      },
      onEnterExtractZone: function (inside) {
        $("btn-open-workbench").classList.toggle("hidden", !inside);
        if (inside) showToast("已进入绿色撤离区！按 E 或点击下方按钮打开组字台", "success");
      },
      onRequestWorkbench: function () {
        openWorkbench();
      },
      onToast: showToast
    });
    showToast("🚀 已在南侧大本营就位！向北冲入集装箱区搜打偏旁，满载后冲回绿烟处拼字并手写撤离！", "info");

    clearHudTimer();
    hudTimerId = setInterval(function () {
      var st = HZ.Arena.getStats();
      var totalSec = st.elapsedSec + getLiveWorkbenchSec();
      var txt = formatClock(totalSec);
      $("hud-timer").textContent = txt;
      var wbClock = $("wb-live-clock");
      if (wbClock) wbClock.textContent = "⏱ 总用时 " + txt;
    }, 100);
  }

  function showToast(msg, type) {
    var el = $("arena-toast");
    el.textContent = msg;
    el.className = "show" + (type === "warn" ? " warn" : (type === "success" ? " success" : ""));
    if (toastTimerId) clearTimeout(toastTimerId);
    toastTimerId = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  function renderHudMission(items) {
    var bar = $("hud-mission-bar");
    var counts = {};
    (items || []).forEach(function (it) {
      if (!it.isDecoy) counts[it.key] = (counts[it.key] || 0) + 1;
    });

    if (currentMode === "radical") {
      var used = {};
      bar.innerHTML = currentLevel.targets.map(function (t) {
        if (completedTargets.has(t.char)) {
          return '<span class="hud-target-item done">✓ ' + t.char + "</span>";
        }
        if (pendingWrite[t.char] !== undefined) {
          return '<span class="hud-target-item" style="color:var(--accent-gold);">✍️ ' + t.char + "</span>";
        }
        if (profile.blindMode) {
          return '<span class="hud-target-item">' + t.char + "</span>";
        }
        var pHtml = t.slots.map(function (s) {
          used[s.part] = (used[s.part] || 0) + 1;
          var ok = (counts[s.part] || 0) >= used[s.part];
          return '<span class="hud-part-tag' + (ok ? " collected" : "") + '">' + s.part + "</span>";
        }).join("");
        return '<span class="hud-target-item">' + t.char + pHtml + "</span>";
      }).join("");
    } else {
      var cat = HZ.DATA.strokes.stroke_catalog;
      if (completedTargets.has(currentLevel.char)) {
        bar.innerHTML = '<span class="hud-target-item done">✓ 「' + currentLevel.char + "」 拼装+手写已确认</span>";
      } else if (pendingWrite[currentLevel.char] !== undefined) {
        bar.innerHTML = '<span class="hud-target-item" style="color:var(--accent-gold);">✍️ 「' + currentLevel.char + "」 笔画齐·待手写确认</span>";
      } else {
        bar.innerHTML =
          '<span class="hud-target-item">「' + currentLevel.char + "」 " + filledStrokeOrders + "/" + currentLevel.stroke_count + " 笔</span>" +
          (profile.blindMode ? "" : Object.keys(currentLevel.required_counts).map(function (k) {
            var have = counts[k] || 0;
            var need = currentLevel.required_counts[k];
            return '<span class="hud-part-tag' + (have >= need ? " collected" : "") + '">' + cat[k].name + " " + have + "/" + need + "</span>";
          }).join(""));
      }
    }
  }

  function renderBackpackDock(items) {
    var slotsEl = $("bp-slots");
    slotsEl.innerHTML = "";
    $("bp-capacity-text").textContent = items.length + " / " + currentLevel.backpack_slots;
    for (var i = 0; i < currentLevel.backpack_slots; i++) {
      var slot = document.createElement("div");
      slot.className = "bp-slot";
      var it = items[i];
      if (it) {
        slot.classList.add("filled");
        if (currentMode === "stroke" && HZ.DATA.strokes.stroke_catalog[it.key]) {
          var st = HZ.DATA.strokes.stroke_catalog[it.key];
          slot.innerHTML =
            '<svg width="24" height="24" viewBox="0 0 64 64"><path d="' + st.svg_path + '" fill="none" stroke="#182028" stroke-width="7" stroke-linecap="round"/></svg>' +
            '<span style="font-size:10px;font-weight:700;">' + st.name + "</span>";
        } else {
          slot.innerHTML = '<span class="bp-slot-char">' + it.label + "</span>";
        }
        var dropBtn = document.createElement("button");
        dropBtn.type = "button";
        dropBtn.className = "bp-drop-btn";
        dropBtn.textContent = "×";
        (function (itemUid, idx) {
          dropBtn.onclick = function (e) {
            e.stopPropagation();
            if (HZ.Arena.dropBackpackByUid) HZ.Arena.dropBackpackByUid(itemUid);
            else HZ.Arena.dropBackpackIndex(idx);
          };
        })(it.uid, i);
        slot.appendChild(dropBtn);
      }
      slotsEl.appendChild(slot);
    }
  }

  function openWorkbench() {
    HZ.Arena.pause();
    wbOpenedAtMs = performance.now();
    $("screen-workbench").classList.remove("hidden");
    var stateRef = {
      backpack: HZ.Arena.getBackpack(),
      completedTargets: completedTargets,
      pendingWrite: pendingWrite,
      filledStrokeOrders: filledStrokeOrders,
      blindMode: profile.blindMode,
      writeCount: profile.writeCount === 1 ? 1 : 2
    };
    HZ.Workbench.open(currentLevel, currentMode, stateRef, {
      onConsumeItem: function (uid) {
        HZ.Arena.consumeBackpackItems([uid]);
      },
      onStrokeProgress: function (n) {
        filledStrokeOrders = n;
        syncArenaCompletedKeys();
      },
      onCharAssembled: function () {
        syncArenaCompletedKeys();
        renderHudMission(HZ.Arena.getBackpack());
      },
      onWriteElapsed: function (sec) {
        if (sec > 0) handwriteTotalSec += sec;
      },
      onCharCompleted: function (obj) {
        if (currentMode === "radical") {
          syncArenaCompletedKeys();
          renderHudMission(HZ.Arena.getBackpack());
        } else if (obj && obj.filledOrders) {
          filledStrokeOrders = obj.filledOrders;
          syncArenaCompletedKeys();
        }
      },
      onAllExtracted: finishExtraction,
      onReturnToArena: function () {
        if (wbOpenedAtMs > 0) {
          workbenchTotalSec += (performance.now() - wbOpenedAtMs) / 1000;
          wbOpenedAtMs = 0;
        }
        $("screen-workbench").classList.add("hidden");
        HZ.Arena.resume();
      }
    });
  }

  function finishExtraction() {
    if (wbOpenedAtMs > 0) {
      workbenchTotalSec += (performance.now() - wbOpenedAtMs) / 1000;
      wbOpenedAtMs = 0;
    }
    var st = HZ.Arena.getStats();
    HZ.Arena.stop();
    clearHudTimer();
    if (HZ.Handwrite) HZ.Handwrite.close(true);
    HZ.Audio.playExtractWin();

    var acc = st.totalPicked > 0 ? Math.min(100, Math.round((st.correctUsed / st.totalPicked) * 100)) : 100;
    var par = currentLevel.par_time_sec;
    var writeCount = profile.writeCount === 1 ? 1 : 2;
    // 手写评级宽限按「总笔数 × 遍数」给（偏旁模式与单字笔画模式统一适用）
    var writeParAllowance = Math.round(totalStrokesOfLevel(currentLevel) * writeCount * SEC_PER_STROKE);

    // 总用时 = 战斗 + 组字台整段（组字台时长内含手写，不再重复加 handwriteTotalSec）
    var totalRaw = st.elapsedSec + workbenchTotalSec;
    var rawTime = Number(totalRaw.toFixed(1));
    var combatSec = Number(st.elapsedSec.toFixed(1));
    var writeSec = Number(handwriteTotalSec.toFixed(1));
    // 由 rawTime 反推纯拼字/拼笔耗时，彻底消除三项各自四舍五入造成的 ±0.1s 账面尾差
    var assembleSec = Number(Math.max(0, rawTime - combatSec - writeSec).toFixed(1));
    assembleTotalSec = assembleSec;
    var effectiveTime = profile.blindMode ? Number((totalRaw * 0.8).toFixed(1)) : rawTime;
    var rank = (effectiveTime <= (par.S + writeParAllowance) && acc >= 80) ? "S" : (effectiveTime <= (par.A + Math.round(writeParAllowance * 1.4)) ? "A" : "B");

    HZ.Storage.addRecord(currentLevel.id, {
      playerName: profile.playerName || "体验官01",
      timeSec: effectiveTime,
      rawTimeSec: rawTime,
      combatSec: combatSec,
      writeSec: writeSec,
      assembleSec: assembleSec,
      writeCount: writeCount,
      rank: rank,
      accuracy: acc,
      slashKills: st.slashKills,
      blindMode: Boolean(profile.blindMode),
      date: new Date().toISOString().slice(0, 10)
    });

    var vaultBeforeCount = Object.keys(HZ.Storage.getVault()).length;
    var lootChars = [];
    if (currentMode === "radical") {
      HZ.Storage.unlockVaultChars(currentLevel.targets);
      currentLevel.targets.forEach(function (t) { lootChars.push(t.char); });
    } else {
      HZ.Storage.unlockVaultChars([{ char: currentLevel.char, pinyin: currentLevel.pinyin, meaning: currentLevel.meaning }]);
      lootChars.push(currentLevel.char);
    }
    var scoresAfter = HZ.Storage.computeBoardScores();
    var activeBoard = currentMode === "radical" ? 1 : 2;
    var activeBoardScore = activeBoard === 1 ? scoresAfter.radicalBoard : scoresAfter.strokeBoard;
    var vaultGrew = scoresAfter.charCount > vaultBeforeCount;

    var splitTextStr = combatSec.toFixed(1) + "s / " + assembleSec.toFixed(1) + "s / " + writeSec.toFixed(1) + "s";
    var splitLblStr = currentMode === "radical"
      ? "战斗 / 拼字 / 手写(" + writeCount + "遍)"
      : "战斗 / 拼笔 / 手写(" + writeCount + "遍)";

    lastExtractSummary = {
      playerName: profile.playerName || "体验官01",
      levelName: currentLevel.codename || "",
      rank: rank,
      timeText: effectiveTime.toFixed(1) + "s",
      accText: acc + "%",
      score: activeBoardScore,
      splitLabel: splitLblStr,
      splitText: splitTextStr,
      lootChars: lootChars
    };

    $("screen-workbench").classList.add("hidden");
    $("screen-extracted").classList.remove("hidden");
    $("ext-rank").textContent = rank;
    $("ext-subtitle").textContent = (rank === "S" ? "传说级汉字特工！" : (rank === "A" ? "精英特工顺利撤离！" : "行动完成，再来冲更快纪录！"));
    var blindBadge = $("ext-blind-badge");
    if (blindBadge) {
      blindBadge.classList.toggle("hidden", !profile.blindMode);
      if (profile.blindMode) {
        blindBadge.textContent = "🕶 特工盲打冲榜加成 -20%（实测 " + rawTime.toFixed(1) + "s → 折算 " + effectiveTime.toFixed(1) + "s）";
      }
    }
    $("ext-time").textContent = effectiveTime.toFixed(1) + "s";
    var splitVal = $("ext-split-time");
    var splitLbl = $("ext-split-lbl");
    if (splitVal) splitVal.textContent = splitTextStr;
    if (splitLbl) splitLbl.textContent = splitLblStr;
    $("ext-acc").textContent = acc + "%";
    $("ext-slash").textContent = st.slashKills + " 斩";
    $("ext-loot-chars").innerHTML = lootChars.map(function (c) { return '<span class="lv-char-pill" style="font-size:32px;padding:6px 14px;">' + c + "</span>"; }).join("");

    var cloudTip = $("ext-cloud-status");
    if (cloudTip) {
      if (HZ.BiliToy && HZ.BiliToy.getStatus().ready) {
        cloudTip.classList.remove("hidden");
        cloudTip.textContent = "☁️ 正在同步 B站云存档与全站战力榜...";
        Promise.all([
          HZ.BiliToy.saveToCloud(),
          HZ.BiliToy.submitScoreOnce(activeBoard, activeBoardScore)
        ]).then(function (results) {
          var cRes = results[0] || {};
          var rRes = results[1] || {};
          if (cRes.rateLimited || rRes.rateLimited) {
            cloudTip.textContent = "☁️ 本地已保存；B站同步稍忙，将在下次过关自动补传～";
          } else if (cRes.ok || rRes.ok) {
            cloudTip.textContent = "☁️ 已同步 B站云存档 · 全站战力分 " + activeBoardScore + "（排行榜可查看排名）";
          } else {
            cloudTip.classList.add("hidden");
          }
          if (vaultGrew && !rRes.rateLimited) {
            setTimeout(function () {
              HZ.BiliToy.submitScoreOnce(3, scoresAfter.vaultBoard);
            }, 900);
          }
        });
      } else {
        cloudTip.classList.add("hidden");
      }
    }

    $("ext-btn-stroke-jump").classList.toggle("hidden", !(currentMode === "radical" && currentLevel.id === "rad_01"));
    var list = getLevelList(currentMode);
    var idx = list.findIndex(function (x) { return x.id === currentLevel.id; });
    $("ext-btn-next").classList.toggle("hidden", idx < 0 || idx + 1 >= list.length);
  }

  function openLeaderboardModal() {
    var sel = $("lb-level-select");
    sel.innerHTML = "";
    HZ.DATA.radicals.levels.concat(HZ.DATA.strokes.levels).forEach(function (lv) {
      var op = document.createElement("option");
      op.value = lv.id;
      op.textContent = lv.codename;
      sel.appendChild(op);
    });
    sel.onchange = function () { renderLeaderboardBody(sel.value); };
    switchLeaderboardTab(lbActiveTab);
    $("modal-lb").classList.remove("hidden");
  }

  function switchLeaderboardTab(tab) {
    lbActiveTab = tab === "bili" ? "bili" : "local";
    var tLocal = $("lb-tab-local");
    var tBili = $("lb-tab-bili");
    if (tLocal) tLocal.classList.toggle("active", lbActiveTab === "local");
    if (tBili) tBili.classList.toggle("active", lbActiveTab === "bili");
    var lBar = $("lb-local-bar");
    var bBar = $("lb-bili-bar");
    var myBar = $("lb-bili-myrank");
    if (lBar) lBar.classList.toggle("hidden", lbActiveTab !== "local");
    if (bBar) bBar.classList.toggle("hidden", lbActiveTab !== "bili");
    if (myBar) myBar.classList.add("hidden");
    if (lbActiveTab === "local") {
      renderLeaderboardBody($("lb-level-select").value);
    } else {
      renderBiliRankBoard(false);
    }
  }

  function renderBiliRankBoard(forceRefresh) {
    var body = $("lb-body");
    var myBar = $("lb-bili-myrank");
    body.innerHTML = "";
    if (myBar) myBar.classList.add("hidden");

    if (!HZ.BiliToy || !HZ.BiliToy.getStatus().ready) {
      var box = document.createElement("div");
      box.style.cssText = "padding:22px 14px;text-align:center;color:var(--text-muted);line-height:1.7;font-size:13px;";
      box.textContent = "🏆 当前为本地 / 外部浏览器模式。在 B站 Toy 打开《造字突围 3D》即可解锁全站总榜、周榜与跨设备云存档！";
      body.appendChild(box);
      return;
    }

    var board = Number(($("lb-bili-board") && $("lb-bili-board").value) || 1);
    var period = ($("lb-bili-period") && $("lb-bili-period").value) || "all";
    var loading = document.createElement("div");
    loading.style.cssText = "padding:22px;text-align:center;color:var(--text-muted);";
    loading.textContent = "⏳ 正在读取 B站全站榜...";
    body.appendChild(loading);

    HZ.BiliToy.fetchRankBoard(board, period, Boolean(forceRefresh)).then(function (res) {
      body.innerHTML = "";
      if (!res.ok && (!res.list || !res.list.length)) {
        var errDiv = document.createElement("div");
        errDiv.style.cssText = "padding:22px;text-align:center;color:var(--accent-gold);font-size:13px;";
        errDiv.textContent = res.message || "暂时无法读取全站榜，请稍后再试";
        body.appendChild(errDiv);
        return;
      }

      if (myBar && res.myRank) {
        myBar.classList.remove("hidden");
        myBar.textContent = res.myRank.ranked
          ? "🎖 我的当前排名：第 " + res.myRank.rank + " 名 · 历史最高 " + res.myRank.score + " 分"
          : "🎖 我暂未上榜，完成一局撤离即可上榜！";
      }

      var list = res.list || [];
      if (!list.length) {
        var empty = document.createElement("div");
        empty.style.cssText = "padding:24px;text-align:center;color:var(--text-muted);";
        empty.textContent = "全站榜虚位以待，快通关抢下第 1 名！";
        body.appendChild(empty);
        return;
      }

      var table = document.createElement("table");
      table.className = "lb-table";
      var thead = document.createElement("thead");
      var headRow = document.createElement("tr");
      ["名次", "B站特工", "最高战力分"].forEach(function (h) {
        var th = document.createElement("th");
        th.textContent = h;
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      var tbody = document.createElement("tbody");
      list.forEach(function (item) {
        var tr = document.createElement("tr");
        var tdR = document.createElement("td");
        tdR.style.cssText = "font-weight:800;color:" + (item.rank <= 3 ? "var(--accent-gold)" : "var(--text-main)") + ";";
        tdR.textContent = item.rank === 1 ? "🥇 1" : (item.rank === 2 ? "🥈 2" : (item.rank === 3 ? "🥉 3" : String(item.rank)));
        tr.appendChild(tdR);

        var tdU = document.createElement("td");
        if (item.avatar) {
          var img = document.createElement("img");
          img.className = "lb-avatar";
          img.src = item.avatar;
          img.alt = "";
          tdU.appendChild(img);
        }
        var sp = document.createElement("span");
        sp.textContent = String(item.nickname || "B站特工");
        tdU.appendChild(sp);
        tr.appendChild(tdU);

        var tdS = document.createElement("td");
        tdS.style.cssText = "font-weight:800;color:var(--accent-cyan);";
        tdS.textContent = String(item.score) + " 分";
        tr.appendChild(tdS);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      body.appendChild(table);
    });
  }

  function renderLeaderboardBody(lvId) {
    var body = $("lb-body");
    body.innerHTML = "";
    var recs = HZ.Storage.getRecords(lvId);
    if (!recs.length) {
      var empty = document.createElement("div");
      empty.style.cssText = "padding:24px;text-align:center;color:var(--text-muted);";
      empty.textContent = "暂无撤离纪录，快去创下第一个成绩吧！";
      body.appendChild(empty);
      return;
    }
    var table = document.createElement("table");
    table.className = "lb-table";
    var thead = document.createElement("thead");
    var headRow = document.createElement("tr");
    ["#", "特工", "用时", "评级", "精准", "日期"].forEach(function (h) {
      var th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement("tbody");
    recs.forEach(function (r, i) {
      var tr = document.createElement("tr");

      var tdRankIdx = document.createElement("td");
      tdRankIdx.textContent = String(i + 1);
      tr.appendChild(tdRankIdx);

      var tdName = document.createElement("td");
      var strong = document.createElement("strong");
      strong.textContent = String(r.playerName || "特工");
      tdName.appendChild(strong);
      if (r.blindMode) {
        var bTag = document.createElement("span");
        bTag.textContent = " 🕶";
        bTag.title = "特工盲打模式 (-20%用时加成)";
        tdName.appendChild(bTag);
      }
      tr.appendChild(tdName);

      var tdTime = document.createElement("td");
      tdTime.textContent = Number(r.timeSec).toFixed(1) + "s";
      if (typeof r.combatSec === "number" && typeof r.writeSec === "number") {
        var parts = ["战斗 " + r.combatSec.toFixed(1) + "s"];
        if (typeof r.assembleSec === "number") parts.push("拼字 " + r.assembleSec.toFixed(1) + "s");
        parts.push("手写 " + r.writeSec.toFixed(1) + "s");
        tdTime.title = parts.join(" · ");
      }
      tr.appendChild(tdTime);

      var tdGrade = document.createElement("td");
      tdGrade.style.cssText = "color:var(--accent-gold);font-weight:800;";
      tdGrade.textContent = String(r.rank || "B");
      tr.appendChild(tdGrade);

      var tdAcc = document.createElement("td");
      tdAcc.textContent = String(r.accuracy) + "%";
      tr.appendChild(tdAcc);

      var tdDate = document.createElement("td");
      tdDate.textContent = String(r.date || "");
      tr.appendChild(tdDate);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    body.appendChild(table);
  }

  function openVaultModal() {
    var vault = HZ.Storage.getVault();
    var keys = Object.keys(vault);
    var body = $("vault-body");
    if (!keys.length) {
      body.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--text-muted);">还没有带出大红汉字，快进 3D 靶场完成一次撤离吧！</div>';
    } else {
      body.innerHTML = "";
      keys.forEach(function (ch) {
        var v = vault[ch];
        var d = document.createElement("div");
        d.className = "vault-item";
        d.innerHTML = '<div class="vault-char">' + v.char + '</div><div style="font-size:12px;color:var(--accent-cyan);">' + v.pinyin + '</div><div style="font-size:11px;color:var(--text-muted);margin-top:3px;">带出 ×' + v.count + "</div>";
        d.onclick = function () { HZ.Audio.speakChar(v.char + "，" + (v.meaning || "")); };
        body.appendChild(d);
      });
    }
    $("modal-vault").classList.remove("hidden");
  }

  window.addEventListener("DOMContentLoaded", init);
  return {
    getState: function () { return { mode: currentMode, level: currentLevel, completedTargets: completedTargets, pendingWrite: pendingWrite, filledStrokeOrders: filledStrokeOrders }; }
  };
})();
