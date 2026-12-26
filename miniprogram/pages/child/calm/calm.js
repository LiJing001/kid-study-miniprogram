// 孩子端 · 冷静角（一键可达；不追问、不评价、不扣星、不记不良行为）
const store = require('../../../utils/store.js');
const voice = require('../../../utils/voice.js');

const EMOTIONS = [
    { key: 'angry', label: '生气' },
    { key: 'wronged', label: '委屈' },
    { key: 'anxious', label: '着急' },
    { key: 'unsure', label: '说不清' },
];

const THINGS = [
    { key: 'water', label: '喝一口水' },
    { key: 'draw', label: '画乱线 30 秒' },
    { key: 'pillow', label: '抱紧抱枕捶两下' },
    { key: 'window', label: '看窗外 30 秒' },
    { key: 'hug', label: '找家长抱一下' },
];

Page({
    data: {
        step: 'emotion',
        emotions: EMOTIONS.map((e) => ({ key: e.key, label: e.label, active: false })),
        things: THINGS,
        thingIndex: -1,
        selectedEmotion: '',
        breathPhase: '吸气',
        breathHint: '跟着圆圈，轻轻吸气',
        breathRound: 1,
        thingsLeft: 30,
    },

    onLoad() {
        this.startedAt = Date.now();
        this.emotion = '';
        this.breathElapsed = 0;
        this.thingsElapsed = 0;
        this.thing = '';
        this.breathStarted = false;
        this.thingsStarted = false;
        this.saved = false;
        this.breathTimer = null;
        this.thingsTimer = null;
        // 语音交互：进冷静角先轻声说一句（不催、不追问）
        voice.say('calm_welcome');
    },

    onShow() {
        if (this.data.step === 'breath' && this.breathStarted && !this.breathTimer) this.runBreath();
        if (this.data.step === 'things' && this.thingsStarted && !this.thingsTimer) this.runThings();
    },

    onHide() {
        this.stopTimers();
    },

    onUnload() {
        this.stopTimers();
        if (!this.saved) this.saveLog('leave');
    },

    stopTimers() {
        if (this.breathTimer) {
            clearInterval(this.breathTimer);
            this.breathTimer = null;
        }
        if (this.thingsTimer) {
            clearInterval(this.thingsTimer);
            this.thingsTimer = null;
        }
    },

    chooseEmotion(e) {
        const label = e.currentTarget.dataset.label;
        this.emotion = label;
        const emotions = this.data.emotions.map((x) => ({ key: x.key, label: x.label, active: x.label === label }));
        this.setData({ selectedEmotion: label, emotions: emotions, step: 'breath', breathRound: 1, breathPhase: '吸气', breathHint: '跟着圆圈，轻轻吸气' });
        this.startBreath();
        voice.say('calm_breath');
    },

    startBreath() {
        this.stopTimers();
        this.breathElapsed = 0;
        this.breathStarted = true;
        this.runBreath();
    },

    runBreath() {
        if (this.breathTimer) return;
        this.breathTimer = setInterval(() => {
            this.breathElapsed += 1;
            if (this.breathElapsed >= 30) {
                this.stopTimers();
                this.startThings();
                return;
            }
            const round = Math.floor(this.breathElapsed / 10) + 1;
            const inRound = this.breathElapsed % 10;
            const inhale = inRound < 4;
            this.setData({
                breathRound: round,
                breathPhase: inhale ? '吸气' : '呼气',
                breathHint: inhale ? '跟着圆圈，轻轻吸气' : '轻轻呼气，肩膀松下来',
            });
        }, 1000);
    },

    skipBreath() {
        this.stopTimers();
        this.startThings();
    },

    startThings() {
        this.stopTimers();
        this.thingsElapsed = 0;
        this.thingsStarted = true;
        this.setData({ step: 'things', thingsLeft: 30 });
        this.runThings();
        voice.say('calm_thing');
    },

    runThings() {
        if (this.thingsTimer) return;
        this.thingsTimer = setInterval(() => {
            this.thingsElapsed += 1;
            const left = Math.max(0, 30 - this.thingsElapsed);
            if (left <= 0) {
                this.stopTimers();
                this.goAsk();
                return;
            }
            this.setData({ thingsLeft: left });
        }, 1000);
    },

    chooseThing(e) {
        const idx = Number(e.currentTarget.dataset.index);
        const t = this.data.things[idx];
        if (!t) return;
        this.thing = t.label;
        this.setData({ thingIndex: idx });
    },

    goAskNow() {
        this.stopTimers();
        this.goAsk();
    },

    goAsk() {
        this.setData({ step: 'ask' });
        voice.say('calm_ask');
    },

    saveLog(choice) {
        if (this.saved) return;
        this.saved = true;
        try {
            const state = store.load();
            state.calmLogs = state.calmLogs || [];
            state.calmLogs.unshift({
                at: this.startedAt,
                end_at: Date.now(),
                seconds: Math.max(1, Math.round((Date.now() - this.startedAt) / 1000)),
                emotion: this.emotion || '说不清',
                thing: this.thing || '',
                choice: choice || 'back',
            });
            if (state.calmLogs.length > 200) state.calmLogs.length = 200;
            store.save(state);
        } catch (e) {}
    },

    finishBack() {
        this.stopTimers();
        this.saveLog('back');
        voice.say('calm_back');
        this.close();
    },

    finishParent() {
        this.stopTimers();
        this.saveLog('parent');
        voice.say('calm_parent');
        this.close();
    },

    close() {
        const pages = getCurrentPages();
        if (pages.length > 1) {
            wx.navigateBack();
        } else {
            wx.reLaunch({ url: '/pages/child/today/today' });
        }
    },
});
