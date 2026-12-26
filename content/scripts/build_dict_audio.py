#!/usr/bin/env python3
"""生成听写播报离线音频包 + 词→音频映射（单一数据源：content/语文/词语表）。

引擎：Edge 神经语音（zh-CN-XiaoxiaoNeural，语速 RATE_PCT 稍放慢），逐词合成 → 解码成 24kHz 单声道 PCM →
裁掉首尾静音 → 用 LAME 压成很小的 MP3（无 ID3/Xing 头，每词约 2KB）→ 逐词一个文件。
运行时完全离线（音频随小程序包分发，不联网、不依赖在线 TTS）；只有重新生成音频时才需要联网。

依赖（仅生成时需要；脚本会自动把工作区 .workbuddy/tools/py 加进 sys.path）：
  pip3 install --target .workbuddy/tools/py edge-tts lameenc

备用引擎：--engine say 用 macOS 自带的 Ting-Ting（不联网，但音色机械、语速偏快）。
默认必须能加载 edge-tts，加载不到直接报错，不悄悄退回旧音色。

输出：
  miniprogram/audio/dict/0001.mp3 ...  每个词一个文件（按首次出现顺序编号）
  miniprogram/audio/dict/p-again.mp3   提示音「再听一遍」
  miniprogram/audio/dict/p-end.mp3     提示音「全部读完啦，检查一下…」
  miniprogram/data/dict-audio.js       词 → 文件映射 + 播报提示音
  （引擎 / 语速 / 码率变了会自动全部重建，旧 .m4a 一并清掉）

用法：
  python3 content/scripts/build_dict_audio.py            # 增量（已存在且引擎一致的音频跳过）
  python3 content/scripts/build_dict_audio.py --force    # 全部重生成
  python3 content/scripts/build_dict_audio.py --engine say   # 用 macOS 自带语音重生成（备用）
  python3 content/scripts/build_dict_audio.py --limit 5  # 只试前 5 个词（调试用，不清理其他音频）
"""
import asyncio
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import wave
from array import array
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
TOOLS_PY = os.path.join(ROOT, ".workbuddy", "tools", "py")
SRC = os.path.join(ROOT, "content", "语文", "词语表-统编二上-2025.json")
AUDIO_DIR = os.path.join(ROOT, "miniprogram", "audio", "dict")
MODULE_PATH = os.path.join(ROOT, "miniprogram", "data", "dict-audio.js")

ENGINE = "edge"            # edge（神经语音）| say（macOS 自带，备用）；--engine say 切换
EDGE_VOICE = "zh-CN-XiaoxiaoNeural"
SAY_VOICE = "Ting-Ting"
SAY_RATE = 170
RATE_PCT = "-8%"           # 词语语速：神经语音默认语速上再稍慢一点，每个字听清楚
PROMPT_PCT = "-10%"        # 提示音语速（「再听一遍」「全部读完啦…」）
SAMPLE_RATE = 24000        # 神经语音原生采样率
BITRATE = 24               # MP3 kbps（单声道 24kHz；24kbps 对短词足够清楚又省体积）
THRESHOLD = 500            # 裁静音阈值（神经语音首尾各有约 0.5 秒静音）
HEAD_PAD_MS = 35
TAIL_PAD_MS = 150
WORKERS = 3                # 神经语音并发数（太高会被服务端限流）

PROMPTS = [
    ("again", "再听一遍"),
    ("end", "全部读完啦，检查一下有没有漏掉的词。"),
]


def _load_deps():
    if TOOLS_PY not in sys.path:
        sys.path.insert(0, TOOLS_PY)


def load_edge_tts():
    _load_deps()
    import edge_tts
    return edge_tts


def load_lameenc():
    _load_deps()
    import lameenc
    return lameenc


def engine_label():
    if ENGINE == "edge":
        return "edge:%s:word=%s:prompt=%s:mp3@%dk" % (EDGE_VOICE, RATE_PCT, PROMPT_PCT, BITRATE)
    return "say:%s:r%d:mp3@%dk" % (SAY_VOICE, SAY_RATE, BITRATE)


def _prev_engine(module_path):
    """读上次写入 data 模块的 engine 标记；与当前不一致就说明要全部重建。"""
    try:
        with io.open(module_path, encoding="utf-8") as f:
            txt = f.read()
        m = re.search(r'engine:\s*"([^"]+)"', txt)
        return m.group(1) if m else ""
    except Exception:
        return ""


def collect_words():
    """按词语表课次顺序收集：印刷词 + 手写核对词，去重保序。"""
    with open(SRC, encoding="utf-8") as f:
        doc = json.load(f)
    out = []
    seen = set()
    for lesson in doc["lessons"]:
        words = list(lesson.get("words", []))
        words += [h["word"] for h in lesson.get("handwritten", []) if h.get("word")]
        for w in words:
            w = w.strip()
            if w and w not in seen:
                seen.add(w)
                out.append(w)
    return out


def _edge_save_mp3(text, pct, mp3_path):
    edge_tts = load_edge_tts()

    async def run():
        await edge_tts.Communicate(text, EDGE_VOICE, rate=pct).save(mp3_path)

    asyncio.run(run())


def _edge_with_retry(text, pct, mp3_path):
    last = None
    for attempt in range(4):
        try:
            if os.path.exists(mp3_path):
                os.remove(mp3_path)
            _edge_save_mp3(text, pct, mp3_path)
            if os.path.exists(mp3_path) and os.path.getsize(mp3_path) > 800:
                return
            last = RuntimeError("empty audio")
        except Exception as e:  # 网络抖动 / 限流 / 超时
            last = e
        time.sleep(1.0 + attempt)
    raise RuntimeError("神经语音合成失败：%s（%s）" % (text, str(last)[:140]))


def synth_wav(text, wav_path, rate_pct=None):
    """把一句话合成到单声道 16bit PCM wav：edge 神经语音优先，say 备用。"""
    pct = rate_pct or RATE_PCT
    if ENGINE == "edge":
        mp3 = tempfile.mktemp(suffix=".mp3")
        try:
            _edge_with_retry(text, pct, mp3)
            subprocess.run(
                ["afconvert", "-f", "WAVE", "-d", "LEI16@%d" % SAMPLE_RATE, "-c", "1", mp3, wav_path],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        finally:
            if os.path.exists(mp3):
                os.remove(mp3)
    else:
        subprocess.run(
            ["say", "-v", SAY_VOICE, "-r", str(SAY_RATE),
             "--data-format=LEI16@%d" % SAMPLE_RATE, "-o", wav_path, text],
            check=True,
        )


def trim_wav(src_wav, dst_wav):
    """裁掉首尾静音，留一点前后缓冲；返回裁剪后时长（秒）。"""
    with wave.open(src_wav, "rb") as r:
        params = r.getparams()
        frames = r.readframes(r.getnframes())
    samples = array("h")
    samples.frombytes(frames)
    if sys.byteorder == "big":
        samples.byteswap()
    n = len(samples)
    first = 0
    while first < n and abs(samples[first]) <= THRESHOLD:
        first += 1
    last = n - 1
    while last >= first and abs(samples[last]) <= THRESHOLD:
        last -= 1
    if first >= n:
        first, last = 0, n - 1
    head_pad = SAMPLE_RATE * HEAD_PAD_MS // 1000
    tail_pad = SAMPLE_RATE * TAIL_PAD_MS // 1000
    start = max(0, first - head_pad)
    end = min(n, last + 1 + tail_pad)
    if end - start < SAMPLE_RATE // 4:
        end = min(n, start + SAMPLE_RATE // 4)
    chunk = samples[start:end]
    if sys.byteorder == "big":
        chunk.byteswap()
    with wave.open(dst_wav, "wb") as w:
        w.setnchannels(params.nchannels)
        w.setsampwidth(params.sampwidth)
        w.setframerate(params.framerate)
        w.writeframes(chunk.tobytes())
    return len(chunk) / float(SAMPLE_RATE)


def encode_mp3(wav_path, out_path, kbps):
    """LAME 编码单声道 MP3（不写 ID3/Xing 头，节省每文件开销）。"""
    lameenc = load_lameenc()
    with wave.open(wav_path, "rb") as w:
        if w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise RuntimeError("需要单声道 16bit PCM")
        rate = w.getframerate()
        pcm = w.readframes(w.getnframes())
    enc = lameenc.Encoder()
    enc.set_bit_rate(int(kbps))
    enc.set_in_sample_rate(rate)
    enc.set_out_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(3)
    data = enc.encode(pcm) + enc.flush()
    if len(data) < 400:
        raise RuntimeError("MP3 过小（%d 字节）" % len(data))
    with open(out_path, "wb") as f:
        f.write(data)


def make_clip(text, out_path, kbps=None, rate_pct=None):
    fd, wav_path = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    trim = wav_path + ".t.wav"
    try:
        synth_wav(text, wav_path, rate_pct)
        trim_wav(wav_path, trim)
        encode_mp3(trim, out_path, int(kbps or BITRATE))
    finally:
        for p in (wav_path, trim):
            if os.path.exists(p):
                os.remove(p)


def write_module(files, prompts):
    lines = [
        "// 自动生成：content/scripts/build_dict_audio.py（不要手改）",
        "// 听写播报离线音频索引：词 → 音频文件；音频由神经语音离线合成后随小程序包分发（运行时不需要网络）。",
        "module.exports = {",
        "    engine: %s," % json.dumps(engine_label()),
        "    voice: %s," % json.dumps(EDGE_VOICE if ENGINE == "edge" else SAY_VOICE),
        "    encode: %s," % json.dumps("MP3 %dkbps mono %dHz" % (BITRATE, SAMPLE_RATE)),
        "    dir: '/audio/dict/',",
        "    prompts: %s," % json.dumps(prompts, ensure_ascii=False),
        "    files: %s," % json.dumps(files, ensure_ascii=False, indent=None, separators=(",", ":")),
        "    srcFor: function (word) {",
        "        const f = this.files[word];",
        "        return f ? this.dir + f : '';",
        "    },",
        "    promptSrc: function (name) {",
        "        const f = this.prompts[name];",
        "        return f ? this.dir + f : '';",
        "    },",
        "};",
        "",
    ]
    with io.open(MODULE_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    global ENGINE
    args = sys.argv[1:]
    force = "--force" in args
    limit = int(args[args.index("--limit") + 1]) if "--limit" in args else None
    workers = int(args[args.index("--jobs") + 1]) if "--jobs" in args else WORKERS
    if "--engine" in args:
        ENGINE = args[args.index("--engine") + 1]
    if ENGINE == "edge":
        try:
            load_edge_tts()
        except Exception:
            print("FAIL 缺少 edge-tts（仅生成音频时需要联网安装）：")
            print("     pip3 install --target .workbuddy/tools/py edge-tts lameenc")
            print("     或加 --engine say 用 macOS 自带语音（音色机械，不推荐）")
            sys.exit(1)
    else:
        force = True   # say 引擎参数与 edge 不同：整批重建
    label = engine_label()
    prev = _prev_engine(MODULE_PATH)
    if prev and prev != label:
        print("音频规格变了（%s → %s），全部重新生成" % (prev, label))
        force = True

    os.makedirs(AUDIO_DIR, exist_ok=True)
    words = collect_words()
    if limit:
        words = words[:limit]
    jobs = []
    files = {}
    for idx, word in enumerate(words, 1):
        name = "%04d.mp3" % idx
        files[word] = name
        jobs.append((word, os.path.join(AUDIO_DIR, name), RATE_PCT))
    prompts = {}
    for key, text in PROMPTS:
        name = "p-%s.mp3" % key
        prompts[key] = name
        jobs.append((text, os.path.join(AUDIO_DIR, name), PROMPT_PCT))

    todo = []
    skipped = 0
    for text, path, pct in jobs:
        if force or not os.path.exists(path) or os.path.getsize(path) < 600:
            todo.append((text, path, pct))
        else:
            skipped += 1

    def work(job):
        text, path, pct = job
        tmp = path + ".part"
        try:
            make_clip(text, tmp, BITRATE, pct)
            os.replace(tmp, path)
            return None
        except Exception as e:
            if os.path.exists(tmp):
                os.remove(tmp)
            return "%s：%s" % (text, str(e)[:160])

    failures = []
    made = 0
    t0 = time.time()
    if todo:
        with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
            for err in pool.map(work, todo):
                if err:
                    failures.append(err)
                    print("  FAIL " + err)
                else:
                    made += 1
                    if made % 40 == 0 or made == len(todo):
                        print("  已生成 %d/%d（%.0fs）" % (made, len(todo), time.time() - t0))
    if failures:
        print("FAIL %d 个音频没生成成功，先不更新索引（修好后重跑会自动跳过已成功的）" % len(failures))
        sys.exit(1)

    write_module(files, prompts)
    total_bytes = sum(os.path.getsize(os.path.join(AUDIO_DIR, n))
                      for n in list(files.values()) + list(prompts.values()))
    removed = 0
    if not limit:
        valid = set(files.values()) | set(prompts.values())
        for fn in os.listdir(AUDIO_DIR):
            if (fn.endswith(".m4a") or fn.endswith(".mp3")) and fn not in valid:
                os.remove(os.path.join(AUDIO_DIR, fn))
                removed += 1
    print("OK words=%d made=%d skipped=%d removed=%d audio=%.1fKB (avg %.0fB) engine=%s" % (
        len(words), made, skipped, removed, total_bytes / 1024.0,
        total_bytes / float(len(words) + len(prompts)), label))


if __name__ == "__main__":
    main()
