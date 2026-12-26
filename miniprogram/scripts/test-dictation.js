// 听写播报冒烟测试（Node 模拟 wx + 可控的 InnerAudioContext，不依赖微信开发者工具）
// 覆盖：写作业模式里听写步骤的程序播报流程（开始 → 读第一遍 → 计时写 → 提示音再听一遍 → 读第二遍 → 计时 → 下一词 → 全部读完）
//      重播当前词 / 暂停与继续 / 休息自动接着播 / 播报失败退回家长读词 / 我做好了停止播报
//      与鼓励语音（utils/voice.js，/audio/voice/）互斥：进入步骤先播开始鼓励，点「开始听写」后由词音频接管
// 用法：node miniprogram/scripts/test-dictation.js
const assert = require('assert');
const path = require('path');

// ---------- wx 模拟 ----------
const storage = {};
const calls = { toast: [], nav: [], audioOptions: [] };
const audio = { played: [], instances: [] };

function makeAudio() {
    const ctx = {
        src: '', playCount: 0, stopped: 0, destroyed: 0, ended: [], errors: [], obeyMuteSwitch: true, volume: 0,
        play: function () { this.playCount += 1; audio.played.push(this.src); },
        stop: function () { this.stopped += 1; },
        destroy: function () { this.destroyed += 1; },
        onEnded: function (fn) { this.ended.push(fn); },
        onError: function (fn) { this.errors.push(fn); },
    };
    audio.instances.push(ctx);
    return ctx;
}

global.wx = {
    getStorageSync: function (k) { return storage[k] === undefined ? '' : storage[k]; },
    setStorageSync: function (k, v) { storage[k] = JSON.parse(JSON.stringify(v)); },
    removeStorageSync: function (k) { delete storage[k]; },
    showToast: function (o) { calls.toast.push(o.title || ''); },
    showModal: function (o) { if (typeof o.success === 'function') o.success({ confirm: true }); },
    navigateBack: function () { calls.nav.push('navigateBack'); },
    navigateTo: function (o) { calls.nav.push('navigateTo ' + o.url); },
    reLaunch: function (o) { calls.nav.push('reLaunch ' + o.url); },
    createInnerAudioContext: function () { return makeAudio(); },
    setInnerAudioOption: function (o) { calls.audioOptions.push(JSON.parse(JSON.stringify(o || {}))); },
};
global.getCurrentPages = function () { return [{ route: 'pages/child/homework/homework' }]; };

function lastAudio() { return audio.instances[audio.instances.length - 1]; }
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

const store = require('../utils/store.js');
const dateUtil = require('../utils/date.js');
const dictAudio = require('../data/dict-audio.js');
const voiceAudio = require('../data/voice-audio.js');
const voice = require('../utils/voice.js');

// 只听写播报的音频（/audio/dict/…）；鼓励语音走 /audio/voice/…，单独断言
function dictPlayed() {
    return audio.played.filter(function (s) { return String(s).indexOf('/audio/dict/') === 0; });
}

const TODAY = dateUtil.nowParts().date;
const WORDS = ['妈妈', '他们', '看见', '我们', '哪里'];
const SRC = {
    '妈妈': dictAudio.srcFor('妈妈'),
    '他们': dictAudio.srcFor('他们'),
    '看见': dictAudio.srcFor('看见'),
    '我们': dictAudio.srcFor('我们'),
    '哪里': dictAudio.srcFor('哪里'),
};
const AGAIN = dictAudio.promptSrc('again');
const END = dictAudio.promptSrc('end');

function seedState() {
    delete storage.wb_state_v1;
    const state = store.defaultState();
    state.plans = [{
        id: 'p1', title: '语文 · 听写', source: 'teacher', date: TODAY,
        steps: [
            {
                id: 's1', seq: 1, title_child: '听写第 1 单元 挑的易错词 第 1 组（5 个）', est_min: 6,
                guide: '听小步星球播报的词，写到本子上；每个词会读两遍，写完自己看一眼',
                verify_mode: 'program_read', task_kind: 'dictation', words: WORDS.slice(),
                scheduled_date: TODAY, status: 'pending',
            },
            {
                id: 's2', seq: 2, title_child: '大声读《知识点总结》第 1 单元（1 遍）', est_min: 10,
                guide: '', verify_mode: 'self', task_kind: 'read', scheduled_date: TODAY, status: 'pending',
            },
        ],
    }];
    store.save(state);
}

function loadHomework(options) {
    const abs = path.join(__dirname, '..', 'pages/child/homework/homework.js');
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
    inst.onLoad(options || { itemId: 'p1' });
    return inst;
}

function cleanup(page) {
    if (page.feedbackTimer) { clearTimeout(page.feedbackTimer); page.feedbackTimer = null; }
    page.stopTimer();
    page.stopDictTimer();
    page.stopClip();
    voice.stop();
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

// 把当前这个词从头走完（调用时页面处于该词的 first 阶段、音频已开始播）
function completeWord(page) {
    assert.strictEqual(page.data.dict.stage, 'first', '应从 first 阶段开始（实际 ' + page.data.dict.stage + '）');
    fireEnded(); // 第一遍读完 → 开始写
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 10);
    let guard = 0;
    while (page.data.dict.stage === 'write1' && guard++ < 30) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again', '10 秒后应自动读第二遍');
    fireEnded(); // 「再听一遍」提示音结束 → 读词
    fireEnded(); // 第二遍读完 → 开始写
    assert.strictEqual(page.data.dict.stage, 'write2');
    assert.strictEqual(page.data.dict.countdown, 8);
    guard = 0;
    while (page.data.dict.stage === 'write2' && guard++ < 30) page.tickDict();
}

step('听写步骤进入写作业模式：显示播报卡（待开始），不再叫家长读词', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    assert.strictEqual(page.data.mode, 'work');
    assert.strictEqual(page.data.isDictation, true);
    assert.strictEqual(page.data.needsParent, false, '程序播报不需要家长读词卡');
    assert.strictEqual(page.data.parentWords.length, 0, '词不能直接显示给孩子');
    assert.strictEqual(page.data.dict.stage, 'idle');
    assert.strictEqual(page.data.dict.total, 5);
    assert.strictEqual(page.data.dict.btnText, '开始听写');
    assert.strictEqual(page.data.dict.canReplay, false);
    assert.strictEqual(page.data.dict.pips.length, 5);
    assert.strictEqual(dictPlayed().length, 0, '未点开始前不自动播报词');
    assert.deepStrictEqual(audio.played, [voiceAudio.srcFor('start_first')], '进入这一步先播一句开始鼓励（语音交互）');
    cleanup(page);
});

step('开始听写 → 读第一遍 → 10 秒写 → 提示音 + 读第二遍 → 8 秒 → 下一词', function () {
    seedState();
    audio.played.length = 0;
    calls.audioOptions.length = 0;
    const page = loadHomework();
    // 静音开关：必须在播放前通过 wx.setInnerAudioOption 全局关掉（实例属性自基础库 2.3.0 起不生效）
    assert.ok(calls.audioOptions.length >= 1, '应调用 wx.setInnerAudioOption 关掉静音开关');
    assert.strictEqual(calls.audioOptions[0].obeyMuteSwitch, false);
    page.startDictation();
    assert.strictEqual(lastAudio().volume, 1, '音量应为 1');
    assert.strictEqual(lastAudio().obeyMuteSwitch, false, '低版本基础库回退用实例属性');
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(page.data.dict.stageTitle, '第 1 / 5 个词');
    assert.strictEqual(page.data.dict.btnText, '');
    assert.strictEqual(page.data.dict.canReplay, true);
    assert.deepStrictEqual(dictPlayed(), [SRC['妈妈']], '点「开始听写」后由词音频接管（开始鼓励被停掉）');
    assert.strictEqual(voice.isPlaying(), false, '鼓励语音应已让位给听写播报');

    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 10);
    assert.strictEqual(page.data.dict.countText, '还有 10 秒');
    page.tickDict();
    assert.strictEqual(page.data.dict.countdown, 9);
    assert.strictEqual(page.data.dict.countText, '还有 9 秒');
    for (let i = 0; i < 9; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again');
    assert.strictEqual(page.data.dict.pips[0].cls, 'cur');
    assert.deepStrictEqual(dictPlayed(), [SRC['妈妈'], AGAIN], '应播「再听一遍」提示音');

    fireEnded();
    assert.deepStrictEqual(dictPlayed(), [SRC['妈妈'], AGAIN, SRC['妈妈']], '提示音后应再读一遍这个词');
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write2');
    assert.strictEqual(page.data.dict.countdown, 8);
    for (let i = 0; i < 8; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'first', '应进入下一个词');
    assert.strictEqual(page.data.dict.label, '第 2 / 5 个词');
    assert.strictEqual(page.data.dict.pips[0].cls, 'done');
    assert.strictEqual(page.data.dict.pips[1].cls, 'cur');
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['他们']);
    cleanup(page);
});

step('5 个词全部播完 → 展示「全部读完啦」+ 结尾提示音，可点「我做好了」', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    page.startDictation();
    completeWord(page);
    for (let w = 2; w <= 5; w++) {
        assert.strictEqual(page.data.dict.stage, 'first');
        assert.strictEqual(page.data.dict.label, '第 ' + w + ' / 5 个词');
        completeWord(page);
    }
    assert.strictEqual(page.data.dict.stage, 'done');
    assert.strictEqual(page.data.dict.stageTitle, '全部读完啦');
    assert.strictEqual(page.data.dict.canReplay, false);
    assert.strictEqual(page.data.dict.btnText, '');
    assert.ok(page.data.dict.pips.every(function (p) { return p.cls === 'done'; }));
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], END, '最后应播结尾提示音');
    // 收尾提示音播不出来也不该退回家长读词卡
    fireError();
    assert.strictEqual(page.data.dict.stage, 'done', '收尾提示音失败不应改变已读完状态');
    assert.strictEqual(page.data.needsParent, false);
    // 每个词读两遍、中间夹一次「再听一遍」
    const perWord = {};
    dictPlayed().forEach(function (s) { perWord[s] = (perWord[s] || 0) + 1; });
    WORDS.forEach(function (w) { assert.strictEqual(perWord[SRC[w]], 2, w + ' 应读两遍'); });
    assert.strictEqual(perWord[AGAIN], 5);
    // 播完后已经清掉计时器；点我做好了 → 反馈屏
    page.doneStep();
    assert.strictEqual(page.data.mode, 'feedback');
    cleanup(page);
});

step('「再听一遍」提示音播不出来 → 继续读第二遍这个词，不退回家长读词', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    page.startDictation();
    fireEnded(); // 第一遍读完
    for (let i = 0; i < 10; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again');
    assert.strictEqual(lastAudio().src, AGAIN, '此时在播「再听一遍」提示音');
    fireError(); // 提示音失败
    assert.strictEqual(page.data.needsParent, false, '提示音失败不应退回家长读词');
    assert.strictEqual(page.data.dict.stage, 'again');
    const c = lastAudio();
    assert.strictEqual(c.src, SRC['妈妈'], '提示音失败后应直接读这个词的第二遍');
    assert.strictEqual(page.data.dict.countText, '');
    fireEnded(); // 第二遍读完 → 8 秒写
    assert.strictEqual(page.data.dict.stage, 'write2');
    assert.strictEqual(page.data.dict.countdown, 8);
    cleanup(page);
});

step('重播当前词：写第一遍时重播 → 重读后重新给 10 秒；写第二遍时重播 → 重新给 8 秒', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    page.startDictation();
    fireEnded(); // write1
    page.tickDict();
    assert.strictEqual(page.data.dict.countdown, 9);
    const before = dictPlayed().length;
    page.replayWord();
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(dictPlayed().length, before + 1);
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 10, '重播后写的时间重新计 10 秒');
    // 走到 write2，在第二遍写时重播
    for (let i = 0; i < 10; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again');
    fireEnded(); // 提示音
    fireEnded(); // 词读完
    assert.strictEqual(page.data.dict.stage, 'write2');
    page.tickDict();
    assert.strictEqual(page.data.dict.countdown, 7);
    page.replayWord();
    assert.strictEqual(page.data.dict.stage, 'first');
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write2', '第二遍阶段重播后仍回到 write2');
    assert.strictEqual(page.data.dict.countdown, 8);
    for (let i = 0; i < 8; i++) page.tickDict();
    assert.strictEqual(page.data.dict.label, '第 2 / 5 个词');
    cleanup(page);
});

step('离开页面暂停播报：onHide → 暂停（可点「继续听写」），回来从当前词接着听', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    page.startDictation();
    fireEnded(); // write1 中
    const playingCtx = lastAudio();
    page.onHide();
    assert.strictEqual(page.data.dict.stage, 'paused');
    assert.strictEqual(page.data.dict.btnText, '继续听写');
    assert.strictEqual(page.data.dict.canReplay, false);
    assert.ok(playingCtx.stopped >= 1, '离开时应停掉正在播的音频');
    // 暂停期间不会自己走时钟
    page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'paused');
    page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'paused');
    // 回来点继续
    const n = dictPlayed().length;
    page.startDictation();
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(dictPlayed().length, n + 1);
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈'], '从当前词第一遍重新听');
    cleanup(page);
});

step('休息一下：自动暂停；休息回来自动接着播当前词', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    page.startDictation();
    fireEnded(); // write1
    page.restNow();
    assert.strictEqual(page.data.resting, true);
    assert.strictEqual(page.data.dict.stage, 'paused');
    const n = dictPlayed().length;
    page.resumeFromRest();
    assert.strictEqual(page.data.resting, false);
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(dictPlayed().length, n + 1, '休息回来应自动接着播当前词');
    assert.strictEqual(voice.isPlaying(), false, '听写自动接着播时不再叠一句「回来啦」');
    cleanup(page);
});

step('音频播不出来（出错 / 环境不支持）→ 退回家长读词卡，显示词表，不再播报', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    page.startDictation();
    fireError();
    assert.strictEqual(page.data.dict.stage, 'broken');
    assert.strictEqual(page.data.needsParent, true);
    assert.strictEqual(page.data.revealWords, true);
    assert.deepStrictEqual(page.data.parentWords, WORDS);
    assert.ok(page.data.parentTip.indexOf('请爸爸妈妈来读词') >= 0);
    const n = dictPlayed().length;
    page.startDictation();
    assert.strictEqual(dictPlayed().length, n, '播报失败后不再尝试播报');
    assert.strictEqual(page.data.dict.stage, 'broken');
    cleanup(page);

    // 环境没有 InnerAudioContext（连创建都不支持）→ 同样直接退回家长读词
    const savedCreate = wx.createInnerAudioContext;
    delete wx.createInnerAudioContext;
    try {
        seedState();
        const p2 = loadHomework();
        p2.startDictation();
        assert.strictEqual(p2.data.dict.stage, 'broken');
        assert.strictEqual(p2.data.needsParent, true);
        assert.strictEqual(p2.data.parentWords.length, 5);
        cleanup(p2);
    } finally {
        wx.createInnerAudioContext = savedCreate;
    }
});

step('普通步骤不受影响：不是听写步骤不显示播报卡；adjacent 步骤切换时清理音频', function () {
    seedState();
    // 先把第一步标成已完成，直接进第二步（朗读）
    const st = store.load();
    st.plans[0].steps[0].status = 'done';
    store.save(st);
    const page = loadHomework({ itemId: 'p1' });
    assert.strictEqual(page.data.isDictation, false);
    assert.strictEqual(page.data.dict.show, false);
    assert.strictEqual(page.data.stepTitle.indexOf('大声读') >= 0, true);
    // 手动从第一步（听写）进入再切到第二步：应停掉播报和音频
    const page2 = loadHomework({ itemId: 'p1', stepId: 's1' });
    // s1 已完成 → init 会从第一个未完成开始（s2）；直接构造 beginStep(0) 模拟回看第一步
    page2.beginStep(0);
    assert.strictEqual(page2.data.isDictation, true);
    page2.startDictation();
    page2.onHide();
    page2.beginStep(1);
    assert.strictEqual(page2.data.isDictation, false);
    assert.strictEqual(page2.data.dict.show, false);
    assert.strictEqual(dictPlayed().length >= 1, true);
    cleanup(page);
    cleanup(page2);
});

function stepAsync(name, fn) {
    return Promise.resolve().then(fn).then(function () {
        results.push({ name: name, ok: true });
        console.log('PASS  ' + name);
    }, function (e) {
        results.push({ name: name, ok: false, err: e && e.message });
        console.log('FAIL  ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n      ') : e));
    });
}

(async function () {
    await stepAsync('音频接口既不结束也不报错（空壳环境）→ 看门狗超时后自动退回家长读词，不让孩子干等', async function () {
        seedState();
        audio.played.length = 0;
        const page = loadHomework();
        page.clipTimeoutMs = 25;
        page.startDictation();
        assert.strictEqual(page.data.dict.stage, 'first');
        assert.strictEqual(page.data.needsParent, false);
        await new Promise(function (r) { setTimeout(r, 90); });
        assert.strictEqual(page.data.dict.stage, 'broken');
        assert.strictEqual(page.data.needsParent, true);
        assert.strictEqual(page.data.revealWords, true);
        assert.deepStrictEqual(page.data.parentWords, WORDS);
        assert.ok(page.data.dictHint.indexOf('静音') >= 0, '应显示听不到声音时的排查提示');
        cleanup(page);
    });
    const passed = results.filter(function (r) { return r.ok; }).length;
    console.log('\n' + passed + '/' + results.length + ' 通过');
    if (passed !== results.length) process.exit(1);
})();
