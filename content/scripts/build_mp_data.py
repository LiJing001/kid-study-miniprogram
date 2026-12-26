#!/usr/bin/env python3
"""从 content/ 已转录内容生成小程序离线查表底表（单一数据源）。

输出：
  miniprogram/data/zh-tables.js  —— 三张语文表（查表用，只读）
  miniprogram/data/catalog.js    —— 三科数量与签字状态（内容与审核页用）

用法：python3 content/scripts/build_mp_data.py
"""
import csv
import json
import os
import datetime

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "content")
OUT = os.path.join(ROOT, "miniprogram", "data")


def load(rel):
    with open(os.path.join(SRC, rel), encoding="utf-8") as f:
        return json.load(f)


def build_zh():
    words = load("语文/词语表-统编二上-2025.json")
    shizi = load("语文/识字表-统编二上-2025.json")
    xiezi = load("语文/写字表-统编二上-2025.json")

    def pack_chars(doc):
        groups = []
        for g in doc["groups"]:
            groups.append({
                "id": g["id"],
                "section": g["section"],
                "unit": g["unit"],
                "lesson_no": g["lesson_no"],
                "title": g["title"],
                "page": g["page"],
                "chars": [
                    {"c": c["char"], "p": c.get("pinyin", ""), "poly": bool(c.get("polyphone"))}
                    for c in g["characters"]
                ],
            })
        total = sum(len(g["chars"]) for g in groups)
        poly = sum(1 for g in groups for c in g["chars"] if c["poly"])
        return {
            "title": doc["meta"].get("title", ""),
            "pages": doc["meta"].get("pages", ""),
            "total": total,
            "shengzi": total - poly,
            "poly": poly,
            "status": "needs_parent",
            "groups": groups,
        }

    lessons = []
    for l in words["lessons"]:
        lessons.append({
            "id": l["id"],
            "unit": l["unit"],
            "unit_type": l["unit_type"],
            "lesson_no": l["lesson_no"],
            "title": l["title"],
            "words": l["words"],
            "handwritten": [h["word"] for h in l.get("handwritten", [])],
            "status": l["status"],
        })
    printed = sum(len(l["words"]) for l in lessons)
    handwritten = sum(len(l["handwritten"]) for l in lessons)
    all_signed = all(l["status"] == "signed" for l in lessons)
    zh = {
        "source": "content/语文/识字表|写字表|词语表-统编二上-2025.json",
        "words": {
            "title": "词语表（统编二上）",
            "printed": printed,
            "handwritten": handwritten,
            "total": printed + handwritten,
            "signed": all_signed,
            "lessons": lessons,
        },
        "chars": pack_chars(shizi),
        "writeChars": pack_chars(xiezi),
    }
    return zh


def build_catalog():
    words = load("语文/词语表-统编二上-2025.json")
    shizi = load("语文/识字表-统编二上-2025.json")
    xiezi = load("语文/写字表-统编二上-2025.json")
    math = load("数学/数学题库-苏教二上-v0.2.json")
    eng = load("英语/自然拼读-从0起步-v0.1.json")
    abc = load("英语/字母认读-A-Z-v0.1.json")

    def count_signed(rows):
        return sum(1 for r in rows if r.get("status") == "signed")

    math_rows = math["oral"] + math["word"] + math["three_digit"] + math["remainder"] + math["picture"]
    eng_rows = eng["letter_sounds"] + eng["cvc_words"] + eng["sight_words"] + abc["letters"]
    with open(os.path.join(SRC, "审核台账.csv"), encoding="utf-8-sig", newline="") as f:
        ledger_rows = list(csv.DictReader(f))
    ledger = {
        "total": len(ledger_rows),
        "signed": sum(1 for r in ledger_rows if r["状态"] == "signed"),
        "needs_parent": sum(1 for r in ledger_rows if r["状态"] == "needs_parent"),
        "by_type": {},
    }
    for r in ledger_rows:
        t = ledger["by_type"].setdefault(r["题型"], {"total": 0, "signed": 0})
        t["total"] += 1
        if r["状态"] == "signed":
            t["signed"] += 1
    words_ledger_rows = sum(v["total"] for k, v in ledger["by_type"].items() if "词" in k and ("听写" in k or "词表" in k))
    words_ledger_signed = sum(v["signed"] for k, v in ledger["by_type"].items() if "词" in k and ("听写" in k or "词表" in k))
    cat = {
        "source": "content/审核台账.csv 口径（词语表按课次行计）+ content/ 自动统计",
        "chinese": {
            "words": {
                "title": "词语表",
                "total": sum(len(l["words"]) + len(l.get("handwritten", [])) for l in words["lessons"]),
                "printed": sum(len(l["words"]) for l in words["lessons"]),
                "handwritten": sum(len(l.get("handwritten", [])) for l in words["lessons"]),
                "signed": words_ledger_signed,
                "ledgerRows": words_ledger_rows,
                "ledgerSigned": words_ledger_signed,
            },
            "chars": {
                "title": "识字表",
                "total": sum(len(g["characters"]) for g in shizi["groups"]),
                "shengzi": sum(1 for g in shizi["groups"] for c in g["characters"] if not c.get("polyphone")),
                "poly": sum(1 for g in shizi["groups"] for c in g["characters"] if c.get("polyphone")),
                "signed": sum(1 for g in shizi["groups"] for c in g["characters"] if g["status"] == "signed"),
                "groups": len(shizi["groups"]),
            },
            "writeChars": {
                "title": "写字表",
                "total": sum(len(g["characters"]) for g in xiezi["groups"]),
                "poly": sum(1 for g in xiezi["groups"] for c in g["characters"] if c.get("polyphone")),
                "signed": sum(1 for g in xiezi["groups"] for c in g["characters"] if g["status"] == "signed"),
                "groups": len(xiezi["groups"]),
            },
        },
        "math": {
            "title": "数学题库（苏教二上）",
            "total": len(math_rows),
            "signed": count_signed(math_rows),
            "parts": {
                "oral": len(math["oral"]),
                "word": len(math["word"]),
                "three_digit": len(math["three_digit"]),
                "remainder": len(math["remainder"]),
                "picture": len(math["picture"]),
            },
        },
        "english": {
            "title": "英语（自然拼读 · 从 0 起步）",
            "total": len(eng_rows),
            "signed": count_signed(eng_rows),
            "parts": {
                "letter_sounds": len(eng["letter_sounds"]),
                "cvc_words": len(eng["cvc_words"]),
                "sight_words": len(eng["sight_words"]),
                "letters": len(abc["letters"]),
            },
        },
        "generated_at": datetime.date.today().isoformat(),
    }
    cat["ledger"] = ledger
    cat["totals"] = {"total": ledger["total"], "signed": ledger["signed"], "needs_parent": ledger["needs_parent"]}
    return cat


def write_module(name, header, obj):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8") as f:
        f.write("// 自动生成，请勿手改。生成脚本：content/scripts/build_mp_data.py\n")
        f.write("// %s\n" % header)
        f.write("module.exports = " + body + ";\n")
    print("written", path, len(body), "bytes")


def main():
    zh = build_zh()
    assert zh["chars"]["total"] == 482, zh["chars"]["total"]
    assert zh["chars"]["shengzi"] == 460 and zh["chars"]["poly"] == 22
    assert zh["writeChars"]["total"] == 250
    assert zh["words"]["total"] == 345 and zh["words"]["printed"] == 236 and zh["words"]["handwritten"] == 109
    cat = build_catalog()
    assert cat["math"]["total"] == 230 and cat["math"]["signed"] == 230
    assert cat["english"]["total"] == 151 and cat["english"]["signed"] == 151
    assert cat["totals"]["total"] == 1165, cat["totals"]
    assert cat["totals"]["signed"] == 433 and cat["totals"]["needs_parent"] == 732, cat["totals"]
    write_module("zh-tables.js", "语文三张字表（查表底表，只读）", zh)
    write_module("catalog.js", "三科内容数量与签字状态", cat)
    print("OK", cat["totals"])


if __name__ == "__main__":
    main()
