/* 日禾修繕：線上估價、派工看板、每日總結。資料存在瀏覽器 localStorage。 */
(function () {
  "use strict";
  var C = window.Calc, D = window.SeedData;
  var KEY = "rihe-requests-v1";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var toastTimer;
  function toast(m) { var t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, 3000); }

  // ---------- 資料 ----------
  var requests;
  function load() {
    // 只沿用今天存的資料；隔天重新產生
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.day === C.ymd(new Date()) && Array.isArray(s.list) && s.list.length) return s.list; } catch (e) {}
    return D.build(new Date());
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ day: C.ymd(new Date()), list: requests })); } catch (e) {} }
  requests = load();

  // ---------- 分頁 ----------
  function showTab(name) {
    $$(".tab").forEach(function (b) { var on = b.getAttribute("data-tab") === name; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    $$(".pane").forEach(function (p) { p.classList.toggle("on", p.id === "tab-" + name); });
    var tb = $("#t-" + name); if (tb) document.title = tb.textContent + "｜日禾修繕";
    miniOn = name === "form"; syncMini();
    if (name === "board") renderBoard();
    if (name === "line") renderLine();
    window.scrollTo(0, 0);
  }
  $$(".tab").forEach(function (b) { b.addEventListener("click", function () { showTab(b.getAttribute("data-tab")); }); });
  $(".tabs").addEventListener("keydown", function (e) {
    var tabs = $$(".tab"), i = tabs.indexOf(document.activeElement); if (i < 0) return;
    var j = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault(); var n = tabs[j]; n.focus(); n.click();
  });

  function updatePill() {
    var today = C.ymd(new Date());
    var n = requests.filter(function (r) { return C.ymd(new Date(r.createdAt)) === today; }).length;
    $("#pill").textContent = "今天 " + n + " 件新需求";
  }

  // ---------- 需求單 ----------
  var form = { service: "plumbing", items: ["leak"], urgency: "normal" };
  var SVC_ICON = { plumbing: "🔧", paint: "🖌", cabinet: "🗄", bathroom: "🛁", aircon: "❄" };

  function renderPicker() {
    $("#svcpick").innerHTML = Object.keys(C.SERVICES).map(function (k) {
      var on = k === form.service;
      return '<button type="button" role="radio" aria-checked="' + on + '" data-svc="' + k + '" tabindex="' + (on ? 0 : -1) + '"><span aria-hidden="true">' + SVC_ICON[k] + "</span>" + esc(C.SERVICES[k].name) + "</button>";
    }).join("");
    var s = C.SERVICES[form.service];
    $("#items-box").hidden = !s.items; $("#qty-box").hidden = !!s.items;
    if (s.items) {
      $("#items").innerHTML = Object.keys(s.items).map(function (k) {
        return '<label class="chk"><input type="checkbox" value="' + k + '"' + (form.items.indexOf(k) >= 0 ? " checked" : "") + "><span>" + esc(s.items[k].name) + "</span></label>";
      }).join("");
    } else {
      $("#qty-label").textContent = s.unitLabel; $("#qty-unit").textContent = s.unit;
      var defaults = { paint: 25, cabinet: 8, bathroom: 1, aircon: 2 };
      if (!$("#qty").value) $("#qty").value = defaults[form.service] || 1;
    }
    $("#urg").innerHTML = Object.keys(C.URGENCY).map(function (k) {
      return '<label><input type="radio" name="urg" value="' + k + '"' + (k === form.urgency ? " checked" : "") + "><span>" + esc(C.URGENCY[k].name) + "</span></label>";
    }).join("");
  }

  function currentReq() {
    var s = C.SERVICES[form.service];
    var r = { service: form.service, houseAge: +$("#age").value || 0, floor: +$("#floor").value || 1, elevator: $("#elev").value === "1", urgency: form.urgency };
    if (s.items) r.items = form.items.slice(); else r.qty = +$("#qty").value;
    return r;
  }

  function renderEstimate() {
    var e = C.estimate(currentReq());
    if (e.error) {
      $("#est-v").textContent = "—"; $("#est-s").textContent = e.error;
      $("#est-lines").innerHTML = ""; $("#est-notes").innerHTML = ""; $("#est-flag").hidden = true;
      $("#est-mini-v").textContent = "—";
      return e;
    }
    $("#est-v").textContent = C.money(e.low) + " – " + C.money(e.high);
    $("#est-s").textContent = C.SERVICES[form.service].name + "，含工資與一般材料";
    $("#est-lines").innerHTML = e.lines.map(function (l) {
      var v = l.low === l.high ? C.money(l.low) : (l.low ? C.money(l.low) + "–" : "最多 +") + C.money(l.high);
      return "<li><span>" + esc(l.label) + "</span><b>" + v + "</b></li>";
    }).join("");
    $("#est-flag").hidden = !e.site;
    $("#est-notes").innerHTML = e.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("");
    $("#est-mini-v").textContent = C.money(e.low) + " – " + C.money(e.high);
    return e;
  }

  function pickService(k) {
    if (k === form.service) return;
    form.service = k; $("#qty").value = "";
    var s = C.SERVICES[k]; if (s.items) form.items = [Object.keys(s.items)[0]];
    $("#qty-err").textContent = "";
    renderPicker(); renderEstimate();
    var b = $('[data-svc="' + k + '"]'); if (b) b.focus();
  }
  $("#svcpick").addEventListener("click", function (e) { var b = e.target.closest("[data-svc]"); if (b) pickService(b.getAttribute("data-svc")); });
  $("#svcpick").addEventListener("keydown", function (e) {
    var keys = Object.keys(C.SERVICES), i = keys.indexOf(form.service);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); pickService(keys[(i + 1) % keys.length]); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); pickService(keys[(i + keys.length - 1) % keys.length]); }
  });
  $("#items").addEventListener("change", function () {
    form.items = $$("#items input:checked").map(function (i) { return i.value; });
    renderEstimate();
  });
  $("#urg").addEventListener("change", function (e) { if (e.target.name === "urg") { form.urgency = e.target.value; renderEstimate(); } });
  ["#qty", "#age", "#floor", "#elev"].forEach(function (s) { $(s).addEventListener("input", function () { $("#qty-err").textContent = ""; renderEstimate(); }); });
  $("#cname").addEventListener("input", function () { $("#cname-err").textContent = ""; this.removeAttribute("aria-invalid"); });
  $("#cphone").addEventListener("input", function () { $("#cphone-err").textContent = ""; this.removeAttribute("aria-invalid"); });

  $("#carea").innerHTML = D.AREAS.map(function (a) { return "<option>" + esc(a) + "</option>"; }).join("");

  $("#reqform").addEventListener("submit", function (e) {
    e.preventDefault();
    var est = renderEstimate();
    var name = $("#cname").value.trim();
    var phone = $("#cphone").value.trim();
    var bad = null;
    if (est.error) { if (!C.SERVICES[form.service].items) { $("#qty-err").textContent = est.error; bad = bad || $("#qty"); } else { toast(est.error); bad = bad || $("#items input"); } }
    if (!name) { $("#cname-err").textContent = "請填寫稱呼"; $("#cname").setAttribute("aria-invalid", "true"); bad = bad || $("#cname"); }
    if (phone.replace(/\D/g, "").length < 8) { $("#cphone-err").textContent = "請填寫聯絡電話"; $("#cphone").setAttribute("aria-invalid", "true"); bad = bad || $("#cphone"); }
    if (bad) { bad.focus(); return; }
    var now = new Date();
    var r = {
      id: "R" + (requests.reduce(function (m, x) { var n = +String(x.id).slice(1) || 0; return n > m ? n : m; }, 1000) + 1), name: name, phone: phone, area: $("#carea").value, service: form.service, req: currentReq(),
      status: "new", createdAt: now.toISOString(), contactedAt: null, date: null, worker: null,
      note: $("#cnote").value.trim(), est: { low: est.low, high: est.high }, site: !!est.site, fresh: true
    };
    requests.unshift(r); save(); updatePill();
    $("#sent-text").textContent = "案件編號 " + r.id + "，" + C.SERVICES[r.service].name + "，估價 " + C.money(est.low) + "–" + C.money(est.high) + "。我們會在一個工作天內與您聯絡，實際報價以師傅到場確認為準。";
    $("#sent").hidden = false; $("#sent").focus();
  });
  $("#newreq").addEventListener("click", function () { $("#cname").value = ""; $("#cphone").value = ""; $("#cnote").value = ""; $("#sent").hidden = true; $("#cname").focus(); });

  // ---------- 看板 ----------
  var fWorker = "", fQ = "";
  $("#fworker").innerHTML = '<option value="">全部</option>' + D.WORKERS.map(function (w) { return "<option>" + esc(w) + "</option>"; }).join("");
  $("#fworker").addEventListener("change", function () { fWorker = this.value; renderBoard(); });
  $("#fq").addEventListener("input", function () { fQ = this.value.trim(); renderBoard(); });

  function ago(iso) {
    var h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600000);
    if (h < 1) return "剛剛";
    if (h < 24) return h + " 小時前";
    return Math.floor(h / 24) + " 天前";
  }
  function dayLabel(d) {
    if (!d) return "";
    var today = C.ymd(new Date()), t = new Date(); t.setDate(t.getDate() + 1);
    if (d === today) return "今天"; if (d === C.ymd(t)) return "明天";
    return d.slice(5).replace("-", "/");
  }

  function cardHTML(r) {
    var stale = r.status === "new" && Date.now() - new Date(r.createdAt).getTime() > 24 * 3600 * 1000;
    var i = C.STATUS.indexOf(r.status);
    var tags = [];
    if (r.req && r.req.urgency === "urgent") tags.push('<span class="tg red">急件</span>');
    if (r.site) tags.push('<span class="tg">要現場看</span>');
    if (stale) tags.push('<span class="tg red">超過 24 小時未聯絡</span>');
    if (r.fresh) tags.push('<span class="tg new">剛送出</span>');
    var sched = "";
    if (r.status === "contacted" || r.status === "scheduled" || r.status === "working") {
      sched = '<div class="sched"><label><span>師傅</span><select data-act="worker" data-id="' + r.id + '"><option value="">選師傅</option>' +
        D.WORKERS.map(function (w) { return "<option" + (w === r.worker ? " selected" : "") + ">" + esc(w) + "</option>"; }).join("") + "</select></label>" +
        '<label><span>日期</span><input type="date" data-act="date" data-id="' + r.id + '" value="' + (r.date || "") + '"></label></div>';
    }
    return '<article class="kcard' + (stale ? " stale" : "") + '" data-id="' + r.id + '">' +
      '<div class="kc-h"><b>' + esc(r.name) + "</b><span>" + esc(r.area) + "</span></div>" +
      (r.phone ? '<p class="kc-p">' + esc(r.phone) + "</p>" : "") +
      '<p class="kc-s">' + esc(C.SERVICES[r.service].name) + (r.est ? "・" + C.money(r.est.low) + "–" + C.money(r.est.high) : "") + "</p>" +
      (r.note ? '<p class="kc-n">' + esc(r.note) + "</p>" : "") +
      (tags.length ? '<div class="tags">' + tags.join("") + "</div>" : "") +
      sched +
      '<p class="kc-meta">' + esc(r.id) + "・" + ago(r.createdAt) + (r.date ? "・排在" + dayLabel(r.date) : "") + (r.worker ? "・" + esc(r.worker) : "") + "</p>" +
      '<em class="kc-err" role="alert" id="err-' + r.id + '"></em>' +
      '<div class="kc-btns">' +
      (i > 0 ? '<button type="button" class="btn xs ghost" data-act="back" data-id="' + r.id + '" aria-label="' + esc(r.name) + ' 退回上一步">← 上一步</button>' : "") +
      (i < C.STATUS.length - 1 ? '<button type="button" class="btn xs" data-act="next" data-id="' + r.id + '" aria-label="' + esc(r.name) + " 移到" + C.STATUS_NAME[C.STATUS[i + 1]] + '">' + (i === 0 ? "已聯絡 →" : i === 1 ? "排程 →" : i === 2 ? "開工 →" : "完工 →") + "</button>" : "") +
      "</div></article>";
  }

  function visible(r) {
    if (fWorker && r.worker !== fWorker) return false;
    if (fQ) { var hay = r.name + (r.phone || "") + r.area + C.SERVICES[r.service].name + (r.note || ""); if (hay.indexOf(fQ) < 0) return false; }
    return true;
  }

  function renderBoard() {
    var cols = C.STATUS.map(function (s) {
      var list = requests.filter(function (r) { return r.status === s && visible(r); });
      if (s === "scheduled") list.sort(function (a, b) { return (a.date || "9").localeCompare(b.date || "9"); });
      return '<section class="col" id="col-' + s + '" aria-label="' + C.STATUS_NAME[s] + '"><h2>' + C.STATUS_NAME[s] + ' <span class="cnt">' + list.length + "</span></h2>" +
        (list.length ? list.map(cardHTML).join("") : '<p class="empty">沒有案子</p>') + "</section>";
    });
    $("#board").innerHTML = cols.join("");
    $("#coljump").innerHTML = C.STATUS.map(function (s) {
      var n = requests.filter(function (r) { return r.status === s && visible(r); }).length;
      return '<a href="#col-' + s + '">' + C.STATUS_NAME[s] + " " + n + "</a>";
    }).join("");
  }

  function find(id) { for (var i = 0; i < requests.length; i++) if (requests[i].id === id) return requests[i]; return null; }
  function focusCard(id, act) {
    var b = $('.kcard[data-id="' + id + '"] [data-act="' + act + '"]') || $('.kcard[data-id="' + id + '"] button');
    if (b) b.focus({ preventScroll: false });
  }

  $("#board").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-act]"); if (!b) return;
    var r = find(b.getAttribute("data-id")); if (!r) return;
    var i = C.STATUS.indexOf(r.status), act = b.getAttribute("data-act");
    if (act === "next") {
      if (r.status === "contacted" && (!r.worker || !r.date)) {
        var em = $("#err-" + r.id); em.textContent = "排程前先選師傅和日期";
        var sel = $('.kcard[data-id="' + r.id + '"] [data-act="' + (!r.worker ? "worker" : "date") + '"]'); if (sel) sel.focus();
        return;
      }
      r.status = C.STATUS[i + 1];
      if (r.status === "contacted") r.contactedAt = new Date().toISOString();
      r.fresh = false;
      toast(r.name + " 移到「" + C.STATUS_NAME[r.status] + "」");
    } else if (act === "back") {
      r.status = C.STATUS[i - 1]; toast(r.name + " 退回「" + C.STATUS_NAME[r.status] + "」");
    }
    save(); renderBoard(); focusCard(r.id, act);
  });
  $("#board").addEventListener("change", function (e) {
    var el = e.target, act = el.getAttribute("data-act"); if (!act) return;
    var r = find(el.getAttribute("data-id")); if (!r) return;
    if ((r.status === "scheduled" || r.status === "working") && !el.value) {
      el.value = act === "worker" ? (r.worker || "") : (r.date || "");
      var e2 = $("#err-" + r.id); if (e2) e2.textContent = "已排程的案子要保留師傅和日期";
      return;
    }
    if (act === "worker") r.worker = el.value || null;
    if (act === "date") r.date = el.value || null;
    var em = $("#err-" + r.id); if (em) em.textContent = "";
    save();
    if (fWorker && act === "worker") { renderBoard(); return; }
    var meta = $('.kcard[data-id="' + r.id + '"] .kc-meta');
    if (meta) meta.textContent = r.id + "・" + ago(r.createdAt) + (r.date ? "・排在" + dayLabel(r.date) : "") + (r.worker ? "・" + r.worker : "");
  });

  var armed = false, armTimer;
  $("#reset").addEventListener("click", function () {
    var b = this;
    if (!armed) { armed = true; b.textContent = "再按一次確認重設"; b.classList.add("warn"); armTimer = setTimeout(function () { armed = false; b.textContent = "重設資料"; b.classList.remove("warn"); }, 4000); return; }
    clearTimeout(armTimer); armed = false; b.textContent = "重設資料"; b.classList.remove("warn");
    try { localStorage.removeItem(KEY); } catch (e) {}
    requests = D.build(new Date()); renderBoard(); renderLine(); updatePill(); toast("資料已重設");
  });

  // ---------- LINE 總結 ----------
  function renderLine() {
    var now = new Date();
    $("#msg").textContent = C.dailySummary(requests, now);
    $("#msg-time").textContent = "今天 " + $("#sendat").value;
  }
  ["#sendat", "#sendto"].forEach(function (s) { $(s).addEventListener("change", function () { renderLine(); }); });
  $("#copy").addEventListener("click", function () {
    var text = $("#msg").textContent;
    function fallback() {
      var r = document.createRange(); r.selectNodeContents($("#msg"));
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      try { if (document.execCommand("copy")) { toast("已複製總結文字"); return; } } catch (e) {}
      toast("已選取文字，按 Ctrl＋C／⌘C（手機長按）複製");
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { toast("已複製總結文字"); }, fallback);
    else fallback();
  });

  // 手機版：表單捲到估價卡之前，底部顯示估價小條
  var miniOn = true, estVisible = false;
  function syncMini() { $("#est-mini").hidden = !(miniOn && !estVisible); }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { estVisible = en[0].isIntersecting; syncMini(); }, { rootMargin: "0px 0px 96px 0px" }).observe($("#est"));
  }

  renderPicker(); renderEstimate(); updatePill(); syncMini();
})();
