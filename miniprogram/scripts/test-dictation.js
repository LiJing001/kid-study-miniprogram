// 听写播报冒烟测试（Node 模拟 wx + 可控的 InnerAudioContext，不依赖微信开发者工具）
// 覆盖：写作业模式里听写步骤的程序播报流程（开始鼓励 → 读第一遍 → 20 秒写 → 提示音再听一遍 → 读第二遍 → 18 秒 → 下一词 → 全部读完 + 结束鼓励）
//      重播当前词 / 上一个·下一个手动切词 / 暂停（留在当前页）与继续 / 休息自动接着播 / 播报失败退回家长读词
//      已完成的听写任务回听（播这一步自己的词，不播今日小结）/ 今日页点已完成词语任务带 review=1
//      与鼓励语音（utils/voice.js，/audio/voice/）互斥：进入步骤先播开始鼓励，点「开始听写」先播 dict_start 再读词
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
function playedVoice(key) {
    const src = voiceAudio.srcFor(key);
    return audio.played.filter(function (s) { return s === src; });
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

function loadHomework(options) {
    return loadPage('pages/child/homework/homework.js', options || { itemId: 'p1' });
}

function cleanup(page) {
    if (page.feedbackTimer) { clearTimeout(page.feedbackTimer); page.feedbackTimer = null; }
    if (page.reviewTimer) { clearTimeout(page.reviewTimer); page.reviewTimer = null; }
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

// 点「开始听写」并等开始鼓励说完 → 进入读第一个词
function startDict(page) {
    page.startDictation();
    assert.strictEqual(page.data.dict.stage, 'starting', '点「开始听写」先播开始鼓励');
    assert.strictEqual(lastAudio().src, voiceAudio.srcFor('dict_start'));
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'first', '鼓励说完自动读当前词的第一遍');
}

// 把当前这个词从头走完（调用时页面处于该词的 first 阶段、音频已开始播）
function completeWord(page) {
    assert.strictEqual(page.data.dict.stage, 'first', '应从 first 阶段开始（实际 ' + page.data.dict.stage + '）');
    fireEnded(); // 第一遍读完 → 开始写
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 20);
    let guard = 0;
    while (page.data.dict.stage === 'write1' && guard++ < 40) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again', '20 秒后应自动读第二遍');
    fireEnded(); // 「再听一遍」提示音结束 → 读词
    fireEnded(); // 第二遍读完 → 开始写
    assert.strictEqual(page.data.dict.stage, 'write2');
    assert.strictEqual(page.data.dict.countdown, 18);
    guard = 0;
    while (page.data.dict.stage === 'write2' && guard++ < 40) page.tickDict();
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
    assert.strictEqual(page.data.dict.canPrev, false);
    assert.strictEqual(page.data.dict.canNext, true);
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(page.data.dict.pips.length, 5);
    assert.strictEqual(dictPlayed().length, 0, '未点开始前不自动播报词');
    assert.deepStrictEqual(audio.played, [voiceAudio.srcFor('start_first')], '进入这一步先播一句开始鼓励（语音交互）');
    cleanup(page);
});

step('开始听写 → 先说开始鼓励 → 读第一遍 → 20 秒写 → 提示音 + 读第二遍 → 18 秒 → 下一词', function () {
    seedState();
    audio.played.length = 0;
    calls.audioOptions.length = 0;
    const page = loadHomework();
    // 静音开关：必须在播放前通过 wx.setInnerAudioOption 全局关掉（实例属性自基础库 2.3.0 起不生效）
    assert.ok(calls.audioOptions.length >= 1, '应调用 wx.setInnerAudioOption 关掉静音开关');
    assert.strictEqual(calls.audioOptions[0].obeyMuteSwitch, false);
    page.startDictation();
    assert.strictEqual(page.data.dict.stage, 'starting');
    assert.strictEqual(page.data.dict.canReplay, false);
    assert.strictEqual(dictPlayed().length, 0, '先说开始鼓励，还没开始读词');
    assert.strictEqual(lastAudio().src, voiceAudio.srcFor('dict_start'), '点「开始听写」先说一句开始鼓励');
    assert.strictEqual(lastAudio().volume, 1, '音量应为 1');
    assert.strictEqual(lastAudio().obeyMuteSwitch, false, '低版本基础库回退用实例属性');
    assert.ok(playedVoice('start_first').length >= 1);
    fireEnded(); // 开始鼓励说完 → 自动读第一个词
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(page.data.dict.stageTitle, '第 1 / 5 个词');
    assert.strictEqual(page.data.dict.btnText, '');
    assert.strictEqual(page.data.dict.canReplay, true);
    assert.deepStrictEqual(dictPlayed(), [SRC['妈妈']], '鼓励说完后读第一个词（鼓励语音让位给听写播报）');
    assert.strictEqual(voice.isPlaying(), false, '鼓励语音应已让位给听写播报');

    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 20);
    assert.strictEqual(page.data.dict.countText, '还有 20 秒');
    page.tickDict();
    assert.strictEqual(page.data.dict.countdown, 19);
    assert.strictEqual(page.data.dict.countText, '还有 19 秒');
    for (let i = 0; i < 19; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again');
    assert.strictEqual(page.data.dict.pips[0].cls, 'cur');
    assert.deepStrictEqual(dictPlayed(), [SRC['妈妈'], AGAIN], '应播「再听一遍」提示音');

    fireEnded();
    assert.deepStrictEqual(dictPlayed(), [SRC['妈妈'], AGAIN, SRC['妈妈']], '提示音后应再读一遍这个词');
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write2');
    assert.strictEqual(page.data.dict.countdown, 18);
    for (let i = 0; i < 18; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'first', '应进入下一个词');
    assert.strictEqual(page.data.dict.label, '第 2 / 5 个词');
    assert.strictEqual(page.data.dict.pips[0].cls, 'done');
    assert.strictEqual(page.data.dict.pips[1].cls, 'cur');
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['他们']);
    cleanup(page);
});

step('5 个词全部播完 → 「全部读完啦」+ 结尾提示音 + 结束鼓励；可点「我做好了」', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    startDict(page);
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
    fireEnded(); // 结尾提示音播完 → 结束鼓励
    assert.strictEqual(lastAudio().src, voiceAudio.srcFor('dict_done'), '读完说一句结束鼓励（检查一下有没有漏掉的）');
    assert.strictEqual(page.data.dict.stage, 'done');
    // 结束鼓励播不出来也不该退回家长读词卡
    fireError();
    assert.strictEqual(page.data.dict.stage, 'done', '结束鼓励失败不应改变已读完状态');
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
    startDict(page);
    fireEnded(); // 第一遍读完
    for (let i = 0; i < 20; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again');
    assert.strictEqual(lastAudio().src, AGAIN, '此时在播「再听一遍」提示音');
    fireError(); // 提示音失败
    assert.strictEqual(page.data.needsParent, false, '提示音失败不应退回家长读词');
    assert.strictEqual(page.data.dict.stage, 'again');
    const c = lastAudio();
    assert.strictEqual(c.src, SRC['妈妈'], '提示音失败后应直接读这个词的第二遍');
    assert.strictEqual(page.data.dict.countText, '');
    fireEnded(); // 第二遍读完 → 18 秒写
    assert.strictEqual(page.data.dict.stage, 'write2');
    assert.strictEqual(page.data.dict.countdown, 18);
    cleanup(page);
});

step('重播当前词：写第一遍时重播 → 重读后重新给 20 秒；写第二遍时重播 → 重新给 18 秒', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    startDict(page); // 妈妈 first（在读）
    fireEnded(); // write1
    page.tickDict();
    assert.strictEqual(page.data.dict.countdown, 19);
    const before = dictPlayed().length;
    page.replayWord();
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(dictPlayed().length, before + 1);
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 20, '重播后写的时间重新计 20 秒');
    // 走到 write2，在第二遍写时重播
    for (let i = 0; i < 20; i++) page.tickDict();
    assert.strictEqual(page.data.dict.stage, 'again');
    fireEnded(); // 提示音
    fireEnded(); // 词读完
    assert.strictEqual(page.data.dict.stage, 'write2');
    page.tickDict();
    assert.strictEqual(page.data.dict.countdown, 17);
    page.replayWord();
    assert.strictEqual(page.data.dict.stage, 'first');
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write2', '第二遍阶段重播后仍回到 write2');
    assert.strictEqual(page.data.dict.countdown, 18);
    for (let i = 0; i < 18; i++) page.tickDict();
    assert.strictEqual(page.data.dict.label, '第 2 / 5 个词');
    cleanup(page);
});

step('上一个 / 下一个：可手动切换词语并读这个词；到头停住不越界', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    assert.strictEqual(page.data.dict.canPrev, false);
    assert.strictEqual(page.data.dict.canNext, true);
    // 未开始：切换只改位置，不自动读词
    page.nextWordBtn();
    assert.strictEqual(page.data.dict.index, 1);
    assert.strictEqual(page.data.dict.label, '第 2 / 5 个词');
    assert.strictEqual(dictPlayed().length, 0, '还没点开始听写，切词不自动播');
    assert.strictEqual(page.data.dict.canPrev, true);
    page.prevWord();
    assert.strictEqual(page.data.dict.index, 0);
    page.prevWord();
    assert.strictEqual(page.data.dict.index, 0, '第一个词再点上一个不越界');
    // 听写中切换：停掉当前词，改读刚切换到的词（第一遍，重新 20 秒）
    startDict(page); // 妈妈 first
    fireEnded(); // write1
    page.nextWordBtn();
    assert.strictEqual(page.data.dict.index, 1);
    assert.strictEqual(page.data.dict.stage, 'first', '切到下一个词从第一遍读起');
    assert.strictEqual(page.data.dict.label, '第 2 / 5 个词');
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['他们']);
    fireEnded();
    assert.strictEqual(page.data.dict.stage, 'write1');
    assert.strictEqual(page.data.dict.countdown, 20, '切换后的词重新给 20 秒写');
    page.prevWord();
    assert.strictEqual(page.data.dict.index, 0);
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
    // 最后一个词：下一个不可用
    page.goWord(4);
    assert.strictEqual(page.data.dict.index, 4);
    assert.strictEqual(page.data.dict.canNext, false);
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['哪里']);
    const n = dictPlayed().length;
    page.nextWordBtn();
    assert.strictEqual(page.data.dict.index, 4, '最后一个词再点下一个不越界');
    assert.strictEqual(dictPlayed().length, n);
    cleanup(page);
});

step('「暂停一下」留在当前页：暂停计时与播报，不跳转；点「继续听写」从当前词接着听', function () {
    seedState();
    audio.played.length = 0;
    calls.nav.length = 0;
    const page = loadHomework();
    startDict(page); // 妈妈 first
    fireEnded(); // write1
    page.tick();
    assert.strictEqual(page.data.clockText, '00:01');
    page.pauseStep();
    assert.strictEqual(page.data.paused, true);
    assert.strictEqual(page.data.dict.stage, 'paused');
    assert.strictEqual(page.data.dict.btnText, '继续听写');
    assert.strictEqual(page.running, false, '暂停后计时停住');
    assert.strictEqual(page.data.mode, 'work', '暂停后仍留在写作业页');
    assert.deepStrictEqual(calls.nav, [], '暂停不跳转、不返回');
    assert.strictEqual(lastAudio().src, voiceAudio.srcFor('pause_leave'), '暂停说「先停一下也可以，进度给你留着」');
    // 再点一次暂停不重复处理
    const n = dictPlayed().length;
    page.pauseStep();
    assert.strictEqual(dictPlayed().length, n);
    // 继续听写：从当前词第一遍接着听，并恢复计时
    page.startDictation();
    assert.strictEqual(page.data.paused, false);
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(page.running, true, '继续后计时恢复');
    assert.strictEqual(dictPlayed().length, n + 1);
    assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
    cleanup(page);
});

step('离开页面暂停播报：onHide → 暂停（可点「继续听写」），回来从当前词接着听', function () {
    seedState();
    audio.played.length = 0;
    const page = loadHomework();
    startDict(page); // 妈妈 first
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
    startDict(page);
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
    assert.strictEqual(page.data.dict.stage, 'starting');
    fireError(); // 开始鼓励失败也要接着往下读词，不卡住
    assert.strictEqual(page.data.dict.stage, 'first');
    assert.strictEqual(page.data.needsParent, false);
    fireError(); // 词音频失败 → 退回家长读词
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
    assert.strictEqual(page2.data.dict.stage, 'starting');
    page2.onHide();
    assert.strictEqual(page2.data.dict.stage, 'paused', '开始鼓励中离开也暂停');
    page2.beginStep(1);
    assert.strictEqual(page2.data.isDictation, false);
    assert.strictEqual(page2.data.dict.show, false);
    assert.strictEqual(dictPlayed().length >= 1, true);
    cleanup(page);
    cleanup(page2);
});

step('今日页：已完成的听写步骤 / 分组带 review=1 打开；未完成步骤不带', function () {
    seedState();
    let st = store.load();
    st.plans[0].steps[0].status = 'done';
    st.plans[0].steps[1].status = 'done';
    st.plans.push({
        id: 'p2', title: '语文 · 听写 2', source: 'teacher', date: TODAY,
        steps: [{
            id: 's3', seq: 1, title_child: '听写第 2 组', est_min: 6, guide: '',
            verify_mode: 'program_read', task_kind: 'dictation', words: ['妈妈', '他们'],
            scheduled_date: TODAY, status: 'pending',
        }],
    });
    store.save(st);
    calls.nav.length = 0;
    const today = loadPage('pages/child/today/today.js', {});
    const g1 = today.data.groups.filter(function (g) { return g.id === 'p1'; })[0];
    const g2 = today.data.groups.filter(function (g) { return g.id === 'p2'; })[0];
    assert.strictEqual(g1.review, true, '全做完的听写分组可回听');
    assert.strictEqual(g1.steps[0].review, true, '已完成的听写步骤可回听');
    assert.strictEqual(g1.steps[1].review, false, '非听写步骤不回听');
    assert.strictEqual(g2.review, false, '还没做完的听写分组不回听');
    today.goHomework({ currentTarget: { dataset: { item: 'p1', review: 1 } } });
    assert.ok(calls.nav[calls.nav.length - 1].indexOf('review=1') >= 0, '点已完成听写分组：带 review=1');
    today.goHomework({ currentTarget: { dataset: { item: 'p1', step: 's1', review: 1 } } });
    assert.ok(calls.nav[calls.nav.length - 1].indexOf('review=1') >= 0 && calls.nav[calls.nav.length - 1].indexOf('stepId=s1') >= 0, '点已完成听写步骤：带 stepId + review=1');
    today.goHomework({ currentTarget: { dataset: { item: 'p2', step: 's3', review: 0 } } });
    assert.ok(calls.nav[calls.nav.length - 1].indexOf('review=1') < 0 && calls.nav[calls.nav.length - 1].indexOf('stepId=s3') >= 0, '未完成步骤不带 review');
});

step('孩子端任务页：列出全部步骤（不按日期、文案改叫「共 N 步」），写作业页也能直接开始做', function () {
    seedState();
    const st = store.load();
    const TOMORROW = dateUtil.addDays(TODAY, 1);
    st.plans.push({
        id: 'p3', title: '数学 · 口算练习', source: 'parent', date: TOMORROW,
        steps: [
            { id: 'f1', seq: 1, title_child: '口算第 1 页', est_min: 5, guide: '', verify_mode: 'self', task_kind: 'oral', scheduled_date: TODAY, status: 'pending' },
            { id: 'f2', seq: 2, title_child: '口算第 2 页', est_min: 5, guide: '', verify_mode: 'self', task_kind: 'oral', scheduled_date: TOMORROW, status: 'pending' },
            { id: 'f3', seq: 3, title_child: '口算第 3 页', est_min: 5, guide: '', verify_mode: 'self', task_kind: 'oral', status: 'pending' },
        ],
    });
    store.save(st);
    const today = loadPage('pages/child/today/today.js', {});
    const g = today.data.groups.filter(function (x) { return x.id === 'p3'; })[0];
    assert.ok(g, '排到明天的任务也出现在任务页');
    assert.strictEqual(g.steps.length, 3, '今天 / 明天 / 没写日期的步骤全部列出');
    assert.deepStrictEqual(g.steps.map(function (s) { return s.title; }), ['口算第 1 页', '口算第 2 页', '口算第 3 页']);
    assert.strictEqual(g.totalCount, 3);
    assert.strictEqual(g.progressText, '共 3 步 · 已完成 0 步', '文案改叫「共 N 步」，不再写今日');
    assert.strictEqual(g.sourceLabel, '学习计划');
    assert.strictEqual(g.btnText, '去写作业（约 15 分钟）');
    assert.strictEqual(g.steps[1].dateLabel, undefined, '行内不出现日期标签');
    // 点明天的步骤进入写作业页：能直接开始做，步骤条也是全部 3 步
    calls.nav.length = 0;
    today.goHomework({ currentTarget: { dataset: { item: 'p3', step: 'f2', review: 0 } } });
    const nav0 = calls.nav[calls.nav.length - 1];
    assert.ok(nav0.indexOf('itemId=p3') >= 0 && nav0.indexOf('stepId=f2') >= 0, '跳到写作业页并带 stepId');
    const page = loadHomework({ itemId: 'p3', stepId: 'f2' });
    assert.strictEqual(page.data.mode, 'work', '排到明天的步骤也能直接做');
    assert.strictEqual(page.data.stepTotal, 3, '写作业页步骤条 = 全部 3 步');
    assert.strictEqual(page.data.stepTitle, '口算第 2 页');
    assert.strictEqual(page.data.dots.length, 3);
    cleanup(page);
    // 全部做完后按钮文案也不再写「今天」；旧数据排到明天的步骤读取时统一回到今天
    const st2 = store.load();
    (st2.plans.filter(function (p) { return p.id === 'p3'; })[0].steps || []).forEach(function (s) { s.status = 'done'; });
    store.save(st2);
    const today2 = loadPage('pages/child/today/today.js', {});
    const g2 = today2.data.groups.filter(function (x) { return x.id === 'p3'; })[0];
    assert.strictEqual(g2.allDone, true);
    assert.strictEqual(g2.btnText, '这部分做好啦', '全部做完文案不再写「今天」');
    const st3 = store.load();
    st3.plans.filter(function (p) { return p.id === 'p3'; })[0].steps.forEach(function (s) {
        assert.strictEqual(s.scheduled_date, TODAY, '旧数据排到明天的步骤统一改为今天');
    });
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
    await stepAsync('已完成的听写重新点开：进入回听（播这一步自己的词，不播小结语音），自动往下读，可点词 / 上一个 / 下一个 / 从头听一遍', async function () {
        seedState();
        const st = store.load();
        st.plans[0].steps[0].status = 'done';
        st.plans[0].steps[1].status = 'done';
        store.save(st);
        audio.played.length = 0;
        const page = loadHomework({ itemId: 'p1', review: '1' });
        assert.strictEqual(page.data.mode, 'review', '不再播今日小结，改走回听');
        assert.strictEqual(page.data.reviewCount, 5);
        assert.strictEqual(page.data.reviewGroups.length, 1);
        assert.strictEqual(page.data.reviewGroups[0].words.length, 5);
        assert.deepStrictEqual(dictPlayed(), [SRC['妈妈']], '一进来先读这个任务自己的第 1 个词');
        assert.strictEqual(playedVoice('summary').length, 0, '不应播小结语音');
        assert.strictEqual(page.data.reviewGroups[0].words[0].cls, 'on');
        assert.strictEqual(page.data.reviewCanPrev, false);
        assert.strictEqual(page.data.reviewCanNext, true);
        // 读完自动接着读下一个词
        fireEnded();
        await new Promise(function (r) { setTimeout(r, 640); });
        assert.strictEqual(page.data.reviewGroups[0].words[0].cls, 'done');
        assert.strictEqual(page.data.reviewGroups[0].words[1].cls, 'on');
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['他们'], '自动往下读第 2 个词');
        // 下一个 / 上一个
        page.reviewNext();
        assert.strictEqual(page.data.reviewGroups[0].words[2].cls, 'on');
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['看见']);
        page.reviewPrev();
        assert.strictEqual(page.data.reviewGroups[0].words[1].cls, 'on');
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['他们']);
        // 点某个词：只读这个词
        page.tapReviewWord({ currentTarget: { dataset: { i: 4 } } });
        assert.strictEqual(page.data.reviewGroups[0].words[4].cls, 'on');
        assert.strictEqual(page.data.reviewCanNext, false);
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['哪里']);
        // 从头听一遍：回到第 1 个词并继续自动往下读
        page.reviewAgain();
        assert.strictEqual(page.data.reviewGroups[0].words[0].cls, 'on');
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
        fireEnded();
        await new Promise(function (r) { setTimeout(r, 640); });
        assert.strictEqual(page.data.reviewGroups[0].words[1].cls, 'on');
        cleanup(page);
    });

    await stepAsync('已完成的听写：重新听写（单组）——可暂停继续，逐词读两遍 20/18 秒，读完回到回听；不改完成状态、不发星、不记时长', async function () {
        seedState();
        const st = store.load();
        st.plans[0].steps[0].status = 'done';
        st.plans[0].steps[1].status = 'done';
        store.save(st);
        const before = store.load();
        audio.played.length = 0;
        const page = loadHomework({ itemId: 'p1', review: '1' });
        assert.strictEqual(page.data.mode, 'review');
        page.startRedo();
        assert.strictEqual(page.data.mode, 'redo', '回听页点「重新听写」进入重新听写');
        assert.strictEqual(page.data.practice, true);
        assert.strictEqual(page.data.isDictation, true);
        assert.strictEqual(page.data.dict.stage, 'idle');
        assert.strictEqual(page.data.dict.btnText, '开始听写');
        assert.strictEqual(page.data.dict.total, 5);
        assert.strictEqual(page.data.redoGroupText, '', '只有一组时不显示组号');
        assert.strictEqual(page.data.stepTitle, '听写第 1 单元 挑的易错词 第 1 组（5 个）');
        assert.strictEqual(page.data.paused, false);
        assert.strictEqual(page.currentIdx, -1, '重新听写不挂在待做步骤上');
        assert.strictEqual(page.running, false, '重新听写不启动写作业计时');
        // 点「开始听写」先播开始鼓励，说完再读第 1 个词
        startDict(page);
        assert.strictEqual(page.data.dict.stage, 'first');
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
        assert.strictEqual(page.running, false, '开始听写仍不计时');
        // 暂停一下留在重听页：停播报，点「继续听写」从当前词接着听（不启动计时）
        page.pauseStep();
        assert.strictEqual(page.data.paused, true);
        assert.strictEqual(page.data.dict.stage, 'paused');
        assert.strictEqual(page.data.dict.btnText, '继续听写');
        page.startDictation();
        assert.strictEqual(page.data.paused, false);
        assert.strictEqual(page.data.dict.stage, 'first');
        assert.strictEqual(dictPlayed()[dictPlayed().length - 1], SRC['妈妈']);
        assert.strictEqual(page.running, false);
        // 5 个词逐词走完（每词两遍、20 秒 / 18 秒）→ 全部读完 + 结尾提示音
        for (let w = 0; w < 5; w++) completeWord(page);
        assert.strictEqual(page.data.dict.stage, 'done', '5 个词读完');
        assert.strictEqual(lastAudio().src, END, '读完播结尾提示音');
        fireEnded();
        assert.strictEqual(page.data.mode, 'review', '读完回到回听页');
        assert.strictEqual(page.data.practice, false);
        assert.strictEqual(page.data.reviewGroups.length, 1);
        assert.strictEqual(playedVoice('dict_done').length, 0, '重新听写不播结束鼓励、不弹小结');
        assert.strictEqual(page.data.reviewGroups[0].words[0].cls, '', '回到回听不自动从头播（不高亮当前词）');
        const after = store.load();
        const p1 = after.plans.filter(function (p) { return p.id === 'p1'; })[0];
        assert.strictEqual(p1.steps[0].status, 'done');
        assert.strictEqual(p1.steps[1].status, 'done');
        assert.strictEqual(after.stars, before.stars, '重新听写不发星');
        assert.strictEqual(after.sessions.length, before.sessions.length, '重新听写不记时长');
        cleanup(page);
    });

    await stepAsync('重新听写（整组多步）：一组读完停在下一组的「开始听写」，最后一组读完回到回听；中途「先不听了」随时退出', async function () {
        seedState();
        const st = store.load();
        st.plans[0].steps[0].status = 'done';
        st.plans[0].steps[1].status = 'done';
        st.plans[0].steps.push({
            id: 's3', seq: 3, title_child: '听写第 2 组', est_min: 6, guide: '',
            verify_mode: 'program_read', task_kind: 'dictation', words: ['看见', '我们'],
            scheduled_date: TODAY, status: 'done',
        });
        store.save(st);
        const before = store.load();
        audio.played.length = 0;
        const page = loadHomework({ itemId: 'p1', review: '1' });
        assert.strictEqual(page.data.reviewGroups.length, 2, '回听页列出 2 个已完成的听写步骤');
        assert.strictEqual(page.data.reviewCount, 7);
        page.startRedo();
        assert.strictEqual(page.data.mode, 'redo');
        assert.strictEqual(page.data.redoGroupText, '第 1 组 / 共 2 组');
        assert.strictEqual(page.data.dict.total, 5);
        assert.strictEqual(page.data.stepTitle, '听写第 1 单元 挑的易错词 第 1 组（5 个）');
        startDict(page);
        for (let i = 0; i < 5; i++) completeWord(page);
        assert.strictEqual(page.data.dict.stage, 'done');
        fireEnded();   // 结尾提示音播完 → 进入第 2 组，停在「开始听写」
        assert.strictEqual(page.data.mode, 'redo');
        assert.strictEqual(page.data.redoGroupText, '第 2 组 / 共 2 组');
        assert.strictEqual(page.data.dict.stage, 'idle');
        assert.strictEqual(page.data.dict.btnText, '开始听写');
        assert.strictEqual(page.data.dict.total, 2);
        assert.strictEqual(page.data.stepTitle, '听写第 2 组');
        startDict(page);
        for (let i = 0; i < 2; i++) completeWord(page);
        assert.strictEqual(page.data.dict.stage, 'done');
        fireEnded();
        assert.strictEqual(page.data.mode, 'review', '最后一组读完回到回听');
        assert.strictEqual(page.data.reviewGroups.length, 2);
        assert.strictEqual(page.data.reviewCanPrev, false);
        // 再进一次，中途「先不听了，回听」→ 停掉播报回回听，不发星不记时长
        page.startRedo();
        startDict(page);
        assert.strictEqual(page.data.dict.stage, 'first');
        page.exitRedo();
        assert.strictEqual(page.data.mode, 'review');
        assert.strictEqual(page.data.practice, false);
        assert.ok(lastAudio().stopped >= 1, '退出重新听写要停掉正在播的音频');
        const after = store.load();
        assert.strictEqual(after.stars, before.stars);
        assert.strictEqual(after.sessions.length, before.sessions.length);
        cleanup(page);
    });

    await stepAsync('音频接口既不结束也不报错（空壳环境）→ 看门狗超时后自动退回家长读词，不让孩子干等', async function () {
        seedState();
        audio.played.length = 0;
        const page = loadHomework();
        page.clipTimeoutMs = 25;
        page.startDictation();
        assert.strictEqual(page.data.dict.stage, 'starting');
        fireEnded(); // 开始鼓励正常结束；词音频进入看门狗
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
