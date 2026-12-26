# 小步星球 · 小程序工程（原生 · 本地存储版 v0.1）

家长自用二年级学习小程序，首版把 **M1 作业陪伴骨架** 与 **M1.5 个性化任务** 合在同一个原生微信小程序工程里，数据全部存在本机（`wx` 本地存储），不接云服务、不调用 `wx.login`、不发任何网络请求。

## 怎么打开 / 运行

- 用微信开发者工具导入目录 `miniprogram/`（`project.config.json` 里 `appid: touristappid`，测试号/游客模式即可）。
- **本机环境说明**：搭建时未检测到微信开发者工具（`/Applications/wechatwebdevtools.app` 不存在），因此**没有在开发者工具里编译、模拟器或真机预览过**；已完成的校验见下方「已执行的校验」。
- 首版入口为 `pages/index/index`（首次设 4 位家长口令 → 选「我是孩子 / 我是家长」）；进入家长模式或从孩子端「我的 → 给爸爸妈妈的入口」都需要口令，连续输错 5 次锁 60 秒。

## 页面（`app.json` 共 14 页，未用系统 tabBar，每页底部自绘 `.nav`）

| 端 | 页面 | 说明 |
|---|---|---|
| 入口 | `pages/index/index` | 首次设家长口令；选身份进入 |
| 孩子端 | `pages/child/today/today` | 任务（按 plan 聚合，**列出每个任务的全部步骤**——不按日期拆分、不显示日期，孩子可直接点去做；未完成的排前；页面名、导航、相关文案已从「今日」改为「任务」）；日程提醒；底部 3 项导航（任务 / 星星 / 我的） |
| 孩子端 | `pages/child/homework/homework` | 写作业模式整页（F-P24）：一次一步、大沙漏不响铃、到点问「再 2 分钟 / 休息一下」、「我做好了」→ 1 屏过程反馈 2.4 秒自动进下一步；**听写步骤：听写播报卡（程序逐词读两遍，带倒计时、「重播这个词」「上一个 / 下一个」「暂停一下 / 继续听写」；点「开始听写」先说开始鼓励再读词，读完说结束鼓励；播不出来退回家长读词卡）**；**已完成的听写任务再次点开 → 回听词语页（播这一步自己的词，点词 / 上一个 / 下一个 / 从头听一遍，不播今日小结；另有「重新听写」：按听写流程把这步/整组再练一遍，不改状态、不发星、不记时长，读完回回听）**；**语音鼓励：进入步骤 / 开始听写 / 全部读完 / 我做好了 / 下一步 / 5 分钟 / 10 分钟 / 结束前 1 分钟 / 到点 / 再 2 分钟 / 休息 / 回来 / 放一放 / 暂停一下 / 继续做 / 叫家长 / 家长帮忙步骤**；**「暂停一下」留在当前页（暂停计时与播报，不再跳出页面）**；家长看过/签字小卡；「我需要冷静一下」 |
| 孩子端 | `pages/child/focus/focus` | 专注段 10 / 15 分钟，进度条，到点问「还想再做一会儿吗」；回来晚了温和询问；**语音：进入问时长、选 10 / 15 分钟、开始 / 暂停 / 继续 / 再 2 分钟 / 做完 / 先停一下 / 再来一段、5 分钟与 10 分钟鼓励、结束前 1 分钟提醒、到点询问** |
| 孩子端 | `pages/child/calm/calm` | 冷静角四步：命名情绪 → 呼吸（3 轮，吸 4 拍呼 6 拍）→ 5 件小事 → 回去继续 / 找爸爸妈妈；不扣星；**语音：进门欢迎、选情绪后引导呼吸、挑小事、回去继续还是找爸爸妈妈、两个选择各有回应** |
| 孩子端 | `pages/child/stars/stars` | 我的星星：最近 3 件做得好的事、奖励兑换（发起后等家长确认）、星星流水；**语音：星星不够 / 已告诉爸爸妈妈等确认** |
| 孩子端 | `pages/child/me/me` | 我的：头像、昵称、本周完成、给爸爸妈妈的入口（口令） |
| 家长端 | `pages/parent/overview/overview` | 本周总览：6 项统计、一条建议、近 4 周专注柱、待家长看过/签字、兑换确认、写作业记录；底部 4 项导航（总览 / 计划 / 内容 / 工具） |
| 家长端 | `pages/parent/plan/plan` | 今日计划：已排/上限进度、一键模板（期末复习版 / 英语加强版）、加一科 15′、已排任务与步骤、日程提醒；入口去录入 / 任务板 / 继续草稿 |
| 家长端 | `pages/parent/input/input` | 第 1 步：粘贴老师微信群文字（≤600 字，仅文字入口，无截图入口）；拆不出来可展开 12 类模板手动建卡 |
| 家长端 | `pages/parent/confirm/confirm` | 第 2 步解析确认：需要家长先做 / 老师原话 / 我理解的任务（三类标签 + 原话定位 + 低置信提示）/ 范围查表 / 抄写↔听写二选一 / 选词面板 / 打印张数 / 可选准备 / 步骤列表（**无日期选择**，统一排进任务列表、只可移除 / 只留最小必做）/ 小结 / 日程提醒；点「加入计划」才生效 |
| 家长端 | `pages/parent/board/board` | 任务板：按任务列出全部步骤（不按 7 天分组、无日期选择）、移除单步、只清老师原话、删除整条老师任务（连原文一起清） |
| 家长端 | `pages/parent/content/content` | 内容与审核：台账 1165 条进度、识字表 482 / 写字表 250 **本机签字与撤回**、词语表 / 数学 / 英语包、8 单元查表总览、台账分类明细 |
| 家长端 | `pages/parent/tools/tools` | 改 4 位口令、孩子档案（昵称 / 写字慢 1.3 倍估时 / 英语零基础热身 / 每日与周末上限 / 英语预留）、8 场景策略话术库、隐私与数据（导出到剪贴板、二次确认清空） |

## 目录

```
miniprogram/
  app.js / app.json / app.wxss / project.config.json / sitemap.json / package.json
  data/zh-tables.js      由 content/ 生成的三张字表（识字 482 / 写字 250 / 词语 346）
  data/catalog.js        三科数量与审核台账口径（totals 1165 = 433 signed + 732 needs_parent）
  data/dict-audio.js     听写播报索引：341 个词 → 音频文件名（srcFor / promptSrc）
  audio/dict/            听写播报离线音频（341 词 0001～0341.mp3 + p-again / p-end 提示音，MP3 24 kbps 单声道 24 kHz，约 808 KB）
  data/voice-audio.js    孩子端鼓励语音索引：33 个语音点 → 音频文件 / 原文（srcFor / textFor）
  audio/voice/           鼓励语音离线音频（33 条 <key>.mp3，MP3 24 kbps 单声道 24 kHz，约 279 KB）
  utils/date.js          本地日期时间工具（ymd / shortLabel / weekStart / nowParts…）
  utils/text.js          预处理：去署名、@提醒、emoji 序号；先证件号后手机号打码；禁用词表
  utils/zlibrary.js      只读查表：tableStatus / wordsInUnits / lookupScope / unitOverview
  utils/store.js         本地存储读写（wb_state_v1 / wb_draft_v1）、星星、旧数据步骤统一到今天、7 天清原文
  utils/feedback.js      孩子端反馈文案、12 类手动模板、8 场景家长话术
  utils/parser.js        本地规则解析：一条老师消息 → 三类分拣 items（study / parent_prep / event）
  utils/planner.js       规则拆步 + 排期（全部排今天，不按天拆分）+ 容量参考 + 出确认数据 + 模板 + commitDraft
  utils/ui.js            页内确认框控制（ask / ok / cancel / close），替代 wx.showModal
  utils/voice.js         孩子端语音交互：单一播放器 say / stop / isPlaying（离线音频，带看门狗）
  pages/…                14 个页面
  scripts/               自检与测试（packOptions 已忽略，不随小程序上传）
```

数据由 `content/scripts/build_mp_data.py` 从 `content/` 自动生成：

```bash
python3 content/scripts/build_mp_data.py
# OK {'total': 1165, 'signed': 433, 'needs_parent': 732}

# 语音生成依赖（仅重新生成音频时需要联网安装；小程序运行时完全离线）：edge-tts（神经语音）+ lameenc（MP3 编码）
# 脚本会自动把工作区 .workbuddy/tools/py 加进 sys.path
pip3 install --target .workbuddy/tools/py edge-tts lameenc

# 听写播报离线音频 + 词→音频索引（增量；引擎/语速/码率变了会自动全部重建；旧 .m4a 一并清掉）
python3 content/scripts/build_dict_audio.py
# OK words=341 made=343 skipped=0 removed=0 audio=808.2KB (avg 2413B) engine=edge:zh-CN-XiaoxiaoNeural:word=-8%:prompt=-10%:mp3@24k
# （2026-12-26 晚第 3 课「年轮」→「年轻」后整批 --force 重建为 340 词 342 文件；第 2 单元识字4「五谷丰登」→「五谷」+ 增补「初次」后再次 --force 重建：341 词 343 文件）
# （--engine say 可退回 macOS 自带 Ting-Ting，仅应急用，音色机械）

# 孩子端鼓励语音离线音频 + 语音索引（改文案后重跑；--force 全部重生成；自动清掉不用的旧音频）
python3 content/scripts/build_voice_audio.py
# OK cues=33 made=33 skipped=0 removed=0 audio=279.1KB (avg 8662B) engine=edge:zh-CN-XiaoxiaoNeural:rate=-15%:mp3@24k
```

## 关键口径（与规格 v1.1 / PRD v0.8 对应）

- **本地规则解析（替代云端大模型）**：同一输入 → 同一输出。先预处理（去打码顺序：18 位证件号 → 11 位手机号），再按条/分句，输出 `study` / `parent_prep` / `event` 三类；每项带 `raw_quote` 可在清理后原文中逐字定位；低置信最多 1 个澄清问题；拆不出给 12 类模板。
- **规则拆步（语文 / 数学 / 英语）**：抄写默认每单元 8 词、4 词一组（8 分钟/步，写字慢 1.3 倍）；听写每组 5 词 × 6 分钟、带词表时 `verify_mode=program_read`（无词表的模板听写仍 `parent_read`）；朗读材料每单元 1 步 10 分钟；打印练习每张 12 分钟且 `needs_print`；口算每 8 题一段 4 分钟（最多 5 段）；英语跟读在英语零基础时前置 1 分钟热身。
- **听写播报（2026-12-26 晚，ADR-020 / 2026-12-26 晚修复 ADR-022）**：`program_read` 的听写步骤在写作业模式里由程序播报——`dict.stage` 依次 `idle → starting（点「开始听写」先播开始鼓励 dict_start，说完自动读词）→ first（读第一遍）→ write1（20 秒）→ again（「再听一遍」提示音 + 读第二遍）→ write2（18 秒）→ 下一词`，最后一个词读完进 `done` 并播结尾提示音，提示音播完说结束鼓励 `dict_done`；可随时「重播这个词」（读完按当前轮次重新计时）、「上一个 / 下一个」手动切词（停掉当前词改读切换到的词第一遍；未开始/暂停时只改位置，到头不越界）；「暂停一下」调用 `pauseStep()` **留在当前页**：停计时、停播报、`paused = true`，听写卡显示「继续听写」、普通步骤显示暂停卡「继续做」，不跳转不记离开；`onHide` / 「休息一下」自动暂停（`paused`），回来点「继续听写」或休息结束从当前词接着听；音频加载/播放失败或环境无 `InnerAudioContext` → `broken` 并显示家长读词卡与原词表（附排查提示 `dictHint`：检查音量/静音开关、电脑预览无声请用手机扫码）；收尾提示音失败不影响「已读完」；「再听一遍」提示音失败则直接读第二遍这个词；另有 5 秒看门狗（收尾提示音 9 秒）——既不 `onEnded` 也不 `onError` 的空壳环境会自动降级，不让孩子干等。静音开关：`app.js` 启动时与页面 `onLoad` 都调用 `wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true })`（`InnerAudioContext.obeyMuteSwitch` 属性自基础库 2.3.0 起不生效，只保留给低版本兜底），每个片段 `volume = 1`；音频文件由 `content/scripts/build_dict_audio.py` 生成：**神经语音 `zh-CN-XiaoxiaoNeural`（语速 −8%，比默认稍慢）**逐词合成 → 解码成 24 kHz 单声道 PCM → 裁掉首尾静音（阈值 500，头 35 ms / 尾 150 ms）→ LAME 压成 MP3（24 kbps，不写 ID3/Xing 头，每词约 2.4 KB）；**生成时联网、运行时完全离线**，改脚本里的 `RATE_PCT` 重跑即可调语速（引擎/语速/码率变化会自动全部重建）；语音为合成音、非真人录音（神经语音对多音字处理明显好于旧的 `Ting-Ting`）。
- **词语表选词不限数量**（2026-12-26 晚修订）：抄写 / 听写都从已签词语表自由勾选（面板带「全选 / 全不选」），**勾至少 1 个词即生成步骤，清空才不出步并给提示**；4 词一组 / 5 词一组只是步长，不是数量上限；`copy` / `dictation` 模板同样不设 12 / 10 上限。「只留最小必做」是显式按钮（抄写每单元 4 词 / 听写 5 词 / 朗读只读第 1 单元 / 打印 1 张）。
- **排期（不按天拆分）**：所有步骤统一排进今天（`scheduled_date = suggested_date = today`），不再按容量 / 20:30 顺延或推迟到明天；容量（每日上限默认 60 / 周末 90、今日额度 = 上限 − 今日已排 − 英语预留 30、20:30 截止）只作确认页参考提示，不限制加入；可选准备（如「复习动作和稿子」10 分钟）默认不勾，勾了单独成一步、也排在今天。
- **家长改动在重算中保留**：移除的步骤（`removedKeys`）、「只留最小必做」（抄写每单元 1 组 4 词 / 听写 5 词 1 步 / 朗读只读第 1 单元 / 打印 1 张）在换词、切换抄写↔听写、增删步骤后都不丢；已完成步骤保留完成状态。
- **星星**：只增不减；每累计约 10 分钟得 1 星、整个任务至少 1 星；兑换需家长在总览确认后才扣星并记流水；未打卡不扣星。
- **旧数据统一到今天**：启动与各页 `onShow` 时 `applyCarryOver` 把所有步骤（含排到明天 / 更晚、此前顺延来的）的日期改为今天，清掉 `carried / carried_from / manual_date / lock_date`；不扣星、不批评。
- **老师原话**：只存本机，最多保留 7 天（`cleanupTeacherTasks`），可在任务板「清掉原话」或「删除整条」。
- **孩子端语音交互（2026-12-26 晚，ADR-023）**：`utils/voice.js` 是孩子端唯一的声音入口（`voice.say(key)` / `voice.stop()`），语音点见 `data/voice-audio.js`，音频在 `audio/voice/<key>.mp3`（31 条，`content/scripts/build_voice_audio.py` 用神经语音 `zh-CN-XiaoxiaoNeural`（语速 −15%）合成后裁静音压 MP3：24 kbps、24 kHz 单声道，最长 4.3 秒；文案同时过禁用词自查）。同一时间只说一句（新语音顶掉旧语音）；每句 7 秒看门狗，播不出来 / 环境无音频能力 / 报错都静默释放，不弹错、不打断任务；`wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true })` 与 `volume = 1` 和听写播报一致。
  - **写作业页**：进入一步按情况说 `start_first`（第一步）/ `start_next`（接着来）/ `start_last`（只剩最后一步）/ `need_parent`（要家长看 / 签字 / 读词的步骤，改说「请爸爸妈妈来帮个忙」）；听写点「开始听写」说 `dict_start`（「开始听写啦，听清楚再写」）说完再读词，全部读完播完结尾提示音说 `dict_done`（「全部读完啦，检查一下有没有漏掉的」）；`doneStep` 说 `done_step`；`tick` 里 `elapsed === 300` → `mid_5`、`elapsed === 600` → `mid_10`、剩余 ≤60 秒（且步骤 >2 分钟）→ `nearly_done`（结束前 1 分钟；与 5 分钟重合时优先说收尾）、到点 → `timeup`；`moreTwo` 说 `more_2min` 并重置收尾提醒；`restNow` → `rest`；`resumeFromRest` → `resume_rest`（若听写自动接着播词则不叠这句）；`pauseStep` → `pause_leave`、「继续做」`resumeStep` → `resume_rest`（留在当前页不跳转）；`callParent` → `called_parent`；`skipStep` 说 `skip_step` 后静默换到下一步（`beginStep(idx, true)`）；`showSummary` → `summary`。
  - **听写互斥**：`speak(key)` 发现听写正在播词就先 `pauseDict()` 再说话；听写 `playClip` 开头 `voice.stop()`（点「开始听写 / 重播这个词」后由词音频接管）；休息后自动续播听写时不叠 `resume_rest`。`voice.say(key, { onDone })` 支持播完回调（自然播完/报错/看门狗超时各回调一次；被 `stop()` 或被新语音顶替不回调），用于「开始鼓励说完再读第一个词」。
  - **已完成的听写任务回听**：任务页点已完成的听写步骤（`data-step` + `review=1`）或全做完的听写分组按钮（`review=1`）→ 写作业页进 `mode = 'review'`：列出这一步/这个任务自己的词，进入自动按顺序每个词读一遍（间隔 600ms），点词只听那个词，另有「上一个 / 从头听一遍 / 下一个」「重新听写」与「回任务」；不播小结语音、不记写作业时长。
  - **重新听写（`mode = 'redo'`，ADR-028）**：回听页点「重新听写」→ 用回听页列出的组（单步 = 这一组，整组多步 = 逐组）按听写流程再练一遍：每组停在「开始听写」，点后先播 `dict_start` 再逐词读两遍（20 / 18 秒，可「重播这个词」「上一个 / 下一个」「暂停一下 / 继续听写」，没有「我做好了」）；一组读完播结尾提示音 → 还有下一组就停在下一组「开始听写」（顶栏显示「重新听写 · 第 x 组 / 共 y 组」），最后一组读完回到回听页（不自动从头播）。**不改步骤完成状态、不发星、不记写作业时长（不启动计时、`onUnload` 不记 session）、不弹小结、不播 `dict_done`**；底部「先不听了，回听」随时退出并停掉播报；播报没声音时显示排查提示 + 「回到回听」。今日模板/列表的 `review` 标记只给 `done` 且 `program_read` 且带词表的听写步骤/分组。
  - **专注页**：`onLoad` / `reset`（再来一段）说 `focus_setup`；`selectMin` 说 `min_10` / `min_15`；`start` → `focus_start`；`pause` → `focus_pause`；`resume` 与回来超 1 分钟确认「继续」→ `focus_resume`；确认「先停一下」→ `focus_pause`；`moreTwo` → `more_2min`（重置收尾提醒）；`finish` → `focus_done`；`leaveEarly` → `pause_leave`；`tick` 同样有 `mid_5`（300 秒）/ `mid_10`（600 秒）/ `nearly_done`（剩 60 秒）/ `timeup`。
  - **冷静角**：`onLoad` → `calm_welcome`；选情绪 → `calm_breath`；进入挑小事 → `calm_thing`；`goAsk` → `calm_ask`；`finishBack` → `calm_back`；`finishParent` → `calm_parent`。
  - **我的星星**：`wantReward` 不够星 → `reward_short`；申请成功 / 已在等确认 → `reward_ok`。
  - **不做语音的点击**：底部导航（任务 / 我的星星 / 我的）、「回到任务」「去看看我的星星」「家长入口」等纯跳转 / 家长相关入口保持安静，避免噪声；点任务卡由进入写作业页的第一句承担。
- **确认弹层（2026-12-26 晚，ADR-021）**：删除 / 移除 / 清原话 / 签字撤回 / 只留最小必做 / 清空数据 / 专注页「回来啦」等确认，**全部改用页内 WXML 弹层**（`utils/ui.js` 的 `ui.ask` + 各页 wxml 末尾内联的 `.confirm-mask` 弹层，样式在 `app.wxss` 的 `.confirm-*`），不再调用 `wx.showModal`。原因：系统弹窗在部分预览环境里不出现或回调不触发（表现就是点了「删除」没反应），且有 4 字按钮文案限制。弹层点「确认」直接执行回调（`ui.ok` 先关层再执行，连点只生效一次），点「取消 / 遮罩」只关层（专注页额外把计时暂停）。
- **字表签字**：识字表 / 写字表默认 `needs_parent`，签字前孩子端只显示范围描述，家长端始终可看；在小程序「内容」页点「签字确认」写 `state.contentSign.chars / writeChars = true` 与时间戳后自动放行，可撤回。**也可继续用聊天回复「识字表签字 / 写字表签字」走内容台账**（两条路径尚未互相同步）。
- **禁用词**：`错 笨 慢 棒 聪明 好厉害 快点 抓紧 磨蹭 又 总是 每次 别人家 倒数 罚 不许 没收 加油 要努力 真棒 厉害`；孩子端页面文案与生成的步骤 / 反馈由脚本与测试双重扫描，命中为 0。

## 已执行的校验（2026-12-26，Node 22 / Python 3）

| 命令 | 结果 |
|---|---|
| `node miniprogram/scripts/check-project.js` | **ALL PASS**：14 页四件套齐全；20 个 JSON 可解析；15 个 WXSS 引用有效；196 处事件绑定都有对应方法；693 个静态 class 都有定义；WXML 无 `?.` `??` `=>` 函数调用、无白名单外标签、`wx:for` 都有 `wx:key`；**页面禁止 `wx.showModal`，用了 `ui.ask` 的页面必须接好弹层（弹层 class、`confirmBox`、`confirmOk` / `confirmCancel` / `noop`）**；**孩子端语音：33 个语音点音频齐全且 ≥400B、文案过禁用词、页面里 `voice.say` / `speak` 的字面量都是存在的语音点、每个语音点都有页面在用**；孩子端禁用词命中 0 |
| `node miniprogram/scripts/test-planner.js` | **22/22 通过**：底数、预处理打码、三类分拣、raw_quote 定位、查表 128/65/78、16:20 与 21:00 均全部排今天、听写（至少 1 词即可）、换词、打印张数、可选准备、日期不可选（无改期函数）、commit、低置信 1 问 + 12 模板、模板占额度、示例 A、禁用词、旧数据统一今天、改动保留、最小必做、词表不限数量（抄写 20 词 5 组 / 听写 20 词 4 组 / 1 词 1 步 / 清空才不出步）、**听写播报（带词表 `program_read` + 340 词离线音频文件齐全）** |
| `node miniprogram/scripts/smoke-pages.js` | **10/10 通过**（Node 模拟 `wx`；`showModal` 只记录不回调，结束时断言页面调用 0 次）：确认页构建视图（7 步全排任务列表、无日期字段、摘要「共 7 步…都排进任务列表」）/ 切听写（4 词 1 步、清空才消失并提示）/ 换词 + 全选超 12 词 + 全不选 / 无日期选择 + 移除一步（重算不丢）+ 最小必做（走页内确认框：确认前不改、确认后生效）/ 加入计划写入 / 任务板按任务列出（4 个任务 8 步、无日期选择、无 days 分组）+清原话+移除步骤+删整条（取消不改、确认才删）/ **计划页删除任务（弹层 → 取消保留 → 确认后从存储与列表消失 → 删空回空态）** / 内容签字与撤回 / 工具改档案+改口令+导出+清空（两次确认）/ `ui.ask / ok / cancel` 基础行为（取消后再确认不触发、连点只执行一次） |
| `node miniprogram/scripts/test-dictation.js` | **17/17 通过**（Node 模拟 `wx.createInnerAudioContext`）：听写进入写作业模式不显示家长读词卡 / 点开始先播 `dict_start` 开始鼓励 → 读第一遍 → 20 秒 → 提示音 + 第二遍 → 18 秒 → 下一词（含 `wx.setInnerAudioOption` 静音开关、`volume = 1` 断言）/ 5 词读完进「全部读完啦」+ 结尾提示音 + `dict_done` 结束鼓励（失败不退回）/ 「再听一遍」提示音失败接着读词不降级 / 「重播这个词」按轮次重计时 / 「上一个 / 下一个」手动切词（未开始只改位置、到头不越界、切换后重新读词并给 20 秒）/ 「暂停一下」留当前页不跳转、停计时与播报，继续听写接着读当前词 / 离开暂停 + 继续 / 休息自动暂停、回来接着播 / 开始鼓励失败不卡住、词失败退回家长读词卡并显示词表 / 非听写步骤不显示播报卡且切换步骤清音频 / 任务页已完成听写步骤与分组带 `review=1`、未完成不带 / 孩子端任务页（全部步骤不按日期列出、进度文案「共 N 步」、「学习计划」、做完按钮「这部分做好啦」；旧数据排到明天 / 没写日期的读取时统一回到今天，写作业页也按全部步骤列出、可直接开始做）/ 重新听写单组（暂停继续、20/18 秒、读完回回听、不改状态不发星不记时长、不播 `dict_done`）/ 重新听写整组多步（一组读完停下一组「开始听写」、最后一组读完回回听、「先不听了」中途退出停播报） / 已完成听写再次点开进回听（播这一步自己的词不播小结、自动往下读、点词/上一个/下一个/从头听一遍）/ 音频空壳看门狗超时后退回家长读词并显示排查提示 |
| `node miniprogram/scripts/test-voice.js` | **19/19 通过**（Node 模拟 `wx.createInnerAudioContext`）：播放器 7 条（按语音点播 `audio/voice/xxx.mp3`、音量 1、关静音开关、播完释放 / 新语音顶掉旧语音 / `stop` 后事件不再生效 / 未知语音点与无音频能力静默返回 / 报错即释放 / 看门狗超时释放后下一句照常 / `onDone` 播完或报错回调一次、被停掉或被顶替不回调）/ 写作业 6 条（开始鼓励按第一步 / 下一步 / 最后一步 / 要家长帮忙分情况；我做好了 → 下一步 → 最后一步 → 今日小结；12 分钟步骤 5 分钟、10 分钟、结束前 1 分钟、到点各一次，再 2 分钟重新提醒；6 分钟重合只说收尾、5 分钟步骤第 4 分钟收尾 + 到点询问；休息 / 回来 / 放一放 / 暂停一下（留当前页不跳转、继续做说「回来啦」）；听写：进入说开始鼓励 → 点开始先说 `dict_start` 说完由词音频接管 → 听写中叫家长先暂停听写）/ 专注 4 条（进入问时长、选 10 / 15 分钟、开始 / 暂停 / 继续 / 先停一下；10 分钟与 15 分钟各节点的 5 / 10 分钟鼓励、结束前 1 分钟、到点、再 2 分钟、做完；离开超 1 分钟回来的确认框两个选择）/ 冷静角 1 条 / 星星 1 条 |
| `node miniprogram/scripts/test-regressions.js` | **12/12 通过**（2026-12-26 测试轮回归，ADR-030）：清空数据连草稿（`store.DRAFT_KEY` 真正删除）/ `cleanupTeacherTasks` 返回清除条数与 7 天边界 / 四页 onShow 稳态（`moved=0`）下 10 天前老师原话仍真正从存储清掉、3 天前保留 / 仅日程提醒的消息可加入（只写 reminders、不生成 plans、清草稿、toast「已加入日程提醒」、回计划页），正常消息仍跳任务板 / 听写全部读完 `stage=done` 与播报失败 `broken` 后：到点 → 休息 → 「这一步先停一下」→ 「继续做」恢复计时且不重播、可「我做好了」；听写 `stage=paused` 仍走「继续听写」从当前词接着播 / 专注段连点两次 `finish()` 只发 1 星 1 条 session、「再来一段」正常 / 专注段回来确认框未选再次切后台不偷跑计时、选「先停一下」后 `running=false` 且 `timer=null`、选「继续」恢复 / 计划页已完成步骤不占额度、加模板不误弹「会排得有点满」，未完成 75+60>90 才提示 / `planner.computeCapacity().plannedToday` 不含已完成步骤 |
| `node --check` 全部 `.js` | 通过 |
| 音频文件可解码检查 | 343 个听写 `.mp3` + 33 个语音 `.mp3`（MP3 24 kbps 单声道 24 kHz）全部 `afconvert` 解码回 PCM 通过且非静音（375/375 peak ≥ 800、无缺失/无多余；最长听写音频 `p-end` 3.79 秒、最长鼓励语音 4.30 秒 < 7 秒看门狗） |
| 主包体积 | 2,092,154 字节（1.995 MiB）< 2 MiB 上限（含 `node_modules` 548 KB；`README.md` / `package-lock.json` 已加进 `project.config.json` 的 `packOptions.ignore` 不计入；**余量仅约 5 KB**，再加音频/大文件前需先腾空间） |
| `python3 content/scripts/validate_content.py` | **ALL PASS**（内容台账未改动，回归） |

## 统计接入

- `miniprogram/package.json` 已安装 `@tencent-ai/workbuddy-analytics@^0.1.4`。
- `app.js` 在 `App(...)` 之前：`try { require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' }); } catch (_) {}`，占位符原样保留，由发布时上传副本填入。

## 应用卡与发布

- 已通过 WorkBuddy「发布为应用」为 `miniprogram/` 创建小程序应用（应用名 **小步星球**，`wbapp_h0hy6ZF9P1z9Tb5hzQRZ9Z`），返回一张 `.genie` 应用卡，**当前未发布**（`deployed: false`）。
- 后续如需发布：在应用卡预览面板右上角点「分享 / Share」→ 试用小程序或绑定已有小程序 → 上传 / 提审 / 发布都在 WorkBuddy 内完成；也可以在开发者工具里导入本目录另行调试。

## 未覆盖 / 待办（首版有意不做或环境所限）

- 未在微信开发者工具 / 真机中编译与预览（本机未装工具）；页面视觉、键盘遮挡、真机性能尚未人工走查。
- 未接云端、未接微信登录；换设备或删除小程序数据不跟随（可「导出数据」复制备份）。
- 语音识别、拍照 OCR、英语示范音频、pypinyin 静态题、错题「再见面」盒均未做（按 1A / M1.5 首版范围）。听写播报与 33 条鼓励语音用的是**神经语音合成的离线音频**（Edge 神经语音 `zh-CN-XiaoxiaoNeural`；生成时需要联网安装/调用 edge-tts，生成后音频随包离线播放；非真人录音），未在真机试听；个别多音字可能读错（改文案/语速后重跑脚本即可换）。
- 孩子端语音交互只在 Node 模拟里走通（`test-voice.js` 19/19）；真机出声、静音开关、与听写播报切换、开始鼓励说完再读词的间隔体感、回听自动连播均未实测。
- 主包余量仅约 5 KB；新增音频或大文件前需先压缩/删减（或改分包）。
- 内容页本机签字只写本机，与 `content/` 台账文件的「签字」是两条路径，需要家长另行告知以更新台账。
- 奖励清单固定 4 项（各 3 星），暂不支持家长增删；专注段默认 10 / 15 分钟两档。
- `catalog.js` 中数学 / 英语内容只展示数量与结构，尚未在小程序内做练习或英语音频播放。
