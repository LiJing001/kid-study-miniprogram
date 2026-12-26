// 具体过程反馈 + 策略话术库 + 12 类手动建卡模板（全部孩子端文案已避开禁用词）
const { findBanned } = require('./text.js');

// 1) 步骤开头的一句“具体鼓励”（每步最多 1 句，不轮播、不播语音）
function encourageAtStart(ctx) {
    const step = ctx.step || {};
    if (ctx.isFirst) {
        return '你坐下来了，我们就把这一小步做完。';
    }
    if (ctx.prevMin) {
        return '刚才那一步你用了 ' + ctx.prevMin + ' 分钟，现在接着做这一小步。';
    }
    return '你已经开始了，这一小步做完就歇一下。';
}

// 2) 点“我做好了”之后的一屏过程反馈
function stepFeedback(ctx) {
    const step = ctx.step || {};
    const min = Math.max(1, Math.round(ctx.actualMin || step.est_min || 1));
    const no = ctx.stepNo || 1;
    const wordCount = (step.words || []).length;
    let body = '你把这一步从头做到了尾。';
    const t = step.task_kind || '';
    const title = step.shortTitle || step.title_child || '这一小步';
    if (t === 'copy' || /抄写/.test(title)) {
        body = wordCount > 0
            ? '你把 ' + wordCount + ' 个词一个一个抄了一遍，手一直没停。'
            : '你把要抄的词一个一个抄完了，手一直没停。';
    } else if (t === 'dictation' || /听写/.test(title)) {
        body = '你听完播报就把词写下来了，写完还自己看了一眼。';
    } else if (t === 'read' || /读|朗读/.test(title)) {
        body = '你大声读完了这一部分，读的时候眼睛一直看着字。';
    } else if (t === 'practice' || /练习|做打印/.test(title)) {
        body = '你把这一张练习做完了，中间没有放下笔。';
    } else if (t === 'oral' || /口算/.test(title)) {
        body = '你把这一段的题都做完了，先想清楚再动笔。';
    } else if (t === 'recite' || /背/.test(title)) {
        body = '你从头到尾背了下来，中间停了一下，接着背完了。';
    } else if (t === 'writing' || /写话|日记/.test(title)) {
        body = '你把自己想到的写下来了，还从头读了一遍。';
    } else if (t === 'reading' || /安静读/.test(title)) {
        body = '你安静地读了这一段时间，眼睛一直跟着字走。';
    } else if (t === 'warmup' || /热身/.test(title)) {
        body = '你先听了 1 分钟旧字母音，耳朵准备好了。';
    } else if (t === 'english' || /Unit|跟读/.test(title)) {
        body = '你跟着音频读出来了，嘴巴张开了。';
    }
    return {
        heading: '第 ' + no + ' 步做完了，用了 ' + min + ' 分钟',
        body: body,
        stars: ctx.starAwarded || 0,
    };
}

function focusFeedback(min, pauses) {
    let body = '你刚才安静地专注了 ' + min + ' 分钟，眼睛一直看着手上的事。';
    if (pauses > 0) body = '你刚才专注了 ' + min + ' 分钟，中间停了一下，还是坐回来了。';
    return { heading: '这一段做完啦，用了 ' + min + ' 分钟', body: body };
}

function summaryFeedback(doneSteps) {
    const lines = [];
    (doneSteps || []).forEach(function (s) {
        lines.push('· ' + s.title_child + '（约 ' + s.est_min + ' 分钟）');
    });
    return lines;
}

// 3) 家长周报的一条建议（按数据挑一句，不贴标签）
function weeklyAdvice(ctx) {
    const c = ctx || {};
    if (!c.doneCount) {
        return '这周还没有记录。可以先从每天 1 个 10 分钟的小步开始，做完就记一下。';
    }
    if (c.calmCount >= 3) {
        return '这周用过 ' + c.calmCount + ' 次冷静角。可以挑一次平复以后，轻声问一句「刚才什么让你突然很烦？」。';
    }
    if (c.avgMin && c.avgMin < 8) {
        return '这周每段平均 ' + c.avgMin + ' 分钟，可以把步骤再切小一点，一次只给一张卡。';
    }
    if (c.parentChecked === 0) {
        return '这周有 ' + c.doneCount + ' 步完成了，可以在睡前挑 1 件具体的事说给孩子听。';
    }
    return '这周节奏比较稳，只调一个变量就好：先保持现在的段长，多描述具体做到的事。';
}

// 4) 12 类手动建卡模板（解析失败 / 家长想自己建时用）
const TEMPLATES = [
    { key: 'oral', name: '口算 N 题', desc: '每 8 题一段，约 4 分钟', subject: '数学', task_type: '口算', tpl: 'oral', quantity: 16, page: null },
    { key: 'dictation', name: '听写词语', desc: '每 5 个一组，程序播报读词', subject: '语文', task_type: '听写', tpl: 'dictation', quantity: 5, scope: { kind: 'unit', units: [1, 2] } },
    { key: 'read_text', name: '朗读课文', desc: '读 3 遍，约 10 分钟', subject: '语文', task_type: '朗读', tpl: 'read_text', quantity: 3 },
    { key: 'recite', name: '背诵', desc: '读 3 遍 → 看提示背 → 完整背', subject: '语文', task_type: '背诵', tpl: 'recite' },
    { key: 'copy', name: '抄写词语', desc: '每 4 个词一组，每组 6～8 分钟', subject: '语文', task_type: '抄写', tpl: 'copy', quantity: 8, scope: { kind: 'unit', units: [1] } },
    { key: 'review', name: '复习单元字词', desc: '查字表展开范围，抄写或听写由你选', subject: '语文', task_type: '复习', tpl: 'review_choice', scope: { kind: 'unit', units: [1, 2] } },
    { key: 'practice', name: '做打印练习', desc: '每张约 12 分钟', subject: '语文', task_type: '练习', tpl: 'printed_practice', material: '打印练习' },
    { key: 'exercise_book', name: '练习册一页', desc: '约 12 分钟', subject: '数学', task_type: '练习册', tpl: 'exercise_book', page: 1 },
    { key: 'paper', name: '做一张练习卷', desc: '分两段完成', subject: '语文', task_type: '试卷', tpl: 'paper' },
    { key: 'writing', name: '写话 / 日记', desc: '说一说 → 写一写 → 读一遍', subject: '语文', task_type: '写话', tpl: 'writing' },
    { key: 'reading', name: '阅读 15 分钟', desc: '安静读一段，读完说 1 句', subject: '语文', task_type: '阅读', tpl: 'reading', quantity: 15 },
    { key: 'craft', name: '手抄报 / 手工', desc: '找资料 → 画 → 写或贴 → 收尾', subject: '其他', task_type: '手工', tpl: 'craft' },
];

function templateByKey(key) {
    for (let i = 0; i < TEMPLATES.length; i++) {
        if (TEMPLATES[i].key === key) return TEMPLATES[i];
    }
    return null;
}

// 5) 家长端「策略话术库」8 个场景（来源：docs/04-教育策略手册-v0.1.md §3.3）
const SCENES = [
    { key: 'start', title: '开始时拖延', dont: '「快点写！都几点了」「再不写就……」', say: '「今天有 3 小步，你想先走哪一步？」', do: '一次只摆出 1 个任务卡；家长做自己的事，不站旁边。' },
    { key: 'distract', title: '中间开小差、有小动作', dont: '「又走神了」「坐好！」', say: '「我看到你在看窗外，是想歇一下吗？还是继续？」', do: '给 3 分钟「动一动」休息；允许捏橡皮的小动作；清空桌面只留当前任务。' },
    { key: 'wrong', title: '写得不对', dont: '「这么简单都错」「写的不对」', say: '「这题有点调皮，我们把它放进『再见面』里，过两天再来找它。」', do: '让孩子自己用橡皮重写；不抢笔、不当场全改。' },
    { key: 'slow', title: '写得慢', dont: '「你怎么这么慢」「写快点」', say: '「按你的节奏来，我把时间留够。」', do: '写字任务不计时；不显示倒计时；先做会做的题。' },
    { key: 'stuck', title: '卡住、太难', dont: '「这不就是……」「笨死了」', say: '「你卡在哪一步？是读不懂题，还是不知道第一步？」', do: '只提示一步，不给答案；退一档做「会的 2 题」。' },
    { key: 'angry', title: '发火、急躁', dont: '「不许哭」「发什么脾气」「再闹就……」', say: '「我看到你有点着急/委屈，我先陪你 30 秒。」', do: '蹲下平视、低声；带去冷静角；平复后 5 分钟内不翻旧账，事后一起找触发器。' },
    { key: 'english', title: '英语不敢读', dont: '「读得不对」「你这读的什么呀」', say: '「你先听，再跟着说；说错也没关系，我只看你敢不敢开口。」', do: '家长不纠正发音，交给音频；录下来让孩子自己对比「更清楚了」。' },
    { key: 'done', title: '完成 / 一天结束', dont: '「总算写完了」「明天别又这样」', say: '「今天你做到了两件：……（具体）。」', do: '一起贴 1 颗星、选小奖励；不追加任务；不加「但是」。' },
];

module.exports = {
    encourageAtStart: encourageAtStart,
    stepFeedback: stepFeedback,
    focusFeedback: focusFeedback,
    summaryFeedback: summaryFeedback,
    weeklyAdvice: weeklyAdvice,
    TEMPLATES: TEMPLATES,
    templateByKey: templateByKey,
    SCENES: SCENES,
    findBanned: findBanned,
};
