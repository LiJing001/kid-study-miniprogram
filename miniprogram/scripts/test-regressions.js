// 回归测试（2026-12-26 测试轮发现的缺陷）：Node 模拟 wx + 可控 InnerAudioContext，不依赖微信开发者工具
// 覆盖：清空全部数据连草稿一起清（store.DRAFT_KEY）/ 老师原话超 7 天在稳态下也真正写盘清除 /
//      只有日程提醒的消息可加入计划（只加提醒、不生成步骤）/ 听写读完后或播报失败后「休息 → 先停一下 → 继续做」不卡死 /
//      专注段连点两次完成不重复发星 / 回来弹框未选时不偷偷计时且「先停一下」停表 /
//      已完成步骤不再占「今天已排」额度（计划页 / 确认页容量）
// 用法：node miniprogram/scripts/test-regressions.js
const assert = require('assert');
const path = require('path');

// ---------- wx 模拟 ----------
const storage = {};
const calls = { toast: [], nav: [], clipboard: [] };
const audio = { created: [] };

function makeAudio() {
    const ctx = {
        src: '', volume: 0, obeyMuteSwitch: true, autoplay: true,
        playCount: 0, stopped: 0, destroyed: 0, ended: [], errors: [],
        play: function () { this.playCount += 1; },
        stop: function () { this.stopped += 1; },
        destroy: function () { this.destroyed += 1; },
        onEnded: function (fn) { this.ended.push(fn); },
        onError: function (fn) { this.errors.push(fn); },
    };
    audio.created.push(ctx);
    return ctx;
}

global.wx = {
    getStorageSync: function (k) { return storage[k] === undefined ? '' : storage[k]; },
    setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
    removeStorageSync: function (k) { delete storage[k]; },
    showToast: function (o) { calls.toast.push(o.title || ''); },
    navigateBack: function () { calls.nav.push('navigateBack'); },
    navigateTo: function (o) { calls.nav.push('navigateTo ' + o.url); },
    reLaunch: function (o) { calls.nav.push('reLaunch ' + o.url); },
    setClipboardData: function (o) { calls.clipboard.push(o.data); if (typeof o.success === 'function') o.success(); },
    createInnerAudioContext: function () { return makeAudio(); },
    setInnerAudioOption: function () {},
};
global.getCurrentPages = function () { return [{ route: 'pages/child/today/today' }, { route: 'pages/child/homework/homework' }]; };

const store = require('../utils/store.js');
const dateUtil = require('../utils/date.js');
const planner = require('../utils/planner.js');
const parser = require('../utils/parser.js');
const voice = require('../utils/voice.js');

const TODAY = dateUtil.nowParts().date;
const WANG_MSG = '班主任-王老师 1️⃣自主复习第一和第二单元的生字词，可以抄写也可以挑选部分易错字进行听写 2️⃣大声朗读第一第二单元的知识点总结 3️⃣自行打印以上看拼音写字词的情境练习，并督促孩子完成 4️⃣下周一进行节目彩排，周二上午表演，大家再复习复习动作和稿子 @所有人';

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

function loadPage(rel, options) {
    const abs = path.join(__dirname, '..', rel);
    delete require.cache[require.resolve(abs)];
    let cfg = null;
    global.Page = function (c) { cfg = c; };
    require(abs);
    const inst = {};
    Object.keys(cfg).forEach(function (k) { inst[k] = cfg[k]; });
    inst.data = JSON.parse(JSON.stringify(cfg.data || {}));
    inst.setData = function (patch) {
        Object.keys(patch).forEach(function (k) { setPath(inst.data, k, patch[k]); });
    };
    if (inst.onLoad) inst.onLoad(options || {});
    if (inst.onShow) inst.onShow();
    return inst;
}

function tap(dataset, detail) {
    return { currentTarget: { dataset: dataset || {} }, detail: detail || {} };
}

function cleanup(page) {
    ['feedbackTimer', 'timer', 'dictTimer', 'breathTimer', 'thingsTimer', 'ticker', 'reviewTimer'].forEach(function (k) {
        if (page[k]) {
            clearTimeout(page[k]);
            clearInterval(page[k]);
            page[k] = null;
        }
    });
    if (typeof page.stopTimer === 'function') page.stopTimer();
    if (typeof page.stopClip === 'function') page.stopClip();
    voice.stop();
}

function reset() {
    Object.keys(storage).forEach(function (k) { delete storage[k]; });
    calls.toast.length = 0;
    calls.nav.length = 0;
    audio.created.length = 0;
}

function seedState(extra) {
    reset();
    const st = store.defaultState();
    Object.assign(st, extra || {});
    store.save(st);
    return st;
}

function lastAudio() { return audio.created[audio.created.length - 1]; }
function fireEnded() {
    const c = lastAudio();
    assert.ok(c && c.ended.length, '没有正在播放的音频可以结束');
    c.ended.slice().forEach(function (fn) { fn(); });
}
function fireError() {
    const c = lastAudio();
    assert.ok(c && c.errors.length, '没有正在播放的音频可以报错');
    c.errors.slice().forEach(function (fn) { fn({ errMsg: 'play error' }); });
}

const results = [];
function step(name, fn) {
    try {
        fn();
        results.push({ name: name, ok: true });
        console.log('PASS  ' + name);
    } catch (e) {
        results.push({ name: name, ok: false, err: e.message });
        console.log('FAIL  ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n      ') : e));
    }
}

// ==================== 一、清空全部数据 ====================

step('清空全部数据：草稿（store.DRAFT_KEY）也一起清掉，不再残留老师原话', function () {
    seedState({ pin: '1234', stars: 2 });
    store.saveDraft({ raw: '老师原话草稿', text: '老师原话', items: [{ uid: 'it1', title_child: '复习字词' }] });
    assert.strictEqual(store.DRAFT_KEY, 'wb_draft_v1', 'store 应导出 DRAFT_KEY');
    const page = loadPage('pages/parent/tools/tools.js');
    page.resetAll();
    assert.strictEqual(page.data.confirmBox.show, true, '第一次确认');
    page.confirmOk();
    assert.strictEqual(page.data.confirmBox.show, true, '第二次确认');
    page.confirmOk();
    assert.ok(!storage.wb_state_v1, '状态已清');
    assert.ok(!storage.wb_draft_v1, '草稿也应一起清掉（之前 removeStorageSync(undefined) 没清掉草稿）');
    assert.strictEqual(store.loadDraft(), null);
    cleanup(page);
});

// ==================== 二、老师原话 7 天清除 ====================

step('store.cleanupTeacherTasks：返回清掉的条数；超 7 天清掉、第 7 天保留', function () {
    const st = store.defaultState();
    st.teacherTasks = [
        { id: 'a', created_at: dateUtil.addDays(TODAY, -7) + 'T08:00:00.000Z', raw_text: '第 7 天' },
        { id: 'b', created_at: dateUtil.addDays(TODAY, -8) + 'T08:00:00.000Z', raw_text: '第 8 天' },
        { id: 'c', raw_text: '没有时间（旧数据）' },
    ];
    const removed = store.cleanupTeacherTasks(st, TODAY);
    assert.strictEqual(removed, 1);
    assert.deepStrictEqual(st.teacherTasks.map(function (t) { return t.id; }), ['a', 'c']);
});

step('老师原话超 7 天：步骤本来就在今天（moved=0）时，各页 onShow 也会真正写盘清除', function () {
    function oldTask(ageDays) {
        return {
            id: 'tt_old',
            raw_text: '过期老师原话：请家长打印资料',
            items: [{ raw_quote: '过期老师原话' }],
            created_at: new Date(Date.now() - ageDays * 86400000).toISOString(),
            steps_count: 1,
        };
    }
    function seedWithTeacherTask(ageDays) {
        const st = seedState();
        st.teacherTasks = [oldTask(ageDays)];
        st.plans = [{
            id: 'p1', subject: '语文', source: 'teacher', teacher_task_id: 'tt_old', title: '旧任务',
            steps: [{ id: 's1', seq: 1, title_child: '旧步骤', est_min: 5, status: 'pending', scheduled_date: TODAY, suggested_date: TODAY }],
        }];
        store.save(st);
    }
    ['pages/child/today/today.js', 'pages/parent/plan/plan.js', 'pages/parent/board/board.js', 'pages/parent/overview/overview.js'].forEach(function (rel) {
        seedWithTeacherTask(10);
        const page = loadPage(rel);
        assert.strictEqual(store.load().teacherTasks.length, 0, rel + '：过期原话应已从本机存储删掉');
        cleanup(page);
        // 没过期的不该被清
        seedWithTeacherTask(3);
        const page2 = loadPage(rel);
        assert.strictEqual(store.load().teacherTasks.length, 1, rel + '：3 天前的原话应保留');
        cleanup(page2);
    });
});

// ==================== 三、只有日程提醒的消息 ====================

step('只有日程提醒的老师消息：可以加入计划，只写提醒/不生成步骤，草稿清掉并提示', function () {
    seedState();
    const p = parser.parseMessage('下周一进行节目彩排，周二上午表演', { today: TODAY });
    assert.ok(p.items.length === 2 && p.items.every(function (it) { return it.item_kind === 'event'; }));
    const draft = planner.createDraft(p, { date: TODAY, minutes: 16 * 60 }, store.load());
    store.saveDraft(draft);
    const page = loadPage('pages/parent/confirm/confirm.js');
    assert.strictEqual(page.data.steps.length, 0);
    assert.strictEqual(page.data.hasReminders, true);
    assert.strictEqual(page.data.canCommit, true, '只有日程提醒也应允许加入');
    assert.ok(page.data.gapNote.indexOf('只有日程提醒') >= 0, page.data.gapNote);
    page.commit();
    const st = store.load();
    assert.strictEqual(st.plans.length, 0, '不生成学习步骤');
    assert.strictEqual(st.reminders.length, 2, '2 条日程提醒写入');
    assert.strictEqual(st.reminders[0].title, '节目彩排');
    assert.strictEqual(st.reminders[0].status, 'active');
    assert.strictEqual(store.loadDraft(), null, '草稿清掉');
    assert.ok(calls.toast.indexOf('已加入日程提醒') >= 0);
    assert.strictEqual(calls.nav[calls.nav.length - 1], 'reLaunch /pages/parent/plan/plan', '回到计划页可以看到提醒');
    cleanup(page);
});

step('正常有步骤的消息：加入按钮/流程不受影响（仍跳任务板、写 plans）', function () {
    seedState();
    const p = parser.parseMessage(WANG_MSG, { today: TODAY });
    const draft = planner.createDraft(p, { date: TODAY, minutes: 16 * 60 }, store.load());
    store.saveDraft(draft);
    const page = loadPage('pages/parent/confirm/confirm.js');
    assert.strictEqual(page.data.canCommit, true);
    assert.ok(page.data.steps.length >= 5);
    page.commit();
    const st = store.load();
    assert.ok(st.plans.length >= 3);
    assert.strictEqual(st.reminders.length, 2);
    assert.strictEqual(calls.nav[calls.nav.length - 1], 'reLaunch /pages/parent/board/board?added=1');
    cleanup(page);
});

// ==================== 四、写作业：听写暂停 / 继续 ====================

const DICT_WORDS = ['妈妈', '他们'];

function seedDictTask(words) {
    seedState();
    const st = store.load();
    st.plans = [{
        id: 'p1', title: '语文 · 听写', source: 'teacher', subject: '语文', steps: [{
            id: 's1', seq: 1, title_child: '听写 第 1 组（' + words.length + ' 个）', est_min: 6, guide: '',
            verify_mode: 'program_read', task_kind: 'dictation', words: words.slice(),
            scheduled_date: TODAY, status: 'pending',
        }],
    }];
    store.save(st);
}

// 把当前听写步骤的全部词听完（调用时在 stage='first' 且当前词第一遍已开始播）
function readAllWords(page) {
    let guard = 0;
    while (page.data.dict.stage !== 'done' && guard++ < 10) {
        assert.strictEqual(page.data.dict.stage, 'first', '应处于读第一遍阶段（实际 ' + page.data.dict.stage + '）');
        fireEnded();   // 第一遍读完 → 开始写
        for (let i = 0; i < 20; i++) page.tickDict();
        assert.strictEqual(page.data.dict.stage, 'again');
        fireEnded();   // 提示音「再听一遍」
        fireEnded();   // 第二遍读完
        assert.strictEqual(page.data.dict.stage, 'write2');
        for (let i = 0; i < 18; i++) page.tickDict();
    }
    assert.strictEqual(page.data.dict.stage, 'done');
}

step('听写全部读完后：到点 → 休息一下 → 这一步先停一下 →「继续做」恢复并可以点「我做好了」（不再卡死）', function () {
    seedDictTask(DICT_WORDS);
    const page = loadPage('pages/child/homework/homework.js', { itemId: 'p1' });
    page.startDictation();
    fireEnded();   // 开始鼓励 → 读第一个词
    readAllWords(page);
    assert.strictEqual(page.data.mode, 'work');
    // 到点
    page.elapsed = page.targetSec - 1;
    page.tick();
    assert.strictEqual(page.data.askedMore, true);
    page.restNow();
    assert.strictEqual(page.data.resting, true);
    // 休息卡里点「这一步先停一下」
    page.pauseStep();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(page.data.resting, false);
    assert.strictEqual(page.data.dict.stage, 'done');
    // 「继续做」卡片条件：paused && (!isDictation || stage 为 done / broken)
    const showPauseCard = page.data.paused && (!page.data.isDictation || page.data.dict.stage === 'done' || page.data.dict.stage === 'broken');
    assert.strictEqual(showPauseCard, true, '应出现「继续做」卡片');
    // 继续做：恢复计时，不重播
    page.resumeStep();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(page.running, true, '继续后计时恢复');
    assert.strictEqual(page.data.dict.stage, 'done', '只恢复计时，不重播读词');
    const playedBefore = audio.created.length;
    page.doneStep();
    assert.strictEqual(page.data.mode, 'feedback', '可以正常点「我做好了」');
    assert.strictEqual(store.load().plans[0].steps[0].status, 'done');
    assert.ok(audio.created.length >= playedBefore);
    cleanup(page);
});

step('播报失败退回家长读词后：休息 → 这一步先停一下 →「继续做」可恢复（不再卡死）', function () {
    seedDictTask(DICT_WORDS);
    const page = loadPage('pages/child/homework/homework.js', { itemId: 'p1' });
    page.startDictation();
    fireError();   // 开始鼓励失败 → 仍接着读第一个词
    assert.strictEqual(page.data.dict.stage, 'first');
    fireError();   // 词音频失败 → 退回家长读词
    assert.strictEqual(page.data.dict.stage, 'broken');
    assert.strictEqual(page.data.needsParent, true);
    page.elapsed = page.targetSec - 1;
    page.tick();
    assert.strictEqual(page.data.askedMore, true);
    page.restNow();
    page.pauseStep();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(page.data.resting, false);
    assert.strictEqual(page.data.dict.stage, 'broken');
    const showPauseCard = page.data.paused && (!page.data.isDictation || page.data.dict.stage === 'done' || page.data.dict.stage === 'broken');
    assert.strictEqual(showPauseCard, true, '播报失败 + 暂停 也应出现「继续做」');
    page.resumeStep();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(page.running, true);
    assert.strictEqual(page.data.dict.stage, 'broken');
    assert.strictEqual(page.data.needsParent, true, '仍保留家长读词卡');
    // 家长读词后可正常完成
    page.doneStep();
    assert.strictEqual(page.data.mode, 'feedback');
    cleanup(page);
});

step('听写进行中暂停（stage=paused）：仍然走「继续听写」从当前词接着听，不受修复影响', function () {
    seedDictTask(DICT_WORDS);
    const page = loadPage('pages/child/homework/homework.js', { itemId: 'p1' });
    page.startDictation();
    fireEnded();   // 读第一个词
    page.pauseStep();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(page.data.dict.stage, 'paused');
    assert.strictEqual(page.data.dict.btnText, '继续听写');
    page.resumeStep();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(page.data.dict.stage, 'first', '从当前词第一遍接着听');
    assert.strictEqual(page.running, true);
    cleanup(page);
});

// ==================== 五、专注段 ====================

step('专注段：连点两次「这一段完成了」只发 1 颗星、只记 1 条记录；「再来一段」后仍可正常完成', function () {
    seedState();
    const page = loadPage('pages/child/focus/focus.js');
    page.selectMin(tap({ min: 10 }));
    page.start();
    page.stopTimer();
    for (let i = 0; i < 600; i++) page.tick();
    assert.strictEqual(page.data.mode, 'timeup');
    page.finish();
    page.finish();   // 双击
    let st = store.load();
    assert.strictEqual(st.stars, 1, '只发 1 颗星');
    assert.strictEqual(st.sessions.length, 1, '只记 1 条记录');
    // 再来一段
    page.reset();
    assert.strictEqual(page.data.mode, 'setup');
    page.start();
    page.stopTimer();
    for (let i = 0; i < 600; i++) page.tick();
    page.finish();
    st = store.load();
    assert.strictEqual(st.stars, 2);
    assert.strictEqual(st.sessions.length, 2);
    cleanup(page);
});

step('专注段：「回来啦」弹框还没选时又切后台返回，不偷偷开始计时；选「先停一下」后计时停止', function () {
    seedState();
    const page = loadPage('pages/child/focus/focus.js');
    page.start();
    page.stopTimer();
    page.onHide();
    page.hideAt = Date.now() - 61000;
    page.onShow();
    assert.strictEqual(page.data.confirmBox.show, true, '超过 1 分钟回来先问');
    assert.strictEqual(page.running, false);
    // 弹框还开着，又快速切了一次后台再回来
    page.onHide();
    page.onShow();
    assert.strictEqual(page.data.confirmBox.show, true, '弹框仍在等选择');
    assert.strictEqual(page.running, false, '不应偷偷开始计时');
    // 选「先停一下」
    page.confirmCancel();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(page.running, false, '暂停后计时必须停住');
    assert.strictEqual(page.timer, null);
    assert.strictEqual(page.data.confirmBox.show, false);
    // 选「继续」照常恢复
    page.resume();
    assert.strictEqual(page.running, true);
    page.stopTimer();
    page.onHide();
    page.hideAt = Date.now() - 61000;
    page.onShow();
    page.confirmOk();
    assert.strictEqual(page.running, true, '选「继续」恢复计时');
    assert.strictEqual(page.data.paused, false);
    cleanup(page);
});

// ==================== 六、已完成步骤不占「今天已排」额度 ====================

step('计划页：已完成的步骤不计入「今天已排」；加模板不再误弹「排得有点满」', function () {
    const st = seedState();
    const items = planner.templatePlanItems('语文', TODAY);
    items[0].steps[0].status = 'done';
    items[0].steps[0].done_at = Date.now();
    items[0].steps[0].actual_min = 12;
    st.plans = items;
    store.save(st);
    const page = loadPage('pages/parent/plan/plan.js');
    assert.strictEqual(page.data.plannedMin, 0, '已完成的 15 分钟不再占额度');
    assert.strictEqual(page.data.limitMin, 90, '周六上限 90');
    assert.ok(page.data.remainText.indexOf('90') >= 0, page.data.remainText);
    // 加一个 15 分钟模板：直接加入、不弹确认
    page.addCustom(tap({ subject: '数学' }));
    assert.strictEqual(page.data.confirmBox.show, false, '不该误弹「排得有点满」');
    assert.strictEqual(store.load().plans.length, 2);
    assert.strictEqual(page.data.plannedMin, 15, '只有新加的未完成 15 分钟');
    // 再加时把已完成的 15 分钟算回来：现有 15 + 新加 60 = 75 ≤ 90，仍不弹；再加 60 才弹
    page.addTemplate(tap({ key: 'final' }));
    assert.strictEqual(store.load().plans.length, 5);
    page.addTemplate(tap({ key: 'final' }));
    assert.strictEqual(page.data.confirmBox.show, true, '未完成 75 + 60 > 90 才提示');
    page.confirmCancel();
    cleanup(page);
});

step('确认页容量：computeCapacity 的 plannedToday 只算未完成步骤', function () {
    const st = seedState();
    const now = { date: TODAY, minutes: 16 * 60 };
    const items = planner.templatePlanItems('数学', TODAY);
    items[0].steps[0].status = 'done';
    st.plans = items;
    const capDone = planner._internal.computeCapacity(now, st, { items: [] });
    assert.strictEqual(capDone.plannedToday, 0);
    items[0].steps[0].status = 'pending';
    const capPending = planner._internal.computeCapacity(now, st, { items: [] });
    assert.strictEqual(capPending.plannedToday, 15);
    assert.strictEqual(capPending.capacity, capDone.capacity - 15, '未完成步骤会占额度');
});

const passed = results.filter(function (r) { return r.ok; }).length;
console.log('\n' + passed + '/' + results.length + ' 通过');
if (passed !== results.length) process.exit(1);
