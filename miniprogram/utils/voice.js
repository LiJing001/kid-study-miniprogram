// 孩子端语音交互：离线合成鼓励语音（audio/voice，随包分发，不依赖网络/在线 TTS）
// 单一播放器：新语音会先停掉上一条（同一时间只有一句在说）；每句带看门狗，播不出来静默释放，不打断孩子。
// 与听写播报（homework.js 的 playClip）互斥：写作业页通过 speak() 先暂停听写再说话，听写开始时也会 voice.stop()。
// 静音开关：setInnerAudioOption 关掉 obeyMuteSwitch（实例属性自基础库 2.3.0 起不生效），与听写播报一致。
const voiceAudio = require('../data/voice-audio.js');

const DEFAULT_TIMEOUT_MS = 7000;   // 最长一句约 4.5 秒；超过 7 秒既不结束也不报错就当失败
let clip = null;   // 当前播放 token：{ cancelled, ctx, timer, key }
let tuned = false;

function tune() {
    if (tuned) return;
    tuned = true;
    try {
        if (typeof wx !== 'undefined' && typeof wx.setInnerAudioOption === 'function') {
            wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true });
        }
    } catch (e) {}
}

// 说一句：key 见 data/voice-audio.js 的 clips
// opts.timeoutMs：看门狗毫秒数（测试用）；返回 true 表示已开始播放
// opts.onDone：这句自然播完（含报错/看门狗超时自动释放）后回调一次；被 stop() 顶替/取消时不回调
function say(key, opts) {
    const src = voiceAudio.srcFor(key);
    if (!src) return false;
    if (typeof wx === 'undefined' || typeof wx.createInnerAudioContext !== 'function') return false;
    stop();
    tune();
    let ctx;
    try {
        ctx = wx.createInnerAudioContext();
    } catch (e) {
        return false;
    }
    const token = { cancelled: false, ctx: ctx, timer: null, key: key };
    let settled = false;
    let onDone = opts && typeof opts.onDone === 'function' ? opts.onDone : null;
    clip = token;
    const release = function () {
        if (token.timer) {
            clearTimeout(token.timer);
            token.timer = null;
        }
        if (clip === token) clip = null;
        try { ctx.stop(); } catch (e) {}
        try { ctx.destroy(); } catch (e) {}
    };
    const settle = function () {
        if (settled || token.cancelled) return;
        settled = true;
        release();
        if (onDone) {
            const fn = onDone;
            onDone = null;
            try { fn(); } catch (e) { console.error(e); }
        }
    };
    token.timer = setTimeout(settle, (opts && opts.timeoutMs) || DEFAULT_TIMEOUT_MS);
    try {
        ctx.obeyMuteSwitch = false;   // 低版本基础库兜底
        ctx.autoplay = false;
        ctx.volume = 1;
        ctx.src = src;
        if (typeof ctx.onEnded === 'function') ctx.onEnded(settle);
        if (typeof ctx.onError === 'function') ctx.onError(settle);
        ctx.play();
    } catch (e) {
        token.cancelled = true;
        if (token.timer) {
            clearTimeout(token.timer);
            token.timer = null;
        }
        if (clip === token) clip = null;
        try { ctx.destroy(); } catch (e2) {}
        return false;
    }
    return true;
}

// 停掉当前语音（离开/切换/被听写播报接管时调用）
function stop() {
    const token = clip;
    clip = null;
    if (!token) return;
    token.cancelled = true;
    if (token.timer) {
        clearTimeout(token.timer);
        token.timer = null;
    }
    try { token.ctx.stop(); } catch (e) {}
    try { token.ctx.destroy(); } catch (e) {}
}

function isPlaying() {
    return !!clip;
}

function srcFor(key) {
    return voiceAudio.srcFor(key);
}

function textFor(key) {
    return voiceAudio.textFor(key);
}

module.exports = {
    say: say,
    stop: stop,
    isPlaying: isPlaying,
    tune: tune,
    srcFor: srcFor,
    textFor: textFor,
};
