# -*- coding: utf-8 -*-
"""生成苏教版二上数学题库（程序生成 + 自动校验）。
用法：python3 content/scripts/gen_math.py
范围：100 以内加减、表内乘除、认识三位数、有余数的除法、图文题。
家长已签字：原有 150 题（口算 120 + 应用题 30）2026-12-26 第一轮签字；新增 80 题（三位数 30 + 有余数除法 30 + 图文题 20）同日回复「新增数学签字」，全部 230 题 status=signed。
"""
import json, random
from pathlib import Path

rng = random.Random(20261226)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "content" / "数学"
OUT.mkdir(parents=True, exist_ok=True)

SIGN_INFO = {"signed_by": "家长", "signed_at": "2026-12-26", "sign_note": "家长回复「数学同意签字」"}
SIGN_INFO_V2 = {"signed_by": "家长", "signed_at": "2026-12-26", "sign_note": "家长回复「新增数学签字」"}


def add_questions():
    seen, out = set(), []

    def no_carry():
        while True:
            a = rng.randint(11, 88); b = rng.randint(11, 88)
            if a % 10 + b % 10 < 10 and 20 <= a + b <= 100:
                return a, b

    def carry():
        while True:
            a = rng.randint(11, 89); b = rng.randint(11, 89)
            if a % 10 + b % 10 >= 10 and a + b <= 100:
                return a, b

    def no_borrow():
        while True:
            a = rng.randint(21, 99); b = rng.randint(11, 89)
            if a % 10 >= b % 10 and 0 < a - b < 100:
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
            if key in seen:
                continue
            seen.add(key)
            ans = a + b if op == "加" else a - b
            out.append({"type": "口算", "op": op, "a": a, "b": b,
                        "prompt": f"{a} {'+' if op == '加' else '-'} {b} = ？",
                        "answer": ans, "difficulty": tag, "unit": unit,
                        "basis": "苏教版二上（2025修订）第五单元 两位数加、减两位数",
                        "source": "程序生成+自动验算", "status": "signed", **SIGN_INFO})
            cnt += 1
    cnt = 0
    while cnt < 30:
        a = rng.randint(2, 9); b = rng.randint(2, 9); key = ("乘", a, b)
        if key in seen:
            continue
        seen.add(key)
        out.append({"type": "口算", "op": "乘", "a": a, "b": b, "prompt": f"{a} × {b} = ？",
                    "answer": a * b, "difficulty": "表内乘法", "unit": "第一、二、三单元 表内乘除法",
                    "basis": "苏教版二上（2025修订）第一～三单元 1～9 的表内乘除法",
                    "source": "程序生成+自动验算", "status": "signed", **SIGN_INFO})
        cnt += 1
    cnt = 0
    while cnt < 30:
        d = rng.randint(2, 9); q = rng.randint(2, 9); total = d * q; key = ("除", total, d)
        if key in seen:
            continue
        seen.add(key)
        out.append({"type": "口算", "op": "除", "a": total, "b": d, "prompt": f"{total} ÷ {d} = ？",
                    "answer": q, "difficulty": "表内除法", "unit": "第一、二、三单元 表内乘除法",
                    "basis": "苏教版二上（2025修订）第一～三单元 用乘法口诀求商",
                    "source": "程序生成+自动验算", "status": "signed", **SIGN_INFO})
        cnt += 1
    return out


def word_questions():
    out, seen = [], set()

    def push(t, prompt, answer, hint, unit, basis):
        if prompt in seen:
            return
        seen.add(prompt)
        out.append({"type": "应用题", "subtype": t, "prompt": prompt, "answer": answer, "hint": hint,
                    "unit": unit, "basis": basis, "source": "程序生成+自动验算",
                    "status": "signed", **SIGN_INFO})

    objs = [("苹果", "个"), ("铅笔", "支"), ("桃子", "个"), ("糖果", "颗"), ("故事书", "本"), ("气球", "个")]
    n = 0
    while n < 8:
        o, u = rng.choice(objs); a = rng.randint(2, 9); b = rng.randint(2, 9)
        p = f"每盒有{a}{u}{o}，{b}盒一共有多少{u}{o}？"
        if p in seen:
            continue
        push("乘法", p, a * b, "先找每盒几个", "第一、二、三单元 表内乘法",
             "苏教版二上（2025修订）表内乘法（求几个相同加数的和）"); n += 1
    n = 0
    while n < 7:
        o, u = rng.choice(objs); b = rng.randint(2, 9); c = rng.randint(2, 9); total = b * c
        p = f"把{total}{u}{o}平均分给{b}个小朋友，每个小朋友分到多少{u}？"
        if p in seen:
            continue
        push("除法", p, c, "平均分用除法", "第一、二、三单元 表内除法",
             "苏教版二上（2025修订）表内除法（平均分）"); n += 1
    n = 0
    while n < 8:
        a = rng.randint(15, 60); b = rng.randint(12, 100 - a)
        p = f"图书角有{a}本书，同学们又捐了{b}本，现在一共有多少本书？"
        if p in seen:
            continue
        push("加法", p, a + b, "把两部分合起来", "第五单元 两位数加、减两位数",
             "苏教版二上（2025修订）第五单元 两位数加两位数（进位加）"); n += 1
    n = 0
    while n < 7:
        a = rng.randint(40, 99); b = rng.randint(12, a - 5)
        p = f"停车场有{a}辆车，开走了{b}辆，还剩多少辆车？"
        if p in seen:
            continue
        push("减法", p, a - b, "从总数里去掉一部分", "第五单元 两位数加、减两位数",
             "苏教版二上（2025修订）第五单元 两位数减两位数（退位减）"); n += 1
    return out


# ---------------- 第四单元 认识三位数 ----------------
DIG = "零一二三四五六七八九"


def cn3(n):
    """100~999 的中文读法（如 608→六百零八，350→三百五十，500→五百）。"""
    assert 100 <= n <= 999
    h, rest = divmod(n, 100)
    s = DIG[h] + "百"
    if rest == 0:
        return s
    t, u = divmod(rest, 10)
    if t == 0:
        return s + "零" + DIG[u]
    if u == 0:
        return s + DIG[t] + "十"
    return s + DIG[t] + "十" + DIG[u]


def three_digit():
    out, seen = [], set()
    U = "第四单元 认识三位数"
    BASIS = "苏教版二上（2025修订）第四单元 认识三位数（1000 以内数的认识）"

    def push(sub, prompt, answer, check, hint):
        if prompt in seen:
            return False
        seen.add(prompt)
        out.append({"type": "三位数", "subtype": sub, "prompt": prompt, "answer": answer, "check": check,
                    "hint": hint, "unit": U, "basis": BASIS, "source": "程序生成+自动校验", "status": "signed", **SIGN_INFO_V2})
        return True

    # 组成（4）
    comp = [(3, 0, 5), (6, 4, 8), (9, 7, 0), (5, 2, 6)]
    for h, t, u in comp:
        n = h * 100 + t * 10 + u
        push("数的组成", f"由 {h} 个百、{t} 个十和 {u} 个一组成的数是（ ）。", str(n),
             {"n": n, "h": h, "t": t, "u": u}, "百位上是几个百，十位上是几个十，个位上是几个一")

    # 数位（4）
    nums = [472, 308, 960, 815]
    for n in nums:
        h, t, u = n // 100, n // 10 % 10, n % 10
        push("数位", f"{n} 的百位上是（ ），十位上是（ ），个位上是（ ）。", f"{h},{t},{u}",
             {"n": n, "h": h, "t": t, "u": u}, "从右边起：第一位是个位，第二位是十位，第三位是百位")

    # 写数（4）
    for n in [605, 380, 450, 709]:
        push("写数", f"{cn3(n)} 写作（ ）。", str(n), {"n": n, "cn": cn3(n)}, "几百写百位，几十写十位，几个写个位；哪一位上一个也没有就写 0")

    # 读数（4）
    for n in [506, 290, 720, 843]:
        push("读数", f"{n} 读作（ ）。", cn3(n), {"n": n, "cn": cn3(n)}, "百位读几百；中间有 0 读“零”；末尾的 0 不读")

    # 比较大小（8，含 1 题相等）
    pairs = [(456, 465), (708, 780), (999, 909), (350, 305), (620, 598), (877, 878), (1000, 999), (560, 560)]
    for a, b in pairs:
        if a > b:
            sym = "＞"
        elif a < b:
            sym = "＜"
        else:
            sym = "＝"
        push("比较大小", f"在○里填“＞”“＜”或“＝”：{a} ○ {b}", sym, {"a": a, "b": b, "sym": sym},
             "先比百位，百位相同再比十位，十位相同再比个位")

    # 相邻数（3）
    for n in [300, 459, 810]:
        push("相邻数", f"与 {n} 相邻的两个数是（ ）和（ ）。", f"{n - 1},{n + 1}", {"n": n},
             f"相邻就是比 {n} 少 1 和多 1")

    # 找规律（3）
    for x, s in [(298, 1), (450, 10), (600, 100)]:
        seq = [x, x + s, x + 2 * s, x + 3 * s]
        push("找规律", f"按规律填数：{seq[0]}，{seq[1]}，（ ），{seq[3]}。", str(seq[2]),
             {"seq": seq, "s": s, "blank_index": 2}, f"后一个数比前一个数{'多' if s > 0 else '少'} {abs(s)}")
    assert len(out) == 30, len(out)
    return out


# ---------------- 第六单元 有余数的除法 ----------------
def remainder():
    out, seen = [], set()
    U = "第六单元 有余数的除法"
    BASIS = "苏教版二上（2025修订）第六单元 有余数的除法（余数一定比除数小）"

    def push(sub, prompt, answer, check, hint, kind="计算"):
        if prompt in seen:
            return False
        seen.add(prompt)
        out.append({"type": "有余数除法", "subtype": sub, "kind": kind, "prompt": prompt, "answer": answer,
                    "check": check, "hint": hint, "unit": U, "basis": BASIS,
                    "source": "程序生成+自动校验", "status": "signed", **SIGN_INFO_V2})
        return True

    # 计算（12）：a ÷ b = q …… r
    pairs = [(17, 5), (23, 4), (38, 6), (29, 7), (44, 9), (31, 8), (50, 7), (26, 3), (35, 6), (53, 8), (47, 9), (65, 7)]
    assert len(pairs) == 12
    for a, b in pairs:
        q, r = divmod(a, b)
        assert r > 0
        push("有余数除法计算", f"{a} ÷ {b} = （ ）……（ ）", f"{q}……{r}",
             {"a": a, "b": b, "q": q, "r": r}, f"想：{b} 乘几最接近 {a} 又不超过 {a}")

    # 填空（10）：求被除数 4、求除数 3、最大余数 3
    for b, q, r in [(6, 4, 3), (7, 5, 2), (8, 6, 5), (9, 3, 4)]:
        a = b * q + r
        push("求被除数", f"（ ）÷ {b} = {q} …… {r}", str(a), {"a": a, "b": b, "q": q, "r": r},
             "被除数 = 除数 × 商 + 余数", kind="填空")
    for a, q, r in [(38, 5, 3), (46, 6, 4), (58, 7, 2)]:
        b = (a - r) // q
        assert b * q + r == a and 0 < r < b
        push("求除数", f"{a} ÷ （ ） = {q} …… {r}", str(b), {"a": a, "b": b, "q": q, "r": r},
             "除数 = （被除数 − 余数）÷ 商", kind="填空")
    for b, q in [(5, 4), (8, 3), (9, 2)]:
        rmax = b - 1
        a = b * q + rmax
        push("余数最大", f"在 □ ÷ {b} = {q} …… △ 中，余数最大是（ ），这时被除数是（ ）。", f"{rmax},{a}",
             {"b": b, "q": q, "rmax": rmax, "a": a}, "余数一定比除数小，最大余数比除数少 1", kind="填空")

    # 应用题（8）
    def push_word(sub, prompt, answer, check, hint):
        push(sub, prompt, answer, check, hint, kind="应用题")

    # 1 装盘
    b, q, r = 6, 4, 2; a = b * q + r
    push_word("有余数·装盘", f"有 {a} 个苹果，每 {b} 个装一盘，可以装几盘，还剩几个？",
              f"{q}盘，还剩{r}个", {"a": a, "b": b, "q": q, "r": r}, "先想：6 乘几最接近 26")
    # 2 分铅笔
    b, q, r = 7, 3, 4; a = b * q + r
    push_word("有余数·平均分", f"老师有 {a} 支铅笔，平均分给 {b} 个小朋友，每人分几支，还剩几支？",
              f"每人{q}支，还剩{r}支", {"a": a, "b": b, "q": q, "r": r}, "平均分用除法，商是每人分到的支数")
    # 3-4 划船（进一法）
    for a, b in [(31, 7), (43, 8)]:
        q, r = divmod(a, b)
        assert r > 0
        push_word("有余数·进一法", f"有 {a} 名同学去划船，每条船最多坐 {b} 人，至少需要几条船？",
                  f"{q + 1}条", {"a": a, "b": b, "q": q, "r": r, "need": q + 1},
                  "剩下的同学也要坐一条船，所以商再加 1")
    # 5 书架（进一法）
    a, b = 39, 9; q, r = divmod(a, b)
    push_word("有余数·进一法", f"有 {a} 本书，每个书架放 {b} 本，至少需要几个书架？",
              f"{q + 1}个", {"a": a, "b": b, "q": q, "r": r, "need": q + 1},
              "剩下的书也要再放一个书架，商加 1")
    # 6 跳绳（去尾法）
    a, b = 27, 4; q, r = divmod(a, b)
    push_word("有余数·去尾法", f"有 {a} 米彩带，每 {b} 米做一根跳绳，最多可以做几根，还剩几米？",
              f"{q}根，还剩{r}米", {"a": a, "b": b, "q": q, "r": r}, "不够 4 米就做不成一根，只取商")
    # 7 周期排列
    a = 25; idx = (a - 1) % 3; shapes = ["△", "○", "□"]; ans = shapes[idx]
    push_word("有余数·周期", f"按 △○□ 的顺序排列，第 {a} 个图形是什么？", ans,
              {"a": a, "pattern": shapes, "index": idx}, "每 3 个图形一组，看 25 ÷ 3 的余数")
    # 8 分桃子
    a, b = 29, 8; q, r = divmod(a, b)
    push_word("有余数·平均分", f"有 {a} 个桃子，平均放在 {b} 个盘子里，每盘放几个，还剩几个？",
              f"每盘{q}个，还剩{r}个", {"a": a, "b": b, "q": q, "r": r}, "平均分用除法，商是每盘个数")
    assert len(out) == 30, len(out)
    return out


# ---------------- 图文题（emoji 图 + 文字对照，图示数量与题干一致） ----------------
def picture():
    out, seen = [], set()

    def push(sub, prompt, answer, figure, check, hint):
        if prompt in seen:
            return False
        seen.add(prompt)
        out.append({"type": "图文题", "subtype": sub, "prompt": prompt, "answer": answer,
                    "figure": figure, "check": check, "hint": hint,
                    "unit": "综合（表内乘除、有余数、100 以内加减）",
                    "basis": "苏教版二上（2025修订）表内乘除法 / 100 以内加减法 / 有余数的除法",
                    "source": "程序生成+自动校验（emoji 图示）", "status": "signed", **SIGN_INFO_V2})
        return True

    def fig(emoji, rows, alt):
        assert all(len(r) > 0 for r in rows)
        return {"kind": "emoji", "emoji": emoji, "rows": rows, "alt": alt}

    # A 乘加 3 + 乘减 2
    for g, per, extra, emoji in [(3, 4, 2, "🍎"), (2, 5, 3, "🍬"), (4, 3, 1, "⭐")]:
        ans = g * per + extra
        rows = [" ".join(emoji * per for _ in range(g)), emoji * extra]
        alt = f"{g} 组{emoji}，每组 {per} 个，另外还有 {extra} 个"
        push("看图列式·乘加", f"每盘有 {per} 个{emoji}，有 {g} 盘，盘外还有 {extra} 个，一共有多少个？", ans,
             fig(emoji, rows, alt), {"groups": g, "per": per, "extra": extra, "ans": ans},
             "先算几盘一共多少个，再加上盘外的")
    for g, per, less, emoji in [(3, 5, 2, "🍭"), (4, 4, 3, "🍊")]:
        ans = g * per - less
        rows = [" ".join(emoji * per for _ in range(g))]
        alt = f"{g} 组{emoji}，每组 {per} 个，一共 {g * per} 个"
        push("看图列式·乘减", f"每袋有 {per} 个{emoji}，有 {g} 袋，拿走 {less} 个，还剩多少个？", ans,
             fig(emoji, rows, alt), {"groups": g, "per": per, "less": less, "ans": ans},
             "先算一共有多少个，再减去拿走的")
    # B 平均分 5
    for per, g, emoji in [(3, 4, "⭐"), (4, 3, "🍪"), (2, 5, "🐟"), (5, 2, "🌸"), (6, 3, "🟠")]:
        n = per * g
        rows = [" ".join(emoji * per for _ in range(g))]
        alt = f"{n} 个{emoji}，平均分成 {g} 组"
        push("看图平均分", f"有 {n} 个{emoji}，平均分成 {g} 组，每组有多少个？", per,
             fig(emoji, rows, alt), {"n": n, "groups": g, "per": per},
             "平均分用除法；看图，每组分到同样多")
    # C 有余数 5
    for g, q, r, emoji in [(4, 3, 2, "🔺"), (5, 2, 3, "🔵"), (3, 4, 1, "🍑"), (6, 2, 4, "🌟"), (4, 5, 3, "🐰")]:
        n = g * q + r
        rows = [emoji * n]
        alt = f"{n} 个{emoji}（还没有分组）"
        push("看图有余数", f"有 {n} 个{emoji}，每 {g} 个圈一组，可以圈成几组，还剩几个？",
             f"{q}组，还剩{r}个", fig(emoji, rows, alt), {"n": n, "g": g, "q": q, "r": r},
             "每 g 个一组，看里面有几个 g，剩下的不够一组")
    # D 比多少 5（两行数量都精确显示）
    for a, b, emoji in [(8, 13, "🌻"), (12, 7, "🍄"), (9, 15, "🐤"), (14, 6, "🍓"), (11, 11, "🐞")]:
        rows = [emoji * a, emoji * b]
        if b == a:
            prompt = f"第一行有 {a} 个{emoji}，第二行有 {b} 个{emoji}，两行相差多少个？"
            ans = 0; check = {"a": a, "b": b, "ans": 0, "rel": "equal"}; hint = "同样多，相差 0 个"
        elif b > a:
            prompt = f"第一行有 {a} 个{emoji}，第二行有 {b} 个{emoji}，第二行比第一行多多少个？"
            ans = b - a; check = {"a": a, "b": b, "ans": ans, "rel": "more"}; hint = "用多的个数减去少的个数"
        else:
            prompt = f"第一行有 {a} 个{emoji}，第二行有 {b} 个{emoji}，第二行比第一行少多少个？"
            ans = a - b; check = {"a": a, "b": b, "ans": ans, "rel": "less"}; hint = "用多的个数减去少的个数"
        alt = f"第一行 {a} 个{emoji}，第二行 {b} 个{emoji}"
        push("看图比多少", prompt, ans, fig(emoji, rows, alt), check, hint)
    assert len(out) == 20, len(out)
    return out


oral = add_questions(); word = word_questions(); sw = three_digit(); ys = remainder(); tw = picture()
for i, q in enumerate(oral, 1): q["id"] = f"SX-KS-{i:03d}"
for i, q in enumerate(word, 1): q["id"] = f"SX-YY-{i:03d}"
for i, q in enumerate(sw, 1): q["id"] = f"SX-SW-{i:03d}"
for i, q in enumerate(ys, 1): q["id"] = f"SX-YS-{i:03d}"
for i, q in enumerate(tw, 1): q["id"] = f"SX-TW-{i:03d}"

doc = {
    "meta": {
        "subject": "数学", "textbook": "苏教版二年级上册（2025年修订）",
        "generated_at": "2026-12-26", "seed": 20261226,
        "counts": {"口算": len(oral), "应用题": len(word), "三位数": len(sw), "有余数除法": len(ys),
                   "图文题": len(tw), "total": len(oral) + len(word) + len(sw) + len(ys) + len(tw),
                   "signed": len(oral) + len(word) + len(sw) + len(ys) + len(tw), "auto_ok": 0,
                   "signed_round1": len(oral) + len(word), "signed_round2": len(sw) + len(ys) + len(tw)},
        "scope_note": "按家长 2026-12-26 确认范围生成：100 以内加减口算及应用题、表内乘除法口算及应用题、认识三位数、有余数的除法、图文题。未生成：算盘、七巧板、方向、人民币购物等需实物/图示配套的内容。",
        "status_rule": "全部 230 题已由家长签字 status=signed：第一轮 150 题（口算 120 + 应用题 30，2026-12-26「数学同意签字」）；第二轮新增 80 题（三位数 30 + 有余数除法 30 + 图文题 20，2026-12-26「新增数学签字」）。全部可进入孩子端。",
    },
    "oral": oral, "word": word, "three_digit": sw, "remainder": ys, "picture": tw,
}
(OUT / "数学题库-苏教二上-v0.2.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")

# ---------------- 校验 ----------------
for q in oral:
    op = q["op"]
    if op == "加": assert q["a"] + q["b"] == q["answer"] <= 100
    if op == "减": assert q["a"] - q["b"] == q["answer"] > 0
    if op == "乘": assert q["a"] * q["b"] == q["answer"] and 2 <= q["a"] <= 9 and 2 <= q["b"] <= 9
    if op == "除": assert q["a"] // q["b"] == q["answer"] and q["a"] % q["b"] == 0
for q in sw:
    c = q["check"]
    if q["subtype"] == "数的组成":
        assert c["h"] * 100 + c["t"] * 10 + c["u"] == c["n"] and q["answer"] == str(c["n"])
    elif q["subtype"] == "数位":
        n = c["n"]; assert (n // 100, n // 10 % 10, n % 10) == (c["h"], c["t"], c["u"])
    elif q["subtype"] in ("写数", "读数"):
        assert cn3(c["n"]) == c["cn"]
        if q["subtype"] == "写数": assert q["answer"] == str(c["n"])
        else: assert q["answer"] == cn3(c["n"])
    elif q["subtype"] == "比较大小":
        exp = "＞" if c["a"] > c["b"] else ("＜" if c["a"] < c["b"] else "＝")
        assert q["answer"] == exp == c["sym"]
    elif q["subtype"] == "相邻数":
        assert q["answer"] == f"{c['n'] - 1},{c['n'] + 1}"
    elif q["subtype"] == "找规律":
        seq = c["seq"]; assert seq[2] == seq[1] + c["s"] and seq[3] == seq[2] + c["s"] and q["answer"] == str(seq[2])
for q in ys:
    c = q["check"]; st = q["subtype"]
    if st == "有余数除法计算":
        assert c["a"] == c["b"] * c["q"] + c["r"] and 0 < c["r"] < c["b"] and q["answer"] == f"{c['q']}……{c['r']}"
    elif st == "求被除数":
        assert c["a"] == c["b"] * c["q"] + c["r"] and q["answer"] == str(c["a"])
    elif st == "求除数":
        assert c["a"] == c["b"] * c["q"] + c["r"] and 0 < c["r"] < c["b"] and q["answer"] == str(c["b"])
    elif st == "余数最大":
        assert c["rmax"] == c["b"] - 1 and c["a"] == c["b"] * c["q"] + c["rmax"] and q["answer"] == f"{c['rmax']},{c['a']}"
    elif st == "有余数·周期":
        shapes = c["pattern"]
        assert q["answer"] == shapes[(c["a"] - 1) % len(shapes)] and c["index"] == (c["a"] - 1) % len(shapes)
    else:
        assert c["a"] == c["b"] * c["q"] + c["r"] and 0 <= c["r"] < c["b"]
        if "need" in c:
            assert c["need"] == c["q"] + 1
for q in tw:
    c = q["check"]; rows = q["figure"]["rows"]
    if q["subtype"] == "看图列式·乘加":
        assert c["groups"] * c["per"] + c["extra"] == c["ans"] == q["answer"]
        assert [len(r.replace(" ", "")) for r in rows] == [c["groups"] * c["per"], c["extra"]]
    elif q["subtype"] == "看图列式·乘减":
        assert c["groups"] * c["per"] - c["less"] == c["ans"] == q["answer"]
        assert len(rows[0].replace(" ", "")) == c["groups"] * c["per"]
    elif q["subtype"] == "看图平均分":
        assert c["n"] == c["groups"] * c["per"] == len(rows[0].replace(" ", "")) and q["answer"] == c["per"]
    elif q["subtype"] == "看图有余数":
        assert c["n"] == c["g"] * c["q"] + c["r"] and 0 < c["r"] < c["g"] and q["answer"] == f"{c['q']}组，还剩{c['r']}个"
        assert len(rows[0]) == c["n"]
    elif q["subtype"] == "看图比多少":
        assert [len(r) for r in rows] == [c["a"], c["b"]]
        exp = abs(c["a"] - c["b"]); assert exp == c["ans"] == q["answer"]
assert len({q["prompt"] for q in sw}) == 30 and len({q["prompt"] for q in ys}) == 30 and len({q["prompt"] for q in tw}) == 20
print("oral", len(oral), "word", len(word), "three_digit", len(sw), "remainder", len(ys), "picture", len(tw), "validated OK")
