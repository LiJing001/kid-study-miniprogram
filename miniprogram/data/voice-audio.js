// 自动生成：content/scripts/build_voice_audio.py（不要手改）
// 孩子端鼓励语音索引：语音点 key → 音频文件 / 原文；神经语音离线合成后随小程序包分发（运行时不需要网络）。
module.exports = {
    engine: "edge:zh-CN-XiaoxiaoNeural:rate=-15%:mp3@24k",
    voice: "zh-CN-XiaoxiaoNeural",
    encode: "MP3 24kbps mono 24000Hz",
    dir: '/audio/voice/',
    clips: {"start_first":{"file":"start_first.mp3","text":"坐下来啦，先做这一小步。"},"start_next":{"file":"start_next.mp3","text":"接着来，做完这一小步就歇一下。"},"start_last":{"file":"start_last.mp3","text":"最后一步啦，做完今天就完成。"},"mid_5":{"file":"mid_5.mp3","text":"五分钟啦，你一直在做，接着来。"},"mid_10":{"file":"mid_10.mp3","text":"十分钟啦，累了就歇一下。"},"nearly_done":{"file":"nearly_done.mp3","text":"时间差不多啦，把手上这点收个尾。"},"timeup":{"file":"timeup.mp3","text":"时间到啦，还想再做一会儿吗？"},"more_2min":{"file":"more_2min.mp3","text":"再给你两分钟，接着来。"},"done_step":{"file":"done_step.mp3","text":"这一小步做好啦！"},"dict_start":{"file":"dict_start.mp3","text":"开始听写啦，听清楚再写。"},"dict_done":{"file":"dict_done.mp3","text":"全部读完啦，检查一下有没有漏掉的。"},"summary":{"file":"summary.mp3","text":"今天的都做完啦，你坚持下来啦。"},"rest":{"file":"rest.mp3","text":"休息一下，喝口水，看看窗外。"},"resume_rest":{"file":"resume_rest.mp3","text":"回来啦，我们接着来。"},"pause_leave":{"file":"pause_leave.mp3","text":"先停一下也可以，进度给你留着。"},"need_parent":{"file":"need_parent.mp3","text":"这一步请爸爸妈妈来帮个忙。"},"called_parent":{"file":"called_parent.mp3","text":"已经叫啦，等一等爸爸妈妈。"},"skip_step":{"file":"skip_step.mp3","text":"这一步先放一放，换一个来做。"},"focus_setup":{"file":"focus_setup.mp3","text":"想专注多久？选一个时间吧。"},"min_10":{"file":"min_10.mp3","text":"十分钟，可以。"},"min_15":{"file":"min_15.mp3","text":"十五分钟，可以。"},"focus_start":{"file":"focus_start.mp3","text":"专注开始啦，安静做手上的事。"},"focus_pause":{"file":"focus_pause.mp3","text":"歇一下也可以，好了就点继续。"},"focus_resume":{"file":"focus_resume.mp3","text":"回来啦，我们接着专注。"},"focus_done":{"file":"focus_done.mp3","text":"这一段专注做完啦，你安静地做完了。"},"calm_welcome":{"file":"calm_welcome.mp3","text":"先在这里待一会儿，不着急。"},"calm_breath":{"file":"calm_breath.mp3","text":"跟着圆圈，轻轻吸气，轻轻呼气。"},"calm_thing":{"file":"calm_thing.mp3","text":"挑一件现在想做的事。"},"calm_ask":{"file":"calm_ask.mp3","text":"回去继续，还是找爸爸妈妈？都可以。"},"calm_back":{"file":"calm_back.mp3","text":"好啦，我们回去吧。"},"calm_parent":{"file":"calm_parent.mp3","text":"去找爸爸妈妈抱一下吧。"},"reward_ok":{"file":"reward_ok.mp3","text":"已经告诉爸爸妈妈啦，等他们确认。"},"reward_short":{"file":"reward_short.mp3","text":"星星还差一点点，先存着。"}},
    srcFor: function (key) {
        const c = this.clips[key];
        return c ? this.dir + c.file : '';
    },
    textFor: function (key) {
        const c = this.clips[key];
        return c ? c.text : '';
    },
};
