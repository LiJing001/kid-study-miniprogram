# -*- coding: utf-8 -*-
"""内容自检：字数、答案、范围、台账行数。运行：python3 content/scripts/validate_content.py"""
import json, csv, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
ok = True
def check(cond, msg):
    global ok
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond: ok = False

# 语文
cn = json.load(open(ROOT/"content/语文/词语表-统编二上-2025.json", encoding="utf-8"))
total = sum(l["count"] for l in cn["lessons"])
check(total == sum(len(l["words"]) for l in cn["lessons"]) == cn["meta"]["total_words"], f"语文词数一致：{total}")
check(all(l["count"] == len(l["words"]) for l in cn["lessons"]), "每课 count 与 words 长度一致")
bad = [l["id"] for l in cn["lessons"] if any(len(w)<1 for w in l["words"])]
check(not bad, f"无明显空词条（异常：{bad}）")
check(all(l["status"]=="needs_parent" for l in cn["lessons"]), "语文全部 needs_parent，未直接放行")
check(any(w in sum((l["words"] for l in cn["lessons"]), []) for w in ["妈妈","四海为家"]), "抽查词条存在")
check("年轮" not in sum((l["words"] for l in cn["lessons"]), []), "手写补充词‘年轮’未混入印刷词表")

# 数学
m = json.load(open(ROOT/"content/数学/数学题-口算与应用题-v0.1.json", encoding="utf-8"))
errs = []
for q in m["oral"]:
    if q["op"]=="加" and not (q["a"]+q["b"]==q["answer"] and q["answer"]<=100): errs.append(q["id"])
    if q["op"]=="减" and not (q["a"]-q["b"]==q["answer"] and q["answer"]>0): errs.append(q["id"])
    if q["op"]=="乘" and not (q["a"]*q["b"]==q["answer"] and 2<=q["a"]<=9 and 2<=q["b"]<=9): errs.append(q["id"])
    if q["op"]=="除" and not (q["a"]//q["b"]==q["answer"] and q["a"]%q["b"]==0): errs.append(q["id"])
check(not errs, f"口算 120 题答案与范围全部通过（异常：{errs[:5]}）")
check(len(m["oral"])==120 and len(m["word"])==30, f"题量：口算{len(m['oral'])} 应用题{len(m['word'])}")
check(len({q['prompt'] for q in m['oral']})==120, "口算题干无重复")
check(len({q['prompt'] for q in m['word']})==30, "应用题题干无重复")
check(all(q["status"]=="auto_ok" for q in m["oral"]+m["word"]), "数学全部 auto_ok 待家长签字")

# 英语
e = json.load(open(ROOT/"content/英语/字母认读-A-Z-v0.1.json", encoding="utf-8"))
letters = [x["upper"] for x in e["letters"]]
check(letters==[chr(c) for c in range(65,91)], "英语 A-Z 26 字母齐全有序")
check(all(len(x["example_word"])>0 for x in e["letters"]), "字母示例词非空")
check(all("Unit" not in json.dumps(x, ensure_ascii=False) for x in e["letters"]), "未混入未核对教材单元词")

# 台账
rows = list(csv.reader(open(ROOT/"content/审核台账.csv", encoding="utf-8-sig")))
hdr, data = rows[0], [r for r in rows[1:] if any(r)]
check(len(data)==201, f"台账记录 201 条（实际 {len(data)}）")
check(all(len(r)==15 for r in data), "台账每行 15 列")
check(not any(r[10]=="signed" for r in data), "暂无 signed，符合审核签字前不入孩子端")
print("\nRESULT:", "ALL PASS" if ok else "FAILED")
sys.exit(0 if ok else 1)
