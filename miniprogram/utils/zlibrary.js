// 语文三张字表的只读查表（识字表 482 / 写字表 250 / 词语表 345）
// 数据来源：miniprogram/data/zh-tables.js（由 content/ 字表 JSON 自动生成）
const TABLES = require('../data/zh-tables.js');

const CN_DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

function cnToNum(input) {
    const s = String(input || '').trim();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    if (!s) return NaN;
    if (s === '十') return 10;
    if (s.length === 1) return CN_DIGITS[s];
    if (s.charAt(0) === '十') return 10 + (CN_DIGITS[s.charAt(1)] || 0);
    if (s.indexOf('十') > 0) {
        const parts = s.split('十');
        return (CN_DIGITS[parts[0]] || 0) * 10 + (CN_DIGITS[parts[1]] || 0);
    }
    return NaN;
}

// 表状态：词语表已签字；识字表 / 写字表默认 needs_parent，家长在本机签字后放行
function tableStatus(kind, contentSign) {
    if (kind === 'words') return 'signed';
    const key = kind === 'chars' ? 'chars' : (kind === 'write_chars' ? 'writeChars' : '');
    if (key && contentSign && contentSign[key] === true) return 'signed';
    return 'needs_parent';
}

function tableRaw(kind) {
    if (kind === 'chars') return TABLES.chars;
    if (kind === 'write_chars') return TABLES.writeChars;
    if (kind === 'words') return TABLES.words;
    return null;
}

function wordsInUnits(units) {
    const list = (units || []).map(Number);
    const out = [];
    TABLES.words.lessons.forEach(function (l) {
        if (list.indexOf(l.unit) < 0) return;
        l.words.forEach(function (w) {
            out.push({ word: w, unit: l.unit, lesson_no: String(l.lesson_no), lesson_title: l.title, handwritten: false });
        });
        (l.handwritten || []).forEach(function (w) {
            out.push({ word: w, unit: l.unit, lesson_no: String(l.lesson_no), lesson_title: l.title, handwritten: true });
        });
    });
    return out;
}

function wordsInLessons(lessonNos) {
    const list = (lessonNos || []).map(String);
    const out = [];
    TABLES.words.lessons.forEach(function (l) {
        if (list.indexOf(String(l.lesson_no)) < 0) return;
        l.words.forEach(function (w) {
            out.push({ word: w, unit: l.unit, lesson_no: String(l.lesson_no), lesson_title: l.title, handwritten: false });
        });
        (l.handwritten || []).forEach(function (w) {
            out.push({ word: w, unit: l.unit, lesson_no: String(l.lesson_no), lesson_title: l.title, handwritten: true });
        });
    });
    return out;
}

function groupsInScope(scope) {
    const kind = scope && scope.kind;
    const units = ((scope && scope.units) || []).map(Number);
    const lessons = ((scope && scope.lessons) || []).map(String);
    function pick(groups) {
        return groups.filter(function (g) {
            if (kind === 'unit') return units.indexOf(g.unit) >= 0;
            if (kind === 'lesson') return lessons.indexOf(String(g.lesson_no)) >= 0;
            return false;
        });
    }
    return {
        chars: pick(TABLES.chars.groups),
        writeChars: pick(TABLES.writeChars.groups),
        words: pick(TABLES.words.lessons),
    };
}

// 范围查表：返回清单数量、签字状态与家长端可看的参考清单
function lookupScope(scope, contentSign) {
    const s = scope || { kind: 'none' };
    const status = {
        chars: tableStatus('chars', contentSign),
        writeChars: tableStatus('write_chars', contentSign),
        words: tableStatus('words', contentSign),
    };
    if (s.kind !== 'unit' && s.kind !== 'lesson') {
        return {
            scope: s,
            empty: true,
            status: status,
            counts: {
                chars: { total: 0, shengzi: 0, poly: 0 },
                writeChars: { total: 0, poly: 0 },
                words: { total: 0, printed: 0, handwritten: 0 },
            },
            signedCounts: { chars: 0, writeChars: 0, words: 0 },
            groups: { chars: [], writeChars: [], words: [] },
        };
    }
    const groups = groupsInScope(s);
    const counts = {
        chars: { total: 0, shengzi: 0, poly: 0 },
        writeChars: { total: 0, poly: 0 },
        words: { total: 0, printed: 0, handwritten: 0 },
    };
    groups.chars.forEach(function (g) {
        g.chars.forEach(function (c) {
            counts.chars.total += 1;
            if (c.poly) counts.chars.poly += 1;
            else counts.chars.shengzi += 1;
        });
    });
    groups.writeChars.forEach(function (g) {
        g.chars.forEach(function (c) {
            counts.writeChars.total += 1;
            if (c.poly) counts.writeChars.poly += 1;
        });
    });
    groups.words.forEach(function (l) {
        counts.words.printed += l.words.length;
        counts.words.handwritten += (l.handwritten || []).length;
        counts.words.total += l.words.length + (l.handwritten || []).length;
    });
    return {
        scope: s,
        empty: false,
        status: status,
        counts: counts,
        signedCounts: {
            chars: status.chars === 'signed' ? counts.chars.total : 0,
            writeChars: status.writeChars === 'signed' ? counts.writeChars.total : 0,
            words: status.words === 'signed' ? counts.words.total : 0,
        },
        groups: groups,
    };
}

// 内容与审核页：8 个单元的查表数量总览
function unitOverview(contentSign) {
    const out = [];
    for (let u = 1; u <= 8; u++) {
        const r = lookupScope({ kind: 'unit', units: [u] }, contentSign);
        const lessons = r.groups.words.length;
        out.push({
            unit: u,
            label: '第 ' + u + ' 单元',
            lessons: lessons,
            chars: r.counts.chars.total,
            shengzi: r.counts.chars.shengzi,
            poly: r.counts.chars.poly,
            writeChars: r.counts.writeChars.total,
            words: r.counts.words.total,
            printed: r.counts.words.printed,
            handwritten: r.counts.words.handwritten,
        });
    }
    return out;
}

function scopeLabel(scope) {
    if (!scope || scope.kind === 'none') return '';
    if (scope.kind === 'unit') {
        const us = (scope.units || []).map(String);
        if (us.length === 1) return '第 ' + us[0] + ' 单元';
        return '第 ' + us.join('、') + ' 单元';
    }
    if (scope.kind === 'lesson') {
        const ls = (scope.lessons || []).map(String);
        if (ls.length === 1) return '第 ' + ls[0] + ' 课';
        return '第 ' + ls.join('、') + ' 课';
    }
    return '';
}

module.exports = {
    TABLES: TABLES,
    cnToNum: cnToNum,
    tableStatus: tableStatus,
    tableRaw: tableRaw,
    wordsInUnits: wordsInUnits,
    wordsInLessons: wordsInLessons,
    lookupScope: lookupScope,
    unitOverview: unitOverview,
    scopeLabel: scopeLabel,
};
