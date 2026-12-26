// 家长端 · 计划（今日计划、模板一键排、录入老师任务 / 本周任务板入口）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const planner = require('../../../utils/planner.js');
const ui = require('../../../utils/ui.js');

const SUBJECT_CLASS = { 语文: 'tag-green', 数学: 'tag-blue', 英语: 'tag-amber', 其他: 'tag-gray' };

Page({
    data: {
        dateLabel: '',
        plannedMin: 0,
        limitMin: 0,
        pct: 0,
        remainText: '',
        items: [],
        hasItems: false,
        reminders: [],
        hasReminders: false,
        teacherTaskCount: 0,
        hasDraft: false,
        confirmBox: ui.box(),
        templates: [
            { key: 'final', title: '期末复习版', desc: '语文 15′ + 数学 15′ + 英语 30′ ≈ 60 分钟' },
            { key: 'english', title: '英语加强版', desc: '英语 30′ + 英语跟读 10′ + 语文 15′ ≈ 55 分钟' },
        ],
        customSubjects: [
            { key: '语文', label: '+ 语文 15′' },
            { key: '数学', label: '+ 数学 15′' },
            { key: '英语', label: '+ 英语 15′' },
        ],
    },

    onShow() {
        this.reload();
    },

    reload() {
        const now = dateUtil.nowParts();
        const today = now.date;
        const state = store.load();
        store.cleanupTeacherTasks(state, today);
        const moved = store.applyCarryOver(state, today);
        if (moved > 0) store.save(state);

        const limit = dateUtil.isWeekend(today) ? (state.profile.weekendLimit || 90) : (state.profile.dailyLimit || 60);
        let plannedMin = 0;
        const items = [];
        (state.plans || []).forEach(function (item) {
            const steps = (item.steps || []).slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
            if (!steps.length) return;
            let todayCount = 0;
            steps.forEach(function (s) {
                if (s.scheduled_date === today) {
                    plannedMin += s.est_min || 0;
                    todayCount += 1;
                }
            });
            const done = steps.filter(function (s) { return s.status === 'done'; }).length;
            items.push({
                id: item.id,
                subject: item.subject || '其他',
                subjectClass: SUBJECT_CLASS[item.subject] || 'tag-gray',
                sourceLabel: item.source === 'teacher' ? '老师任务' : '今日计划',
                title: item.title,
                stepCount: steps.length,
                todayCount: todayCount,
                doneText: done > 0 ? '已完成 ' + done + ' / ' + steps.length + ' 步' : '共 ' + steps.length + ' 步',
                steps: steps.map(function (s) {
                    const d = s.scheduled_date || today;
                    const suffix = d === today ? '（今天）' : (d === dateUtil.addDays(today, 1) ? '（明天）' : '');
                    return {
                        id: s.id,
                        dateLabel: dateUtil.shortLabel(d) + suffix,
                        title: s.title_child,
                        est: s.est_min,
                        done: s.status === 'done',
                    };
                }),
            });
        });

        const pct = Math.min(100, Math.round((plannedMin / limit) * 100));
        let remainText = '';
        if (plannedMin > limit) remainText = '已排 ' + plannedMin + ' 分钟，超出今天上限 ' + (plannedMin - limit) + ' 分钟';
        else remainText = '今天还能再用约 ' + (limit - plannedMin) + ' 分钟';

        const tomorrow = dateUtil.addDays(today, 1);
        const reminders = (state.reminders || [])
            .filter(function (r) { return r.status === 'active' && r.date && r.date >= today; })
            .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
            .map(function (r) {
                const suffix = r.date === today ? '（今天）' : (r.date === tomorrow ? '（明天）' : '');
                return {
                    id: r.id,
                    title: r.title,
                    dateLabel: dateUtil.shortLabel(r.date) + suffix + (r.time_text ? ' ' + r.time_text : ''),
                };
            });

        this.setData({
            dateLabel: dateUtil.labelCn(today),
            plannedMin: plannedMin,
            limitMin: limit,
            pct: pct,
            remainText: remainText,
            items: items,
            hasItems: items.length > 0,
            reminders: reminders,
            hasReminders: reminders.length > 0,
            teacherTaskCount: (state.teacherTasks || []).length,
            hasDraft: !!store.loadDraft(),
        });
    },

    appendPlan(newItems) {
        const state = store.load();
        state.plans = (state.plans || []).concat(newItems);
        store.save(state);
        this.reload();
    },

    tryAdd(newItems, label) {
        const today = dateUtil.nowParts().date;
        const state = store.load();
        const limit = dateUtil.isWeekend(today) ? (state.profile.weekendLimit || 90) : (state.profile.dailyLimit || 60);
        let existing = 0;
        (state.plans || []).forEach(function (item) {
            (item.steps || []).forEach(function (s) {
                if (s.scheduled_date === today) existing += s.est_min || 0;
            });
        });
        const addMin = newItems.reduce(function (a, p) {
            return a + (p.steps || []).reduce(function (b, s) { return b + (s.est_min || 0); }, 0);
        }, 0);
        if (existing + addMin > limit) {
            ui.ask(this, {
                title: '今天会排得有点满',
                content: '加上「' + label + '」后，今天约 ' + (existing + addMin) + ' 分钟，超过今天上限 ' + limit + ' 分钟。仍然要加吗？',
                confirmText: '仍然添加',
                cancelText: '先不加',
                tone: 'primary',
            }, () => {
                this.appendPlan(newItems);
                wx.showToast({ title: '已加入今天', icon: 'none' });
            });
            return;
        }
        this.appendPlan(newItems);
        wx.showToast({ title: '已加入今天', icon: 'none' });
    },

    addTemplate(e) {
        const key = e.currentTarget.dataset.key;
        const today = dateUtil.nowParts().date;
        const label = key === 'final' ? '期末复习版' : '英语加强版';
        this.tryAdd(planner.templatePlanItems(key, today), label);
    },

    addCustom(e) {
        const subject = e.currentTarget.dataset.subject;
        const today = dateUtil.nowParts().date;
        this.tryAdd(planner.templatePlanItems(subject, today), subject + ' 15 分钟');
    },

    removeItem(e) {
        const id = e.currentTarget.dataset.id;
        if (!id) return;
        ui.ask(this, {
            title: '删掉这个任务？',
            content: '删掉后它不会出现在孩子的今日任务里，已经得到的星星不会扣。',
            confirmText: '删掉',
            cancelText: '先留着',
            tone: 'danger',
        }, () => {
            const state = store.load();
            state.plans = (state.plans || []).filter(function (p) { return p.id !== id; });
            store.save(state);
            this.reload();
            wx.showToast({ title: '已删掉这个任务', icon: 'none' });
        });
    },

    confirmOk() {
        ui.ok(this);
    },

    confirmCancel() {
        ui.cancel(this);
    },

    noop() {},

    goInput() {
        wx.navigateTo({ url: '/pages/parent/input/input' });
    },

    goDraft() {
        wx.navigateTo({ url: '/pages/parent/confirm/confirm' });
    },

    goBoard() {
        wx.navigateTo({ url: '/pages/parent/board/board' });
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
});
