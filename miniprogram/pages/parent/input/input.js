// 家长端 · 录入老师任务（首版仅文字：粘贴 / 输入微信群文字）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const parser = require('../../../utils/parser.js');
const planner = require('../../../utils/planner.js');
const feedback = require('../../../utils/feedback.js');

Page({
    data: {
        text: '',
        charCount: 0,
        loading: false,
        errorMsg: '',
        showTemplates: false,
        templates: feedback.TEMPLATES.map(function (t) { return { key: t.key, name: t.name, desc: t.desc }; }),
        hasDraft: false,
        example: '例：1️⃣复习第一单元生字词，可以抄写也可以听写 2️⃣大声朗读知识点总结 3️⃣下周一彩排',
    },

    onShow() {
        this.setData({ hasDraft: !!store.loadDraft(), loading: false });
    },

    onInput(e) {
        const text = e.detail.value || '';
        this.setData({ text: text, charCount: text.length, errorMsg: '' });
    },

    clearText() {
        this.setData({ text: '', charCount: 0, errorMsg: '' });
    },

    toggleTemplates() {
        this.setData({ showTemplates: !this.data.showTemplates });
    },

    parseNow() {
        if (this.data.loading) return;
        const raw = (this.data.text || '').trim();
        if (raw.length < 4) {
            this.setData({ errorMsg: '先把老师发的文字粘贴进来（或手动输入）' });
            return;
        }
        if (raw.length > 600) {
            this.setData({ errorMsg: '文字超过 600 字了，请分两次录入，或删掉一部分' });
            return;
        }
        this.setData({ loading: true, errorMsg: '', showTemplates: false });
        // 本地规则解析：直接算，不联网；给一点渲染时间让按钮进入加载态
        setTimeout(() => {
            try {
                const now = dateUtil.nowParts();
                const state = store.load();
                const parsed = parser.parseMessage(raw, { today: now.date });
                if (!parsed.items.length) {
                    this.setData({ loading: false, showTemplates: true, errorMsg: '这段文字我没拆出来，可以用下面的模板手动建一张卡。' });
                    return;
                }
                const draft = planner.createDraft(parsed, now, state);
                store.saveDraft(draft);
                this.setData({ loading: false });
                wx.navigateTo({ url: '/pages/parent/confirm/confirm' });
            } catch (e) {
                this.setData({ loading: false, showTemplates: true, errorMsg: '解析出了点小状况，可以用下面的模板手动建卡。' });
            }
        }, 120);
    },

    useTemplate(e) {
        const key = e.currentTarget.dataset.key;
        try {
            const now = dateUtil.nowParts();
            const state = store.load();
            const draft = planner.createManualDraft(key, now, state);
            store.saveDraft(draft);
            wx.navigateTo({ url: '/pages/parent/confirm/confirm' });
        } catch (err) {
            wx.showToast({ title: '模板打开没成功，再试一次', icon: 'none' });
        }
    },

    goDraft() {
        if (!store.loadDraft()) {
            wx.showToast({ title: '上次的拆解已经处理过了', icon: 'none' });
            this.setData({ hasDraft: false });
            return;
        }
        wx.navigateTo({ url: '/pages/parent/confirm/confirm' });
    },

    goBack() {
        const pages = getCurrentPages();
        if (pages.length > 1) wx.navigateBack();
        else wx.reLaunch({ url: '/pages/parent/plan/plan' });
    },
});
