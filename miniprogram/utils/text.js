// 微信群文字预处理：去署名、@所有人、表情序号；屏蔽手机号/身份证号样式
// 说明：家长粘贴的原文不做云端上传（本地存储版），预处理只在设备内完成。

const SIGNATURE_RE = /^\s*(?:群公告\s*)?(?:班主任|语文|数学|英语|任课)?\s*[-—－]?\s*[\u4e00-\u9fa5]{1,3}老师\s*[:：]?\s*/;
const EMOJI_RE = /[\uD83C-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF]|\uFE0F|\u200D|\u20E3/g;

function normalizeMessage(raw) {
    let text = String(raw || '');
    const removals = { signature: '', mentions: 0, emoji: 0, maskedPhone: 0, maskedId: 0 };

    // 1) 署名（只在开头出现的那一个）
    const sig = text.match(SIGNATURE_RE);
    if (sig) {
        removals.signature = sig[0].trim();
        text = text.slice(sig[0].length);
    }

    // 2) @所有人 / @某人
    text = text.replace(/@所有人/g, function () {
        removals.mentions += 1;
        return ' ';
    });
    text = text.replace(/@[^\s，。,；;:：]{1,16}/g, function () {
        removals.mentions += 1;
        return ' ';
    });

    // 3) emoji 序号 1️⃣2️⃣ → 换行 + “1. ”（保留序号语义，便于按条拆分）
    text = text.replace(/([0-9])\uFE0F?\u20E3/g, function (m, d) {
        removals.emoji += 1;
        return '\n' + d + '. ';
    });

    // 4) 其它表情符号直接去掉
    text = text.replace(EMOJI_RE, function (m) {
        removals.emoji += 1;
        return '';
    });

    // 5) 身份证号（18 位）先打码，再打码手机号（避免把身份证里的 11 位数字当电话）
    text = text.replace(/(\d{17}[\dXx])/g, function () {
        removals.maskedId += 1;
        return '［证件号已隐藏］';
    });
    text = text.replace(/(1[3-9]\d{9})/g, function () {
        removals.maskedPhone += 1;
        return '［电话已隐藏］';
    });

    // 6) 收紧空白
    text = text
        .split('\n')
        .map(function (line) {
            return line.replace(/[ \t\u3000]+/g, ' ').trim();
        })
        .filter(function (line) {
            return line.length > 0;
        })
        .join('\n');

    return { text: text, removals: removals };
}

// 把预处理后的文字拆成“一条一条”
function splitSegments(text) {
    const out = [];
    String(text || '')
        .split('\n')
        .forEach(function (line) {
            let l = line.trim();
            if (!l) return;
            // 同一行里塞了多条编号：“1. xxx 2. yyy”
            if (/\d{1,2}[.、．]\s*\S/.test(l) && /\s\d{1,2}[.、．]\s*\S/.test(l)) {
                l.split(/\s+(?=\d{1,2}[.、．]\s*\S)/).forEach(function (p) {
                    if (p.trim()) out.push(p.trim());
                });
            } else {
                out.push(l);
            }
        });
    return out
        .map(function (l) {
            return l.replace(/^\d{1,2}\s*[.、．)）]\s*/, '').trim();
        })
        .filter(function (s) {
            return s.length > 0;
        });
}

// 按标点切成分句，保留原文片段（raw_quote 用）
function splitClauses(seg) {
    const parts = [];
    let buf = '';
    for (let i = 0; i < seg.length; i++) {
        const ch = seg.charAt(i);
        if ('，,。；;！!'.indexOf(ch) >= 0) {
            if (buf.trim()) parts.push(buf.trim());
            buf = '';
        } else {
            buf += ch;
        }
    }
    if (buf.trim()) parts.push(buf.trim());
    return parts;
}

// 查找一片文字里是否含有禁用词（只用于孩子端文案自检）
const BANNED_WORDS = ['错', '笨', '慢', '棒', '聪明', '好厉害', '快点', '抓紧', '磨蹭', '又', '总是', '每次', '别人家', '倒数', '罚', '不许', '没收', '加油', '要努力', '真棒', '厉害'];

function findBanned(text) {
    const s = String(text || '');
    const hits = [];
    BANNED_WORDS.forEach(function (w) {
        if (s.indexOf(w) >= 0) hits.push(w);
    });
    return hits;
}

module.exports = {
    normalizeMessage: normalizeMessage,
    splitSegments: splitSegments,
    splitClauses: splitClauses,
    BANNED_WORDS: BANNED_WORDS,
    findBanned: findBanned,
};
