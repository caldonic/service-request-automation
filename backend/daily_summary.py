"""
每日 LINE 總結（正式版的排程程式範例）

讀案件資料（這裡用 CSV 示範；正式版可以換成 Google 試算表或資料庫），
整理成跟網頁示範一樣的總結文字，再用 LINE Messaging API 推播給老闆。

預設只印出文字、不發送。要真的發送時：
    set LINE_CHANNEL_TOKEN=...   （LINE 官方帳號的 channel access token）
    set LINE_TO=...              （老闆的 LINE userId）
    python daily_summary.py --send

排程：Windows 用「工作排程器」、Linux 用 cron，每天固定時間執行一次。
只用 Python 標準函式庫，不用另外安裝套件。
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Taipei")
SERVICE_NAME = {"plumbing": "水電維修", "paint": "室內油漆", "cabinet": "木作櫃", "bathroom": "浴室翻新", "aircon": "冷氣安裝"}
STATUS = ["new", "contacted", "scheduled", "working", "done"]
STATUS_NAME = {"new": "新需求", "contacted": "已聯絡", "scheduled": "已排程", "working": "施工中", "done": "完工"}
LINE_PUSH_URL = "https://api.line.me/v2/bot/message/push"


def money(n: float) -> str:
    return f"NT${round(n):,}"


def load_requests(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        r["created"] = datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).astimezone(TZ)
        r["est_low"] = int(r["est_low"] or 0)
        r["est_high"] = int(r["est_high"] or 0)
    return rows


def daily_summary(rows: list[dict], now: datetime) -> str:
    """跟 js/calc.js 的 dailySummary 產生一模一樣的文字（tests 會對答案）。"""
    now = now.astimezone(TZ)
    today = now.date().isoformat()
    day_ago = now - timedelta(hours=24)
    out: list[str] = []
    new_ones = [r for r in rows if r["status"] == "new"]
    new_today = [r for r in new_ones if r["created"].date().isoformat() == today]
    stale = [r for r in new_ones if r["created"] < day_ago]
    today_jobs = [r for r in rows if r["status"] in ("scheduled", "working") and r["date"] == today]
    open_ = [r for r in rows if r["status"] != "done"]

    out.append(f"【{now.month}/{now.day} 每日總結】")
    out.append("")
    out.append(f"📥 新需求 {len(new_ones)} 件（今天進來 {len(new_today)} 件）")
    for r in new_ones[:5]:
        est = f"（{money(r['est_low'])}–{money(r['est_high'])}）" if r["est_high"] else ""
        out.append(f"・{r['name']}／{r['area']}／{SERVICE_NAME[r['service']]}{est}")
    if len(new_ones) > 5:
        out.append(f"・還有 {len(new_ones) - 5} 件")
    out.append("")
    if stale:
        out.append("⚠️ 超過 24 小時還沒聯絡：" + "、".join(r["name"] for r in stale))
        out.append("")
    out.append(f"🛠 今天的工作 {len(today_jobs)} 件")
    if not today_jobs:
        out.append("・今天沒有排工作")
    by_worker: dict[str, list[dict]] = {}
    for r in today_jobs:
        by_worker.setdefault(r["worker"] or "未指派", []).append(r)
    for w in sorted(by_worker):  # 跟 JS 的 sort() 一樣依字碼排序
        jobs = "、".join(f"{r['area']} {r['name']}（{SERVICE_NAME[r['service']]}）" for r in by_worker[w])
        out.append(f"・{w}：{jobs}")
    out.append("")
    counts = [f"{STATUS_NAME[s]} {sum(1 for r in rows if r['status'] == s)}" for s in STATUS if s != "done"]
    out.append("📊 進行中：" + "／".join(counts))
    lo = sum(r["est_low"] for r in open_)
    hi = sum(r["est_high"] for r in open_)
    out.append(f"💰 進行中案件估價合計：{money(lo)}–{money(hi)}")
    return "\n".join(out)


def push_line(text: str, token: str, to: str) -> None:
    """用 LINE Messaging API 推播一則文字訊息。失敗時丟出例外，讓排程記錄錯誤。"""
    body = json.dumps({"to": to, "messages": [{"type": "text", "text": text[:5000]}]}).encode("utf-8")
    req = urllib.request.Request(LINE_PUSH_URL, data=body, method="POST", headers={
        "Content-Type": "application/json",
        "Authorization": f"Bearer {token}",
    })
    with urllib.request.urlopen(req, timeout=15) as resp:
        if resp.status != 200:
            raise RuntimeError(f"LINE 回傳 {resp.status}")


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="整理每日總結，預設只印出不發送")
    p.add_argument("--csv", default=str(Path(__file__).with_name("sample_requests.csv")))
    p.add_argument("--now", help="指定時間（測試用），例如 2026-12-28T20:00:00+08:00")
    p.add_argument("--send", action="store_true", help="真的用 LINE 發送")
    a = p.parse_args(argv)

    now = datetime.fromisoformat(a.now) if a.now else datetime.now(TZ)
    text = daily_summary(load_requests(Path(a.csv)), now)
    print(text)
    if a.send:
        token, to = os.environ.get("LINE_CHANNEL_TOKEN"), os.environ.get("LINE_TO")
        if not token or not to:
            print("\n沒有設定 LINE_CHANNEL_TOKEN 或 LINE_TO，沒有發送。", file=sys.stderr)
            return 2
        push_line(text, token, to)
        print("\n已發送。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
