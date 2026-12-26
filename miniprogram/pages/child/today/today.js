// 孩子端 · 今日任务
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');

const SUBJECT_CLASS = { 语文: 'tag-green', 数学: 'tag-blue', 英语: 'tag-amber', 其他: 'tag-gray' };
const VERIFY_LABEL = { program_read: '程序播报', parent_read: '要请家长读词', parent_confirm: '请家长看过', parent_sign: '请家长签字' };

Page({
    data: {
        greeting: '',
        dateLabel: '',
        nickname: '宝贝',
        stars: 0,
        groups: [],
        reminders: [],
        hasGroups: false,
        hasReminders: false,
    },

    onShow() {
        const now = dateUtil.nowParts();
        const state = store.load();
        const moved = store.applyCarryOver(state, now.date);
        store.cleanupTeacherTasks(state, now.date);
        if (moved > 0) store.save(state);

        const groups = [];
        (state.plans || []).forEach(function (item) {
            const todaySteps = (item.steps || [])
                .filter(function (s) {
                    return s.scheduled_date && s.scheduled_date <= now.date;
                })
                .sort(function (a, b) {
                    return (a.seq || 0) - (b.seq || 0);
                });
            if (!todaySteps.length) return;
            const done = todaySteps.filter(function (s) { return s.status === 'done'; }).length;
            const pendingMin = todaySteps
                .filter(function (s) { return s.status !== 'done'; })
                .reduce(function (a, s) { return a + (s.est_min || 0); }, 0);
            const dictStep = function (s) {
                return s.task_kind === 'dictation' && s.verify_mode === 'program_read' && !!(s.words && s.words.length);
            };
            const steps = todaySteps.map(function (s, i) {
                return {
                    id: s.id,
                    no: i + 1,
                    title: s.title_child,
                    est: s.est_min,
                    done: s.status === 'done',
                    review: s.status === 'done' && dictStep(s),
                    verifyLabel: VERIFY_LABEL[s.verify_mode] || '',
                    needsPrint: !!s.needs_print && s.status !== 'done',
                };
            });
            const firstPending = todaySteps.filter(function (s) { return s.status !== 'done'; })[0];
            groups.push({
                id: item.id,
                subject: item.subject || '其他',
                subjectClass: SUBJECT_CLASS[item.subject] || 'tag-gray',
                sourceLabel: item.source === 'teacher' ? '老师任务' : '今日计划',
                title: item.title,
                steps: steps,
                doneCount: done,
                totalCount: todaySteps.length,
                progressText: '今日 ' + todaySteps.length + ' 步 · 已完成 ' + done + ' 步',
                allDone: done === todaySteps.length,
                review: done === todaySteps.length && todaySteps.some(dictStep),
                btnText: done === todaySteps.length ? '今天这部分做好啦' : '去写作业（约 ' + pendingMin + ' 分钟）',
                firstPendingId: firstPending ? firstPending.id : '',
            });
        });
        groups.sort(function (a, b) {
            return (a.allDone ? 1 : 0) - (b.allDone ? 1 : 0);
        });

        const tomorrow = dateUtil.addDays(now.date, 1);
        const reminders = (state.reminders || [])
            .filter(function (r) {
                return r.status === 'active' && r.date && r.date >= now.date && dateUtil.diffDays(now.date, r.date) <= 7;
            })
            .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
            .map(function (r) {
                const suffix = r.date === now.date ? '（今天）' : (r.date === tomorrow ? '（明天）' : '');
                return {
                    id: r.id,
                    title: r.title,
                    dateLabel: dateUtil.shortLabel(r.date) + suffix,
                    timeText: r.time_text || '',
                };
            });

        this.setData({
            greeting: dateUtil.greeting(now.hour),
            dateLabel: dateUtil.labelCn(now.date),
            nickname: state.profile.nickname || '宝贝',
            stars: state.stars || 0,
            groups: groups,
            reminders: reminders,
            hasGroups: groups.length > 0,
            hasReminders: reminders.length > 0,
        });
    },

    goHomework(e) {
        const itemId = e.currentTarget.dataset.item;
        const stepId = e.currentTarget.dataset.step || '';
        const review = String(e.currentTarget.dataset.review || '') === '1';
        let url = '/pages/child/homework/homework?itemId=' + itemId;
        if (stepId) url += '&stepId=' + stepId;
        if (review) url += '&review=1';
        wx.navigateTo({ url: url });
    },

    goToday() {
        wx.reLaunch({ url: '/pages/child/today/today' });
    },

    goFocus() {
        wx.navigateTo({ url: '/pages/child/focus/focus' });
    },

    goCalm() {
        wx.navigateTo({ url: '/pages/child/calm/calm?from=today' });
    },

    goStars() {
        wx.reLaunch({ url: '/pages/child/stars/stars' });
    },

    goMe() {
        wx.reLaunch({ url: '/pages/child/me/me' });
    },
});
