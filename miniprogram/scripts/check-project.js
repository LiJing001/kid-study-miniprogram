// 小程序工程静态自检（不依赖微信开发者工具）
// 用法：node miniprogram/scripts/check-project.js
// 检查：页面四件套、JSON 严格性、WXML 表达式/标签/事件/class、WXSS 引用、孩子端禁用词、页内确认框接线、孩子端语音交互
const fs = require('fs');
const path = require('path');
const { findBanned } = require('../utils/text.js');

const ROOT = path.join(__dirname, '..');
const errors = [];
const warnings = [];
let stat = { pages: 0, json: 0, wxml: 0, wxss: 0, handlers: 0, classes: 0 };

function err(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }
function read(p) { return fs.readFileSync(p, 'utf8'); }
function walk(dir, out) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
        if (ent.name === 'node_modules' || ent.name === '.git') return;
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(p, out);
        else out.push(p);
    });
    return out;
}

// ---------- 1. JSON 严格性 ----------
const allFiles = walk(ROOT, []);
allFiles.filter(function (f) { return f.endsWith('.json'); }).forEach(function (f) {
    stat.json += 1;
    try {
        JSON.parse(read(f));
    } catch (e) {
        err('JSON 解析失败：' + path.relative(ROOT, f) + ' → ' + e.message);
    }
});

// ---------- 2. WXSS 引用 ----------
const appWxss = read(path.join(ROOT, 'app.wxss'));
allFiles.filter(function (f) { return f.endsWith('.wxss'); }).forEach(function (f) {
    stat.wxss += 1;
    const css = read(f);
    const rel = path.relative(ROOT, f);
    let m;
    const impRe = /@import\s+['"]([^'"]+)['"]/g;
    while ((m = impRe.exec(css))) {
        const target = path.resolve(path.dirname(f), m[1]);
        if (!fs.existsSync(target)) err('WXSS @import 找不到：' + rel + ' → ' + m[1]);
    }
    const urlRe = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
    while ((m = urlRe.exec(css))) {
        const v = m[1].trim();
        if (/^(data:|https?:)/.test(v)) continue;
        const target = path.resolve(path.dirname(f), v);
        if (!fs.existsSync(target)) warn('WXSS url() 找不到文件：' + rel + ' → ' + v);
    }
});

// ---------- 3. 工具 ----------
const ALLOWED_TAGS = ['view', 'text', 'button', 'input', 'textarea', 'switch', 'picker', 'block', 'scroll-view', 'image', 'navigator', 'slider', 'form', 'label', 'icon', 'progress', 'rich-text', 'swiper', 'swiper-item', 'checkbox', 'checkbox-group', 'radio', 'radio-group', 'import', 'include', 'template', 'wxs'];

function stripMustache(s) {
    return s.replace(/{{[\s\S]*?}}/g, ' ');
}
function mustaches(s) {
    const out = [];
    const re = /{{([\s\S]*?)}}/g;
    let m;
    while ((m = re.exec(s))) out.push(m[1]);
    return out;
}
function wxmlText(s) {
    // 去掉标签、注释、mustache，保留可见文本
    return s.replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/{{[\s\S]*?}}/g, ' ');
}
function stripJsComments(s) {
    return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1 ');
}
function jsStrings(s) {
    const out = [];
    const re = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g;
    let m;
    while ((m = re.exec(s))) out.push(m[1] !== undefined ? m[1] : m[2]);
    return out;
}
function hasClass(css, token) {
    const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('\\.' + esc + '(?![\\w-])').test(css);
}
function defsHandlers(js, name) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^\\w$])' + esc + '\\s*\\(').test(js) || new RegExp('(^|[^\\w$])' + esc + '\\s*:').test(js);
}

// ---------- 4. 页面 ----------
const appJson = JSON.parse(read(path.join(ROOT, 'app.json')));
if (!Array.isArray(appJson.pages) || !appJson.pages.length) err('app.json pages 为空');
if (appJson.window && 'libVersion' in appJson) err('app.json 不应写 libVersion');
appJson.pages.forEach(function (page) {
    stat.pages += 1;
    const base = path.join(ROOT, page);
    ['js', 'wxml', 'json'].forEach(function (ext) {
        if (!fs.existsSync(base + '.' + ext)) err('缺页面文件：' + page + '.' + ext);
    });
    if (!fs.existsSync(base + '.wxss')) warn('页面没有 wxss：' + page + '.wxss');
    if (!fs.existsSync(base + '.wxml') || !fs.existsSync(base + '.js')) return;

    const rel = page;
    let js = read(base + '.js');
    js = stripJsComments(js);
    const wxml = read(base + '.wxml');
    const localCss = fs.existsSync(base + '.wxss') ? read(base + '.wxss') : '';

    // 4.1 mustache 表达式
    mustaches(wxml).forEach(function (expr) {
        if (/\?\./.test(expr)) err('WXML 不支持可选链 ?.：' + rel + ' → {{' + expr + '}}');
        if (/\?\?/.test(expr)) err('WXML 不支持 ??：' + rel + ' → {{' + expr + '}}');
        if (/=>/.test(expr)) err('WXML 不支持箭头函数：' + rel + ' → {{' + expr + '}}');
        // 函数调用：标识符后紧跟 (（排除字符串内的内容）
        const noStr = expr.replace(/'[^']*'|"[^"]*"/g, '""');
        if (/[A-Za-z_$][\w$]*\s*\(/.test(noStr)) err('WXML 表达式不支持函数调用：' + rel + ' → {{' + expr + '}}');
    });

    // 4.2 标签与 wx:for / wx:key
    // 去掉 mustache 让属性里的 > 不干扰标签匹配
    const tagScan = wxml.replace(/{{[\s\S]*?}}/g, '""');
    const tagRe = /<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*\/?>/g;
    let tm;
    let tagCount = 0;
    while ((tm = tagRe.exec(tagScan))) {
        tagCount += 1;
        const tag = tm[1];
        const attrs = tm[2] || '';
        if (ALLOWED_TAGS.indexOf(tag) < 0) err('WXML 标签不在白名单：' + rel + ' <' + tag + '>');
        const hasFor = /(^|\s)wx:for\s*=/.test(attrs);
        const hasKey = /(^|\s)wx:key\s*=/.test(attrs);
        if (hasFor && !hasKey) err('WXML wx:for 缺 wx:key：' + rel + ' <' + tag + ' ' + attrs.slice(0, 60) + '…>');
        // 同一标签同时写 wx:for 和 wx:if 易踩坑，给提示
        if (hasFor && /(^|\s)wx:if\s*=/.test(attrs)) warn('同一标签同时用 wx:for 和 wx:if（建议拆 block）：' + rel + ' <' + tag + '>');
    }
    const openCount = (wxml.match(/<[a-zA-Z]/g) || []).length;
    const closeCount = (wxml.match(/<\s*\/\s*[a-zA-Z]/g) || []).length + (wxml.match(/\/>/g) || []).length;
    if (openCount !== closeCount) err('WXML 标签数量不配对（开 ' + openCount + ' / 闭 ' + closeCount + '）：' + rel);

    // 4.3 事件处理函数
    const evRe = /\b(?:bind|catch|capture-bind|capture-catch)[:]?([a-zA-Z]+)\s*=\s*"([^"]+)"/g;
    let em;
    while ((em = evRe.exec(wxml))) {
        const handler = em[2].trim();
        if (!handler || handler.indexOf('{{') >= 0) continue;
        stat.handlers += 1;
        if (!defsHandlers(js, handler)) err('WXML 绑定了未定义的方法：' + rel + ' → ' + handler);
    }

    // 4.4 class 是否在 app.wxss 或本页 wxss 中定义
    const clsRe = /\bclass\s*=\s*"([^"]*)"/g;
    let cm;
    const seen = {};
    while ((cm = clsRe.exec(wxml))) {
        const raw = stripMustache(cm[1]).replace(/\s+/g, ' ').trim();
        if (!raw) continue;
        raw.split(' ').forEach(function (token) {
            if (!token || seen[token]) return;
            seen[token] = true;
            stat.classes += 1;
            if (!hasClass(appWxss, token) && !hasClass(localCss, token)) {
                err('class 未定义：' + rel + ' → .' + token);
            }
        });
    }
});

// ---------- 5. 孩子端禁用词 ----------
const childDir = path.join(ROOT, 'pages', 'child');
walk(childDir, []).forEach(function (f) {
    const rel = path.relative(ROOT, f);
    let samples = [];
    if (f.endsWith('.wxml')) {
        samples = wxmlText(read(f)).split(/\n+/);
    } else if (f.endsWith('.js')) {
        samples = jsStrings(stripJsComments(read(f)));
    } else {
        return;
    }
    samples.forEach(function (s) {
        if (!s || !s.trim()) return;
        const hits = findBanned(s);
        if (hits.length) err('孩子端文案命中禁用词 [' + hits.join('、') + ']：' + rel + ' → ' + s.trim().slice(0, 60));
    });
});

// ---------- 5b. 确认类弹层：禁止 wx.showModal，统一用页内确认框 ----------
// 背景：wx.showModal 依赖运行环境（按钮文案还有 4 字上限）；在部分预览环境里弹窗不出现或回调不触发，
// 表现就是「点了删除按钮没反应」。统一改成页面内 WXML 弹层（内联在各页 wxml + utils/ui.js 控制显隐）。
// 确认框需要的样式（按钮两种色调是三元表达式，class 扫描扫不到，这里单独校验）
['btn-primary', 'btn-danger', 'confirm-mask', 'confirm-box', 'confirm-title', 'confirm-text', 'confirm-actions'].forEach(function (tok) {
    if (!hasClass(appWxss, tok)) err('确认框样式未在 app.wxss 定义：.' + tok);
});

walk(path.join(ROOT, 'pages'), []).forEach(function (f) {
    if (!f.endsWith('.js')) return;
    const rel = path.relative(ROOT, f);
    const rawJs = read(f);
    const js = stripJsComments(rawJs);
    if (/\bwx\s*\.\s*showModal\b/.test(js)) err('页面仍在使用 wx.showModal（请改用 ui.ask 页内确认框）：' + rel);
    if (!/\bui\s*\.\s*ask\s*\(/.test(js)) return;
    const base = f.replace(/\.js$/, '');
    const wxml = fs.existsSync(base + '.wxml') ? read(base + '.wxml') : '';
    if (!/utils\/ui\.js/.test(rawJs)) err('用了 ui.ask 但没引入 utils/ui.js：' + rel);
    if (!/confirmBox\s*:/.test(js)) err('用了 ui.ask 但 data 里缺 confirmBox：' + rel);
    if (wxml.indexOf('class="mask confirm-mask"') < 0) err('用了 ui.ask 但 wxml 里没有页内确认框弹层：' + rel);
    if (wxml.indexOf('wx:if="{{confirmBox.show}}"') < 0) err('页内确认框弹层缺 wx:if="{{confirmBox.show}}"：' + rel);
    ['confirmOk', 'confirmCancel', 'noop'].forEach(function (name) {
        if (!defsHandlers(js, name)) err('用了 ui.ask 但缺少方法 ' + name + '()：' + rel);
    });
});

// ---------- 5c. 孩子端语音交互（离线鼓励语音） ----------
// 语音点放在 data/voice-audio.js（由 content/scripts/build_voice_audio.py 生成，音频在 audio/voice/）。
// 规则：页面里 voice.say('key') / speak('key') 必须是已存在的语音点；文案过禁用词；
//       音频文件齐全；每个语音点都要有页面在用（主包 2MB 上限，不留白占体积的音频）。
(function () {
    const voiceAudio = require('../data/voice-audio.js');
    const dir = path.join(ROOT, 'audio', 'voice');
    const clips = voiceAudio.clips || {};
    const keys = Object.keys(clips);
    keys.forEach(function (key) {
        const c = clips[key] || {};
        const p = path.join(dir, c.file || '');
        if (!c.file || !fs.existsSync(p)) err('语音音频缺失：' + key + ' → audio/voice/' + c.file);
        else if (fs.statSync(p).size < 400) err('语音音频过小（可能是空文件）：' + key);
        if (!c.text) err('语音文案为空：' + key);
        else {
            const hits = findBanned(c.text);
            if (hits.length) err('语音文案命中禁用词 [' + hits.join('、') + ']：' + key + ' → ' + c.text);
        }
    });
    const used = {};
    walk(path.join(ROOT, 'pages', 'child'), []).forEach(function (f) {
        if (!f.endsWith('.js')) return;
        const rel = path.relative(ROOT, f);
        const rawJs = read(f);
        const js = stripJsComments(rawJs);
        if (!/\bvoice\s*\.\s*say\s*\(/.test(js)) return;
        if (!/utils\/voice\.js/.test(rawJs)) err('用了语音交互但没引入 utils/voice.js：' + rel);
        // 写在变量里的语音点（如开始/下一步/最后一步三选一）也算已用
        jsStrings(js).forEach(function (v) {
            if (clips[v]) used[v] = true;
        });
        // 调用里直接写的字面量语音点：必须存在
        const callRe = /\bvoice\s*\.\s*say\s*\(([^()]*)\)|\bspeak\s*\(([^()]*)\)/g;
        let m;
        while ((m = callRe.exec(js))) {
            const arg = m[1] !== undefined ? m[1] : m[2];
            let km;
            const keyRe = /['"]([a-z0-9_]+)['"]/g;
            while ((km = keyRe.exec(arg))) {
                if (!clips[km[1]]) err('语音点不存在：' + rel + ' → ' + km[1]);
            }
        }
    });
    keys.forEach(function (key) {
        if (!used[key]) err('语音点没有被任何孩子端页面使用（白占包体）：' + key);
    });
})();

// ---------- 6. 汇总 ----------
console.log('检查结果：页面 ' + stat.pages + ' 个 / JSON ' + stat.json + ' 个 / WXSS ' + stat.wxss + ' 个 / 事件绑定 ' + stat.handlers + ' 处 / 静态 class ' + stat.classes + ' 个');
if (warnings.length) {
    console.log('\n提示（' + warnings.length + '）：');
    warnings.forEach(function (w) { console.log('  · ' + w); });
}
if (errors.length) {
    console.log('\n错误（' + errors.length + '）：');
    errors.forEach(function (e) { console.log('  ✗ ' + e); });
    process.exit(1);
}
console.log('\nALL PASS');
