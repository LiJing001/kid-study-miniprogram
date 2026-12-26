// 规则拆解 + 查表 + 傍晚排期（确定性规则，不调用模型）
// 规格：docs/07-个性化任务-功能规格-v1.1.md §3.1 / §4 / §6.3
const zlib = require('./zlibrary.js');
const dateUtil = require('./date.js');
const { TEMPLATES, templateByKey } = require('./feedback.js');

const CUTOFF_MIN = 20 * 60 + 30; // 20:30

function genId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.floor(Math.random() * 100000).toString(36);
}

function chunk(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
}

function uniqueWords(pool) {
    const seen = {};
    const out = [];
    (pool || []).forEach(function (p) {
        if (!seen[p.word]) {
            seen[p.word] = true;
            out.push(p);
        }
    });
    return out;
}

function scopeKey(scope) {
    if (!scope) return 'none';
    return (scope.kind || 'none') + ':' + ((scope.units || []).join(',') || '') + ':' + ((scope.lessons || []).join(',') || '');
}

function poolForScope(scope) {
    if (!scope) return [];
    if (scope.kind === 'unit') return zlib.wordsInUnits(scope.units);
    if (scope.kind === 'lesson') return zlib.wordsInLessons(scope.lessons);
    return [];
}

function defaultWordsForUnit(unit, n) {
    return uniqueWords(zlib.wordsInUnits([unit]))
        .map(function (p) { return p.word; })
        .slice(0, n);
}

function makeStep(o) {
    return Object.assign({
        id: genId('s'),
        seq: 0,
        title_child: '',
        est_min: 8,
        guide: '',
        verify_mode: 'self',
        block_kind: 'study',
        is_optional: false,
        source_option: '',
        task_kind: 'other',
        words: [],
        needs_print: false,
        item_uid: '',
        scheduled_date: '',
        suggested_date: '',
        lock_date: false,
    }, o);
}

// ---------- 选词初始化（抄写词 / 听写词） ----------
function initWordSelections(draft, state) {
    draft.copyWords = draft.copyWords || {};
    draft.dictWordsByUid = draft.dictWordsByUid || {};
    (draft.items || []).forEach(function (it) {
        if (it.item_kind !== 'study') return;
        if (it.tpl === 'review_choice') {
            const units = (it.scope && it.scope.units) || [];
            units.forEach(function (u) {
                if (!draft.copyWords[u]) draft.copyWords[u] = defaultWordsForUnit(u, 8);
            });
            if (!draft.dictWordsByUid[it.uid]) {
                let d = [];
                units.forEach(function (u) {
                    d = d.concat(defaultWordsForUnit(u, 5));
                });
                draft.dictWordsByUid[it.uid] = d;
            }
        } else if (it.tpl === 'dictation') {
            if (!draft.dictWordsByUid[it.uid]) {
                const pool = uniqueWords(poolForScope(it.scope)).map(function (p) { return p.word; });
                const want = it.quantity && it.quantity > 0 ? it.quantity : 5;
                draft.dictWordsByUid[it.uid] = pool.slice(0, Math.min(Math.max(want, 1), pool.length));
            }
        }
    });
}

function resolveDictWords(draft, item) {
    const pool = uniqueWords(poolForScope(item.scope)).map(function (p) { return p.word; });
    const picked = (draft.dictWordsByUid && draft.dictWordsByUid[item.uid]) || [];
    if (!pool.length) return picked.slice();
    return picked.filter(function (w) { return pool.indexOf(w) >= 0; });
}

// ---------- 单个学习项的步骤模板 ----------
function buildItemSteps(item, draft, profile) {
    const steps = [];
    const slow = !!profile.slowWriting;
    const label = zlib.scopeLabel(item.scope);
    const uid = item.uid;

    function push(o) {
        const s = makeStep(Object.assign({ item_uid: uid }, o));
        steps.push(s);
        return s;
    }

    const tpl = item.tpl || 'generic';

    if (tpl === 'review_choice') {
        const units = (item.scope && item.scope.units) || [];
        const modes = (item.options || []).map(function (o) { return o.mode; });
        const choice = modes.indexOf('听写') >= 0 && draft.choice === '听写' ? '听写' : '抄写';
        if (choice === '听写') {
            let picked = resolveDictWords(draft, item);
            if (draft.minimal && picked.length > 5) picked = picked.slice(0, 5);
            if (!picked.length) return steps; // 词表不限数量：勾至少 1 个词就生成听写步骤（「只留最小必做」除外）
            const groups = chunk(picked, 5);
            groups.forEach(function (g, i) {
                push({
                    title_child: '听写' + label + ' 挑的易错词 第 ' + (i + 1) + ' 组（' + g.length + ' 个）',
                    est_min: 6,
                    guide: '听小步星球播报的词，写到本子上；每个词会读两遍，写完自己看一眼',
                    verify_mode: 'program_read',
                    source_option: '听写',
                    task_kind: 'dictation',
                    words: g,
                });
            });
        } else {
            units.forEach(function (u) {
                let words = draft.copyWords[u];
                if (words === undefined || words === null) words = defaultWordsForUnit(u, 8);
                if (draft.minimal && words.length > 4) words = words.slice(0, 4);
                if (!words.length) return; // 词表不限数量：该单元没勾词就不生成抄写步骤
                const groups = chunk(words, 4);
                groups.forEach(function (g, i) {
                    push({
                        title_child: '抄写第 ' + u + ' 单元词语 第 ' + (i + 1) + ' 组（' + g.length + ' 个，抄 1 遍）',
                        est_min: slow ? 8 : 6,
                        guide: '一组 ' + g.length + ' 个词，写完这一组就歇一下',
                        verify_mode: 'self',
                        source_option: '抄写',
                        task_kind: 'copy',
                        words: g,
                    });
                });
            });
        }
        return steps;
    }

    if (tpl === 'copy') {
        const pool = uniqueWords(poolForScope(item.scope)).map(function (p) { return p.word; });
        if (pool.length) {
            let want = item.quantity && item.quantity > 0 ? item.quantity : Math.min(pool.length, 8);
            want = Math.max(1, Math.min(want, pool.length));
            const groups = chunk(pool.slice(0, want), 4);
            groups.forEach(function (g, i) {
                push({
                    title_child: '抄写' + label + ' 词语 第 ' + (i + 1) + ' 组（' + g.length + ' 个，抄 1 遍）',
                    est_min: slow ? 8 : 6,
                    guide: '一组 ' + g.length + ' 个词，写完这一组就歇一下',
                    verify_mode: 'self',
                    source_option: '抄写',
                    task_kind: 'copy',
                    words: g,
                });
            });
        } else {
            push({
                title_child: item.title_child || '抄写词语',
                est_min: slow ? 8 : 6,
                guide: '按老师的要求写，写完自己看一眼',
                verify_mode: 'self',
                task_kind: 'copy',
            });
        }
        return steps;
    }

    if (tpl === 'dictation') {
        let picked = resolveDictWords(draft, item);
        const hasPool = uniqueWords(poolForScope(item.scope)).length > 0;
        if (draft.minimal && picked.length > 5) picked = picked.slice(0, 5);
        if (hasPool && !picked.length) return steps; // 词表不限数量：勾至少 1 个词就生成听写步骤
        if (picked.length) {
            const groups = chunk(picked, 5);
            groups.forEach(function (g, i) {
                push({
                    title_child: '听写' + (label ? label + ' ' : '') + '词语 第 ' + (i + 1) + ' 组（' + g.length + ' 个）',
                    est_min: 6,
                    guide: '听小步星球播报的词，写到本子上；每个词会读两遍，写完自己看一眼',
                    verify_mode: 'program_read',
                    task_kind: 'dictation',
                    words: g,
                });
            });
        } else {
            push({
                title_child: item.title_child || '听写词语',
                est_min: 8,
                guide: '请家长读词，写完自己看一眼',
                verify_mode: 'parent_read',
                task_kind: 'dictation',
            });
        }
        return steps;
    }

    if (tpl === 'read_material') {
        const material = item.material || '知识点总结';
        let units = (item.scope && item.scope.units) || [];
        // 「只留最小必做」：多单元朗读只留第 1 单元
        if (draft.minimal && units.length > 1) units = units.slice(0, 1);
        const times = item.quantity || 1;
        if (units.length) {
            units.forEach(function (u) {
                push({
                    title_child: '大声读《' + material + '》第 ' + u + ' 单元（' + times + ' 遍）',
                    est_min: 10,
                    guide: '用老师发的《' + material + '》，读的时候手指着字',
                    verify_mode: 'self',
                    task_kind: 'read',
                });
            });
        } else {
            push({
                title_child: '大声读《' + material + '》（' + times + ' 遍）',
                est_min: 10,
                guide: '用老师发的《' + material + '》，读的时候手指着字',
                verify_mode: 'self',
                task_kind: 'read',
            });
        }
        return steps;
    }

    if (tpl === 'read_text') {
        const n = item.quantity && item.quantity > 0 ? item.quantity : 1;
        push({
            title_child: '朗读' + (label || '课文') + '（' + n + ' 遍）',
            est_min: Math.min(15, Math.max(5, 4 + n * 2)),
            guide: '先听一遍，再跟着读一遍，最后自己读一遍',
            verify_mode: 'self',
            task_kind: 'read',
        });
        return steps;
    }

    if (tpl === 'english_follow') {
        const base = item.unit_ref ? 'Unit ' + item.unit_ref + ' ' : '英语';
        const n = item.quantity && item.quantity > 0 ? item.quantity : 1;
        if (profile.englishZero) {
            push({
                title_child: '先听 1 分钟旧字母音热身',
                est_min: 1,
                guide: '听一听之前学过的字母音，嘴巴跟着动一动',
                verify_mode: 'self',
                task_kind: 'warmup',
            });
        }
        push({
            title_child: base + '听 1 遍，再跟读 1 遍',
            est_min: 8,
            guide: '先听示范，再跟着读，读完一遍再读一遍',
            verify_mode: 'self',
            task_kind: 'english',
        });
        for (let i = 1; i < n; i++) {
            push({
                title_child: base + '再跟读 1 遍',
                est_min: 4,
                guide: '跟着音频再读一遍，读给爸爸妈妈听',
                verify_mode: 'self',
                task_kind: 'english',
            });
        }
        return steps.slice(0, 5);
    }

    if (tpl === 'recite') {
        const prefix = '背诵' + (label ? label + '：' : '：');
        push({ title_child: prefix + '先读 3 遍', est_min: 5, guide: '手指着字读，读顺了再往下', verify_mode: 'self', task_kind: 'recite' });
        push({ title_child: prefix + '看着提示试着背', est_min: 5, guide: '忘了就看一眼，再接着背', verify_mode: 'self', task_kind: 'recite' });
        push({ title_child: prefix + '从头到尾背一遍', est_min: 4, guide: '背给爸爸妈妈听，背完就完成了', verify_mode: 'parent_confirm', task_kind: 'recite' });
        return steps;
    }

    if (tpl === 'oral') {
        const count = item.quantity;
        const page = item.page_ref;
        if (count && count > 0) {
            const segs = Math.min(5, Math.ceil(count / 8));
            let left = count;
            for (let i = 0; i < segs; i++) {
                const c = i === segs - 1 ? left : Math.min(8, left);
                left -= c;
                push({
                    title_child: (page ? '口算本第 ' + page + ' 页 ' : '') + '第 ' + (i + 1) + ' 段（' + c + ' 道）',
                    est_min: 4,
                    guide: '先看清符号再算，一段做完歇一下',
                    verify_mode: 'self',
                    task_kind: 'oral',
                });
            }
        } else if (page) {
            push({
                title_child: '口算本第 ' + page + ' 页',
                est_min: 12,
                guide: '一题一题做，读完题再动笔',
                verify_mode: 'self',
                task_kind: 'oral',
            });
        } else {
            push({
                title_child: item.title_child || '做口算练习',
                est_min: 10,
                guide: '先看清符号再算，会的先做',
                verify_mode: 'self',
                task_kind: 'oral',
            });
        }
        return steps;
    }

    if (tpl === 'printed_practice') {
        const sheets = Math.max(1, Math.min(4, draft.practiceSheets || 1));
        const mat = item.material || '打印练习';
        for (let i = 0; i < sheets; i++) {
            push({
                title_child: '做打印的《' + mat + '》第 ' + (i + 1) + ' 张',
                est_min: 12,
                guide: '用爸爸妈妈打印好的练习，一张做完歇一下',
                verify_mode: 'self',
                task_kind: 'practice',
                needs_print: true,
            });
        }
        return steps;
    }

    if (tpl === 'exercise_book') {
        push({
            title_child: item.page_ref ? '做练习册第 ' + item.page_ref + ' 页' : (item.title_child || '做练习册'),
            est_min: 12,
            guide: '一题一题做，读完题再动笔',
            verify_mode: 'self',
            task_kind: 'practice',
        });
        return steps;
    }

    if (tpl === 'paper') {
        push({ title_child: '先做会的那一半', est_min: 12, guide: '从会做的开始，读完题再动笔', verify_mode: 'self', task_kind: 'practice' });
        push({ title_child: '再做剩下的', est_min: 12, guide: '做完一部分歇一下，再接着做', verify_mode: 'self', task_kind: 'practice' });
        return steps;
    }

    if (tpl === 'writing') {
        const prefix = (item.title_child || '写话') + '：';
        push({ title_child: prefix + '先说一说要写什么', est_min: 4, guide: '先说给爸爸妈妈听，说清楚时间、谁、做了什么', verify_mode: 'self', task_kind: 'writing' });
        push({ title_child: prefix + '把想到的写下来', est_min: 10, guide: '不会写的字可以用拼音', verify_mode: 'self', task_kind: 'writing' });
        push({ title_child: prefix + '读一遍，改一处', est_min: 5, guide: '读给自己听，觉得哪里不顺就改一处', verify_mode: 'self', task_kind: 'writing' });
        return steps;
    }

    if (tpl === 'reading') {
        let minutes = item.quantity && item.quantity > 0 ? item.quantity : 15;
        const segs = Math.min(3, Math.ceil(minutes / 15));
        let left = minutes;
        for (let i = 0; i < segs; i++) {
            const m = i === segs - 1 ? left : Math.min(15, left);
            left -= m;
            push({
                title_child: '安静读 ' + m + ' 分钟',
                est_min: m,
                guide: '读的时候手指着字，读完说 1 句给爸爸妈妈听',
                verify_mode: 'self',
                task_kind: 'reading',
            });
        }
        return steps;
    }

    if (tpl === 'craft') {
        const prefix = (item.title_child || '手工') + '：';
        push({ title_child: prefix + '找一找要用的资料', est_min: 8, guide: '先把要用的纸、笔、图片找齐', verify_mode: 'self', task_kind: 'craft' });
        push({ title_child: prefix + '画出大致的样子', est_min: 10, guide: '先用铅笔轻轻画，不满意可以擦掉重来', verify_mode: 'self', task_kind: 'craft' });
        push({ title_child: prefix + '写上文字或贴好', est_min: 10, guide: '字写大一点，贴的时候对齐边', verify_mode: 'self', task_kind: 'craft' });
        push({ title_child: prefix + '收尾看一眼', est_min: 5, guide: '看看哪里还想补一点，补完就完成了', verify_mode: 'self', task_kind: 'craft' });
        return steps;
    }

    // generic（含看不懂的条目：按估计 12 分钟 1 步走，家长可在确认页改）
    push({
        title_child: item.title_child || '完成老师布置的这一项',
        est_min: 12,
        guide: '按老师的要求做，做完自己看一眼',
        verify_mode: 'self',
        task_kind: 'other',
    });
    return steps;
}

// ---------- 容量与排期 ----------
function computeCapacity(now, state, draft) {
    const profile = state.profile || {};
    const today = now.date;
    const limit = dateUtil.isWeekend(today) ? (profile.weekendLimit || 90) : (profile.dailyLimit || 60);
    let plannedToday = 0;
    (state.plans || []).forEach(function (item) {
        (item.steps || []).forEach(function (s) {
            if (s.scheduled_date === today) plannedToday += s.est_min || 0;
        });
    });
    const draftHasEnglish = (draft.items || []).some(function (it) { return it.item_kind === 'study' && it.subject === '英语'; });
    const plansHaveEnglish = (state.plans || []).some(function (item) {
        return item.subject === '英语' && (item.steps || []).some(function (s) { return s.scheduled_date === today; });
    });
    const reserve = draftHasEnglish || plansHaveEnglish ? 0 : (profile.englishMin || 30);
    const cutoffPassed = now.minutes >= CUTOFF_MIN;
    const windowLeft = Math.max(0, CUTOFF_MIN - now.minutes);
    const quotaLeft = Math.max(0, limit - plannedToday - reserve);
    const capacity = cutoffPassed ? 0 : Math.max(0, Math.min(quotaLeft, windowLeft));
    return {
        limit: limit,
        plannedToday: plannedToday,
        reserve: reserve,
        capacity: capacity,
        cutoffPassed: cutoffPassed,
        windowLeft: windowLeft,
        isWeekend: dateUtil.isWeekend(today),
    };
}

function summarize(draft) {
    const today = draft.today;
    const tomorrow = dateUtil.addDays(today, 1);
    const steps = draft.steps || [];
    let todayCount = 0;
    let todayMin = 0;
    let laterCount = 0;
    let laterMin = 0;
    let tomorrowCount = 0;
    steps.forEach(function (s) {
        if (s.scheduled_date && s.scheduled_date <= today) {
            todayCount += 1;
            todayMin += s.est_min || 0;
        } else if (s.scheduled_date) {
            laterCount += 1;
            laterMin += s.est_min || 0;
            if (s.scheduled_date === tomorrow) tomorrowCount += 1;
        }
    });
    const info = draft.capacityInfo || {};
    let note = '';
    if (info.cutoffPassed && todayCount === 0) {
        note = '已经过了 20:30，默认从明天排起（可改今天）';
    } else if (laterCount === 0) {
        note = '今天这 ' + todayCount + ' 步都能排下（约 ' + todayMin + ' 分钟）' + (info.cutoffPassed ? '（已过 20:30，是你手动排到今天的）' : '');
    } else if (tomorrowCount === laterCount) {
        note = '今天做这 ' + todayCount + ' 步（约 ' + todayMin + ' 分钟），其余 ' + laterCount + ' 步顺延到明天';
    } else {
        note = '今天做这 ' + todayCount + ' 步（约 ' + todayMin + ' 分钟），其余 ' + laterCount + ' 步排到明天及之后';
    }
    if (todayCount === 0 && !info.cutoffPassed && laterCount > 0) {
        note = '今天的剩余时间不够排这一步了，' + laterCount + ' 步都顺延到明天（可改今天）';
    }
    if (draft.gapNote) note = draft.gapNote + '；' + note;
    draft.summary = {
        todayCount: todayCount,
        todayMin: todayMin,
        laterCount: laterCount,
        laterMin: laterMin,
        tomorrowCount: tomorrowCount,
        note: note,
    };
    return draft.summary;
}

function buildReminders(items) {
    const out = [];
    (items || []).forEach(function (it) {
        if (it.item_kind !== 'event' || !it.event) return;
        out.push({
            id: genId('r'),
            uid: it.uid,
            title: it.event.title,
            date: it.event.date || '',
            date_text: it.event.date_text || '',
            time_text: it.event.time_text || '',
            optional_prep: it.event.optional_prep || '',
            raw_quote: it.raw_quote || '',
            status: 'active',
        });
    });
    return out;
}

function buildTables(items, contentSign) {
    const seen = {};
    const out = [];
    (items || []).forEach(function (it) {
        if (!it.scope || it.scope.kind === 'none') return;
        const key = scopeKey(it.scope);
        if (seen[key]) return;
        const lookup = zlib.lookupScope(it.scope, contentSign);
        const entry = { key: key, label: zlib.scopeLabel(it.scope), lookup: lookup };
        seen[key] = entry;
        out.push(entry);
    });
    return out;
}

function buildWordPools(tables) {
    const byUnit = {};
    const byLesson = {};
    (tables || []).forEach(function (t) {
        if (!t.lookup || t.lookup.empty) return;
        if (t.lookup.scope.kind === 'unit') {
            (t.lookup.scope.units || []).forEach(function (u) {
                if (byUnit[u]) return;
                byUnit[u] = uniqueWords(zlib.wordsInUnits([u])).map(function (p) {
                    return { word: p.word, lesson_no: p.lesson_no, handwritten: p.handwritten };
                });
            });
        }
        if (t.lookup.scope.kind === 'lesson') {
            (t.lookup.scope.lessons || []).forEach(function (l) {
                if (byLesson[l]) return;
                byLesson[l] = uniqueWords(zlib.wordsInLessons([l])).map(function (p) {
                    return { word: p.word, lesson_no: p.lesson_no, handwritten: p.handwritten };
                });
            });
        }
    });
    return { byUnit: byUnit, byLesson: byLesson };
}

// ---------- 重算（选项/选词/张数/可选准备变化后调用） ----------
// 步骤的稳定标识：同一学习项里按孩子可见标题区分（重算时用它继承「手动改过的日期 / 已移除」）
function stepKey(s) {
    return (s.item_uid || '') + '|' + (s.title_child || '');
}

function recalc(draft, now, state) {
    const profile = state.profile || {};
    const contentSign = state.contentSign || {};
    const today = now.date;
    const tomorrow = dateUtil.addDays(today, 1);
    const steps = [];

    // 重算前先记下旧步骤（按 key），用于保留：手动改过的日期、已完成状态、已移除的步骤
    const oldByKey = {};
    (draft.steps || []).forEach(function (s) {
        const k = stepKey(s);
        if (k && !oldByKey[k]) oldByKey[k] = s;
    });
    const removedKeys = draft.removedKeys || [];

    function keepStep(s) {
        const k = stepKey(s);
        if (k && removedKeys.indexOf(k) >= 0) return null;
        const old = oldByKey[k];
        const lockedDate = draft.dateLocks && draft.dateLocks[k];
        if (lockedDate) {
            s.manual_date = true;
            s.scheduled_date = lockedDate;
            s.suggested_date = (old && old.suggested_date) || lockedDate;
        } else if (old && old.manual_date) {
            s.manual_date = true;
            s.scheduled_date = old.scheduled_date;
            s.suggested_date = old.suggested_date || old.scheduled_date;
        }
        if (old) {
            s.id = old.id || s.id;
            if (old.status === 'done') {
                s.status = 'done';
                s.done_at = old.done_at;
                s.actual_min = old.actual_min;
                s.parent_checked = !!old.parent_checked;
            }
            if (old.carried) {
                s.carried = true;
                s.carried_from = old.carried_from || '';
            }
        }
        return s;
    }

    (draft.items || []).forEach(function (it) {
        if (it.item_kind !== 'study') return;
        const list = buildItemSteps(it, draft, profile);
        list.forEach(function (s) {
            const kept = keepStep(s);
            if (kept) steps.push(kept);
        });
    });

    // 日程提醒 + 可选准备小步（默认不加）
    draft.reminders = buildReminders(draft.items);
    if (draft.includeOptional) {
        let opt = null;
        (draft.reminders || []).forEach(function (r) {
            if (!opt && r.optional_prep) opt = r;
        });
        if (opt) {
            let day = opt.date ? dateUtil.addDays(opt.date, -1) : tomorrow;
            if (day < today) day = tomorrow;
            const optStep = keepStep(makeStep({
                item_uid: 'optional',
                title_child: opt.optional_prep,
                est_min: 10,
                guide: '彩排前先过一遍，不用全背',
                verify_mode: 'self',
                task_kind: 'optional',
                is_optional: true,
                scheduled_date: day,
                suggested_date: day,
                lock_date: true,
            }));
            if (optStep) steps.push(optStep);
        }
    }

    // 排期：默认顺延（手动改过日期的步骤、可选准备不参与自动排期）
    const info = computeCapacity(now, state, draft);
    let acc = 0;
    let overflowed = false;
    steps.forEach(function (s) {
        if ((s.lock_date || s.manual_date) && s.scheduled_date) return;
        if (info.cutoffPassed || overflowed) {
            s.scheduled_date = tomorrow;
            s.suggested_date = tomorrow;
            overflowed = true;
            return;
        }
        if (acc + (s.est_min || 0) <= info.capacity) {
            s.scheduled_date = today;
            s.suggested_date = today;
            acc += s.est_min || 0;
        } else {
            s.scheduled_date = tomorrow;
            s.suggested_date = tomorrow;
            overflowed = true;
        }
    });

    steps.forEach(function (s, i) {
        s.seq = i + 1;
    });

    draft.steps = steps;
    draft.capacityInfo = info;
    draft.tables = buildTables(draft.items, contentSign);
    draft.wordPools = buildWordPools(draft.tables);
    draft.gapNote = '';
    const hasReview = (draft.items || []).some(function (it) { return it.tpl === 'review_choice' && it.item_kind === 'study'; });
    const needDict = draft.choice === '听写' && hasReview;
    const hasDictStep = steps.some(function (s) { return s.task_kind === 'dictation'; });
    if (needDict && !hasDictStep) {
        draft.gapNote = '听写要先在词表里勾上词，勾至少 1 个就会生成听写步骤（数量不限）';
    }
    const needCopy = draft.choice !== '听写' && hasReview;
    const hasCopyStep = steps.some(function (s) { return s.task_kind === 'copy'; });
    if (needCopy && !hasCopyStep) {
        draft.gapNote = '抄写要先在词表里勾上词，勾至少 1 个就会生成抄写步骤（数量不限）';
    }
    summarize(draft);
    return draft;
}

// ---------- 创建草稿 ----------
function createDraft(parsed, now, state) {
    const items = parsed.items || [];
    const draft = {
        id: genId('d'),
        created_at: Date.now(),
        raw: parsed.raw || '',
        text: parsed.text || '',
        removals: parsed.removals || {},
        manual: !!parsed.manual,
        today: now.date,
        created_minutes: now.minutes,
        items: items,
        questions: parsed.questions || [],
        clarify_answer: '',
        choice: '抄写',
        copyWords: {},
        dictWordsByUid: {},
        practiceSheets: 1,
        includeOptional: false,
        steps: [],
        reminders: [],
        tables: [],
        summary: null,
        capacityInfo: null,
    };
    const rc = items.filter(function (it) { return it.item_kind === 'study' && it.tpl === 'review_choice'; })[0];
    if (rc) {
        const modes = (rc.options || []).map(function (o) { return o.mode; });
        draft.choice = modes.indexOf('抄写') >= 0 ? '抄写' : (modes[0] || '抄写');
    }
    initWordSelections(draft, state);
    recalc(draft, now, state);
    return draft;
}

function createManualDraft(templateKey, now, state) {
    const t = templateByKey(templateKey) || TEMPLATES[0];
    const scope = t.scope ? { kind: t.scope.kind, units: t.scope.units || [], lessons: t.scope.lessons || [], targets: ['chars', 'words'] } : { kind: 'none', units: [], lessons: [], targets: [] };
    const options = t.tpl === 'review_choice' ? [{ mode: '抄写' }, { mode: '听写', pick_from: 'words', pick_count: 'any' }] : [];
    const item = {
        uid: 'it1',
        item_kind: 'study',
        subject: t.subject,
        task_type: t.task_type,
        tpl: t.tpl,
        title_child: t.name,
        quantity: t.quantity || null,
        unit: null,
        ref: '',
        scope: scope,
        options: options,
        material: t.material || '',
        parent_prep: '',
        page_ref: t.page || null,
        due_date: null,
        raw_quote: '',
        confidence: 1,
        needs_clarification: null,
        suggested: false,
        manual: true,
        unit_ref: null,
        event: null,
    };
    const parsed = { raw: '', text: '', removals: {}, manual: true, items: [item], questions: [] };
    const draft = createDraft(parsed, now, state);
    draft.manual = true;
    draft.manualTemplate = templateKey;
    return draft;
}

// ---------- 家长确认页手动改日期后重算摘要 ----------
function setStepDate(draft, stepId, dateStr) {
    let hit = null;
    (draft.steps || []).forEach(function (s) {
        if (s.id === stepId) {
            s.scheduled_date = dateStr;
            s.manual_date = true;
            hit = s;
        }
    });
    // 记住家长手动定的日期：切抄写/听写、换词重算后也保留（key = 学习项 + 标题）
    if (hit) {
        draft.dateLocks = draft.dateLocks || {};
        draft.dateLocks[stepKey(hit)] = dateStr;
    }
    summarize(draft);
    return hit;
}

function removeStep(draft, stepId) {
    const hit = (draft.steps || []).filter(function (s) { return s.id === stepId; })[0];
    if (hit) {
        const k = stepKey(hit);
        draft.removedKeys = draft.removedKeys || [];
        if (draft.removedKeys.indexOf(k) < 0) draft.removedKeys.push(k);
    }
    draft.steps = (draft.steps || []).filter(function (s) { return s.id !== stepId; });
    draft.steps.forEach(function (s, i) {
        s.seq = i + 1;
    });
    summarize(draft);
    return draft;
}

// ---------- 点“加入计划”后生成要写入的数据 ----------
function commitDraft(draft) {
    const createdAt = Date.now();
    const teacherTaskId = genId('tt');
    const planItems = [];
    const stepOut = function (s, i) {
        return {
            id: s.id || genId('s'),
            seq: i + 1,
            title_child: s.title_child,
            est_min: s.est_min,
            guide: s.guide || '',
            verify_mode: s.verify_mode || 'self',
            block_kind: 'study',
            is_optional: !!s.is_optional,
            source_option: s.source_option || '',
            task_kind: s.task_kind || 'other',
            words: s.words || [],
            needs_print: !!s.needs_print,
            scheduled_date: s.scheduled_date,
            suggested_date: s.suggested_date || s.scheduled_date,
            status: 'pending',
            done_at: null,
            parent_checked: false,
            carried: false,
            carried_from: '',
        };
    };

    (draft.items || []).forEach(function (it) {
        if (it.item_kind !== 'study') return;
        const steps = (draft.steps || [])
            .filter(function (s) { return s.item_uid === it.uid; })
            .map(stepOut);
        if (!steps.length) return;
        planItems.push({
            id: genId('p'),
            source: 'teacher',
            teacher_task_id: teacherTaskId,
            subject: it.subject,
            title: it.title_child,
            task_type: it.task_type,
            item_uid: it.uid,
            tpl: it.tpl,
            created_at: createdAt,
            steps: steps,
        });
    });

    const optSteps = (draft.steps || [])
        .filter(function (s) { return s.item_uid === 'optional'; })
        .map(stepOut);
    if (optSteps.length) {
        planItems.push({
            id: genId('p'),
            source: 'teacher',
            teacher_task_id: teacherTaskId,
            subject: '其他',
            title: '彩排准备：' + optSteps[0].title_child,
            task_type: '可选准备',
            item_uid: 'optional',
            tpl: 'optional',
            created_at: createdAt,
            steps: optSteps,
        });
    }

    const reminders = (draft.reminders || []).map(function (r) {
        return Object.assign({}, r, { task_id: teacherTaskId, status: 'active' });
    });

    const teacherTask = {
        id: teacherTaskId,
        raw_text: draft.raw || '',
        input_type: 'text',
        status: 'scheduled',
        manual: !!draft.manual,
        created_at: new Date(createdAt).toISOString(),
        confirmed_at: new Date(createdAt).toISOString(),
        plan_date: draft.today,
        choice: draft.choice,
        summary: draft.summary,
        items: (draft.items || []).map(function (it) {
            return {
                item_kind: it.item_kind,
                subject: it.subject,
                task_type: it.task_type,
                title_child: it.title_child,
                quantity: it.quantity,
                raw_quote: it.raw_quote,
                confidence: it.confidence,
                scope: it.scope,
                event: it.event,
            };
        }),
        steps_count: (draft.steps || []).length,
    };

    const parseLog = {
        at: createdAt,
        excerpt: (draft.text || '').slice(0, 30),
        item_count: (draft.items || []).length,
        confirmed: true,
        manual: !!draft.manual,
        degraded: false,
        today: draft.today,
    };

    return {
        planItems: planItems,
        reminders: reminders,
        teacherTask: teacherTask,
        parseLog: parseLog,
    };
}

// ---------- 模板任务（家长端“计划”页一键排今日） ----------
function englishTemplateSteps() {
    return [
        { title_child: '英语：先听一听，热热身', est_min: 5, guide: '跟着音频或爸爸妈妈的手机听一听学过的内容', verify_mode: 'self', task_kind: 'warmup' },
        { title_child: '英语：学一学今天的内容', est_min: 10, guide: '先看再听，跟着读 3 遍', verify_mode: 'self', task_kind: 'english' },
        { title_child: '英语：玩一玩听音小游戏', est_min: 10, guide: '听到哪个音就指哪个，一步一步来', verify_mode: 'self', task_kind: 'english' },
        { title_child: '英语：读给爸爸妈妈听', est_min: 5, guide: '把今天学会的读给爸爸妈妈听', verify_mode: 'parent_confirm', task_kind: 'english' },
    ];
}

function templatePlanItems(kind, today) {
    const out = [];
    function add(subject, title, steps) {
        out.push({
            id: genId('p'),
            source: 'template',
            teacher_task_id: '',
            subject: subject,
            title: title,
            task_type: '模板',
            created_at: Date.now(),
            steps: steps.map(function (s, i) {
                return Object.assign({
                    id: genId('s'),
                    seq: i + 1,
                    block_kind: 'study',
                    is_optional: false,
                    source_option: '',
                    words: [],
                    needs_print: false,
                    scheduled_date: today,
                    suggested_date: today,
                    status: 'pending',
                    done_at: null,
                    parent_checked: false,
                    carried: false,
                    carried_from: '',
                    verify_mode: 'self',
                    task_kind: 'other',
                    guide: '',
                }, s);
            }),
        });
    }
    const chinese = { title: '语文复习 15 分钟', steps: [{ title_child: '读一读、写一写今天学的内容', est_min: 15, guide: '把今天学的内容看一看，会的先说给爸爸妈妈听', task_kind: 'other' }] };
    const math = { title: '数学口算 15 分钟', steps: [{ title_child: '做 8 道口算', est_min: 15, guide: '先看清符号再算，一步一步来', task_kind: 'oral' }] };
    if (kind === 'final') {
        add('语文', chinese.title, chinese.steps);
        add('数学', math.title, math.steps);
        add('英语', '英语 30 分钟', englishTemplateSteps());
    } else if (kind === 'english') {
        add('英语', '英语 30 分钟', englishTemplateSteps());
        add('英语', '英语跟读 10 分钟', [{ title_child: '英语：听一句、跟一句', est_min: 10, guide: '听一句、跟一句，一句一句读', task_kind: 'english' }]);
        add('语文', chinese.title, chinese.steps);
    } else if (kind === '语文') {
        add('语文', chinese.title, chinese.steps);
    } else if (kind === '数学') {
        add('数学', math.title, math.steps);
    } else if (kind === '英语') {
        add('英语', '英语 15 分钟', [{ title_child: '英语：听一听、跟读 15 分钟', est_min: 15, guide: '听一句、跟一句，一句一句读', task_kind: 'english' }]);
    }
    return out;
}

module.exports = {
    CUTOFF_MIN: CUTOFF_MIN,
    createDraft: createDraft,
    createManualDraft: createManualDraft,
    recalc: recalc,
    summarize: summarize,
    setStepDate: setStepDate,
    removeStep: removeStep,
    commitDraft: commitDraft,
    templatePlanItems: templatePlanItems,
    initWordSelections: initWordSelections,
    scopeKey: scopeKey,
    _internal: { chunk: chunk, uniqueWords: uniqueWords, buildItemSteps: buildItemSteps, computeCapacity: computeCapacity, buildReminders: buildReminders },
};
