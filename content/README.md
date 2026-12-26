# content/ 说明

本目录存放学习内容资产（题库、字表/词表、自然拼读内容、生成脚本与审核台账）。

## 当前状态（2026-12-26）
- **语文·词语表**：`content/语文/词语表-统编二上-2025.json` —— 27 课次，**印刷 236 词**（与书页标注「共236个词」一致）+ **手写补充 109 条**（每课 `handwritten` 单列；第7、18课古诗二首仅手写词；页脚「22.」3 词归第 22 课；原 110 条，家长核对第9课无「犬」字已删除）；全部 `signed`（家长 2026-12-26），7 条字迹 `verify` 留痕。
- **语文·识字表**：`content/语文/识字表-统编二上-2025.json` —— **35 组 482 字**（阅读 23 课、识字 4 课、语文园地一～八）= **460 生字 + 22 蓝色多音字（蓝字不计入生字总数）**，与书页「共460个生字」一致；每字一条 `YW-SZ-001～482`，含 `char`、`pinyin`，蓝字 `polyphone: true`；原文在 `content/sources/语文-2025修订/识字表-p108～112.jpg`；状态 `needs_parent`（待家长核对拼音/字形后「识字表签字」）。写字表待转录。
- **数学**：`content/数学/数学题库-苏教二上-v0.2.json` —— **230 题**：口算 120 + 应用题 30（首轮签字）+ 三位数 30 + 有余数除法 30 + 图文题 20（「新增数学签字」）；全部 `signed`。脚本 `content/scripts/gen_math.py` 可复现。
- **英语**：`content/英语/自然拼读-从0起步-v0.1.json` —— 26 字母音 + 12 CVC 词族 59 词 + 40 高频词 + 8 周计划；`content/英语/字母认读-A-Z-v0.1.json` 26 条；共 151 条 `signed`（4 问按默认：英式、40 高频词、缺图词用矢量图、第5周开可选 CVC 听写）；不依赖教材。
- 进度与核对清单：`content/内容进度与核对清单-v0.4.md`。
- 自检：`python3 content/scripts/validate_content.py`（当前 **ALL PASS**）；台账重建：`python3 content/scripts/rebuild_ledger.py`。

## 目录
- `sources/`：家长提供的课本照片原图（仅本地留档、随私有仓库保存，不对外）
- `语文/`：词语表 JSON（按单元/课次；印刷词与手写补充词分列）、识字表 JSON（35 组、按书页顺序）
- `数学/`：程序生成的口算、应用题、三位数、有余数除法、图文题
- `英语/`：字母认读 + 自然拼读（字母音 / CVC 词族 / 高频词 / 8 周计划）
- `scripts/`：`gen_shizi.py`、`gen_math.py`、`gen_english.py`、`rebuild_ledger.py`、`validate_content.py`
- `审核台账.csv`：全量内容审核记录（唯一可信来源，由 `rebuild_ledger.py` 从 JSON 重建）

## 审核状态
`draft` → `auto_ok` → `needs_parent` / `rejected` → `signed`（仅 signed 可进入孩子端）
- 当前：**915 条** —— `signed` 433 条（语文词语表 52、数学 230、英语 151；审核人家长、2026-12-26）+ `needs_parent` 482 条（识字表，待签字）。
