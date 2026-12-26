// 孩子端 · 我的星星（星星只增不减；兑换要家长确认）
const store = require('../../../utils/store.js');
const dateUtil = require('../../../utils/date.js');
const voice = require('../../../utils/voice.js');

Page({
    data: {
        stars: 0,
        rewards: [],
        ledger: [],
        recent: [],
        pendingTitles: '',
        hasLedger: false,
        hasRecent: false,
    },

    onShow() {
        const state = store.load();
        const now = dateUtil.nowParts();
        const stars = state.stars || 0;
        const pendingIds = {};
        const pendingList = (state.redeemRequests || []).filter((r) => r.status === 'pending');
        pendingList.forEach((r) => { pendingIds[r.rewardId] = true; });

        const rewards = (state.rewards || []).map((r) => ({
            id: r.id,
            title: r.title,
            cost: r.cost,
            can: stars >= r.cost,
            pending: !!pendingIds[r.id],
        }));

        const ledger = (state.starLedger || []).slice(0, 6).map((l) => ({
            id: String(l.at) + '_' + l.delta,
            label: l.reason || (l.delta > 0 ? '做到了一小步' : '兑换了奖励'),
            deltaText: (l.delta > 0 ? '+' : '') + l.delta,
            positive: l.delta > 0,
            time: dateUtil.dateTimeLabel(l.at),
        }));

        const done = [];
        (state.plans || []).forEach((item) => {
            (item.steps || []).forEach((s) => {
                if (s.status === 'done' && s.done_at) {
                    const d = dateUtil.ymd(new Date(s.done_at));
                    const gap = dateUtil.diffDays(d, now.date);
                    if (gap >= 0 && gap <= 7) done.push({ title: s.title_child, at: s.done_at, dayLabel: dateUtil.shortLabel(d) });
                }
            });
        });
        done.sort((a, b) => b.at - a.at);
        const recent = done.slice(0, 3).map((d) => ({ title: d.title, dayLabel: d.dayLabel }));

        this.setData({
            stars: stars,
            rewards: rewards,
            ledger: ledger,
            recent: recent,
            hasLedger: ledger.length > 0,
            hasRecent: recent.length > 0,
            pendingTitles: pendingList.map((r) => r.title).join('、'),
        });
    },

    wantReward(e) {
        const id = e.currentTarget.dataset.id;
        const state = store.load();
        const reward = (state.rewards || []).filter((r) => r.id === id)[0];
        if (!reward) return;
        if ((state.stars || 0) < reward.cost) {
            wx.showToast({ title: '星星还差一点点，先存着', icon: 'none' });
            voice.say('reward_short');
            return;
        }
        const already = (state.redeemRequests || []).some((r) => r.status === 'pending' && r.rewardId === id);
        if (already) {
            wx.showToast({ title: '已经告诉爸爸妈妈啦，等他们确认', icon: 'none' });
            voice.say('reward_ok');
            return;
        }
        state.redeemRequests = state.redeemRequests || [];
        state.redeemRequests.unshift({
            id: store.newId('rd'),
            rewardId: reward.id,
            title: reward.title,
            cost: reward.cost,
            at: Date.now(),
            status: 'pending',
        });
        store.save(state);
        wx.showToast({ title: '已经告诉爸爸妈妈啦，等他们确认', icon: 'none' });
        voice.say('reward_ok');
        this.onShow();
    },

    goToday() {
        wx.reLaunch({ url: '/pages/child/today/today' });
    },

    goStars() {
        wx.reLaunch({ url: '/pages/child/stars/stars' });
    },

    goMe() {
        wx.reLaunch({ url: '/pages/child/me/me' });
    },
});
