// 页面逻辑冒烟测试（Node 模拟 wx 环境，不依赖微信开发者工具）
// 覆盖：解析确认页（无日期选择）→ 加入计划 → 任务板按任务展示/清原文/移除步骤/删整条 → 计划页删除任务 → 内容签字/撤回 → 工具改档案/改口令/导出/清空
// 确认类交互统一走页内确认框（utils/ui.js）：action 后应看到 confirmBox.show，再调 page.confirmOk() / page.confirmCancel()
// 用法：node miniprogram/scripts/smoke-pages.js
const assert = require('assert');
const path = require('path');

// ---------- wx 模拟 ----------
const storage = {};
const calls = { toast: [], modal: [], nav: [], clipboard: [] };

global.wx = {
    getStorageSync: function (k) { return storage[k] === undefined ? '' : storage[k]; },
    setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
    removeStorageSync: function (k) { delete storage[k]; },
    showToast: function (o) { calls.toast.push(o.title || ''); },
    // 页面不应再调用 wx.showModal（改走页内确认框）；这里只记录，结束后断言为 0 次
    showModal: function (o) { calls.modal.push(o.title || ''); },
    reLaunch: function (o) { calls.nav.push('reLaunch ' + o.url); },
    navigateTo: function (o) { calls.nav.push('navigateTo ' + o.url); },
    navigateBack: function () { calls.nav.push('navigateBack'); },
    setClipboardData: function (o) { calls.clipboard.push(o.data); if (typeof o.success === 'function') o.success(); },
};
global.getCurrentPages = function () { return [{ route: 'pages/parent/plan/plan' }]; };

// ---------- 页面加载器 ----------
function setPath(obj, keyPath, value) {
    const parts = keyPath.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        if (cur[parts[i]] === undefined || cur[parts[i]] === null) cur[parts[i]] = {};
        cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
}

function loadPage(rel) {
    const abs = path.join(__dirname, '..', rel);
    delete require.cache[require.resolve(abs)];
    let cfg = null;
    global.Page = function (c) { cfg = c; };
    require(abs);
    assert.ok(cfg, 'Page() 未注册：' + rel);
    const inst = {};
    Object.keys(cfg).forEach(function (k) { inst[k] = cfg[k]; });
    inst.data = JSON.parse(JSON.stringify(cfg.data || {}));
    inst.setData = function (patch, cb) {
        Object.keys(patch).forEach(function (k) { setPath(inst.data, k, patch[k]); });
        if (typeof cb === 'function') cb();
    };
    return inst;
}

function tap(dataset, detail) {
    return { currentTarget: { dataset: dataset || {} }, detail: detail || {} };
}

const results = [];
function step(name, fn) {
    try {
        fn();
        results.push({ name: name, ok: true });
        console.log('PASS  ' + name);
    } catch (e) {
        results.push({ name: name, ok: false, err: e.message });
        console.log('FAIL  ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e));
    }
}

const store = require('../utils/store.js');
const { parseMessage } = require('../utils/parser.js');
const planner = require('../utils/planner.js');

const TODAY = '2026-12-26';
const WANG_MSG = '班主任-王老师 1️⃣自主复习第一和第二单元的生字词，可以抄写也可以挑选部分易错字进行听写 2️⃣大声朗读第一第二单元的知识点总结 3️⃣自行打印以上看拼音写字词的情境练习，并督促孩子完成 4️⃣下周一进行节目彩排，周二上午表演，大家再复习复习动作和稿子 @所有人';

// 用固定“今天”构造草稿（不依赖运行机器的真实日期）
function makeDraft() {
    const now = { date: TODAY, minutes: 16 * 60 + 20 };
    const state = store.load();
    const parsed = parseMessage(WANG_MSG, { today: TODAY });
    const draft = planner.createDraft(parsed, now, state);
    return draft;
}

// 每个确认页用例都用一份全新草稿（清除状态与草稿后重存）
function resetDraft() {
    delete storage.wb_state_v1;
    delete storage.wb_draft_v1;
    store.saveDraft(makeDraft());
}

step('确认页：构建视图（3 学习项 + 1 家长准备 + 2 提醒 + 7 步，全部排进任务列表、无日期选择）', function () {
    const state = store.load();
    state.contentSign = { chars: false, writeChars: false, charsAt: '', writeCharsAt: '' };
    store.save(state);
    const draft = makeDraft();
    store.saveDraft(draft);
    const page = loadPage('pages/parent/confirm/confirm.js');
    page.onLoad({});
    assert.strictEqual(page.data.hasDraft, true);
    assert.strictEqual(page.data.studyItems.length, 3);
    assert.strictEqual(page.data.prepItems.length, 1);
    assert.strictEqual(page.data.reminders.length, 2);
    // 7 步 = 抄写 4 + 朗读 2 + 打印 1，全部排进任务列表（不按天拆分）
    assert.strictEqual(page.data.steps.length, 7);
    page.data.steps.forEach(function (s) {
        assert.strictEqual(s.dateValue, undefined, '步骤不再带可改日期的日期值');
        assert.strictEqual(s.dateLabel, undefined, '步骤不再带排期文字');
    });
    assert.strictEqual(page.data.canCommit, true);
    assert.ok(page.data.hasChoice && page.data.choices.length === 2, '应有抄写/听写二选一');
    assert.ok(page.data.removalsText.indexOf('王老师') >= 0);
    assert.strictEqual(page.data.hasOptionalOption, true);
    // 明细里应该有查表数量
    assert.ok(page.data.tables.length >= 1 && page.data.tables[0].rows.length === 3);
    // 摘要提示：不再按天拆分
    assert.strictEqual(page.data.summaryNote, '共 7 步，约 64 分钟，都排进任务列表（不按天拆分）');
    assert.ok(page.data.capacityNote.indexOf('只作参考') >= 0, page.data.capacityNote);
});

step('确认页：切到听写 → 2 步听写（程序播报）；留 4 个词仍 1 步、清空选词才消失并给提示', function () {
    resetDraft();
    const page = loadPage('pages/parent/confirm/confirm.js');
    page.onLoad({});
    assert.ok(page.data.dictInfo, '应有听写选词信息');
    page.switchChoice(tap({ mode: '听写' }));
    assert.strictEqual(page.data.choice, '听写');
    assert.strictEqual(page.data.canCommit, true);
    let dictSteps = page.data.steps.filter(function (s) { return s.verifyLabel === '程序播报'; });
    assert.strictEqual(dictSteps.length, 2);
    assert.ok(dictSteps[0].wordsText.indexOf('程序播报：') === 0, dictSteps[0].wordsText);
    assert.strictEqual(page.data.hasCopyWords, false);

    // 打开选词面板，取消到只剩 4 个词
    page.openDictPanel(tap({ uid: page.data.dictInfo.uid }));
    assert.strictEqual(page.data.wordPanel.show, true);
    assert.strictEqual(page.data.wordPanel.mode, 'dict');
    const checked = page.data.wordPanel.groups[0].words.filter(function (w) { return w.checked; });
    assert.ok(checked.length >= 5);
    const needDrop = checked.length - 4;
    for (let i = 0; i < needDrop; i++) page.toggleWord(tap({ word: checked[i].word, unit: '' }));
    assert.strictEqual(page.data.wordPanel.selectedCount, 4);
    // 词表不限数量：只剩 4 个词也生成 1 步听写（4 个词）
    dictSteps = page.data.steps.filter(function (s) { return s.verifyLabel === '程序播报'; });
    assert.strictEqual(dictSteps.length, 1, '4 个词应生成 1 步听写');
    assert.strictEqual(dictSteps[0].wordsText.split('、').length, 4);
    // 再把剩下 4 个也取消 → 清空选词才不出听写步骤，并给提示
    const rest = page.data.wordPanel.groups[0].words.filter(function (w) { return w.checked; });
    rest.forEach(function (w) { page.toggleWord(tap({ word: w.word, unit: '' })); });
    assert.strictEqual(page.data.wordPanel.selectedCount, 0);
    assert.strictEqual(page.data.steps.filter(function (s) { return s.verifyLabel === '程序播报'; }).length, 0, '清空选词后不生成听写步骤');
    assert.ok(page.data.gapNote.indexOf('至少 1 个') >= 0, page.data.gapNote);

    // 切回抄写
    page.closeWordPanel();
    page.switchChoice(tap({ mode: '抄写' }));
    assert.strictEqual(page.data.choice, '抄写');
    assert.ok(page.data.hasCopyWords);
    assert.strictEqual(page.data.steps.length, 7);
});

step('确认页：打开抄写词面板并换词，步骤跟着重算', function () {
    resetDraft();
    const page = loadPage('pages/parent/confirm/confirm.js');
    page.onLoad({});
    page.openCopyPanel();
    assert.strictEqual(page.data.wordPanel.show, true);
    assert.strictEqual(page.data.wordPanel.mode, 'copy');
    const g = page.data.wordPanel.groups[0];
    const target = g.words[0].word;
    page.toggleWord(tap({ word: target, unit: g.unit }));
    const updated = page.data.wordPanel.groups[0].words[0];
    assert.strictEqual(updated.checked, false);
    // 再点回来
    page.toggleWord(tap({ word: target, unit: g.unit }));
    assert.strictEqual(page.data.wordPanel.groups[0].words[0].checked, true);
    // 词表不限数量：全选后已选远超 12 个，抄写步骤跟着变多
    page.selectAllWords();
    const allCount = page.data.wordPanel.selectedCount;
    assert.ok(allCount > 12, '抄写选词应不限数量，全选后已选 ' + allCount + ' 个');
    page.closeWordPanel();
    assert.strictEqual(page.data.wordPanel.show, false);
    let copySteps = page.data.steps.filter(function (s) { return s.title.indexOf('抄写') === 0; });
    assert.ok(copySteps.length > 6, '全选后抄写步骤应变多：' + copySteps.length);
    assert.ok(copySteps.every(function (s) { return /（\d+ 个，抄 1 遍）$/.test(s.title); }), '每步最多 4 个词一组');
    // 全不选 → 抄写步骤消失并提示
    page.openCopyPanel();
    page.clearAllWords();
    assert.strictEqual(page.data.wordPanel.selectedCount, 0);
    page.closeWordPanel();
    assert.strictEqual(page.data.steps.filter(function (s) { return s.title.indexOf('抄写') === 0; }).length, 0);
    assert.ok(page.data.gapNote.indexOf('至少 1 个') >= 0, page.data.gapNote);
});

step('确认页：无日期选择；移除一步（重算后仍保留改动）+ 只留最小必做', function () {
    resetDraft();
    const page = loadPage('pages/parent/confirm/confirm.js');
    page.onLoad({});
    const before = page.data.steps.length;
    assert.strictEqual(before, 7);
    assert.strictEqual(page.onStepDate, undefined, '确认页不再有改日期方法');
    const first = page.data.steps[0];
    const second = page.data.steps[1];
    page.removeStep(tap({ id: second.id }));
    assert.strictEqual(page.data.steps.length, before - 1);
    // 重算不丢改动：重新载入草稿仍是 6 步（原 7 步移除 1 步）
    const page2 = loadPage('pages/parent/confirm/confirm.js');
    page2.onLoad({});
    assert.strictEqual(page2.data.steps.length, 6, '重新载入后仍是 6 步');
    const keptFirst = page2.data.steps.filter(function (s) { return s.id === first.id; })[0];
    assert.ok(keptFirst, '未移除的步骤保留');
    // 换词触发重算后，已移除的那一步不回来
    page2.openCopyPanel();
    const g = page2.data.wordPanel.groups[1];
    const w0 = g.words[0].word;
    page2.toggleWord(tap({ word: w0, unit: g.unit }));
    page2.toggleWord(tap({ word: w0, unit: g.unit }));
    page2.closeWordPanel();
    assert.strictEqual(page2.data.steps.length, 6, '换词重算后仍为 6 步');
    assert.ok(!page2.data.steps.some(function (s) { return s.id === second.id; }), '移除的步骤不回来');

    // 只留最小必做：抄写每单元 1 组（4 词）+ 朗读只读第 1 单元 + 打印 1 张
    const fullSteps = page2.data.steps.length;
    page2.minimalOnly();
    assert.strictEqual(page2.data.confirmBox.show, true, '「只留最小必做」应先弹页内确认框');
    assert.strictEqual(page2.data.confirmBox.confirmText, '只留必做');
    assert.strictEqual(page2.data.steps.length, fullSteps, '确认前不改动步骤');
    page2.confirmOk();
    assert.strictEqual(page2.data.confirmBox.show, false, '确认后弹层关闭');
    assert.ok(page2.data.steps.length < fullSteps, '最小必做后步骤应减少：' + fullSteps + ' → ' + page2.data.steps.length);
    const readSteps = page2.data.steps.filter(function (x) { return x.title.indexOf('大声读') === 0; });
    assert.strictEqual(readSteps.length, 1, '朗读只留第 1 单元');
    assert.ok(readSteps[0].title.indexOf('第 1 单元') >= 0);
    const printSteps = page2.data.steps.filter(function (x) { return x.needsPrint; });
    assert.strictEqual(printSteps.length, 1, '打印只留 1 张');
});

step('确认页：点「加入计划」→ 写 plans / reminders / teacherTasks，清草稿，跳任务板', function () {
    resetDraft();
    const page = loadPage('pages/parent/confirm/confirm.js');
    page.onLoad({});
    // 全量方案：先切回抄写，并打开「可选准备」
    if (page.data.choice !== '抄写') page.switchChoice(tap({ mode: '抄写' }));
    page.toggleOptional({ detail: { value: true } });
    assert.strictEqual(page.data.includeOptional, true);
    assert.strictEqual(page.data.steps.length, 8, '7 步 + 1 步可选准备');
    assert.ok(page.data.summaryNote.indexOf('共 8 步') >= 0, page.data.summaryNote);
    assert.ok(page.data.summaryNote.indexOf('都排进任务列表') >= 0, page.data.summaryNote);
    page.commit();
    const state = store.load();
    assert.strictEqual(state.plans.length, 4, '3 学习 plan + 1 可选准备 plan');
    assert.strictEqual(state.reminders.length, 2);
    assert.strictEqual(state.teacherTasks.length, 1);
    assert.strictEqual(state.parseLogs.length, 1);
    assert.strictEqual(store.loadDraft(), null);
    assert.strictEqual(calls.nav[calls.nav.length - 1], 'reLaunch /pages/parent/board/board?added=1');
});

step('任务板：按任务列出全部步骤（无日期选择）、added 提示、只清原话、移除步骤、删整条', function () {
    const page = loadPage('pages/parent/board/board.js');
    page.onLoad({ added: '1' });
    page.onShow();
    assert.strictEqual(page.data.added, true);
    // 8 步 = 3 个学习任务（4 + 2 + 1 步）+ 1 个可选准备任务（1 步），按任务列出、不按天分
    assert.strictEqual(page.data.totalSteps, 8);
    assert.strictEqual(page.data.doneSteps, 0);
    assert.strictEqual(page.data.tasks.length, 4);
    assert.strictEqual(page.data.tasks[0].steps.length, 4, '第 1 个任务（抄写）4 步');
    assert.strictEqual(page.data.tasks[1].steps.length, 2, '朗读 2 步');
    assert.strictEqual(page.data.tasks[2].steps.length, 1, '打印 1 步');
    assert.strictEqual(page.data.tasks[3].steps.length, 1, '可选准备 1 步');
    assert.strictEqual(page.data.tasks[3].steps[0].isOptional, true, '可选准备也在任务列表里');
    assert.strictEqual(page.data.tasks[0].steps[0].seq, 1);
    assert.strictEqual(page.data.tasks[0].steps[0].dateValue, undefined, '步骤不再带日期值');
    assert.strictEqual(page.data.days, undefined, '不再按 7 天分组');
    assert.strictEqual(page.onDate, undefined, '任务板不再有改日期方法');
    assert.strictEqual(page.data.hasTeacherTasks, true);
    const rawBefore = page.data.teacherTasks[0].excerpt;
    assert.ok(rawBefore.indexOf('王老师') >= 0, '记录应保留老师原话摘录');

    // 只清原话：步骤保留
    page.clearRaw(tap({ id: page.data.teacherTasks[0].id }));
    assert.strictEqual(page.data.confirmBox.show, true, '清原话应先弹页内确认框');
    assert.strictEqual(store.load().teacherTasks[0].raw_text.length > 0, true, '确认前不改动原文');
    page.confirmOk();
    assert.strictEqual(page.data.confirmBox.show, false);
    const state1 = store.load();
    assert.strictEqual(state1.teacherTasks[0].raw_text, '');
    assert.strictEqual(state1.plans.length, 4);

    // 移除这一步：先取消一次（应保持不变），再确认
    const stepId = page.data.tasks[0].steps[0].id;
    const planId = page.data.tasks[0].id;
    const beforeSteps = state1.plans.reduce(function (a, p) { return a + p.steps.length; }, 0);
    page.removeStep(tap({ id: stepId, plan: planId }));
    assert.strictEqual(page.data.confirmBox.show, true, '移除步骤应先弹页内确认框');
    page.confirmCancel();
    assert.strictEqual(page.data.confirmBox.show, false);
    assert.strictEqual(store.load().plans.reduce(function (a, p) { return a + p.steps.length; }, 0), beforeSteps, '取消后步骤不变');
    page.removeStep(tap({ id: stepId, plan: planId }));
    page.confirmOk();
    const state2 = store.load();
    const afterSteps = state2.plans.reduce(function (a, p) { return a + p.steps.length; }, 0);
    assert.strictEqual(afterSteps, beforeSteps - 1);

    // 删除整条老师任务：计划、提醒、记录一起清
    page.deleteTeacherTask(tap({ id: state2.teacherTasks[0].id }));
    assert.strictEqual(page.data.confirmBox.show, true);
    page.confirmOk();
    const state3 = store.load();
    assert.strictEqual(state3.plans.length, 0);
    assert.strictEqual(state3.reminders.length, 0);
    assert.strictEqual(state3.teacherTasks.length, 0);
});

step('计划页：点「删除」→ 弹页内确认框 → 确认后任务消失（修复「按下没反应」）', function () {
    delete storage.wb_state_v1;
    delete storage.wb_draft_v1;
    const page = loadPage('pages/parent/plan/plan.js');
    page.onShow();
    page.addCustom(tap({ subject: '数学' }));
    page.addCustom(tap({ subject: '数学' }));
    assert.strictEqual(page.data.items.length, 2);
    assert.strictEqual(page.data.hasItems, true);
    const targetId = page.data.items[1].id;
    const keepId = page.data.items[0].id;

    // 点删除：应弹出页内确认框，任务暂时还在
    page.removeItem(tap({ id: targetId }));
    assert.strictEqual(page.data.confirmBox.show, true, '点删除应按出页内确认框（之前 wx.showModal 在预览里不出现，像没反应）');
    assert.strictEqual(page.data.confirmBox.confirmText, '删掉');
    assert.strictEqual(page.data.confirmBox.tone, 'danger');
    assert.strictEqual(store.load().plans.length, 2, '确认前不删');
    assert.strictEqual(page.data.items.length, 2, '确认前列表不变');

    // 点「先留着」：弹层关闭，任务保留
    page.confirmCancel();
    assert.strictEqual(page.data.confirmBox.show, false);
    assert.strictEqual(store.load().plans.length, 2, '取消后不删');

    // 再点删除 → 点「删掉」：任务从存储和当前列表里一起消失
    page.removeItem(tap({ id: targetId }));
    assert.strictEqual(page.data.confirmBox.show, true);
    page.confirmOk();
    assert.strictEqual(page.data.confirmBox.show, false, '确认后弹层关闭');
    const st = store.load();
    assert.strictEqual(st.plans.length, 1, '确认后删掉 1 条');
    assert.strictEqual(st.plans[0].id, keepId);
    assert.strictEqual(page.data.items.length, 1, '列表同步刷新');
    assert.strictEqual(page.data.items[0].id, keepId);
    assert.ok(calls.toast.indexOf('已删掉这个任务') >= 0, '删除后应有提示');

    // 删到没有任务时回到空态
    page.removeItem(tap({ id: keepId }));
    page.confirmOk();
    assert.strictEqual(page.data.items.length, 0);
    assert.strictEqual(page.data.hasItems, false);

    // 清掉，避免影响后面的用例
    delete storage.wb_state_v1;
    delete storage.wb_draft_v1;
});

step('内容页：数量展示 + 识字表签字 / 撤回 + 写字表签字', function () {
    const page = loadPage('pages/parent/content/content.js');
    page.onShow();
    assert.strictEqual(page.data.totals.total, 1165);
    assert.strictEqual(page.data.totals.signed, 433);
    assert.strictEqual(page.data.totals.needs_parent, 732);
    assert.strictEqual(page.data.units.length, 8);
    assert.strictEqual(page.data.cards.length, 4);
    assert.ok(page.data.ledgerRows.length > 30);
    assert.strictEqual(page.data.needCount, 3, '识字表 2 类 + 写字表 1 类待签');

    page.signTable(tap({ kind: 'chars' }));
    assert.strictEqual(page.data.confirmBox.show, true, '签字应先弹页内确认框');
    assert.strictEqual(page.data.confirmBox.confirmText, '确认签字');
    assert.strictEqual(store.load().contentSign.chars, false, '确认前不签字');
    page.confirmOk();
    assert.strictEqual(page.data.confirmBox.show, false);
    let st = store.load();
    assert.strictEqual(st.contentSign.chars, true);
    assert.ok(st.contentSign.charsAt > 0);
    assert.strictEqual(page.data.cards[0].signed, true);

    page.signTable(tap({ kind: 'writeChars' }));
    page.confirmOk();
    st = store.load();
    assert.strictEqual(st.contentSign.writeChars, true);

    page.revokeTable(tap({ kind: 'chars' }));
    assert.strictEqual(page.data.confirmBox.show, true);
    assert.strictEqual(page.data.confirmBox.confirmText, '撤回');
    page.confirmOk();
    st = store.load();
    assert.strictEqual(st.contentSign.chars, false);
    assert.strictEqual(st.contentSign.charsAt, null);
    assert.strictEqual(page.data.cards[0].signed, false);
});

step('工具页：改档案、改口令、导出、清空', function () {
    const page = loadPage('pages/parent/tools/tools.js');
    page.onShow();
    assert.strictEqual(page.data.scenes.length, 8);
    assert.strictEqual(page.data.dailyLimit, 60);

    page.changeProfile(tap({ key: 'dailyLimit', delta: 1 }));
    assert.strictEqual(store.load().profile.dailyLimit, 70);
    page.changeProfile(tap({ key: 'weekendLimit', delta: -1 }));
    assert.strictEqual(store.load().profile.weekendLimit, 80);
    page.toggleSlow({ detail: { value: false } });
    assert.strictEqual(store.load().profile.slowWriting, false);
    page.toggleEnglishZero({ detail: { value: false } });
    assert.strictEqual(store.load().profile.englishZero, false);
    page.saveNickname({ detail: { value: ' 小宇 ' } });
    assert.strictEqual(store.load().profile.nickname, '小宇');

    page.toggleScene(tap({ key: 'angry' }));
    assert.strictEqual(page.data.openScene, 'angry');
    page.toggleScene(tap({ key: 'angry' }));
    assert.strictEqual(page.data.openScene, '');

    // 口令：两次不一致 → 报错；一致 → 保存
    page.openPinPanel();
    page.onNewPin({ detail: { value: '12a3' } });
    assert.strictEqual(page.data.pinPanel.newPin, '123', '只留数字');
    page.onNewPin({ detail: { value: '1234' } });
    page.onConfirmPin({ detail: { value: '1243' } });
    page.submitPin();
    assert.ok(page.data.pinPanel.err.indexOf('不一样') >= 0);
    page.onConfirmPin({ detail: { value: '1234' } });
    page.submitPin();
    assert.strictEqual(store.load().pin, '1234');
    assert.strictEqual(page.data.pinPanel.show, false);

    // 导出
    page.exportData();
    assert.strictEqual(calls.clipboard.length, 1);
    const payload = JSON.parse(calls.clipboard[0]);
    assert.strictEqual(payload.app, 'xiaobu-planet');
    assert.ok(payload.state && payload.state.pin === '1234');

    // 清空（两步页内确认）
    page.resetAll();
    assert.strictEqual(page.data.confirmBox.show, true, '清空应弹第一次确认');
    assert.strictEqual(page.data.confirmBox.confirmText, '继续');
    page.confirmOk();
    assert.strictEqual(page.data.confirmBox.show, true, '清空应弹第二次确认');
    assert.strictEqual(page.data.confirmBox.confirmText, '清空');
    assert.ok(storage.wb_state_v1, '二次确认前数据还在');
    page.confirmOk();
    assert.ok(!storage.wb_state_v1 && !storage.wb_draft_v1);
    assert.strictEqual(calls.nav[calls.nav.length - 1], 'reLaunch /pages/index/index');
});

step('页内确认框 ui.ask / ok / cancel 基础行为', function () {
    const ui = require('../utils/ui.js');
    const page = {
        data: {},
        setData: function (patch) {
            Object.keys(patch).forEach(function (k) { page.data[k] = patch[k]; });
        },
    };
    let okCount = 0;
    let cancelCount = 0;
    ui.ask(page, { title: 'T', content: 'C', confirmText: '确定', cancelText: '先不' }, function () { okCount += 1; }, function () { cancelCount += 1; });
    assert.strictEqual(page.data.confirmBox.show, true);
    assert.strictEqual(page.data.confirmBox.tone, 'danger');
    ui.cancel(page);
    assert.strictEqual(page.data.confirmBox.show, false);
    assert.strictEqual(okCount, 0);
    assert.strictEqual(cancelCount, 1);
    // 取消后再点确认不应再触发之前的回调
    ui.ok(page);
    assert.strictEqual(okCount, 0);
    // 连点两次确认只执行一次回调
    ui.ask(page, { title: 'T2', content: 'C2', tone: 'primary' }, function () { okCount += 1; });
    assert.strictEqual(page.data.confirmBox.tone, 'primary');
    ui.ok(page);
    ui.ok(page);
    assert.strictEqual(okCount, 1);
});

const passed = results.filter(function (r) { return r.ok; }).length;
console.log('\n' + passed + '/' + results.length + ' 通过');
if (calls.modal.length) {
    console.log('FAIL  页面仍在调用 wx.showModal（应改用 ui.ask 页内确认框）：' + calls.modal.join(' | '));
    process.exit(1);
}
if (passed !== results.length) process.exit(1);
