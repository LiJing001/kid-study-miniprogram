# -*- coding: utf-8 -*-
"""生成《写字表（统编版语文二年级上册·2025修订）》内容 JSON。

数据来源：content/sources/语文-2025修订/写字表-p113.jpg ～ p115.jpg（家长拍照），逐页逐字转录。
书页标注「（共250个字）」：印刷 250 字，无多音字附注（蓝字规则仅用于识字表）。
拼音为课本在字上方印刷的注音，逐字照录。
polyphone 标记：常见多音字（教学提示，非课本蓝字标记；读音一律按本表印刷注音）。
状态：全部 needs_parent（待家长核对拼音/字形后回复「写字表签字」→ 改 signed）。
运行：python3 content/scripts/gen_xiezi.py
"""
import json, re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "content" / "语文"

# 每个分组：(section, unit, lesson_no, title, page, 字串)
# 字串格式："字拼音" 以空格分隔；拼音末尾带 * 表示常见多音字（仅作教学提示）
# 单元 1～8 的阅读课次：1-3, 4-6, 7-10, 11-13, 14-17, 18-20, 21-23；识字 1-4 在第 2 单元
GROUPS = [
    # ---------- p113 ----------
    ("阅读", 1, "1", "小蝌蚪找妈妈", 113,
     "两liǎng 条tiáo 哪nǎ* 宽kuān 那nà 短duǎn 孩hái 成chéng"),
    ("阅读", 1, "2", "我是什么", 113,
     "升shēng 连lián 起qǐ 海hǎi 洋yáng 许xǔ 作zuò* 法fǎ"),
    ("阅读", 1, "3", "植物妈妈有办法", 113,
     "如rú 果guǒ 已yǐ 经jīng 别bié* 轻qīng 发fā* 胆dǎn 肚dù 识shí"),
    ("语文园地", 1, "", "语文园地一", 113,
     "转zhuǎn* 夹jiā*"),
    ("识字", 2, "识字1", "场景歌", 113,
     "处chù* 块kuài 座zuò 园yuán 群qún 队duì 领lǐng"),
    ("识字", 2, "识字2", "树之歌", 113,
     "树shù 之zhī 杨yáng 松sōng 柏bǎi* 化huà 金jīn 桂guì"),
    ("识字", 2, "识字3", "拍手歌", 113,
     "拍pāi 世shì 界jiè 彩cǎi 丛cóng 休xiū 朋péng 友yǒu 保bǎo 护hù"),
    ("识字", 2, "识字4", "田家四季歌", 113,
     "季jì 肥féi 农nóng 事shì 谷gǔ 体tǐ 辛xīn 苦kǔ 初chū 年nián"),
    ("语文园地", 2, "", "语文园地二", 113,
     "丑chǒu 诚chéng"),
    ("阅读", 3, "4", "彩虹", 113,
     "丽lì 提tí* 吗ma* 圆yuán 哥gē 秋qiū 挂guà 啊a*"),
    # ---------- p114 ----------
    ("阅读", 3, "5", "去外婆家", 114,
     "宝bǎo 玩wán 活huó 些xiē 总zǒng 给gěi* 诉sù 曲qǔ* 名míng 香xiāng"),
    ("阅读", 3, "6", "数星星的孩子", 114,
     "数shǔ* 晚wǎn 奶nǎi 您nín 爷yé 很hěn 变biàn 勺sháo 张zhāng 汉hàn"),
    ("语文园地", 3, "", "语文园地三", 114,
     "图tú 泥ní 铁tiě 环huán"),
    ("阅读", 4, "7", "古诗二首", 114,
     "依yī 尽jìn* 穷qióng 层céng 照zhào 炉lú 烟yān 川chuān 直zhí 银yín"),
    ("阅读", 4, "8", "黄山奇石", 114,
     "仙xiān 顶dǐng 巨jù 位wèi 闪shǎn 狗gǒu 形xíng 状zhuàng"),
    ("阅读", 4, "9", "日月潭", 114,
     "湖hú 区qū 胜shèng 岛dǎo 弯wān 现xiàn 就jiù 外wài"),
    ("阅读", 4, "10", "葡萄沟", 114,
     "份fèn 枝zhī 客kè 城chéng 市shì 孔kǒng 钉dìng* 味wèi"),
    ("语文园地", 4, "", "语文园地四", 114,
     "号hào* 丰fēng"),
    ("阅读", 5, "11", "坐井观天", 114,
     "观guān* 呀ya* 答dá* 话huà 抬tái 能néng 信xìn"),
    ("阅读", 5, "12", "寒号鸟", 114,
     "阵zhèn 做zuò 冻dòng 第dì 像xiàng 冷lěng 冰bīng 亮liàng"),
    ("阅读", 5, "13", "我要的是葫芦", 114,
     "种zhòng* 棵kē 以yǐ 次cì 想xiǎng 邻lín 居jū 吧ba* 奇qí* 怪guài"),
    ("语文园地", 5, "", "语文园地五", 114,
     "货huò 科kē"),
    ("阅读", 6, "14", "八角楼上", 114,
     "楼lóu 代dài 穿chuān 视shì 利lì 路lù"),
    ("阅读", 6, "15", "朱德的扁担", 114,
     "同tóng 志zhì 军jūn 敌dí 常cháng 非fēi 每měi 战zhàn 士shì 戴dài"),
    ("阅读", 6, "16", "难忘的泼水节", 114,
     "难nán* 忘wàng 民mín 因yīn 理lǐ 串chuàn 裤kù 令lìng*"),
    # ---------- p115 ----------
    ("阅读", 6, "17", "刘胡兰", 115,
     "反fǎn 村cūn 由yóu 于yú 员yuán 被bèi 声shēng 岁suì 消xiāo 息xī"),
    ("语文园地", 6, "", "语文园地六", 115,
     "抄chāo 炒chǎo"),
    ("阅读", 7, "18", "古诗二首", 115,
     "绝jué 灭miè 舟zhōu 独dú 阴yīn 似sì* 野yě 低dī"),
    ("阅读", 7, "19", "雾在哪里", 115,
     "论lùn* 船chuán 猫māo 切qiè* 该gāi 散sàn* 步bù 失shī"),
    ("阅读", 7, "20", "雪孩子", 115,
     "要yào* 伙huǒ 伴bàn 歌gē 得dé* 闭bì 忙máng 谁shuí* 汽qì"),
    ("语文园地", 7, "", "语文园地七", 115,
     "饥jī 饿è 宁níng* 库kù"),
    ("阅读", 8, "21", "称赞", 115,
     "拿ná 仔zǐ* 极jí 送sòng 椅yǐ 怎zěn 拉lā* 收shōu 接jiē"),
    ("阅读", 8, "22", "纸船和风筝", 115,
     "纸zhǐ 抓zhuā 线xiàn 吵chǎo 但dàn 受shòu 句jù 哭kū"),
    ("阅读", 8, "23", "快乐的小河", 115,
     "游yóu 戏xì 爱ài 呢ne* 跳tiào 咱zán"),
    ("语文园地", 8, "", "语文园地八", 115,
     "狼láng 蛇shé"),
]

PINYIN_RE = re.compile(r"^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹ]+$")
CJK_RE = re.compile(r"^[\u4e00-\u9fff]$")
# 课本为单音字、不标多音字的例外（防手滑）
NO_POLY = set("两 条 宽 那 短 孩 成 升 连 起 海 洋 许 法 如 果 已 经 轻 胆 肚 识 "
              "块 座 园 群 队 领 树 之 杨 松 化 金 桂 拍 世 界 彩 丛 休 朋 友 保 护 "
              "季 肥 农 事 谷 体 辛 苦 初 年 丑 诚 丽 圆 哥 秋 挂 宝 玩 活 些 总 诉 名 香 "
              "晚 奶 您 爷 很 变 勺 张 汉 图 泥 铁 环 依 穷 层 照 炉 烟 川 直 银 "
              "仙 顶 巨 位 闪 狗 形 状 湖 胜 岛 弯 现 就 外 份 枝 客 城 市 孔 味 丰 "
              "话 抬 能 信 阵 做 冻 第 像 冷 冰 亮 棵 以 次 想 邻 居 怪 货 科 楼 代 穿 视 利 路 "
              "同 志 军 敌 常 非 每 战 士 戴 忘 民 因 理 串 裤 反 村 由 于 员 被 声 岁 消 息 "
              "抄 炒 绝 灭 舟 独 阴 野 低 船 猫 该 步 失 伙 伴 歌 闭 忙 汽 饥 饿 库 "
              "拿 极 送 椅 怎 收 接 纸 抓 线 吵 但 受 句 哭 游 戏 爱 跳 咱 狼 蛇".split())


def parse(s):
    items = []
    for tok in s.split():
        assert len(tok) >= 2, tok
        ch, py = tok[0], tok[1:]
        poly = py.endswith("*")
        if poly:
            py = py[:-1]
        assert CJK_RE.match(ch), f"非汉字：{tok}"
        assert PINYIN_RE.match(py), f"拼音异常：{tok}"
        items.append((ch, py, poly))
    return items


groups = []
seq = 0
for section, unit, lesson_no, title, page, data in GROUPS:
    chars = []
    for ch, py, poly in parse(data):
        seq += 1
        rec = {"id": f"YW-XZ-{seq:03d}", "char": ch, "pinyin": py}
        if poly:
            rec["polyphone"] = True
        chars.append(rec)
    if section == "阅读":
        gid = f"YW-XZ-{unit}-{lesson_no}"
    elif section == "识字":
        gid = f"YW-XZ-{unit}-S{lesson_no[-1]}"
    else:
        gid = f"YW-XZ-{unit}-YD"
    groups.append({
        "id": gid, "section": section, "unit": unit, "lesson_no": lesson_no,
        "title": title, "page": page,
        "characters": chars,
        "count": len(chars),
        "polyphone_count": sum(1 for c in chars if c.get("polyphone")),
        "status": "needs_parent",
    })

allc = [c for g in groups for c in g["characters"]]
total = len(allc)
poly_n = sum(1 for c in allc if c.get("polyphone"))

# ---- 自检 ----
assert total == 250, total
assert len(groups) == 35, len(groups)
sec_n = Counter(g["section"] for g in groups)
assert sec_n == {"阅读": 23, "识字": 4, "语文园地": 8}, sec_n
cnt_by_sec = Counter()
for g in groups:
    cnt_by_sec[g["section"]] += g["count"]
assert (cnt_by_sec["阅读"], cnt_by_sec["识字"], cnt_by_sec["语文园地"]) == (195, 35, 20), cnt_by_sec
assert [c["id"] for c in allc] == [f"YW-XZ-{i:03d}" for i in range(1, 251)]
assert len({g["id"] for g in groups}) == 35
assert len({c["char"] for c in allc}) == 250, "写字表 250 字互不重复"
# 多音字标记必须都在白名单外、且拼音确实存在异读
assert {c["char"] for c in allc if c.get("polyphone")}.isdisjoint(NO_POLY), "白名单字被误标多音字"
POLY = {c["char"]: c["pinyin"] for c in allc if c.get("polyphone")}
EXPECT_POLY = {"哪": "nǎ", "作": "zuò", "别": "bié", "发": "fā", "转": "zhuǎn", "夹": "jiā",
               "处": "chù", "柏": "bǎi", "提": "tí", "吗": "ma", "啊": "a", "给": "gěi",
               "曲": "qǔ", "数": "shǔ", "尽": "jìn", "钉": "dìng", "号": "hào", "观": "guān",
               "呀": "ya", "答": "dá", "种": "zhòng", "吧": "ba", "奇": "qí", "难": "nán",
               "令": "lìng", "似": "sì", "论": "lùn", "切": "qiè", "散": "sàn", "要": "yào",
               "得": "dé", "谁": "shuí", "宁": "níng", "仔": "zǐ", "拉": "lā", "呢": "ne"}
assert POLY == EXPECT_POLY, (POLY, len(POLY))
# 与识字表（蓝字）交叉核对：写字表内多音字须与识字表读音体系一致
sz = json.load(open(OUT / "识字表-统编二上-2025.json", encoding="utf-8"))
sz_by_char = {}
for g in sz["groups"]:
    for c in g["characters"]:
        sz_by_char.setdefault(c["char"], []).append((c["pinyin"], bool(c.get("polyphone"))))
shared_poly = [c for c in allc if c.get("polyphone") and any(flag for _, flag in sz_by_char.get(c["char"], []))]
assert sorted(c["char"] for c in shared_poly) == sorted(["号", "种", "得", "转", "似"]), [c["char"] for c in shared_poly]
# 单音字与识字表读音一致（若该字在识字表出现）
for c in allc:
    if not c.get("polyphone") and c["char"] in sz_by_char:
        assert any(p == c["pinyin"] for p, _ in sz_by_char[c["char"]]), (c["char"], c["pinyin"], sz_by_char[c["char"]])

meta = {
    "title": "写字表（统编版语文二年级上册·2025修订）",
    "book": "义务教育教科书·语文·二年级上册（统编版，2025年修订）",
    "pages": "p113-115",
    "source": "content/sources/语文-2025修订/写字表-p113.jpg ～ p115.jpg（家长拍照）",
    "transcribed_at": "2026-12-26",
    "book_stated_total": 250,
    "printed_total": total,
    "polyphone_total": poly_n,
    "counts": {
        "groups": len(groups),
        "printed": total,
        "polyphones": poly_n,
        "groups_by_section": {"阅读": sec_n["阅读"], "识字": sec_n["识字"], "语文园地": sec_n["语文园地"]},
        "chars_by_section": {"阅读": cnt_by_sec["阅读"], "识字": cnt_by_sec["识字"], "语文园地": cnt_by_sec["语文园地"]},
    },
    "polyphone_rule": "写字表无蓝色多音字附注；标 polyphone=true 者为常见多音字（教学提示，非课本标记），读音一律按写字表上方印刷注音（如 转zhuǎn、发fā、种zhòng、似sì、得dé、号hào、钉dìng）。",
    "status_rule": "全部 needs_parent（家长拍照转录，待家长核对拼音/字形后回复「写字表签字」→ 改 signed）；仅 signed 可进入孩子端。",
    "notes": [
        "逐页转录自家长拍摄的《写字表》p113-115；印刷 250 字，与书页「（共250个字）」完全一致。",
        "结构：35 组（阅读 23 课 195 字、识字 4 课 35 字、语文园地 8 组 20 字），与识字表分组一一对应（同 id 后缀可关联）。",
        "拼音为课本印刷在字上方的注音，逐字照录；易混已放大核对：转zhuǎn（语文园地一）、夹jiā、钉dìng（第10课）、似sì（第18课）、得dé（第20课）。",
        "多音字 36 个（标 polyphone）：哪作别发转夹处柏提吗啊给曲数尽钉号观呀答种吧奇难令似论切散要得谁宁仔拉呢——听写/看拼音写词须带语境。",
        "与识字表交叉核对：写字表中「号、种、得、转、似」5 字同时在识字表以蓝色多音字出现，读音对应（号hào↔号háo、种zhòng↔种zhǒng、得dé↔得dé、转zhuǎn↔转zhuàn、似sì↔似sì）；其余单音字与识字表读音一致。",
        "与词语表的关系：词语表 236 个印刷词由这些 250 个会写字组成（写字表是“会写”字，词语表是“会写”词），可用于「看拼音写词」的造词范围。",
    ],
}

data = {"meta": meta, "groups": groups}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "写字表-统编二上-2025.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("xiezi groups", len(groups), "chars", total, "polyphone", poly_n,
      "sections", dict(sec_n), "chars_by_section", dict(cnt_by_sec), "validated OK")
