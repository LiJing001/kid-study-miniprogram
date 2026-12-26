// 家长端 · 本周总览（周报基础；只做事后复盘，不做实时盯屏）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const feedback = require('../../../utils/feedback.js');

Page({
    data: {
        weekLabel: '',
        stats: [],
        advice: '',
        trend: [],
        pendingChecks: [],
        hasPendingChecks: false,
        redeems: [],
        hasRedeems: false,
        sessions: [],
        hasSessions: false,
    },

    onShow() {
        const now = dateUtil.nowParts();
        const today = now.date;
        const state = store.load();
        const moved = store.applyCarryOver(state, today);
        const cleaned = store.cleanupTeacherTasks(state, today);
        if (moved > 0 || cleaned > 0) store.save(state);

        const ws = dateUtil.weekStart(today);
        const we = dateUtil.addDays(ws, 6);
        const inWeek = function (d) {
            return d && d >= ws && d <= we;
        };

        const weekDone = [];
        const pendingChecks = [];
        (state.plans || []).forEach(function (item) {
            (item.steps || []).forEach(function (s) {
                if (s.status !== 'done' || !s.done_at) return;
                const d = dateUtil.ymd(new Date(s.done_at));
                if (inWeek(d)) weekDone.push({ item: item, step: s, date: d });
                const isParentStep = ['parent_read', 'parent_confirm', 'parent_sign'].indexOf(s.verify_mode) >= 0;
                const gap = dateUtil.diffDays(d, today);
                if (isParentStep && !s.parent_checked && gap >= 0 && gap <= 7) {
                    pendingChecks.push({
                        stepId: s.id,
                        itemId: item.id,
                        title: s.title_child,
                        itemTitle: item.title,
                        subject: item.subject || '其他',
                        doneLabel: dateUtil.dateTimeLabel(s.done_at),
                        verifyLabel: s.verify_mode === 'parent_read' ? '家长读词' : (s.verify_mode === 'parent_confirm' ? '家长看过' : '家长签字'),
                    });
                }
            });
        });

        const weekSessions = (state.sessions || []).filter(function (s) {
            return inWeek(s.date);
        });
        const calmCount = (state.calmLogs || []).filter(function (c) {
            return inWeek(dateUtil.ymd(new Date(c.at)));
        }).length;

        const daySet = {};
        weekDone.forEach(function (x) { daySet[x.date] = true; });
        weekSessions.forEach(function (s) { daySet[s.date] = true; });
        const validDays = Object.keys(daySet).length;

        const totalMin = weekSessions.reduce(function (a, s) { return a + (s.min || 0); }, 0);
        const avgMin = weekSessions.length ? Math.round(totalMin / weekSessions.length) : 0;
        const checkedCount = weekDone.filter(function (x) { return x.step.parent_checked; }).length;

        const advice = feedback.weeklyAdvice({
            doneCount: weekDone.length,
            calmCount: calmCount,
            avgMin: avgMin,
            parentChecked: checkedCount,
        });

        const stats = [
            { key: 'days', label: '有效天数', value: String(validDays), unit: '天' },
            { key: 'steps', label: '完成步骤', value: String(weekDone.length), unit: '步' },
            { key: 'sessions', label: '专注记录', value: String(weekSessions.length), unit: '段' },
            { key: 'avg', label: '平均每段', value: String(avgMin), unit: '分钟' },
            { key: 'calm', label: '冷静角', value: String(calmCount), unit: '次' },
            { key: 'eng', label: '英语开口', value: '—', unit: 'M3 接入' },
        ];

        // 最近 4 周趋势（按专注分钟合计）
        const weeks = [];
        for (let i = 3; i >= 0; i--) {
            const start = dateUtil.addDays(ws, -7 * i);
            const end = dateUtil.addDays(start, 6);
            const min = (state.sessions || [])
                .filter(function (s) { return s.date >= start && s.date <= end; })
                .reduce(function (a, s) { return a + (s.min || 0); }, 0);
            const d = dateUtil.parseYmd(start);
            weeks.push({
                key: start,
                label: i === 0 ? '本周' : (d.getMonth() + 1) + '/' + d.getDate(),
                minutes: min,
                isThis: i === 0,
            });
        }
        const maxMin = Math.max(60, Math.max.apply(null, weeks.map(function (w) { return w.minutes; })));
        const trend = weeks.map(function (w) {
            return {
                key: w.key,
                label: w.label,
                minutes: w.minutes,
                isThis: w.isThis,
                heightPct: w.minutes > 0 ? Math.max(10, Math.round((w.minutes / maxMin) * 100)) : 0,
            };
        });

        const sessions = (state.sessions || []).slice(0, 6).map(function (s) {
            return {
                id: s.id,
                typeLabel: s.type === 'homework' ? '写作业' : '专注段',
                title: s.title || (s.type === 'homework' ? '写作业' : '专注段'),
                dateLabel: dateUtil.labelCn(s.date),
                timeRange: dateUtil.timeLabel(s.start_at) + '–' + dateUtil.timeLabel(s.end_at),
                min: s.min || 0,
                pauses: s.pauses || 0,
                calledParent: s.called_parent || 0,
                calmCount: s.calm_count || 0,
                stepsDone: s.steps_done || 0,
                partial: !!s.partial,
            };
        });

        const redeems = (state.redeemRequests || [])
            .filter(function (r) { return r.status === 'pending'; })
            .map(function (r) { return { id: r.id, title: r.title, cost: r.cost }; });

        this.setData({
            weekLabel: dateUtil.shortLabel(ws) + ' — ' + dateUtil.shortLabel(we),
            stats: stats,
            advice: advice,
            trend: trend,
            pendingChecks: pendingChecks,
            hasPendingChecks: pendingChecks.length > 0,
            redeems: redeems,
            hasRedeems: redeems.length > 0,
            sessions: sessions,
            hasSessions: sessions.length > 0,
        });
    },

    markChecked(e) {
        const itemId = e.currentTarget.dataset.item;
        const stepId = e.currentTarget.dataset.step;
        const state = store.load();
        (state.plans || []).forEach(function (item) {
            if (item.id !== itemId) return;
            (item.steps || []).forEach(function (s) {
                if (s.id === stepId) s.parent_checked = true;
            });
        });
        store.save(state);
        wx.showToast({ title: '记下了：看过了', icon: 'none' });
        this.onShow();
    },

    confirmRedeem(e) {
        const id = e.currentTarget.dataset.id;
        const state = store.load();
        const req = (state.redeemRequests || []).filter(function (r) { return r.id === id && r.status === 'pending'; })[0];
        if (!req) return;
        if ((state.stars || 0) < req.cost) {
            wx.showToast({ title: '星星还差一点点，先存着', icon: 'none' });
            return;
        }
        state.stars = state.stars - req.cost;
        state.starLedger = state.starLedger || [];
        state.starLedger.unshift({ at: Date.now(), delta: -req.cost, reason: '兑换：' + req.title });
        req.status = 'confirmed';
        req.confirmed_at = Date.now();
        store.save(state);
        wx.showToast({ title: '已经帮孩子换好啦', icon: 'none' });
        this.onShow();
    },

    cancelRedeem(e) {
        const id = e.currentTarget.dataset.id;
        const state = store.load();
        (state.redeemRequests || []).forEach(function (r) {
            if (r.id === id && r.status === 'pending') r.status = 'cancelled';
        });
        store.save(state);
        wx.showToast({ title: '好，这次先不换', icon: 'none' });
        this.onShow();
    },

    goOverview() {
        wx.reLaunch({ url: '/pages/parent/overview/overview' });
    },

    goPlan() {
        wx.reLaunch({ url: '/pages/parent/plan/plan' });
    },

    goContent() {
        wx.reLaunch({ url: '/pages/parent/content/content' });
    },

    goTools() {
        wx.reLaunch({ url: '/pages/parent/tools/tools' });
    },

    goBoard() {
        wx.navigateTo({ url: '/pages/parent/board/board' });
    },
});
