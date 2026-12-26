// 家长端 · 解析确认（老师原话对照 → 三类分拣 → 范围查表 → 步骤 / 日期 / 方案 → 加入计划才生效）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const planner = require('../../../utils/planner.js');
const zlib = require('../../../utils/zlibrary.js');
const ui = require('../../../utils/ui.js');

const SUBJECT_CLASS = { 语文: 'tag-green', 数学: 'tag-blue', 英语: 'tag-amber', 其他: 'tag-gray' };
const KIND_LABEL = { study: '学习项', parent_prep: '家长准备项', event: '日程提醒' };
const KIND_CLASS = { study: 'tag-green', parent_prep: 'tag-amber', event: 'tag-blue' };
const VERIFY_LABEL = { program_read: '程序播报', parent_read: '家长读词', parent_confirm: '家长看过', parent_sign: '家长签字', self: '' };

function emptyPanel() {
    return { show: false, mode: '', title: '', hint: '', groups: [], selectedCount: 0, min: 0, max: 0, itemUid: '' };
}

Page({
    data: {
        hasDraft: false,
        manual: false,
        text: '',
        removalsText: '',
        questions: [],
        clarifyAnswer: '',
        prepItems: [],
        studyItems: [],
        tables: [],
        hasTables: false,
        hasChoice: false,
        choices: [],
        choice: '抄写',
        hasCopyWords: false,
        copyUnits: [],
        dictInfo: null,
        hasSheets: false,
        practiceSheets: 1,
        hasOptionalOption: false,
        optionalPrep: '',
        includeOptional: false,
        steps: [],
        stepsEmpty: true,
        summaryNote: '',
        capacityNote: '',
        gapNote: '',
        canCommit: false,
        reminders: [],
        hasReminders: false,
        wordPanel: emptyPanel(),
        confirmBox: ui.box(),
    },

    onLoad() {
        const draft = store.loadDraft();
        this.now = dateUtil.nowParts();
        this.state = store.load();
        if (!draft || !draft.items) {
            this.setData({ hasDraft: false });
            return;
        }
        this.draft = draft;
        // 排期沿用“录入时刻”，保证家长改选项时日期稳定
        this.now = { date: draft.today, minutes: draft.created_minutes };
        planner.initWordSelections(draft, this.state);
        this.setData({ hasDraft: true });
        this.applyView();
    },

    applyView() {
        this.setData(this.buildView());
    },

    findReview() {
        const items = (this.draft && this.draft.items) || [];
        for (let i = 0; i < items.length; i++) {
            if (items[i].item_kind === 'study' && items[i].tpl === 'review_choice') return items[i];
        }
        return null;
    },

    buildView() {
        const d = this.draft;
        const today = d.today;
        const tomorrow = dateUtil.addDays(today, 1);
        const review = this.findReview();

        // 预处理说明
        const rm = d.removals || {};
        const rmBits = [];
        if (rm.signature) rmBits.push('署名「' + rm.signature + '」');
        if (rm.mentions) rmBits.push('@ 提醒 ' + rm.mentions + ' 处');
        if (rm.emoji) rmBits.push('表情 ' + rm.emoji + ' 处');
        if (rm.maskedPhone) rmBits.push('电话样式 ' + rm.maskedPhone + ' 处');
        if (rm.maskedId) rmBits.push('证件号样式 ' + rm.maskedId + ' 处');
        const removalsText = rmBits.length ? '已自动去掉：' + rmBits.join('、') : '';

        // 问题（最多 1 个）
        const questions = (d.questions || []).slice(0, 1).map(function (q) {
            return { itemUid: q.item_uid || '', question: q.question, options: q.options || [] };
        });

        // 三类分拣
        const prepItems = [];
        const studyItems = [];
        let hasOptionalOption = false;
        let optionalPrep = '';
        (d.items || []).forEach(function (it) {
            if (it.item_kind === 'parent_prep') {
                prepItems.push({ uid: it.uid, title: it.parent_prep || it.title_child, quote: it.raw_quote || '' });
                return;
            }
            if (it.item_kind !== 'study') return;
            const detailBits = [];
            if (it.scope && it.scope.kind !== 'none') detailBits.push('范围：' + zlib.scopeLabel(it.scope));
            if (it.tpl === 'review_choice') {
                detailBits.push('老师没写数量 → 先按建议勾好词（抄写每单元 8 个词 / 听写 5 个词），可在「看 / 换词」里随意增减，不设数量上限');
            } else if (it.quantity && it.unit) {
                detailBits.push('数量：' + it.quantity + ' ' + (it.unit === '全' ? '个词' : it.unit));
            }
            if (it.options && it.options.length) {
                detailBits.push('老师给的方式：' + it.options.map(function (o) { return o.mode; }).join(' / ') + (it.options.length > 1 ? ' 二选一' : ''));
            }
            if (it.page_ref) detailBits.push('页码：第 ' + it.page_ref + ' 页');
            if (it.material) detailBits.push('材料：《' + it.material + '》');
            const low = it.confidence < 0.7 && !it.manual;
            studyItems.push({
                uid: it.uid,
                subject: it.subject || '其他',
                subjectClass: SUBJECT_CLASS[it.subject] || 'tag-gray',
                kindLabel: KIND_LABEL.study,
                kindClass: KIND_CLASS.study,
                title: it.title_child,
                detail: detailBits.join('；'),
                quote: it.raw_quote ? '「' + it.raw_quote + '」' : '（手动模板建卡）',
                low: low,
                lowText: low ? '想请你核对一下（把握 ' + Math.round((it.confidence || 0) * 100) + '%）' : '',
                suggested: !!it.suggested,
            });
        });

        // 日程提醒
        const reminders = (d.reminders || []).map(function (r) {
            let dateLabel = r.date ? dateUtil.shortLabel(r.date) : (r.date_text || '日期待定');
            if (r.date === today) dateLabel = '今天 ' + dateLabel;
            if (r.date === tomorrow) dateLabel = '明天 ' + dateLabel;
            if (r.optional_prep) {
                hasOptionalOption = true;
                if (!optionalPrep) optionalPrep = r.optional_prep;
            }
            return {
                id: r.id,
                title: r.title,
                dateLabel: dateLabel,
                timeText: r.time_text || '',
                optionalPrep: r.optional_prep || '',
                quote: r.raw_quote ? '「' + r.raw_quote + '」' : '',
            };
        });

        // 范围查表
        const tables = (d.tables || []).map(function (t) {
            const lk = t.lookup;
            function statusFields(kind) {
                const st = lk.status[kind];
                return {
                    statusLabel: st === 'signed' ? '已签字' : '待家长签字',
                    statusClass: st === 'signed' ? 'tag-green' : 'tag-amber',
                };
            }
            const sc = statusFields('chars');
            const sw = statusFields('writeChars');
            const rows = [
                Object.assign({ key: 'chars', name: '识字表', value: lk.counts.chars.total + ' 字（生字 ' + lk.counts.chars.shengzi + ' + 蓝字多音字 ' + lk.counts.chars.poly + '）', note: lk.status.chars === 'signed' ? '孩子端可展示具体字词' : '家长端参考；孩子端只显示范围描述' }, sc),
                Object.assign({ key: 'writeChars', name: '写字表', value: lk.counts.writeChars.total + ' 字（含多音字提示 ' + lk.counts.writeChars.poly + ' 个）', note: lk.status.writeChars === 'signed' ? '孩子端可展示具体字词' : '家长端参考；孩子端只显示范围描述' }, sw),
                { key: 'words', name: '词语表', value: lk.counts.words.total + ' 词条（印刷 ' + lk.counts.words.printed + ' + 手写 ' + lk.counts.words.handwritten + '）', statusLabel: '已签字', statusClass: 'tag-green', note: '抄写 / 听写选词只从这里取' },
            ];
            return { key: t.key, label: t.label, rows: rows };
        });

        // 选项、词表、张数
        const modes = review ? (review.options || []).map(function (o) { return o.mode; }) : [];
        const hasChoice = !!(review && modes.length > 1);
        const choices = (review ? review.options || [] : []).map(function (o) {
            return { mode: o.mode, label: o.mode, active: o.mode === d.choice };
        });
        const units = review ? ((review.scope && review.scope.units) || []) : [];
        const copyUnits = [];
        if (review && d.choice === '抄写') {
            units.forEach(function (u) {
                const arr = d.copyWords[u] || [];
                if (arr.length) copyUnits.push({ unit: u, label: '第 ' + u + ' 单元', words: arr.slice(), count: arr.length });
            });
        }
        let dictInfo = null;
        if (review && modes.indexOf('听写') >= 0) {
            const selected = (d.dictWordsByUid[review.uid] || []).length;
            dictInfo = { uid: review.uid, count: selected, enough: selected > 0 };
        }
        const hasSheets = (d.items || []).some(function (it) { return it.item_kind === 'study' && it.tpl === 'printed_practice'; });

        // 步骤
        const steps = (d.steps || []).map(function (s) {
            let dateLabel = dateUtil.shortLabel(s.scheduled_date);
            if (s.scheduled_date === today) dateLabel = '今天 ' + dateLabel;
            else if (s.scheduled_date === tomorrow) dateLabel = '明天 ' + dateLabel;
            return {
                id: s.id,
                seq: s.seq,
                title: s.title_child,
                est: s.est_min,
                dateValue: s.scheduled_date,
                dateLabel: dateLabel,
                verifyLabel: VERIFY_LABEL[s.verify_mode] || '',
                isOptional: !!s.is_optional,
                needsPrint: !!s.needs_print,
                sourceOption: s.source_option || '',
                wordsText: s.words && s.words.length && (s.verify_mode === 'program_read' || s.verify_mode === 'parent_read') ? (s.verify_mode === 'program_read' ? '程序播报：' : '家长读：') + s.words.join('、') : '',
            };
        });

        const info = d.capacityInfo || {};
        let capacityNote = '';
        if (info.cutoffPassed) {
            capacityNote = '已经过了 20:30，默认从明天排起（可改今天）';
        } else {
            capacityNote = '今天还能用约 ' + info.capacity + ' 分钟（' + (info.isWeekend ? '周末上限 ' : '每日上限 ') + info.limit + ' − 今天已排 ' + info.plannedToday + (info.reserve ? ' − 英语预留 ' + info.reserve : '') + '）';
        }

        const summaryNote = steps.length && d.summary ? d.summary.note : '';
        let gapNote = d.gapNote || '';
        if (!steps.length && !gapNote) {
            if (d.choice === '听写' && review) {
                gapNote = '听写要先在词表里勾上词，勾至少 1 个就会生成听写步骤（数量不限）。点上面的「看 / 改听写词」来选。';
            } else if (review) {
                gapNote = '抄写要先在词表里勾上词，勾至少 1 个就会生成抄写步骤（数量不限）。点上面的「看 / 换词」来选。';
            } else if (d.manual) {
                gapNote = '这个模板还没有生成步骤，请返回重选一个模板。';
            } else {
                gapNote = '还没有可加入的步骤。';
            }
        }
        const canCommit = steps.length > 0;

        return {
            hasDraft: true,
            manual: !!d.manual,
            text: d.text || '',
            removalsText: removalsText,
            questions: questions,
            clarifyAnswer: d.clarify_answer || '',
            prepItems: prepItems,
            studyItems: studyItems,
            tables: tables,
            hasTables: tables.length > 0,
            hasChoice: hasChoice,
            choices: choices,
            choice: d.choice || '抄写',
            hasCopyWords: copyUnits.length > 0,
            copyUnits: copyUnits,
            dictInfo: dictInfo,
            hasSheets: hasSheets,
            practiceSheets: d.practiceSheets || 1,
            hasOptionalOption: hasOptionalOption,
            optionalPrep: optionalPrep,
            includeOptional: !!d.includeOptional,
            steps: steps,
            stepsEmpty: steps.length === 0,
            summaryNote: summaryNote,
            capacityNote: capacityNote,
            gapNote: gapNote,
            canCommit: canCommit,
            reminders: reminders,
            hasReminders: reminders.length > 0,
        };
    },

    saveAndRefresh() {
        planner.recalc(this.draft, this.now, this.state);
        store.saveDraft(this.draft);
        this.applyView();
    },

    switchChoice(e) {
        const mode = e.currentTarget.dataset.mode;
        if (!mode || this.draft.choice === mode) return;
        this.draft.choice = mode;
        this.draft.minimal = false;
        this.saveAndRefresh();
    },

    toggleOptional(e) {
        const on = !!e.detail.value;
        this.draft.includeOptional = on;
        if (on) {
            // 重新打开时把之前“移除过可选准备”的记录清掉，让它按日期回来
            this.draft.removedKeys = (this.draft.removedKeys || []).filter(function (k) { return String(k).indexOf('optional|') !== 0; });
        }
        this.saveAndRefresh();
    },

    changeSheets(e) {
        const delta = Number(e.currentTarget.dataset.delta);
        const next = Math.max(1, Math.min(4, (this.draft.practiceSheets || 1) + delta));
        if (next === (this.draft.practiceSheets || 1)) return;
        this.draft.practiceSheets = next;
        this.draft.minimal = false;
        this.saveAndRefresh();
    },

    // ---------- 选词面板 ----------
    buildCopyPanel() {
        const review = this.findReview();
        const d = this.draft;
        const units = review ? ((review.scope && review.scope.units) || []) : [];
        const groups = units.map(function (u) {
            const pool = (d.wordPools && d.wordPools.byUnit && d.wordPools.byUnit[u]) || [];
            const selected = d.copyWords[u] || [];
            return {
                label: '第 ' + u + ' 单元',
                unit: u,
                words: pool.map(function (p) {
                    return {
                        word: p.word,
                        checked: selected.indexOf(p.word) >= 0,
                        sub: '第 ' + p.lesson_no + ' 课' + (p.handwritten ? ' · 手写' : ''),
                    };
                }),
            };
        });
        let selectedCount = 0;
        units.forEach(function (u) { selectedCount += (d.copyWords[u] || []).length; });
        return {
            show: true,
            mode: 'copy',
            title: '换抄写的词',
            hint: '词只从已签字的词语表里取；每个单元想抄几个就勾几个，不限数量，按 4 个一组抄写。',
            groups: groups,
            selectedCount: selectedCount,
            min: 0,
            max: 0,
            itemUid: review ? review.uid : '',
        };
    },

    buildDictPanel(itemUid) {
        const d = this.draft;
        const item = (d.items || []).filter(function (it) { return it.uid === itemUid; })[0];
        if (!item || !item.scope) return emptyPanel();
        const scope = item.scope;
        const pools = d.wordPools || { byUnit: {}, byLesson: {} };
        const selected = d.dictWordsByUid[itemUid] || [];
        let pool = [];
        if (scope.kind === 'unit') {
            const seen = {};
            (scope.units || []).forEach(function (u) {
                (pools.byUnit[u] || []).forEach(function (p) {
                    if (seen[p.word]) return;
                    seen[p.word] = true;
                    pool.push({ word: p.word, lesson_no: p.lesson_no || '', handwritten: !!p.handwritten });
                });
            });
        } else if (scope.kind === 'lesson') {
            const seen2 = {};
            (scope.lessons || []).forEach(function (l) {
                (pools.byLesson[l] || []).forEach(function (p) {
                    if (seen2[p.word]) return;
                    seen2[p.word] = true;
                    pool.push({ word: p.word, lesson_no: p.lesson_no || l, handwritten: !!p.handwritten });
                });
            });
        }
        return {
            show: true,
            mode: 'dict',
            title: '选听写的词',
            hint: '从已签字的词语表里选词，想听写几个就勾几个，不限数量；听写时由小步星球播报词语（每个词读两遍，中间留时间写）。',
            groups: [
                {
                    label: zlib.scopeLabel(scope) + ' 词语',
                    unit: '',
                    words: pool.map(function (p) {
                        return {
                            word: p.word,
                            checked: selected.indexOf(p.word) >= 0,
                            sub: p.lesson_no ? '第 ' + p.lesson_no + ' 课' + (p.handwritten ? ' · 手写' : '') : '',
                        };
                    }),
                },
            ],
            selectedCount: selected.length,
            min: 0,
            max: 0,
            itemUid: itemUid,
        };
    },

    openCopyPanel() {
        this.setData({ wordPanel: this.buildCopyPanel() });
    },

    openDictPanel(e) {
        const uid = e.currentTarget.dataset.uid;
        if (!uid) return;
        this.setData({ wordPanel: this.buildDictPanel(uid) });
    },

    noop() {},

    closeWordPanel() {
        this.setData({ wordPanel: emptyPanel() });
    },

    refreshPanel() {
        const panel = this.data.wordPanel;
        if (!panel.show) return;
        if (panel.mode === 'copy') this.setData({ wordPanel: this.buildCopyPanel() });
        else if (panel.mode === 'dict') this.setData({ wordPanel: this.buildDictPanel(panel.itemUid) });
    },

    toggleWord(e) {
        const panel = this.data.wordPanel;
        if (!panel.show) return;
        const word = e.currentTarget.dataset.word;
        if (!word) return;
        if (panel.mode === 'copy') {
            const unit = String(e.currentTarget.dataset.unit);
            const arr = (this.draft.copyWords[unit] || []).slice();
            const idx = arr.indexOf(word);
            if (idx >= 0) arr.splice(idx, 1);
            else arr.push(word);
            this.draft.copyWords[unit] = arr;
            this.draft.minimal = false;
        } else if (panel.mode === 'dict') {
            const uid = panel.itemUid;
            const arr = (this.draft.dictWordsByUid[uid] || []).slice();
            const idx = arr.indexOf(word);
            if (idx >= 0) arr.splice(idx, 1);
            else arr.push(word);
            this.draft.dictWordsByUid[uid] = arr;
            this.draft.minimal = false;
        }
        this.afterWordChange();
    },

    // 全选 / 全不选（词表不限数量：可以一次全勾上）
    selectAllWords() {
        const panel = this.data.wordPanel;
        if (!panel.show) return;
        if (panel.mode === 'copy') {
            panel.groups.forEach((g) => {
                this.draft.copyWords[String(g.unit)] = g.words.map(function (w) { return w.word; });
            });
        } else if (panel.mode === 'dict') {
            const all = [];
            panel.groups.forEach(function (g) {
                g.words.forEach(function (w) {
                    if (all.indexOf(w.word) < 0) all.push(w.word);
                });
            });
            this.draft.dictWordsByUid[panel.itemUid] = all;
        }
        this.draft.minimal = false;
        this.afterWordChange();
    },

    clearAllWords() {
        const panel = this.data.wordPanel;
        if (!panel.show) return;
        if (panel.mode === 'copy') {
            panel.groups.forEach((g) => {
                this.draft.copyWords[String(g.unit)] = [];
            });
        } else if (panel.mode === 'dict') {
            this.draft.dictWordsByUid[panel.itemUid] = [];
        }
        this.draft.minimal = false;
        this.afterWordChange();
    },

    afterWordChange() {
        planner.recalc(this.draft, this.now, this.state);
        store.saveDraft(this.draft);
        this.applyView();
        this.refreshPanel();
    },

    // ---------- 步骤编辑 ----------
    onStepDate(e) {
        const stepId = e.currentTarget.dataset.id;
        const value = e.detail.value;
        if (!stepId || !value) return;
        planner.setStepDate(this.draft, stepId, value);
        store.saveDraft(this.draft);
        this.applyView();
    },

    removeStep(e) {
        const stepId = e.currentTarget.dataset.id;
        planner.removeStep(this.draft, stepId);
        store.saveDraft(this.draft);
        this.applyView();
    },

    answerClarify(e) {
        const option = e.currentTarget.dataset.option;
        this.draft.clarify_answer = option;
        store.saveDraft(this.draft);
        this.applyView();
    },

    minimalOnly() {
        if (!this.draft.steps || !this.draft.steps.length) return;
        ui.ask(this, {
            title: '只留最小必做',
            content: '每个单元只留 1 组抄写（4 个词）或 5 个听写词；朗读只读第 1 单元；打印练习 1 张。其余这一次先不做，想全做可以再录一次。',
            confirmText: '只留必做',
            cancelText: '先不改',
            tone: 'primary',
        }, () => {
            const d = this.draft;
            d.minimal = true;
            d.practiceSheets = 1;
            const review = this.findReview();
            if (review) {
                const units = (review.scope && review.scope.units) || [];
                if (d.choice === '听写') {
                    const cur = d.dictWordsByUid[review.uid] || [];
                    d.dictWordsByUid[review.uid] = cur.slice(0, 5);
                } else {
                    units.forEach((u) => {
                        const arr = d.copyWords[u] || [];
                        d.copyWords[u] = arr.slice(0, 4);
                    });
                }
            }
            this.saveAndRefresh();
            wx.showToast({ title: '已改成最小必做', icon: 'none' });
        });
    },

    confirmOk() {
        ui.ok(this);
    },

    confirmCancel() {
        ui.cancel(this);
    },

    commit() {
        if (!this.data.canCommit) {
            wx.showToast({ title: this.data.gapNote || '还没有可加入的步骤', icon: 'none' });
            return;
        }
        const out = planner.commitDraft(this.draft);
        const state = store.load();
        state.plans = (state.plans || []).concat(out.planItems);
        state.reminders = (state.reminders || []).concat(out.reminders);
        state.teacherTasks = [out.teacherTask].concat(state.teacherTasks || []).slice(0, 20);
        state.parseLogs = [out.parseLog].concat(state.parseLogs || []).slice(0, 50);
        store.save(state);
        store.clearDraft();
        wx.reLaunch({ url: '/pages/parent/board/board?added=1' });
    },

    cancel() {
        const pages = getCurrentPages();
        if (pages.length > 1) wx.navigateBack();
        else wx.reLaunch({ url: '/pages/parent/plan/plan' });
    },
});
