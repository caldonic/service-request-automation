// 從初始資料產生 backend/sample_requests.csv 和 tests/expected_summary.txt，讓 Python 版對答案。
// 用法：node tests/make_sample.js
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const C = require(path.join(__dirname, "..", "js", "calc.js"));
const ctx = { Calc: C };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", "data.js"), "utf8"), ctx);

const now = new Date("2026-12-28T20:00:00+08:00");
const reqs = ctx.SeedData.build(now);
const cols = ["id", "name", "area", "service", "status", "created_at", "date", "worker", "est_low", "est_high", "note"];
const q = (v) => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const lines = [cols.join(",")].concat(reqs.map((r) => [r.id, r.name, r.area, r.service, r.status, r.createdAt, r.date, r.worker, r.est.low, r.est.high, r.note].map(q).join(",")));
fs.writeFileSync(path.join(__dirname, "..", "backend", "sample_requests.csv"), lines.join("\n") + "\n");
fs.writeFileSync(path.join(__dirname, "expected_summary.txt"), C.dailySummary(reqs, now) + "\n");
console.log("寫好 backend/sample_requests.csv（" + reqs.length + " 筆）和 tests/expected_summary.txt");
