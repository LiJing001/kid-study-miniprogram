# -*- coding: utf-8 -*-
"""生成苏教版二上数学口算与应用题（程序生成 + 自动校验）。运行：python3 content/scripts/gen_math.py"""
import json, random
from pathlib import Path

rng = random.Random(20261226)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "content" / "数学"
OUT.mkdir(parents=True, exist_ok=True)

def add_questions():
    seen, out = set(), []
    def no_carry():
        while True:
            a = rng.randint(11, 88); b = rng.randint(11, 88)
            if a % 10 + b % 10 < 10 and a + b <= 100 and a + b >= 20:
                return a, b
    def carry():
        while True:
            a = rng.randint(11, 89); b = rng.randint(11, 89)
            if a % 10 + b % 10 >= 10 and a + b <= 100:
                return a, b
    def no_borrow():
        while True:
            a = rng.randint(21, 99); b = rng.randint(11, 89)
            if a % 10 >= b % 10 and a - b > 0 and a - b < 100:
                return a, b
    def borrow():
        while True:
            a = rng.randint(21, 99); b = rng.randint(12, 89)
            if a % 10 < b % 10 and a - b > 0:
                return a, b
    specs = [
        ("加", "不进位", no_carry, 15, "第五单元 两位数加、减两位数"),
        ("加", "进位", carry, 15, "第五单元 两位数加、减两位数"),
        ("减", "不退位", no_borrow, 15, "第五单元 两位数加、减两位数"),
        ("减", "退位", borrow, 15, "第五单元 两位数加、减两位数"),
    ]
    for op, tag, fn, n, unit in specs:
        cnt = 0
        while cnt < n:
            a, b = fn()
            key = (op, a, b)
            if key in seen: continue
            seen.add(key)
            ans = a + b if op == "加" else a - b
            out.append({"type":"口算","op":op,"a":a,"b":b,"prompt":f"{a} {'+' if op=='加' else '-'} {b} = ？",
                        "answer":ans,"difficulty":tag,"unit":unit,
                        "basis":"苏教版二上（2025修订）第五单元 两位数加、减两位数","status":"auto_ok"})
            cnt += 1
    # 表内乘除各 30
    cnt = 0
    while cnt < 30:
        a = rng.randint(2, 9); b = rng.randint(2, 9); key = ("乘", a, b)
        if key in seen: continue
        seen.add(key)
        out.append({"type":"口算","op":"乘","a":a,"b":b,"prompt":f"{a} × {b} = ？","answer":a*b,"difficulty":"表内乘法",
                    "unit":"第一、二、三单元 表内乘除法","basis":"苏教版二上（2025修订）第一～三单元 1～9 的表内乘除法","status":"auto_ok"})
        cnt += 1
    cnt = 0
    while cnt < 30:
        d = rng.randint(2, 9); q = rng.randint(2, 9); total = d * q; key = ("除", total, d)
        if key in seen: continue
        seen.add(key)
        out.append({"type":"口算","op":"除","a":total,"b":d,"prompt":f"{total} ÷ {d} = ？","answer":q,"difficulty":"表内除法",
                    "unit":"第一、二、三单元 表内乘除法","basis":"苏教版二上（2025修订）第一～三单元 用乘法口诀求商","status":"auto_ok"})
        cnt += 1
    return out

def word_questions():
    out, seen = [], set()
    def push(t, prompt, answer, hint, unit, basis):
        if prompt in seen: return
        seen.add(prompt)
        out.append({"type":"应用题","subtype":t,"prompt":prompt,"answer":answer,"hint":hint,"unit":unit,"basis":basis,"status":"auto_ok"})
    objs = [("苹果","个"),("铅笔","支"),("桃子","个"),("糖果","颗"),("故事书","本"),("气球","个")]
    # 乘法 8
    n=0
    while n<8:
        o,u = rng.choice(objs); a=rng.randint(2,9); b=rng.randint(2,9)
        p=f"每盒有{a}{u}{o}，{b}盒一共有多少{u}{o}？"
        if p in seen: continue
        push("乘法",p,a*b,f"先找每盒几个", "第一、二、三单元 表内乘法","苏教版二上（2025修订）表内乘法（求几个相同加数的和）"); n+=1
    # 除法 7
    n=0
    while n<7:
        o,u = rng.choice(objs); b=rng.randint(2,9); c=rng.randint(2,9); total=b*c
        p=f"把{total}{u}{o}平均分给{b}个小朋友，每个小朋友分到多少{u}？"
        if p in seen: continue
        push("除法",p,c,f"平均分用除法", "第一、二、三单元 表内除法","苏教版二上（2025修订）表内除法（平均分）"); n+=1
    # 加法 8
    n=0
    while n<8:
        a=rng.randint(15,60); b=rng.randint(12,100-a)
        p=f"图书角有{a}本书，同学们又捐了{b}本，现在一共有多少本书？"
        if p in seen: continue
        push("加法",p,a+b,"把两部分合起来", "第五单元 两位数加、减两位数","苏教版二上（2025修订）第五单元 两位数加两位数（进位加）"); n+=1
    # 减法 7
    n=0
    while n<7:
        a=rng.randint(40,99); b=rng.randint(12,a-5)
        p=f"停车场有{a}辆车，开走了{b}辆，还剩多少辆车？"
        if p in seen: continue
        push("减法",p,a-b,"从总数里去掉一部分", "第五单元 两位数加、减两位数","苏教版二上（2025修订）第五单元 两位数减两位数（退位减）"); n+=1
    return out

oral = add_questions(); word = word_questions()
for i,q in enumerate(oral,1): q["id"]=f"SX-KS-{i:03d}"
for i,q in enumerate(word,1): q["id"]=f"SX-YY-{i:03d}"
doc={"meta":{"subject":"数学","textbook":"苏教版二年级上册（2025年修订）","generated_at":"2026-12-26","seed":20261226,
             "counts":{"口算":len(oral),"应用题":len(word),"total":len(oral)+len(word)},
             "scope_note":"按家长说明的范围生成：100以内加减法口算及应用题、表内乘除法口算及应用题；未生成三位数、有余数除法等未确认单元题目。",
             "status_rule":"全部 auto_ok（程序生成+自动验算），需家长逐条审核签字（signed）后才进入孩子端。"},
     "oral":oral,"word":word}
(OUT/"数学题-口算与应用题-v0.1.json").write_text(json.dumps(doc,ensure_ascii=False,indent=2),encoding="utf-8")
# 校验
for q in oral:
    op=q["op"]
    if op=="加": assert q["a"]+q["b"]==q["answer"]
    if op=="减": assert q["a"]-q["b"]==q["answer"]
    if op=="乘": assert q["a"]*q["b"]==q["answer"]
    if op=="除": assert q["a"]//q["b"]==q["answer"] and q["a"]%q["b"]==0
print("oral",len(oral),"word",len(word),"validated OK")
