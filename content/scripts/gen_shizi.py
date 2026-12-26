# -*- coding: utf-8 -*-
"""生成《识字表（统编版语文二年级上册·2025修订）》内容 JSON。

数据来源：content/sources/语文-2025修订/识字表-p108.jpg ～ p112.jpg（家长拍照），逐页逐字转录。
书页脚注：识字表中蓝色的字此前已作为生字认读，此处作为多音字学习，不计入生字总数。
书页标注「（共460个生字）」：印刷 482 字 = 460 生字 + 22 个蓝色多音字（不计入）。
状态：全部 needs_parent（待家长核对拼音/字形后回复「识字表签字」→ 改 signed）。
运行：python3 content/scripts/gen_shizi.py
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "content" / "语文"

# 每个分组：(section, unit, lesson_no, title, page, 字串)
# 字串格式："字拼音" 以空格分隔；拼音末尾带 * 表示蓝色多音字（不计入 460）
GROUPS = [
    ("阅读", 1, "1", "小蝌蚪找妈妈", 108,
     "蝌kē 蚪dǒu 脑nǎo 袋dài 灰huī 甩shuǎi 活huó 腿tuǐ 教jiāo* 迎yíng 嘴zuǐ 龟guī 披pī 蹲dūn 肚dù 鼓gǔ"),
    ("阅读", 1, "2", "我是什么", 108,
     "汽qì 越yuè 温wēn 滴dī 奔bēn 海hǎi 洋yáng 发fā 坏huài 没mò* 庄zhuāng 稼jià 屋wū 带dài 灾zāi 种zhǒng* 管guǎn"),
    ("阅读", 1, "3", "植物妈妈有办法", 108,
     "植zhí 如rú 为wéi* 脚jiǎo 旅lǚ 准zhǔn 备bèi 送sòng 纷fēn 挂guà 挺tǐng 钻zuān 底dǐ 炸zhà 离lí 粗cū 得dé*"),
    ("语文园地", 1, "", "语文园地一", 108,
     "朗lǎng 雾wù 暴bào 雷léi 阵zhèn 冻dòng 夹jiā"),
    ("识字", 2, "识字1", "场景歌", 108,
     "帆fān 港gǎng 湾wān 塘táng 稻dào 行háng* 垂chuí 园yuán 溪xī 丛cóng 翠cuì 群qún 队duì 铜tóng 号hào"),
    ("识字", 2, "识字2", "树之歌", 108,
     "榕róng 壮zhuàng 梧wú 桐tóng 掌zhǎng 枫fēng 松sōng 柏bǎi 桦huà 守shǒu 银yín 杏xìng 杉shān 化huà 桂guì"),
    ("识字", 2, "识字3", "拍手歌", 109,
     "世shì 界jiè 孔kǒng 雀què 锦jǐn 雄xióng 鹰yīng 翔xiáng 雁yàn 深shēn 猛měng 灵líng 休xiū 猫māo"),
    ("识字", 2, "识字4", "田家四季歌", 109,
     "季jì 蝴hú 蝶dié 麦mài 嫩nèn 肥féi 农nóng 勤qín 归guī 戴dài 场cháng* 谷gǔ 虽suī 辛xīn 苦kǔ 制zhì"),
    ("语文园地", 2, "", "语文园地二", 109,
     "丑chǒu 恨hèn 诚chéng 虚xū 假jiǎ 漠mò 助zhù 贫pín 富fù 饥jī 永yǒng"),
    ("阅读", 3, "4", "彩虹", 109,
     "虹hóng 浇jiāo 壶hú 提tí 洒sǎ 挑tiāo 镜jìng 拿ná 系jì 荡dàng 裙qún"),
    ("阅读", 3, "5", "去外婆家", 109,
     "婆pó 候hòu 趣qù 舅jiù 或huò 留liú 份fèn 喂wèi 逃táo 曲qū 者zhě 服fú 扑pū 鼻bí"),
    ("阅读", 3, "6", "数星星的孩子", 109,
     "珍zhēn 碧bì 靠kào 仰yǎng 颗kē 距jù 变biàn 祖zǔ 勺sháo 绕rào 转zhuàn* 楚chǔ 汉hàn 刻kè 研yán"),
    ("语文园地", 3, "", "语文园地三", 109,
     "弹tán 钢gāng 琴qín 捏niē 泥ní 围wéi 滚gǔn 铁tiě 环huán 滑huá 梯tī 抢qiāng 状zhuàng 岩yán"),
    ("阅读", 4, "7", "古诗二首", 109,
     "登dēng 唐táng 依yī 尽jìn 欲yù 穷qióng 层céng 瀑pù 布bù 炉lú 紫zǐ 烟yān 遥yáo"),
    ("阅读", 4, "8", "黄山奇石", 109,
     "闻wén 景jǐng 区qū 省shěng 秀xiù 神shén 仙xiān 盘pán 指zhǐ 巨jù 伸shēn 都dū* 著zhù"),
    ("阅读", 4, "9", "日月潭", 110,
     "潭tán 茂mào 盛shèng 胜shèng 央yāng 岛dǎo 隐yǐn 约yuē 倒dào 映yìng 整zhěng 童tóng 吸xī 引yǐn 客kè"),
    ("阅读", 4, "10", "葡萄沟", 110,
     "葡pú 萄táo 沟gōu 坡pō 密mì 枝zhī 淡dàn 好hǎo* 族zú 够gòu 收shōu 市shì 干gān* 钉dìng 分fēn* 颜yán 味wèi"),
    ("语文园地", 4, "", "语文园地四", 110,
     "订dìng 效xiào 丰fēng 昌chāng 付fù 卧wò 铺pù 改gǎi 签qiān 退tuì 更gèng* 维wéi 码mǎ"),
    ("阅读", 5, "11", "坐井观天", 110,
     "观guān 沿yán 渴kě 话huà 弄nòng 错cuò 际jì 抬tái 信xìn"),
    ("阅读", 5, "12", "寒号鸟", 110,
     "号háo* 当dàng* 鹊què 寻xún 枯kū 却què 劝quàn 刮guā 死sǐ 将jiāng 且qiě 狂kuáng 冷lěng 重chóng 复fù 哀āi 唤huàn"),
    ("阅读", 5, "13", "我要的是葫芦", 110,
     "葫hú 芦lú 谢xiè 以yǐ 盯dīng 赛sài 怪guài 慢màn"),
    ("语文园地", 5, "", "语文园地五", 110,
     "轿jiào 救jiù 摩mó 托tuō 防fáng 渔yú 货huò 科kē 考kǎo 察chá"),
    ("阅读", 6, "14", "八角楼上", 110,
     "楼lóu 艰jiān 斗dòu* 代dài 临lín 腊là 军jūn 薄báo 章zhāng 握wò 凝níng 觉jué* 油yóu 辉huī 革gé 命mìng 利lì"),
    ("阅读", 6, "15", "朱德的扁担", 110,
     "朱zhū 德dé 扁biǎn 担dàn 同tóng 志zhì 伍wǔ 敌dí 根gēn 据jù 抽chōu 陡dǒu 鞋xié 疼téng 敬jìng"),
    ("阅读", 6, "16", "难忘的泼水节", 111,
     "泼pō 民mín 度dù 特tè 周zhōu 恩ēn 敲qiāo 铺pū* 龙lóng 串chuàn 容róng 踩cǎi 始shǐ 盛chéng* 碗wǎn 祝zhù 寿shòu"),
    ("阅读", 6, "17", "刘胡兰", 111,
     "刘liú 兰lán 派pài 由yóu 于yú 卖mài 员yuán 捕bǔ 买mǎi 似shì 踏tà 烈liè 荣róng 岁suì 题tí"),
    ("语文园地", 6, "", "语文园地六", 111,
     "锋fēng 蜜mì 峰fēng 蜂fēng 爆bào 争zhēng 抄chāo 炒chǎo 幕mù 墓mù 慕mù"),
    ("阅读", 7, "18", "古诗二首", 111,
     "绝jué 径jìng 踪zōng 灭miè 舟zhōu 钓diào 似sì* 庐lú 笼lǒng 盖gài 苍cāng 茫máng"),
    ("阅读", 7, "19", "雾在哪里", 111,
     "论lùn 暗àn 岸àn 街jiē 梁liáng 甚shèn 至zhì 切qiè 躲duǒ 该gāi 悠yōu 闲xián 散sàn 失shī"),
    ("阅读", 7, "20", "雪孩子", 111,
     "堆duī 累lèi 添tiān 柴chái 烧shāo 旺wàng 闭bì 哎āi 旁páng 冲chōng 哇wa 终zhōng 浑hún 淋lín 晒shài"),
    ("语文园地", 7, "", "语文园地七", 111,
     "漱shù 饿è 沼zhǎo 泽zé 宁níng 杠gàng 杆gǎn 栋dòng 库kù 闸zhá 羔gāo 蝗huáng"),
    ("阅读", 8, "21", "称赞", 111,
     "称chēng 赞zàn 刺cì 猬wèi 板bǎn 凳dèng 但dàn 极jí 傍bàng 苹píng 泄xiè 接jiē 除chú 疲pí 劳láo"),
    ("阅读", 8, "22", "纸船和风筝", 112,
     "筝zhēng 鼠shǔ 折zhé 漂piāo 扎zā 乘chéng 抓zhuā 线xiàn 莓méi 俩liǎ 架jià 受shòu 愿yuàn 朝cháo* 取qǔ"),
    ("阅读", 8, "23", "快乐的小河", 112,
     "撞zhuàng 怨yuàn 软ruǎn 呜wū 慈cí 祥xiáng 量liàng 跌diē 摔shuāi 擦cā 咱zán 推tuī 驶shǐ 坚jiān 硬yìng 冲chòng*"),
    ("语文园地", 8, "", "语文园地八", 112,
     "狼láng 猩xīng 鹤hè 蛇shé 鸽gē 蚕cán 虾xiā 蚓yǐn 骆luò 驼tuó 狮shī"),
]

PINYIN_RE = re.compile(r"^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹ]+$")
CJK_RE = re.compile(r"^[\u4e00-\u9fff]$")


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
for gi, (section, unit, lesson_no, title, page, data) in enumerate(GROUPS, 1):
    items = parse(data)
    chars = []
    for ch, py, poly in items:
        seq += 1
        rec = {"id": f"YW-SZ-{seq:03d}", "char": ch, "pinyin": py}
        if poly:
            rec["polyphone"] = True
        chars.append(rec)
    if section == "阅读":
        gid = f"YW-SZ-{unit}-{lesson_no}"
    elif section == "识字":
        gid = f"YW-SZ-{unit}-S{lesson_no[-1]}"
    else:
        gid = f"YW-SZ-{unit}-YD"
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
counted = total - poly_n
assert (total, counted, poly_n) == (482, 460, 22), (total, counted, poly_n)

# 同字异音（课本刻意重复列出）：号 铺 盛 似 冲
from collections import Counter, defaultdict
cnt = Counter(c["char"] for c in allc)
dups = sorted(ch for ch, n in cnt.items() if n > 1)
assert dups == sorted(["号", "铺", "盛", "似", "冲"]), dups
by_char = defaultdict(list)
for g in groups:
    for c in g["characters"]:
        by_char[c["char"]].append((g["title"], c["pinyin"], bool(c.get("polyphone"))))
for ch in dups:
    assert len({py for _, py, _ in by_char[ch]}) == len(by_char[ch]), (ch, by_char[ch])
assert len({(c["char"], c["pinyin"]) for c in allc}) == total
assert len({c["id"] for c in allc}) == total

sec_n = Counter(g["section"] for g in groups)
cnt_by_sec = Counter()
for g in groups:
    cnt_by_sec[g["section"]] += g["count"]

meta = {
    "title": "识字表（统编版语文二年级上册·2025修订）",
    "book": "义务教育教科书·语文·二年级上册（统编版，2025年修订）",
    "pages": "p108-112",
    "source": "content/sources/语文-2025修订/识字表-p108.jpg ～ p112.jpg（家长拍照）",
    "transcribed_at": "2026-12-26",
    "book_stated_total": 460,
    "printed_total": total,
    "polyphone_total": poly_n,
    "count_total": counted,
    "footnote": "识字表中蓝色的字此前已作为生字认读，此处作为多音字学习，不计入生字总数。",
    "counts": {
        "groups": len(groups),
        "printed": total,
        "polyphones": poly_n,
        "total": counted,
        "groups_by_section": {"阅读": sec_n["阅读"], "识字": sec_n["识字"], "语文园地": sec_n["语文园地"]},
        "chars_by_section": {"阅读": cnt_by_sec["阅读"], "识字": cnt_by_sec["识字"], "语文园地": cnt_by_sec["语文园地"]},
    },
    "status_rule": "全部 needs_parent（家长拍照转录，待家长核对拼音/字形后回复「识字表签字」→ 改 signed）；仅 signed 可进入孩子端。",
    "notes": [
        "逐页转录自家长拍摄的《识字表》p108-112；印刷 482 字 = 书页标注 460 生字 + 22 个蓝色多音字（不计入生字总数），与书页「共460个生字」完全一致。",
        "蓝色多音字（22 个，标 polyphone=true）按课本注音：教jiāo、没mò、种zhǒng、为wéi、得dé、行háng、场cháng、转zhuàn、都dū、好hǎo、干gān、分fēn、更gèng、号háo、当dàng、斗dòu、觉jué、铺pū、盛chéng、似sì、朝cháo、冲chòng。",
        "同字异音另列（课本刻意重复，共 5 字）：号（号hào/寒号鸟háo*）、铺（铺pù/铺pū*）、盛（盛shèng/盛chéng*）、似（似shì/似sì*）、冲（冲chōng/冲chòng*）。",
        "跨页续行已归位：识字2「化、桂」在 p109 顶端；阅读8「抢、状、岩」在 p110 顶端；阅读15「疼、敬」在 p111 顶端；语文园地四「维、码」为 p110 第二行；语文园地七「蝗」为 p111 第二行。",
        "字形易混已放大核对：语文园地四首字为「订」（dìng，不是钉）；阅读10「钉」读 dìng；阅读17「似」读 shì。",
        "分组：35 个（阅读 23、识字 4、语文园地 8），与教材目录一一对应；第 7、18 课为《古诗二首》。",
    ],
}

data = {"meta": meta, "groups": groups}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "识字表-统编二上-2025.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("shizi groups", len(groups), "chars", total, "polyphone", poly_n, "counted", counted, "validated OK")
