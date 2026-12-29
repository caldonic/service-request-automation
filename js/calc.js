/*
 * 估價與每日總結的計算（純函式，不碰畫面，瀏覽器和 Node 測試都能用）。
 * 價格全部是示範用的假設數字，不是市場行情。正式案子由老闆自己填價目表。
 */
(function (root) {
  "use strict";

  // 每種服務的估價規則：base＝基本出工；per＝依數量計價；flags 決定要不要現場看
  var SERVICES = {
    plumbing: {
      name: "水電維修", unitLabel: "", needsSite: false,
      base: [800, 1200],
      items: {
        leak: { name: "漏水檢查與修繕", range: [1500, 6000], site: true },
        trip: { name: "跳電、插座不通電", range: [1000, 3000] },
        faucet: { name: "更換水龍頭", range: [800, 1500] },
        heater: { name: "更換熱水器（不含機器）", range: [2500, 4500] },
        toilet: { name: "馬桶不通或漏水", range: [1000, 3500] }
      }
    },
    paint: {
      name: "室內油漆", unit: "坪", unitLabel: "室內坪數", needsSite: false,
      base: [0, 0], perUnit: [1800, 3000], min: [12000, 15000]
    },
    cabinet: {
      name: "木作櫃", unit: "尺", unitLabel: "櫃子寬度（台尺）", needsSite: true,
      base: [0, 0], perUnit: [5500, 9000], min: [15000, 20000]
    },
    bathroom: {
      name: "浴室翻新", unit: "間", unitLabel: "浴室數量", needsSite: true,
      base: [0, 0], perUnit: [90000, 160000], min: [90000, 160000]
    },
    aircon: {
      name: "冷氣安裝", unit: "台", unitLabel: "台數", needsSite: false,
      base: [0, 0], perUnit: [3500, 6000], min: [3500, 6000]
    }
  };

  var URGENCY = { normal: { name: "一般（一週內）", mult: 1 }, soon: { name: "三天內", mult: 1.1 }, urgent: { name: "急件（24 小時內）", mult: 1.2 } };

  function roundTo(n, step) { return Math.round(n / step) * step; }

  /*
   * req: { service, qty, items: [...], houseAge, floor, elevator, urgency }
   * 回傳 { low, high, lines: [{label, low, high}], site: bool, notes: [...] }
   */
  function estimate(req) {
    var s = SERVICES[req.service];
    if (!s) return { error: "沒有這種服務" };
    var lines = [], low = 0, high = 0, site = !!s.needsSite, notes = [];

    if (s.items) {
      var picked = (req.items || []).filter(function (k) { return s.items[k]; });
      if (!picked.length) return { error: "請至少選一個項目" };
      lines.push({ label: "基本出工", low: s.base[0], high: s.base[1] });
      low += s.base[0]; high += s.base[1];
      picked.forEach(function (k) {
        var it = s.items[k];
        lines.push({ label: it.name, low: it.range[0], high: it.range[1] });
        low += it.range[0]; high += it.range[1];
        if (it.site) { site = true; notes.push(it.name + "要現場找到原因才能確定價格"); }
      });
    } else {
      var q = Number(req.qty);
      if (!(q > 0)) return { error: "請填" + s.unitLabel };
      var l = s.perUnit[0] * q, h = s.perUnit[1] * q;
      lines.push({ label: s.name + " " + q + " " + s.unit, low: l, high: h });
      if (l < s.min[0] || h < s.min[1]) {
        notes.push("未達最低施工金額，以最低金額計");
        l = Math.max(l, s.min[0]); h = Math.max(h, s.min[1]);
      }
      low += l; high += h;
    }

    // 加價條件：只加在上限，或兩端都加（老屋、急件、搬運）
    var age = Number(req.houseAge) || 0;
    if (age >= 30) {
      var add = roundTo(high * 0.15, 100);
      lines.push({ label: "屋齡 30 年以上，管線或牆面可能要另外處理", low: 0, high: add });
      high += add; notes.push("老屋常有看不到的問題，上限先多抓一點");
    }
    var floor = Number(req.floor) || 1;
    if (!req.elevator && floor >= 3) {
      var carry = (floor - 2) * 500;
      lines.push({ label: "無電梯搬運（" + floor + " 樓）", low: carry, high: carry });
      low += carry; high += carry;
    }
    var u = URGENCY[req.urgency] || URGENCY.normal;
    if (u.mult > 1) {
      var ul = roundTo(low * (u.mult - 1), 100), uh = roundTo(high * (u.mult - 1), 100);
      lines.push({ label: u.name + "加成", low: ul, high: uh });
      low += ul; high += uh;
    }
    return { low: roundTo(low, 100), high: roundTo(high, 100), lines: lines, site: site, notes: notes };
  }

  function ymd(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }
  function money(n) { return "NT$" + Math.round(n).toLocaleString("en-US"); }

  /*
   * 每日總結：給老闆的 LINE 訊息文字
   * requests: [{ id, name, area, service, status, createdAt(ISO), contactedAt, date, worker, est:{low,high} }]
   * now: Date
   */
  var STATUS = ["new", "contacted", "scheduled", "working", "done"];
  var STATUS_NAME = { "new": "新需求", contacted: "已聯絡", scheduled: "已排程", working: "施工中", done: "完工" };

  function dailySummary(requests, now) {
    var today = ymd(now);
    var dayAgo = now.getTime() - 24 * 3600 * 1000;
    var mdToday = (now.getMonth() + 1) + "/" + now.getDate();
    var out = [];
    var newOnes = requests.filter(function (r) { return r.status === "new"; });
    var newToday = newOnes.filter(function (r) { return ymd(new Date(r.createdAt)) === today; });
    var stale = newOnes.filter(function (r) { return new Date(r.createdAt).getTime() < dayAgo; });
    var todayJobs = requests.filter(function (r) { return (r.status === "scheduled" || r.status === "working") && r.date === today; });
    var open = requests.filter(function (r) { return r.status !== "done"; });
    var pipeLow = 0, pipeHigh = 0;
    open.forEach(function (r) { if (r.est) { pipeLow += r.est.low; pipeHigh += r.est.high; } });

    out.push("【" + mdToday + " 每日總結】");
    out.push("");
    out.push("📥 新需求 " + newOnes.length + " 件（今天進來 " + newToday.length + " 件）");
    newOnes.slice(0, 5).forEach(function (r) {
      out.push("・" + r.name + "／" + r.area + "／" + SERVICES[r.service].name + (r.est ? "（" + money(r.est.low) + "–" + money(r.est.high) + "）" : ""));
    });
    if (newOnes.length > 5) out.push("・還有 " + (newOnes.length - 5) + " 件");
    out.push("");
    if (stale.length) {
      out.push("⚠️ 超過 24 小時還沒聯絡：" + stale.map(function (r) { return r.name; }).join("、"));
      out.push("");
    }
    out.push("🛠 今天的工作 " + todayJobs.length + " 件");
    if (!todayJobs.length) out.push("・今天沒有排工作");
    var byWorker = {};
    todayJobs.forEach(function (r) { var w = r.worker || "未指派"; (byWorker[w] = byWorker[w] || []).push(r); });
    Object.keys(byWorker).sort().forEach(function (w) {
      out.push("・" + w + "：" + byWorker[w].map(function (r) { return r.area + " " + r.name + "（" + SERVICES[r.service].name + "）"; }).join("、"));
    });
    out.push("");
    var counts = STATUS.filter(function (s) { return s !== "done"; }).map(function (s) {
      return STATUS_NAME[s] + " " + requests.filter(function (r) { return r.status === s; }).length;
    });
    out.push("📊 進行中：" + counts.join("／"));
    out.push("💰 進行中案件估價合計：" + money(pipeLow) + "–" + money(pipeHigh));
    return out.join("\n");
  }

  var api = { SERVICES: SERVICES, URGENCY: URGENCY, STATUS: STATUS, STATUS_NAME: STATUS_NAME, estimate: estimate, dailySummary: dailySummary, ymd: ymd, money: money };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Calc = api;
})(this);
