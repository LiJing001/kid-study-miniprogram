# 决策记录 ADR

> 格式：编号 | 日期 | 状态（已确认/暂定/待确认） | 决策 | 理由 | 备选与影响

---

## ADR-001 项目定位：家长自用的复习与陪伴工具
- 日期：2026-12-26｜状态：已确认（家长回答 ⑥⑦⑧）
- 决策：面向自己孩子（二年级上、期末复习阶段），家长陪着使用；个人主体、暂不注册 AppID；首版覆盖全量功能，分批交付。
- 理由：家长明确家长自用；个人主体 + 家长自用可避免对外发布所需的类目与合规复杂度。
- 影响：不做用户增长、支付、社交；数据只服务于这一个孩子；未来若对外发布需重新评估主体与类目。

## ADR-002 课程内容基线：以课标 + 孩子实际教材为唯一来源
- 日期：2026-12-26｜状态：已确认
- 决策：语文按统编版二年级上册（2025 修订）；数学按苏教版二年级上册（2025 修订）；英语按沪教版（一起，2024，山西用）二年级上册。任何题目必须能追溯到课标条目 + 教材位置。
- 理由：2022 版课标按学段而非逐年级规定内容；山西太原教材版本经省目录核实，英语为沪教版山西用，不是上海本地版/译林版。
- 待办：请家长提供课本封面、目录、写字表/词语表/英语单词表照片用于逐条核对。

## ADR-003 作业陪伴取向：自主支持，不做实时监工
- 日期：2026-12-26｜状态：已确认（家长回答 ⑪）
- 决策：家长端只做任务配置与事后周报；不做实时画面监控、不做随时纠错弹窗；卡题先问「你卡在哪一步」。
- 理由：一二年级追踪研究（Park 等 2023，N=563）与三水平元分析（Xu 等 2024，N=378222）显示，未被邀请的监控/检查/代做与成绩下降相关，只有自主支持呈正相关（r=0.164）。
- 影响：产品不提供「远程看孩子写作业」功能；拍照批改由家长主动发起。

## ADR-004 激励与反馈：具体过程表扬 + 代币渐退 + 情绪先降温
- 日期：2026-12-26｜状态：已确认（家长回答 ⑰⑱⑲）
- 决策：
  1. 所有反馈文案零批评；只描述具体行为与努力过程。
  2. 星星代币：3～5 个起换，权利/陪伴型奖励，**不扣星**，**不把「不发脾气」单独作为奖励目标**；第 3 周起进入渐退（拉长兑换、增加口头表扬与自我记录）。
  3. 情绪爆发走「一键冷静角」：呼吸 + 情绪命名 + 短时隔离，事后复盘，不扣星、不惩罚。
  4. 星座只作趣味标签，不出现在策略逻辑里。
- 理由：过程表扬优于能力表扬（Mueller & Dweck 1998；Brummelman 2017）；代币制有较大效应但停用后消退，须配社会性表扬与自我监控（Kaiser 等 2022）；6～12 岁专注 20～30 分钟，二年级适合 10～15 分钟一段（避免照搬成人 25 分钟番茄钟）。

## ADR-005 英语定位：预备级视听说为主，简单听写作为可选加练
- 日期：2026-12-26｜状态：已确认（家长回答 ④⑭⑮ 与课标事实的折中）
- 决策：主线按英语课标预备级「视听说」设计，先解决「听得懂、敢开口」；家长要求的字母/简单单词听写作为**家长开启的可选模块**，仅在认读过关后解锁，每天 ≤ 5 个，只考已学内容，不计分不排名、不批评。
- 理由：课标预备级不设词汇表、不要求拼写；家长明确希望孩子跟上校内且能做简单听写。两者不冲突的前提是听写不超前、不成为压力源。
- 影响：产品里出现「听写挑战（家长已开启）」入口，默认关闭。
- **2026-12-26 修订**：见 ADR-013、ADR-014——英语改为「从 0 独立 · 自然拼读」路线，不再依赖教材单元；听写为家长开启的可选模块；三科内容已全部家长签字（`signed`）。

## ADR-006 语音助手：接入大模型对话，但限域 + 安全护栏 + AI 标识
- 日期：2026-12-26｜状态：已确认（家长回答 ⑩）
- 决策：采用「按住说话 → ASR → 安全过滤 → 大模型 → 输出审核 → TTS」链路；角色限定为学习伙伴；不直接给答案、不评判、不聊与学习/情绪无关的开放话题；对话摘要家长可查可删。
- 理由：满足家长语音互动诉求；儿童使用需内容安全与合规（AI 生成内容标识义务、儿童隐私）。
- 待确认：模型来源与每日额度、是否接受生成式 AI 语音显式标识、是否允许保存录音。

## ADR-007 拍照 OCR：家长端入口，人工确认，不作自动判分
- 日期：2026-12-26｜状态：已确认（家长回答 ⑫）
- 决策：首版包含；仅家长端拍照；识别后必须家长确认/修正，孩子端只看到「这几处我们再看看」；图片识别后默认立即删除，仅保留文字与家长确认记录。
- 理由：手写 OCR 官方口径 85% 左右且来源口径不一，不能作自动判分唯一依据；儿童手写照片属敏感个人信息。

## ADR-008 记录与版本管理：GitHub 私有仓库 + 仓库内 Markdown
- 日期：2026-12-26｜状态：已确认（家长回答 ⑳㉑）
- 决策：GitHub 私有仓库 `kid-study-miniprogram`（账号 LiJing001）；文档放 `docs/`；内容放 `content/`；工程放 `miniprogram/`；提交前缀 `[docs]` `[content]` `[audit]` `[feat]` `[fix]`；每次专家意见/审核变更必须留 commit 与台账记录。
- 现状：本机 `git` 因缺少 Xcode Command Line Tools 不可用；已触发安装（2026-12-26，安装弹窗等待家长点「安装」）。
- 进展 2026-12-26 14:15：通过 GitHub 连接器调用 `create_repository` 返回 `403 Resource not accessible by integration`（连接器无权建仓）。**待家长在 github.com 手动新建私有空仓 `kid-study-miniprogram`（勾选 Add a README 生成 main 分支）后，再由连接器推送首批文档。**
- 进展 2026-12-26 14:30：Xcode Command Line Tools 安装完成（`git version 2.37.1`）。工作区已 `git init -b main`，并完成本地首次提交 `f007ce9`（12 个文件，1215 行）；`.workbuddy/`、`node_modules/` 等已加入 `.gitignore`。远程尚未推送（等待 GitHub 仓库建好；`git ls-remote` 连接被重置）。
- 进展 2026-12-26 14:40：ADR-011 确认后升级文档（PRD v0.2 + 个性化任务规格 v1.0），待提交；GitHub 远端仍待仓库创建与网络可达后推送。

## ADR-009 每日学习时长与节奏（已确认）
- 日期：2026-12-26｜状态：**已确认**（家长回答 ②，2026-12-26；见 ADR-012）
- 决策：虽然每天可用 3 小时，但默认学习总量设 50～60 分钟（英语 30 + 语文/数学复习 20～30），拆为 3～4 段、每段 10～15 分钟，段间休息 3～5 分钟起身活动；**周末屏上学习上限 90 分钟** + 亲子互动；20:30 后不推送新任务。
- 理由：二年级专注基线有限；避免把「可用时长」变成「必须学满」；保护视力和学习动机。
- 已确认：家长同意默认值与周末上限；超出每日额度默认顺延到明天（ADR-011）。

## ADR-010 个人主体且无 AppID 下的技术与预览路径（待 Phase 3 验证）
- 日期：2026-12-26｜状态：待确认
- 决策方向：先用 WorkBuddy 内的小程序预览/托管验证（不依赖 AppID）；语音用腾讯云 ASR/TTS（个人主体可用 asr.js 方案），大模型与数据用云服务，OCR 用腾讯云手写识别。是否注册个人小程序 AppID、类目如何选，在 Phase 3 查证后在微信公众平台实际确认。
- 风险：个人主体教育类目能力有限；腾讯云账号需实名并产生少量费用；ASR 免费额度（基础版 5 小时/月）可能不够，需评估。

## ADR-011 个性化任务：老师任务录入 → AI 拆解（已确认，P0，排 M1.5）
- 日期：2026-12-26｜状态：**已确认**（家长回答 5 问）
- 决策：新增 P0 功能：家长粘贴**微信群文字** → LLM 解析为结构化字段 → 规则模板拆成 10～15 分钟小步 → 家长对照原话确认 → 孩子端分步打卡 → 未完成顺延。
- 家长确认（2026-12-26）：
  1. **录入**：微信群文字 → 首版**仅文字**为 P0；截图 P1（待 OCR 就绪）；语音/口头转述/手写 P2。
  2. **形态**：**A 拆解 + 打卡** → 题目线下完成，App 管步骤与节奏；不自动生成在线题、不自动判；B（在线题自动判）列 P2。
  3. **排期**：**只给建议** → 家长点「加入今日/加入计划」才生效，永不自动排入每天任务。
  4. **超量**：**默认顺延到明天**（不扣星、不批评）；家长可改「只留最小必做 / 手动删」。
  5. **隐私**：接受「提示裁剪 + 识别后即删原图、只留文字」；文字模式提示去掉其他孩子姓名，并自动屏蔽手机号/身份证号样式。
- 边界：AI 只做理解与儿童化表达；数量、页数、截止日、时长上限与拆分由规则引擎控制；老师原话保留对照；不能自动判的任务只做行动卡 + 家长确认/自评；不静默改数量；解析不编词、不编题。
- 影响：家长端 3 页（录入/解析确认/本周任务板）、`teacher_task` / `task_step` 2 表、F-P19～F-P23；排入 **M1.5**；PRD 升级为 v0.2。
- 规格与验收：`07-个性化任务-功能规格-v1.1.md`（原 v1.0，10 节；v1.1 起 M1.5 出口 11 条验收标准，见 ADR-017）。

## ADR-012 默认设定 6 项确认（产品名/时长/奖励/对话/OCR/听写流程）
- 日期：2026-12-26｜状态：**已确认**（家长回答 ①～⑥）
- 决策：
  1. **产品工作名**：小步星球。
  2. **每日时长**：默认 50～60 分钟（英语 30 + 语数 20～30，分 3～4 段）；周末屏上学习上限 90 分钟。
  3. **星星兑换**：3 星起换；默认奖励：选周末活动 / 亲子游戏 1 局 / 多听 1 个故事 / 决定晚饭一道菜；家长可增删；不含「不发脾气」单独奖励；第 3 周起渐退提示。
  4. **大模型对话**：摘要保存 7 天（可关）+ 每日对话上限（默认 20 轮，可调）；家长可查看、单条删、全部删。
  5. **拍照 OCR**：原图识别后立即删除，只留文字；识别结果须家长确认，不自动判分。
  6. **语文听写首版流程**：家长代拍作业 / 家长勾「会写、再看一眼」，不要求孩子独立拍照、不自动判。
- 影响：PRD 升级 v0.3（§9 改为已确认设定表）；F-P5 / F-P8 / F-P13 / F-P14 默认值按此落实。
- 备注：家长提供的语文课本照片（目录、识字表 p108–112、写字表 p113–115、词语表 p116–118）已归档到 `content/sources/语文-2025修订/`；词语表转录 237 词（书页标 236，差 1 待核）；数学口算 120 + 应用题 30 已生成并验算（待签字）；英语仅字母 A–Z（待教材）。

## ADR-013 手写补充词纳入 / 数学签字并扩三类 / 英语改从 0 独立自然拼读 / GitHub 仓库就绪
- 日期：2026-12-26｜状态：**已确认**（家长回复：① 手写补充词也要；② 数学同意签字、三位数/有余数除法/图文题加入；③ 英语可不根据教材，从 0 制定自然拼读计划；Git 已建好）
- 决策：
  1. **语文**：手写补充词全部纳入但**单列**。印刷词表复核后为 **236 词**，与书页「共 236 个词」一致（「宽广」属印刷词保留；「金桂」属手写补充已移出）；27 个课次（新增第 7、18 课古诗二首，印刷为空、仅手写词）；手写补充共 **110 条**，页脚「22.」3 词归第 22 课；其中 8 条低置信（午休/肥肉/直尺/金银/犬/第九/地洞/是呢）标 `verify`，待家长核对；全部 `needs_parent`。
  2. **数学**：原 150 题（口算 120 + 应用题 30）**已签字 `signed`**（审核人：家长，2026-12-26）；新增 **三位数 30 + 有余数除法 30 + 图文题 20 = 80 题**，状态 `auto_ok` 待家长签字；库存 **230 题**，文件 `content/数学/数学题库-苏教二上-v0.2.json`。未生成算盘、七巧板、方向、人民币购物。
  3. **英语**：放弃按教材单元路线，改为**从 0 独立 · 自然拼读**：8 周（1～4 周 26 字母音；5～8 周 12 个 CVC 词族 59 词 + 40 高频词）；首版只教短元音 CVC，不混入 magic e/字母组合；听写仍为家长开启的可选模块（第 5 周起、每周 2 次、每次 3～5 个已过关 CVC 词，不考高频词拼写、不判错）；口音暂按英式；音频待生成；7 个词缺配图。文件 `content/英语/自然拼读-从0起步-v0.1.json`（151 条含字母认读，全部 `auto_ok`）。
  4. **GitHub**：私有仓库 `https://github.com/LiJing001/kid-study-miniprogram` 已建好（含远端初始 README，已合并且保留本项目 README）。**远端尚未推送**：GitHub 连接器只读（`push_files` 返回 403）、本机无 HTTPS 凭据也无 SSH 公钥（`git push` 报 `could not read Username`）。待家长提供该仓库 PAT（Contents 读写）或添加 SSH 公钥后执行 `git push -u origin main`；之后按 `[docs]` `[content]` `[audit]` `[feat]` 提交并推送。
- 影响：PRD 升至 v0.4；`05-英语学习方案-v0.2.md`；`06-内容大纲与审核台账-v0.3.md`；章程 v1.2；核对清单 v0.2；审核台账重建为 **433 条**（needs_parent 52、signed 150、auto_ok 231）。
- 备注：本机直连 GitHub 需绕开系统代理（`env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY -u all_proxy git ...`），经代理 tunnel 返回 502。

## ADR-014 语文/新增数学/英语三科签字，删除手写词「犬」，英语 4 问按默认执行
- 日期：2026-12-26｜状态：**已确认**（家长回复：「没有犬这个字，语文签字，新增数学签字、英语签字」）
- 决策：
  1. **语文**：第 9 课《日月潭》手写补充词「犬」经家长核对书页不存在，**删除**（手写 110 → **109 条**，语文词条 345；`verify` 留痕 8 → 7：午休/肥肉/直尺/金银/第九/地洞/是呢）；删除记录写入 JSON `meta.sign.correction` 与台账行 `YW-CB-4-9-HW` 备注。27 个课次全部 `signed`（审核人：家长，2026-12-26）。
  2. **数学**：新增 80 题（三位数 30 + 有余数除法 30 + 图文题 20）家长回复「新增数学签字」，改为 `signed`（`sign_note` 留存）；连同首轮 150 题，**230 题全部 signed**。
  3. **英语**：家长回复「英语签字」，151 条全部 `signed`；签字时未另答 4 问，按方案默认执行并写入 `meta.sign.defaults_adopted`：**英式口音**（z=/zed/、短 o=/ɒ/）、**高频词保留 40**、**7 个缺图词（mat/fan/fig/wig/bit/fit/lot）用矢量图补**、**第 5 周起开放可选 CVC 听写**（家长开关控制、不判错）；**英语专家复核仍待完成，不阻塞使用**。
  4. **GitHub 推送**：家长选择 SSH 方式，已在本机生成专用密钥 `~/.ssh/id_ed25519`（ed25519，无口令），家长将公钥添加到 GitHub 账号 LiJing001（Settings → SSH keys）；认证通过后 remote 切换为 `git@github.com:LiJing001/kid-study-miniprogram.git`，**`main` 已成功推送到 `origin/main`**（含全部历史提交与课本原图），并建立 upstream 跟踪。
- 影响：PRD 升至 v0.5；`05-英语学习方案-v0.3.md`；`06-内容大纲与审核台账-v0.4.md`；章程 v1.3；核对清单 v0.3；`content/审核台账.csv` 重建为 433 条、**全部 signed**（语文 52、数学 230、英语 151）；`validate_content.py` → ALL PASS。
- 备注：签字后所有内容均可进入孩子端；下一步为识字表 460 字 / 写字表 250 字转录、英语音频与 7 个矢量图、小程序 M1 工程。

## ADR-015 识字表 460 生字转录（482 字 = 460 生字 + 22 蓝色多音字）
- 日期：2026-12-26｜状态：**已执行，待家长签字**
- 触发：家长指示「先做第 1 项，转录识字表 460 字」。
- 做法：
  1. 从 `content/sources/语文-2025修订/识字表-p108.jpg ～ p112.jpg` 逐页转录，每页裁上下两半放大核对字形与声调；生成脚本 `content/scripts/gen_shizi.py` → `content/语文/识字表-统编二上-2025.json`。
  2. **核对口径**：印刷 482 字，其中蓝色多音字 22 个（书页脚注「蓝字此前已作为生字认读，此处作为多音字学习，不计入生字总数」），482 − 22 = **460**，与书页「（共460个生字）」完全一致。
  3. 分组 35 个（阅读 23 课 333 字、识字 4 课 60 字、语文园地一～八 89 字），与教材目录一致；每字一条 `YW-SZ-001～482`，字段 `char`、`pinyin`，蓝字加 `polyphone: true`。
  4. 跨页续行归位：识字2「化、桂」(p109 顶)、阅读8「抢、状、岩」(p110 顶)、阅读15「疼、敬」(p111 顶)、语文园地四「维、码」(p110 第二行)、语文园地七「蝗」(p111 第二行)。
  5. 放大核对易混点：语文园地四首字为「订」(dìng) 非「钉」；阅读10「钉」读 dìng；阅读17「似」读 shì（非多音字），阅读18「似」读 sì*（蓝字）；同字异音按课本重复列出 5 字（号、铺、盛、似、冲）。
  6. 状态全部 `needs_parent`（未直接放行）；家长核对 22 个蓝字注音与易混字后回复「识字表签字」→ 改 `signed`。
- 影响：`content/审核台账.csv` 重建为 **915 条**（signed 433 + needs_parent 482；识字表题型「识字表·生字认读」460 + 「识字表·多音字(蓝字不计数)」22）；`validate_content.py` 新增识字表 18 项校验并 ALL PASS；`docs/06` 升 v0.5、PRD 升 v0.6、核对清单 v0.4、章程 v1.4。
- 备注：下一步为家长核对签字 → 写字表 250 字（p113–115）转录 → 生字认读/看拼音写词/错字重练。

## ADR-016 写字表 250 字转录（p113–115；含印刷拼音与 36 个多音字提示）
- 日期：2026-12-26｜状态：**已执行，待家长签字**
- 触发：家长指示「直接开始转录写字表 250 字（p113–115）」。
- 做法：
  1. 从 `content/sources/语文-2025修订/写字表-p113.jpg ～ p115.jpg` 逐页转录（每页裁上下两半放大核对），生成脚本 `content/scripts/gen_xiezi.py` → `content/语文/写字表-统编二上-2025.json`。
  2. 统计与书页「（共250个字）」一致：阅读 23 课 195 字 + 识字 4 课 35 字 + 语文园地 8 组 20 字 = 250 字；35 组，**250 字互不重复**（写字表无同字异音重列）。
  3. 每条记录 `YW-XZ-001～250`，字段 `char`、`pinyin`（课本在字上方的印刷注音，照录）、多音字加 `polyphone: true`。
  4. **多音字 36 个**（教学提示，非课本蓝字标记）：哪 作 别 发 转 夹 处 柏 提 吗 啊 给 曲 数 尽 钉 号 观 呀 答 种 吧 奇 难 令 似 论 切 散 要 得 谁 宁 仔 拉 呢；听写/看拼音写词须带语境。
  5. 与识字表交叉：命中 5 个蓝字多音字（号hào↔号háo、种zhòng↔种zhǒng、得dé↔得dé、转zhuǎn↔转zhuàn、似sì↔似sì）；其余在识字表出现过的单音字读音一致（脚本断言）。分组 id 与标题和识字表一一对应。
  6. 状态全部 `needs_parent`；家长核对后回复「写字表签字」→ 改 `signed`。
- 影响：`content/审核台账.csv` 重建为 **1165 条**（signed 433 + needs_parent 732：识字表 482 + 写字表 250）；`validate_content.py` 新增写字表 21 项校验 → ALL PASS；`docs/06` 升 v0.6、PRD 升 v0.7、核对清单 v0.5、章程 v1.5。
- 备注：写字表转录完成后，字表材料齐备（识字表 + 写字表 + 词语表）；下一步为家长签字 → 生成生字认读/看拼音写词/错字重练 → 英语音频 → 小程序 M1 工程。

## ADR-017 个性化任务第二轮定稿（1A / 2A / 当天傍晚）+ 真实王老师消息样例
- 日期：2026-12-26 16:20｜状态：**已确认**（家长回复「1A 2A 3当天傍晚，按这个定稿更新规格」并提供班主任-王老师微信群消息截图）
- 决策：
  1. **1A 不做静态题**：生字认读 / 看拼音写词 / 错字重练不进每日任务；识字表 482、写字表 250、词语表 236 + 109 手写词改作**老师任务拆解的「范围查表底表」**（`lookup_scope`：范围引用 → 查表展开课次/字数/词条与数量）。`signed` 才可展示到孩子端，`needs_parent` 只在家长端作参考、签字后自动放行。此前为静态题做的 pypinyin 调音调查已停止，未写入任何内容文件；内容/台账数据本轮无变更（仍 1165 条：signed 433 + needs_parent 732）。
  2. **2A 孩子自己点「我做好了」+ 写作业模式整页（F-P24）**：全屏整页 = 当前步骤卡（≤12 字）+ 进度「第 n 步 / 共 N 步」+ 大沙漏（不响铃、到点问「还想再做一会儿吗」）+ 一句具体鼓励（只描述动作与时长）+ 大按钮「我做好了」；点完 1 屏过程反馈后**自动进下一步，不等家长**；需家长读词/看过/签字的步骤挂家长端待办（不阻塞下一步、不阻塞领星）；常驻「我需要冷静一下」「先停一下」；`write_session` 只记开始/结束/用时/暂停/叫家长次数，家长端无实时盯屏画面；可选「陪同模式」默认关。周报分「自报完成 / 家长看过」两列，不产出正确率。
  3. **3 当天傍晚排期**：老师消息默认下午/傍晚发 → 录入后从「录入时刻 → 当日 20:30」的剩余时段与剩余额度（每日 60 / 周末 90，先保英语 30）排，能排几步排几步、其余顺延明天；**≥ 20:30 录入默认从明天排起**（可手改）。周六 16:20 录入的样例实测排 6 步（约 56 分钟）、1 步顺延。
  4. **老师消息三类分拣（F-P25）**：`study` 学习项 / `parent_prep` 家长准备项（打印、准备、签字）/ `event` 日程提醒（彩排、表演、带物品、回执）；`event` 只进「日程提醒」卡，不进学习步骤、不计时长、不计星；含准备动作（「复习动作和稿子」）生成可选小步默认不勾。一条句子可拆多个 item（第 3 条 = 打印准备项 + 完成打印练习学习项）。
  5. **样例入规格（`07-个性化任务-功能规格-v1.1.md` §6.5）**：真实王老师消息（2026-12-26 16:17）解析出学习项 3（自主复习第一二单元生字词-抄写/听写二选一、朗读知识点总结、完成打印的情境练习）+ 家长准备项 1（打印）+ 日程 2（2026-12-28 周一彩排、2026-12-29 周二上午表演）；查表实测：第一、二单元 = 识字 128 字（生字 121 + 蓝字 7）、写字 65 字、词语 77 词条（59 印刷 + 18 手写）；「自主/可以…也可以…」只给最小建议方案（抄写 16 词或听写 10 词），不强制全量。
- 影响：`docs/07-个性化任务-功能规格-v1.1.md`（重写，10 节）；PRD v0.8（§2.2 新增写作业模式页、§3.7 重写、F-P19～F-P25、§8 M1.5/M2、§9.1 字表用途、§10）；`docs/06` v0.7；`content/内容进度与核对清单-v0.6.md`；章程 v1.6；README 双份。
- 备注：内容 JSON 与审核台账本轮未改（自检仍 ALL PASS）；下一步为识字表/写字表签字（签字后作查表底表放行）与启动小程序 M1 → M1.5 工程。

## ADR-018 小程序工程首版：本地存储版 + 本地确定性规则解析引擎
- 日期：2026-12-26 晚｜状态：**已执行（工程搭建完成，待真机走查）**
- 触发：家长回复「好，开始搭建小程序工程」，并在「数据先存在哪里？」中选择 **本地存储（推荐先跑通）**。
- 决策：
  1. **数据层**：全部状态存本机 `wx.setStorageSync('wb_state_v1')`、草稿存 `wb_draft_v1`；不接云服务、不调用 `wx.login`、不发网络请求；家长端与孩子端同一台设备通过 4 位口令切换。后续要跨设备再另开云端版（`store.js` 接口已集中，便于替换）。
  2. **解析层**：不调用云端大模型，改为**本地确定性规则引擎**——`utils/parser.js`：预处理（去署名 / `@所有人` / emoji 序号；先打码 18 位证件号再打码 11 位手机号）→ 按条与分句 → 三类 `item_kind`（`study` / `parent_prep` / `event`），每项带可在清理后原文逐字定位的 `raw_quote`；低置信最多 1 个澄清问题；拆不出给 12 类模板手动建卡。同一输入恒定同一输出，便于 Node 测试；云端大模型版作为后续 M4 升级选项保留。
  3. **拆步与排期**：`utils/planner.js` 按规格 v1.1 规则拆 4～15 分钟小步（抄写 2 组×4 词、听写勾 5～10 词且不足 5 词不出步、朗读每单元 1 步、打印每张 12 分钟、口算每 8 题一段、英语零基础前置 1 分钟热身）；每日上限 60 / 周末 90、英语预留 30、`now ≥ 20:30` 默认明天、超量顺延；可选准备默认不勾、勾了锁在日程前一天；手动改期（`dateLocks`）、移除（`removedKeys`）、最小必做在换词/切换抄写↔听写在重算后仍保留。
  4. **工程结构**：原生微信小程序，14 页（入口 `index`；孩子端 `today / homework / focus / calm / stars / me`；家长端 `overview / plan / input / confirm / board / content / tools`），不用系统 tabBar（无图标文件），每页自绘固定 `.nav`；WXML 不使用 `?.` `??` 箭头函数与函数调用。
  5. **字表与数据**：`content/scripts/build_mp_data.py` 从 `content/` 生成 `data/zh-tables.js`（识字 482 / 写字 250 / 词语 345）与 `data/catalog.js`（totals 1165 = signed 433 + needs_parent 732）；识字表 / 写字表在孩子端默认只显示范围，家长在小程序「内容」页本机签字（`state.contentSign.chars / writeChars`）后放行，可撤回；与 `content/审核台账.csv` 的签字并行、尚未互通。
  6. **统计与交付**：`package.json` 安装 `@tencent-ai/workbuddy-analytics@^0.1.4`，`app.js` 的 `App(...)` 前接入并保留 `__WORKBUDDY_APPLICATION_ID__` 占位符；用 WorkBuddy「发布为应用」创建小程序应用 **小步星球**（`wbapp_h0hy6ZF9P1z9Tb5hzQRZ9Z`），交付 `.genie` 应用卡，当前未发布（`deployed: false`），发布可由家长在预览面板右上角「分享 / Share」继续。
- 影响：新增 `miniprogram/` 整个工程与 `content/scripts/build_mp_data.py`；根 `README.md`、PRD v0.8 §10、核对清单 v0.6 §7、规格 v1.1 附录 A 同步更新。
- 验证：`check-project.js` ALL PASS；`test-planner.js` 20/20；`smoke-pages.js` 8/8（Node 模拟 `wx` 走通确认→加入计划→任务板→内容签字→工具）；`validate_content.py` ALL PASS（内容未改动）。
- 未覆盖：本机未检测到微信开发者工具（`/Applications/wechatwebdevtools.app` 不存在），**未编译、未在模拟器或真机预览**；语音、拍照 OCR、英语音频、pypinyin 静态题、错题「再见面」盒未做（按 1A / M1.5 范围）；奖励固定 4 项、专注段 10/15 两档。

## ADR-019 词表选词不限数量 + 修复任务删除按钮无反应
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长试用后反馈「写字表和词语表不要做数量限制，程序里面任务删除按钮按下没反应」。
- 决策：
  1. **取消选词数量限制**：词语表在抄写 / 听写中均可任意勾选——移除抄写「每单元至少 4 个、最多 12 个、最多 5 组」与听写「5～10 个、不足 5 个不出步、截断前 10 个」；4 词一组 / 5 词一组只作步骤分组步长，不再限制总词数；至少勾 1 个词即生成步骤，清空才不出步并给提示；选词面板新增「全选 / 全不选」；`copy` / `dictation` 模板同步去掉 12 / 10 上限。「只留最小必做」作为显式按钮保留（抄写每单元 4 词 / 听写 5 词 / 朗读只读第 1 单元 / 打印 1 张）。
  2. **修复删除按钮无反应**：根因是 `wx.showModal` 要求 `confirmText / cancelText` 最多 4 个汉字，超过时 API 直接失败，弹窗不出现，看起来像按钮没反应。修复：`pages/parent/board/board.js`「删除整条」确认按钮「删除并清原文」→「删除」；`pages/parent/confirm/confirm.js`「只留最小必做」确认按钮 →「只留必做」。
  3. **防回归**：`scripts/check-project.js` 新增扫描所有页面 JS 中 `confirmText / cancelText` 超过 4 字的写法并直接报错；`scripts/smoke-pages.js` 的 `wx.showModal` 模拟同一 4 字限制（超限即失败并整体判失败）；`scripts/test-planner.js` 更新听写用例并新增「词表不限数量」用例。
- 影响：`miniprogram/utils/planner.js`、`pages/parent/confirm/confirm.{js,wxml}`、`pages/parent/board/board.js`、`utils/parser.js`（选项元数据 `pick_count: 'any'`）、三个校验脚本与相关文档。
- 验证：`test-planner.js` **21/21**；`smoke-pages.js` **8/8**；`check-project.js` **ALL PASS**（149 处事件 / 631 个 class / 按钮文案全部 ≤ 4 字）；`validate_content.py` ALL PASS。
- 未变：词只从已签字的词语表取；孩子端禁用词命中 0；可选准备、20:30 后默认明天、超量顺延、日期/移除/最小必做在重算后保留等规则不变。

## ADR-020 听写步骤由程序离线播报（program_read）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长反馈「听写这一步，需要程序给孩子播报听写」。
- 决策：
  1. **播报方式**：不接在线 TTS、不接插件（项目是本地存储、`touristappid`、无网络请求）——用 macOS 自带中文语音 `Ting-Ting` **离线预合成**词语表全部词条（341 个去重词）为短音频，随小程序包分发；由**程序**在写作业模式里按节奏逐词播报，替代原来的「请家长读词」。
  2. **数据与体积**：`content/scripts/build_dict_audio.py` 以 `content/语文/词语表-统编二上-2025.json`（印刷 + 手写核对词）为单一数据源 → `miniprogram/audio/dict/0001…0341.m4a`（AAC 16 kbps 单声道、裁掉首尾静音、去掉 m4a `free` 填充并修正 `stco`）+ `p-again.m4a` / `p-end.m4a` 两条提示音 → 索引 `miniprogram/data/dict-audio.js`（词 → 文件名，`srcFor / promptSrc`）；共 343 个文件约 883 KB，主包合计约 1.8 MB（含 node_modules）仍低于 2 MB 单包上限；脚本每次重跑会清掉不再使用的旧音频。
  3. **步骤语义**：带词表的听写步骤（`review_choice` 选听写、`dictation` 模板有范围）`verify_mode = program_read`，引导语「听小步星球播报的词，写到本子上；每个词会读两遍，写完自己看一眼」；无词表的模板听写无音频可播，保留 `parent_read`。家长端总览待确认、确认页/任务板/今日标签同步（`程序播报 / 程序播报：词…`）；该步骤不再要求家长事后勾「看过了」（不阻塞，也不进待确认）。
  4. **孩子端交互**（`pages/child/homework`）：听写步骤显示「听写播报」卡：`idle` 点「开始听写」→ 读第一遍（`first`）→ 写 10 秒（`write1`，倒计时）→ 提示音「再听一遍」+ 读第二遍（`again`）→ 写 8 秒（`write2`）→ 下一词；最后一词读完进 `done`（「全部读完啦」+ 结尾提示音）。播放用 `wx.createInnerAudioContext`（`obeyMuteSwitch = false`，静音键下也出声），每个片段播完 `stop + destroy` 再播下一段。「重播这个词」按当前轮次重新计时；`onHide` / 「休息一下」自动暂停（`paused`），回来点「继续听写」或休息结束从当前词接着听；收尾提示音失败不改变「已读完」。
  5. **降级**：`InnerAudioContext` 不存在、创建/播放抛错或触发 `onError` → `broken`，自动显示家长读词卡 + 原词表（`revealWords = true`），不卡住孩子。
  6. **验证**：新增 `miniprogram/scripts/test-dictation.js`（8/8，Node 模拟 `wx.createInnerAudioContext` 走完播报/重播/暂停/休息/失败降级/步骤切换）；`test-planner.js` 增补第 22 条（`program_read`、无词表仍 `parent_read`、341 词音频文件齐全）；`check-project.js` ALL PASS；343 个 `.m4a` 全部 `afinfo` 与 `afconvert` 解码回 PCM 通过。
- 影响：`miniprogram/audio/dict/`（新增）、`miniprogram/data/dict-audio.js`（新增）、`content/scripts/build_dict_audio.py`（新增）、`utils/planner.js`、`utils/feedback.js`、`pages/child/homework/*`、`pages/child/today/today.js`、`pages/parent/{confirm,board,overview}`、三个测试脚本与文档。主包体积由约 0.6 MB 增至约 1.3 MB（不含 node_modules）。
- 未覆盖 / 风险：语音为离线合成、非真人录音、也非在线自然语音；**多音字未逐词人工核对**，个别词可能读错（需家长给孩子试听后反馈，或后续换真人录音 / 在线 TTS）；本机未装微信开发者工具，`InnerAudioContext` 真机出声、静音键、切后台行为未实测；音频文件体积接近主包上限，后续再加音频（如英语示范）需改分包或压缩。

## ADR-021 确认类弹层改用页面内实现（不再使用 wx.showModal）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长在应用卡预览里试用「计划」页，反馈「删除按钮不管用」（截图：数学口算 15 分钟卡片右上角「删除」）。ADR-019 只把过长的按钮文案改短，但计划页当时用的是合规的 `删掉 / 先留着`，仍然没反应 → 说明问题不只在文案长度，而是 `wx.showModal` 本身在该预览环境里不出现 / 回调不触发。
- 决策：
  1. **全部确认类交互改用页内 WXML 弹层**：新增 `miniprogram/utils/ui.js`（`box / ask / ok / cancel / close`），`ui.ask(page, { title, content, confirmText, cancelText, tone }, onOk, onCancel)` 把 `confirmBox` 写进页面 data 并记住回调；`ui.ok` 先清回调再关层再执行（连点只生效一次，回调内可再 `ask` 做二次确认）；`ui.cancel` 只关层（有 `onCancel` 才执行，用于专注页「回来啦 → 先停一下」要暂停）。各页 wxml 末尾内联同一段弹层（`.mask.confirm-mask` + `.confirm-box` + 取消/确认两个按钮，确认按钮按 `tone` 取 `btn-primary`（非破坏性）/ `btn-danger`（红色，破坏性）），样式在 `app.wxss` 的 `.confirm-*`；不使用 `<template>` / `<import>`，避免预览环境差异。
  2. **替换全部 11 处 `wx.showModal`**：`pages/parent/plan`（删除任务、超上限确认）、`pages/parent/board`（移除这一步、删除整条、只清原话）、`pages/parent/confirm`（只留最小必做）、`pages/parent/content`（签字、撤回）、`pages/parent/tools`（清空数据两次确认）、`pages/child/focus`（回来啦）。每页补 `confirmOk / confirmCancel / noop` 三个方法；删除/移除/清原话成功后加 `wx.showToast`（计划页「已删掉这个任务」），列表同步刷新。
  3. **防回归**：`scripts/check-project.js` 删除「showModal 文案 ≤ 4 字」规则，改为——页面 JS 一律禁止出现 `wx.showModal`；凡用了 `ui.ask` 的页面必须引入 `utils/ui.js`、data 有 `confirmBox`、wxml 有 `class="mask confirm-mask"` 且 `wx:if="{{confirmBox.show}}"`、js 有 `confirmOk / confirmCancel / noop` 三个方法、确认框 7 个样式 class 在 `app.wxss` 有定义。`scripts/smoke-pages.js` 的 `showModal` 改为只记录不回调并断言「页面调用 0 次」；所有确认类用例改成「动作 → 断言 `confirmBox.show` → `confirmCancel()` 不改 / `confirmOk()` 才生效」；新增第 7 条「计划页删除任务」与第 10 条 `ui.ask / ok / cancel` 基础行为。
- 影响：新增 `miniprogram/utils/ui.js`；`app.wxss` 新增 `.confirm-mask / .confirm-box / .confirm-title / .confirm-text / .confirm-actions / .btn-danger`；6 个页面的 js/wxml（plan、board、confirm、content、tools、focus）；`scripts/check-project.js`、`scripts/smoke-pages.js`；`README.md`、`miniprogram/README.md`。
- 验证：`check-project.js` **ALL PASS**（181 处事件 / 680 个 class / 无 `wx.showModal`）；负向验证——删掉 `plan.js` 的 `confirmOk` 或写回 `wx.showModal` 时，自检均报错退出 1；`smoke-pages.js` **10/10**；`test-planner.js` 22/22；`test-dictation.js` 8/8；`validate_content.py` ALL PASS。
- 未覆盖：本机无微信开发者工具，页内弹层的真机/预览实际点击（层级、遮罩、按钮热区、误触遮罩）未实测，仅 Node 模拟层面走通；`wx.showToast` 在预览环境是否展示未验证（删除反馈主要靠列表即时刷新）。

## ADR-022 修复听写播报没声音（静音开关失效 / 空壳环境无反馈 / 提示音失败误降级）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长反馈「听写没声音」。排查结论（代码 + 官方文档 + 社区）：
  1. **iOS 静音开关**：`InnerAudioContext.obeyMuteSwitch` 属性自基础库 2.3.0 起不生效，官方要求用 `wx.setInnerAudioOption({ obeyMuteSwitch: false })` 全局设置；原代码只设了实例属性 → 手机在静音挡时完全听不到（流程仍走、无报错）。
  2. **空壳环境干等**：若运行环境（如电脑预览模拟器）给了 `createInnerAudioContext` 但既不触发 `onEnded` 也不触发 `onError`，原逻辑会一直停在「读第一遍」没有任何声音也没有提示。
  3. **提示音误降级**：「再听一遍」提示音失败会直接退回家长读词；它只是点缀，不该影响主流程。
- 决策：
  1. `app.js` 的 `onLaunch` 与 `homework.js` 的 `onLoad` / `playClip` 调 `tuneAudio()` → `wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true })`（带 try/catch，兼容低版本）；实例 `obeyMuteSwitch = false` 留作低版本兜底，并显式 `volume = 1`。
  2. `playClip` 加看门狗：词 5 秒、`p-again` 4.5 秒、`p-end` 9 秒内既未结束也未报错 → 按失败处理（回调只触发一次，`stopClip` / `stopDictTimer` 会清掉计时器）。
  3. `playClip` 新增 `{ optional: true }`：失败也调用 `onDone` 继续往下走；`playAgain` 用它包住提示音，提示音播放失败/无能力时直接 `playClip(word)` 读第二遍这个词，词也播不了才 `breakDict()`；收尾提示音仍 `{ silent: true }`。
  4. `breakDict` 在家长读词卡上追加 `dictHint`：「听不到声音时：先看看手机音量，关掉静音开关；如果是在电脑预览里，请用手机微信扫码打开。」（`homework.wxml` `.hw-parent-hint` + wxss；切步骤清空）。
  5. 音频文件保持原样（343 个 m4a 全部可解码、映射无缺漏；m4a 在 iOS/Android 均受官方支持）。根路径 `/audio/dict/xxx.m4a` 经查是本地音频唯一可靠写法（相对路径真机不播），保持不变。
- 影响：`miniprogram/app.js`、`pages/child/homework/homework.{js,wxml,wxss}`、`scripts/test-dictation.js`、`README.md`、`miniprogram/README.md`。
- 验证：`test-dictation.js` **10/10**（新增：`wx.setInnerAudioOption` 在播放前以 `obeyMuteSwitch:false` 调用、`volume=1`；提示音报错后直接播词且不退回家长；无事件空壳环境看门狗超时后 `broken` + 家长读词卡 + `dictHint`）；`check-project.js` ALL PASS（181 事件 / 681 class）；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`validate_content.py` ALL PASS；341 词映射 0 缺失、343 文件 0 未使用。
- 未覆盖 / 风险：本机无微信开发者工具与真机，静音开关下的真机出声、看门狗超时在真机上的体感、WorkBuddy 电脑预览面板是否转发声音均未实测。若在电脑预览里仍听不到：大概率是预览模拟器不传声音，请在预览右上角「分享 → 试用小程序」用微信扫码在手机上试听；若手机上仍无声，会看到家长读词卡与排查提示。

## ADR-023 孩子端语音交互（离线鼓励语音：每一步点击 + 开始/结束前 + 5 分钟鼓励）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长提出「孩子端每一步点击都做一个语音交互，任务开始和结束前的鼓励话术，时间超过 5 分钟的鼓励等」。延续「预设话术 + 语音播报」定位（章程 ⑩、清单第 10 项），不接在线 TTS / 大模型。
- 决策：
  1. **音频生产方式同听写播报**：新增 `content/scripts/build_voice_audio.py`（复用 `build_dict_audio.py` 的 `say_to_wav / trim_wav / remove_free_and_fix`），用 macOS `Ting-Ting`、语速 200 离线合成 **31 条**鼓励语音，输出 `miniprogram/audio/voice/<key>.m4a`（AAC 12 kbps、单声道、16 kHz，`-d aac@16000 -b 12000`）与 `miniprogram/data/voice-audio.js`（`clips[key] = {file, text}`、`srcFor / textFor`）；生成前自查文案禁用词，增量生成、自动清旧文件。31 条共约 160 KB（主包 1.95 MiB < 2 MiB，余量约 50 KB）。
  2. **统一播放器 `utils/voice.js`**：`say(key, opts)` / `stop()` / `isPlaying()` / `srcFor / textFor`；同一时间只说一句（`say` 先 `stop` 上一条）；每句 7 秒看门狗（`opts.timeoutMs` 可调），播完 / 报错 / 超时 / 无 `createInnerAudioContext` / 未知 key 都静默释放，不弹错、不阻断任务；`tune()` 调 `wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true })`，`volume = 1`，与 ADR-022 听写播报一致。
  3. **写作业页（homework.js）**：新增 `speak(key)`（听写正在播词时先 `pauseDict()` 再说话，避免两路声音叠在一起）；`playClip` 开头 `voice.stop()`（点「开始听写 / 重播这个词」后由词音频接管）。
     - `beginStep(idx, quiet)`：非静默时按情况说 `start_first`（第一步）/ `start_next`（接着来）/ `start_last`（只剩最后一步）/ `need_parent`（要家长看、签字、读词的步骤改说请家长）；`skipStep` 说 `skip_step` 后以 `quiet=true` 换到下一步（不重复报开始）。
     - `doneStep` → `done_step`；`showSummary` → `summary`；`restNow` → `rest`；`resumeFromRest` → `resume_rest`（若听写自动续播则不叠这句）；`pauseAndLeave` → `pause_leave`；`callParent` → `called_parent`；`moreTwo` → `more_2min`。
     - `tick`：`elapsed === 300` → `mid_5`；`elapsed === 600` → `mid_10`；剩余 ≤60 秒且步骤 >2 分钟 → `nearly_done`（**先于** 5 分钟判断：6 分钟步骤同一时刻只说「收个尾」）；到点 → `timeup`；`moreTwo` 重置收尾提醒并在延长后的最后 1 分钟再提醒。每项每步最多一次（`spokenMid5 / spokenMid10 / spokenNear`），`beginStep` 重置。
  4. **专注页（focus.js）**：`onLoad` / `reset` → `focus_setup`；`selectMin` → `min_10` / `min_15`；`start` → `focus_start`；`pause` → `focus_pause`；`resume` 与「离开超 1 分钟回来选继续」→ `focus_resume`（选先停一下 → `focus_pause`）；`moreTwo` → `more_2min`；`finish` → `focus_done`；`leaveEarly` → `pause_leave`；`tick` 同样有 `mid_5`（300 秒）/ `mid_10`（600 秒）/ `nearly_done`（剩 60 秒）/ `timeup`，`moreTwo` 重置收尾提醒。
  5. **冷静角（calm.js）**：`onLoad` → `calm_welcome`；`chooseEmotion` → `calm_breath`；`startThings` → `calm_thing`；`goAsk` → `calm_ask`；`finishBack` → `calm_back`；`finishParent` → `calm_parent`。
  6. **我的星星（stars.js）**：`wantReward` 星星不够 → `reward_short`；申请成功 / 已在等确认 → `reward_ok`。
  7. **不做语音的点击**：底部导航、纯跳转按钮（回到今日、去看看我的星星）与家长入口保持安静；点今日任务卡由进入写作业页的第一句承担；点「做一段专注练习 / 开始」由专注页首句承担；点「我需要冷静一下」由冷静角欢迎承担。
  8. **防回归**：`scripts/check-project.js` 新增 5c 段——31 个语音点文件齐全且 ≥400B、文案过禁用词、调用的字面量语音点必须存在、每个语音点必须有页面在用；`scripts/test-voice.js` 新增 18 条用例；`scripts/test-dictation.js` 断言按 `/audio/dict/` 过滤，并新增「进入听写步骤先播开始鼓励、开始听写后词音频接管、听写中叫家长先暂停听写」。
- 影响：新增 `content/scripts/build_voice_audio.py`、`miniprogram/utils/voice.js`、`miniprogram/data/voice-audio.js`、`miniprogram/audio/voice/*.m4a`（31）、`miniprogram/scripts/test-voice.js`；修改 `pages/child/{homework/homework.js, focus/focus.js, calm/calm.js, stars/stars.js}`、`scripts/check-project.js`、`scripts/test-dictation.js`、`README.md`、`miniprogram/README.md`。
- 验证：`check-project.js` ALL PASS（181 事件 / 681 class）；`test-voice.js` **18/18**；`test-dictation.js` 10/10；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`validate_content.py` ALL PASS；31 个语音 m4a 全部 `afconvert` 解码通过且非静音；主包 2,046,994 字节（1.95 MiB）< 2 MiB。
- 未覆盖 / 风险：本机无微信开发者工具与真机，语音真机出声、静音开关、连续点击切换、与听写播报交替、后台/来电中断均未实测；语音为 `Ting-Ting` 离线合成、非真人录音，多音字个别可能读不准；音频占主包约 160 KB，主包余量已不多（再增功能需先挪资源或删减音频）。

## ADR-024 语音改神经语音并放慢语速（换 Edge TTS + MP3，替换 Ting-Ting）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长试听后反馈「语音语速太快，而且语音不自然」。旧版听写播报（ADR-020）与 31 条鼓励语音（ADR-023）全部是 macOS `Ting-Ting` 老式合成（词 r185、句子 r200），机械音明显且语速偏快。
- 决策：
  1. **音色换神经语音**：Edge TTS 的 `zh-CN-XiaoxiaoNeural`（自然女声）。只在**生成音频时**联网调用，生成后打包为离线音频，运行时仍完全离线、不依赖网络/TTS。语速分别设为：听写词 `-8%`、提示音 `-10%`、鼓励语音 `-15%`（比默认更从容，仍清楚）。脚本里是常量 `RATE_PCT` / `PROMPT_PCT`，不满意可直接改后重跑，引擎/语速/码率变化会自动整批重建。
  2. **容器换 MP3（LAME，`lameenc`）**：24 kbps 单声道 24 kHz，不写 ID3/Xing 头。原因：神经语音句子变长，若沿用 m4a 每文件约 0.9 KB 的 `moov` 头会超 2MB 主包；MP3 每词约 2.4 KB（旧 AAC 2.6 KB）且无容器头。裁剪静音阈值 500、头 35ms、尾 150ms（鼓励 140ms；神经语音首尾自带约 0.5 秒静音）。
  3. **生成脚本改造**：`content/scripts/build_dict_audio.py` 重写为 `synth_wav`（edge-tts 合成 MP3 → `afconvert` 解码 24kHz PCM → 重试 4 次）→ `trim_wav` → `encode_mp3`；3 线程并发；旧音频清理跳过 `--limit`；索引文件写 `engine` 标记（如 `edge:zh-CN-XiaoxiaoNeural:word=-8%:prompt=-10%:mp3@24k`）用于自动判断是否整批重建。`content/scripts/build_voice_audio.py` 同步重写（`audio/voice/<key>.mp3`，31 条）。依赖 edge-tts / lameenc 仅生成时需要，装在 `.workbuddy/tools/py`（已 gitignore）；`--engine say` 保留 `Ting-Ting` 应急回退。
  4. **体积**：听写 809.4 KB（341 词 795.1 KB + p-again 3.2 KB + p-end 11.4 KB）+ 鼓励语音 260.3 KB（31 条，均 8.6 KB）＝ 1,069.7 KB（旧 1,068.4 KB，基本持平）。同时把 `README.md` / `package-lock.json` 加进 `project.config.json` 的 `packOptions.ignore`（省 22.7 KB）；**主包 2,057,376 字节（1.962 MiB），余约 39 KB**。
  5. **测试同步**：`test-planner.js` 的 343 个音频扩展名断言 `.m4a` → `.mp3`；`test-voice.js` 的 `start_first` 播放地址 `.mp3`；其余用 `srcFor` 动态路径无需改。
- 影响：`content/scripts/build_dict_audio.py`、`content/scripts/build_voice_audio.py`（重写）；`miniprogram/audio/dict/*`（343 个 mp3 替换 343 个 m4a）、`miniprogram/audio/voice/*`（31 个 mp3 替换 31 个 m4a）；`miniprogram/data/dict-audio.js`、`miniprogram/data/voice-audio.js`（加 `engine`/`voice`/`encode`）；`miniprogram/project.config.json`（ignore）；`miniprogram/scripts/test-planner.js`、`miniprogram/scripts/test-voice.js`；`README.md`、`miniprogram/README.md`。
- 验证：`check-project.js` ALL PASS；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`test-dictation.js` 10/10；`test-voice.js` 18/18；`validate_content.py` ALL PASS；374 个 mp3 全部 `afconvert` 解码回 PCM 通过且非静音（peak ≥ 800），无缺失/无多余；词均 2388 B（min 1584 / max 3816）、鼓励语音均 8598 B（最长 `calm_ask` 4.30 秒 < 7 秒看门狗）、`p-end` 3.79 秒 < 9 秒看门狗。
- 未覆盖 / 风险：本机无微信开发者工具与真机，**新语音的实际听感、语速是否合适、音量、播报停顿均未人工试听**（需家长手机扫码试听）；语速不满意改常量重跑即可；重新生成音频需要联网（edge-tts），不联网时可 `--engine say` 退回旧音色；神经语音个别多音字仍可能读错。

## ADR-025 孩子端写作业/听写反馈修复（回听、页内暂停、20/18 秒、切词、开始/结束鼓励）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长真机试用后反馈 5 条——① 今日页点已完成的词语（听写）任务/分组，播报的不是对应任务的词（实际播了今日小结 `summary` 且每次从头）；②「先停一下」点了会跳出页面，且按钮紧挨「我做好了」易误触，要求暂停与「开始听写」同一水平线、远离「我做好了」；③ 听写时长增加 10 秒；④ 加「上一个 / 下一个」手动切词；⑤ 操作步骤缺语音反馈，要在任务开始与结束加鼓励语音。已向家长确认：① 指今日页点已完成的词语任务/分组、期望播报对应任务的词；③ 每遍读完后的写字时间都 +10 秒；⑤ 加「任务开始与结束的鼓励」。
- 决策：
  1. **已完成听写 → 回听页（`mode = 'review'`）**：今日页给 `done` 且 `program_read` 且带词表的步骤标 `review`，分组全做完且有听写步骤也标 `review`；点步骤带 `stepId + review=1`、点分组按钮带 `review=1`。`homework.js` 的 `showReview()` 收集目标（指定步骤只取那一步，否则该任务全部已完成听写步骤的词），`setData({ mode:'review', reviewGroups, reviewCount, reviewTotalText })` 并自动从第 1 个词顺序播放（每词读一遍、间隔 600ms，当前词高亮 `on`、已读 `done`）；支持点某个词只听该词、「上一个 / 从头听一遍 / 下一个」、「回今日」。回听**不播今日小结语音、不记写作业时长**（`onUnload` 对 review 不 `recordSession`）。
  2. **暂停留在当前页**：新增 `pauseStep()` / `resumeStep()`，移除 `pauseAndLeave()` 的返回跳转；暂停时停计时（`paused = true`），听写卡进 `paused`（`btnText = '继续听写'`，点它继续并恢复计时），普通步骤显示暂停卡「继续做」，停止听写/开始鼓励音频并说 `pause_leave`；`onShow` 在 `paused` 时不自动续计时；`doneStep` 在 `paused` 时忽略。休息卡「这一步先停一下」与底部的「先停一下」统一改叫「暂停一下」并调 `pauseStep`。
  3. **按钮布局**：听写卡主操作行 `[开始听写 / 重播这个词] + [暂停一下]` 同一水平线（播放中显示「重播这个词 + 暂停一下」，待开始显示「开始听写 + 暂停一下」），下方独立一行「上一个 / 下一个」；`hw-bottom` 改为副操作（我需要冷静一下 / 非听写的暂停一下）在上、「我做好了」在最底，副操作与主按钮拉开 36rpx，避免误触。
  4. **时长**：`DICT_FIRST_WAIT` 10 → **20** 秒，`DICT_SECOND_WAIT` 8 → **18** 秒（重播按当前轮次仍重新给 20 / 18 秒）。
  5. **上一个 / 下一个**：`prevWord()` / `nextWordBtn()` → `goWord(±1)`；未开始/暂停时只改位置与标签；播放中（含开始鼓励）停掉当前音频改读新词第一遍并重新 20 秒；首/尾禁用（`dict.canPrev / canNext` 由 `composeDict` 计算），到头不越界；`composeDict` 另把 `paused` 也当作高亮当前词的阶段。
  6. **开始 / 结束鼓励**：`build_voice_audio.py` 新增 2 条神经语音（`dict_start`「开始听写啦，听清楚再写。」、`dict_done`「全部读完啦，检查一下有没有漏掉的。」，`audio/voice/` 共 33 条，279.1 KB）；`voice.say(key, { onDone })` 支持播完回调（自然播完/报错/看门狗超时各回调一次，被 `stop()` 或被新语音顶替不回调，压根没播出来不回调）。点「开始听写」→ 先 `stage = 'starting'` 播 `dict_start`，说完（或失败）自动调 `playWord()` 读第一个词；最后一个词读完 → 结尾提示音播完（或失败）→ `speak('dict_done')`。失败都不卡住孩子。
  7. **测试**：`test-dictation.js` 重写为 14 条（新增 `dict_start`/`dict_done`、20/18 秒、上一个/下一个、页内暂停、今日页 `review` 标记与链接、回听页自动连播与手动操作）；`test-voice.js` 19 条（新增 `onDone` 行为、暂停留页 + 继续做、听写开始鼓励链）；`test-planner.js` 22/22、`smoke-pages.js` 10/10、`check-project.js` ALL PASS 回归。
- 影响：`miniprogram/utils/voice.js`、`miniprogram/pages/child/homework/homework.{js,wxml,wxss}`、`miniprogram/pages/child/today/today.{js,wxml}`、`content/scripts/build_voice_audio.py`、`miniprogram/audio/voice/{dict_start,dict_done}.mp3`、`miniprogram/data/voice-audio.js`、`miniprogram/scripts/{test-dictation,test-voice}.js`、`README.md`、`miniprogram/README.md`。
- 验证：`check-project.js` ALL PASS（190 事件 / 697 class）；`test-dictation.js` **14/14**；`test-voice.js` **19/19**；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`validate_content.py` ALL PASS；两条新语音可解码非静音（2.83s / 3.60s < 7s 看门狗）；主包 2,082,109 B（1.986 MiB，余量约 15 KB）。
- 未覆盖 / 风险：本机无微信开发者工具与真机，回听页布局、按钮同排后的实际观感与间距、开始鼓励说完到读词的停顿体感、暂停后各卡片状态均未真机实测；主包余量仅约 15 KB，后续再加音频需先腾空间；回听自动连播使用 600ms 间隔，仅 Node 模拟验证。

## ADR-026 词语表第3课手写词「年轮」更正为「年轻」
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长指令「词语表第3课：年轮改为年轻」（第3课《植物妈妈有办法》手写补充词转录更正）。
- 决策：
  1. 单一数据源 `content/语文/词语表-统编二上-2025.json` 第3课 `handwritten` 的「年轮」→「年轻」（仍 `verify=false`），该课加 `note` 留痕更正；`meta.sign.sign_note / correction` 追加本次更正。手写 109 条、总 345 条（印刷 236 + 手写 109）不变。
  2. 重跑 `rebuild_ledger.py` 重建 `content/审核台账.csv`（52 条台账/1165 总条数不变，第3课手写行备注自动带出更正）；`validate_content.py` 手写词抽查「年轮」→「年轻」；`内容进度与核对清单-v0.6.md` 第3课行标注更正。
  3. 重建派生数据：`build_mp_data.py` → `data/zh-tables.js`。「年轻」原已是第17课印刷词，去重后唯一词 341 → **340**、听写音频 343 → **342**（807.0KB）。
  4. 索引按首次出现顺序编号，第3课位置变化使其后词序号整体前移 → `build_dict_audio.py --force` 整批重生成（340 词 + 2 提示音，移除多余 1 个文件）；`dict-audio.js`：年轻 → `/audio/dict/0042.mp3`，年轮无索引。
  5. 测试：`test-planner.js` 音频计数断言 341→340、343→342。
- 验证：`check-project.js` ALL PASS（190 事件 / 697 class）；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`test-dictation.js` 14/14；`test-voice.js` 19/19；`validate_content.py` ALL PASS；375 个 MP3（342 听写 + 33 鼓励）全部可解码且非静音（peak 最小 9620）；主包 2,079,641 B（1.983 MiB，余约 17.5 KB）。
- 影响：`content/语文/词语表-统编二上-2025.json`、`content/审核台账.csv`、`content/scripts/validate_content.py`、`content/内容进度与核对清单-v0.6.md`、`miniprogram/data/{zh-tables,dict-audio}.js`、`miniprogram/audio/dict/*`、`miniprogram/scripts/test-planner.js`、`README.md`、`miniprogram/README.md`。
- 未覆盖 / 风险：新「年轻」音频仅解码校验，未真机试听；「年轻」同时出现在第17课《刘胡兰》印刷词，第3课为页边手写重复词（家长确认照录）；生成音频有网络依赖（已成功一次，失败可重跑增量）。

## ADR-027 孩子端显示全部任务（今日页 / 写作业页不再只显示今天及更早）
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长「孩子端：显示全部任务」。确认口径：全部任务都显示（含明天/后面的）；排到明天或更晚的步骤现在也能直接点进去做；非今日步骤不标日期，统称今日（沿用「今日 N 步 · 已完成 M 步」）。
- 决策：
  1. `pages/child/today/today.js`：`todaySteps` 由「`scheduled_date && <= now.date` 过滤」改为「该任务 `steps` 全量 + 按 `seq` 排序」；进度文案 / 按钮 / `firstPendingId` / `review` 逻辑不变。
  2. `pages/child/homework/homework.js`：`init()` 取步骤同样改为任务全量按 `seq` 排序（`stepTotal` / 步骤条 `dots` / 下一步 / 小结都按全部步骤）；`startStepId` 指定的非今日步骤可直接作为起点；写作业计时、录音/时长统计、星星结算逻辑不变（`this.today` 仍用于记录日期）。
  3. 未改范围：家长端各页显示不变；`scheduled_date` 字段与排期规则保留（家长端排期、顺延照旧）；`applyCarryOver` / `cleanupTeacherTasks` 不变。
  4. 测试：`scripts/test-dictation.js` 新增 1 条（今日页列出今天 / 明天 / 没写日期共 3 步、无日期标签、文案「今日 3 步 · 已完成 0 步」、点明天步骤进写作业页 `mode='work'`、`stepTotal=3`、`dots.length=3`）→ 15/15。
- 验证：`check-project.js` ALL PASS；`test-dictation.js` 15/15；`test-voice.js` 19/19；`test-planner.js` 22/22；`smoke-pages.js` 10/10。
- 影响：`miniprogram/pages/child/today/today.js`、`miniprogram/pages/child/homework/homework.js`、`miniprogram/scripts/test-dictation.js`、`README.md`、`miniprogram/README.md`。
- 影响与风险：孩子端会一次看到全部步骤（长任务步骤条较长），长任务的「今日」语义与家长端排期不再一一对应；提前做完的步骤到了那天直接显示 ✓；星数 / 写作业时长按实际执行日期记录（`this.today`），不影响家长端统计口径。真机观感（步骤多时今日页滚动、写作业页圆点条）未实测。

## ADR-028 已完成的听写任务增加「重新听写」
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长「已完成的任务里面增加一个重新听写的功能」。确认口径：只是多练一遍（不记星 / 不记时长）；单个听写步骤与整组已完成的多个听写步骤都能；全部读完回到回听页。
- 决策：
  1. **入口**：回听页（`mode = 'review'`）在「上一个 / 从头听一遍 / 下一个」下方新增主操作按钮**「重新听写」**（`btn-soft btn-lg btn-block rv-redo` → `startRedo`），副标题补一句「想再自己写一遍就点『重新听写』」。
  2. **模式**：新增 `mode = 'redo'`（`practice: true`）页面段，复用听写播报全套流程（开始鼓励 `dict_start` → 读第一遍 → 20 秒 → 「再听一遍」提示音 + 第二遍 → 18 秒 → 下一词；`composeDict` / `playWord` / `startWrite` / `playAgain` / `replayWord` / `goWord` / `pauseStep` / `pauseDict` 抽 `isDictMode()` 允许 `work | redo`）。顶栏「重新听写 · 第 x 组 / 共 y 组」，卡片下方说明「再练一遍：不记星星、不记时间，全部读完自动回到回听」，底部「先不听了，回听」（`exitRedo`）。
  3. **整组多步**：`startRedo()` 取回听页 `reviewGroups`（每个已完成听写步骤一组）→ `loadRedoGroup(gi)` 把该组词装进 `dictWords`、停在 `idle`（按钮「开始听写」）；`finishDictation()` 在 `redo` 分支：结尾提示音 `p-end` 播完 → `afterRedoGroup()` → 还有下一组就 `loadRedoGroup(next)`（等孩子点「开始听写」），最后一组就 `backToReview()`（`showReview(true)` 静默回回听页，不自动从头播）。
  4. **只练不结算**：`redo` 不启动写作业计时（`startDictation` 的 `paused` 分支只在 `work` 里 `startTimer()`），`currentIdx = -1`（不挂在任何步骤上），不改步骤 `status`、不发星、不写 `sessions`（`onUnload` 的 `recordSession` 排除 `redo`），不弹小结、不播 `dict_done`；播不出来时 `breakDict()` 的排查提示 + 「回到回听」按钮（`dictHint`）。
  5. 测试：`scripts/test-dictation.js` 新增 2 条（单组：进入 redo 状态、开始鼓励→词、暂停/继续听写、20/18 秒、读完 `p-end` 回回听、不播 `dict_done`、不改状态/星数/会话；整组多步：第 1 组读完停第 2 组「开始听写」、最后一组回回听、中途 `exitRedo` 停播报不结算）→ **17/17**。
- 验证：`check-project.js` ALL PASS；`test-dictation.js` 17/17 通过；`test-voice.js` 19/19；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`validate_content.py` ALL PASS；主包 2,087,192 B（1.991 MiB，余量约 10 KB）。
- 影响：`miniprogram/pages/child/homework/homework.{js,wxml,wxss}`、`miniprogram/scripts/test-dictation.js`、`README.md`、`miniprogram/README.md`。
- 未覆盖 / 风险：无真机，重新听写页的排版（顶栏组号、底部「先不听了，回听」）、整组逐组衔接的节奏、与回听页之间的切换观感均只在 Node 模拟验证；主包余量缩到约 10 KB（本次 WXML 复制了一份听写卡、JS 加约 4 KB），后续再加音频/界面需先腾空间。

## ADR-029 取消任务日期选择（统一排进今天、不按天拆分）＋ 孩子端「今日」改名「任务」
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长「任务里面取消日期选择，孩子端今日改为任务」。确认口径：只取消确认页的排期日期选择（追问后确认任务板的日期选择也一并去掉）；全部步骤默认排今天、不按天分；旧数据里已排到明天或更晚的步骤也统一改为今天；孩子端名称与文案都改。
- 决策：
  1. **确认页（`pages/parent/confirm/confirm`）**：去掉每个步骤的 `<picker mode="date">`「排期 · 日期」与「可改日期」提示，步骤只保留「这一步先不做」；删除 `onStepDate`、步骤视图字段 `dateValue / dateLabel`；`.date-pick / .date-pick-val` 样式删除，`.step-ctrl` 改为右对齐。文案去掉「改日期」；可选准备提示改为「单独列成一步，排在任务列表里」；`capacityNote` 改为参考提示（过 20:30「今天可以先做到这；新增的步骤照样排进任务列表」，否则「…只作参考，不限制加入」）。
  2. **排期（`utils/planner.js`）**：`recalc` 不再按容量 / 20:30 顺延，所有步骤（含可选准备）`scheduled_date = suggested_date = today`；`keepStep` 删除日期锁与顺延继承；删除 `setStepDate` 与 `dateLocks` 出口；`summarize` 改为「共 N 步，约 M 分钟，都排进任务列表（不按天拆分）」，`laterCount / laterMin` 恒 0；`computeCapacity` 仍计算，仅作参考提示。
  3. **旧数据（`utils/store.js`）**：`applyCarryOver(state, today)` 改为把所有计划步骤的 `scheduled_date / suggested_date` 统一为 `today`，清掉 `carried / carried_from / manual_date / lock_date`，返回改动条数（各页 `moved > 0` 才 `store.save`；再跑返回 0 不会反复写盘）。
  4. **任务板（`pages/parent/board/board`）**：不再按 7 天分组（删除 `days / dayMap / onDate`），改为按任务（plan）列出全部步骤（序号、标题、估算分钟、可选 / 播报 / 要打印 / 做完啦标签、底部「移除这一步」）；顶部「今日 · 共 N 步（已完成 M 步，约 K 分钟）」；banner 与用法说明更新（孩子端「任务」直接列出全部步骤）；老师任务记录、清原话、删整条保留。`board.json` 与入口文案「本周任务板」统一改「任务板」（`tools`、`overview`）。
  5. **计划页 / 工具页**：计划页步骤行去掉日期列（`.step-date` 删除），文案「超过上限也照样排进任务列表，不再顺延到明天」；「本周任务板」按钮改「任务板」；删任务确认文案改「孩子的任务」。工具页上限说明改「所有步骤都排进任务列表，不按天拆分；上限只作参考」；入口改「任务板」。
  6. **孩子端「今日」→「任务」**：`today.json` 标题「任务」；`today.wxml` eyebrow「小步星球 · 任务」、空态「还没有安排任务」、底部导航「任务」；`today.js` 进度「共 N 步 · 已完成 M 步」、来源「学习计划」、做完按钮「这部分做好啦」；`homework.wxml`「这段完成啦」「回到任务」「回任务」「先回任务看看安排吧」；`homework.js`「看看小结」「先回任务吧」；`focus.wxml`「先回任务」「回到任务」；`stars.wxml` / `me.wxml` 导航「任务」。
  7. **测试**：`test-planner.js` 改写日期相关 7 条（全排今天、21:00 也排今天、可选准备排今天、无 `setStepDate`、容量仅参考、`applyCarryOver` 统一今天、移除后重算保留）仍 22/22；`smoke-pages.js` 确认页/任务板断言重写（无日期字段、`tasks` 4 个 8 步）10/10；`test-dictation.js` 任务页文案断言改「共 3 步 · 已完成 0 步」「学习计划」「这部分做好啦」并断言旧数据回今天，17/17；`test-voice.js` 19/19。
- 验证：`check-project.js` ALL PASS（14 页 / 20 JSON / 15 WXSS / 196 事件 / 693 class）；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`test-dictation.js` 17/17；`test-voice.js` 19/19；`validate_content.py` ALL PASS；主包 2,080,393 B（1.984 MiB，余约 16 KB）。
- 影响：`miniprogram/utils/{planner,store}.js`、`miniprogram/pages/parent/{confirm,board,plan,tools,overview}/*`、`miniprogram/pages/child/{today,homework,focus,stars,me}/*`、`miniprogram/scripts/{test-planner,smoke-pages,test-dictation}.js`、`README.md`、`miniprogram/README.md`。
- 未覆盖 / 风险：无微信开发者工具与真机，确认页去掉选择器后的行距、任务板按任务卡片的观感、计划页去掉日期列后的排版均未实测；`test-voice.js` 仍用旧 fixture 标题「今日作业」（不影响）；语音音频里仍可能说「今天」（未重生成，属旧语音内容）；家长端「今日计划」页面名、`今日已排` 额度提示保留（未改，家长端页面名不在本次诉求内）。

## ADR-030 测试轮：全面测试并修复 8 项缺陷 ＋ 新增 `test-regressions.js`
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长「现在，你是一名资深的测试工程师，把程序测试一遍」。做法：先跑基线（自检 + 4 套测试）→ 通读页面 / 工具 / 脚本做静态审查 → Node 模拟 `wx` 写探针复现边界与异常路径 → 修真缺陷 → 固化为正式回归脚本 → 全量回归。
- 发现并修复的缺陷（8 项）：
  1. **清空数据残留草稿**：`pages/parent/tools` 的 `doReset()` 调 `wx.removeStorageSync(store.DRAFT_KEY)`，但 `store.js` 未导出 `DRAFT_KEY` → 传 `undefined`，老师原话草稿（含未加入计划的消息）清不掉。修：`store.js` 导出 `DRAFT_KEY`。
  2. **超 7 天老师原话在稳态下永不清理**：`store.cleanupTeacherTasks()` 不返回清除条数，`app.js` 与 `today / plan / board / overview` 四页 `onShow` 只在 `applyCarryOver` 有改动（`moved > 0`）时才 `store.save`；步骤都已排今天的稳态下 `moved=0`，被清掉的过期老师原话不写盘，回读又出现，`tools` 统计仍计数。修：`cleanupTeacherTasks` 返回 `removed` 条数，各页改为 `if (moved > 0 || cleaned > 0) store.save(state)`。
  3. **仅日程提醒的消息无法加入**：老师消息只有日程提醒（如「周五彩排」）时手动移除学习步骤后 `canCommit=false`，按钮「还没有可加入的步骤」，点加入无反应，日程提醒卡也丢失。修：`confirm.js` 的 `buildView()` 增设「只有日程提醒」分支（`canCommit = steps.length > 0 || reminders.length > 0`），底部按钮文案按情况显示「加入日程提醒（M 条）」，`commit()` 当无学习步骤时 `showToast('已加入日程提醒')` 并 `reLaunch` 计划页（只写 `reminders`、不生成 plans、清草稿）。
  4. **手动移除全部步骤后提示语跑偏**：`gapNote` 误报「抄写要先在词表里勾上词…」。修：同 3 的 `buildView()` 分支；学习项空态去掉重复行「没有识别出学习任务。」。
  5. **听写读完后「暂停 → 继续做」卡死**：听写全部读完（`dict.stage='done'`）或播报失败（`broken`）后到点 → `restNow()` → 点「这一步先停一下」`pauseStep()` 把 `paused=true` 但不改 `dict.stage`；点「继续做」`resumeStep()` 因 `isDictation` 在 `done / broken` 分支直接返回，`paused` 永为 true 且页面不显示任何按钮（more / rest / 我做好了 / 暂停卡全无）。修：`homework.js` 的 `resumeStep()` 仅当 `dict.stage==='paused'` 才走 `startDictation()`，否则与普通步骤一致 `paused:false` + `startTimer()` + `speak('resume_rest')`；`homework.wxml` 暂停卡条件改为 `paused && (!isDictation || dict.stage==='done' || dict.stage==='broken')`。
  6. **专注段回来确认框未选时会偷跑计时**：离开超 60 秒回来 `onShow()` 弹页内确认框，未选又切后台再回来，因 `confirmBox.show` 仍在但 `onShow` 照跑 `startTimer()`（`running=false` 分支）导致确认框还在计时已走；且选「先停一下」只 `setData({paused:true})` 未 `stopTimer()`，`running=true` 计时继续。修：`focus.js` `onShow()` 若 `confirmBox.show` 直接 `return`；取消回调改 `stopTimer()` + `paused:true` + `voice.say('focus_pause')`。
  7. **专注段做完连点重复结算**：`finish()` 无幂等保护，连点两次发 2 星、记 2 条 `sessions`。修：`finish()` 开头 `if (this.finished) return;`。
  8. **已完成步骤仍占今日额度**：`planner.computeCapacity` 的 `plannedToday` 与计划页 `reload()` / `tryAdd()` 把 `status==='done'` 的步骤也计入已排分钟；全做完仍显示排满，加模板时误弹「会排得有点满」。修：三处都加 `status !== 'done'` 条件。
- 新增回归：`miniprogram/scripts/test-regressions.js`（Node 模拟 `wx`，12 条）覆盖以上 8 项（含 7 天边界、稳态 `moved=0` 写盘、仅日程消息可加入、正常消息流程不变、听写 `paused` 仍走「继续听写」、专注「再来一段」、未完成 75+60>90 才提示等）→ **12/12 通过**；`check-project.js` 同步为 196 事件 / 693 class（计数未因本次修复变化）。
- 验证：`check-project.js` ALL PASS（14 页 / 20 JSON / 15 WXSS / 196 事件 / 693 class）；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`test-dictation.js` 17/17；`test-voice.js` 19/19；`test-regressions.js` 12/12；`validate_content.py` ALL PASS；主包 2,090,913 字节（1.994 MiB，余量仅约 6 KB）。
- 影响：`miniprogram/utils/{store,planner}.js`、`miniprogram/app.js`、`miniprogram/pages/child/{today,homework,focus}/*`、`miniprogram/pages/parent/{plan,board,overview,confirm}/*`、`miniprogram/scripts/test-regressions.js`（新增）、`README.md`、`miniprogram/README.md`。
- 测试轮观察到但**未修改**（记录待定）：解析器边界——`数学：口算本第15页，30道；练习册第8页` 会拆出低置信「30道」并多 1 个澄清问题；`复习第1-2单元` / `第一至二单元` 只取到第 2 单元；`复习第1,2单元` 落 generic；`1.抄写…2.听写…` 无空格编号不拆分；群消息「各位家长，今天语文作业：」被识别成 1 条低置信学习项。语音音频未重新生成（部分可能仍念旧措辞「今天」）。
- 未覆盖 / 风险：无微信开发者工具与真机，页面排版、语音听感、静音开关、`input.parseNow` 的 120ms 异步完整路径、`preview` 行为均未实测；主包余量约 6 KB，任何新增资源前须先腾空间；真机/预览需按规格 §10 人工走查。

## ADR-031 词语表第2单元识字4《田家四季歌》：「五谷丰登」→「五谷」并增补「初次」
- 日期：2026-12-26 晚｜状态：**已执行**
- 触发：家长「词语表第二单元，第4课“五谷丰登”改为“五谷”，增加词语“初次”」。核对：第2单元第4课即识字4《田家四季歌》（`YW-CB-2-识字4`），「五谷丰登」原在该课手写补充词（大家、肥肉、五谷丰登、过年）中；两项改动同在该课。
- 决策：
  1. **内容 JSON（`content/语文/词语表-统编二上-2025.json`）**：该课 `handwritten` 改为 大家、肥肉（verify 保留）、五谷、过年、初次（5 条，`handwritten_count=5`）；`meta` 手写 109 → 110、合计 345 → 346、`counts` 同步；`note` / `sign.sign_note` / `sign.scope` / `sign.correction` 追加本次更正留痕（印刷词 236 不变）。
  2. **审核台账**：`rebuild_ledger.py` 重生成 `content/审核台账.csv`（行数不变仍 1165 行 / 433 signed / 732 needs_parent；第 15 行 `YW-CB-2-识字4-HW` 变为「手写补充词 5 个…大家、肥肉、五谷、过年、初次」）。
  3. **小程序底表**：`build_mp_data.py` 重建 `miniprogram/data/zh-tables.js`（words 346 = 236 + 110；第4课手写 5 词）与 `catalog.js`（chinese.words.total 346）；断言同步为 346/110。
  4. **听写音频整批重建**：词序变化 → `build_dict_audio.py --force` 全量重生成（341 词 + 2 提示音 = 343 个 mp3，808.2 KB，avg 2413 B，engine=edge:zh-CN-XiaoxiaoNeural:word=-8%:prompt=-10%:mp3@24k）；`data/dict-audio.js` 更新（五谷 → 0076.mp3、初次 → 0078.mp3，五谷丰登已无索引）；新词音频解码非静音（0076 peak 15592、0078 peak 13477），最长文件仍在看门狗内。
  5. **内容校验 / 测试**：`validate_content.py` 断言改为手写 110 / 合计 346，抽查 五谷、初次、五谷丰登 已不在、第4课手写 5 词；`test-planner.js` 数据底表 346/110、第一二单元查表 78（59 印刷 + 19 手写）、离线音频 341 词 / 343 文件。
  6. **文档同步**：`README.md`、`miniprogram/README.md`、`docs/03-PRD-功能架构-v0.8.md`、`docs/06-内容大纲与审核台账-v0.7.md`、`docs/07-个性化任务-功能规格-v1.1.md`、`content/内容进度与核对清单-v0.6.md` 的词数（346/110、341 词 343 文件 808 KB）与主包字节数同步。
- 验证：`check-project.js` ALL PASS（14 页 / 20 JSON / 15 WXSS / 196 事件 / 693 class）；`test-planner.js` 22/22；`smoke-pages.js` 10/10；`test-dictation.js` 17/17；`test-voice.js` 19/19；`test-regressions.js` 12/12；`validate_content.py` ALL PASS；主包 2,092,154 B（1.995 MiB，余量约 5 KB）。
- 影响：`content/语文/词语表-统编二上-2025.json`、`content/审核台账.csv`、`content/内容进度与核对清单-v0.6.md`、`content/scripts/{validate_content,build_mp_data}.py`、`miniprogram/data/{zh-tables,catalog,dict-audio}.js`、`miniprogram/audio/dict/*`（343 个 mp3）、`miniprogram/scripts/test-planner.js`、`README.md`、`miniprogram/README.md`、`docs/*`。
- 未覆盖 / 风险：无真机试听，新增/重生成的 343 个词音频只做了格式、时长（afinfo）与解码非静音检查，未逐词人工试听（多音字「五谷」「初次」为常见读音，神经语音合成）；主包余量降至约 5 KB，后续再加资源前必须先腾空间。
