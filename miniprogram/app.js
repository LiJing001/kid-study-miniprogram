// 小步星球 · 家长自用二年级学习小程序（本地存储版）
const store = require('./utils/store.js');
const dateUtil = require('./utils/date.js');

// 基础访问统计（发布时由平台在上传副本里填入应用 ID；离线或未发布时静默跳过）
try {
    require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' });
} catch (_) {}

App({
    globalData: {
        appName: '小步星球',
    },

    onLaunch() {
        // 听写播报：允许静音开关打开时也出声（InnerAudioContext.obeyMuteSwitch 属性自基础库 2.3.0 起不生效，必须全局设置）
        try {
            if (typeof wx.setInnerAudioOption === 'function') {
                wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true, speakerOn: true });
            }
        } catch (e) {}
        // 启动时做一次「未打卡步骤统一排今天」+「老师原话超 7 天清除」（不扣星、不批评）
        try {
            const now = dateUtil.nowParts();
            const state = store.load();
            const moved = store.applyCarryOver(state, now.date);
            const cleaned = store.cleanupTeacherTasks(state, now.date);
            if (moved > 0 || cleaned > 0) store.save(state);
        } catch (e) {}
    },
});
