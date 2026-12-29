// 估價與每日總結的測試：node tests/calc.test.js
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const C = require(path.join(__dirname, "..", "js", "calc.js"));

let n = 0;
function test(name, fn) { fn(); n++; console.log("✓ " + name); }

test("水電：基本出工＋項目相加", () => {
  const e = C.estimate({ service: "plumbing", items: ["faucet"], houseAge: 10, floor: 2, elevator: true, urgency: "normal" });
  assert.equal(e.low, 800 + 800);
  assert.equal(e.high, 1200 + 1500);
  assert.equal(e.site, false);
});

test("水電：漏水一定要現場看", () => {
  const e = C.estimate({ service: "plumbing", items: ["leak"], houseAge: 10, floor: 1, elevator: true, urgency: "normal" });
  assert.equal(e.site, true);
  assert.ok(e.notes.some((x) => x.includes("現場")));
});

test("水電：沒選項目會提示", () => {
  assert.ok(C.estimate({ service: "plumbing", items: [] }).error);
});

test("油漆：依坪數計價，未達最低金額以最低計", () => {
  const big = C.estimate({ service: "paint", qty: 20, houseAge: 5, floor: 1, elevator: true, urgency: "normal" });
  assert.deepEqual([big.low, big.high], [36000, 60000]);
  const small = C.estimate({ service: "paint", qty: 2, houseAge: 5, floor: 1, elevator: true, urgency: "normal" });
  assert.deepEqual([small.low, small.high], [12000, 15000]);
  assert.ok(small.notes[0].includes("最低"));
});

test("數量要大於 0", () => {
  assert.ok(C.estimate({ service: "aircon", qty: 0 }).error);
  assert.ok(C.estimate({ service: "aircon", qty: "" }).error);
});

test("老屋只加上限、無電梯搬運兩端都加、急件兩端加 20%", () => {
  const base = C.estimate({ service: "aircon", qty: 2, houseAge: 5, floor: 1, elevator: true, urgency: "normal" });
  assert.deepEqual([base.low, base.high], [7000, 12000]);
  const old = C.estimate({ service: "aircon", qty: 2, houseAge: 35, floor: 1, elevator: true, urgency: "normal" });
  assert.equal(old.low, 7000); assert.equal(old.high, 12000 + 1800);
  const stairs = C.estimate({ service: "aircon", qty: 2, houseAge: 5, floor: 5, elevator: false, urgency: "normal" });
  assert.deepEqual([stairs.low, stairs.high], [7000 + 1500, 12000 + 1500]);
  const urgent = C.estimate({ service: "aircon", qty: 2, houseAge: 5, floor: 1, elevator: true, urgency: "urgent" });
  assert.deepEqual([urgent.low, urgent.high], [8400, 14400]);
});

test("明細加總等於總價（所有服務、各種條件）", () => {
  for (const svc of Object.keys(C.SERVICES)) {
    for (const age of [5, 40]) for (const elev of [true, false]) for (const urg of Object.keys(C.URGENCY)) {
      const s = C.SERVICES[svc];
      const req = { service: svc, houseAge: age, floor: 6, elevator: elev, urgency: urg };
      if (s.items) req.items = Object.keys(s.items).slice(0, 2); else req.qty = 3;
      const e = C.estimate(req);
      assert.ok(!e.error, svc);
      assert.ok(e.low <= e.high, svc);
      assert.equal(e.low % 100, 0); assert.equal(e.high % 100, 0);
      const lines = e.lines.reduce((a, l) => [a[0] + l.low, a[1] + l.high], [0, 0]);
      // 未達最低金額時，明細列的是原本金額，總價用最低金額，所以總價 ≥ 明細
      assert.ok(e.low >= Math.round(lines[0] / 100) * 100 - 100, svc + " low");
      assert.ok(e.high >= Math.round(lines[1] / 100) * 100 - 100, svc + " high");
    }
  }
});

// 初始資料：在 vm 裡跑 data.js（它掛在 this 上）
const ctx = { Calc: C };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", "data.js"), "utf8"), ctx);
const now = new Date(2026, 11, 28, 20, 0, 0);
const reqs = ctx.SeedData.build(now);

test("初始資料：每一件都算得出估價、狀態合法", () => {
  assert.equal(reqs.length, 10);
  for (const r of reqs) {
    assert.ok(r.est && r.est.low > 0, r.name);
    assert.ok(C.STATUS.includes(r.status), r.status);
    if (r.status === "scheduled" || r.status === "working") assert.ok(r.worker && r.date, r.name);
  }
});

test("每日總結：數字跟資料對得上", () => {
  const text = C.dailySummary(reqs, now);
  assert.ok(text.startsWith("【12/28 每日總結】"));
  assert.ok(text.includes("新需求 3 件（今天進來 2 件）"), text);
  assert.ok(text.includes("超過 24 小時還沒聯絡：陳太太"), text);
  assert.ok(text.includes("今天的工作 3 件"), text);
  assert.ok(text.includes("阿明師傅：中和區 劉小姐（水電維修）"), text);
  assert.ok(text.includes("進行中：新需求 3／已聯絡 2／已排程 3／施工中 1"), text);
  const open = reqs.filter((r) => r.status !== "done");
  const lo = open.reduce((a, r) => a + r.est.low, 0);
  assert.ok(text.includes("NT$" + lo.toLocaleString("en-US") + "–"), text);
});

test("每日總結：沒有工作時會寫出來", () => {
  const t = C.dailySummary([], now);
  assert.ok(t.includes("今天沒有排工作"));
  assert.ok(!t.includes("超過 24 小時"));
});

console.log(`\n全部 ${n} 項通過`);
console.log("\n--- 總結範例 ---\n" + C.dailySummary(reqs, now));
