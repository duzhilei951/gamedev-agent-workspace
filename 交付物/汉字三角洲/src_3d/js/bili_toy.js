window.HZ = window.HZ || {};

/**
 * B 站 Toy JS SDK 适配层（v1.4）
 * - 仅在 B 站 Toy 宿主环境动态加载 //s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js
 * - 在本地离线 / traesite.cn / 微信等外部环境中 0 外链、0 报错、完全无感降级
 * - 严格遵守 B 站频控最佳实践：仅在撤离结算落盘云存档与提交成绩、榜单 60s 本地缓存、307044 退避提示
 */
window.HZ.BiliToy = (function () {
  var SDK_URL = "https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js";
  var CLOUD_KEY = "hanzi_delta_save_v1";
  var RANK_CACHE_TTL_MS = 60000;

  var state = {
    isBiliEnv: false,
    ready: false,
    supportsContainer: false,
    supportsShare: false,
    supportsSharePicture: false,
    supportsSaveImage: false,
    supportsQrCode: false,
    containerState: null,
    unsubContainer: null,
    cloudLoaded: false,
    lastError: ""
  };

  var initPromise = null;
  var rankCache = {}; // key: board + '_' + period -> { ts, list, myRank }
  var retryTimer = null;

  function detectBiliHost() {
    if (window.toy && typeof window.toy.isSupport === "function") return true;
    if (window.__TOY_META__ || window.__TOY_EXTRA__) return true;
    try {
      var host = (window.location && window.location.hostname) || "";
      if (/(^|\.)bilibili\.com$/i.test(host) || /(^|\.)hdslb\.com$/i.test(host)) return true;
    } catch (e) {}
    return false;
  }

  function loadSdkScript() {
    if (window.toy && typeof window.toy.isSupport === "function") {
      return Promise.resolve(window.toy);
    }
    return new Promise(function (resolve) {
      var existing = document.querySelector('script[data-bili-toy-sdk="1"]');
      if (existing) {
        existing.addEventListener("load", function () { resolve(window.toy || null); });
        existing.addEventListener("error", function () { resolve(null); });
        return;
      }
      var s = document.createElement("script");
      s.src = SDK_URL;
      s.async = true;
      s.setAttribute("data-bili-toy-sdk", "1");
      s.onload = function () { resolve(window.toy || null); };
      s.onerror = function () { resolve(null); };
      (document.head || document.documentElement).appendChild(s);
    });
  }

  function applySafeArea(safeArea) {
    if (!safeArea || !document.documentElement) return;
    var root = document.documentElement.style;
    if (typeof safeArea.top === "number") root.setProperty("--toy-safe-top", Math.max(0, Math.round(safeArea.top)) + "px");
    if (typeof safeArea.right === "number") root.setProperty("--toy-safe-right", Math.max(0, Math.round(safeArea.right)) + "px");
    if (typeof safeArea.bottom === "number") root.setProperty("--toy-safe-bottom", Math.max(0, Math.round(safeArea.bottom)) + "px");
    if (typeof safeArea.left === "number") root.setProperty("--toy-safe-left", Math.max(0, Math.round(safeArea.left)) + "px");
  }

  function isRateLimitedError(err) {
    if (!err) return false;
    return (err.type === "http_error" && Number(err.code) === 307044) || Number(err.code) === 307044;
  }

  function safeCheckSupport(toy, ability) {
    if (!toy || typeof toy.isSupport !== "function") return Promise.resolve(false);
    return Promise.resolve().then(function () {
      return toy.isSupport(ability);
    }).then(function (ok) {
      return Boolean(ok);
    }).catch(function () {
      return false;
    });
  }

  function init() {
    if (initPromise) return initPromise;
    state.isBiliEnv = detectBiliHost();
    if (!state.isBiliEnv) {
      initPromise = Promise.resolve(getStatus());
      return initPromise;
    }

    initPromise = loadSdkScript().then(function (toy) {
      if (!toy) return getStatus();
      state.ready = true;
      return Promise.all([
        safeCheckSupport(toy, "setContainerMode"),
        safeCheckSupport(toy, "onContainerChange"),
        safeCheckSupport(toy, "share"),
        safeCheckSupport(toy, "sharePicture"),
        safeCheckSupport(toy, "saveImageToAlbum"),
        safeCheckSupport(toy, "getQrCode")
      ]).then(function (flags) {
        state.supportsContainer = Boolean(flags[0]);
        var canListenContainer = Boolean(flags[1]);
        state.supportsShare = Boolean(flags[2]);
        state.supportsSharePicture = Boolean(flags[3]);
        state.supportsSaveImage = Boolean(flags[4]);
        state.supportsQrCode = Boolean(flags[5]);

        if (canListenContainer && typeof toy.onContainerChange === "function") {
          try {
            state.unsubContainer = toy.onContainerChange(function (cs) {
              state.containerState = cs;
              if (cs && cs.safeArea) applySafeArea(cs.safeArea);
              if (cs && cs.orientation === "landscape") {
                document.body.classList.add("toy-landscape-active");
              } else {
                document.body.classList.remove("toy-landscape-active");
              }
            });
          } catch (e) {}
        }
        return getStatus();
      });
    }).catch(function () {
      return getStatus();
    });

    return initPromise;
  }

  function getStatus() {
    return {
      isBiliEnv: state.isBiliEnv,
      ready: state.ready,
      supportsContainer: state.supportsContainer,
      supportsShare: state.supportsShare,
      supportsSharePicture: state.supportsSharePicture,
      supportsSaveImage: state.supportsSaveImage,
      supportsQrCode: state.supportsQrCode,
      cloudLoaded: state.cloudLoaded
    };
  }

  // ① 容器控制：进 3D 战场切横屏沉浸，回大厅恢复自动方向（仅 B 站 App 9.9.0+ 生效）
  function enterArenaMode() {
    if (!state.ready || !state.supportsContainer || !window.toy) return Promise.resolve(false);
    return Promise.resolve().then(function () {
      return window.toy.setContainerMode({ orientation: "landscape", immersive: true });
    }).then(function () {
      return true;
    }).catch(function () {
      return false;
    });
  }

  function exitArenaMode() {
    if (!state.ready || !state.supportsContainer || !window.toy) return Promise.resolve(false);
    return Promise.resolve().then(function () {
      return window.toy.setContainerMode({ orientation: "auto", immersive: false });
    }).then(function () {
      return true;
    }).catch(function () {
      return false;
    });
  }

  // ② 云存储：启动静默拉取一次，与本地无损合并（绝不覆盖本地已有藏品）
  function syncFromCloud() {
    if (!state.ready || !window.toy || typeof window.toy.getCloudStorage !== "function") {
      return Promise.resolve({ ok: false, merged: false });
    }
    return window.toy.getCloudStorage([CLOUD_KEY]).then(function (res) {
      state.cloudLoaded = true;
      var raw = res && res[CLOUD_KEY];
      if (!raw) return { ok: true, merged: false };
      try {
        var parsed = JSON.parse(raw);
        if (window.HZ.Storage && typeof window.HZ.Storage.mergeCloudSnapshot === "function") {
          window.HZ.Storage.mergeCloudSnapshot(parsed);
          return { ok: true, merged: true };
        }
      } catch (e) {}
      return { ok: true, merged: false };
    }).catch(function (err) {
      if (isRateLimitedError(err)) {
        state.lastError = "rate_limit";
      }
      return { ok: false, merged: false, rateLimited: isRateLimitedError(err) };
    });
  }

  // ② 云存储：仅在撤离结算关键节点落盘一次（单次批量写入 + 307044 指数退避）
  function saveToCloud(attempt) {
    var tryIdx = attempt || 0;
    if (!state.ready || !window.toy || typeof window.toy.setCloudStorage !== "function") {
      return Promise.resolve({ ok: false, reason: "unavailable" });
    }
    if (!window.HZ.Storage || typeof window.HZ.Storage.exportCloudSnapshot !== "function") {
      return Promise.resolve({ ok: false, reason: "no_storage" });
    }
    var payload = {};
    payload[CLOUD_KEY] = JSON.stringify(window.HZ.Storage.exportCloudSnapshot());
    return window.toy.setCloudStorage(payload).then(function () {
      return { ok: true };
    }).catch(function (err) {
      if (isRateLimitedError(err) && tryIdx < 1) {
        return new Promise(function (resolve) {
          if (retryTimer) clearTimeout(retryTimer);
          retryTimer = setTimeout(function () {
            resolve(saveToCloud(tryIdx + 1));
          }, 2600);
        });
      }
      return { ok: false, rateLimited: isRateLimitedError(err) };
    });
  }

  // ③ 全站排行榜：按事件单次提交当前榜位整数高分（1=偏旁战力榜，2=笔画匠心榜，3=藏品收集榜）
  function submitScoreOnce(board, score, attempt) {
    var tryIdx = attempt || 0;
    if (!state.ready || !window.toy || typeof window.toy.submitScore !== "function") {
      return Promise.resolve({ ok: false, reason: "unavailable" });
    }
    var safeBoard = (board === 2 || board === 3) ? board : 1;
    var safeScore = Math.max(0, Math.min(16777215, Math.round(Number(score) || 0)));
    return window.toy.submitScore({ board: safeBoard, score: safeScore }).then(function (resp) {
      // 提交成功后清对应榜位本地缓存，下次打开排行榜能看到最新名次
      delete rankCache[safeBoard + "_all"];
      delete rankCache[safeBoard + "_week"];
      return { ok: true, bestScore: resp && typeof resp.score === "number" ? resp.score : safeScore };
    }).catch(function (err) {
      if (isRateLimitedError(err) && tryIdx < 1) {
        return new Promise(function (resolve) {
          setTimeout(function () {
            resolve(submitScoreOnce(safeBoard, safeScore, tryIdx + 1));
          }, 3000);
        });
      }
      return { ok: false, rateLimited: isRateLimitedError(err) };
    });
  }

  // ③ 全站排行榜读取：带 60s 本地缓存，禁止轮询，优雅处理 307044
  function fetchRankBoard(board, period, forceRefresh) {
    if (!state.ready || !window.toy || typeof window.toy.getRankList !== "function") {
      return Promise.resolve({ ok: false, reason: "not_in_bili", list: [], myRank: null });
    }
    var safeBoard = (board === 2 || board === 3) ? board : 1;
    var safePeriod = period === "week" ? "week" : "all";
    var cacheKey = safeBoard + "_" + safePeriod;
    var cached = rankCache[cacheKey];
    if (!forceRefresh && cached && (Date.now() - cached.ts < RANK_CACHE_TTL_MS)) {
      return Promise.resolve({ ok: true, fromCache: true, list: cached.list, myRank: cached.myRank });
    }

    var listPromise = window.toy.getRankList({ board: safeBoard, period: safePeriod, limit: 20 });
    var myPromise = typeof window.toy.getMyRank === "function"
      ? window.toy.getMyRank({ board: safeBoard, period: safePeriod }).catch(function () { return null; })
      : Promise.resolve(null);

    return Promise.all([listPromise, myPromise]).then(function (res) {
      var list = Array.isArray(res[0]) ? res[0] : [];
      var myRank = res[1] || null;
      rankCache[cacheKey] = { ts: Date.now(), list: list, myRank: myRank };
      return { ok: true, fromCache: false, list: list, myRank: myRank };
    }).catch(function (err) {
      var limited = isRateLimitedError(err);
      return {
        ok: false,
        rateLimited: limited,
        message: limited ? "当前查看全站榜人数较多，请稍后再点刷新～" : "暂时无法拉取全站榜，请稍后重试",
        list: cached ? cached.list : [],
        myRank: cached ? cached.myRank : null
      };
    });
  }

  // ④ 一键分享与战绩海报（端内原生分享/存相册 + 端外下载 PNG）
  function shareToy() {
    if (state.ready && state.supportsShare && window.toy && typeof window.toy.share === "function") {
      return window.toy.share({ path: "index.html" }).then(function () {
        return { ok: true, mode: "bili_app" };
      }).catch(function () {
        return copyFallbackUrl();
      });
    }
    return copyFallbackUrl();
  }

  function copyFallbackUrl() {
    var url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(url).then(function () {
        return { ok: true, mode: "clipboard", url: url };
      }).catch(function () {
        return { ok: false, mode: "manual", url: url };
      });
    }
    return Promise.resolve({ ok: false, mode: "manual", url: url });
  }

  function loadImageFromSrc(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function buildResultPosterBase64(summary) {
    var qrPromise = (state.ready && state.supportsQrCode && window.toy && typeof window.toy.getQrCode === "function")
      ? window.toy.getQrCode({ path: "index.html", size: 220 }).then(function (r) { return r && r.base64 ? loadImageFromSrc(r.base64) : null; }).catch(function () { return null; })
      : Promise.resolve(null);

    return qrPromise.then(function (qrImg) {
      var W = 800, H = 960;
      var cvs = document.createElement("canvas");
      cvs.width = W;
      cvs.height = H;
      var ctx = cvs.getContext("2d");

      // 背景深蓝黑战术渐变
      var bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#09131d");
      bg.addColorStop(0.55, "#102030");
      bg.addColorStop(1, "#071019");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 边框与装饰线
      ctx.strokeStyle = "rgba(50, 214, 255, 0.45)";
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, W - 48, H - 48);

      // 顶部标题
      ctx.fillStyle = "#2ee59d";
      ctx.font = "bold 20px 'Microsoft YaHei', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MISSION COMPLETE // 造字突围 3D 战绩卡", W / 2, 76);

      ctx.fillStyle = "#fff6de";
      ctx.font = "900 46px 'Microsoft YaHei', sans-serif";
      ctx.fillText("代号：造字突围 3D", W / 2, 138);

      ctx.fillStyle = "#91b0c9";
      ctx.font = "bold 22px 'Microsoft YaHei', sans-serif";
      ctx.fillText((summary.playerName || "特工") + " · " + (summary.levelName || ""), W / 2, 182);

      // 大号评级徽章
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, 296, 86, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 184, 61, 0.14)";
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#f5b83d";
      ctx.stroke();
      ctx.fillStyle = "#f5b83d";
      ctx.font = "900 96px 'Microsoft YaHei', sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText(String(summary.rank || "S"), W / 2, 300);
      ctx.restore();

      // 核心指标卡（3 列）
      var stats = [
        { label: "通关总用时", val: summary.timeText || "0.0s", color: "#32d6ff" },
        { label: "搜集精准率", val: summary.accText || "100%", color: "#2ee59d" },
        { label: "综合战力分", val: String(summary.score || 0), color: "#f5b83d" }
      ];
      stats.forEach(function (st, idx) {
        var bx = 56 + idx * 236;
        var by = 414;
        ctx.fillStyle = "rgba(22, 36, 50, 0.9)";
        ctx.fillRect(bx, by, 216, 108);
        ctx.strokeStyle = "rgba(120, 200, 232, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, 216, 108);
        ctx.fillStyle = st.color;
        ctx.font = "900 34px 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(st.val, bx + 108, by + 54);
        ctx.fillStyle = "#91b0c9";
        ctx.font = "18px 'Microsoft YaHei', sans-serif";
        ctx.fillText(st.label, bx + 108, by + 88);
      });

      // 三项拆分用时
      ctx.fillStyle = "#cde5f7";
      ctx.font = "20px 'Microsoft YaHei', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((summary.splitLabel || "战斗 / 拼字 / 手写") + "：" + (summary.splitText || ""), W / 2, 562);

      // 本次带出大红汉字
      ctx.fillStyle = "#f5b83d";
      ctx.font = "bold 22px 'Microsoft YaHei', sans-serif";
      ctx.fillText("🏆 本次带出大红汉字藏品", W / 2, 616);

      var chars = Array.isArray(summary.lootChars) ? summary.lootChars.slice(0, 5) : [];
      var pillW = 92, gap = 18;
      var totalW = chars.length * pillW + Math.max(0, chars.length - 1) * gap;
      var startX = (W - totalW) / 2;
      chars.forEach(function (ch, idx) {
        var px = startX + idx * (pillW + gap);
        var py = 640;
        ctx.fillStyle = "rgba(245, 184, 61, 0.16)";
        ctx.fillRect(px, py, pillW, 92);
        ctx.strokeStyle = "#f5b83d";
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pillW, 92);
        ctx.fillStyle = "#fff6de";
        ctx.font = "bold 54px 'KaiTi', 'STKaiti', serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ch, px + pillW / 2, py + 48);
      });
      ctx.textBaseline = "alphabetic";

      // 底部信息与 B 站 Toy 官方二维码（如有）
      ctx.strokeStyle = "rgba(120, 200, 232, 0.2)";
      ctx.beginPath();
      ctx.moveTo(56, 772);
      ctx.lineTo(W - 56, 772);
      ctx.stroke();

      if (qrImg) {
        ctx.textAlign = "left";
        ctx.fillStyle = "#fff6de";
        ctx.font = "bold 24px 'Microsoft YaHei', sans-serif";
        ctx.fillText("扫码挑战「造字突围 3D」", 64, 836);
        ctx.fillStyle = "#91b0c9";
        ctx.font = "18px 'Microsoft YaHei', sans-serif";
        ctx.fillText("打偏旁 · 拼汉字 · 田字格手写过关", 64, 874);
        ctx.fillStyle = "#2ee59d";
        ctx.font = "16px 'Microsoft YaHei', sans-serif";
        ctx.fillText("B站 Toy 互动小游戏 · 来和我比比手速！", 64, 906);

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(W - 196, 790, 136, 136);
        ctx.drawImage(qrImg, W - 190, 796, 124, 124);
      } else {
        ctx.textAlign = "center";
        ctx.fillStyle = "#91b0c9";
        ctx.font = "20px 'Microsoft YaHei', sans-serif";
        ctx.fillText("打偏旁 · 拼汉字 · 田字格手写确认 · 汉字焕新 3D 互动靶场", W / 2, 854);
      }

      return cvs.toDataURL("image/png");
    });
  }

  function exportResultCard(summary) {
    return buildResultPosterBase64(summary).then(function (dataUrl) {
      if (state.ready && state.supportsSharePicture && window.toy && typeof window.toy.sharePicture === "function") {
        return window.toy.sharePicture({ base64Data: dataUrl }).then(function () {
          return { ok: true, mode: "bili_share_picture" };
        }).catch(function () {
          return trySaveOrDownload(dataUrl);
        });
      }
      return trySaveOrDownload(dataUrl);
    });
  }

  function trySaveOrDownload(dataUrl) {
    if (state.ready && state.supportsSaveImage && window.toy && typeof window.toy.saveImageToAlbum === "function") {
      return window.toy.saveImageToAlbum({
        base64Data: dataUrl,
        hintMsg: "保存《造字突围 3D》战绩海报到相册"
      }).then(function () {
        return { ok: true, mode: "bili_album" };
      }).catch(function () {
        return downloadDataUrl(dataUrl);
      });
    }
    return downloadDataUrl(dataUrl);
  }

  function downloadDataUrl(dataUrl) {
    try {
      var a = document.createElement("a");
      a.href = dataUrl;
      a.download = "造字突围3D_战绩卡.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true, mode: "download" };
    } catch (e) {
      return { ok: false, mode: "failed" };
    }
  }

  return {
    init: init,
    getStatus: getStatus,
    enterArenaMode: enterArenaMode,
    exitArenaMode: exitArenaMode,
    syncFromCloud: syncFromCloud,
    saveToCloud: saveToCloud,
    submitScoreOnce: submitScoreOnce,
    fetchRankBoard: fetchRankBoard,
    shareToy: shareToy,
    exportResultCard: exportResultCard
  };
})();
