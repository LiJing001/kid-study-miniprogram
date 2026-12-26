// 孩子端 · 写作业模式（全屏整页，2A：孩子自己点「我做好了」，不等家长）
// 听写步骤：程序用本机离线音频逐词播报（读一遍 → 留时间写 → 再读一遍），播不出来时退回家长读词
// 已完成的听写任务再次点开：进复习模式回听这一步自己的词（点词/上一个/下一个/从头听一遍）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const fb = require('../../../utils/feedback.js');
const dictAudio = require('../../../data/dict-audio.js');
const voice = require('../../../utils/voice.js');

const VERIFY_TIPS = {
    parent_read: '这一步要请爸爸妈妈来读词',
    parent_confirm: '做完请爸爸妈妈看一眼',
    parent_sign: '写完请爸爸妈妈签个字',
};

const DICT_FIRST_WAIT = 20;   // 第一遍读完留给写的时间（秒）
const DICT_SECOND_WAIT = 18;  // 第二遍读完留给检查的时间（秒）
const DICT_PLAYING = ['starting', 'first', 'write1', 'again', 'write2'];
const REVIEW_GAP_MS = 600;    // 回听：两个词之间的停顿

// iOS 静音开关：从基础库 2.3.0 起 InnerAudioContext.obeyMuteSwitch 属性已不生效，
// 必须用 wx.setInnerAudioOption 统一设置，否则手机拨到静音时听写完全没声音。
let audioOptionReady = false;
function tuneAudio() {
    if (audioOptionReady) return;
    audioOptionReady = true;
    try {
        if (typeof wx !== 'undefined' && typeof wx.setInnerAudioOption === 'function') {
            wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true });
        }
    } catch (e) {}
}

function emptyDict() {
    return {
        show: false, total: 0, index: 0, stage: 'idle', label: '',
        stageTitle: '', stageText: '', countText: '', pips: [], btnText: '',
        canReplay: false, canPrev: false, canNext: false,
    };
}

function hasDictWords(step) {
    return !!step && step.task_kind === 'dictation' && step.verify_mode === 'program_read' && !!(step.words && step.words.length);
}

Page({
    data: {
        mode: 'loading',
        itemTitle: '',
        stepNo: 0,
        stepTotal: 0,
        dots: [],
        stepTitle: '',
        stepEst: 0,
        guide: '',
        clockText: '00:00',
        elapsedMin: 0,
        hint: '',
        needsParent: false,
        parentTip: '',
        parentWords: [],
        revealWords: false,
        calledParent: false,
        askedMore: false,
        resting: false,
        paused: false,
        isDictation: false,
        dict: emptyDict(),
        dictHint: '',
        feedback: { heading: '', body: '', stars: 0, nextLabel: '' },
        summary: { totalMin: 0, starsEarned: 0, doneLines: [], starsText: '' },
        reviewGroups: [],
        reviewCount: 0,
        reviewTotalText: '',
        reviewCanPrev: false,
        reviewCanNext: false,
        practice: false,
        redoGroupText: '',
    },

    onLoad(options) {
        tuneAudio();
        this.itemId = (options && options.itemId) || '';
        this.startStepId = (options && options.stepId) || '';
        this.reviewRequested = String((options && options.review) || '') === '1';
        this.elapsed = 0;
        this.targetSec = 0;
        this.running = false;
        this.recorded = false;
        this.finished = false;
        this.ready = false;
        this.currentIdx = -1;
        this.clip = null;
        this.dictTimer = null;
        this.dictWords = [];
        this.dictIndex = 0;
        this.dictRound = 1;
        this.dictLeft = 0;
        this.dictBroken = false;
        this.dictResumeAfterRest = false;
        this.spokenMid5 = false;    // 语音鼓励：这一步的 5 分钟提醒是否说过
        this.spokenMid10 = false;   // 10 分钟提醒
        this.spokenNear = false;    // 结束前 1 分钟提醒
        this.reviewWords = [];
        this.reviewIndex = -1;
        this.reviewAuto = false;
        this.reviewTimer = null;
        this.redoGroups = [];      // 重新听写：按组（原听写步骤）逐组再听一遍
        this.redoGroupIdx = 0;
        this.runtime = { startAt: Date.now(), pauses: 0, calledParent: 0, activeSeconds: 0, doneCount: 0, stars: 0, estBank: 0 };
        this.init();
    },

    onShow() {
        if (this.ready && this.data.mode === 'work' && this.currentIdx >= 0 && !this.data.askedMore && !this.data.resting && !this.data.paused && !this.running) {
            this.startTimer();
        }
    },

    onHide() {
        this.pauseDict();
        this.stopTimer();
        if (this.data.mode === 'review') {
            this.stopReviewTimer();
            this.stopClip();
            this.reviewAuto = false;
        }
    },

    onUnload() {
        this.stopReviewTimer();
        this.stopDictTimer();
        this.stopClip();
        this.stopTimer();
        if (this.feedbackTimer) {
            clearTimeout(this.feedbackTimer);
            this.feedbackTimer = null;
        }
        if (this.ready && !this.finished && this.data.mode !== 'summary' && this.data.mode !== 'invalid' && this.data.mode !== 'review' && this.data.mode !== 'redo') {
            this.recordSession(true);
        }
    },

    init() {
        const now = dateUtil.nowParts();
        this.today = now.date;
        const state = store.load();
        const item = (state.plans || []).filter((p) => p.id === this.itemId)[0];
        this.ready = true;
        if (!item) {
            this.setData({ mode: 'invalid' });
            return;
        }
        this.item = item;
        // 与任务页一致：列出这个任务的全部步骤（不按日期拆分），孩子可以直接做
        const todaySteps = (item.steps || [])
            .slice()
            .sort((a, b) => (a.seq || 0) - (b.seq || 0));
        this.steps = todaySteps;
        this.setData({ itemTitle: item.title, stepTotal: todaySteps.length });
        if (!todaySteps.length) {
            this.setData({ mode: 'invalid' });
            return;
        }
        // 已完成的词语（听写）任务再次点开 → 回听这一步/这个任务自己的词，不再播小结语音
        if (this.reviewRequested && this.showReview()) return;
        let startIdx = -1;
        for (let i = 0; i < todaySteps.length; i++) {
            if (todaySteps[i].status !== 'done') {
                startIdx = i;
                break;
            }
        }
        if (startIdx < 0) {
            this.showSummary();
            return;
        }
        if (this.startStepId) {
            for (let i = 0; i < todaySteps.length; i++) {
                if (todaySteps[i].id === this.startStepId && todaySteps[i].status !== 'done') {
                    startIdx = i;
                    break;
                }
            }
        }
        this.beginStep(startIdx);
    },

    beginStep(idx, quiet) {
        this.stopTimer();
        this.stopDictTimer();
        this.stopClip();
        if (this.feedbackTimer) {
            clearTimeout(this.feedbackTimer);
            this.feedbackTimer = null;
        }
        const step = this.steps[idx];
        this.currentIdx = idx;
        this.elapsed = 0;
        this.spokenMid5 = false;
        this.spokenMid10 = false;
        this.spokenNear = false;
        this.targetSec = Math.max(60, (step.est_min || 1) * 60);

        let prevMin = 0;
        if (idx > 0) {
            const prev = this.steps[idx - 1];
            if (prev && prev.status === 'done') prevMin = Math.max(1, Math.round(prev.actual_min || prev.est_min || 1));
        }
        const doneBefore = this.steps.filter((s, i) => i < idx && s.status === 'done').length;
        const hint = fb.encourageAtStart({ isFirst: doneBefore === 0, prevMin: prevMin });
        const parentTip = VERIFY_TIPS[step.verify_mode] || '';
        const dots = this.steps.map((s, i) => ({
            i: i,
            cls: s.status === 'done' ? 'done' : (i === idx ? 'cur' : ''),
        }));

        // 听写步骤：有词表且为程序播报模式 → 走播报流程
        const isDict = hasDictWords(step);
        this.dictWords = isDict ? step.words.slice() : [];
        this.dictIndex = 0;
        this.dictRound = 1;
        this.dictLeft = 0;
        this.dictBroken = false;
        this.dictResumeAfterRest = false;
        const dict = isDict
            ? this.composeDict({
                stage: 'idle', stageTitle: '听写播报', countdown: 0, canReplay: false, btnText: '开始听写',
                stageText: '准备好了就开始。小步星球会把词一个一个读给你听，每个词读两遍，中间留时间给你写。',
            })
            : emptyDict();

        this.setData({
            mode: 'work',
            stepNo: idx + 1,
            stepTotal: this.steps.length,
            dots: dots,
            stepTitle: step.title_child,
            stepEst: step.est_min,
            guide: step.guide || '',
            clockText: '00:00',
            elapsedMin: 0,
            hint: hint,
            needsParent: !!parentTip,
            parentTip: parentTip,
            parentWords: step.verify_mode === 'parent_read' ? (step.words || []) : [],
            revealWords: false,
            calledParent: false,
            askedMore: false,
            resting: false,
            paused: false,
            isDictation: isDict,
            dict: dict,
            dictHint: '',
        });
        // 语音交互：进入一步先说话（要家长帮忙的步骤先说请家长；放一放跳过的那一步由「跳步」自己说话）
        if (!quiet) {
            const remaining = this.steps.filter((s) => s.status !== 'done').length;
            const startKey = parentTip
                ? 'need_parent'
                : (remaining <= 1 ? 'start_last' : (doneBefore === 0 ? 'start_first' : 'start_next'));
            this.speak(startKey);
        }
        this.startTimer();
    },

    // 说一句鼓励语音；若听写播报正在读词，先暂停听写，避免两路声音叠在一起
    speak(key) {
        if (this.isDictPlaying()) this.pauseDict();
        return voice.say(key);
    },

    // ---------- 暂停 / 继续（页内停留，不跳走） ----------

    pauseStep() {
        if (!this.isDictMode() || this.data.paused) return;
        if (this.data.mode === 'work') this.stopTimer();
        if (this.data.isDictation && !this.dictBroken && this.data.dict.stage !== 'done') {
            this.stopDictTimer();
            this.stopClip();
            voice.stop();
            this.setDict({
                stage: 'paused', stageTitle: '听写暂停了', countdown: 0, canReplay: false, btnText: '继续听写',
                stageText: '先停一下啦，想继续的时候点「继续听写」，从当前这个词接着听。',
            });
        }
        this.setData({ paused: true, resting: false });
        this.speak('pause_leave');
    },

    resumeStep() {
        if (this.data.mode !== 'work' || !this.data.paused) return;
        // 听写正在进行中被暂停（stage=paused）→ 从当前词接着听；已读完（done）或播报失败（broken）→ 只恢复计时，不再重播
        if (this.data.isDictation && this.data.dict.stage === 'paused') {
            this.startDictation();
            return;
        }
        this.setData({ paused: false });
        this.startTimer();
        this.speak('resume_rest');
    },

    // ---------- 听写播报（离线音频：逐词读两遍） ----------

    composeDict(patch) {
        const prev = (this.data && this.data.dict) || emptyDict();
        const d = Object.assign({}, prev, { show: true, total: this.dictWords.length }, patch || {});
        const total = this.dictWords.length;
        const active = DICT_PLAYING.indexOf(d.stage) >= 0 || d.stage === 'paused';
        d.index = this.dictIndex;
        d.label = total ? '第 ' + Math.min(this.dictIndex + 1, total) + ' / ' + total + ' 个词' : '';
        d.countText = d.countdown > 0 ? '还有 ' + d.countdown + ' 秒' : '';
        d.canPrev = total > 1 && this.dictIndex > 0;
        d.canNext = total > 1 && this.dictIndex < total - 1;
        if (!d.stageTitle) d.stageTitle = d.stage === 'done' ? '全部读完啦' : (d.stage === 'idle' ? '听写播报' : d.label);
        const pips = [];
        for (let i = 0; i < total; i++) {
            let cls = '';
            if (d.stage === 'done' || i < this.dictIndex) cls = 'done';
            else if (i === this.dictIndex && active) cls = 'cur';
            pips.push({ i: i, cls: cls });
        }
        d.pips = pips;
        return d;
    },

    setDict(patch) {
        if (!this.dictWords || !this.dictWords.length) return;
        this.setData({ dict: this.composeDict(patch) });
    },

    // 听写播报允许在写作业（work）与重新听写（redo）两种模式下跑
    isDictMode() {
        const m = this.data.mode;
        return m === 'work' || m === 'redo';
    },

    isDictPlaying() {
        return this.isDictMode() && DICT_PLAYING.indexOf(this.data.dict.stage) >= 0;
    },

    startDictation() {
        if (!this.data.isDictation || !this.isDictMode() || this.dictBroken) return;
        const stage = this.data.dict.stage;
        if (stage === 'idle') {
            this.startWithEncouragement();
            return;
        }
        if (stage === 'paused') {
            if (this.data.paused) this.setData({ paused: false });
            if (this.data.mode === 'work') this.startTimer();   // 重新听写不计时
            this.playWord();
        }
    },

    // 第一次点「开始听写」：先播一句开始鼓励，说完再读第一个词
    startWithEncouragement() {
        if (this.dictBroken || !this.isDictMode() || this.data.dict.stage !== 'idle') return;
        this.stopDictTimer();
        this.setDict({
            stage: 'starting', stageTitle: '准备好了', countdown: 0, canReplay: false, btnText: '',
            stageText: '先听一句鼓励，马上开始读词。',
        });
        const self = this;
        const go = function () {
            if (self.dictBroken || !self.isDictMode() || self.data.dict.stage !== 'starting') return;
            self.playWord();
        };
        if (!voice.say('dict_start', { onDone: go })) go();
    },

    // 播当前词的第一遍
    playWord() {
        if (!this.data.isDictation || !this.isDictMode() || this.dictBroken) return;
        this.stopDictTimer();
        this.dictRound = 1;
        this.dictLeft = 0;
        const word = this.dictWords[this.dictIndex];
        const src = dictAudio.srcFor(word);
        if (!src) {
            this.breakDict();
            return;
        }
        this.setDict({
            stage: 'first', stageTitle: '', countdown: 0, canReplay: true, btnText: '',
            stageText: '听一听，记住这个词，然后写在本子上。',
        });
        if (!this.playClip(src, () => this.startWrite(1))) this.breakDict();
    },

    // 读完留时间写：round 1 → 20 秒后读第二遍；round 2 → 18 秒后轮到下一个词
    startWrite(round) {
        if (this.dictBroken || !this.isDictMode()) return;
        const sec = round === 1 ? DICT_FIRST_WAIT : DICT_SECOND_WAIT;
        this.dictRound = round;
        this.dictLeft = sec;
        this.setDict({
            stage: round === 1 ? 'write1' : 'write2',
            stageTitle: '',
            countdown: sec,
            canReplay: true,
            btnText: '',
            stageText: round === 1 ? '写一写，等会儿再读一遍。' : '写好了就看一眼，下一个马上来。',
        });
        this.stopDictTimer();
        this.dictTimer = setInterval(() => {
            this.tickDict();
        }, 1000);
    },

    tickDict() {
        if (!this.isDictMode() || this.dictBroken) {
            this.stopDictTimer();
            return;
        }
        this.dictLeft -= 1;
        if (this.dictLeft > 0) {
            this.setDict({ countdown: this.dictLeft });
            return;
        }
        this.stopDictTimer();
        if (this.dictRound === 1) this.playAgain();
        else this.nextWord();
    },

    // 提示音「再听一遍」+ 再读一遍这个词
    // 提示音只是点缀：提示音播不出来也照样接着读词，不因此退回家长读词
    playAgain() {
        if (this.dictBroken || !this.isDictMode()) return;
        const wordSrc = dictAudio.srcFor(this.dictWords[this.dictIndex]);
        const promptSrc = dictAudio.promptSrc('again');
        this.setDict({
            stage: 'again', stageTitle: '', countdown: 0, canReplay: true, btnText: '',
            stageText: '再听一遍。',
        });
        const self = this;
        const afterPrompt = () => {
            if (!self.playClip(wordSrc, () => self.startWrite(2))) self.breakDict();
        };
        if (promptSrc) {
            if (!this.playClip(promptSrc, afterPrompt, { optional: true })) afterPrompt();
        } else {
            afterPrompt();
        }
    },

    nextWord() {
        this.dictIndex += 1;
        if (this.dictIndex >= this.dictWords.length) {
            this.finishDictation();
            return;
        }
        this.playWord();
    },

    finishDictation() {
        this.stopDictTimer();
        const redo = this.data.mode === 'redo';
        this.setDict({
            stage: 'done', stageTitle: '全部读完啦', countdown: 0, canReplay: false, btnText: '',
            stageText: redo
                ? '这一组读完啦，听一听有没有漏掉的。'
                : '检查一下有没有漏掉的，再看看每个字写全了没有，然后点「我做好了」。',
        });
        const endSrc = dictAudio.promptSrc('end');
        const self = this;
        if (redo) {
            // 重新听写：结尾提示音播完 → 还有下一组就等孩子点「开始听写」，没有就回到回听页（不弹小结、不发星、不记时长）
            const afterRedo = function () {
                if (self.data.mode === 'redo' && self.data.dict.stage === 'done') self.afterRedoGroup();
            };
            if (endSrc) {
                if (!this.playClip(endSrc, afterRedo, { silent: true, optional: true })) afterRedo();
            } else {
                afterRedo();
            }
            return;
        }
        const talk = function () {
            if (self.data.mode === 'work' && self.data.dict.stage === 'done') self.speak('dict_done');
        };
        if (endSrc) {
            if (!this.playClip(endSrc, talk, { silent: true, optional: true })) talk();
        } else {
            talk();
        }
    },

    // 重播当前词：读完后按当前轮次继续计时（round 1 重写 20 秒 / round 2 重等 18 秒）
    replayWord() {
        if (!this.data.isDictation || this.dictBroken || !this.isDictMode()) return;
        const stage = this.data.dict.stage;
        if (DICT_PLAYING.indexOf(stage) < 0) return;
        const round = (stage === 'write2' || stage === 'again') ? 2 : 1;
        this.stopDictTimer();
        this.stopClip();
        const wordSrc = dictAudio.srcFor(this.dictWords[this.dictIndex]);
        this.dictRound = round;
        this.dictLeft = 0;
        this.setDict({
            stage: 'first', stageTitle: '', countdown: 0, canReplay: true, btnText: '',
            stageText: '再听一遍这个词，听完接着写。',
        });
        if (!this.playClip(wordSrc, () => this.startWrite(round))) this.breakDict();
    },

    // 手动切换词语：上一个 / 下一个
    prevWord() {
        this.goWord(-1);
    },

    nextWordBtn() {
        this.goWord(1);
    },

    goWord(delta) {
        if (!this.data.isDictation || !this.isDictMode() || this.dictBroken) return;
        const stage = this.data.dict.stage;
        if (stage === 'done' || stage === 'broken') return;
        const next = this.dictIndex + delta;
        if (next < 0 || next >= this.dictWords.length) return;
        this.dictIndex = next;
        if (stage === 'idle' || stage === 'paused') {
            this.stopDictTimer();
            this.stopClip();
            this.setDict({});
            return;
        }
        // 正在播（或开始鼓励中）：停掉当前声音，改读刚切换到的这个词（第一遍）
        if (stage === 'starting') voice.stop();
        this.stopDictTimer();
        this.stopClip();
        this.dictRound = 1;
        this.dictLeft = 0;
        this.playWord();
    },

    // 离开页面 / 去休息 / 冷静角：暂停播报，回来点「继续听写」从当前这个词接着听
    pauseDict() {
        if (!this.data.isDictation || !this.isDictMode()) return;
        const stage = this.data.dict.stage;
        if (DICT_PLAYING.indexOf(stage) < 0) return;
        this.stopDictTimer();
        this.stopClip();
        voice.stop();
        this.setDict({
            stage: 'paused', stageTitle: '听写暂停了', countdown: 0, canReplay: false, btnText: '继续听写',
            stageText: '回来啦就点「继续听写」，从刚才这个词接着听。',
        });
    },

    // 音频播不出来（缺文件 / 环境不支持 / 播放出错）→ 退回家长读词
    breakDict() {
        this.stopDictTimer();
        this.stopClip();
        this.dictBroken = true;
        const step = this.steps[this.currentIdx] || {};
        this.setDict({
            stage: 'broken', stageTitle: '播报没声音', countdown: 0, canReplay: false, btnText: '',
            stageText: '这一步播报不了，请爸爸妈妈来读词。',
        });
        this.setData({
            paused: false,
            needsParent: true,
            parentTip: '播报没声音，请爸爸妈妈来读词：读一个，等孩子写完，再读下一个',
            revealWords: true,
            parentWords: (step.words || []).slice(),
            dictHint: '听不到声音时：先看看手机音量，关掉静音开关；如果是在电脑预览里，请用手机微信扫码打开。',
        });
    },

    stopDictTimer() {
        if (this.dictTimer) {
            clearInterval(this.dictTimer);
            this.dictTimer = null;
        }
    },

    // 播放一个音频片段；结束回调只触发一次；被 stopClip 取消后不再回调
    // opts.silent：播不出来也不退回家长读词（用于收尾提示音，词已经全部播完）
    // opts.optional：播不出来也继续往下走（用于「再听一遍」提示音，接着读词）
    // 兜底看门狗：既不触发 onEnded 也不触发 onError（例如环境把音频接口做成空壳）时按失败处理
    playClip(src, onDone, opts) {
        const silent = !!(opts && opts.silent);
        const optional = !!(opts && opts.optional);
        this.stopClip();
        voice.stop();   // 听写播报开始：先停掉鼓励语音，同一时间只留一路声音
        if (!src || typeof wx.createInnerAudioContext !== 'function') return false;
        tuneAudio();
        let ctx;
        try {
            ctx = wx.createInnerAudioContext();
        } catch (e) {
            return false;
        }
        const self = this;
        const token = { cancelled: false, ctx: ctx, timer: null };
        let settled = false;
        this.clip = token;
        const settle = function (ok) {
            if (settled || token.cancelled) return;
            settled = true;
            if (token.timer) {
                clearTimeout(token.timer);
                token.timer = null;
            }
            if (self.clip === token) self.clip = null;
            try { ctx.stop(); } catch (e) {}
            try { ctx.destroy(); } catch (e) {}
            if (ok || optional) {
                try { onDone(); } catch (e) { console.error(e); }
            } else if (!silent) {
                self.breakDict();
            }
        };
        const timeoutMs = this.clipTimeoutMs || (/p-end/.test(src) ? 9000 : (/p-again/.test(src) ? 4500 : 5000));
        token.timer = setTimeout(function () {
            token.timer = null;
            settle(false);
        }, timeoutMs);
        try {
            ctx.obeyMuteSwitch = false;
            ctx.autoplay = false;
            ctx.volume = 1;
            ctx.src = src;
            if (typeof ctx.onEnded === 'function') ctx.onEnded(function () { settle(true); });
            if (typeof ctx.onError === 'function') ctx.onError(function () { settle(false); });
            ctx.play();
        } catch (e) {
            token.cancelled = true;
            if (token.timer) {
                clearTimeout(token.timer);
                token.timer = null;
            }
            this.clip = null;
            try { ctx.destroy(); } catch (e2) {}
            return false;
        }
        return true;
    },

    stopClip() {
        const token = this.clip;
        this.clip = null;
        if (!token) return;
        token.cancelled = true;
        if (token.timer) {
            clearTimeout(token.timer);
            token.timer = null;
        }
        try { token.ctx.stop(); } catch (e) {}
        try { token.ctx.destroy(); } catch (e) {}
    },

    // ---------- 已完成的词语任务：回听这一步自己的词 ----------

    stopReviewTimer() {
        if (this.reviewTimer) {
            clearTimeout(this.reviewTimer);
            this.reviewTimer = null;
        }
    },

    markReview(cur) {
        const groups = (this.data.reviewGroups || []).map(function (rg) {
            return {
                k: rg.k,
                title: rg.title,
                words: rg.words.map(function (w) {
                    return { i: w.i, text: w.text, cls: w.i === cur ? 'on' : (w.i < cur ? 'done' : '') };
                }),
            };
        });
        this.setData({
            reviewGroups: groups,
            reviewCanPrev: cur > 0,
            reviewCanNext: cur >= 0 && cur < this.reviewWords.length - 1,
        });
    },

    playReviewAt(i, auto) {
        if (this.data.mode !== 'review') return;
        const word = this.reviewWords[i];
        if (!word) return;
        this.stopReviewTimer();
        this.reviewIndex = i;
        this.reviewAuto = !!auto;
        this.markReview(i);
        const self = this;
        const next = function () {
            if (self.data.mode !== 'review' || self.reviewIndex !== i || !self.reviewAuto) return;
            const ni = i + 1;
            if (ni >= self.reviewWords.length) {
                self.reviewAuto = false;
                return;
            }
            self.reviewTimer = setTimeout(function () {
                self.reviewTimer = null;
                if (self.data.mode === 'review' && self.reviewIndex === i && self.reviewAuto) self.playReviewAt(ni, true);
            }, REVIEW_GAP_MS);
        };
        if (!this.playClip(dictAudio.srcFor(word), next, { optional: true })) next();
    },

    showReview(quiet) {
        let picked = [];
        if (this.startStepId) {
            const hit = this.steps.filter((s) => s.id === this.startStepId && s.status === 'done')[0];
            if (hasDictWords(hit)) picked = [hit];
        }
        if (!picked.length) picked = this.steps.filter((s) => s.status === 'done' && hasDictWords(s));
        if (!picked.length) return false;
        const words = [];
        const groups = [];
        picked.forEach(function (s, gi) {
            const rg = { k: gi, title: s.title_child, words: [] };
            s.words.forEach(function (w) {
                if (!dictAudio.srcFor(w)) return;
                rg.words.push({ i: words.length, text: w, cls: '' });
                words.push(w);
            });
            if (rg.words.length) groups.push(rg);
        });
        if (!words.length) return false;
        this.stopTimer();
        this.stopDictTimer();
        this.stopClip();
        this.stopReviewTimer();
        voice.stop();
        this.reviewWords = words;
        this.reviewIndex = -1;
        this.reviewAuto = false;
        this.setData({
            mode: 'review',
            itemTitle: this.item.title || '写作业',
            stepTitle: picked.length === 1 ? picked[0].title_child : (this.item.title || '回听词语'),
            reviewGroups: groups,
            reviewCount: words.length,
            reviewTotalText: '这一步有 ' + words.length + ' 个词',
            reviewCanPrev: false,
            reviewCanNext: false,
            paused: false,
            resting: false,
            practice: false,
            redoGroupText: '',
        });
        if (!quiet) this.playReviewAt(0, true);
        return true;
    },

    // ---------- 已完成的听写任务：重新听写（多练一遍，不改完成状态、不发星、不记时长） ----------

    startRedo() {
        if (this.data.mode !== 'review') return;
        const src = this.data.reviewGroups || [];
        const groups = [];
        src.forEach(function (rg) {
            const words = (rg.words || []).map(function (w) { return w.text; });
            if (words.length) groups.push({ title: rg.title || '', words: words });
        });
        if (!groups.length) return;
        this.stopReviewTimer();
        this.stopClip();
        voice.stop();
        this.redoGroups = groups;
        this.redoGroupIdx = 0;
        this.loadRedoGroup(0);
    },

    // 装入第 gi 组词，停在「开始听写」等孩子点（第 1 组也一样）
    loadRedoGroup(gi) {
        const g = (this.redoGroups || [])[gi];
        if (!g) {
            this.backToReview();
            return;
        }
        this.redoGroupIdx = gi;
        this.stopDictTimer();
        this.stopClip();
        this.dictWords = g.words.slice();
        this.dictIndex = 0;
        this.dictRound = 1;
        this.dictLeft = 0;
        this.dictBroken = false;
        this.currentIdx = -1;   // 重新听写不挂在任何待做步骤上：不会改完成状态、不会触发小结/星星/时长
        const n = this.redoGroups.length;
        const dict = this.composeDict({
            stage: 'idle', stageTitle: '重新听写', countdown: 0, canReplay: false, btnText: '开始听写',
            stageText: '准备好了就开始。小步星球会把词一个一个读给你听，每个词读两遍；多练一遍，不记星星、不记时间。',
        });
        this.setData({
            mode: 'redo',
            practice: true,
            isDictation: true,
            paused: false,
            resting: false,
            askedMore: false,
            needsParent: false,
            parentTip: '',
            parentWords: [],
            revealWords: false,
            calledParent: false,
            dictHint: '',
            stepTitle: g.title || (this.item && this.item.title) || '听写',
            redoGroupText: n > 1 ? ('第 ' + (gi + 1) + ' 组 / 共 ' + n + ' 组') : '',
            dict: dict,
        });
    },

    // 一组读完（结尾提示音之后）：还有下一组 → 停到下一组的「开始听写」；最后一组 → 回到回听页
    afterRedoGroup() {
        if (this.data.mode !== 'redo') return;
        const next = this.redoGroupIdx + 1;
        if (next < (this.redoGroups || []).length) {
            this.loadRedoGroup(next);
            return;
        }
        this.backToReview();
    },

    backToReview() {
        this.stopDictTimer();
        this.stopClip();
        voice.stop();
        this.setData({ practice: false, paused: false, resting: false, needsParent: false, dictHint: '', askedMore: false });
        this.showReview(true);   // 回到回听页，不从头自动播
    },

    exitRedo() {
        if (this.data.mode !== 'redo') return;
        this.backToReview();
    },

    tapReviewWord(e) {
        if (this.data.mode !== 'review') return;
        const i = Number(e.currentTarget.dataset.i);
        if (isNaN(i) || !this.reviewWords[i]) return;
        this.stopReviewTimer();
        this.stopClip();
        this.reviewAuto = false;
        this.reviewIndex = i;
        this.markReview(i);
        this.playClip(dictAudio.srcFor(this.reviewWords[i]), function () {}, { optional: true });
    },

    reviewPrev() {
        if (this.data.mode !== 'review') return;
        const i = this.reviewIndex - 1;
        if (i < 0) return;
        this.stopReviewTimer();
        this.stopClip();
        this.playReviewAt(i, false);
    },

    reviewNext() {
        if (this.data.mode !== 'review') return;
        const i = this.reviewIndex + 1;
        if (i >= this.reviewWords.length) return;
        this.stopReviewTimer();
        this.stopClip();
        this.playReviewAt(i, false);
    },

    reviewAgain() {
        if (this.data.mode !== 'review') return;
        this.stopReviewTimer();
        this.stopClip();
        this.playReviewAt(0, true);
    },

    // ---------- 计时与流程 ----------

    startTimer() {
        if (this.running) return;
        this.running = true;
        this.timer = setInterval(() => {
            this.tick();
        }, 1000);
    },

    stopTimer() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.running = false;
    },

    tick() {
        this.elapsed += 1;
        this.runtime.activeSeconds += 1;
        const mm = Math.floor(this.elapsed / 60);
        const ss = this.elapsed % 60;
        const clockText = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
        if (this.elapsed >= this.targetSec && !this.data.askedMore && this.data.mode === 'work' && !this.data.resting) {
            this.stopTimer();
            this.setData({ clockText: clockText, elapsedMin: mm, askedMore: true });
            this.speak('timeup');
            return;
        }
        this.setData({ clockText: clockText, elapsedMin: mm });
        if (this.data.mode !== 'work' || this.data.resting) return;

        // 语音鼓励：结束前 1 分钟（优先，不跟 5 分钟提醒撞在一起）、做了 5 分钟、做了 10 分钟
        const left = this.targetSec - this.elapsed;
        if (left <= 60 && left > 0 && this.targetSec > 120 && !this.spokenNear) {
            this.spokenNear = true;
            this.speak('nearly_done');
            return;
        }
        if (this.elapsed === 300 && !this.spokenMid5) {
            this.spokenMid5 = true;
            this.speak('mid_5');
        } else if (this.elapsed === 600 && !this.spokenMid10) {
            this.spokenMid10 = true;
            this.speak('mid_10');
        }
    },

    moreTwo() {
        this.targetSec = Math.max(this.targetSec, this.elapsed) + 120;
        this.spokenNear = false;   // 再 2 分钟：结束前 1 分钟再提醒一次
        this.setData({ askedMore: false });
        this.startTimer();
        this.speak('more_2min');
    },

    restNow() {
        this.stopTimer();
        if (this.isDictPlaying()) {
            this.dictResumeAfterRest = true;
            this.pauseDict();
        }
        this.setData({ askedMore: false, resting: true });
        this.speak('rest');
    },

    resumeFromRest() {
        if (this.elapsed >= this.targetSec) this.targetSec = this.elapsed + 120;
        this.setData({ resting: false });
        this.startTimer();
        if (this.dictResumeAfterRest) {
            this.dictResumeAfterRest = false;
            if (this.data.dict.stage === 'paused') {
                this.playWord();   // 听写自动接着播当前词：词的声音本身就是反馈，不再叠一句
                return;
            }
        }
        voice.say('resume_rest');
    },

    doneStep() {
        if (this.data.mode !== 'work' || this.data.resting || this.data.paused) return;
        this.stopDictTimer();
        this.stopClip();
        this.dictResumeAfterRest = false;
        this.stopTimer();
        const idx = this.currentIdx;
        const step = this.steps[idx];
        const actualMin = Math.max(1, Math.round(this.elapsed / 60));

        const state = store.load();
        const item = (state.plans || []).filter((p) => p.id === this.itemId)[0];
        if (item) {
            (item.steps || []).forEach((s) => {
                if (s.id === step.id) {
                    s.status = 'done';
                    s.done_at = Date.now();
                    s.actual_min = actualMin;
                }
            });
        }
        step.status = 'done';
        step.actual_min = actualMin;

        // 星星：每累计约 10 分钟得 1 颗；整个任务做完时至少 1 颗（只增不减）
        this.runtime.estBank += step.est_min || 0;
        const allDoneNow = this.steps.every((s) => s.status === 'done');
        let starAwarded = Math.floor(this.runtime.estBank / 10) - this.runtime.stars;
        if (allDoneNow && this.runtime.stars === 0 && starAwarded <= 0) starAwarded = 1;
        if (starAwarded > 0) {
            store.addStars(state, starAwarded, '写作业：' + step.title_child);
            this.runtime.stars += starAwarded;
        }
        store.save(state);
        this.runtime.doneCount += 1;

        const fbData = fb.stepFeedback({
            step: { task_kind: step.task_kind, words: step.words, title_child: step.title_child, est_min: step.est_min },
            actualMin: actualMin,
            stepNo: idx + 1,
            starAwarded: starAwarded,
        });
        const hasNext = this.steps.some((s, i) => i > idx && s.status !== 'done');
        fbData.nextLabel = hasNext ? '下一步' : '看看小结';
        this.setData({ mode: 'feedback', feedback: fbData });
        this.speak('done_step');
        this.feedbackTimer = setTimeout(() => {
            this.feedbackTimer = null;
            if (this.data.mode === 'feedback') this.nextStep();
        }, 2400);
    },

    nextStep() {
        if (this.data.mode !== 'feedback') return;
        if (this.feedbackTimer) {
            clearTimeout(this.feedbackTimer);
            this.feedbackTimer = null;
        }
        let next = -1;
        for (let i = this.currentIdx + 1; i < this.steps.length; i++) {
            if (this.steps[i].status !== 'done') {
                next = i;
                break;
            }
        }
        if (next >= 0) {
            this.beginStep(next);
        } else {
            this.showSummary();
        }
    },

    skipStep() {
        this.stopDictTimer();
        this.stopClip();
        let next = -1;
        for (let i = this.currentIdx + 1; i < this.steps.length; i++) {
            if (this.steps[i].status !== 'done') {
                next = i;
                break;
            }
        }
        if (next < 0) {
            for (let i = 0; i < this.currentIdx; i++) {
                if (this.steps[i].status !== 'done') {
                    next = i;
                    break;
                }
            }
        }
        if (next < 0) {
            wx.showToast({ title: '这一步先留到下次，先回任务吧', icon: 'none' });
            return;
        }
        // 「放一放」这一步由 skip_step 说话，换到的新一步不再重复报开始
        voice.say('skip_step');
        this.beginStep(next, true);
    },

    callParent() {
        this.runtime.calledParent += 1;
        this.setData({ calledParent: true });
        wx.showToast({ title: '已经叫啦，等一等爸爸妈妈', icon: 'none' });
        this.speak('called_parent');
    },

    toggleWords() {
        this.setData({ revealWords: !this.data.revealWords });
    },

    goCalm() {
        wx.navigateTo({ url: '/pages/child/calm/calm?from=homework' });
    },

    recordSession(isPartial) {
        if (this.recorded) return;
        const activeMin = Math.round(this.runtime.activeSeconds / 60);
        if (activeMin < 1 && this.runtime.doneCount === 0) return;
        const state = store.load();
        const calmCount = (state.calmLogs || []).filter((c) => c.at >= this.runtime.startAt).length;
        const doneCount = (this.steps || []).filter((s) => s.status === 'done').length;
        state.sessions = state.sessions || [];
        state.sessions.unshift({
            id: store.newId('ws'),
            type: 'homework',
            item_id: this.itemId,
            title: this.data.itemTitle || '写作业',
            date: this.today,
            start_at: this.runtime.startAt,
            end_at: Date.now(),
            min: Math.max(1, activeMin),
            pauses: this.runtime.pauses,
            called_parent: this.runtime.calledParent,
            calm_count: calmCount,
            steps_done: doneCount,
            partial: !!isPartial,
        });
        if (state.sessions.length > 100) state.sessions.length = 100;
        store.save(state);
        this.recorded = true;
    },

    showSummary() {
        this.stopTimer();
        this.stopDictTimer();
        this.stopClip();
        this.finished = true;
        const doneSteps = this.steps.filter((s) => s.status === 'done');
        const doneLines = doneSteps.map((s) => s.title_child + '（约 ' + (s.actual_min || s.est_min) + ' 分钟）');
        const activeMin = Math.round(this.runtime.activeSeconds / 60);
        let totalMin = activeMin;
        if (totalMin < 1) {
            totalMin = doneSteps.reduce((a, s) => a + (s.actual_min || s.est_min || 0), 0);
        }
        this.recordSession(false);
        const starsEarned = this.runtime.stars;
        const starsText = starsEarned > 0
            ? '这次得到 ' + starsEarned + ' 颗星，已经记到你的星星罐里了。'
            : '这一部分已经做好啦，星星之前已经记过了。';
        this.setData({
            mode: 'summary',
            dots: this.steps.map((s, i) => ({ i: i, cls: 'done' })),
            summary: {
                totalMin: Math.max(1, totalMin),
                starsEarned: starsEarned,
                doneLines: doneLines,
                starsText: starsText,
            },
        });
        voice.say('summary');
    },

    backToday() {
        wx.navigateBack({
            fail() {
                wx.reLaunch({ url: '/pages/child/today/today' });
            },
        });
    },

    goStarsPage() {
        wx.reLaunch({ url: '/pages/child/stars/stars' });
    },
});
