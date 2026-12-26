// 日期与时间的小工具（全部本地时间，不联网）
const WEEK_CN = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function pad(n) {
    return n < 10 ? '0' + n : '' + n;
}

function ymd(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function parseYmd(s) {
    const p = String(s || '').split('-').map(Number);
    return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
}

function addDays(s, n) {
    const d = parseYmd(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
}

// 0 = 周一 ... 6 = 周日
function weekdayIndex(s) {
    const d = parseYmd(s).getDay();
    return (d + 6) % 7;
}

function isWeekend(s) {
    return weekdayIndex(s) >= 5;
}

function labelCn(s) {
    const d = parseYmd(s);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEK_CN[weekdayIndex(s)];
}

function shortLabel(s) {
    const d = parseYmd(s);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEK_CN[weekdayIndex(s)];
}

function weekStart(s) {
    return addDays(s, -weekdayIndex(s));
}

function diffDays(a, b) {
    return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86400000);
}

function nowParts() {
    const d = new Date();
    return {
        date: ymd(d),
        minutes: d.getHours() * 60 + d.getMinutes(),
        time: pad(d.getHours()) + ':' + pad(d.getMinutes()),
        hour: d.getHours(),
    };
}

function hm(minutes) {
    const m = Math.max(0, Math.round(minutes));
    const h = Math.floor(m / 60);
    return h > 0 ? h + ' 小时 ' + (m % 60) + ' 分' : m + ' 分钟';
}

function timeLabel(ts) {
    const d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function dateTimeLabel(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function greeting(hour) {
    if (hour < 6) return '夜深了';
    if (hour < 11) return '早上好';
    if (hour < 13) return '中午好';
    if (hour < 18) return '下午好';
    return '晚上好';
}

module.exports = {
    WEEK_CN: WEEK_CN,
    pad: pad,
    ymd: ymd,
    parseYmd: parseYmd,
    addDays: addDays,
    weekdayIndex: weekdayIndex,
    isWeekend: isWeekend,
    labelCn: labelCn,
    shortLabel: shortLabel,
    weekStart: weekStart,
    diffDays: diffDays,
    nowParts: nowParts,
    hm: hm,
    timeLabel: timeLabel,
    dateTimeLabel: dateTimeLabel,
    greeting: greeting,
};
