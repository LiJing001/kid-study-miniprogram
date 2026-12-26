// 入口：首次设置家长口令 / 选择孩子或家长模式
const store = require('../../utils/store.js');
const dateUtil = require('../../utils/date.js');

function cleanDigits(v) {
    return String(v || '').replace(/\D/g, '').slice(0, 4);
}

Page({
    data: {
        mode: 'choose',
        todayLabel: '',
        pin1: '',
        pin2: '',
        settingError: '',
        pinInput: '',
        error: '',
        lockText: '',
    },

    onLoad() {
        this.refresh();
    },

    onShow() {
        this.refresh();
        this.startTicker();
    },

    onHide() {
        this.stopTicker();
    },

    onUnload() {
        this.stopTicker();
    },

    refresh(extra) {
        const now = dateUtil.nowParts();
        const state = store.load();
        this.setData(Object.assign({
            mode: state.pin ? 'choose' : 'setpin',
            todayLabel: dateUtil.labelCn(now.date) + ' · ' + dateUtil.greeting(now.hour),
            lockText: this.lockTextOf(state),
        }, extra || {}));
    },

    lockTextOf(state) {
        const left = Math.ceil(((state.pinLockUntil || 0) - Date.now()) / 1000);
        if (left > 0) return '口令输错 5 次了，请 ' + left + ' 秒后再试';
        return '';
    },

    startTicker() {
        this.stopTicker();
        this.ticker = setInterval(() => {
            const state = store.load();
            const text = this.lockTextOf(state);
            if (text !== this.data.lockText) this.setData({ lockText: text });
        }, 1000);
    },

    stopTicker() {
        if (this.ticker) {
            clearInterval(this.ticker);
            this.ticker = null;
        }
    },

    onPin1Input(e) {
        this.setData({ pin1: cleanDigits(e.detail.value), settingError: '' });
    },

    onPin2Input(e) {
        this.setData({ pin2: cleanDigits(e.detail.value), settingError: '' });
    },

    savePin() {
        const p1 = this.data.pin1;
        const p2 = this.data.pin2;
        if (!/^\d{4}$/.test(p1)) {
            this.setData({ settingError: '口令要 4 位数字哦' });
            return;
        }
        if (p1 !== p2) {
            this.setData({ settingError: '两次输入的口令不一样，请再输一次' });
            return;
        }
        const state = store.load();
        state.pin = p1;
        state.pinFailCount = 0;
        state.pinLockUntil = 0;
        store.save(state);
        this.setData({ pin1: '', pin2: '', settingError: '', pinInput: '', error: '' });
        this.refresh();
        wx.showToast({ title: '口令设好了', icon: 'success' });
    },

    goChild() {
        wx.reLaunch({ url: '/pages/child/today/today' });
    },

    openParent() {
        const state = store.load();
        const lock = this.lockTextOf(state);
        if (lock) {
            wx.showToast({ title: lock, icon: 'none' });
            return;
        }
        this.setData({ mode: 'pin', pinInput: '', error: '' });
    },

    closePin() {
        this.setData({ mode: 'choose', pinInput: '', error: '' });
    },

    onPinInput(e) {
        this.setData({ pinInput: cleanDigits(e.detail.value), error: '' });
    },

    submitPin() {
        const state = store.load();
        const lock = this.lockTextOf(state);
        if (lock) {
            this.setData({ error: lock });
            return;
        }
        const input = this.data.pinInput;
        if (!/^\d{4}$/.test(input)) {
            this.setData({ error: '请输入 4 位数字口令' });
            return;
        }
        if (input === state.pin) {
            state.pinFailCount = 0;
            state.pinLockUntil = 0;
            store.save(state);
            this.setData({ pinInput: '', error: '' });
            wx.reLaunch({ url: '/pages/parent/overview/overview' });
            return;
        }
        const fails = (state.pinFailCount || 0) + 1;
        if (fails >= 5) {
            state.pinFailCount = 0;
            state.pinLockUntil = Date.now() + 60000;
            store.save(state);
            this.setData({ pinInput: '', error: '口令不对，已经连错 5 次了，请 1 分钟后再试' });
            return;
        }
        state.pinFailCount = fails;
        store.save(state);
        this.setData({ pinInput: '', error: '口令不对，还可以再试 ' + (5 - fails) + ' 次' });
    },
});
