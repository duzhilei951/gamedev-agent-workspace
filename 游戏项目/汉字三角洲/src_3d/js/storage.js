window.HZ = window.HZ || {};

window.HZ.Storage = (function () {
  var PREFIX = "hz_delta_v1_";
  var KEY_PROFILE = PREFIX + "profile";
  var KEY_RECORDS = PREFIX + "records";
  var KEY_VAULT = PREFIX + "vault";

  function safeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getProfile() {
    var def = { playerName: "体验官01", muted: false, blindMode: false, writeCount: 2 };
    var saved = safeGet(KEY_PROFILE, null);
    if (!saved || typeof saved !== "object") return def;
    var nm = typeof saved.playerName === "string" && saved.playerName.trim() ? saved.playerName.trim() : "体验官01";
    return {
      playerName: nm,
      muted: Boolean(saved.muted),
      blindMode: Boolean(saved.blindMode),
      writeCount: saved.writeCount === 1 ? 1 : 2
    };
  }

  function saveProfile(partial) {
    var current = getProfile();
    var next = {
      playerName: partial.playerName !== undefined ? (String(partial.playerName).trim() || "体验官01") : current.playerName,
      muted: partial.muted !== undefined ? Boolean(partial.muted) : current.muted,
      blindMode: partial.blindMode !== undefined ? Boolean(partial.blindMode) : current.blindMode,
      writeCount: partial.writeCount !== undefined ? (partial.writeCount === 1 ? 1 : 2) : current.writeCount
    };
    safeSet(KEY_PROFILE, next);
    return next;
  }

  function getRecords(levelId) {
    var all = safeGet(KEY_RECORDS, {});
    if (!levelId) return all;
    return Array.isArray(all[levelId]) ? all[levelId] : [];
  }

  function addRecord(levelId, entry) {
    var all = safeGet(KEY_RECORDS, {});
    var list = Array.isArray(all[levelId]) ? all[levelId].slice() : [];
    list.push({
      playerName: entry.playerName || "体验官01",
      timeSec: Number(entry.timeSec.toFixed(1)),
      rawTimeSec: entry.rawTimeSec !== undefined ? Number(entry.rawTimeSec.toFixed(1)) : Number(entry.timeSec.toFixed(1)),
      combatSec: entry.combatSec !== undefined ? Number(entry.combatSec.toFixed(1)) : undefined,
      writeSec: entry.writeSec !== undefined ? Number(entry.writeSec.toFixed(1)) : undefined,
      assembleSec: entry.assembleSec !== undefined ? Number(entry.assembleSec.toFixed(1)) : undefined,
      writeCount: entry.writeCount !== undefined ? entry.writeCount : undefined,
      rank: entry.rank || "B",
      accuracy: Math.round(entry.accuracy || 100),
      slashKills: entry.slashKills || 0,
      blindMode: Boolean(entry.blindMode),
      date: entry.date || new Date().toISOString().slice(0, 10)
    });
    list.sort(function (a, b) {
      return a.timeSec - b.timeSec;
    });
    all[levelId] = list.slice(0, 10);
    safeSet(KEY_RECORDS, all);
    return all[levelId];
  }

  function getVault() {
    var v = safeGet(KEY_VAULT, {});
    return v && typeof v === "object" ? v : {};
  }

  function unlockVaultChars(charsList) {
    var vault = getVault();
    var today = new Date().toISOString().slice(0, 10);
    (charsList || []).forEach(function (item) {
      if (!item || !item.char) return;
      var existing = vault[item.char];
      if (existing) {
        existing.count = (existing.count || 1) + 1;
      } else {
        vault[item.char] = {
          char: item.char,
          pinyin: item.pinyin || "",
          meaning: item.meaning || "",
          count: 1,
          firstDate: today
        };
      }
    });
    safeSet(KEY_VAULT, vault);
    return vault;
  }

  function computeLevelScore(rec) {
    if (!rec) return 0;
    var rankBonus = rec.rank === "S" ? 500 : (rec.rank === "A" ? 300 : 150);
    var accBonus = Math.round(Math.min(100, Math.max(0, Number(rec.accuracy) || 0)) * 3);
    var blindBonus = rec.blindMode ? 200 : 0;
    var speedBonus = Math.max(0, Math.min(250, Math.round(250 - (Number(rec.timeSec) || 60) * 2)));
    return 800 + rankBonus + accBonus + blindBonus + speedBonus;
  }

  function computeBoardScores() {
    var allRecs = safeGet(KEY_RECORDS, {});
    var radScore = 0;
    var stkScore = 0;
    Object.keys(allRecs).forEach(function (lvId) {
      var list = Array.isArray(allRecs[lvId]) ? allRecs[lvId] : [];
      if (!list.length) return;
      var best = 0;
      list.forEach(function (r) {
        var s = computeLevelScore(r);
        if (s > best) best = s;
      });
      if (lvId.indexOf("stk_") === 0) stkScore += best;
      else radScore += best;
    });
    var vault = getVault();
    var charCount = Object.keys(vault).length;
    var extractTotal = 0;
    Object.keys(vault).forEach(function (ch) {
      extractTotal += Math.max(1, Number(vault[ch] && vault[ch].count) || 1);
    });
    var vaultScore = charCount * 100 + extractTotal * 10;
    return {
      radicalBoard: Math.round(radScore),
      strokeBoard: Math.round(stkScore),
      vaultBoard: Math.round(vaultScore),
      charCount: charCount
    };
  }

  function exportCloudSnapshot() {
    var allRecs = safeGet(KEY_RECORDS, {});
    // 每关仅保留 Top 3 精简字段，控制云存档体积小而快
    var compactRecs = {};
    Object.keys(allRecs).forEach(function (lvId) {
      var list = Array.isArray(allRecs[lvId]) ? allRecs[lvId].slice(0, 3) : [];
      if (list.length) compactRecs[lvId] = list;
    });
    return {
      v: 1,
      updatedAt: Date.now(),
      profile: getProfile(),
      vault: getVault(),
      records: compactRecs
    };
  }

  function mergeCloudSnapshot(snap) {
    if (!snap || typeof snap !== "object") return false;
    // 1. 合并大红汉字藏品（取并集 + 更大带出次数，绝不丢本地藏品）
    if (snap.vault && typeof snap.vault === "object") {
      var localVault = getVault();
      Object.keys(snap.vault).forEach(function (ch) {
        var cv = snap.vault[ch];
        if (!cv || !cv.char) return;
        if (!localVault[ch]) {
          localVault[ch] = cv;
        } else {
          localVault[ch].count = Math.max(Number(localVault[ch].count) || 1, Number(cv.count) || 1);
          if (!localVault[ch].pinyin && cv.pinyin) localVault[ch].pinyin = cv.pinyin;
          if (!localVault[ch].meaning && cv.meaning) localVault[ch].meaning = cv.meaning;
        }
      });
      safeSet(KEY_VAULT, localVault);
    }
    // 2. 合并关卡纪录（按时间+评级去重后保留最快 Top 10）
    if (snap.records && typeof snap.records === "object") {
      var localAll = safeGet(KEY_RECORDS, {});
      Object.keys(snap.records).forEach(function (lvId) {
        var clist = Array.isArray(snap.records[lvId]) ? snap.records[lvId] : [];
        if (!clist.length) return;
        var merged = (Array.isArray(localAll[lvId]) ? localAll[lvId] : []).concat(clist);
        var seen = {};
        var uniq = [];
        merged.forEach(function (r) {
          if (!r || typeof r.timeSec !== "number") return;
          var key = [r.playerName, r.timeSec, r.rank, r.accuracy, r.date].join("|");
          if (seen[key]) return;
          seen[key] = true;
          uniq.push(r);
        });
        uniq.sort(function (a, b) { return a.timeSec - b.timeSec; });
        localAll[lvId] = uniq.slice(0, 10);
      });
      safeSet(KEY_RECORDS, localAll);
    }
    return true;
  }

  return {
    getProfile: getProfile,
    saveProfile: saveProfile,
    getRecords: getRecords,
    addRecord: addRecord,
    getVault: getVault,
    unlockVaultChars: unlockVaultChars,
    computeLevelScore: computeLevelScore,
    computeBoardScores: computeBoardScores,
    exportCloudSnapshot: exportCloudSnapshot,
    mergeCloudSnapshot: mergeCloudSnapshot
  };
})();
