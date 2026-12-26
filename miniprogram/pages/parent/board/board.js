// 家长端 · 本周任务板（接下来 7 天：按日期看步骤、改日期、删步骤、删老师任务并清原文）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const ui = require('../../../utils/ui.js');

const SUBJECT_CLASS = { 语文: 'tag-green', 数学: 'tag-blue', 英语: 'tag-amber', 其他: 'tag-gray' };
const VERIFY_LABEL = { program_read: '程序播报', parent_read: '家长读词', parent_confirm: '家长看过', parent_sign: '家长签字' };
const DAYS_AHEAD = 7;

Page({
    data: {
        added: false,
        todayLabel: '',
        days: [],
        hasAnySteps: false,
        totalSteps: 0,
        doneSteps: 0,
        todayMin: 0,
        todayCount: 0,
        teacherTasks: [],
        hasTeacherTasks: false,
        hasDraft: false,
        confirmBox: ui.box(),
    },

    onLoad(options) {
        this.added = options && options.added === '1';
        this.setData({ added: this.added });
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

        const dayMap = {};
        const days = [];
        for (let i = 0; i < DAYS_AHEAD; i++) {
            const d = dateUtil.addDays(today, i);
            let label = dateUtil.shortLabel(d);
            if (i === 0) label = '今天 · ' + label;
            else if (i === 1) label = '明天 · ' + label;
            const day = {
                date: d,
                label: label,
                isToday: i === 0,
                isWeekend: dateUtil.isWeekend(d),
                steps: [],
                count: 0,
                totalMin: 0,
                hasSteps: false,
            };
            dayMap[d] = day;
            days.push(day);
        }

        let totalSteps = 0;
        let doneSteps = 0;
        let todayMin = 0;
        let todayCount = 0;

        (state.plans || []).forEach(function (item) {
            const steps = (item.steps || []).slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
            steps.forEach(function (s) {
                const d = s.scheduled_date || today;
                totalSteps += 1;
                if (s.status === 'done') doneSteps += 1;
                if (d === today) {
                    todayMin += s.est_min || 0;
                    todayCount += 1;
                }
                const day = dayMap[d];
                if (!day) return;
                day.steps.push({
                    id: s.id,
                    planId: item.id,
                    subject: item.subject || '其他',
                    subjectClass: SUBJECT_CLASS[item.subject] || 'tag-gray',
                    title: s.title_child,
                    est: s.est_min || 0,
                    dateValue: d,
                    done: s.status === 'done',
                    verifyLabel: VERIFY_LABEL[s.verify_mode] || '',
                    needsPrint: !!s.needs_print,
                    isOptional: !!s.is_optional,
                    carried: !!s.carried,
                    carriedLabel: s.carried && s.carried_from ? '顺延（原定 ' + dateUtil.shortLabel(s.carried_from) + '）' : '',
                    sourceLabel: item.source === 'teacher' ? '老师任务' : '模板计划',
                    planTitle: item.title || '',
                });
            });
        });

        days.forEach(function (day) {
            const normal = day.steps.filter(function (s) { return !s.isOptional; });
            const optional = day.steps.filter(function (s) { return s.isOptional; });
            day.steps = normal.concat(optional);
            day.count = day.steps.length;
            day.hasSteps = day.count > 0;
            day.totalMin = day.steps.reduce(function (acc, s) { return acc + s.est; }, 0);
        });

        // 老师任务记录（原文保留 7 天，可手动清）
        const teacherTasks = (state.teacherTasks || []).map(function (t) {
            const raw = t.raw_text || '';
            const createdMs = t.created_at ? new Date(t.created_at).getTime() : 0;
            const createdDate = createdMs ? dateUtil.ymd(new Date(createdMs)) : '';
            const keepUntil = createdDate ? dateUtil.addDays(createdDate, 7) : '';
            let excerpt = '';
            if (raw) excerpt = raw.length > 60 ? raw.slice(0, 60) + '…' : raw;
            return {
                id: t.id,
                excerpt: excerpt,
                cleared: !raw,
                clearedLabel: raw ? '' : (t.manual ? '手动模板建卡（没有老师原话）' : '老师原话已清除'),
                manual: !!t.manual,
                createdLabel: createdMs ? dateUtil.dateTimeLabel(createdMs) : '',
                keepLabel: keepUntil ? '原话最多保留到 ' + dateUtil.shortLabel(keepUntil) : '',
                stepCount: t.steps_count || 0,
                choiceLabel: t.choice ? '方式：' + t.choice : '',
            };
        });

        this.setData({
            added: this.added,
            todayLabel: dateUtil.labelCn(today),
            days: days,
            hasAnySteps: totalSteps > 0,
            totalSteps: totalSteps,
            doneSteps: doneSteps,
            todayMin: todayMin,
            todayCount: todayCount,
            teacherTasks: teacherTasks,
            hasTeacherTasks: teacherTasks.length > 0,
            hasDraft: !!store.loadDraft(),
        });
    },

    dismissAdded() {
        this.added = false;
        this.setData({ added: false });
    },

    onDate(e) {
        const stepId = e.currentTarget.dataset.id;
        const planId = e.currentTarget.dataset.plan;
        const value = e.detail.value;
        if (!stepId || !value) return;
        const state = store.load();
        let hit = null;
        (state.plans || []).forEach(function (p) {
            if (p.id !== planId) return;
            (p.steps || []).forEach(function (s) {
                if (s.id === stepId) hit = s;
            });
        });
        if (!hit) return;
        if (hit.scheduled_date === value) return;
        hit.scheduled_date = value;
        if (hit.suggested_date && value > hit.suggested_date) {
            hit.carried = true;
            hit.carried_from = hit.suggested_date;
        } else {
            hit.carried = false;
            hit.carried_from = '';
        }
        store.save(state);
        wx.showToast({ title: '已改到 ' + dateUtil.shortLabel(value), icon: 'none' });
        this.reload();
    },

    removeStep(e) {
        const stepId = e.currentTarget.dataset.id;
        const planId = e.currentTarget.dataset.plan;
        if (!stepId) return;
        ui.ask(this, {
            title: '这一步先不做了？',
            content: '只从任务板移除这一步，以后还想做可以重新录入。已经得到的星星不会扣。',
            confirmText: '移除',
            cancelText: '先留着',
            tone: 'danger',
        }, () => {
            const state = store.load();
            const plans = [];
            (state.plans || []).forEach(function (p) {
                if (p.id === planId) {
                    p.steps = (p.steps || []).filter(function (s) { return s.id !== stepId; });
                    p.steps.forEach(function (s, i) { s.seq = i + 1; });
                    if (!p.steps.length) return;
                }
                plans.push(p);
            });
            state.plans = plans;
            store.save(state);
            this.reload();
            wx.showToast({ title: '已移除这一步', icon: 'none' });
        });
    },

    // 删除整条老师任务：连带它排出的步骤、日程提醒和本机保存的老师原文
    deleteTeacherTask(e) {
        const id = e.currentTarget.dataset.id;
        if (!id) return;
        let relatedSteps = 0;
        const state0 = store.load();
        (state0.plans || []).forEach(function (p) {
            if (p.teacher_task_id === id) relatedSteps += (p.steps || []).length;
        });
        ui.ask(this, {
            title: '删掉这条老师任务？',
            content: '会移除它排出的 ' + relatedSteps + ' 步和对应日程提醒，并清掉本机保存的老师原话。已得到的星星不会扣。',
            confirmText: '删除',
            cancelText: '先留着',
            tone: 'danger',
        }, () => {
            const state = store.load();
            state.plans = (state.plans || []).filter(function (p) { return p.teacher_task_id !== id; });
            state.reminders = (state.reminders || []).filter(function (r) { return r.task_id !== id; });
            state.teacherTasks = (state.teacherTasks || []).filter(function (t) { return t.id !== id; });
            store.save(state);
            wx.showToast({ title: '已删除，原文已清', icon: 'none' });
            this.reload();
        });
    },

    // 只清老师原文，保留已排好的步骤
    clearRaw(e) {
        const id = e.currentTarget.dataset.id;
        if (!id) return;
        ui.ask(this, {
            title: '清掉老师原话？',
            content: '已经排好的步骤和日程提醒都会保留，只删除本机保存的老师聊天原文。',
            confirmText: '清原文',
            cancelText: '先留着',
            tone: 'danger',
        }, () => {
            const state = store.load();
            (state.teacherTasks || []).forEach(function (t) {
                if (t.id !== id) return;
                t.raw_text = '';
                t.items = [];
                t.raw_cleared_at = new Date().toISOString();
            });
            store.save(state);
            wx.showToast({ title: '老师原话已清除', icon: 'none' });
            this.reload();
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

    goPlan() {
        wx.reLaunch({ url: '/pages/parent/plan/plan' });
    },

    goBack() {
        const pages = getCurrentPages();
        if (pages.length > 1) wx.navigateBack();
        else wx.reLaunch({ url: '/pages/parent/plan/plan' });
    },
});
