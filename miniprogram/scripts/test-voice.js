// 孩子端语音交互测试（Node 模拟 wx + 可控 InnerAudioContext，不依赖微信开发者工具）
// 覆盖：utils/voice.js（播放/顶替/停止/看门狗/报错/无音频能力）
//      写作业页：进入步骤开始鼓励、我做好了、下一步、5/10 分钟鼓励、结束前 1 分钟、到点询问、
//               再 2 分钟、休息、继续、放一放、暂停离开、要家长帮忙、叫家长、听写互斥
//      专注页：进入问时长、选 10/15 分钟、开始/暂停/继续/再来 2 分钟/结束/先停一下
//      冷静角：欢迎、呼吸、挑小事、回去继续还是找爸爸妈妈
//      星星页：星星不够 / 告诉爸爸妈妈
// 用法：node miniprogram/scripts/test-voice.js
const assert = require('assert');
const path = require('path');

// ---------- wx 模拟 ----------
const storage = {};
const calls = { toast: [], nav: [], audioOptions: [] };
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
    createInnerAudioContext: function () { return makeAudio(); },
    setInnerAudioOption: function (o) { calls.audioOptions.push(JSON.parse(JSON.stringify(o || {}))); },
};
global.getCurrentPages = function () { return [{ route: 'pages/child/today/today' }]; };

const store = require('../utils/store.js');
const dateUtil = require('../utils/date.js');
const voice = require('../utils/voice.js');
const voiceAudio = require('../data/voice-audio.js');
const dictAudio = require('../data/dict-audio.js');

const TODAY = dateUtil.nowParts().date;
function V(key) { return voiceAudio.srcFor(key); }
function lastCtx() { return audio.created[audio.created.length - 1]; }
function lastSrc() { const c = lastCtx(); return c ? c.src : ''; }
function resetAudio() { audio.created.length = 0; }
function playedCount(key) {
    const src = V(key);
    return audio.created.filter(function (c) { return c.src === src && c.playCount > 0; }).length;
}
function lastPlayed() {
    for (let i = audio.created.length - 1; i >= 0; i--) {
        if (audio.created[i].playCount > 0) return audio.created[i].src;
    }
    return '';
}
function fireEnded() {
    const c = lastCtx();
    assert.ok(c && c.ended.length, '没有正在播放的音频可以结束');
    c.ended.slice().forEach(function (fn) { fn(); });
}
function fireError() {
    const c = lastCtx();
    assert.ok(c && c.errors.length, '没有正在播放的音频可以报错');
    c.errors.slice().forEach(function (fn) { fn({ errMsg: 'play error' }); });
}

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

function cleanup(page) {
    ['feedbackTimer', 'timer', 'dictTimer', 'breathTimer', 'thingsTimer'].forEach(function (k) {
        if (page[k]) {
            clearTimeout(page[k]);
            clearInterval(page[k]);
            page[k] = null;
        }
    });
    if (typeof page.stopClip === 'function') page.stopClip();
    voice.stop();
}

function tap(dataset, detail) {
    return { currentTarget: { dataset: dataset || {} }, detail: detail || {} };
}

function seedState(plans) {
    delete storage.wb_state_v1;
    delete storage.wb_draft_v1;
    const state = store.defaultState();
    state.plans = plans || [];
    store.save(state);
    return state;
}

function makeStep(id, seq, title, extra) {
    return Object.assign({
        id: id, seq: seq, title_child: title, est_min: 6, guide: '',
        verify_mode: 'self', task_kind: 'oral', scheduled_date: TODAY, status: 'pending',
    }, extra || {});
}

function homeworkPlan(steps) {
    return [{ id: 'p1', title: '今日作业', source: 'teacher', date: TODAY, steps: steps }];
}

function loadHomework() {
    return loadPage('pages/child/homework/homework.js', { itemId: 'p1' });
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
async function stepAsync(name, fn) {
    try {
        await fn();
        results.push({ name: name, ok: true });
        console.log('PASS  ' + name);
    } catch (e) {
        results.push({ name: name, ok: false, err: e.message });
        console.log('FAIL  ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n      ') : e));
    }
}

// ==================== 一、voice.js 播放器 ====================

step('voice.say：按语音点播 /audio/voice/xxx.mp3，音量 1、关静音开关，播完自动释放', function () {
    resetAudio();
    calls.audioOptions.length = 0;
    assert.strictEqual(voice.say('start_first'), true);
    const c = lastCtx();
    assert.strictEqual(c.src, '/audio/voice/start_first.mp3');
    assert.strictEqual(c.volume, 1);
    assert.strictEqual(c.obeyMuteSwitch, false);
    assert.strictEqual(c.playCount, 1);
    assert.ok(calls.audioOptions.length >= 1, '应通过 wx.setInnerAudioOption 关静音开关');
    assert.strictEqual(calls.audioOptions[0].obeyMuteSwitch, false);
    assert.strictEqual(voice.isPlaying(), true);
    fireEnded();
    assert.ok(c.stopped >= 1 && c.destroyed >= 1, '播完应 stop + destroy 释放');
    assert.strictEqual(voice.isPlaying(), false);
});

step('新语音顶替旧语音：同一时间只说一句', function () {
    resetAudio();
    voice.say('rest');
    const a = lastCtx();
    voice.say('resume_rest');
    const b = lastCtx();
    assert.notStrictEqual(a, b);
    assert.ok(a.stopped >= 1 && a.destroyed >= 1, '旧语音应被停掉并释放');
    assert.strictEqual(b.src, V('resume_rest'));
    assert.strictEqual(b.playCount, 1);
    assert.strictEqual(playedCount('resume_rest'), 1);
    voice.stop();
});

step('voice.stop：停掉当前语音；之后到达的结束/报错事件不再起作用', function () {
    resetAudio();
    voice.say('timeup');
    const c = lastCtx();
    voice.stop();
    assert.ok(c.stopped >= 1 && c.destroyed >= 1);
    assert.strictEqual(voice.isPlaying(), false);
    c.ended.slice().forEach(function (fn) { fn(); });
    c.errors.slice().forEach(function (fn) { fn({ errMsg: 'x' }); });
    assert.strictEqual(voice.isPlaying(), false);
    voice.stop();   // 再停一次也不报错
});

step('未知语音点 / 没有音频能力：静默返回 false，不抛错', function () {
    resetAudio();
    assert.strictEqual(voice.say('no_such_cue'), false);
    assert.strictEqual(audio.created.length, 0);
    const saved = wx.createInnerAudioContext;
    delete wx.createInnerAudioContext;
    try {
        assert.strictEqual(voice.say('rest'), false);
        assert.strictEqual(audio.created.length, 0);
    } finally {
        wx.createInnerAudioContext = saved;
    }
});

step('报错即释放：不占着播放器，下一句照常播', function () {
    resetAudio();
    voice.say('rest');
    const c = lastCtx();
    fireError();
    assert.ok(c.stopped >= 1 && c.destroyed >= 1);
    assert.strictEqual(voice.isPlaying(), false);
    assert.strictEqual(voice.say('calm_back'), true);
    assert.strictEqual(lastSrc(), V('calm_back'));
    voice.stop();
});

step('voice.say onDone：自然播完 / 报错才回调一次；被 stop 或新语音顶替不回调；压根没播出来也不回调', function () {
    resetAudio();
    let n = 0;
    voice.say('rest', { onDone: function () { n += 1; } });
    fireEnded();
    fireEnded();   // 重复事件不应再回调
    assert.strictEqual(n, 1, '播完回调一次');
    voice.say('rest', { onDone: function () { n += 1; } });
    fireError();
    assert.strictEqual(n, 2, '报错也当说完，交给调用方接着走');
    voice.say('rest', { onDone: function () { n += 1; } });
    voice.stop();
    assert.strictEqual(n, 2, '被停掉不回调');
    voice.say('rest', { onDone: function () { n += 1; } });
    voice.say('resume_rest');   // 新语音顶替旧语音
    assert.strictEqual(n, 2, '被新语音顶替不回调');
    voice.stop();
    resetAudio();
    assert.strictEqual(voice.say('no_such_cue', { onDone: function () { n += 1; } }), false);
    assert.strictEqual(n, 2, '压根没播出来不回调，交给调用方降级');
});

// ==================== 二、写作业页 ====================

step('写作业：进入第一步说「开始这一小步」，我做好了说鼓励，下一步接着鼓励，最后一步特别说', function () {
    seedState(homeworkPlan([
        makeStep('s1', 1, '口算 12 题'),
        makeStep('s2', 2, '大声读课文第 1 段'),
        makeStep('s3', 3, '抄写词语 4 个'),
    ]));
    resetAudio();
    const page = loadHomework();
    assert.strictEqual(page.data.mode, 'work');
    assert.deepStrictEqual(audio.created.map(function (c) { return c.src; }), [V('start_first')]);

    page.doneStep();
    assert.strictEqual(page.data.mode, 'feedback');
    assert.strictEqual(lastPlayed(), V('done_step'), '我做好了 → 说「这一小步做好啦」');

    page.nextStep();
    assert.strictEqual(page.data.stepNo, 2);
    assert.strictEqual(lastPlayed(), V('start_next'), '下一步 → 说「接着来…」');

    page.doneStep();
    assert.strictEqual(lastPlayed(), V('done_step'));
    page.nextStep();
    assert.strictEqual(page.data.stepNo, 3);
    assert.strictEqual(lastPlayed(), V('start_last'), '最后一步 → 说「最后一步啦…」');

    page.doneStep();
    page.nextStep();
    assert.strictEqual(page.data.mode, 'summary');
    assert.strictEqual(lastPlayed(), V('summary'), '今日小结 → 说「今天的都做完啦…」');
    cleanup(page);
});

step('写作业：12 分钟的步骤 → 5 分钟鼓励、10 分钟鼓励、结束前 1 分钟鼓励、到点询问各一次；再 2 分钟重新提醒', function () {
    seedState(homeworkPlan([makeStep('s1', 1, '写一张练习卷', { est_min: 12 })]));
    resetAudio();
    const page = loadHomework();
    assert.strictEqual(page.data.stepEst, 12);

    for (let i = 0; i < 299; i++) page.tick();
    assert.strictEqual(playedCount('mid_5'), 0, '没到 5 分钟不提醒');
    page.tick();
    assert.strictEqual(playedCount('mid_5'), 1, '到 5 分钟说一句鼓励');
    assert.strictEqual(lastPlayed(), V('mid_5'));
    for (let i = 0; i < 299; i++) page.tick();
    assert.strictEqual(playedCount('mid_10'), 0);
    page.tick();
    assert.strictEqual(playedCount('mid_10'), 1, '到 10 分钟再说一句（5 分钟提醒不重复）');
    assert.strictEqual(lastPlayed(), V('mid_10'));
    assert.strictEqual(playedCount('mid_5'), 1);

    for (let i = 0; i < 59; i++) page.tick();
    assert.strictEqual(playedCount('nearly_done'), 0);
    page.tick();   // 剩余 60 秒
    assert.strictEqual(playedCount('nearly_done'), 1, '结束前 1 分钟提醒收尾');
    assert.strictEqual(lastPlayed(), V('nearly_done'));
    for (let i = 0; i < 60; i++) page.tick();   // 到点
    assert.strictEqual(page.data.askedMore, true);
    assert.strictEqual(page.running, false, '到点应停下计时，不催');
    assert.strictEqual(playedCount('timeup'), 1);
    assert.strictEqual(lastPlayed(), V('timeup'));

    page.moreTwo();
    assert.strictEqual(page.data.askedMore, false);
    assert.strictEqual(lastPlayed(), V('more_2min'), '点「再 2 分钟」说「再给你两分钟，接着来」');
    for (let i = 0; i < 59; i++) page.tick();
    assert.strictEqual(playedCount('nearly_done'), 1);
    page.tick();
    assert.strictEqual(playedCount('nearly_done'), 2, '延长 2 分钟后再提醒一次收尾');
    for (let i = 0; i < 60; i++) page.tick();
    assert.strictEqual(playedCount('timeup'), 2);
    assert.strictEqual(playedCount('mid_5'), 1);
    assert.strictEqual(playedCount('mid_10'), 1);
    cleanup(page);
});

step('写作业：6 分钟步骤 5 分钟与结束前 1 分钟重合时只说「收个尾」；5 分钟步骤到点只问到点', function () {
    seedState(homeworkPlan([makeStep('s1', 1, '读课文', { est_min: 6 })]));
    resetAudio();
    let page = loadHomework();
    for (let i = 0; i < 300; i++) page.tick();
    assert.strictEqual(playedCount('nearly_done'), 1, '6 分钟步骤：剩 1 分钟先说收尾');
    assert.strictEqual(playedCount('mid_5'), 0, '同一时刻不叠两句');
    assert.strictEqual(lastPlayed(), V('nearly_done'));
    for (let i = 0; i < 60; i++) page.tick();
    assert.strictEqual(page.data.askedMore, true);
    assert.strictEqual(playedCount('timeup'), 1);
    cleanup(page);

    // 5 分钟步骤：剩 1 分钟（第 4 分钟）提醒收尾；到点（第 5 分钟）询问；5 分钟提醒不叠在到点上
    seedState(homeworkPlan([makeStep('s1', 1, '口算 20 题', { est_min: 5 })]));
    resetAudio();
    page = loadHomework();
    for (let i = 0; i < 239; i++) page.tick();
    assert.strictEqual(playedCount('nearly_done'), 0);
    page.tick();
    assert.strictEqual(playedCount('nearly_done'), 1, '第 4 分钟提醒收尾');
    assert.strictEqual(lastPlayed(), V('nearly_done'));
    for (let i = 0; i < 59; i++) page.tick();
    assert.strictEqual(playedCount('mid_5'), 0);
    page.tick();
    assert.strictEqual(page.data.askedMore, true);
    assert.strictEqual(playedCount('timeup'), 1);
    assert.strictEqual(playedCount('mid_5'), 0, '5 分钟提醒不叠在到点上');
    assert.strictEqual(playedCount('nearly_done'), 1);
    cleanup(page);
});

step('写作业：休息 / 回来接着做 / 放一放换一步 / 先停一下 / 开始听写各有语音回应', function () {
    seedState(homeworkPlan([
        makeStep('s1', 1, '口算 12 题'),
        makeStep('s2', 2, '大声读课文'),
        makeStep('s3', 3, '抄写词语'),
    ]));
    resetAudio();
    let page = loadHomework();
    page.restNow();
    assert.strictEqual(page.data.resting, true);
    assert.strictEqual(lastPlayed(), V('rest'), '休息一下 → 说「休息一下，喝口水…」');
    page.resumeFromRest();
    assert.strictEqual(page.data.resting, false);
    assert.strictEqual(lastPlayed(), V('resume_rest'), '回来了接着做 → 说「回来啦，我们接着来」');

    const skipBefore = audio.created.length;
    page.skipStep();
    assert.strictEqual(page.data.stepNo, 2, '放一放后换到下一步');
    assert.strictEqual(audio.created.length, skipBefore + 1, '只多说一句（新一步不重复报开始）');
    assert.strictEqual(lastPlayed(), V('skip_step'), '这一步先放一放 → 说「这一步先放一放，换一个来做」');
    cleanup(page);

    // 暂停一下：说「先停一下也可以，进度给你留着」，停在当前页不跳走；继续做再说「回来啦」
    seedState(homeworkPlan([makeStep('s1', 1, '口算 12 题')]));
    resetAudio();
    calls.nav.length = 0;
    page = loadHomework();
    page.pauseStep();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(page.data.mode, 'work', '暂停后留在写作业页');
    assert.strictEqual(lastPlayed(), V('pause_leave'));
    assert.deepStrictEqual(calls.nav, [], '暂停不跳转、不返回');
    page.resumeStep();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(lastPlayed(), V('resume_rest'), '继续做 → 说「回来啦，我们接着来」');
    cleanup(page);
});

step('写作业：要家长看的步骤先说「请爸爸妈妈来帮个忙」，叫家长也有回应', function () {
    seedState(homeworkPlan([
        makeStep('s1', 1, '听写词语 5 个', { verify_mode: 'parent_read', task_kind: 'dictation', words: ['妈妈', '他们', '看见', '我们', '哪里'] }),
    ]));
    resetAudio();
    const page = loadHomework();
    assert.strictEqual(page.data.needsParent, true);
    assert.deepStrictEqual(audio.created.map(function (c) { return c.src; }), [V('need_parent')], '要家长帮忙的步骤先说请家长，不再叠开始鼓励');
    page.callParent();
    assert.strictEqual(lastPlayed(), V('called_parent'));
    cleanup(page);
});

step('写作业 + 听写：进入听写步骤先说开始鼓励；点「开始听写」由词音频接管；听写中叫家长先暂停听写再说话', function () {
    seedState(homeworkPlan([
        makeStep('s1', 1, '听写第 1 组 5 个词', {
            verify_mode: 'program_read', task_kind: 'dictation', words: ['妈妈', '他们', '看见', '我们', '哪里'],
        }),
        makeStep('s2', 2, '大声读课文'),
    ]));
    resetAudio();
    const page = loadHomework();
    assert.strictEqual(lastPlayed(), V('start_first'), '进入听写步骤先播开始鼓励');
    page.startDictation();
    assert.strictEqual(page.data.dict.stage, 'starting');
    assert.strictEqual(voice.isPlaying(), true, '点「开始听写」先说一句开始鼓励（dict_start）');
    assert.strictEqual(lastPlayed(), V('dict_start'));
    assert.strictEqual(audio.created.filter(function (c) { return c.src === dictAudio.srcFor('妈妈') && c.playCount > 0; }).length, 0, '鼓励没说完前先不读词');
    fireEnded();   // 开始鼓励说完 → 自动读第一个词
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(voice.isPlaying(), false, '开始听写后鼓励语音让位');
    assert.strictEqual(lastPlayed(), dictAudio.srcFor('妈妈'), '鼓励说完后读第一个词');
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write1');

    page.callParent();
    assert.strictEqual(page.data.dict.stage, 'paused', '听写播报中叫家长：先暂停听写，避免两路声音叠在一起');
    assert.strictEqual(lastPlayed(), V('called_parent'));

    page.doneStep();
    assert.strictEqual(page.data.mode, 'feedback');
    assert.strictEqual(lastPlayed(), V('done_step'));
    cleanup(page);
});

// ==================== 三、专注页 ====================

step('专注页：进入先问时长、选 10/15 分钟有回应、开始/暂停/继续/先停一下', function () {
    const state = seedState([]);
    resetAudio();
    let page = loadPage('pages/child/focus/focus.js');
    assert.strictEqual(page.data.mode, 'setup');
    assert.strictEqual(lastPlayed(), V('focus_setup'), '进入专注页 → 说「想专注多久？选一个时间吧」');

    page.selectMin(tap({ min: 15 }));
    assert.strictEqual(page.data.selectedMin, 15);
    assert.strictEqual(lastPlayed(), V('min_15'));
    page.selectMin(tap({ min: 10 }));
    assert.strictEqual(page.data.selectedMin, 10);
    assert.strictEqual(lastPlayed(), V('min_10'));

    page.start();
    assert.strictEqual(page.data.mode, 'run');
    assert.strictEqual(lastPlayed(), V('focus_start'), '开始了 → 说「专注开始啦，安静做手上的事」');
    page.pause();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(lastPlayed(), V('focus_pause'));
    page.resume();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(lastPlayed(), V('focus_resume'));
    page.leaveEarly();
    assert.strictEqual(lastPlayed(), V('pause_leave'), '先停一下 → 说「先停一下也可以，进度给你留着」');
    cleanup(page);

    // 再来一段：回到设置并重新问时长
    resetAudio();
    page = loadPage('pages/child/focus/focus.js');
    page.start();
    page.reset();
    assert.strictEqual(page.data.mode, 'setup');
    assert.strictEqual(lastPlayed(), V('focus_setup'));
    cleanup(page);
});

step('专注页 10 分钟：5 分钟鼓励 → 结束前 1 分钟 → 到点询问；再 2 分钟重新提醒', function () {
    seedState([]);
    resetAudio();
    const page = loadPage('pages/child/focus/focus.js');
    page.selectMin(tap({ min: 10 }));
    page.start();   // target 600
    for (let i = 0; i < 299; i++) page.tick();
    assert.strictEqual(playedCount('mid_5'), 0);
    page.tick();
    assert.strictEqual(playedCount('mid_5'), 1);
    assert.strictEqual(lastPlayed(), V('mid_5'));
    for (let i = 0; i < 240; i++) page.tick();   // 到 540 秒，剩 60 秒
    assert.strictEqual(playedCount('nearly_done'), 1);
    assert.strictEqual(lastPlayed(), V('nearly_done'));
    for (let i = 0; i < 60; i++) page.tick();    // 600 秒
    assert.strictEqual(page.data.mode, 'timeup');
    assert.strictEqual(playedCount('timeup'), 1);
    assert.strictEqual(lastPlayed(), V('timeup'));
    assert.strictEqual(playedCount('mid_10'), 0, '10 分钟到点是询问，不再叠 10 分钟提醒');

    page.moreTwo();
    assert.strictEqual(page.data.mode, 'run');
    assert.strictEqual(lastPlayed(), V('more_2min'));
    for (let i = 0; i < 60; i++) page.tick();    // 剩 60 秒
    assert.strictEqual(playedCount('nearly_done'), 2);
    for (let i = 0; i < 60; i++) page.tick();
    assert.strictEqual(page.data.mode, 'timeup');
    assert.strictEqual(playedCount('timeup'), 2);
    page.finish();
    assert.strictEqual(page.data.mode, 'done');
    assert.strictEqual(lastPlayed(), V('focus_done'), '这一段做完 → 说「这一段专注做完啦…」');
    assert.ok(store.load().stars >= 1, '完成后星星照旧加 1');
    cleanup(page);
});

step('专注页 15 分钟：5 分钟、10 分钟鼓励都在，结束前 1 分钟收尾，到点询问', function () {
    seedState([]);
    resetAudio();
    const page = loadPage('pages/child/focus/focus.js');
    page.selectMin(tap({ min: 15 }));
    page.start();   // target 900
    for (let i = 0; i < 300; i++) page.tick();
    assert.strictEqual(playedCount('mid_5'), 1);
    for (let i = 0; i < 300; i++) page.tick();   // 600 秒，剩 300 秒
    assert.strictEqual(playedCount('mid_10'), 1);
    assert.strictEqual(lastPlayed(), V('mid_10'));
    for (let i = 0; i < 240; i++) page.tick();   // 840 秒，剩 60 秒
    assert.strictEqual(playedCount('nearly_done'), 1);
    for (let i = 0; i < 60; i++) page.tick();
    assert.strictEqual(page.data.mode, 'timeup');
    assert.strictEqual(playedCount('timeup'), 1);
    cleanup(page);
});

step('专注页：离开超过 1 分钟回来 → 问「继续 / 先停一下」，两个选择都有语音回应', function () {
    seedState([]);
    resetAudio();
    const page = loadPage('pages/child/focus/focus.js');
    page.start();
    page.onHide();
    page.hideAt = Date.now() - 61000;
    page.onShow();
    assert.strictEqual(page.data.confirmBox.show, true, '回来应弹页内确认框');
    page.confirmCancel();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(lastPlayed(), V('focus_pause'), '选「先停一下」→ 说「歇一下也可以…」');

    // 再回来一次，选「继续」
    page.resume();
    page.onHide();
    page.hideAt = Date.now() - 61000;
    page.onShow();
    page.confirmOk();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(lastPlayed(), V('focus_resume'), '选「继续」→ 说「回来啦，我们接着专注」');
    cleanup(page);
});

// ==================== 四、冷静角 ====================

step('冷静角：欢迎 → 选情绪后引导呼吸 → 挑一件小事 → 回去继续还是找爸爸妈妈', function () {
    seedState([]);
    resetAudio();
    const page = loadPage('pages/child/calm/calm.js');
    assert.strictEqual(page.data.step, 'emotion');
    assert.strictEqual(lastPlayed(), V('calm_welcome'), '进冷静角先轻声说「先在这里待一会儿，不着急」');

    page.chooseEmotion(tap({ label: '生气' }));
    assert.strictEqual(page.data.step, 'breath');
    assert.strictEqual(lastPlayed(), V('calm_breath'), '选好情绪 → 引导「跟着圆圈，轻轻吸气，轻轻呼气」');
    cleanup(page);

    resetAudio();
    const page2 = loadPage('pages/child/calm/calm.js');
    page2.skipBreath();
    assert.strictEqual(page2.data.step, 'things');
    assert.strictEqual(lastPlayed(), V('calm_thing'), '进入挑小事 → 说「挑一件现在想做的事」');
    page2.goAskNow();
    assert.strictEqual(page2.data.step, 'ask');
    assert.strictEqual(lastPlayed(), V('calm_ask'), '进入返回选择 → 说「回去继续，还是找爸爸妈妈？都可以」');
    page2.finishBack();
    assert.strictEqual(lastPlayed(), V('calm_back'), '选回去继续 → 说「好啦，我们回去吧」');
    const logs = store.load().calmLogs || [];
    assert.strictEqual(logs[0].choice, 'back');
    cleanup(page2);

    resetAudio();
    const page3 = loadPage('pages/child/calm/calm.js');
    page3.finishParent();
    assert.strictEqual(lastPlayed(), V('calm_parent'), '选找爸爸妈妈 → 说「去找爸爸妈妈抱一下吧」');
    assert.strictEqual((store.load().calmLogs || [])[0].choice, 'parent');
    cleanup(page3);
});

// ==================== 五、星星页 ====================

step('我的星星：星星不够说「先存着」，够换 / 已在等确认都说「告诉爸爸妈妈啦」', function () {
    const st = seedState([]);
    st.stars = 1;
    st.rewards = [{ id: 'rw1', title: '睡前多读一本故事', cost: 3 }];
    store.save(st);
    resetAudio();
    let page = loadPage('pages/child/stars/stars.js');
    page.wantReward(tap({ id: 'rw1' }));
    assert.strictEqual(lastPlayed(), V('reward_short'), '星星不够 → 说「星星还差一点点，先存着」');
    assert.strictEqual((store.load().redeemRequests || []).length, 0);

    const st2 = store.load();
    st2.stars = 5;
    store.save(st2);
    resetAudio();
    page = loadPage('pages/child/stars/stars.js');
    page.wantReward(tap({ id: 'rw1' }));
    assert.strictEqual(lastPlayed(), V('reward_ok'), '申请兑换成功 → 说「已经告诉爸爸妈妈啦，等他们确认」');
    assert.strictEqual((store.load().redeemRequests || []).length, 1);
    resetAudio();
    page.wantReward(tap({ id: 'rw1' }));
    assert.strictEqual(lastPlayed(), V('reward_ok'), '已经在等确认再点 → 仍然回一句');
    assert.strictEqual((store.load().redeemRequests || []).length, 1, '不重复提交');
    cleanup(page);
});

// ==================== 六、异步：看门狗 ====================

(async function () {
    await stepAsync('看门狗：音频接口既不结束也不报错（空壳环境）→ 超时自动释放播放器，不卡住下一句', async function () {
        resetAudio();
        assert.strictEqual(voice.say('timeup', { timeoutMs: 25 }), true);
        const c = lastCtx();
        assert.strictEqual(voice.isPlaying(), true);
        await new Promise(function (r) { setTimeout(r, 70); });
        assert.strictEqual(voice.isPlaying(), false, '超时应自动释放');
        assert.ok(c.stopped >= 1 && c.destroyed >= 1);
        assert.strictEqual(voice.say('rest'), true);
        assert.strictEqual(lastSrc(), V('rest'), '释放后下一句照常播');
        voice.stop();
    });

    const passed = results.filter(function (r) { return r.ok; }).length;
    console.log('\n' + passed + '/' + results.length + ' 通过');
    if (passed !== results.length) process.exit(1);
})();
