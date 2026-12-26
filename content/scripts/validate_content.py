# -*- coding: utf-8 -*-
"""内容自检：语文词表（印刷+手写）、数学题库、英语自然拼读、审核台账。
运行：python3 content/scripts/validate_content.py
"""
import json, csv, sys, re
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parents[2]
ok = True


def check(cond, msg):
    global ok
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        ok = False


# ---------------- 语文 ----------------
cn = json.load(open(ROOT / "content/语文/词语表-统编二上-2025.json", encoding="utf-8"))
ls = cn["lessons"]
printed = sum(len(l["words"]) for l in ls)
hand = sum(l["handwritten_count"] for l in ls)
check(len(ls) == 27, f"语文课次 27（含第7、18课古诗二首）：实际 {len(ls)}")
check(printed == cn["meta"]["printed_total"] == 236, f"印刷词表 236 词（与书页标注 236 一致）：{printed}")
check(hand == cn["meta"]["handwritten_total"] == 110, f"手写补充词 110 条（原 110，家长核对删除「犬」后 109，2026-12-26 晚第2单元识字4 增补「初次」至 110）：{hand}")
check(cn["meta"]["total"] == 346 and cn["meta"]["counts"]["total"] == 346, "语文词条合计 346（印刷 236 + 手写 110）")
_l9 = next(x for x in ls if x["id"] == "YW-CB-4-9")
check(_l9["handwritten_count"] == 8 and "犬" not in [h["word"] for h in _l9["handwritten"]], "第9课手写词 8 个且不含「犬」")
check(all(l["count"] == len(l["words"]) and l["handwritten_count"] == len(l["handwritten"]) for l in ls), "各课 count 与列表长度一致")
check(cn["meta"]["book_stated_total"] == 236, "书页标注 236 已记录")
words_all = [w for l in ls for w in l["words"]]
hand_all = [h["word"] for l in ls for h in l["handwritten"]]
check("宽广" in words_all and "金桂" not in words_all, "宽广 归印刷；金桂 归手写补充")
check("犬" not in hand_all, "手写词「犬」已按家长核对删除（第9课）")
check("金桂" in hand_all and "年轻" in hand_all and "五谷" in hand_all and "初次" in hand_all and "孤舟" in hand_all, "手写补充词抽查存在（金桂/年轻/五谷/初次/孤舟）")
check("五谷丰登" not in hand_all and "年轮" not in hand_all, "手写词「五谷丰登」「年轮」已按家长核对更正（五谷/年轻）")
_l4 = next(x for x in ls if x["id"] == "YW-CB-2-识字4")
check([h["word"] for h in _l4["handwritten"]] == ["大家", "肥肉", "五谷", "过年", "初次"] and _l4["handwritten_count"] == 5, "第2单元识字4《田家四季歌》手写词 5 个：大家/肥肉/五谷/过年/初次")
check(len(set(words_all)) == 236, "印刷词表 236 词无重复")
check(all(len(w) >= 1 for w in words_all + hand_all), "词条无空串")
check(all(l["status"] == "signed" for l in ls) and cn["meta"]["sign"]["signed_by"] == "家长", "语文 27 课次全部 signed（家长 2026-12-26 语文签字）")
for no in ("7", "18"):
    l = next(x for x in ls if x["lesson_no"] == no)
    check(l["words"] == [] and l["handwritten_count"] > 0 and l["title"] == "古诗二首", f"第{no}课古诗二首仅手写补充词")
vflag = [h["word"] for l in ls for h in l["handwritten"] if h["verify"]]
check(len(vflag) == 7, f"低置信手写词 7 条仍标 verify 留痕（{ '、'.join(vflag) }）")
# 同课印刷词与手写词不重
dup_same = [(l["lesson_no"], w) for l in ls for w in l["handwritten"] if w["word"] in l["words"]]
check(not dup_same, f"同课手写词不与印刷词重复（异常：{dup_same[:3]}）")

# ---------------- 语文·识字表 ----------------
sz = json.load(open(ROOT / "content/语文/识字表-统编二上-2025.json", encoding="utf-8"))
gs = sz["groups"]
zc = [c for g in gs for c in g["characters"]]
secs = Counter(g["section"] for g in gs)
check(len(gs) == 35 and secs == {"阅读": 23, "识字": 4, "语文园地": 8}, f"识字表 35 组（阅读23/识字4/语文园地8）：{dict(secs)}")
check(len(zc) == sz["meta"]["printed_total"] == 482, f"识字表印刷 482 字：{len(zc)}")
polys = [c for c in zc if c.get("polyphone")]
check(len(polys) == sz["meta"]["polyphone_total"] == 22, f"蓝色多音字 22 个（不计入）：{len(polys)}")
check(len(zc) - len(polys) == sz["meta"]["count_total"] == sz["meta"]["book_stated_total"] == 460, "识字表 460 生字与书页标注「共460个生字」一致（482 - 22）")
check(all(g["count"] == len(g["characters"]) and g["polyphone_count"] == sum(1 for c in g["characters"] if c.get("polyphone")) for g in gs), "识字表各组 count/polyphone_count 与列表一致")
check([c["id"] for c in zc] == [f"YW-SZ-{i:03d}" for i in range(1, 483)], "识字表 482 条 ID 按书页顺序连续唯一")
check(all(len(c["char"]) == 1 and "\u4e00" <= c["char"] <= "\u9fff" for c in zc), "识字表每条形为一个汉字")
py_re = re.compile(r"^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹ]+$")
check(all(py_re.match(c["pinyin"]) for c in zc), "识字表拼音字符与声调标注合法")
check(len({(c["char"], c["pinyin"]) for c in zc}) == 482, "识字表（字, 拼音）482 个均不重复")
dupchars = sorted(ch for ch, n in Counter(c["char"] for c in zc).items() if n > 1)
check(dupchars == sorted(["号", "铺", "盛", "似", "冲"]), f"同字异音 5 字按课本重复列出：{'、'.join(dupchars)}")
POLY = {"教": "jiāo", "没": "mò", "种": "zhǒng", "为": "wéi", "得": "dé", "行": "háng", "场": "cháng",
        "转": "zhuàn", "都": "dū", "好": "hǎo", "干": "gān", "分": "fēn", "更": "gèng", "号": "háo",
        "当": "dàng", "斗": "dòu", "觉": "jué", "铺": "pū", "盛": "chéng", "似": "sì", "朝": "cháo", "冲": "chòng"}
check({c["char"]: c["pinyin"] for c in polys} == POLY, "22 个多音字读音与课本标注一致（教jiāo/没mò/种zhǒng/为wéi/…/冲chòng）")
check(any(c["char"] == "订" and c["pinyin"] == "dìng" for c in zc) and any(c["char"] == "钉" and c["pinyin"] == "dìng" for c in zc), "订（语文园地四）与钉（第10课）已放大核对，均记 dìng")
check(any(c["char"] == "似" and c["pinyin"] == "shì" for c in zc) and any(c["char"] == "似" and c["pinyin"] == "sì" and c.get("polyphone") for c in zc), "似：第17课 shì（非多音字）/ 第18课 sì*（蓝字）")
check(all(g["status"] == "needs_parent" for g in gs), "识字表 35 组全部 needs_parent（待家长核对拼音/字形后签字）")
check(sz["meta"]["transcribed_at"] == "2026-12-26" and "p108-112" in sz["meta"]["pages"], "识字表转录日期与页码已记录")

# ---------------- 语文·写字表 ----------------
xz = json.load(open(ROOT / "content/语文/写字表-统编二上-2025.json", encoding="utf-8"))
xg = xz["groups"]
xc = [c for g in xg for c in g["characters"]]
xsec = Counter(g["section"] for g in xg)
check(len(xg) == 35 and xsec == {"阅读": 23, "识字": 4, "语文园地": 8}, f"写字表 35 组（阅读23/识字4/语文园地8）：{dict(xsec)}")
check(len(xc) == xz["meta"]["printed_total"] == xz["meta"]["book_stated_total"] == 250, f"写字表 250 字与书页「共250个字」一致：{len(xc)}")
check([c["id"] for c in xc] == [f"YW-XZ-{i:03d}" for i in range(1, 251)], "写字表 250 条 ID 按书页顺序连续唯一")
check(len({c["char"] for c in xc}) == 250, "写字表 250 字互不重复（无重字）")
check(all(len(c["char"]) == 1 and "\u4e00" <= c["char"] <= "\u9fff" for c in xc), "写字表每条形为一个汉字")
check(all(py_re.match(c["pinyin"]) for c in xc), "写字表拼音字符与声调标注合法")
check(all(g["count"] == len(g["characters"]) and g["polyphone_count"] == sum(1 for c in g["characters"] if c.get("polyphone")) for g in xg), "写字表各组 count/polyphone_count 与列表一致")
xsec_n = Counter()
for g in xg:
    xsec_n[g["section"]] += g["count"]
check((xsec_n["阅读"], xsec_n["识字"], xsec_n["语文园地"]) == (195, 35, 20), f"写字表字数分布 阅读195/识字35/园地20：{dict(xsec_n)}")
check(len({g["id"] for g in xg}) == 35 and [g["id"].replace("YW-XZ", "YW-SZ") for g in xg] == [g["id"] for g in gs], "写字表 35 组 id 与识字表分组一一对应（同后缀可关联）")
check([g["title"] for g in xg] == [g["title"] for g in gs], "写字表各组标题与识字表一致（同一教材目录）")
xpolys = [c for c in xc if c.get("polyphone")]
check(len(xpolys) == xz["meta"]["polyphone_total"] == 36, f"写字表多音字标记 36 个：{len(xpolys)}")
XPOLY = {"哪": "nǎ", "作": "zuò", "别": "bié", "发": "fā", "转": "zhuǎn", "夹": "jiā", "处": "chù", "柏": "bǎi",
         "提": "tí", "吗": "ma", "啊": "a", "给": "gěi", "曲": "qǔ", "数": "shǔ", "尽": "jìn", "钉": "dìng",
         "号": "hào", "观": "guān", "呀": "ya", "答": "dá", "种": "zhòng", "吧": "ba", "奇": "qí", "难": "nán",
         "令": "lìng", "似": "sì", "论": "lùn", "切": "qiè", "散": "sàn", "要": "yào", "得": "dé", "谁": "shuí",
         "宁": "níng", "仔": "zǐ", "拉": "lā", "呢": "ne"}
check({c["char"]: c["pinyin"] for c in xpolys} == XPOLY, "写字表 36 个多音字读音与印刷注音一致（转zhuǎn/钉dìng/似sì/得dé/种zhòng/号hào…）")
check(all(not c.get("polyphone") for c in xc if c["char"] in "两升海识块树拍季丑宝晚图依仙湖区份话阵棵楼同忘反绝船步伙拿纸游"), "常读单音字未被误标多音字（抽查）")
_xm = {c["char"]: c["pinyin"] for c in xc}
check(_xm["转"] == "zhuǎn" and _xm["发"] == "fā" and _xm["种"] == "zhòng" and _xm["似"] == "sì" and _xm["得"] == "dé" and _xm["号"] == "hào", "易混多音字按重点核对：转zhuǎn/发fā/种zhòng/似sì/得dé/号hào")
check(_xm["钉"] == "dìng" and _xm["尽"] == "jìn" and _xm["曲"] == "qǔ" and _xm["数"] == "shǔ", "钉dìng（第10课）/尽jìn/曲qǔ/数shǔ 与照片一致")
_sz_by = {}
for _g in gs:
    for _c in _g["characters"]:
        _sz_by.setdefault(_c["char"], []).append((_c["pinyin"], bool(_c.get("polyphone"))))
_shared_poly = sorted(c["char"] for c in xc if c.get("polyphone") and any(f for _, f in _sz_by.get(c["char"], [])))
check(_shared_poly == sorted(["号", "种", "得", "转", "似"]), f"与识字表蓝色多音字交叉命中 5 字：{'、'.join(_shared_poly)}")
check(all(any(p == c["pinyin"] for p, _ in _sz_by[c["char"]]) for c in xc if not c.get("polyphone") and c["char"] in _sz_by), "写字表单音字读音与识字表一致")
check(all(g["status"] == "needs_parent" for g in xg), "写字表 35 组全部 needs_parent（待家长核对拼音/字形后签字）")
check(xz["meta"]["transcribed_at"] == "2026-12-26" and "p113-115" in xz["meta"]["pages"], "写字表转录日期与页码已记录")
_xp = Counter(c["char"] for c in xc)
check(max(_xp.values()) == 1, "写字表无同字异音重复列字（与识字表不同）")

# ---------------- 数学 ----------------
m = json.load(open(ROOT / "content/数学/数学题库-苏教二上-v0.2.json", encoding="utf-8"))
cnt = m["meta"]["counts"]
check((len(m["oral"]), len(m["word"]), len(m["three_digit"]), len(m["remainder"]), len(m["picture"])) == (120, 30, 30, 30, 20),
      "数学题量：口算120 应用题30 三位数30 有余数30 图文20")
check(cnt["total"] == 230 and cnt["signed"] == 230 and cnt["auto_ok"] == 0 and cnt["signed_round1"] == 150 and cnt["signed_round2"] == 80, f"数学计数：总230 全部 signed（首轮150+新增80）（实际 {cnt}）")

errs = []
for q in m["oral"]:
    okq = {
        "加": q["a"] + q["b"] == q["answer"] <= 100,
        "减": q["a"] - q["b"] == q["answer"] > 0,
        "乘": q["a"] * q["b"] == q["answer"] and 2 <= q["a"] <= 9 and 2 <= q["b"] <= 9,
        "除": q["a"] // q["b"] == q["answer"] and q["a"] % q["b"] == 0,
    }[q["op"]]
    if not okq:
        errs.append(q["id"])
check(not errs, f"口算 120 题答案/范围通过（异常 {errs[:3]}）")

sw_errs = []
for q in m["three_digit"]:
    c = q["check"]; st = q["subtype"]
    okq = True
    if st == "数的组成": okq = c["h"] * 100 + c["t"] * 10 + c["u"] == c["n"] and q["answer"] == str(c["n"])
    elif st == "数位": okq = (c["n"] // 100, c["n"] // 10 % 10, c["n"] % 10) == (c["h"], c["t"], c["u"]) and q["answer"] == f"{c['h']},{c['t']},{c['u']}"
    elif st in ("写数", "读数"): okq = c["cn"] and (q["answer"] == str(c["n"]) if st == "写数" else q["answer"] == c["cn"])
    elif st == "比较大小":
        exp = "＞" if c["a"] > c["b"] else ("＜" if c["a"] < c["b"] else "＝")
        okq = q["answer"] == c["sym"] == exp
    elif st == "相邻数": okq = q["answer"] == f"{c['n'] - 1},{c['n'] + 1}"
    elif st == "找规律":
        s = c["seq"]; okq = s[2] == s[1] + c["s"] and s[3] == s[2] + c["s"] and q["answer"] == str(s[2])
    if not okq:
        sw_errs.append(q["id"])
check(not sw_errs, f"三位数 30 题校验通过（异常 {sw_errs[:3]}）")

ys_errs = []
for q in m["remainder"]:
    c = q["check"]; st = q["subtype"]
    okq = True
    if st == "有余数除法计算": okq = c["a"] == c["b"] * c["q"] + c["r"] and 0 < c["r"] < c["b"] and q["answer"] == f"{c['q']}……{c['r']}"
    elif st == "求被除数": okq = c["a"] == c["b"] * c["q"] + c["r"] and q["answer"] == str(c["a"])
    elif st == "求除数": okq = c["a"] == c["b"] * c["q"] + c["r"] and 0 < c["r"] < c["b"] and q["answer"] == str(c["b"])
    elif st == "余数最大": okq = c["rmax"] == c["b"] - 1 and c["a"] == c["b"] * c["q"] + c["rmax"] and q["answer"] == f"{c['rmax']},{c['a']}"
    elif st == "有余数·周期":
        shapes = c["pattern"]; okq = q["answer"] == shapes[(c["a"] - 1) % 3] == shapes[c["index"]]
    else:
        okq = c["a"] == c["b"] * c["q"] + c["r"] and 0 <= c["r"] < c["b"]
        if "need" in c: okq = okq and c["need"] == c["q"] + 1
    if not okq:
        ys_errs.append(q["id"])
check(not ys_errs, f"有余数除法 30 题校验通过（异常 {ys_errs[:3]}）")

tw_errs = []
for q in m["picture"]:
    c = q["check"]; rows = q["figure"]["rows"]; st = q["subtype"]
    okq = True
    if st == "看图列式·乘加":
        okq = c["groups"] * c["per"] + c["extra"] == c["ans"] == q["answer"] and [len(r.replace(" ", "")) for r in rows] == [c["groups"] * c["per"], c["extra"]]
    elif st == "看图列式·乘减":
        okq = c["groups"] * c["per"] - c["less"] == c["ans"] == q["answer"] and len(rows[0].replace(" ", "")) == c["groups"] * c["per"]
    elif st == "看图平均分":
        okq = c["n"] == c["groups"] * c["per"] == len(rows[0].replace(" ", "")) and q["answer"] == c["per"]
    elif st == "看图有余数":
        okq = c["n"] == c["g"] * c["q"] + c["r"] and 0 < c["r"] < c["g"] and q["answer"] == f"{c['q']}组，还剩{c['r']}个" and len(rows[0]) == c["n"]
    elif st == "看图比多少":
        okq = [len(r) for r in rows] == [c["a"], c["b"]] and abs(c["a"] - c["b"]) == c["ans"] == q["answer"]
    if not okq:
        tw_errs.append(q["id"])
check(not tw_errs, f"图文题 20 题校验通过（图示数量与题干一致；异常 {tw_errs[:3]}）")

all_math = m["oral"] + m["word"] + m["three_digit"] + m["remainder"] + m["picture"]
check(len({q["id"] for q in all_math}) == 230 and len({q["prompt"] for q in all_math}) == 230, "数学 230 题 ID 与题干均唯一")
check(all(q["status"] == "signed" for q in m["oral"] + m["word"]), "原 150 题（口算+应用题）已 signed")
check(all(q["status"] == "signed" and q.get("signed_by") == "家长" and q.get("signed_at") == "2026-12-26" and "新增数学签字" in q.get("sign_note", "") for q in m["three_digit"] + m["remainder"] + m["picture"]), "新增 80 题已 signed（家长回复「新增数学签字」）")
check(all(q.get("signed_by") == "家长" and q.get("signed_at") == "2026-12-26" for q in m["oral"] + m["word"]), "150 题签字人与日期已记录")

# ---------------- 英语 ----------------
ea = json.load(open(ROOT / "content/英语/字母认读-A-Z-v0.1.json", encoding="utf-8"))
check([x["upper"] for x in ea["letters"]] == [chr(c) for c in range(65, 91)], "字母认读 A-Z 26 条齐全")
ph = json.load(open(ROOT / "content/英语/自然拼读-从0起步-v0.1.json", encoding="utf-8"))
check(len(ph["letter_sounds"]) == 26 and [x["letter"] for x in ph["letter_sounds"]] == [chr(c) for c in range(65, 91)], "字母音 26 条 A-Z 齐全")
check(all(x["sound"].startswith("/") and x["keyword"] and x["guide"] for x in ph["letter_sounds"]), "字母音均含音标、例词、口型提示")
check(len(ph["cvc_words"]) == 59 and len(ph["cvc_families"]) == 12, "CVC 12 词族 59 词")
check(len({x["word"] for x in ph["cvc_words"]}) == 59, "CVC 词无重复")
check(all(x["onset"] + x["rime"][1:] == x["word"] and len(x["onset"]) >= 1 and x["onset"][-1] not in "aeiou" for x in ph["cvc_words"]), "每个 CVC 词 = onset + rime，且 onset 以辅音结尾")
fam_words = {f["rime"]: f["words"] for f in ph["cvc_families"]}
check(all(fam_words[x["rime"]] and x["word"] in fam_words[x["rime"]] for x in ph["cvc_words"]), "CVC 词族映射一致")
check(len(ph["sight_words"]) == 40 and len({x["word"] for x in ph["sight_words"]}) == 40, "高频词 40 个无重复")
wk = ph["weeks"]
check([w["week"] for w in wk] == list(range(1, 9)), "8 周计划完整")
check(sum(len(w["families"]) for w in wk[4:]) == 12 and all(len(w["sight"]) == 10 for w in wk[4:]), "第 5～8 周覆盖 12 词族、40 高频词")
check(all(x["status"] == "signed" for x in ph["letter_sounds"] + ph["cvc_words"] + ph["sight_words"]), "自然拼读 125 条全部 signed（家长 2026-12-26 英语签字）")
check(all(x["status"] == "signed" for x in ea["letters"]) and ea["meta"]["sign"]["signed_by"] == "家长", "字母认读 26 条全部 signed")
check("默认执行" in ph["meta"]["sign"]["defaults_adopted"], "英语签字 4 问按方案默认已记录")

# ---------------- 台账 ----------------
rows = list(csv.reader(open(ROOT / "content/审核台账.csv", encoding="utf-8-sig")))
hdr, data = rows[0], [r for r in rows[1:] if any(r)]
check(len(hdr) == 15 and all(len(r) == 15 for r in data), "台账 15 列")
check(len(data) == 1165, f"台账 1165 条（词语表/手写 52 + 识字表 482 + 写字表 250 + 数学 230 + 英语 151）：实际 {len(data)}")
st = Counter(r[10] for r in data)
check(st == {"signed": 433, "needs_parent": 732}, f"台账状态分布（识字表 482 + 写字表 250 待签、其余 433 已签）：{dict(st)}")
check(all(r[10] in ("draft", "auto_ok", "needs_parent", "rejected", "signed") for r in data), "台账状态取值合法")
ids_ledger = {r[0] for r in data}
ids_content = set()
ids_content |= {l["id"] for l in ls if l["words"]} | {l["id"] + "-HW" for l in ls if l["handwritten"]}
ids_content |= {q["id"] for q in all_math}
ids_content |= {c["id"] for c in zc}
ids_content |= {c["id"] for c in xc}
ids_content |= {x["id"] for x in ea["letters"]} | {x["id"] for x in ph["letter_sounds"] + ph["cvc_words"] + ph["sight_words"]}
check(ids_ledger == ids_content and len(ids_ledger) == 1165, "台账题号与内容 JSON 一一对应（1165 条）")
check(all(r[11] == "2026-12-26" for r in data), "编写日期完整")
check(all(r[12] == "家长" and r[13] == "2026-12-26" for r in data if r[10] == "signed"), "已签 433 行审核人为家长、审核日期 2026-12-26")
check(all(r[12] == "" and r[13] == "" for r in data if r[10] == "needs_parent"), "识字表 482 + 写字表 250 行未签，审核人/审核日期留空")
check(sum(1 for r in data if r[10] == "signed") == 433, "已签 433 条（词语表52+数学230+英语151）可进入孩子端")
_szrows = [r for r in data if r[5].startswith("识字表")]
check(len(_szrows) == 482 and sum(1 for r in _szrows if r[5] == "识字表·生字认读") == 460 and sum(1 for r in _szrows if r[5] == "识字表·多音字(蓝字不计数)") == 22, "台账识字表 482 行：生字认读 460 + 多音字 22")
_xzrows = [r for r in data if r[5] == "写字表·会写字"]
check(len(_xzrows) == 250 and all(r[10] == "needs_parent" for r in _xzrows), "台账写字表 250 行：全部 needs_parent（会写字）")
check(sum(1 for r in _xzrows if "常见多音字" in r[14]) == 36, "台账写字表多音字备注 36 行")
check(sum(1 for r in data if r[10] == "needs_parent") == 732, "台账待签 732 条（识字表 482 + 写字表 250）")
_hw9 = [r for r in data if r[0] == "YW-CB-4-9-HW"]
check(len(_hw9) == 1 and "犬" in _hw9[0][14] and "不存在" in _hw9[0][14] and "8 个" in _hw9[0][14], "台账第9课手写行已记录删除「犬」并按 8 个计")
_hw = sum(1 for r in data if r[1] == "语文" and r[5] == "手写补充词听写")
check(_hw == 27, f"语文手写补充行覆盖 27 课次（实际 {_hw}）")

print("\nRESULT:", "ALL PASS" if ok else "FAILED")
sys.exit(0 if ok else 1)
