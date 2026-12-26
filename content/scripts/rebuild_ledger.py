# -*- coding: utf-8 -*-
"""从内容 JSON 重建审核台账（单一来源，避免手工追加漏行）。
运行：python3 content/scripts/rebuild_ledger.py
列：题号,学科,册次,单元,课次,题型,题干摘要,答案,依据(课标/教材),来源,状态,编写日期,审核人,审核日期,备注
"""
import csv, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
HEADER = ["题号", "学科", "册次", "单元", "课次", "题型", "题干摘要", "答案", "依据(课标/教材)", "来源", "状态", "编写日期", "审核人", "审核日期", "备注"]
rows = []
DATE = "2026-12-26"

# ---------- 语文 ----------
cn = json.load(open(CONTENT / "语文/词语表-统编二上-2025.json", encoding="utf-8"))
CN_SIGN = cn["meta"]["sign"]
for l in cn["lessons"]:
    unit = f"第{l['unit']}单元"
    lesson = f"{l['title']}"
    if l["words"]:
        rows.append([l["id"], "语文", "二年级上册", unit, lesson, "词语表听写(印刷词表)",
                     f"《{l['title']}》印刷词语 {l['count']} 个（p{l['page']}）", "见 content/语文/词语表-统编二上-2025.json",
                     f"教材《词语表》p{l['page']}；课标 识字与写字/阅读", "家长拍照转录", l["status"], DATE,
                     CN_SIGN["signed_by"], CN_SIGN["signed_at"], "；".join(l["words"])])
    if l["handwritten"]:
        words = [h["word"] for h in l["handwritten"]]
        verify = [h["word"] for h in l["handwritten"] if h["verify"]]
        note = f"页边手写补充词（{l['handwritten_count']} 个）：{'、'.join(words)}"
        if l["lesson_no"] == "22":
            note += "；后 3 个（接受、句号、哭声）位于页脚并标有『22.』"
        if verify:
            note += f"；字迹待核：{'、'.join(verify)}"
        if l.get("note"):
            note += f"；{l['note']}"
        rows.append([l["id"] + "-HW", "语文", "二年级上册", unit, lesson, "手写补充词听写",
                     f"《{l['title']}》手写补充词 {l['handwritten_count']} 个", "见 content/语文/词语表-统编二上-2025.json",
                     f"教材《词语表》p{l['page']} 页边/页脚手写补充（家长拍照）", "家长拍照转录", l["status"], DATE,
                     CN_SIGN["signed_by"], CN_SIGN["signed_at"], note])

# ---------- 语文·识字表 ----------
sz = json.load(open(CONTENT / "语文/识字表-统编二上-2025.json", encoding="utf-8"))
for g in sz["groups"]:
    unit = f"第{g['unit']}单元"
    lesson = (f"{g['lesson_no']} {g['title']}" if g["lesson_no"] else g["title"])
    for c in g["characters"]:
        poly = bool(c.get("polyphone"))
        typ = "识字表·多音字(蓝字不计数)" if poly else "识字表·生字认读"
        note = (f"蓝色多音字，课本读 {c['pinyin']}，不计入 460 生字总数" if poly
                else f"书页顺序第 {int(c['id'][-3:])} 字（计入 460）")
        signed = g["status"] == "signed"
        rows.append([c["id"], "语文", "二年级上册", unit, lesson, typ,
                     f"《{g['title']}》识字表 p{g['page']}：{c['char']}", c["pinyin"],
                     "教材《识字表》p108-112；课标 识字与写字", "家长拍照转录", g["status"], DATE,
                     "家长" if signed else "", DATE if signed else "", note])

# ---------- 语文·写字表 ----------
xz = json.load(open(CONTENT / "语文/写字表-统编二上-2025.json", encoding="utf-8"))
for g in xz["groups"]:
    unit = f"第{g['unit']}单元"
    lesson = (f"{g['lesson_no']} {g['title']}" if g["lesson_no"] else g["title"])
    for c in g["characters"]:
        poly = bool(c.get("polyphone"))
        note = f"常见多音字（按写字表注音 {c['pinyin']}，听写需带语境）" if poly else f"书页顺序第 {int(c['id'][-3:])} 字"
        signed = g["status"] == "signed"
        rows.append([c["id"], "语文", "二年级上册", unit, lesson, "写字表·会写字",
                     f"《{g['title']}》写字表 p{g['page']}：{c['char']}", c["pinyin"],
                     "教材《写字表》p113-115；课标 识字与写字", "家长拍照转录", g["status"], DATE,
                     "家长" if signed else "", DATE if signed else "", note])

# ---------- 数学 ----------
m = json.load(open(CONTENT / "数学/数学题库-苏教二上-v0.2.json", encoding="utf-8"))
def add_math(q, typ):
    note = q.get("hint", "")
    if q["status"] == "signed":
        if "新增" in q.get("sign_note", ""):
            note = (note + "；" if note else "") + f"签字说明：{q['sign_note']}"
        rows.append([q["id"], "数学", "二年级上册", q["unit"], "", typ, q["prompt"], str(q["answer"]), q["basis"],
                     q.get("source", "程序生成+自动验算"), "signed", DATE,
                     q.get("signed_by", "家长"), q.get("signed_at", DATE), note])
    else:
        rows.append([q["id"], "数学", "二年级上册", q["unit"], "", typ, q["prompt"], str(q["answer"]), q["basis"],
                     q.get("source", "程序生成+自动校验"), "auto_ok", DATE, "", "", note])
for q in m["oral"]:
    add_math(q, f"口算·{q['op']}（{q['difficulty']}）")
for q in m["word"]:
    add_math(q, f"应用题·{q['subtype']}")
for q in m["three_digit"]:
    add_math(q, f"三位数·{q['subtype']}")
for q in m["remainder"]:
    add_math(q, f"有余数除法·{q['subtype']}")
for q in m["picture"]:
    add_math(q, f"图文题·{q['subtype']}")

# ---------- 英语 ----------
en_letter = json.load(open(CONTENT / "英语/字母认读-A-Z-v0.1.json", encoding="utf-8"))
EN_SIGN = en_letter["meta"]["sign"]
def en_row(x, unit, typ, stem, ans, basis, src, note):
    rows.append([x["id"], "英语", "从0起步（不依赖教材）", unit, "", typ, stem, ans, basis, src,
                 x.get("status", "auto_ok"), DATE,
                 EN_SIGN["signed_by"] if x.get("status") == "signed" else "",
                 EN_SIGN["signed_at"] if x.get("status") == "signed" else "", note])
for x in en_letter["letters"]:
    en_row(x, "字母认读", "字母名/形认读",
           f"字母 {x['upper']}{x['lower']}（示例词 {x['example_word']} {x['example_cn']}）", f"{x['upper']}/{x['lower']}",
           x["basis"], "通用字母内容", "字母名与字形；示例词为通用词")

ph = json.load(open(CONTENT / "英语/自然拼读-从0起步-v0.1.json", encoding="utf-8"))
for x in ph["letter_sounds"]:
    en_row(x, "自然拼读·字母音", "字母音认读/听辨",
           f"{x['letter']}{x['lower']} 发 {x['sound']}；例词 {x['keyword']}（{x['keyword_cn']}）", x["sound"],
           x["basis"], "自然拼读通用内容（英式）", f"口型：{x['guide']}；字母名 {x['letter_name']} 先不强调")
for x in ph["cvc_words"]:
    en_row(x, f"自然拼读·词族 {x['rime']}", "CVC 拼读",
           f"{x['onset']} + {x['rime']} → {x['word']}（{x['cn']}）", x["word"],
           "自然拼读（短元音 CVC）；英语课标预备级 视听说", "自然拼读通用内容（英式）",
           f"拆音：{'-'.join(x['word'])}；配图：{'有' if x['emoji'] else '待补（已定用矢量图）'}")
for x in ph["sight_words"]:
    en_row(x, "高频词（整词认读）", "高频词认读",
           f"{x['word']}（{x['cn']}）", x["word"], "Dolch 高频词（通用）；英语课标预备级 视听说",
           "通用高频词", x["note"])

out = CONTENT / "审核台账.csv"
with open(out, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(HEADER)
    w.writerows(rows)

from collections import Counter
st = Counter(r[10] for r in rows); sub = Counter(r[1] for r in rows)
print("ledger rows", len(rows), "status", dict(st), "subjects", dict(sub))
