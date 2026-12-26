// 孩子端 · 写作业模式（全屏整页，2A：孩子自己点「我做好了」，不等家长）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const fb = require('../../../utils/feedback.js');

const VERIFY_TIPS = {
    parent_read: '这一步要请爸爸妈妈来读词',
    parent_confirm: '做完请爸爸妈妈看一眼',
    parent_sign: '写完请爸爸妈妈签个字',
};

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
        feedback: { heading: '', body: '', stars: 0, nextLabel: '' },
        summary: { totalMin: 0, starsEarned: 0, doneLines: [], starsText: '' },
    },

    onLoad(options) {
        this.itemId = (options && options.itemId) || '';
        this.startStepId = (options && options.stepId) || '';
        this.elapsed = 0;
        this.targetSec = 0;
        this.running = false;
        this.recorded = false;
        this.finished = false;
        this.ready = false;
        this.currentIdx = -1;
        this.runtime = { startAt: Date.now(), pauses: 0, calledParent: 0, activeSeconds: 0, doneCount: 0, stars: 0, estBank: 0 };
        this.init();
    },

    onShow() {
        if (this.ready && this.data.mode === 'work' && this.currentIdx >= 0 && !this.data.askedMore && !this.data.resting && !this.running) {
            this.startTimer();
        }
    },

    onHide() {
        this.stopTimer();
    },

    onUnload() {
        this.stopTimer();
        if (this.feedbackTimer) {
            clearTimeout(this.feedbackTimer);
            this.feedbackTimer = null;
        }
        if (this.ready && !this.finished && this.data.mode !== 'summary' && this.data.mode !== 'invalid') {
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
        const todaySteps = (item.steps || [])
            .filter((s) => s.scheduled_date && s.scheduled_date <= this.today)
            .sort((a, b) => (a.seq || 0) - (b.seq || 0));
        this.steps = todaySteps;
        this.setData({ itemTitle: item.title, stepTotal: todaySteps.length });
        if (!todaySteps.length) {
            this.setData({ mode: 'invalid' });
            return;
        }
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

    beginStep(idx) {
        this.stopTimer();
        if (this.feedbackTimer) {
            clearTimeout(this.feedbackTimer);
            this.feedbackTimer = null;
        }
        const step = this.steps[idx];
        this.currentIdx = idx;
        this.elapsed = 0;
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
        });
        this.startTimer();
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
        this.elapsed += 1;
        this.runtime.activeSeconds += 1;
        const mm = Math.floor(this.elapsed / 60);
        const ss = this.elapsed % 60;
        const clockText = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
        if (this.elapsed >= this.targetSec && !this.data.askedMore && this.data.mode === 'work' && !this.data.resting) {
            this.stopTimer();
            this.setData({ clockText: clockText, elapsedMin: mm, askedMore: true });
            return;
        }
        this.setData({ clockText: clockText, elapsedMin: mm });
    },

    moreTwo() {
        this.targetSec = Math.max(this.targetSec, this.elapsed) + 120;
        this.setData({ askedMore: false });
        this.startTimer();
    },

    restNow() {
        this.stopTimer();
        this.setData({ askedMore: false, resting: true });
    },

    resumeFromRest() {
        if (this.elapsed >= this.targetSec) this.targetSec = this.elapsed + 120;
        this.setData({ resting: false });
        this.startTimer();
    },

    doneStep() {
        if (this.data.mode !== 'work' || this.data.resting) return;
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
        fbData.nextLabel = hasNext ? '下一步' : '看看今天的小结';
        this.setData({ mode: 'feedback', feedback: fbData });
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
            wx.showToast({ title: '这一步先留到下次，先回今日吧', icon: 'none' });
            return;
        }
        this.beginStep(next);
    },

    callParent() {
        this.runtime.calledParent += 1;
        this.setData({ calledParent: true });
        wx.showToast({ title: '已经叫啦，等一等爸爸妈妈', icon: 'none' });
    },

    toggleWords() {
        this.setData({ revealWords: !this.data.revealWords });
    },

    goCalm() {
        wx.navigateTo({ url: '/pages/child/calm/calm?from=homework' });
    },

    pauseAndLeave() {
        this.stopTimer();
        this.runtime.pauses += 1;
        this.recordSession(true);
        this.recorded = true;
        this.finished = true;
        wx.showToast({ title: '进度留着，想继续时再回来', icon: 'none' });
        setTimeout(() => {
            wx.navigateBack({
                fail() {
                    wx.reLaunch({ url: '/pages/child/today/today' });
                },
            });
        }, 600);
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
