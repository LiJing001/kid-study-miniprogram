// 孩子端 · 专注段（10 / 15 分钟；无刺耳铃；到点询问「还想再做一会儿吗」）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const fb = require('../../../utils/feedback.js');
const ui = require('../../../utils/ui.js');
const voice = require('../../../utils/voice.js');

Page({
    data: {
        mode: 'setup',
        options: [
            { min: 10, active: true },
            { min: 15, active: false },
        ],
        selectedMin: 10,
        clockText: '10:00',
        progressPct: 0,
        paused: false,
        pauseUsed: false,
        feedback: { heading: '', body: '' },
        confirmBox: ui.box(),
    },

    onLoad() {
        this.remain = 0;
        this.target = 0;
        this.running = false;
        this.ready = false;
        this.hideAt = 0;
        this.runtime = null;
        this.recorded = false;
        this.finished = false;
        this.spokenMid5 = false;
        this.spokenMid10 = false;
        this.spokenNear = false;
        // 语音交互：进来先问一句想专注多久（从任务页点「做一段专注练习」/「开始了」进来时说话）
        voice.say('focus_setup');
    },

    onShow() {
        if (!this.ready) return;
        if (this.data.mode === 'run' && !this.data.paused && !this.running) {
            // 「回来啦」还在等孩子选：不要偷偷开始计时（否则选「先停一下」时计时已经跑起来了）
            if (this.data.confirmBox.show) return;
            if (this.hideAt && Date.now() - this.hideAt >= 60000) {
                this.hideAt = 0;
                ui.ask(this, {
                    title: '回来啦',
                    content: '回来啦，我们继续？',
                    confirmText: '继续',
                    cancelText: '先停一下',
                    tone: 'primary',
                }, () => {
                    this.startTimer();
                    voice.say('focus_resume');
                }, () => {
                    this.stopTimer();
                    this.setData({ paused: true });
                    voice.say('focus_pause');
                });
            } else {
                this.startTimer();
            }
        }
    },

    onHide() {
        this.stopTimer();
        this.hideAt = Date.now();
    },

    onUnload() {
        this.stopTimer();
        if (this.ready && !this.finished && this.data.mode === 'run' && this.runtime) {
            this.recordPartial();
        }
    },

    fmt(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    },

    selectMin(e) {
        if (this.data.mode !== 'setup') return;
        const min = Number(e.currentTarget.dataset.min);
        const options = this.data.options.map((o) => ({ min: o.min, active: o.min === min }));
        this.setData({ selectedMin: min, options: options, clockText: this.fmt(min * 60) });
        voice.say(min === 15 ? 'min_15' : 'min_10');
    },

    start() {
        const min = this.data.selectedMin;
        this.target = min * 60;
        this.remain = this.target;
        this.runtime = { startAt: Date.now(), pauses: 0, sec: 0 };
        this.ready = true;
        this.finished = false;
        this.recorded = false;
        this.spokenMid5 = false;
        this.spokenMid10 = false;
        this.spokenNear = false;
        this.setData({
            mode: 'run',
            paused: false,
            pauseUsed: false,
            progressPct: 0,
            clockText: this.fmt(this.remain),
        });
        this.startTimer();
        voice.say('focus_start');
    },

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
        this.remain -= 1;
        this.runtime.sec += 1;
        if (this.remain <= 0) {
            this.remain = 0;
            this.stopTimer();
            this.setData({ clockText: '00:00', progressPct: 100, mode: 'timeup' });
            voice.say('timeup');
            return;
        }
        const pct = Math.min(100, Math.round(((this.target - this.remain) / this.target) * 100));
        this.setData({ clockText: this.fmt(this.remain), progressPct: pct });
        if (this.data.mode !== 'run' || this.data.paused) return;
        // 语音鼓励：结束前 1 分钟（优先）、做了 5 分钟、做了 10 分钟
        if (this.remain === 60 && this.target > 120 && !this.spokenNear) {
            this.spokenNear = true;
            voice.say('nearly_done');
            return;
        }
        if (this.runtime.sec === 300 && !this.spokenMid5) {
            this.spokenMid5 = true;
            voice.say('mid_5');
        } else if (this.runtime.sec === 600 && !this.spokenMid10) {
            this.spokenMid10 = true;
            voice.say('mid_10');
        }
    },

    pause() {
        if (this.data.paused || this.data.mode !== 'run') return;
        if (this.data.pauseUsed) {
            wx.showToast({ title: '已经歇过一次啦，我们按自己的节奏来', icon: 'none' });
            return;
        }
        this.stopTimer();
        this.runtime.pauses += 1;
        this.setData({ paused: true, pauseUsed: true });
        voice.say('focus_pause');
    },

    resume() {
        if (this.data.mode !== 'run') return;
        this.setData({ paused: false });
        this.startTimer();
        voice.say('focus_resume');
    },

    moreTwo() {
        this.target += 120;
        this.remain += 120;
        this.spokenNear = false;   // 再 2 分钟：结束前 1 分钟再提醒一次
        this.setData({ mode: 'run', clockText: this.fmt(this.remain) });
        this.startTimer();
        voice.say('more_2min');
    },

    finish() {
        if (this.finished) return;   // 连点两次「这一段完成了」不重复发星 / 不重复记记录
        this.stopTimer();
        this.finished = true;
        const actualMin = Math.max(1, Math.round(this.runtime.sec / 60));
        const state = store.load();
        const calmCount = (state.calmLogs || []).filter((c) => c.at >= this.runtime.startAt).length;
        store.addStars(state, 1, '专注段 ' + actualMin + ' 分钟');
        state.sessions = state.sessions || [];
        state.sessions.unshift({
            id: store.newId('fs'),
            type: 'focus',
            title: '专注段',
            date: dateUtil.nowParts().date,
            start_at: this.runtime.startAt,
            end_at: Date.now(),
            min: actualMin,
            pauses: this.runtime.pauses,
            called_parent: 0,
            calm_count: calmCount,
            steps_done: 1,
            partial: false,
        });
        if (state.sessions.length > 100) state.sessions.length = 100;
        store.save(state);
        this.recorded = true;
        this.setData({
            mode: 'done',
            feedback: fb.focusFeedback(actualMin, this.runtime.pauses),
        });
        voice.say('focus_done');
    },

    recordPartial() {
        if (this.recorded || !this.runtime) return;
        if (this.runtime.sec < 60) {
            this.recorded = true;
            return;
        }
        const actualMin = Math.max(1, Math.round(this.runtime.sec / 60));
        const state = store.load();
        const calmCount = (state.calmLogs || []).filter((c) => c.at >= this.runtime.startAt).length;
        state.sessions = state.sessions || [];
        state.sessions.unshift({
            id: store.newId('fs'),
            type: 'focus',
            title: '专注段（先停一下）',
            date: dateUtil.nowParts().date,
            start_at: this.runtime.startAt,
            end_at: Date.now(),
            min: actualMin,
            pauses: this.runtime.pauses,
            called_parent: 0,
            calm_count: calmCount,
            steps_done: 0,
            partial: true,
        });
        if (state.sessions.length > 100) state.sessions.length = 100;
        store.save(state);
        this.recorded = true;
    },

    leaveEarly() {
        this.stopTimer();
        this.recordPartial();
        this.finished = true;
        voice.say('pause_leave');
        this.backToday();
    },

    goCalm() {
        wx.navigateTo({ url: '/pages/child/calm/calm?from=focus' });
    },

    reset() {
        this.stopTimer();
        this.ready = true;
        this.runtime = null;
        this.recorded = false;
        this.finished = false;
        this.setData({
            mode: 'setup',
            paused: false,
            pauseUsed: false,
            progressPct: 0,
            clockText: this.fmt(this.data.selectedMin * 60),
        });
        voice.say('focus_setup');
    },

    backToday() {
        const pages = getCurrentPages();
        if (pages.length > 1) {
            wx.navigateBack();
        } else {
            wx.reLaunch({ url: '/pages/child/today/today' });
        }
    },

    confirmOk() {
        ui.ok(this);
    },

    confirmCancel() {
        ui.cancel(this);
    },

    noop() {},
});
