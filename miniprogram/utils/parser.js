// 老师消息解析（本地规则引擎版）
// 说明：本地存储版无法调用云端大模型，这里用确定性规则完成「预处理 → 三类分拣 → 抽取」；
// 结构（item_kind / raw_quote / confidence / questions）与规格 v1.1 §6.2 一致，
// 后续接入云函数大模型时可直接替换本文件，上层页面与拆解规则不变。
const textUtil = require('./text.js');
const { cnToNum } = require('./zlibrary.js');
const { addDays, weekdayIndex } = require('./date.js');

const ITEM_KINDS = ['study', 'parent_prep', 'event'];

const EVENT_WORDS = ['节目彩排', '彩排', '文艺表演', '表演', '演出', '比赛', '家长会', '开放日', '运动会', '春游', '秋游', '社会实践', '研学', '亲子活动', '体检', '活动'];

function baseScope(units, lessons) {
    const us = (units || []).filter(function (u, i, arr) { return arr.indexOf(u) === i; });
    const ls = (lessons || []).filter(function (u, i, arr) { return arr.indexOf(u) === i; });
    return {
        kind: us.length ? 'unit' : (ls.length ? 'lesson' : 'none'),
        units: us,
        lessons: ls,
        targets: [],
    };
}

// 抽取“第 X 单元 / 第 X、Y 单元 / 第 X 课”范围
function extractScope(text) {
    let s = String(text || '');
    // “以上”之类不是范围
    s = s.replace(/以上/g, ' ');
    // 归一化范围写法：“第一第二单元”→“第一、第二单元”；“第一二单元”→“第一、二单元”
    s = s.replace(/([一二两三四五六七八九十\d])\s*第(?=[一二两三四五六七八九十\d]\s*单元)/g, '$1、第');
    s = s.replace(/([一二三四五六七八九])([一二三四五六七八九])\s*单元/g, '$1、$2单元');
    const units = [];
    let m;
    const re = /(?:第)?\s*([一二两三四五六七八九十\d]{1,3})\s*(?:[、和及与]\s*第?\s*([一二两三四五六七八九十\d]{1,3}))?\s*单元/g;
    while ((m = re.exec(s))) {
        const a = cnToNum(m[1]);
        if (a >= 1 && a <= 8) units.push(a);
        if (m[2]) {
            const b = cnToNum(m[2]);
            if (b >= 1 && b <= 8) units.push(b);
        }
    }
    if (!units.length) {
        const m2 = s.match(/(?:第)?\s*([一二两三四五六七八九十\d]{1,2})\s*第?\s*([一二两三四五六七八九十\d]{1,2})\s*单元/);
        if (m2) {
            const a = cnToNum(m2[1]);
            const b = cnToNum(m2[2]);
            if (a >= 1 && a <= 8) units.push(a);
            if (b >= 1 && b <= 8) units.push(b);
        }
    }
    const lessons = [];
    const reL = /第?\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*课/g;
    while ((m = reL.exec(s))) {
        const n = cnToNum(m[1]);
        if (n >= 1 && n <= 60) lessons.push(n);
    }
    const uniq = function (arr) {
        return arr.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
    };
    return { units: uniq(units), lessons: uniq(lessons) };
}

function detectSubject(s) {
    if (/数学|口算|计算题|应用题|竖式|脱式/.test(s)) return '数学';
    if (/英语|英文|字母|单词|跟读|Unit|unit/.test(s)) return '英语';
    if (/语文|生字|词语|字词|课文|朗读|大声读|背诵|听写|默写|抄写|知识点|写话|日记|阅读|看图写话|手抄报/.test(s)) return '语文';
    return '其他';
}

function guessSubjectByName(name, fallback) {
    const n = String(name || '');
    if (/口算|数学|计算|应用题/.test(n)) return '数学';
    if (/英语|字母|单词|Unit/i.test(n)) return '英语';
    if (/语文|词语|生字|拼音|写字|知识点|情境|练习|卷|手抄报|写话/.test(n)) return '语文';
    return fallback || '其他';
}

function detectEventName(s) {
    for (let i = 0; i < EVENT_WORDS.length; i++) {
        if (String(s || '').indexOf(EVENT_WORDS[i]) >= 0) return EVENT_WORDS[i];
    }
    return '';
}

function isEventSegment(seg) {
    return /彩排|表演|演出|家长会|开放日|运动会|春游|秋游|社会实践|研学|亲子活动|来校|回执|穿校服/.test(seg) && !/听写|抄写|口算|朗读|背诵|默写|练习/.test(seg);
}

function isParentPrep(clause) {
    const c = String(clause || '');
    if (/(督促|完成|做完)/.test(c) && !/打印|复印|签字/.test(c)) return false;
    if (/(自行|家长|请家长|请|让|需要)\s*(打印|复印|打印出来|准备|购买|签字)/.test(c)) return true;
    if (/家长签字|签字确认|请签字|签个字/.test(c)) return true;
    if (/(打印|复印)[^，。]{0,16}(练习|资料|试卷|卷子|材料|单子|纸)/.test(c) && !/^(做|完成)/.test(c)) return true;
    if (/(准备|带好|带上|购买)[^，。]{0,10}(材料|物品|教具|道具|服装|彩笔|画纸|剪刀|胶水|彩纸)/.test(c)) return true;
    return false;
}

function extractMaterialName(clause) {
    const c = String(clause || '')
        .replace(/以上/g, '')
        .replace(/的(?=情境|练习|总结|资料|试卷|卷子|材料|单子)/g, '');
    const book = c.match(/《([^》]{1,20})》/);
    if (book) return book[1];
    const known = ['看拼音写字词情境练习', '看拼音写词语情境练习', '看拼音写字词练习', '看拼音写词语', '情境练习', '知识点总结', '预习单', '复习单', '学习单', '任务单'];
    for (let i = 0; i < known.length; i++) {
        if (c.indexOf(known[i]) >= 0) return known[i];
    }
    const m = c.match(/([\u4e00-\u9fa5]{0,6}(?:知识点总结|总结|情境练习|练习|资料|试卷|卷子|材料|单子))/);
    if (m) return m[1].replace(/^(以上|这份|那份|的)/, '').replace(/^的/, '');
    return '打印练习';
}

function buildPrep(clause) {
    const c = String(clause || '');
    const material = extractMaterialName(c);
    const page = c.match(/第?\s*(\d{1,3})\s*页/);
    let title = '打印《' + material + '》1 份';
    if (/签字/.test(c) && !/打印/.test(c)) title = '家长签字（' + material + '）';
    else if (page) title = '打印练习（第 ' + page[1] + ' 页）1 份';
    else if (material === '打印练习') title = '打印练习 1 份';
    return {
        item_kind: 'parent_prep',
        subject: guessSubjectByName(material, '语文'),
        task_type: '打印',
        tpl: 'parent_prep',
        title_child: title,
        parent_prep: title,
        material: material,
        quantity: null,
        unit: '份',
        ref: material,
        scope: baseScope([], []),
        options: [],
        page_ref: page ? page[1] : null,
        due_date: null,
        raw_quote: c,
        confidence: 0.9,
        needs_clarification: null,
        suggested: true,
        event: null,
    };
}

function shortMaterial(material) {
    const m = String(material || '');
    if (m === '看拼音写字词情境练习' || m === '看拼音写词语情境练习' || m === '看拼音写字词练习' || m === '看拼音写词语') return '情境练习';
    if (m === '打印练习') return '打印练习';
    if (m.length > 8) return m.slice(0, 8);
    return m;
}

function numToken() {
    return '(\\d{1,3}|[一二两三四五六七八九十]{1,3})';
}

function parseStudy(clause, rawClause, ctx) {
    const today = ctx.today;
    const prep = ctx.prep || null;
    const s = String(clause || '').replace(/^并/, '').trim();
    const subjectHint = detectSubject(s);
    const scope = extractScope(s);

    function make(extra) {
        return Object.assign({
            item_kind: 'study',
            subject: subjectHint,
            task_type: '其他',
            tpl: 'generic',
            title_child: s.slice(0, 12),
            quantity: null,
            unit: null,
            ref: '',
            scope: baseScope([], []),
            options: [],
            material: '',
            parent_prep: '',
            page_ref: null,
            due_date: null,
            raw_quote: rawClause,
            confidence: 0.9,
            needs_clarification: null,
            suggested: false,
            event: null,
            unit_ref: null,
        }, extra);
    }

    // A. 家长打印之后“并督促孩子完成”
    if (prep && /(督促|完成|做完)/.test(s)) {
        const mat = prep.material || '打印练习';
        const subj = guessSubjectByName(mat, subjectHint);
        return make({
            subject: subj,
            task_type: '练习',
            tpl: 'printed_practice',
            title_child: '做打印的' + shortMaterial(mat),
            material: mat,
            ref: mat,
            confidence: 0.86,
            suggested: true,
        });
    }

    const hasUnits = scope.units.length > 0;
    const hasLessons = scope.lessons.length > 0;
    const refUnits = hasUnits ? scope.units : [];
    const refLessons = hasLessons ? scope.lessons : [];
    const sc = baseScope(refUnits, refLessons);
    const refLabel = hasUnits ? '第 ' + refUnits.join('、') + ' 单元' : (hasLessons ? '第 ' + refLessons.join('、') + ' 课' : '');

    // B. 复习单元生字词（抄写 / 听写二选一，或只给抄写）
    if (/(复习|巩固|温习)/.test(s) && hasUnits && /(生字词|字词|词语|生字)/.test(s)) {
        const options = [{ mode: '抄写' }];
        if (/听写/.test(s)) options.push({ mode: '听写', pick_from: 'words', pick_count: '5-10' });
        const flexible = /自主|可以|可选|也可以|自己|挑选/.test(s) || /听写/.test(s);
        return make({
            subject: '语文',
            task_type: '复习',
            tpl: 'review_choice',
            title_child: '复习第 ' + refUnits.join('、') + ' 单元字词',
            scope: Object.assign(sc, { targets: ['chars', 'words'] }),
            options: options,
            ref: refLabel + '生字词',
            quantity: null,
            confidence: 0.92,
            suggested: flexible,
        });
    }

    // C. 听写 / 默写
    if (/听写|默写/.test(s)) {
        const m = s.match(new RegExp('(' + numToken() + ')\\s*(?:个|词|字|道)')) || s.match(new RegExp('(' + numToken() + ')\\s*(?:个)?(?:词|字)'));
        let qty = null;
        if (m) {
            const n = cnToNum(m[1]);
            if (n >= 1 && n <= 100) qty = n;
        }
        const parts = [];
        if (hasLessons) parts.push('第 ' + refLessons.join('、') + ' 课');
        if (hasUnits) parts.push('第 ' + refUnits.join('、') + ' 单元');
        return make({
            subject: '语文',
            task_type: '听写',
            tpl: 'dictation',
            title_child: '听写' + (parts.length ? parts.join('') : '词语'),
            quantity: qty,
            unit: '个',
            ref: (parts.join('') || '') + '词语',
            scope: sc,
            confidence: 0.9,
        });
    }

    // D. 背诵
    if (/背诵|背一背|背下来|背过/.test(s)) {
        return make({
            subject: '语文',
            task_type: '背诵',
            tpl: 'recite',
            title_child: '背诵' + (refLabel || '课文'),
            ref: refLabel,
            scope: sc,
            confidence: 0.88,
        });
    }

    // E. 口算
    if (/口算|计算题|列竖式|竖式/.test(s)) {
        const mc = s.match(new RegExp('(' + numToken() + ')\\s*(?:道|题)'));
        const mp = s.match(/第?\s*(\d{1,3})\s*页/);
        const qty = mc ? cnToNum(mc[1]) : null;
        const page = mp ? mp[1] : null;
        return make({
            subject: '数学',
            task_type: '口算',
            tpl: 'oral',
            title_child: (page ? '口算本第 ' + page + ' 页' : '口算练习') + (qty ? '（' + qty + ' 道）' : ''),
            quantity: qty && qty > 0 ? qty : null,
            unit: '道',
            page_ref: page,
            ref: (page ? '第 ' + page + ' 页 ' : '') + (qty ? qty + ' 道' : ''),
            confidence: 0.9,
        });
    }

    // F. 跟读（英语）
    if (/跟读/.test(s) || /Unit\s*\d+/i.test(s)) {
        const mu = s.match(/Unit\s*(\d{1,2})/i);
        const mb = s.match(new RegExp('(' + numToken() + ')\\s*遍'));
        const times = mb ? cnToNum(mb[1]) : 1;
        const unitRef = mu ? mu[1] : null;
        return make({
            subject: '英语',
            task_type: '朗读',
            tpl: 'english_follow',
            title_child: (unitRef ? '跟读 Unit ' + unitRef : '英语跟读') + (times > 1 ? ' ' + times + ' 遍' : ''),
            quantity: times && times > 0 ? times : 1,
            unit: '遍',
            unit_ref: unitRef,
            ref: (unitRef ? 'Unit ' + unitRef + ' ' : '') + times + ' 遍',
            confidence: 0.88,
        });
    }

    // G. 朗读
    if (/朗读|大声读|读课文|读一读|读一遍|读[^书写]/.test(s) && !/阅读|看书/.test(s)) {
        const mb = s.match(new RegExp('(' + numToken() + ')\\s*遍'));
        const times = mb ? cnToNum(mb[1]) : null;
        if (/知识点|总结|资料|笔记|单子|《/.test(s)) {
            const material = extractMaterialName(s);
            return make({
                subject: /英语/.test(s) ? '英语' : '语文',
                task_type: '朗读',
                tpl: 'read_material',
                title_child: '大声读《' + shortMaterial(material) + '》',
                material: material,
                quantity: times,
                unit: times ? '遍' : null,
                ref: refLabel ? refLabel + '《' + material + '》' : '《' + material + '》',
                scope: sc,
                confidence: 0.9,
            });
        }
        return make({
            subject: /英语/.test(s) ? '英语' : '语文',
            task_type: '朗读',
            tpl: 'read_text',
            title_child: '朗读' + (refLabel || '课文'),
            quantity: times,
            unit: times ? '遍' : null,
            ref: refLabel,
            scope: sc,
            confidence: 0.86,
        });
    }

    // H. 抄写
    if (/抄写|抄一遍|写一遍/.test(s)) {
        const mb = s.match(new RegExp('(' + numToken() + ')\\s*遍'));
        const mc = s.match(new RegExp('(' + numToken() + ')\\s*(?:个|词|字)'));
        const parts = [];
        if (hasLessons) parts.push('第 ' + refLessons.join('、') + ' 课');
        if (hasUnits) parts.push('第 ' + refUnits.join('、') + ' 单元');
        return make({
            subject: '语文',
            task_type: '抄写',
            tpl: 'copy',
            title_child: '抄写' + (parts.length ? parts.join('') : '词语'),
            quantity: mc ? cnToNum(mc[1]) : null,
            unit: '全',
            times: mb ? cnToNum(mb[1]) : 1,
            ref: parts.join('') + '词语',
            scope: sc,
            confidence: 0.88,
        });
    }

    // I. 练习册
    if (/练习册|同步练习|练习本|练习书/.test(s)) {
        const mp = s.match(/第?\s*(\d{1,3})\s*页/);
        return make({
            subject: subjectHint === '其他' ? '数学' : subjectHint,
            task_type: '练习册',
            tpl: 'exercise_book',
            title_child: '做练习册' + (mp ? '第 ' + mp[1] + ' 页' : ''),
            page_ref: mp ? mp[1] : null,
            ref: mp ? '第 ' + mp[1] + ' 页' : '',
            confidence: 0.86,
        });
    }

    // J. 试卷
    if (/试卷|卷子|测试卷|检测卷|练习卷|期末卷|单元卷/.test(s)) {
        return make({
            subject: subjectHint === '其他' ? '语文' : subjectHint,
            task_type: '试卷',
            tpl: 'paper',
            title_child: '做一张练习卷',
            ref: '练习卷',
            confidence: 0.86,
        });
    }

    // K. 写话 / 日记 / 作文
    if (/写话|日记|作文/.test(s)) {
        const tp = /看图写话/.test(s) ? '看图写话' : (/日记/.test(s) ? '日记' : '写话');
        return make({
            subject: '语文',
            task_type: '写话',
            tpl: 'writing',
            title_child: '写一篇' + tp,
            ref: tp,
            confidence: 0.86,
        });
    }

    // L. 手抄报 / 手工
    if (/手抄报|手工|小制作/.test(s)) {
        const tp = /手抄报/.test(s) ? '手抄报' : '手工';
        return make({
            subject: '其他',
            task_type: '手工',
            tpl: 'craft',
            title_child: '做' + tp,
            ref: tp,
            confidence: 0.85,
        });
    }

    // M. 阅读
    if (/阅读|看书|读课外书|读书/.test(s)) {
        const mm = s.match(new RegExp('(' + numToken() + ')\\s*分钟'));
        const mins = mm ? cnToNum(mm[1]) : null;
        return make({
            subject: '语文',
            task_type: '阅读',
            tpl: 'reading',
            title_child: '阅读' + (mins ? ' ' + mins + ' 分钟' : ''),
            quantity: mins && mins > 0 ? mins : null,
            unit: '分钟',
            ref: mins ? mins + ' 分钟' : '阅读',
            confidence: 0.86,
        });
    }

    // N. 打印出来的练习（“完成打印的练习”）
    if (/(打印|看拼音|情境)/.test(s) && /(完成|做|练习)/.test(s) && !isParentPrep(s)) {
        const material = extractMaterialName(s);
        const subj = guessSubjectByName(material, subjectHint);
        return make({
            subject: subj,
            task_type: '练习',
            tpl: 'printed_practice',
            title_child: '做打印的' + shortMaterial(material),
            material: material,
            ref: material,
            confidence: 0.82,
        });
    }

    // O. 其它带“练习/完成”的，降为一般练习
    if (/(练习|完成|做一做|预习)/.test(s)) {
        return make({
            task_type: '练习',
            tpl: 'generic',
            title_child: s.slice(0, 12),
            ref: s.slice(0, 16),
            confidence: 0.6,
        });
    }

    // P. 看不懂：不拆，只问 1 个澄清问题
    return make({
        task_type: '其他',
        tpl: 'generic',
        title_child: s.slice(0, 12) || '老师布置的一项',
        confidence: 0.45,
        needs_clarification: {
            question: '这一条我想再确认一下：它主要是读、写，还是做练习？',
            options: ['朗读', '抄写', '做练习'],
            item_uid: '',
        },
    });
}

function extractOptionalPrep(clause) {
    const m = String(clause || '').match(/(?:复习|准备|练习|练|过|看看)(?:复习|准备|练习|练|过|看看)?[^，。；;]{0,12}(?:动作|稿子|台词|节目|内容|道具|服装)/);
    if (!m) return '';
    return m[0]
        .replace(/^(复习|准备|练习|练|过)(复习|准备|练习|练|过)/, '$1')
        .replace(/^大家|^我们|^再/, '');
}

function resolveWeekday(today, wdChar, prefix, ctxNext) {
    const map = { 一: 0, 二: 1, 三: 2, 四: 3, 五: 4, 六: 5, 日: 6, 天: 6 };
    const target = map[wdChar];
    const todayIdx = weekdayIndex(today);
    const monday = addDays(today, -todayIdx);
    let wk;
    if (prefix && prefix.charAt(0) === '下') wk = 1;
    else if (prefix === '上') wk = -1;
    else if (prefix === '本' || prefix === '这') wk = 0;
    else if (ctxNext) wk = 1;
    else wk = target >= todayIdx ? 0 : 1;
    return addDays(monday, wk * 7 + target);
}

function parseEventSegment(clauses, today, push) {
    const found = [];
    let seenNextWeek = false;
    let optionalPrep = '';
    clauses.forEach(function (clause) {
        if (!optionalPrep) {
            const op = extractOptionalPrep(clause);
            if (op) optionalPrep = op;
        }
        const timeOfDay = (clause.match(/(上午|下午|晚上|中午)/) || [])[1] || '';
        const re = /(下+|本|这|上)?(?:周|星期)([一二三四五六日天])(上午|下午|晚上|中午)?/g;
        const marks = [];
        let m;
        while ((m = re.exec(clause))) {
            marks.push({ prefix: m[1] || '', wd: m[2], time: m[3] || '', start: m.index, end: re.lastIndex, text: m[0] });
        }
        if (marks.length) {
            marks.forEach(function (mk, i) {
                if (mk.prefix && mk.prefix.charAt(0) === '下') seenNextWeek = true;
                const end = i + 1 < marks.length ? marks[i + 1].start : clause.length;
                const tail = clause.slice(mk.end, end);
                const name = detectEventName(tail) || detectEventName(clause) || tail.replace(/^[的地得\s]+/, '').slice(0, 8) || '日程';
                const date = resolveWeekday(today, mk.wd, mk.prefix, seenNextWeek);
                found.push({
                    title: name,
                    date: date,
                    date_text: mk.text,
                    time_text: mk.time || timeOfDay || '',
                    quote: clause,
                });
            });
            return;
        }
        const dayWord = clause.match(/(明天|后天|今天)/);
        if (dayWord && detectEventName(clause)) {
            const off = dayWord[1] === '明天' ? 1 : (dayWord[1] === '后天' ? 2 : 0);
            found.push({
                title: detectEventName(clause),
                date: addDays(today, off),
                date_text: dayWord[1],
                time_text: timeOfDay || '',
                quote: clause,
            });
        }
    });

    // 同一标题 + 同一日期只保留一条
    const uniq = [];
    found.forEach(function (f) {
        const dup = uniq.some(function (u) { return u.title === f.title && u.date === f.date; });
        if (!dup) uniq.push(f);
    });

    if (!uniq.length) {
        const name = detectEventName(clauses.join('')) || '日程提醒';
        push({
            item_kind: 'event',
            subject: '其他',
            task_type: '日程',
            tpl: 'event',
            title_child: name,
            quantity: null,
            unit: null,
            ref: '',
            scope: baseScope([], []),
            options: [],
            material: '',
            parent_prep: '',
            page_ref: null,
            due_date: null,
            raw_quote: clauses[0] || '',
            confidence: 0.6,
            needs_clarification: { question: '这条活动具体是哪一天？', options: ['明天', '这周末', '下周'], item_uid: '' },
            suggested: false,
            event: { title: name, date: null, date_text: '', time_text: '', optional_prep: optionalPrep },
        });
        return;
    }
    uniq.forEach(function (f, i) {
        push({
            item_kind: 'event',
            subject: '其他',
            task_type: '日程',
            tpl: 'event',
            title_child: f.title,
            quantity: null,
            unit: null,
            ref: f.date_text || '',
            scope: baseScope([], []),
            options: [],
            material: '',
            parent_prep: '',
            page_ref: null,
            due_date: null,
            raw_quote: f.quote,
            confidence: f.date ? 0.92 : 0.7,
            needs_clarification: null,
            suggested: false,
            event: {
                title: f.title,
                date: f.date,
                date_text: f.date_text,
                time_text: f.time_text || '',
                optional_prep: i === 0 ? optionalPrep : '',
            },
        });
    });
}

// 主入口
function parseMessage(raw, opts) {
    const options = opts || {};
    const today = options.today || require('./date.js').nowParts().date;
    const pre = textUtil.normalizeMessage(raw);
    const text = pre.text;
    const segments = textUtil.splitSegments(text);
    const items = [];
    let counter = 0;

    function push(item) {
        counter += 1;
        item.uid = 'it' + counter;
        item.raw_quote = String(item.raw_quote || '').trim();
        items.push(item);
    }

    segments.forEach(function (seg) {
        const clauses = textUtil.splitClauses(seg);
        if (!clauses.length) return;
        if (isEventSegment(seg)) {
            parseEventSegment(clauses, today, push);
            return;
        }
        // 整条就是“复习第 X 单元生字词（抄写/听写二选一）”：整句合成一条，不把后半句拆成单独听写
        const segScope = extractScope(seg);
        if (/(复习|巩固|温习)/.test(seg) && /(生字词|字词|词语|生字)/.test(seg) && /(抄写|听写)/.test(seg) && segScope.units.length) {
            const options = [{ mode: '抄写' }];
            if (/听写/.test(seg)) options.push({ mode: '听写', pick_from: 'words', pick_count: '5-10' });
            const refUnits = segScope.units;
            const sc = baseScope(refUnits, segScope.lessons);
            sc.targets = ['chars', 'words'];
            push({
                item_kind: 'study',
                subject: '语文',
                task_type: '复习',
                tpl: 'review_choice',
                title_child: '复习第 ' + refUnits.join('、') + ' 单元字词',
                quantity: null,
                unit: null,
                ref: '第 ' + refUnits.join('、') + ' 单元生字词',
                scope: sc,
                options: options,
                material: '',
                parent_prep: '',
                page_ref: null,
                due_date: null,
                raw_quote: seg,
                confidence: 0.92,
                needs_clarification: null,
                suggested: true,
                event: null,
                unit_ref: null,
            });
            return;
        }
        let prepItem = null;
        clauses.forEach(function (clause) {
            if (isParentPrep(clause)) {
                const p = buildPrep(clause);
                push(p);
                prepItem = p;
                return;
            }
            const st = parseStudy(clause, clause, { today: today, prep: prepItem });
            if (st) push(st);
        });
    });

    // 低置信只问 1 个澄清问题
    const questions = [];
    items.forEach(function (it) {
        if (it.needs_clarification) {
            if (questions.length === 0) {
                it.needs_clarification.item_uid = it.uid;
                questions.push({
                    item_uid: it.uid,
                    question: it.needs_clarification.question,
                    options: it.needs_clarification.options || [],
                });
            } else {
                it.needs_clarification = null;
                it.unconfirmed_low = true;
            }
        }
    });

    return {
        raw: String(raw || ''),
        text: text,
        removals: pre.removals,
        items: items,
        questions: questions,
        segment_count: segments.length,
        created_at: Date.now(),
    };
}

module.exports = {
    ITEM_KINDS: ITEM_KINDS,
    parseMessage: parseMessage,
    extractScope: extractScope,
    findBanned: textUtil.findBanned,
};
