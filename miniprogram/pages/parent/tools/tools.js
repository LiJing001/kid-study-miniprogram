// 家长端 · 工具（改口令、孩子档案、策略话术库、隐私与数据）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const feedback = require('../../../utils/feedback.js');
const ui = require('../../../utils/ui.js');

function cleanDigits(v) {
    return String(v || '').replace(/[^0-9]/g, '').slice(0, 4);
}

function sizeKb(obj) {
    try {
        return Math.max(1, Math.round(JSON.stringify(obj).length / 1024));
    } catch (e) {
        return 0;
    }
}

Page({
    data: {
        pinSet: false,
        pinStatusLabel: '',
        pinPanel: { show: false, newPin: '', confirmPin: '', err: '' },

        nickname: '',
        slowWriting: true,
        englishZero: true,
        dailyLimit: 60,
        weekendLimit: 90,
        englishMin: 30,

        scenes: [],
        openScene: '',

        storageSummary: [],
        versionLabel: 'v0.1 本地存储版（M1 首版）',
        confirmBox: ui.box(),
    },

    onShow() {
        this.reload();
    },

    reload() {
        const state = store.load();
        const p = state.profile || {};
        const scenes = feedback.SCENES.map(function (s) {
            return { key: s.key, title: s.title, dont: s.dont, say: s.say, do: s.do };
        });
        let stepCount = 0;
        (state.plans || []).forEach(function (pl) { stepCount += (pl.steps || []).length; });
        const draft = store.loadDraft();
        const storageSummary = [
            { key: 'plans', label: '计划 / 步骤', value: (state.plans || []).length + ' 个任务 · ' + stepCount + ' 步' },
            { key: 'tasks', label: '老师任务记录', value: (state.teacherTasks || []).length + ' 条（原话最多留 7 天）' },
            { key: 'stars', label: '星星 / 流水', value: (state.stars || 0) + ' 颗 · ' + (state.starLedger || []).length + ' 条流水' },
            { key: 'sessions', label: '写作业记录', value: (state.sessions || []).length + ' 条' },
            { key: 'calm', label: '冷静角记录', value: (state.calmLogs || []).length + ' 条' },
            { key: 'size', label: '本机数据大小', value: '约 ' + (sizeKb(state) + sizeKb(draft || {})) + ' KB' },
        ];
        this.setData({
            pinSet: !!state.pin,
            pinStatusLabel: state.pin ? '已设置 4 位口令（只存本机）' : '还没设置口令',
            nickname: p.nickname || '宝贝',
            slowWriting: p.slowWriting !== false,
            englishZero: p.englishZero !== false,
            dailyLimit: p.dailyLimit || 60,
            weekendLimit: p.weekendLimit || 90,
            englishMin: p.englishMin || 30,
            scenes: scenes,
            storageSummary: storageSummary,
        });
    },

    // ---------- 改口令 ----------
    openPinPanel() {
        this.setData({ pinPanel: { show: true, newPin: '', confirmPin: '', err: '' } });
    },

    closePinPanel() {
        this.setData({ pinPanel: { show: false, newPin: '', confirmPin: '', err: '' } });
    },

    onNewPin(e) {
        this.setData({ 'pinPanel.newPin': cleanDigits(e.detail.value), 'pinPanel.err': '' });
    },

    onConfirmPin(e) {
        this.setData({ 'pinPanel.confirmPin': cleanDigits(e.detail.value), 'pinPanel.err': '' });
    },

    submitPin() {
        const p = this.data.pinPanel;
        if (!/^\d{4}$/.test(p.newPin)) {
            this.setData({ 'pinPanel.err': '新口令要 4 位数字' });
            return;
        }
        if (p.newPin !== p.confirmPin) {
            this.setData({ 'pinPanel.err': '两次输入不一样，请再输一遍' });
            return;
        }
        const state = store.load();
        state.pin = p.newPin;
        state.pinFailCount = 0;
        state.pinLockUntil = 0;
        store.save(state);
        this.closePinPanel();
        this.reload();
        wx.showToast({ title: '口令已改好', icon: 'none' });
    },

    // ---------- 孩子档案 ----------
    onNickInput(e) {
        this.setData({ nickname: e.detail.value });
    },

    saveNickname(e) {
        let name = String((e && e.detail && e.detail.value) || this.data.nickname || '').trim();
        if (name.length > 8) name = name.slice(0, 8);
        if (!name) name = '宝贝';
        const state = store.load();
        state.profile.nickname = name;
        store.save(state);
        this.setData({ nickname: name });
        wx.showToast({ title: '昵称已保存', icon: 'none' });
    },

    onNickBlur(e) {
        this.saveNickname(e);
    },

    toggleSlow(e) {
        const state = store.load();
        state.profile.slowWriting = !!e.detail.value;
        store.save(state);
        this.setData({ slowWriting: !!e.detail.value });
    },

    toggleEnglishZero(e) {
        const state = store.load();
        state.profile.englishZero = !!e.detail.value;
        store.save(state);
        this.setData({ englishZero: !!e.detail.value });
    },

    changeProfile(e) {
        const key = e.currentTarget.dataset.key;
        const delta = Number(e.currentTarget.dataset.delta);
        if (!key || !delta) return;
        const limits = {
            dailyLimit: { min: 30, max: 180, step: 10 },
            weekendLimit: { min: 30, max: 240, step: 10 },
            englishMin: { min: 10, max: 60, step: 5 },
        };
        const rule = limits[key];
        if (!rule) return;
        const state = store.load();
        const cur = Number(state.profile[key]) || rule.min;
        const next = Math.max(rule.min, Math.min(rule.max, cur + delta * rule.step));
        if (next === cur) return;
        state.profile[key] = next;
        store.save(state);
        this.setData({ [key]: next });
        wx.showToast({ title: '已改成 ' + next + ' 分钟', icon: 'none' });
    },

    // ---------- 策略话术库 ----------
    toggleScene(e) {
        const key = e.currentTarget.dataset.key;
        this.setData({ openScene: this.data.openScene === key ? '' : key });
    },

    // ---------- 数据：导出 / 清空 ----------
    exportData() {
        const state = store.load();
        const draft = store.loadDraft();
        const payload = {
            exported_at: new Date().toISOString(),
            app: 'xiaobu-planet',
            version: state.version || 1,
            state: state,
            draft: draft || null,
        };
        let text = '';
        try {
            text = JSON.stringify(payload);
        } catch (e) {
            wx.showToast({ title: '整理数据时出错了', icon: 'none' });
            return;
        }
        wx.setClipboardData({
            data: text,
            success: () => {
                wx.showToast({ title: '已复制到剪贴板，可粘贴到备忘录保存', icon: 'none' });
            },
            fail: () => {
                wx.showToast({ title: '复制失败，请再试一次', icon: 'none' });
            },
        });
    },

    resetAll() {
        ui.ask(this, {
            title: '清空全部数据？',
            content: '计划、星星、写作业记录、冷静角记录、老师原话和口令都会删掉，且找不回来。建议先「导出数据」留一份。',
            confirmText: '继续',
            cancelText: '先不清',
            tone: 'danger',
        }, () => {
            ui.ask(this, {
                title: '再确认一次',
                content: '真的要清空吗？清空后会回到第一次打开的样子，需要重新设口令。',
                confirmText: '清空',
                cancelText: '算了',
                tone: 'danger',
            }, () => {
                this.doReset();
            });
        });
    },

    confirmOk() {
        ui.ok(this);
    },

    confirmCancel() {
        ui.cancel(this);
    },

    noop() {},

    doReset() {
        try {
            wx.removeStorageSync(store.KEY);
            wx.removeStorageSync(store.DRAFT_KEY);
        } catch (e) {}
        wx.reLaunch({ url: '/pages/index/index' });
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
