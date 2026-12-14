window.HZ = window.HZ || {};

window.HZ.Workbench = (function () {
  var level = null;
  var mode = "radical";
  var stateRef = null;
  var cb = {};

  // 偏旁模式暂存：{ [char]: { [slot_id]: backpackItem } }
  var tempPlaced = {};
  var selectedUid = null;
  var flaggedUid = null;
  var dragState = null;

  function $(id) {
    return document.getElementById(id);
  }

  function open(lv, gameMode, ref, callbacks) {
    level = lv;
    mode = gameMode;
    stateRef = ref;
    cb = callbacks || {};
    tempPlaced = {};
    selectedUid = null;
    flaggedUid = null;
    dragState = null;

    $("wb-title").textContent = "撤离组字工作台 · " + level.codename;
    $("wb-drop-flagged-btn").classList.add("hidden");
    setBanner("把下方背包里的零件拖入或点选填入上方空槽！", "info");

    bindFooterButtons();
    renderAll();
  }

  function close() {
    cleanupDragGhost();
  }

  function setBanner(msg, type) {
    var banner = $("wb-tip-banner");
    var text = $("wb-tip-text");
    text.textContent = msg;
    banner.className = "wb-tip-banner" + (type === "error" ? " error" : (type === "success" ? " success" : ""));
    $("wb-drop-flagged-btn").classList.toggle("hidden", !flaggedUid);
  }

  function bindFooterButtons() {
    var backBtn = $("wb-btn-back");
    var extBtn = $("wb-btn-extract");
    var dropFlagBtn = $("wb-drop-flagged-btn");

    backBtn.onclick = function () {
      if (HZ.Handwrite) HZ.Handwrite.close(false);
      close();
      if (cb.onReturnToArena) cb.onReturnToArena();
    };

    extBtn.onclick = function () {
      if (isAllComplete()) {
        if (HZ.Handwrite) HZ.Handwrite.close(false);
        close();
        if (cb.onAllExtracted) cb.onAllExtracted();
      } else {
        HZ.Audio.playAlarm();
        if (mode === "radical") {
          var pendingKeys = Object.keys(stateRef.pendingWrite || {});
          if (pendingKeys.length > 0) {
            setBanner("✍️ 还有 " + pendingKeys.length + " 个拼好的汉字（「" + pendingKeys.join("、") + "」）未完成田字格手写确认！点击黄色卡片开始书写！", "error");
          } else {
            var left = level.targets.length - stateRef.completedTargets.size;
            setBanner("⚠️ 还有 " + left + " 个汉字没拼完！如果缺零件，点击左下角「返回战区补打」！", "error");
          }
        } else {
          var remain = level.stroke_count - stateRef.filledStrokeOrders;
          if (remain <= 0 && !stateRef.completedTargets.has(level.char)) {
            setBanner("✍️ 「" + level.char + "」笔画已拼齐，还差田字格手写确认！点击「开始田字格手写确认」完成书写！", "error");
          } else {
            setBanner("⚠️ 还有 " + remain + " 笔没装填！如果缺笔画，点击「返回战区补打」！", "error");
          }
        }
      }
    };

    dropFlagBtn.onclick = function () {
      if (!flaggedUid) return;
      var targetUid = flaggedUid;
      var idx = stateRef.backpack.findIndex(function (it) { return it.uid === targetUid; });
      if (idx !== -1) {
        stateRef.backpack.splice(idx, 1);
      }
      if (HZ.Arena.dropBackpackByUid) {
        HZ.Arena.dropBackpackByUid(targetUid);
      } else if (idx !== -1) {
        HZ.Arena.dropBackpackIndex(idx);
      }
      flaggedUid = null;
      selectedUid = null;
      setBanner("已丢弃干扰零件，背包腾出空位啦！", "info");
      renderAll();
    };
  }

  function isAllComplete() {
    if (mode === "radical") {
      return stateRef.completedTargets.size >= level.targets.length;
    }
    return stateRef.filledStrokeOrders >= level.stroke_count && stateRef.completedTargets.has(level.char);
  }

  function getUsedUidsInTemp() {
    var set = new Set();
    Object.keys(tempPlaced).forEach(function (ch) {
      Object.keys(tempPlaced[ch]).forEach(function (sid) {
        set.add(tempPlaced[ch][sid].uid);
      });
    });
    return set;
  }

  function renderAll() {
    if (mode === "radical") {
      renderRadicalTargets();
    } else {
      renderStrokeStage();
    }
    renderBackpackTray();
    updateExtractButton();
  }

  function updateExtractButton() {
    var btn = $("wb-btn-extract");
    if (mode === "radical") {
      var done = stateRef.completedTargets.size;
      var total = level.targets.length;
      if (done >= total) {
        btn.textContent = "🚁 确认撤离 · 带出大红！（" + done + "/" + total + "）";
        btn.className = "btn btn-primary";
      } else {
        btn.textContent = "🚁 确认撤离（" + done + "/" + total + "）";
        btn.className = "btn";
      }
    } else {
      var sDone = stateRef.filledStrokeOrders;
      var sTotal = level.stroke_count;
      if (isAllComplete()) {
        btn.textContent = "🚁 确认撤离 · 带出「" + level.char + "」！（已手写确认）";
        btn.className = "btn btn-primary";
      } else if (sDone >= sTotal) {
        var sPending = (stateRef.pendingWrite && stateRef.pendingWrite[level.char]) || 0;
        var sNeed = stateRef.writeCount === 1 ? 1 : 2;
        btn.textContent = "✍️ 待手写确认（" + sPending + "/" + sNeed + " 遍）";
        btn.className = "btn";
      } else {
        btn.textContent = "🚁 确认撤离（" + sDone + "/" + sTotal + " 笔）";
        btn.className = "btn";
      }
    }
  }

  function renderRadicalTargets() {
    var area = $("wb-targets-area");
    area.innerHTML = "";

    level.targets.forEach(function (t) {
      var isDone = stateRef.completedTargets.has(t.char);
      var pendingPasses = stateRef.pendingWrite && stateRef.pendingWrite[t.char];
      var isPendingWrite = !isDone && pendingPasses !== undefined;
      var card = document.createElement("div");
      card.className = "wb-char-card" + (isDone ? " completed" : (isPendingWrite ? " pending-write" : ""));

      if (isDone) {
        card.innerHTML =
          '<div style="font-size:12px;color:var(--accent-green);font-weight:700;">✓ 拼字+手写已确认</div>' +
          '<div class="wb-completed-hanzi">' + t.char + "</div>" +
          '<div style="font-size:13px;color:var(--text-muted);">' + t.pinyin + "</div>";
        area.appendChild(card);
        return;
      }

      if (isPendingWrite) {
        var needPasses = stateRef.writeCount === 1 ? 1 : 2;
        card.innerHTML =
          '<div style="font-size:12px;color:var(--accent-gold);font-weight:800;">✍️ 待手写确认 (' + pendingPasses + "/" + needPasses + ")</div>" +
          '<div class="wb-completed-hanzi" style="font-size:54px;">' + t.char + "</div>" +
          '<button type="button" class="btn btn-sm btn-gold">✍️ 田字格书写</button>';
        card.onclick = function () {
          openHandwriteFor(t);
        };
        area.appendChild(card);
        return;
      }

      var header = document.createElement("div");
      header.style.cssText = "font-size:13px;color:var(--text-muted);text-align:center;";
      header.innerHTML = '<strong style="color:var(--accent-gold);font-size:15px;">' + t.pinyin + "</strong>" +
        (stateRef.blindMode ? "" : ' <span style="opacity:0.65;">(' + t.char + ")</span>");
      card.appendChild(header);

      var row = document.createElement("div");
      row.className = "wb-slots-row " + (t.layout === "top-bottom" ? "top-bottom" : "");

      t.slots.forEach(function (sl) {
        var slotEl = document.createElement("div");
        slotEl.className = "wb-drop-slot";
        slotEl.setAttribute("data-char", t.char);
        slotEl.setAttribute("data-slot", sl.slot_id);

        var placed = tempPlaced[t.char] && tempPlaced[t.char][sl.slot_id];
        if (placed) {
          slotEl.classList.add("filled");
          slotEl.innerHTML = '<span class="wb-slot-filled-char">' + placed.label + "</span>";
          slotEl.addEventListener("click", function () {
            // 点已放槽位可退回背包
            delete tempPlaced[t.char][sl.slot_id];
            renderAll();
          });
        } else {
          var ghostTxt = stateRef.blindMode ? "?" : sl.part;
          slotEl.innerHTML = '<span class="wb-slot-ghost">' + ghostTxt + '</span><span style="font-size:10px;color:var(--text-muted);">' + sl.label + "</span>";
          slotEl.addEventListener("click", function () {
            if (selectedUid) {
              tryPlaceRadicalItem(t, sl, selectedUid);
            }
          });
        }
        row.appendChild(slotEl);
      });

      card.appendChild(row);
      area.appendChild(card);
    });
  }

  function tryPlaceRadicalItem(targetObj, slotObj, uid) {
    var item = stateRef.backpack.find(function (it) { return it.uid === uid; });
    if (!item) return;

    if (item.isDecoy) {
      HZ.Audio.playAlarm();
      flaggedUid = item.uid;
      setBanner("⚠️ " + (item.trapTip || "这是干扰偏旁，不能用来组「" + targetObj.char + "」！"), "error");
      renderAll();
      return;
    }

    if (item.key !== slotObj.part) {
      HZ.Audio.playAlarm();
      setBanner("这个「" + item.label + "」不属于「" + targetObj.char + "」的" + slotObj.label + "，换个位置试试！", "error");
      return;
    }

    tempPlaced[targetObj.char] = tempPlaced[targetObj.char] || {};
    tempPlaced[targetObj.char][slotObj.slot_id] = item;
    selectedUid = null;
    flaggedUid = null;
    HZ.Audio.playSnapOk();

    // 检查该字是否全部槽位填满
    var allFilled = targetObj.slots.every(function (sl) {
      return Boolean(tempPlaced[targetObj.char][sl.slot_id]);
    });

    if (allFilled) {
      var usedUids = targetObj.slots.map(function (sl) {
        return tempPlaced[targetObj.char][sl.slot_id].uid;
      });
      delete tempPlaced[targetObj.char];

      usedUids.forEach(function (u) {
        var idx = stateRef.backpack.findIndex(function (it) { return it.uid === u; });
        if (idx !== -1) stateRef.backpack.splice(idx, 1);
        if (cb.onConsumeItem) cb.onConsumeItem(u);
      });

      stateRef.pendingWrite = stateRef.pendingWrite || {};
      stateRef.pendingWrite[targetObj.char] = 0;
      HZ.Audio.playSnapOk();
      if (cb.onCharAssembled) cb.onCharAssembled(targetObj);
      setBanner("✨ 拼成「" + targetObj.char + "」！请在田字格手写 " + (stateRef.writeCount === 1 ? "1" : "2") + " 遍完成最终确认！", "info");
      renderAll();
      openHandwriteFor(targetObj);
      return;
    } else {
      setBanner("✓ 放入「" + item.label + "」，继续拼完剩下的部件！", "info");
    }

    renderAll();
  }

  function openHandwriteFor(targetObj) {
    if (!HZ.Handwrite) return;
    var doneSoFar = (stateRef.pendingWrite && stateRef.pendingWrite[targetObj.char]) || 0;
    HZ.Handwrite.open(targetObj, {
      writeCount: stateRef.writeCount === 1 ? 1 : 2,
      donePasses: doneSoFar,
      blindMode: stateRef.blindMode
    }, {
      onPassDone: function (tObj, doneCount) {
        stateRef.pendingWrite = stateRef.pendingWrite || {};
        stateRef.pendingWrite[tObj.char] = doneCount;
        renderAll();
      },
      onWriteElapsed: function (sec) {
        if (cb.onWriteElapsed) cb.onWriteElapsed(sec);
      },
      onDefer: function (doneCount) {
        if (stateRef.pendingWrite && stateRef.pendingWrite[targetObj.char] !== undefined) {
          stateRef.pendingWrite[targetObj.char] = doneCount;
        }
        setBanner("「" + targetObj.char + "」已暂存，点击黄色卡片可继续手写确认！", "info");
        renderAll();
      },
      onConfirmed: function (tObj) {
        if (stateRef.pendingWrite) delete stateRef.pendingWrite[tObj.char];
        stateRef.completedTargets.add(tObj.char);
        if (cb.onCharCompleted) {
          cb.onCharCompleted(mode === "radical" ? tObj : { char: level.char, filledOrders: stateRef.filledStrokeOrders });
        }
        setBanner("✨ 「" + tObj.char + "」拼装 + 手写双确认完成！ " + (tObj.meaning || ""), "success");
        renderAll();
      }
    });
  }

  function renderStrokeStage() {
    var area = $("wb-targets-area");
    area.innerHTML = "";

    var cat = HZ.DATA.strokes.stroke_catalog;
    var doneCount = stateRef.filledStrokeOrders;
    var nextStroke = level.strokes_in_order[doneCount] || null;

    var stage = document.createElement("div");
    stage.className = "wb-stroke-stage";

    var gridBox = document.createElement("div");
    gridBox.className = "tian-grid-box";
    gridBox.setAttribute("data-stroke-drop", "1");

    var pathsHtml = level.strokes_in_order.map(function (st) {
      var isDone = st.order <= doneCount;
      var isNext = nextStroke && st.order === nextStroke.order;
      var strokeColor = isDone ? "#d97706" : (isNext ? "#0ea5e9" : "rgba(24,32,40,0.16)");
      var dash = isDone ? "" : 'stroke-dasharray="4 4"';
      var width = isDone ? "8" : (isNext ? "6" : "4");
      return '<path d="' + st.path_in_grid + '" fill="none" stroke="' + strokeColor + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round" ' + dash + " />";
    }).join("");

    gridBox.innerHTML =
      '<svg viewBox="0 0 100 100" width="100%" height="100%">' +
        '<line x1="50" y1="0" x2="50" y2="100" stroke="rgba(180,80,80,0.22)" stroke-dasharray="3 3"/>' +
        '<line x1="0" y1="50" x2="100" y2="50" stroke="rgba(180,80,80,0.22)" stroke-dasharray="3 3"/>' +
        '<line x1="0" y1="0" x2="100" y2="100" stroke="rgba(180,80,80,0.12)" stroke-dasharray="3 3"/>' +
        '<line x1="100" y1="0" x2="0" y2="100" stroke="rgba(180,80,80,0.12)" stroke-dasharray="3 3"/>' +
        pathsHtml +
      "</svg>";

    gridBox.addEventListener("click", function () {
      if (selectedUid) {
        tryPlaceStrokeItem(selectedUid);
      }
    });

    var infoCol = document.createElement("div");
    infoCol.style.cssText = "max-width:340px;display:flex;flex-direction:column;gap:8px;";
    var strokeConfirmed = stateRef.completedTargets.has(level.char);
    var strokePendingPasses = (stateRef.pendingWrite && stateRef.pendingWrite[level.char]) || 0;
    var strokeNeedPasses = stateRef.writeCount === 1 ? 1 : 2;
    var nextInfo = nextStroke
      ? '<div style="padding:10px 14px;border-radius:10px;background:rgba(50,214,255,0.14);border:1px solid var(--accent-cyan);">' +
          '<div style="font-size:12px;color:var(--accent-cyan);font-weight:700;">当前下一笔（第 ' + nextStroke.order + "/" + level.stroke_count + " 笔）</div>" +
          '<div style="font-size:18px;font-weight:800;margin-top:2px;">需要：' + (cat[nextStroke.type] ? cat[nextStroke.type].name : nextStroke.type) + "</div>" +
          '<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">' + nextStroke.label + "</div>" +
        "</div>"
      : (strokeConfirmed
        ? '<div style="padding:12px 16px;border-radius:10px;background:rgba(36,224,138,0.18);border:1px solid var(--accent-green);font-weight:700;color:var(--accent-green);">✨ 全部 ' + level.stroke_count + " 笔拼装 + 手写确认已完成！点击右下角确认撤离！</div>"
        : '<div style="padding:12px 14px;border-radius:10px;background:rgba(245,184,61,0.16);border:1.5px solid var(--accent-gold);color:var(--accent-gold);">' +
            '<div style="font-size:13px;font-weight:800;">✍️ 全部 ' + level.stroke_count + " 笔已拼齐！还差田字格手写确认（" + strokePendingPasses + "/" + strokeNeedPasses + " 遍）</div>" +
            '<button type="button" id="wb-stroke-hw-btn" class="btn btn-gold" style="margin-top:8px;width:100%;">✍️ 开始田字格手写确认</button>' +
          "</div>");

    infoCol.innerHTML =
      '<div style="font-size:22px;font-weight:800;">「' + level.char + "」 <small style=\"font-size:14px;color:var(--text-muted);\">" + level.pinyin + "</small></div>" +
      nextInfo +
      '<div style="font-size:12.5px;color:var(--text-muted);line-height:1.4;">' + level.meaning + "</div>";

    var strokeHwBtn = infoCol.querySelector("#wb-stroke-hw-btn");
    if (strokeHwBtn) {
      strokeHwBtn.onclick = function () {
        openHandwriteFor({ char: level.char, pinyin: level.pinyin, meaning: level.meaning });
      };
    }

    stage.appendChild(gridBox);
    stage.appendChild(infoCol);
    area.appendChild(stage);
  }

  function tryPlaceStrokeItem(uid) {
    var item = stateRef.backpack.find(function (it) { return it.uid === uid; });
    if (!item) return;
    var nextStroke = level.strokes_in_order[stateRef.filledStrokeOrders];
    if (!nextStroke) return;

    if (item.isDecoy) {
      HZ.Audio.playAlarm();
      flaggedUid = item.uid;
      setBanner("⚠️ " + (item.trapTip || "这是干扰笔画！"), "error");
      renderAll();
      return;
    }

    if (item.key !== nextStroke.type) {
      var cat = HZ.DATA.strokes.stroke_catalog;
      var needName = cat[nextStroke.type] ? cat[nextStroke.type].name : nextStroke.type;
      HZ.Audio.playAlarm();
      setBanner("笔顺不对哦！第 " + nextStroke.order + " 笔需要【" + needName + "】，你选的是【" + item.label + "】。", "error");
      return;
    }

    var idx = stateRef.backpack.findIndex(function (it) { return it.uid === uid; });
    if (idx !== -1) stateRef.backpack.splice(idx, 1);
    if (cb.onConsumeItem) cb.onConsumeItem(uid);

    stateRef.filledStrokeOrders += 1;
    selectedUid = null;
    flaggedUid = null;

    if (cb.onStrokeProgress) cb.onStrokeProgress(stateRef.filledStrokeOrders);

    if (stateRef.filledStrokeOrders >= level.stroke_count) {
      stateRef.pendingWrite = stateRef.pendingWrite || {};
      stateRef.pendingWrite[level.char] = 0;
      HZ.Audio.playSnapOk();
      var strokeTargetObj = { char: level.char, pinyin: level.pinyin, meaning: level.meaning };
      if (cb.onCharAssembled) cb.onCharAssembled(strokeTargetObj);
      setBanner("✨ 全部 " + level.stroke_count + " 笔已拼齐！请在田字格手写 " + (stateRef.writeCount === 1 ? "1" : "2") + " 遍完成最终确认！", "info");
      renderAll();
      openHandwriteFor(strokeTargetObj);
      return;
    } else {
      HZ.Audio.playSnapOk();
      var upcoming = level.strokes_in_order[stateRef.filledStrokeOrders];
      var uName = HZ.DATA.strokes.stroke_catalog[upcoming.type].name;
      setBanner("✓ 装好一笔！下一笔需要【" + uName + "】", "info");
    }

    renderAll();
  }

  function renderBackpackTray() {
    var tray = $("wb-backpack-tray");
    tray.innerHTML = "";
    var usedTemp = getUsedUidsInTemp();
    var available = stateRef.backpack.filter(function (it) { return !usedTemp.has(it.uid); });

    if (!available.length) {
      tray.innerHTML = '<span style="color:var(--text-muted);font-size:13px;align-self:center;">背包里没有剩余零件了，若还没拼齐请点击「返回战区补打」</span>';
      return;
    }

    available.forEach(function (item) {
      var chip = document.createElement("div");
      chip.className = "wb-chip" + (selectedUid === item.uid ? " selected" : "") + (flaggedUid === item.uid ? " decoy-flagged" : "");

      if (mode === "stroke" && HZ.DATA.strokes.stroke_catalog[item.key]) {
        var st = HZ.DATA.strokes.stroke_catalog[item.key];
        chip.innerHTML =
          '<svg width="32" height="32" viewBox="0 0 64 64"><path d="' + st.svg_path + '" fill="none" stroke="#182028" stroke-width="7" stroke-linecap="round"/></svg>' +
          '<span style="font-size:11px;font-weight:700;">' + st.name + "</span>";
      } else {
        chip.innerHTML = '<span style="font-family:var(--font-hanzi);font-size:32px;font-weight:700;line-height:1;">' + item.label + "</span>";
      }

      bindChipPointer(chip, item);
      tray.appendChild(chip);
    });
  }

  function bindChipPointer(chipEl, item) {
    chipEl.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      var startX = e.clientX;
      var startY = e.clientY;
      var dragging = false;

      var onMove = function (me) {
        if (!dragging && Math.hypot(me.clientX - startX, me.clientY - startY) > 10) {
          dragging = true;
          createDragGhost(chipEl, me.clientX, me.clientY);
        }
        if (dragging && dragState && dragState.ghost) {
          dragState.ghost.style.left = me.clientX + "px";
          dragState.ghost.style.top = me.clientY + "px";
          highlightDropHover(me.clientX, me.clientY);
        }
      };

      var onUp = function (ue) {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);

        if (dragging) {
          cleanupDragGhost();
          handleDropAt(ue.clientX, ue.clientY, item);
        } else {
          // 单击选中；如果笔画模式下再点一下已选中的芯片可直接尝试装填
          if (selectedUid === item.uid && mode === "stroke") {
            tryPlaceStrokeItem(item.uid);
          } else {
            selectedUid = selectedUid === item.uid ? null : item.uid;
            renderBackpackTray();
          }
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });
  }

  function createDragGhost(chipEl, x, y) {
    cleanupDragGhost();
    var ghost = chipEl.cloneNode(true);
    ghost.classList.add("wb-drag-ghost");
    ghost.style.left = x + "px";
    ghost.style.top = y + "px";
    document.body.appendChild(ghost);
    dragState = { ghost: ghost };
  }

  function cleanupDragGhost() {
    if (dragState && dragState.ghost && dragState.ghost.parentNode) {
      dragState.ghost.parentNode.removeChild(dragState.ghost);
    }
    dragState = null;
    document.querySelectorAll(".wb-drop-slot.hover").forEach(function (el) {
      el.classList.remove("hover");
    });
  }

  function highlightDropHover(cx, cy) {
    document.querySelectorAll(".wb-drop-slot").forEach(function (el) {
      var r = el.getBoundingClientRect();
      var near = cx >= r.left - 24 && cx <= r.right + 24 && cy >= r.top - 24 && cy <= r.bottom + 24;
      el.classList.toggle("hover", near);
    });
  }

  function handleDropAt(cx, cy, item) {
    if (mode === "stroke") {
      var box = document.querySelector("[data-stroke-drop]");
      if (box) {
        var r = box.getBoundingClientRect();
        if (cx >= r.left - 30 && cx <= r.right + 30 && cy >= r.top - 30 && cy <= r.bottom + 30) {
          tryPlaceStrokeItem(item.uid);
        }
      }
      return;
    }

    var slots = document.querySelectorAll(".wb-drop-slot");
    var bestEl = null;
    var bestDist = Infinity;
    slots.forEach(function (el) {
      if (el.classList.contains("filled")) return;
      var r = el.getBoundingClientRect();
      var midX = (r.left + r.right) / 2;
      var midY = (r.top + r.bottom) / 2;
      var d = Math.hypot(cx - midX, cy - midY);
      if (d < 85 && d < bestDist) {
        bestDist = d;
        bestEl = el;
      }
    });

    if (bestEl) {
      var ch = bestEl.getAttribute("data-char");
      var sid = bestEl.getAttribute("data-slot");
      var tObj = level.targets.find(function (t) { return t.char === ch; });
      var sObj = tObj ? tObj.slots.find(function (s) { return s.slot_id === sid; }) : null;
      if (tObj && sObj) {
        tryPlaceRadicalItem(tObj, sObj, item.uid);
      }
    }
  }

  return {
    open: open,
    close: close
  };
})();
