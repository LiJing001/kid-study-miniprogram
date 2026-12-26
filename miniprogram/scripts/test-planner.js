// 规则引擎验收测试（Node 直接运行，不需要微信环境）
// 用法：node miniprogram/scripts/test-planner.js
const assert = require('assert');
const { normalizeMessage, findBanned } = require('../utils/text.js');
const { parseMessage } = require('../utils/parser.js');
const planner = require('../utils/planner.js');
const feedback = require('../utils/feedback.js');
const store = require('../utils/store.js');
const zlib = require('../utils/zlibrary.js');

const TODAY = '2026-12-26'; // 周六
const NOW_1620 = { date: TODAY, minutes: 16 * 60 + 20 };
const NOW_2100 = { date: TODAY, minutes: 21 * 60 };

const WANG_MSG = '班主任-王老师 1️⃣自主复习第一和第二单元的生字词，可以抄写也可以挑选部分易错字进行听写 2️⃣大声朗读第一第二单元的知识点总结 3️⃣自行打印以上看拼音写字词的情境练习，并督促孩子完成 4️⃣下周一进行节目彩排，周二上午表演，大家再复习复习动作和稿子 @所有人';

const checks = [];
function check(name, fn) {
    try {
        fn();
        checks.push({ name: name, ok: true });
        console.log('PASS  ' + name);
    } catch (e) {
        checks.push({ name: name, ok: false, err: e.message });
        console.log('FAIL  ' + name + '\n      ' + e.message);
    }
}

// 0. 数据底表
check('数据底表：识字 482（生字 460+蓝字 22）/ 写字 250 / 词语 346（印刷 236+手写 110）', function () {
    assert.strictEqual(zlib.TABLES.chars.total, 482);
    assert.strictEqual(zlib.TABLES.chars.shengzi, 460);
    assert.strictEqual(zlib.TABLES.chars.poly, 22);
    assert.strictEqual(zlib.TABLES.writeChars.total, 250);
    assert.strictEqual(zlib.TABLES.words.total, 346);
    assert.strictEqual(zlib.TABLES.words.printed, 236);
    assert.strictEqual(zlib.TABLES.words.handwritten, 110);
    const _l4 = zlib.TABLES.words.lessons.filter(function (l) { return l.id === 'YW-CB-2-识字4'; })[0];
    assert.deepStrictEqual(_l4.handwritten, ['大家', '肥肉', '五谷', '过年', '初次']);
});

// 1. 预处理
check('预处理：去署名、@所有人、表情序号；原文顺序保留', function () {
    const pre = normalizeMessage(WANG_MSG);
    assert.strictEqual(pre.removals.signature, '班主任-王老师');
    assert.strictEqual(pre.removals.mentions, 1);
    assert.strictEqual(pre.removals.emoji, 4);
    assert.ok(pre.text.indexOf('王老师') < 0 && pre.text.indexOf('@所有人') < 0);
    assert.ok(/^1\. 自主复习第一和第二单元/.test(pre.text));
    assert.strictEqual(pre.text.split('\n').length, 4);
    const masked = normalizeMessage('家长电话 13812345678 身份证 11010519491231002X 2️⃣打印练习');
    assert.ok(masked.text.indexOf('13812345678') < 0);
    assert.ok(masked.text.indexOf('11010519491231002X') < 0);
    assert.strictEqual(masked.removals.maskedPhone, 1);
    assert.strictEqual(masked.removals.maskedId, 1);
});

// 2. 三类分拣
const parsed = parseMessage(WANG_MSG, { today: TODAY });
check('王老师消息：3 学习项 + 1 家长准备项 + 2 日程（共 6 条）', function () {
    const kinds = parsed.items.map(function (i) { return i.item_kind; });
    assert.strictEqual(parsed.items.length, 6, JSON.stringify(kinds));
    assert.strictEqual(kinds.filter(function (k) { return k === 'study'; }).length, 3);
    assert.strictEqual(kinds.filter(function (k) { return k === 'parent_prep'; }).length, 1);
    assert.strictEqual(kinds.filter(function (k) { return k === 'event'; }).length, 2);
    const ev = parsed.items.filter(function (i) { return i.item_kind === 'event'; });
    assert.strictEqual(ev[0].event.title, '节目彩排');
    assert.strictEqual(ev[0].event.date, '2026-12-28');
    assert.strictEqual(ev[1].event.title, '表演');
    assert.strictEqual(ev[1].event.date, '2026-12-29');
    assert.strictEqual(ev[1].event.time_text, '上午');
    assert.strictEqual(ev[0].event.optional_prep, '复习动作和稿子');
    assert.strictEqual(ev[1].event.optional_prep, '');
});

check('每条 raw_quote 都可在预处理后原文逐字定位；不产生澄清问题', function () {
    parsed.items.forEach(function (it) {
        assert.ok(it.raw_quote && parsed.text.indexOf(it.raw_quote) >= 0, it.uid + ' quote: ' + it.raw_quote);
    });
    assert.strictEqual(parsed.questions.length, 0);
    assert.strictEqual(parsed.items[0].tpl, 'review_choice');
    assert.deepStrictEqual(parsed.items[0].scope.units, [1, 2]);
    assert.strictEqual(parsed.items[0].options.length, 2);
    assert.strictEqual(parsed.items[0].quantity, null);
    assert.strictEqual(parsed.items[0].suggested, true);
    assert.strictEqual(parsed.items[2].parent_prep, '打印《看拼音写字词情境练习》1 份');
    assert.strictEqual(parsed.items[3].material, '看拼音写字词情境练习');
});

// 3. 范围查表
check('查表：第一、二单元 识字 128（121+7）/ 写字 65 / 词语 78（59 印刷+19 手写）', function () {
    const st = store.defaultState();
    const r = zlib.lookupScope({ kind: 'unit', units: [1, 2] }, st.contentSign);
    assert.strictEqual(r.counts.chars.total, 128);
    assert.strictEqual(r.counts.chars.shengzi, 121);
    assert.strictEqual(r.counts.chars.poly, 7);
    assert.strictEqual(r.counts.writeChars.total, 65);
    assert.strictEqual(r.counts.words.total, 78);
    assert.strictEqual(r.counts.words.printed, 59);
    assert.strictEqual(r.counts.words.handwritten, 19);
    assert.strictEqual(r.status.chars, 'needs_parent');
    assert.strictEqual(r.status.writeChars, 'needs_parent');
    assert.strictEqual(r.status.words, 'signed');
    const signed = zlib.lookupScope({ kind: 'unit', units: [1, 2] }, { chars: true, writeChars: true });
    assert.strictEqual(signed.status.chars, 'signed');
    assert.strictEqual(signed.status.writeChars, 'signed');
});

// 4. 默认拆解 + 排期（16:20 周六）
check('周六 16:20：容量信息只作参考；默认抄写共 7 步 64 分钟，全部排进今天（不按天拆分）', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    assert.strictEqual(draft.capacityInfo.limit, 90);
    assert.strictEqual(draft.capacityInfo.reserve, 30);
    assert.strictEqual(draft.capacityInfo.capacity, 60);
    assert.strictEqual(draft.steps.length, 7);
    const total = draft.steps.reduce(function (a, s) { return a + s.est_min; }, 0);
    assert.strictEqual(total, 64);
    assert.ok(draft.steps.every(function (s) { return s.scheduled_date === TODAY && s.suggested_date === TODAY; }), '所有步骤都排在今天');
    assert.strictEqual(draft.summary.todayCount, 7);
    assert.strictEqual(draft.summary.thereIsNo, undefined);
    assert.strictEqual(draft.summary.todayMin, 64);
    assert.strictEqual(draft.summary.laterCount, 0);
    assert.strictEqual(draft.summary.laterMin, 0);
    assert.ok(/共 7 步/.test(draft.summary.note) && /都排进任务列表/.test(draft.summary.note), draft.summary.note);
    assert.ok(!/明天/.test(draft.summary.note) && !/顺延/.test(draft.summary.note), draft.summary.note);
    draft.steps.forEach(function (s) {
        assert.ok(s.est_min <= 15, s.title_child + ' est ' + s.est_min);
        assert.ok(findBanned(s.title_child).length === 0, '禁用词: ' + s.title_child);
        assert.ok(findBanned(s.guide).length === 0, '禁用词: ' + s.guide);
    });
    const titles = draft.steps.map(function (s) { return s.title_child; }).join('|');
    assert.ok(titles.indexOf('抄写第 1 单元词语 第 1 组（4 个，抄 1 遍）') >= 0);
    assert.ok(titles.indexOf('抄写第 2 单元词语 第 2 组（4 个，抄 1 遍）') >= 0);
    assert.ok(titles.indexOf('大声读《知识点总结》第 1 单元（1 遍）') >= 0);
    assert.ok(titles.indexOf('做打印的《看拼音写字词情境练习》第 1 张') >= 0);
    assert.strictEqual(draft.steps[0].words.join(','), '妈妈,他们,看见,我们');
    assert.strictEqual(draft.reminders.length, 2);
    assert.ok(draft.steps.every(function (s) { return s.item_uid !== 'optional'; }), '可选准备默认不进步骤');
});

// 5. 20:30 规则
check('周六 21:00 录入：不再默认排到明天，7 步照样全部排进今天（不按天拆分）', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_2100, st);
    assert.strictEqual(draft.capacityInfo.cutoffPassed, true);
    assert.strictEqual(draft.steps.length, 7);
    assert.ok(draft.steps.every(function (s) { return s.scheduled_date === TODAY; }), '过了 20:30 也排今天');
    assert.strictEqual(draft.summary.todayCount, 7);
    assert.strictEqual(draft.summary.laterCount, 0);
    assert.ok(!/明天/.test(draft.summary.note) && !/20:30/.test(draft.summary.note), draft.summary.note);
});

// 6. 改选听写 + 勾词
check('改选听写：默认勾 10 个词（5+5）生成 2 步各 6 分钟；词全部来自已签词语表；勾 2 个词也生成 1 步、清空才不出步', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    draft.choice = '听写';
    planner.recalc(draft, NOW_1620, st);
    const dict = draft.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(dict.length, 2);
    assert.strictEqual(dict[0].verify_mode, 'program_read');
    assert.strictEqual(dict[0].title_child, '听写第 1、2 单元 挑的易错词 第 1 组（5 个）');
    assert.strictEqual(dict[1].title_child, '听写第 1、2 单元 挑的易错词 第 2 组（5 个）');
    assert.strictEqual(dict[0].est_min, 6);
    assert.strictEqual(draft.steps.length, 5); // 2 听写 + 2 朗读 + 1 练习
    assert.ok(draft.steps.every(function (s) { return !/抄写/.test(s.title_child); }), '改选听写后不应再有抄写步骤');
    const pool = zlib.wordsInUnits([1, 2]).map(function (w) { return w.word; });
    draft.steps.forEach(function (s) {
        s.words.forEach(function (w) { assert.ok(pool.indexOf(w) >= 0, '词不在词语表: ' + w); });
    });
    const rc = draft.items[0];
    // 词表不限数量：只勾 2 个词也生成 1 步（2 个词）
    draft.dictWordsByUid[rc.uid] = ['妈妈', '他们'];
    planner.recalc(draft, NOW_1620, st);
    let dict2 = draft.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(dict2.length, 1);
    assert.strictEqual(dict2[0].words.length, 2);
    // 清空选词后才不生成听写步骤，并给出提示
    draft.dictWordsByUid[rc.uid] = [];
    planner.recalc(draft, NOW_1620, st);
    assert.strictEqual(draft.steps.filter(function (s) { return s.task_kind === 'dictation'; }).length, 0);
    assert.ok(draft.gapNote.indexOf('至少 1 个') >= 0, draft.gapNote);
    assert.ok(/至少 1 个/.test(draft.summary.note), draft.summary.note);
});

// 7. 抄写换词
check('抄写换词：第 1 单元改为 4 个词后，该单元只生成 1 组', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    draft.copyWords[1] = ['妈妈', '他们', '看见', '我们'];
    planner.recalc(draft, NOW_1620, st);
    const c1 = draft.steps.filter(function (s) { return /第 1 单元词语/.test(s.title_child); });
    assert.strictEqual(c1.length, 1);
    assert.strictEqual(c1[0].words.length, 4);
});

// 8. 打印张数重排
check('打印练习填 2 张：生成第 1 张、第 2 张两步；2 张时总步数 8', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    draft.practiceSheets = 2;
    planner.recalc(draft, NOW_1620, st);
    const p = draft.steps.filter(function (s) { return s.task_kind === 'practice'; });
    assert.strictEqual(p.length, 2);
    assert.strictEqual(p[0].title_child, '做打印的《看拼音写字词情境练习》第 1 张');
    assert.strictEqual(p[1].title_child, '做打印的《看拼音写字词情境练习》第 2 张');
    assert.strictEqual(draft.steps.length, 8);
});

// 9. 可选准备
check('勾选可选准备：多出「复习动作和稿子」10 分钟一步，也排在今天，不进学习项', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    draft.includeOptional = true;
    planner.recalc(draft, NOW_1620, st);
    const opt = draft.steps.filter(function (s) { return s.item_uid === 'optional'; });
    assert.strictEqual(opt.length, 1);
    assert.strictEqual(opt[0].title_child, '复习动作和稿子');
    assert.strictEqual(opt[0].est_min, 10);
    assert.strictEqual(opt[0].scheduled_date, TODAY);
    assert.strictEqual(opt[0].is_optional, true);
    const committed = planner.commitDraft(draft);
    const studyUids = committed.planItems.filter(function (p) { return p.item_uid !== 'optional'; }).map(function (p) { return p.item_uid; });
    assert.strictEqual(studyUids.indexOf('optional'), -1);
    assert.strictEqual(committed.planItems.length, 4);
});

// 10. 日期不可选（全部排进今天）
check('日期不可选：planner 不再提供改期函数；重算后所有步骤仍在今天', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    assert.strictEqual(planner.setStepDate, undefined, '不再提供手动改日期');
    planner.recalc(draft, NOW_1620, st);
    assert.strictEqual(draft.steps.length, 7);
    assert.ok(draft.steps.every(function (s) { return s.scheduled_date === TODAY; }));
    assert.strictEqual(draft.summary.todayCount, 7);
});

// 11. 加入计划的数据
check('加入计划：生成 3 个学习 plan + 1 个可选 plan、2 条日程提醒、1 条老师任务记录（原文保留）', function () {
    const st = store.defaultState();
    const draft = planner.createDraft(parsed, NOW_1620, st);
    const out = planner.commitDraft(draft);
    assert.strictEqual(out.planItems.length, 3);
    assert.strictEqual(out.reminders.length, 2);
    assert.strictEqual(out.teacherTask.raw_text.length > 50, true);
    assert.strictEqual(out.teacherTask.status, 'scheduled');
    assert.strictEqual(out.parseLog.confirmed, true);
    const allSteps = out.planItems.reduce(function (a, p) { return a.concat(p.steps); }, []);
    assert.strictEqual(allSteps.length, 7);
    allSteps.forEach(function (s) { assert.strictEqual(s.status, 'pending'); });
    assert.strictEqual(out.reminders[0].task_id, out.teacherTask.id);
});

// 12. 低置信只问 1 个问题
check('低置信：看不懂的句子只问 1 个澄清问题；模板手动建卡 12 类可用', function () {
    const p = parseMessage('1️⃣ 明天把那张红红的东西带到学校 2️⃣ 另外一件事你懂的', { today: TODAY });
    assert.strictEqual(p.questions.length, 1);
    assert.ok(p.questions[0].options.length >= 2);
    const st = store.defaultState();
    assert.strictEqual(feedback.TEMPLATES.length, 12);
    feedback.TEMPLATES.forEach(function (t) {
        const d = planner.createManualDraft(t.key, NOW_1620, st);
        assert.ok(d.steps.length >= 1, t.key);
        d.steps.forEach(function (s) {
            assert.ok(s.est_min <= 15, t.key + ' ' + s.title_child);
            assert.ok(findBanned(s.title_child).length === 0, t.key + ' ' + s.title_child);
        });
    });
    assert.ok(p.items.some(function (i) { return i.confidence < 0.6; }));
});

// 13. 容量：已有模板任务占额度
check('已有模板任务 60 分钟并含英语：容量信息仍算（不预留英语、剩 30 分钟），但老师任务 7 步仍全部排进今天', function () {
    const st = store.defaultState();
    st.plans = planner.templatePlanItems('final', TODAY);
    const draft = planner.createDraft(parsed, NOW_1620, st);
    assert.strictEqual(draft.capacityInfo.plannedToday, 60);
    assert.strictEqual(draft.capacityInfo.reserve, 0);
    assert.strictEqual(draft.capacityInfo.capacity, 30);
    assert.strictEqual(draft.summary.todayCount, 7);
    assert.strictEqual(draft.summary.todayMin, 64);
    assert.strictEqual(draft.summary.laterCount, 0);
    assert.strictEqual(draft.summary.laterMin, 0);
    assert.ok(draft.steps.every(function (s) { return s.scheduled_date === TODAY; }));
});

// 14. 一般消息：口算 / 英语跟读（加 1 分钟热身）
check('一般消息（示例 A）：口算 20 道拆 3 段（8/8/4）；英语跟读前加 1 分钟热身', function () {
    const msg = '@所有人 今日作业：1. 语文读第 22 课 3 遍，听写第 21 课词语 10 个。2. 数学口算本第 15 页（20 道）。3. 英语跟读 Unit 5 两遍，家长签字。明天早读检查。';
    const p = parseMessage(msg, { today: TODAY });
    assert.strictEqual(p.questions.length, 0);
    p.items.forEach(function (it) { assert.ok(p.text.indexOf(it.raw_quote) >= 0, it.raw_quote); });
    const st = store.defaultState();
    const d = planner.createDraft(p, NOW_1620, st);
    const titles = d.steps.map(function (s) { return s.title_child + '|' + s.est_min + '|' + s.verify_mode; });
    assert.ok(titles.some(function (t) { return /朗读第 22 课（3 遍）\|10\|self/.test(t); }), titles.join('\n'));
    assert.ok(titles.some(function (t) { return /口算本第 15 页 第 1 段（8 道）\|4\|self/.test(t); }), titles.join('\n'));
    assert.ok(titles.some(function (t) { return /第 3 段（4 道）\|4\|self/.test(t); }), titles.join('\n'));
    assert.ok(titles.some(function (t) { return /先听 1 分钟旧字母音热身\|1\|self/.test(t); }), titles.join('\n'));
    assert.ok(titles.some(function (t) { return /Unit 5 听 1 遍，再跟读 1 遍\|8\|self/.test(t); }), titles.join('\n'));
    assert.ok(titles.some(function (t) { return /Unit 5 再跟读 1 遍\|4\|self/.test(t); }), titles.join('\n'));
    assert.ok(titles.some(function (t) { return /听写第 21 课 词语 第 1 组（5 个）\|6\|program_read/.test(t); }), titles.join('\n'));
    d.steps.forEach(function (s) { assert.ok(s.est_min <= 15, s.title_child); });
});

// 15. 禁用词：所有模板与反馈文案
check('孩子端文案（模板步骤/反馈/鼓励/周报建议）禁用词命中 0', function () {
    const st = store.defaultState();
    const samples = [];
    ['final', 'english', '语文', '数学', '英语'].forEach(function (k) {
        planner.templatePlanItems(k, TODAY).forEach(function (p) {
            samples.push(p.title);
            p.steps.forEach(function (s) { samples.push(s.title_child, s.guide); });
        });
    });
    feedback.TEMPLATES.forEach(function (t) {
        const d = planner.createManualDraft(t.key, NOW_1620, st);
        d.steps.forEach(function (s) { samples.push(s.title_child, s.guide); });
    });
    samples.push(feedback.encourageAtStart({ isFirst: true }));
    samples.push(feedback.encourageAtStart({ isFirst: false, prevMin: 7 }));
    samples.push(feedback.focusFeedback(12, 0).body, feedback.focusFeedback(12, 1).body);
    samples.push(feedback.stepFeedback({ step: { task_kind: 'copy', words: ['a', 'b'], title_child: '抄写' }, actualMin: 9, stepNo: 2 }).body);
    samples.push(feedback.weeklyAdvice({ doneCount: 0 }), feedback.weeklyAdvice({ doneCount: 3, calmCount: 3 }), feedback.weeklyAdvice({ doneCount: 3, avgMin: 5 }));
    samples.push(parsed.items[0].title_child);
    samples.forEach(function (s) {
        const hits = findBanned(s);
        assert.strictEqual(hits.length, 0, '「' + s + '」命中 ' + hits.join(','));
    });
});

// 16. 旧数据统一排到今天
check('旧数据统一排到今天：排到明天/更晚的也改为今天并清掉顺延标记；已完成步骤也同步；不扣星；再跑不改动', function () {
    const st = store.defaultState();
    st.stars = 3;
    st.plans = planner.templatePlanItems('语文', '2026-12-25');
    st.plans[0].steps[0].status = 'pending';
    st.plans[0].steps[0].carried = true;
    st.plans[0].steps[0].carried_from = '2026-12-24';
    st.plans.push({ id: 'p2', source: 'teacher', subject: '语文', title: 'x', steps: [{ id: 's9', title_child: 'y', est_min: 8, scheduled_date: '2026-12-28', suggested_date: '2026-12-28', status: 'done', done_at: 1 }] });
    const moved = store.applyCarryOver(st, TODAY);
    assert.strictEqual(moved, 2);
    assert.strictEqual(st.plans[0].steps[0].scheduled_date, TODAY);
    assert.strictEqual(st.plans[0].steps[0].carried, false);
    assert.strictEqual(st.plans[0].steps[0].carried_from, '');
    assert.strictEqual(st.plans[1].steps[0].scheduled_date, TODAY);
    assert.strictEqual(st.plans[1].steps[0].status, 'done');
    assert.strictEqual(st.stars, 3);
    assert.strictEqual(store.applyCarryOver(st, TODAY), 0, '已统一到今天的步骤不再重复改动');
});

// 17. 家长改动在重算中保留
check('家长改动保留：移除后换词 / 切换抄写听写再重算，移除不回来；清空选词 / 移除后 gapNote 仍保留', function () {
    const st = store.load();
    const d = planner.createDraft(parseMessage(WANG_MSG, { today: TODAY }), NOW_1620, st);
    const first = d.steps[0];
    const second = d.steps[1];
    planner.removeStep(d, second.id);
    assert.strictEqual(d.steps.length, 6);
    planner.recalc(d, NOW_1620, st);
    assert.strictEqual(d.steps.length, 6, '重算后移除的步骤不回来');
    assert.ok(!d.steps.some(function (s) { return s.id === second.id; }));
    const kept = d.steps.filter(function (s) { return s.id === first.id; })[0];
    assert.ok(kept && kept.scheduled_date === TODAY, '步骤仍在今天');
    d.choice = '听写';
    planner.recalc(d, NOW_1620, st);
    d.choice = '抄写';
    planner.recalc(d, NOW_1620, st);
    assert.strictEqual(d.steps.length, 6, '切回抄写后移除的步骤仍不回来');
    const kept2 = d.steps.filter(function (s) { return s.title_child === first.title_child; })[0];
    assert.ok(kept2, '原步骤应重新生成');
    assert.strictEqual(kept2.scheduled_date, TODAY);
    // 停在听写：只留 4 个词仍生成 1 步；清空选词才不出步，提示保留在 gapNote（供确认页展示）
    const d2 = planner.createDraft(parseMessage(WANG_MSG, { today: TODAY }), NOW_1620, st);
    d2.choice = '听写';
    const rc = d2.items.filter(function (i) { return i.tpl === 'review_choice'; })[0];
    d2.dictWordsByUid[rc.uid] = d2.dictWordsByUid[rc.uid].slice(0, 4);
    planner.recalc(d2, NOW_1620, st);
    const d2dict = d2.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(d2dict.length, 1);
    assert.strictEqual(d2dict[0].words.length, 4);
    d2.dictWordsByUid[rc.uid] = [];
    planner.recalc(d2, NOW_1620, st);
    assert.strictEqual(d2.steps.filter(function (s) { return s.task_kind === 'dictation'; }).length, 0);
    assert.ok(d2.gapNote.indexOf('至少 1 个') >= 0, d2.gapNote);
    // 移除一步后 gapNote 不被清空
    const other = d2.steps[0];
    planner.removeStep(d2, other.id);
    assert.ok(d2.gapNote.indexOf('至少 1 个') >= 0, 'removeStep 后仍保留 gapNote');
    assert.ok(!d2.steps.some(function (s) { return s.id === other.id; }), '移除的步骤不在列表里');
});

// 18. 只留最小必做
check('只留最小必做：抄写每单元 1 组 4 词、朗读只读第 1 单元、打印 1 张；听写 5 词 1 步', function () {
    const st = store.load();
    const d = planner.createDraft(parseMessage(WANG_MSG, { today: TODAY }), NOW_1620, st);
    d.minimal = true;
    d.practiceSheets = 1;
    const rc = d.items.filter(function (i) { return i.tpl === 'review_choice'; })[0];
    rc.scope.units.forEach(function (u) { d.copyWords[u] = d.copyWords[u].slice(0, 4); });
    planner.recalc(d, NOW_1620, st);
    const copy = d.steps.filter(function (s) { return s.task_kind === 'copy'; });
    const read = d.steps.filter(function (s) { return s.task_kind === 'read'; });
    const pr = d.steps.filter(function (s) { return s.needs_print; });
    assert.strictEqual(copy.length, 2);
    assert.ok(copy.every(function (s) { return s.words.length === 4; }));
    assert.strictEqual(read.length, 1);
    assert.ok(read[0].title_child.indexOf('第 1 单元') >= 0);
    assert.strictEqual(pr.length, 1);

    const d2 = planner.createDraft(parseMessage(WANG_MSG, { today: TODAY }), NOW_1620, st);
    d2.choice = '听写';
    d2.minimal = true;
    const rc2 = d2.items.filter(function (i) { return i.tpl === 'review_choice'; })[0];
    d2.dictWordsByUid[rc2.uid] = d2.dictWordsByUid[rc2.uid].slice(0, 5);
    planner.recalc(d2, NOW_1620, st);
    const dd = d2.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(dd.length, 1);
    assert.strictEqual(dd[0].words.length, 5);
    assert.strictEqual(d2.steps.filter(function (s) { return s.task_kind === 'read'; }).length, 1);
});

// 21. 词表不限数量（抄写 / 听写）
check('词表不限数量：抄写第 1 单元选 20 词（5 组）、选 1 词（1 组）；听写 20 词（4 组）、1 词（1 步）；清空才不出步', function () {
    const st = store.defaultState();
    const d = planner.createDraft(parsed, NOW_1620, st);
    const pool = zlib.wordsInUnits([1]).map(function (w) { return w.word; });
    assert.ok(pool.length >= 25, '第 1 单元词量 ' + pool.length);
    // 抄写：第 1 单元 20 个词 → 5 组，不被 12 词 / 5 组截断
    d.copyWords[1] = pool.slice(0, 20);
    planner.recalc(d, NOW_1620, st);
    let copyU1 = d.steps.filter(function (s) { return s.task_kind === 'copy' && s.title_child.indexOf('第 1 单元') >= 0; });
    assert.strictEqual(copyU1.length, 5);
    assert.strictEqual(copyU1.reduce(function (a, s) { return a + s.words.length; }, 0), 20);
    // 每个单元都只留 1 个词也各生成 1 组
    d.copyWords[1] = [pool[0]];
    d.copyWords[2] = [pool[10]];
    planner.recalc(d, NOW_1620, st);
    copyU1 = d.steps.filter(function (s) { return s.task_kind === 'copy'; });
    assert.strictEqual(copyU1.length, 2);
    assert.ok(copyU1.every(function (s) { return s.words.length === 1; }));
    // 清空第 1 单元：该单元不生成抄写步骤
    d.copyWords[1] = [];
    d.copyWords[2] = pool.slice(0, 8);
    planner.recalc(d, NOW_1620, st);
    assert.strictEqual(d.steps.filter(function (s) { return s.task_kind === 'copy' && s.title_child.indexOf('第 1 单元') >= 0; }).length, 0);
    assert.ok(d.steps.some(function (s) { return s.task_kind === 'copy' && s.title_child.indexOf('第 2 单元') >= 0; }));
    // 听写：选 20 个词 → 4 组 5 词，不被 10 个截断
    d.choice = '听写';
    const rc = d.items.filter(function (i) { return i.tpl === 'review_choice'; })[0];
    d.dictWordsByUid[rc.uid] = pool.slice(0, 20);
    planner.recalc(d, NOW_1620, st);
    let dict = d.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(dict.length, 4);
    assert.strictEqual(dict.reduce(function (a, s) { return a + s.words.length; }, 0), 20);
    // 只勾 1 个词也生成 1 步
    d.dictWordsByUid[rc.uid] = [pool[0]];
    planner.recalc(d, NOW_1620, st);
    dict = d.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(dict.length, 1);
    assert.strictEqual(dict[0].words.length, 1);
    // 清空 → 0 步 + 提示
    d.dictWordsByUid[rc.uid] = [];
    planner.recalc(d, NOW_1620, st);
    assert.strictEqual(d.steps.filter(function (s) { return s.task_kind === 'dictation'; }).length, 0);
    assert.ok(d.gapNote.indexOf('至少 1 个') >= 0, d.gapNote);

    // 直接构造模板（copy / dictation）也不设 12 / 10 上限
    const fakeCopy = { uid: 'fx1', item_kind: 'study', tpl: 'copy', subject: '语文', scope: { kind: 'unit', units: [1] }, quantity: 20 };
    const copySteps = planner._internal.buildItemSteps(fakeCopy, { copyWords: {}, dictWordsByUid: {} }, { slowWriting: false });
    assert.strictEqual(copySteps.length, 5);
    assert.strictEqual(copySteps.reduce(function (a, s) { return a + s.words.length; }, 0), 20);
    const fakeDict = { uid: 'fx2', item_kind: 'study', tpl: 'dictation', subject: '语文', scope: { kind: 'unit', units: [1] }, quantity: 25 };
    const dictSteps = planner._internal.buildItemSteps(fakeDict, { copyWords: {}, dictWordsByUid: { fx2: pool.slice(0, 25) } }, { slowWriting: false });
    assert.strictEqual(dictSteps.length, 5);
    assert.strictEqual(dictSteps.reduce(function (a, s) { return a + s.words.length; }, 0), 25);
    // 模板默认选词也不再截断到 10 个（quantity 25 的听写模板）
    const st3 = store.defaultState();
    const manual = planner.createManualDraft('dictation', NOW_1620, st3);
    assert.ok(manual.dictWordsByUid[manual.items[0].uid].length <= 5, '无范围模板不带词表默认 5 词以内');
});

// 22. 听写播报：听写步骤带词表时由程序播报（program_read），没词表的退回家长读词
check('听写播报：有词表的听写步骤 verify_mode=program_read + 引导语；没词表的模板听写仍是 parent_read；词都有离线音频', function () {
    const st = store.defaultState();
    const d = planner.createDraft(parsed, NOW_1620, st);
    d.choice = '听写';
    planner.recalc(d, NOW_1620, st);
    const dict = d.steps.filter(function (s) { return s.task_kind === 'dictation'; });
    assert.strictEqual(dict.length, 2);
    assert.ok(dict.every(function (s) { return s.verify_mode === 'program_read'; }));
    assert.ok(dict.every(function (s) { return s.guide.indexOf('小步星球播报') >= 0; }));
    assert.ok(dict.every(function (s) { return s.words.length === 5; }));

    // 无范围、无词表的模板听写：没有词可播，保持家长读词
    const manual = planner.createManualDraft('dictation', NOW_1620, store.defaultState());
    const md = manual.items[0];
    const msteps = planner.commitDraft(manual).planItems.length ? manual.steps : manual.steps;
    if (md && md.scope && md.scope.units && md.scope.units.length) {
        assert.ok(msteps.every(function (s) { return s.verify_mode === 'program_read'; }));
    } else {
        assert.ok(msteps.every(function (s) { return s.verify_mode === 'parent_read'; }));
    }
    // 带范围的听写模板（默认第一、二单元）也走程序播报
    const manual2 = planner.createManualDraft('dictation', NOW_1620, store.defaultState());
    manual2.dictWordsByUid[manual2.items[0].uid] = ['妈妈', '他们'];
    planner.recalc(manual2, NOW_1620, store.defaultState());
    assert.ok(manual2.steps.length >= 1);
    assert.strictEqual(manual2.steps[0].verify_mode, 'program_read');

    // 离线音频索引：每个词都有音频文件，且文件真实存在
    const dictAudio = require('../data/dict-audio.js');
    const fs = require('fs');
    const path = require('path');
    const all = [];
    [1, 2, 3, 4, 5, 6, 7, 8].forEach(function (u) {
        zlib.wordsInUnits([u]).forEach(function (w) { all.push(w.word); });
    });
    const uniq = all.filter(function (w, i) { return all.indexOf(w) === i; });
    assert.strictEqual(uniq.length, 341);
    uniq.forEach(function (w) {
        const src = dictAudio.srcFor(w);
        assert.ok(src, '缺音频索引：' + w);
        assert.ok(fs.existsSync(path.join(__dirname, '..', src)), '缺音频文件：' + w + ' → ' + src);
    });
    assert.ok(dictAudio.promptSrc('again') && dictAudio.promptSrc('end'));
    assert.strictEqual(fs.readdirSync(path.join(__dirname, '..', 'audio', 'dict')).filter(function (f) { return /\.mp3$/.test(f); }).length, 343);
});

const failed = checks.filter(function (c) { return !c.ok; });
console.log('\n' + (checks.length - failed.length) + '/' + checks.length + ' 通过');
if (failed.length) {
    failed.forEach(function (f) { console.log('  FAILED: ' + f.name + ' -> ' + f.err); });
    process.exit(1);
}
