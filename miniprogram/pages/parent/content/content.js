// 家长端 · 内容与审核（三科内容清单 + 签字状态；识字表 / 写字表本机签字后放行孩子端查表）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const zlib = require('../../../utils/zlibrary.js');
const catalog = require('../../../data/catalog.js');
const ui = require('../../../utils/ui.js');

const LEDGER_PREVIEW = 10;

function partText(parts) {
    const names = {
        oral: '口算', word: '应用题', three_digit: '三位数', remainder: '有余数除法', picture: '图文题',
        letter_sounds: '字母音', cvc_words: 'CVC 拼读', sight_words: '高频词', letters: '字母名/形',
    };
    return Object.keys(parts || {}).map(function (k) {
        return (names[k] || k) + ' ' + parts[k];
    }).join(' · ');
}

Page({
    data: {
        generatedAt: catalog.generated_at || '',
        totals: { total: 0, signed: 0, needs_parent: 0 },
        signedPct: 0,
        cards: [],
        wordsCard: null,
        units: [],
        ledgerRows: [],
        hasLedger: false,
        needCount: 0,
        confirmBox: ui.box(),
    },

    onShow() {
        this.reload();
    },

    reload() {
        const state = store.load();
        const sign = state.contentSign || {};
        const c = catalog.chinese;

        const charsSigned = sign.chars === true;
        const writeSigned = sign.writeChars === true;

        const cards = [
            {
                key: 'chars',
                title: c.chars.title,
                countText: c.chars.total + ' 字',
                detail: '生字 ' + c.chars.shengzi + ' + 蓝字多音字 ' + c.chars.poly + ' · ' + c.chars.groups + ' 组',
                signed: charsSigned,
                statusLabel: charsSigned ? '已签字' : '待家长签字',
                statusClass: charsSigned ? 'tag-green' : 'tag-amber',
                atLabel: charsSigned && sign.charsAt ? '签字时间：' + dateUtil.dateTimeLabel(sign.charsAt) : '',
                note: charsSigned ? '孩子端查生字时可以看到具体字与组词。' : '未签字：孩子端查表只显示「第 X 单元」范围，不显示具体字。家长端可以照常查表。',
                actionLabel: charsSigned ? '' : '签字确认识字表',
            },
            {
                key: 'writeChars',
                title: c.writeChars.title,
                countText: c.writeChars.total + ' 字',
                detail: '会写字 · 含多音字提示 ' + c.writeChars.poly + ' 个 · ' + c.writeChars.groups + ' 组',
                signed: writeSigned,
                statusLabel: writeSigned ? '已签字' : '待家长签字',
                statusClass: writeSigned ? 'tag-green' : 'tag-amber',
                atLabel: writeSigned && sign.writeCharsAt ? '签字时间：' + dateUtil.dateTimeLabel(sign.writeCharsAt) : '',
                note: writeSigned ? '孩子端查写字表时可以看到具体字。' : '未签字：孩子端只显示范围，不显示具体字。家长端可以照常查表。',
                actionLabel: writeSigned ? '' : '签字确认写字表',
            },
        ];

        const w = c.words;
        const wordsCard = {
            title: w.title,
            countText: w.total + ' 词条',
            detail: '印刷词表 ' + w.printed + ' + 手写补充 ' + w.handwritten,
            ledgerText: '听写台账 ' + (w.ledgerRows || 0) + ' 条 · 已签 ' + (w.ledgerSigned || 0),
            statusLabel: '已签字',
            note: '抄写 / 听写的选词只从已签字的词语表里取。',
        };

        const m = catalog.math;
        const e = catalog.english;
        const extraCards = [
            {
                key: 'math',
                title: m.title,
                countText: m.total + ' 题',
                statusLabel: '已签字 ' + m.signed + ' / ' + m.total,
                statusClass: 'tag-green',
                detail: partText(m.parts),
                note: '老师消息首版不做静态题，数学题只作家长参考与后续「练习」用。',
            },
            {
                key: 'english',
                title: e.title,
                countText: e.total + ' 条',
                statusLabel: '已签字 ' + e.signed + ' / ' + e.total,
                statusClass: 'tag-green',
                detail: partText(e.parts),
                note: '首版只做英语任务卡、跟读与热身；示范音频待录，静态题不做。',
            },
        ];

        const units = zlib.unitOverview(sign).map(function (u) {
            return {
                unit: u.unit,
                label: u.label,
                lessons: u.lessons,
                charsText: u.chars + '（生字 ' + u.shengzi + ' · 多音 ' + u.poly + '）',
                writeText: u.writeChars + ' 字',
                wordsText: u.words + ' 词条（' + u.printed + ' + ' + u.handwritten + '）',
            };
        });

        const byType = (catalog.ledger && catalog.ledger.by_type) || {};
        const ledgerRows = Object.keys(byType).map(function (name) {
            const row = byType[name];
            const ok = row.signed >= row.total;
            return {
                name: name,
                total: row.total,
                signed: row.signed,
                countText: row.signed + ' / ' + row.total,
                statusLabel: ok ? '已签' : (row.signed > 0 ? '部分已签' : '待签'),
                statusClass: ok ? 'tag-green' : (row.signed > 0 ? 'tag-blue' : 'tag-amber'),
            };
        });
        const needCount = ledgerRows.filter(function (r) { return r.signed < r.total; }).length;

        const totals = catalog.totals || { total: 0, signed: 0, needs_parent: 0 };
        this.setData({
            generatedAt: catalog.generated_at || '',
            totals: totals,
            signedPct: totals.total ? Math.round((totals.signed / totals.total) * 100) : 0,
            cards: cards.concat(extraCards),
            wordsCard: wordsCard,
            units: units,
            ledgerRows: ledgerRows,
            hasLedger: ledgerRows.length > 0,
            needCount: needCount,
            signedCount: totals.signed,
            needsParent: totals.needs_parent,
        });
    },

    signTable(e) {
        const kind = e.currentTarget.dataset.kind;
        if (!kind) return;
        const label = kind === 'chars' ? '识字表（482 字）' : '写字表（250 字）';
        ui.ask(this, {
            title: '签字确认',
            content: '确认' + label + '已经家长审核通过？签字后孩子端查表时可以看到具体字词，并在本机记下签字时间。',
            confirmText: '确认签字',
            cancelText: '再看看',
            tone: 'primary',
        }, () => {
            const state = store.load();
            if (!state.contentSign) state.contentSign = { chars: false, writeChars: false, charsAt: null, writeCharsAt: null };
            const ts = Date.now();
            state.contentSign[kind] = true;
            if (kind === 'chars') state.contentSign.charsAt = ts;
            else state.contentSign.writeCharsAt = ts;
            store.save(state);
            this.reload();
            wx.showToast({ title: '已签字', icon: 'none' });
        });
    },

    revokeTable(e) {
        const kind = e.currentTarget.dataset.kind;
        if (!kind) return;
        ui.ask(this, {
            title: '撤回签字？',
            content: '撤回后，孩子端查表只显示范围、不显示具体字。可以随时再签字。',
            confirmText: '撤回',
            cancelText: '不撤回',
            tone: 'danger',
        }, () => {
            const state = store.load();
            if (!state.contentSign) state.contentSign = { chars: false, writeChars: false, charsAt: null, writeCharsAt: null };
            state.contentSign[kind] = false;
            if (kind === 'chars') state.contentSign.charsAt = null;
            else state.contentSign.writeCharsAt = null;
            store.save(state);
            this.reload();
            wx.showToast({ title: '已撤回签字', icon: 'none' });
        });
    },

    confirmOk() {
        ui.ok(this);
    },

    confirmCancel() {
        ui.cancel(this);
    },

    noop() {},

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
