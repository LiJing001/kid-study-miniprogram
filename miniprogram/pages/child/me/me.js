// 孩子端 · 我的（家长入口需要口令，F-P1）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');

function cleanDigits(v) {
    return String(v || '').replace(/\D/g, '').slice(0, 4);
}

Page({
    data: {
        nickname: '宝贝',
        avatar: '宝',
        stars: 0,
        doneCount: 0,
        weekCalm: 0,
        weekDone: 0,
        parentModal: false,
        pinInput: '',
        pinError: '',
    },

    onShow() {
        const state = store.load();
        const now = dateUtil.nowParts();
        const today = now.date;
        let doneCount = 0;
        let weekDone = 0;
        (state.plans || []).forEach((item) => {
            (item.steps || []).forEach((s) => {
                if (s.status === 'done') {
                    doneCount += 1;
                    if (s.done_at) {
                        const d = dateUtil.ymd(new Date(s.done_at));
                        const gap = dateUtil.diffDays(d, today);
                        if (gap >= 0 && gap <= 6) weekDone += 1;
                    }
                }
            });
        });
        const weekCalm = (state.calmLogs || []).filter((c) => dateUtil.diffDays(dateUtil.ymd(new Date(c.at)), today) <= 6).length;
        this.setData({
            nickname: state.profile.nickname || '宝贝',
            avatar: String(state.profile.nickname || '宝').slice(0, 1),
            stars: state.stars || 0,
            doneCount: doneCount,
            weekDone: weekDone,
            weekCalm: weekCalm,
        });
    },

    lockLeft(state) {
        const left = Math.ceil(((state.pinLockUntil || 0) - Date.now()) / 1000);
        return left > 0 ? left : 0;
    },

    openParent() {
        const state = store.load();
        const left = this.lockLeft(state);
        if (left > 0) {
            wx.showToast({ title: '请 ' + left + ' 秒后再试', icon: 'none' });
            return;
        }
        this.setData({ parentModal: true, pinInput: '', pinError: '' });
    },

    closeParent() {
        this.setData({ parentModal: false, pinInput: '', pinError: '' });
    },

    onPinInput(e) {
        this.setData({ pinInput: cleanDigits(e.detail.value), pinError: '' });
    },

    submitPin() {
        const state = store.load();
        const left = this.lockLeft(state);
        if (left > 0) {
            this.setData({ pinError: '请 ' + left + ' 秒后再试' });
            return;
        }
        const input = this.data.pinInput;
        if (!/^\d{4}$/.test(input)) {
            this.setData({ pinError: '请输入 4 位数字口令' });
            return;
        }
        if (input === state.pin) {
            state.pinFailCount = 0;
            state.pinLockUntil = 0;
            store.save(state);
            this.setData({ parentModal: false, pinInput: '', pinError: '' });
            wx.reLaunch({ url: '/pages/parent/overview/overview' });
            return;
        }
        const fails = (state.pinFailCount || 0) + 1;
        if (fails >= 5) {
            state.pinFailCount = 0;
            state.pinLockUntil = Date.now() + 60000;
            store.save(state);
            this.setData({ pinInput: '', pinError: '口令没对上，已经连续 5 次了，请 1 分钟后再试' });
            return;
        }
        state.pinFailCount = fails;
        store.save(state);
        this.setData({ pinInput: '', pinError: '口令没对上，还可以再试 ' + (5 - fails) + ' 次' });
    },

    goToday() {
        wx.reLaunch({ url: '/pages/child/today/today' });
    },

    goStars() {
        wx.reLaunch({ url: '/pages/child/stars/stars' });
    },

    goMe() {
        wx.reLaunch({ url: '/pages/child/me/me' });
    },
});
