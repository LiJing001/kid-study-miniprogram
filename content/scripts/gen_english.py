# -*- coding: utf-8 -*-
"""生成英语从 0 起步内容：26 字母音 + 12 个 CVC 词族（59 词）+ 40 个高频词。
不依赖教材单元；自然拼读（Synthetic Phonics）短元音 CVC 起步。
家长 2026-12-26 回复「英语签字」，全部条目 status=signed。
运行：python3 content/scripts/gen_english.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "content" / "英语"
OUT.mkdir(parents=True, exist_ok=True)
SIGN_INFO = {"signed_by": "家长", "signed_at": "2026-12-26", "sign_note": "家长回复「英语签字」"}

# letter, letter_name, sound, guide, keyword, kw_cn, emoji
LETTERS = [
    ("A", "/eɪ/", "/æ/", "嘴巴张大，嘴角向两边，短促有力（像半张嘴的“啊”）；不要读成字母名 A", "apple", "苹果", "🍎"),
    ("B", "/biː/", "/b/", "双唇轻轻闭住再放开，短促“布”，声带振动；不要拖成“波——”", "ball", "球", "⚽"),
    ("C", "/siː/", "/k/", "舌根抬起抵住软腭，突然放开送气，清音“克”，声带不振动", "cat", "猫", "🐱"),
    ("D", "/diː/", "/d/", "舌尖抵住上齿龈再放开，短促“的”，声带振动", "dog", "狗", "🐶"),
    ("E", "/iː/", "/e/", "嘴巴微张，上下齿之间约一根手指宽，短促“诶”", "egg", "鸡蛋", "🥚"),
    ("F", "/ef/", "/f/", "上齿轻轻咬住下唇，吹气“夫”，声带不振动", "fish", "鱼", "🐟"),
    ("G", "/dʒiː/", "/ɡ/", "舌根抬起放开，短促“哥”，声带振动；不要读成“居”", "goat", "山羊", "🐐"),
    ("H", "/eɪtʃ/", "/h/", "嘴巴张开轻轻呵气“呵”，声带不振动，像给玻璃哈气", "hat", "帽子", "🎩"),
    ("I", "/aɪ/", "/ɪ/", "嘴唇放松微张，短促轻快的“衣”，比中文“衣”更短更松", "insect", "昆虫", "🐜"),
    ("J", "/dʒeɪ/", "/dʒ/", "舌叶抵住硬腭再放开，短促“知”，双唇略圆，声带振动", "jam", "果酱", "🍯"),
    ("K", "/keɪ/", "/k/", "和 C 的字母音一样：舌根爆破送气，清音“克”", "kite", "风筝", "🪁"),
    ("L", "/el/", "/l/", "舌尖抵住上齿龈，气流从舌头两侧出来，声带振动“勒”", "lion", "狮子", "🦁"),
    ("M", "/em/", "/m/", "双唇闭住，气流从鼻子出来，轻轻哼“嗯”", "monkey", "猴子", "🐵"),
    ("N", "/en/", "/n/", "舌尖抵住上齿龈，气流从鼻子出来“嗯”（舌尖的位置）", "nose", "鼻子", "👃"),
    ("O", "/əʊ/", "/ɒ/", "嘴巴张大并收圆，短促的“奥”（英式短音，不拖长）", "octopus", "章鱼", "🐙"),
    ("P", "/piː/", "/p/", "双唇闭住再突然放开送气，清音“泼”，声带不振动", "panda", "熊猫", "🐼"),
    ("Q", "/kjuː/", "/kw/", "字母音是“夸”的起音：先发 k 再滑到 w（q 后面几乎总跟着 u）", "queen", "女王", "👑"),
    ("R", "/ɑː/", "/r/", "舌尖向上卷但不碰上腭，双唇略收圆，声带振动“若”", "rabbit", "兔子", "🐰"),
    ("S", "/es/", "/s/", "上下齿靠近，气流从齿缝挤出“嘶”，声带不振动", "sun", "太阳", "☀️"),
    ("T", "/tiː/", "/t/", "舌尖抵住上齿龈再突然放开送气，清音“特”，声带不振动", "tiger", "老虎", "🐯"),
    ("U", "/juː/", "/ʌ/", "嘴巴半张、舌头放平，短促的“阿”，比中文“阿”更短", "umbrella", "雨伞", "☂️"),
    ("V", "/viː/", "/v/", "上齿轻咬下唇并振动声带（和 f 口型一样，区别是 v 要振动）", "van", "面包车", "🚐"),
    ("W", "/ˈdʌbljuː/", "/w/", "双唇收圆向前突出再迅速放开，像“乌”的起音", "water", "水", "💧"),
    ("X", "/eks/", "/ks/", "由 k 快速滑到 s，连成一个音；x 多在词尾（box / box）", "box", "盒子", "📦"),
    ("Y", "/waɪ/", "/j/", "像“耶”的起音，短促轻滑（作辅音时在词首）", "yellow", "黄色", "💛"),
    ("Z", "/zed/", "/z/", "像 s 但声带振动，像蜜蜂“嗡”的声母（英式字母名读 /zed/）", "zebra", "斑马", "🦓"),
]

# 词族 → [(word, cn, emoji)]
FAMILIES = [
    ("-at", [("cat", "猫", "🐱"), ("hat", "帽子", "🎩"), ("bat", "蝙蝠", "🦇"), ("mat", "垫子", ""), ("rat", "老鼠", "🐀")]),
    ("-an", [("can", "罐头", "🥫"), ("fan", "扇子", ""), ("man", "男人", "👨"), ("pan", "平底锅", "🍳"), ("van", "面包车", "🚐")]),
    ("-ap", [("cap", "鸭舌帽", "🧢"), ("map", "地图", "🗺️"), ("nap", "小睡", "😴"), ("tap", "水龙头", "🚰"), ("lap", "膝盖", "🦵")]),
    ("-ig", [("big", "大的", "🐘"), ("dig", "挖", "⛏️"), ("fig", "无花果", ""), ("pig", "猪", "🐷"), ("wig", "假发", "")]),
    ("-it", [("sit", "坐", "🪑"), ("hit", "击打", "⚾"), ("bit", "一点儿", ""), ("fit", "合适的", ""), ("kit", "工具包", "🧰")]),
    ("-in", [("bin", "垃圾桶", "🗑️"), ("fin", "鱼鳍", "🐟"), ("pin", "图钉", "📌"), ("tin", "罐头", "🥫"), ("win", "赢", "🏆")]),
    ("-ot", [("hot", "热的", "🔥"), ("pot", "锅", "🍲"), ("dot", "圆点", "⚫"), ("not", "不", "🚫"), ("lot", "许多", "")]),
    ("-op", [("hop", "单脚跳", "🐇"), ("mop", "拖把", "🧹"), ("top", "顶部", "🔝"), ("pop", "砰（一声）", "🎈"), ("cop", "警察", "👮")]),
    ("-un", [("sun", "太阳", "☀️"), ("run", "跑", "🏃"), ("fun", "有趣", "🎉"), ("bun", "小圆面包", "🥯")]),
    ("-ug", [("bug", "虫子", "🐛"), ("mug", "马克杯", "☕"), ("rug", "地毯", "🧶"), ("hug", "拥抱", "🤗"), ("dug", "挖（过去式）", "⛏️")]),
    ("-et", [("net", "网", "🥅"), ("pet", "宠物", "🐶"), ("vet", "兽医", "🩺"), ("wet", "湿的", "💧"), ("jet", "喷气式飞机", "✈️")]),
    ("-en", [("pen", "钢笔", "🖊️"), ("ten", "十", "🔟"), ("hen", "母鸡", "🐔"), ("men", "男人们", "👬"), ("den", "洞穴", "🕳️")]),
]

SIGHT = [
    ("a", "一个"), ("and", "和"), ("away", "离开"), ("big", "大的"), ("blue", "蓝色的"),
    ("can", "能；会"), ("come", "来"), ("down", "向下"), ("find", "找到"), ("for", "给；为了"),
    ("funny", "有趣的"), ("go", "去"), ("help", "帮助"), ("here", "这里"), ("I", "我"),
    ("in", "在里面"), ("is", "是"), ("it", "它"), ("jump", "跳"), ("little", "小的"),
    ("look", "看"), ("make", "做"), ("me", "我（宾格）"), ("my", "我的"), ("not", "不"),
    ("one", "一"), ("play", "玩"), ("red", "红色的"), ("run", "跑"), ("said", "说（过去式）"),
    ("see", "看见"), ("the", "这/那（特指）"), ("three", "三"), ("to", "到；向"), ("two", "二"),
    ("up", "向上"), ("we", "我们"), ("where", "哪里"), ("yellow", "黄色的"), ("you", "你；你们"),
]

WEEKS = [
    {"week": 1, "focus": "字母音 A～G", "items": ["A /æ/ apple", "B /b/ ball", "C /k/ cat", "D /d/ dog", "E /e/ egg", "F /f/ fish", "G /ɡ/ goat"], "families": [], "sight": []},
    {"week": 2, "focus": "字母音 H～N", "items": ["H /h/ hat", "I /ɪ/ insect", "J /dʒ/ jam", "K /k/ kite", "L /l/ lion", "M /m/ monkey", "N /n/ nose"], "families": [], "sight": []},
    {"week": 3, "focus": "字母音 O～T", "items": ["O /ɒ/ octopus", "P /p/ panda", "Q /kw/ queen", "R /r/ rabbit", "S /s/ sun", "T /t/ tiger"], "families": [], "sight": []},
    {"week": 4, "focus": "字母音 U～Z + 26 音复习", "items": ["U /ʌ/ umbrella", "V /v/ van", "W /w/ water", "X /ks/ box", "Y /j/ yellow", "Z /z/ zebra"], "families": [], "sight": []},
    {"week": 5, "focus": "拼读词族 -at / -an / -ap", "items": [], "families": ["-at", "-an", "-ap"], "sight": SIGHT[0:10]},
    {"week": 6, "focus": "拼读词族 -ig / -it / -in", "items": [], "families": ["-ig", "-it", "-in"], "sight": SIGHT[10:20]},
    {"week": 7, "focus": "拼读词族 -ot / -op / -un / -ug", "items": [], "families": ["-ot", "-op", "-un", "-ug"], "sight": SIGHT[20:30]},
    {"week": 8, "focus": "拼读词族 -et / -en + 高频词 30～40 + 拼读小展示", "items": [], "families": ["-et", "-en"], "sight": SIGHT[30:40]},
]

letters = []
for i, (L, name, sound, guide, kw, cn, emoji) in enumerate(LETTERS, 1):
    letters.append({"id": f"YY-LS-{i:02d}", "letter": L, "lower": L.lower(), "letter_name": name, "sound": sound,
                    "guide": guide, "keyword": kw, "keyword_cn": cn, "keyword_emoji": emoji,
                    "status": "signed", **SIGN_INFO, "basis": "自然拼读（Synthetic Phonics）字母音；参考英语课标预备级「视听说」"})

words = []
for fam, items in FAMILIES:
    onset_set = fam[1:]  # 去掉 '-'
    for w, cn, emoji in items:
        assert w.endswith(onset_set) and len(w) == len(onset_set) + 1, w
        words.append({"word": w, "cn": cn, "emoji": emoji, "onset": w[: len(w) - len(fam) + 1], "rime": fam,
                      "status": "signed", **SIGN_INFO})
for i, x in enumerate(words, 1):
    x["id"] = f"YY-CVC-{i:03d}"

sight = [{"word": w, "cn": cn, "note": "整词认读，不按拼读规则拆", "status": "signed", **SIGN_INFO} for w, cn in SIGHT]
for i, x in enumerate(sight, 1):
    x["id"] = f"YY-SW-{i:03d}"

doc = {
    "meta": {
        "subject": "英语",
        "route": "从 0 独立起步：字母音（26）→ 短元音 CVC 拼读（12 个词族 59 词）→ 高频词（40）→ 短句/绘本",
        "textbook": "不依赖教材单元；校内沪教版（一起，2024，山西用）二上照常听课本音频，作平行输入",
        "generated_at": "2026-12-26",
        "daily_minutes": 30, "weeks": 8,
        "counts": {"letter_sounds": len(letters), "cvc_families": len(FAMILIES), "cvc_words": len(words), "sight_words": len(sight)},
        "status_rule": "全部 151 条（字母认读 26 + 字母音 26 + CVC 59 + 高频词 40）已由家长 2026-12-26 回复「英语签字」，status=signed，可进入孩子端。音频为下一步用审核后的文本生成。",
        "sign": {"signed_by": "家长", "signed_at": "2026-12-26", "sign_note": "家长回复「英语签字」", "defaults_adopted": "家长未另答 4 问，按方案默认执行：英式口音；高频词保留 40；7 个缺图词用矢量图补；第 5 周开可选 CVC 听写（仅已过关词、不判错）。如需调整可随时改版。", "expert_review": "英语专家复核仍建议在生成音频前完成（不阻塞签字）"},
        "notes": [
            "2026-12-26 家长签字，按方案默认：英式口音；高频词 40；7 个缺图词（mat/fan/fig/wig/bit/fit/lot）用矢量图；第 5 周开可选 CVC 听写（每周 2 次、每次 3～5 个已过关词、不判错）。",
            "字母音（sound）优先于字母名（letter_name）；先学 /æ/ 再认 A 的名字 /eɪ/，避免把字母名当发音。",
            "首版只教短元音 CVC，不混入 magic e（a_e/i_e/o_e/u_e）、字母组合（sh/ch/th）等进阶规则，放第二阶段。",
            "CVC 词均为可拼读的规则词；高频词多为不规则词（the, said, you 等），用整词认读，不要求拼读。",
            "发音按英式（z=/zed/，o=/ɒ/）；如学校老师用美式发音，以老师音频为准，二者均不判错。",
        ],
    },
    "letter_sounds": letters,
    "cvc_families": [{"rime": fam, "words": [w for w, _, _ in items]} for fam, items in FAMILIES],
    "cvc_words": words,
    "sight_words": sight,
    "weeks": WEEKS,
}
(OUT / "自然拼读-从0起步-v0.1.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")

# ---------- 校验 ----------
assert [x["letter"] for x in letters] == [chr(c) for c in range(65, 91)]
assert [x["id"] for x in letters] == [f"YY-LS-{i:02d}" for i in range(1, 27)]
assert len(words) == 59 and len(FAMILIES) == 12
assert len({x["word"] for x in words}) == 59
for x in words:
    assert x["rime"].startswith("-") and x["word"] == x["onset"] + x["rime"][1:]
    assert len(x["onset"]) >= 1 and x["onset"][-1] not in "aeiou"
assert len(sight) == 40 and len({x["word"] for x in sight}) == 40
assert sum(len(f["families"]) for f in WEEKS[4:]) == 12
assert all(len(w["sight"]) == 10 for w in WEEKS[4:])
print("letters", len(letters), "families", len(FAMILIES), "cvc_words", len(words), "sight", len(sight), "validated OK")
