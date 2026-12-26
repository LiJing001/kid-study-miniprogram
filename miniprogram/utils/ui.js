// 页内确认框（替代 wx.showModal）
// 为什么不用 wx.showModal：系统弹窗依赖运行环境，个别预览环境/真机上会出现「弹窗不出现或回调不触发」，
// 表现就是点了删除等按钮没反应；而且 confirmText/cancelText 还有 4 个字的限制。
// 改成页面内 WXML 弹层（各页 wxml 末尾内联，样式在 app.wxss 的 .confirm-*）：点确认直接执行回调，行为可控、可被自检脚本覆盖。
//
// 用法：
//   ui.ask(this, { title, content, confirmText, cancelText, tone: 'danger' | 'primary' }, onOk, onCancel)
//   页面 wxml 末尾放页内确认框弹层（class="mask confirm-mask" wx:if="{{confirmBox.show}}"），
//   页面 js 的 data 里放 confirmBox: ui.box()，并提供 confirmOk() / confirmCancel() / noop()。

function box() {
    return {
        show: false,
        title: '',
        content: '',
        confirmText: '确定',
        cancelText: '先不',
        tone: 'danger',
    };
}

// 打开确认框：确认后执行 onOk，点取消/遮罩执行 onCancel（可选）
function ask(page, opts, onOk, onCancel) {
    const o = opts || {};
    page._confirmCb = typeof onOk === 'function' ? onOk : null;
    page._confirmCancelCb = typeof onCancel === 'function' ? onCancel : null;
    page.setData({
        confirmBox: {
            show: true,
            title: o.title || '',
            content: o.content || '',
            confirmText: o.confirmText || '确定',
            cancelText: o.cancelText || '先不',
            tone: o.tone === 'primary' ? 'primary' : 'danger',
        },
    });
}

// 只关掉弹层，不触发任何回调
function close(page) {
    page._confirmCb = null;
    page._confirmCancelCb = null;
    page.setData({ confirmBox: box() });
}

// 点「确认」：先关弹层再执行回调（回调里可以再 ask 一次，比如清空的二次确认）
function ok(page) {
    const cb = page._confirmCb;
    page._confirmCb = null;
    page._confirmCancelCb = null;
    page.setData({ confirmBox: box() });
    if (cb) cb();
}

// 点「取消」或遮罩：关弹层；如果调用方给了 onCancel 就执行（比如专注页回来选「先停一下」要暂停）
function cancel(page) {
    const cb = page._confirmCancelCb;
    page._confirmCb = null;
    page._confirmCancelCb = null;
    page.setData({ confirmBox: box() });
    if (cb) cb();
}

module.exports = {
    box: box,
    ask: ask,
    close: close,
    ok: ok,
    cancel: cancel,
};
