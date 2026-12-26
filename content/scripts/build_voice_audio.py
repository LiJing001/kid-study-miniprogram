#!/usr/bin/env python3
"""生成孩子端鼓励语音离线音频包 + 语音索引（content/scripts/build_voice_audio.py）。

引擎与听写播报一致：Edge 神经语音（zh-CN-XiaoxiaoNeural，语速 RATE_PCT 稍放慢）逐句合成 →
解码成 24kHz 单声道 PCM → 裁掉首尾静音 → 用 LAME 压成 MP3 → 每个语音点一个文件。
运行时完全离线（音频随小程序包分发，不联网、不依赖在线 TTS）；只有重新生成音频时才需要联网。

依赖（仅生成时需要；脚本会自动把工作区 .workbuddy/tools/py 加进 sys.path）：
  pip3 install --target .workbuddy/tools/py edge-tts lameenc

输出：
  miniprogram/audio/voice/<key>.mp3   每个语音点一个文件（键见 CUES）
  miniprogram/data/voice-audio.js     语音点 → 文件 / 原文映射（srcFor / textFor）

约束：
  - 文案都是孩子端话术：不得命中 utils/text.js 的禁用词（check-project.js 会复查，这里也自查）。
  - 主包 2MB 上限：31 条语音总大小控制在约 200KB 内（MP3 24000bps 单声道 24000Hz）。
  - 语音为神经语音离线合成、非真人录音；个别多音字可能读不准，改文案后重跑即可换。
  - 引擎 / 语速 / 码率变了会自动全部重建，旧 .m4a 一并清掉。

用法：
  python3 content/scripts/build_voice_audio.py            # 增量（已存在且规格一致的音频跳过）
  python3 content/scripts/build_voice_audio.py --force    # 全部重生成
  python3 content/scripts/build_voice_audio.py --engine say   # 用 macOS 自带语音重生成（备用）
"""
import io
import json
import os
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_dict_audio as bda  # 复用 synth_wav / trim_wav / encode_mp3

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
AUDIO_DIR = os.path.join(ROOT, "miniprogram", "audio", "voice")
MODULE_PATH = os.path.join(ROOT, "miniprogram", "data", "voice-audio.js")

RATE_PCT = "-15%"       # 语速：神经语音默认语速上再放慢一点，听起来从容、孩子跟得上
SAMPLE_RATE = 24000
BITRATE = 24            # MP3 kbps（单声道 24kHz）
THRESHOLD = 500
HEAD_PAD_MS = 35
TAIL_PAD_MS = 140
WORKERS = 3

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
    ("dict_start", "开始听写啦，听清楚再写。"),
    ("dict_done", "全部读完啦，检查一下有没有漏掉的。"),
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


def engine_label():
    if bda.ENGINE == "edge":
        return "edge:%s:rate=%s:mp3@%dk" % (bda.EDGE_VOICE, RATE_PCT, BITRATE)
    return "say:%s:r%d:mp3@%dk" % (bda.SAY_VOICE, bda.SAY_RATE, BITRATE)


def make_clip(text, out_path):
    fd, wav = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    trim = wav + ".t.wav"
    try:
        bda.synth_wav(text, wav, RATE_PCT)
        bda.trim_wav(wav, trim)
        bda.encode_mp3(trim, out_path, BITRATE)
    finally:
        for p in (wav, trim):
            if os.path.exists(p):
                os.remove(p)


def write_module(clips, label):
    lines = [
        "// 自动生成：content/scripts/build_voice_audio.py（不要手改）",
        "// 孩子端鼓励语音索引：语音点 key → 音频文件 / 原文；神经语音离线合成后随小程序包分发（运行时不需要网络）。",
        "module.exports = {",
        "    engine: %s," % json.dumps(label),
        "    voice: %s," % json.dumps(bda.EDGE_VOICE if bda.ENGINE == "edge" else bda.SAY_VOICE),
        "    encode: %s," % json.dumps("MP3 %dkbps mono %dHz" % (BITRATE, SAMPLE_RATE)),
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
    args = sys.argv[1:]
    force = "--force" in args
    workers = int(args[args.index("--jobs") + 1]) if "--jobs" in args else WORKERS
    if "--engine" in args:
        bda.ENGINE = args[args.index("--engine") + 1]
    check_copy()
    if bda.ENGINE == "edge":
        try:
            bda.load_edge_tts()
        except Exception:
            print("FAIL 缺少 edge-tts（仅生成音频时需要联网安装）：")
            print("     pip3 install --target .workbuddy/tools/py edge-tts lameenc")
            print("     或加 --engine say 用 macOS 自带语音（音色机械，不推荐）")
            sys.exit(1)
    else:
        force = True
    # 裁剪参数写在 bda 模块上（trim_wav 读这些全局量）
    bda.SAMPLE_RATE = SAMPLE_RATE
    bda.THRESHOLD = THRESHOLD
    bda.HEAD_PAD_MS = HEAD_PAD_MS
    bda.TAIL_PAD_MS = TAIL_PAD_MS

    label = engine_label()
    prev = bda._prev_engine(MODULE_PATH)
    if prev and prev != label:
        print("音频规格变了（%s → %s），全部重新生成" % (prev, label))
        force = True

    os.makedirs(AUDIO_DIR, exist_ok=True)
    clips = {}
    todo = []
    skipped = 0
    for key, text in CUES:
        name = key + ".mp3"
        path = os.path.join(AUDIO_DIR, name)
        clips[key] = {"file": name, "text": text}
        if force or not os.path.exists(path) or os.path.getsize(path) < 600:
            todo.append((key, text, path))
        else:
            skipped += 1

    def work(job):
        key, text, path = job
        tmp = path + ".part"
        try:
            make_clip(text, tmp)
            os.replace(tmp, path)
            return (key, None)
        except Exception as e:
            if os.path.exists(tmp):
                os.remove(tmp)
            return (key, str(e)[:160])

    failures = []
    made = 0
    t0 = time.time()
    if todo:
        with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
            for key, err in pool.map(work, todo):
                if err:
                    failures.append(key + "：" + err)
                    print("  FAIL %s：%s" % (key, err))
                else:
                    made += 1
                    if made % 10 == 0 or made == len(todo):
                        print("  已生成 %d/%d（%.0fs）" % (made, len(todo), time.time() - t0))
    if failures:
        print("FAIL %d 条语音没生成成功，先不更新索引（修好后重跑会自动跳过已成功的）" % len(failures))
        sys.exit(1)

    write_module(clips, label)
    total = 0
    for key, text in CUES:
        sz = os.path.getsize(os.path.join(AUDIO_DIR, clips[key]["file"]))
        total += sz
        print("  %-14s %6d B  %s" % (key, sz, text))
    valid = set(c["file"] for c in clips.values())
    removed = 0
    for fn in os.listdir(AUDIO_DIR):
        if (fn.endswith(".m4a") or fn.endswith(".mp3")) and fn not in valid:
            os.remove(os.path.join(AUDIO_DIR, fn))
            removed += 1
    print("OK cues=%d made=%d skipped=%d removed=%d audio=%.1fKB (avg %.0fB) engine=%s" % (
        len(CUES), made, skipped, removed, total / 1024.0, total / float(len(CUES)), label))


if __name__ == "__main__":
    main()
