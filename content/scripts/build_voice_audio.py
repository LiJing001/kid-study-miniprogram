#!/usr/bin/env python3
"""生成孩子端鼓励语音离线音频包 + 语音索引（content/scripts/build_voice_audio.py）。

做法与听写播报一致：macOS 自带中文语音（say -v Ting-Ting）逐句合成 → 裁掉首尾静音 →
转成体积很小的 AAC(m4a) → 去掉容器里 3KB 的无用 free 填充并修正 stco 偏移。

输出：
  miniprogram/audio/voice/<key>.m4a   每个语音点一个文件（键见 CUES）
  miniprogram/data/voice-audio.js     语音点 → 文件 / 原文映射（srcFor / textFor）

约束：
  - 文案都是孩子端话术：不得命中 utils/text.js 的禁用词（check-project.js 会复查，这里也自查）。
  - 主包 2MB 上限：31 条语音总大小控制在约 150KB 内（AAC 12000bps 单声道 16000Hz）。
  - 语音为程序离线合成、非真人录音；个别多音字可能读不准，改文案后重跑即可换音频。

用法：
  python3 content/scripts/build_voice_audio.py            # 增量（已存在的音频跳过）
  python3 content/scripts/build_voice_audio.py --force    # 全部重生成
"""
import io
import json
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_dict_audio as bda  # 复用 say_to_wav / trim_wav / remove_free_and_fix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
AUDIO_DIR = os.path.join(ROOT, "miniprogram", "audio", "voice")
MODULE_PATH = os.path.join(ROOT, "miniprogram", "data", "voice-audio.js")

VOICE = "Ting-Ting"
RATE = 200             # 语速（比听写词稍快，句子更自然；仍清楚）
SAMPLE_RATE = 16000
FMT = "aac@16000"      # 锁定 16kHz 采样（默认 -d aac 在低码率下会掉到 8kHz）
BITRATE = 12000        # 12kbps：比听写词更省，长句仍然清楚
THRESHOLD = 300
HEAD_PAD_MS = 40
TAIL_PAD_MS = 150

# (key, 文案) —— 键名与页面里 voice.say(key) / speak(key) 一一对应
CUES = [
    # 写作业模式：开始 / 过程 / 时间 / 结束
    ("start_first", "坐下来啦，先做这一小步。"),
    ("start_next", "接着来，做完这一小步就歇一下。"),
    ("start_last", "最后一步啦，做完今天就完成。"),
    ("mid_5", "五分钟啦，你一直在做，接着来。"),
    ("mid_10", "十分钟啦，累了就歇一下。"),
    ("nearly_done", "时间差不多啦，把手上这点收个尾。"),
    ("timeup", "时间到啦，还想再做一会儿吗？"),
    ("more_2min", "再给你两分钟，接着来。"),
    ("done_step", "这一小步做好啦！"),
    ("summary", "今天的都做完啦，你坚持下来啦。"),
    ("rest", "休息一下，喝口水，看看窗外。"),
    ("resume_rest", "回来啦，我们接着来。"),
    ("pause_leave", "先停一下也可以，进度给你留着。"),
    ("need_parent", "这一步请爸爸妈妈来帮个忙。"),
    ("called_parent", "已经叫啦，等一等爸爸妈妈。"),
    ("skip_step", "这一步先放一放，换一个来做。"),
    # 专注段
    ("focus_setup", "想专注多久？选一个时间吧。"),
    ("min_10", "十分钟，可以。"),
    ("min_15", "十五分钟，可以。"),
    ("focus_start", "专注开始啦，安静做手上的事。"),
    ("focus_pause", "歇一下也可以，好了就点继续。"),
    ("focus_resume", "回来啦，我们接着专注。"),
    ("focus_done", "这一段专注做完啦，你安静地做完了。"),
    # 冷静角
    ("calm_welcome", "先在这里待一会儿，不着急。"),
    ("calm_breath", "跟着圆圈，轻轻吸气，轻轻呼气。"),
    ("calm_thing", "挑一件现在想做的事。"),
    ("calm_ask", "回去继续，还是找爸爸妈妈？都可以。"),
    ("calm_back", "好啦，我们回去吧。"),
    ("calm_parent", "去找爸爸妈妈抱一下吧。"),
    # 我的星星
    ("reward_ok", "已经告诉爸爸妈妈啦，等他们确认。"),
    ("reward_short", "星星还差一点点，先存着。"),
]


def check_copy():
    """文案自查：禁用词（与 miniprogram/utils/text.js 保持一致）。"""
    banned = ["错", "笨", "慢", "棒", "聪明", "好厉害", "快点", "抓紧", "磨蹭", "又",
              "总是", "每次", "别人家", "倒数", "罚", "不许", "没收", "加油", "要努力", "真棒", "厉害"]
    bad = []
    keys = set()
    for key, text in CUES:
        if key in keys:
            bad.append("重复 key: " + key)
        keys.add(key)
        if not text or not text.strip():
            bad.append("空文案: " + key)
        for w in banned:
            if w in text:
                bad.append("禁用词 [" + w + "] in " + key + ": " + text)
    if bad:
        for b in bad:
            print("FAIL " + b)
        sys.exit(1)


def make_clip(text, out_path):
    bda.VOICE = VOICE
    bda.RATE = RATE
    bda.SAMPLE_RATE = SAMPLE_RATE
    bda.THRESHOLD = THRESHOLD
    bda.HEAD_PAD_MS = HEAD_PAD_MS
    bda.TAIL_PAD_MS = TAIL_PAD_MS
    wav = tempfile.mktemp(suffix=".wav")
    trim = wav + ".t.wav"
    raw = out_path + ".raw.m4a"
    try:
        bda.say_to_wav(text, wav)
        bda.trim_wav(wav, trim)
        subprocess.run(
            ["afconvert", "-f", "m4af", "-d", FMT, "-b", str(BITRATE), "-c", "1", trim, raw],
            check=True,
        )
        bda.remove_free_and_fix(raw, out_path)
    finally:
        for p in (wav, trim, raw):
            if os.path.exists(p):
                os.remove(p)


def write_module(clips):
    lines = [
        "// 自动生成：content/scripts/build_voice_audio.py（不要手改）",
        "// 孩子端鼓励语音索引：语音点 key → 音频文件 / 原文；离线合成音频随小程序包分发。",
        "module.exports = {",
        "    voice: %s," % json.dumps(VOICE),
        "    encode: %s," % json.dumps("AAC %sbps mono %dHz" % (BITRATE, SAMPLE_RATE)),
        "    dir: '/audio/voice/',",
        "    clips: %s," % json.dumps(clips, ensure_ascii=False, indent=None, separators=(",", ":")),
        "    srcFor: function (key) {",
        "        const c = this.clips[key];",
        "        return c ? this.dir + c.file : '';",
        "    },",
        "    textFor: function (key) {",
        "        const c = this.clips[key];",
        "        return c ? c.text : '';",
        "    },",
        "};",
        "",
    ]
    with io.open(MODULE_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    force = "--force" in sys.argv
    check_copy()
    os.makedirs(AUDIO_DIR, exist_ok=True)
    clips = {}
    made = 0
    skipped = 0
    total = 0
    for key, text in CUES:
        name = key + ".m4a"
        path = os.path.join(AUDIO_DIR, name)
        if force or not os.path.exists(path) or os.path.getsize(path) < 400:
            make_clip(text, path)
            made += 1
        else:
            skipped += 1
        clips[key] = {"file": name, "text": text}
        total += os.path.getsize(path)
        print("  %-14s %6d B  %s" % (key, os.path.getsize(path), text))
    write_module(clips)
    valid = set(c["file"] for c in clips.values())
    removed = 0
    for fn in os.listdir(AUDIO_DIR):
        if fn.endswith(".m4a") and fn not in valid:
            os.remove(os.path.join(AUDIO_DIR, fn))
            removed += 1
    print("OK cues=%d made=%d skipped=%d removed=%d audio=%.1fKB (avg %.0fB)" % (
        len(CUES), made, skipped, removed, total / 1024.0, total / float(len(CUES))))


if __name__ == "__main__":
    main()
