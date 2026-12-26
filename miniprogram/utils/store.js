// 本地存储（本地存储版：全部数据只在这台设备上，不上传云端）
// 结构见 defaultState()；读写失败时返回安全默认值，不抛异常。
const dateUtil = require('./date.js');

const KEY = 'wb_state_v1';
const DRAFT_KEY = 'wb_draft_v1';

function defaultState() {
    return {
        version: 1,
        pin: '',
        pinFailCount: 0,
        pinLockUntil: 0,
        profile: {
            nickname: '宝贝',
            slowWriting: true,
            englishZero: true,
            focusMin: 12,
            dailyLimit: 60,
            weekendLimit: 90,
            englishMin: 30,
        },
        stars: 0,
        starLedger: [],
        rewards: [
            { id: 'r1', title: '选周末活动', cost: 3 },
            { id: 'r2', title: '亲子游戏 1 局', cost: 3 },
            { id: 'r3', title: '多听 1 个故事', cost: 3 },
            { id: 'r4', title: '决定晚饭一道菜', cost: 3 },
        ],
        redeemRequests: [],
        plans: [],
        reminders: [],
        teacherTasks: [],
        sessions: [],
        calmLogs: [],
        contentSign: { chars: false, writeChars: false, charsAt: '', writeCharsAt: '' },
        parseLogs: [],
    };
}

function mergeState(base, saved) {
    if (!saved || typeof saved !== 'object' || saved.version !== base.version) return base;
    const out = Object.assign({}, base);
    Object.keys(saved).forEach(function (k) {
        if (k === 'profile' && saved.profile && typeof saved.profile === 'object') {
            out.profile = Object.assign({}, base.profile, saved.profile);
        } else if (k === 'contentSign' && saved.contentSign && typeof saved.contentSign === 'object') {
            out.contentSign = Object.assign({}, base.contentSign, saved.contentSign);
        } else {
            out[k] = saved[k];
        }
    });
    return out;
}

function load() {
    try {
        const saved = wx.getStorageSync(KEY);
        return mergeState(defaultState(), saved);
    } catch (e) {
        return defaultState();
    }
}

function save(state) {
    try {
        wx.setStorageSync(KEY, state);
        return { ok: true };
    } catch (e) {
        return { ok: false, error: '存储空间不足，请清理后重试' };
    }
}

// 读取 → 修改 → 写回；回调可直接改 state 对象
function update(mutator) {
    const state = load();
    const ret = mutator(state);
    save(state);
    return { state: state, ret: ret };
}

function saveDraft(draft) {
    try {
        wx.setStorageSync(DRAFT_KEY, draft);
        return true;
    } catch (e) {
        return false;
    }
}

function loadDraft() {
    try {
        return wx.getStorageSync(DRAFT_KEY) || null;
    } catch (e) {
        return null;
    }
}

function clearDraft() {
    try {
        wx.removeStorageSync(DRAFT_KEY);
    } catch (e) {}
}

function newId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
}

// 星星只增不减（兑换时由家长确认扣除，见 redeem）
function addStars(state, count, reason) {
    if (count <= 0) return;
    state.stars = (state.stars || 0) + count;
    state.starLedger = state.starLedger || [];
    state.starLedger.unshift({ at: Date.now(), delta: count, reason: reason || '' });
    if (state.starLedger.length > 200) state.starLedger.length = 200;
}

// 任务不再按天拆分：所有步骤统一排进今天（旧数据里排到明天 / 更晚、或之前顺延来的也一并改成今天），
// 清掉顺延与手动改期标记；不扣星、不批评。返回改动条数（0 表示无需保存）
function applyCarryOver(state, today) {
    let moved = 0;
    (state.plans || []).forEach(function (item) {
        (item.steps || []).forEach(function (step) {
            const dirty = step.scheduled_date !== today || step.suggested_date !== today
                || step.carried || step.carried_from || step.manual_date || step.lock_date;
            if (!dirty) return;
            step.scheduled_date = today;
            step.suggested_date = today;
            step.carried = false;
            step.carried_from = '';
            if (step.manual_date) step.manual_date = false;
            if (step.lock_date) step.lock_date = false;
            moved += 1;
        });
    });
    return moved;
}

// 老师原话保留 7 天：超过 7 天的记录自动清除（任务完成后家长也可手动删）
// 返回清掉的条数（调用方据此决定是否写盘——之前只按 applyCarryOver 的 moved 判断，稳态下过期原话清不掉）
function cleanupTeacherTasks(state, today) {
    const keep = [];
    let removed = 0;
    (state.teacherTasks || []).forEach(function (t) {
        const created = (t.created_at || '').slice(0, 10);
        if (created && dateUtil.diffDays(created, today) > 7) {
            removed += 1;
            return;
        }
        keep.push(t);
    });
    state.teacherTasks = keep;
    return removed;
}

module.exports = {
    KEY: KEY,
    DRAFT_KEY: DRAFT_KEY,
    defaultState: defaultState,
    load: load,
    save: save,
    update: update,
    saveDraft: saveDraft,
    loadDraft: loadDraft,
    clearDraft: clearDraft,
    newId: newId,
    addStars: addStars,
    applyCarryOver: applyCarryOver,
    cleanupTeacherTasks: cleanupTeacherTasks,
};
