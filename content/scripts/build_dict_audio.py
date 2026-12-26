#!/usr/bin/env python3
"""生成听写播报离线音频包 + 词→音频映射（单一数据源：content/语文/词语表）。

做法：用 macOS 自带的中文语音（say -v Ting-Ting）逐词合成 → 裁掉首尾静音 →
转成体积很小的 AAC(m4a) → 去掉容器里 3KB 的无用 free 填充并修正 stco 偏移。

输出：
  miniprogram/audio/dict/0001.m4a ...  每个词一个文件（按首次出现顺序编号）
  miniprogram/audio/dict/p-again.m4a   提示音「再听一遍」
  miniprogram/audio/dict/p-end.m4a     提示音「全部读完啦，检查一下…」
  miniprogram/data/dict-audio.js       词 → 文件映射 + 播报提示音

用法：
  python3 content/scripts/build_dict_audio.py            # 增量（已存在的音频跳过）
  python3 content/scripts/build_dict_audio.py --force    # 全部重生成
  python3 content/scripts/build_dict_audio.py --limit 5  # 只试前 5 个词（调试用）
"""
import io
import json
import os
import struct
import subprocess
import sys
import tempfile
import wave
from array import array

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "content", "语文", "词语表-统编二上-2025.json")
AUDIO_DIR = os.path.join(ROOT, "miniprogram", "audio", "dict")
MODULE_PATH = os.path.join(ROOT, "miniprogram", "data", "dict-audio.js")

VOICE = "Ting-Ting"      # macOS 自带普通话语音
RATE = 185               # 语速（词）
SAMPLE_RATE = 16000
BITRATE = "16000"        # AAC 编码目标码率
THRESHOLD = 300          # 静音裁剪阈值（16bit PCM 幅度）
HEAD_PAD_MS = 40
TAIL_PAD_MS = 160

PROMPTS = [
    ("again", "再听一遍"),
    ("end", "全部读完啦，检查一下有没有漏掉的词。"),
]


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


def say_to_wav(text, wav_path):
    subprocess.run(
        ["say", "-v", VOICE, "-r", str(RATE),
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


def remove_free_and_fix(src_path, dst_path):
    """去掉 m4a 顶层 free 盒（afconvert 固定塞 ~3KB 填充），同步修正 stco 绝对偏移。"""
    with open(src_path, "rb") as f:
        data = f.read()
    boxes = []
    i = 0
    while i + 8 <= len(data):
        size, typ = struct.unpack(">I4s", data[i:i + 8])
        hdr = 8
        if size == 1:
            size = struct.unpack(">Q", data[i + 8:i + 16])[0]
            hdr = 16
        elif size == 0:
            size = len(data) - i
        if size < hdr or i + size > len(data):
            break
        boxes.append((typ, i, size, hdr))
        i += size
    drop = [b for b in boxes if b[0] in (b"free", b"skip", b"wide")]
    if not drop:
        with open(dst_path, "wb") as f:
            f.write(data)
        return
    kept = [b for b in boxes if b[0] not in (b"free", b"skip", b"wide")]
    out = bytearray()
    mdat_new_start = None
    offset_map = {}
    for typ, start, size, hdr in kept:
        offset_map[start] = len(out)
        if typ == b"mdat" and mdat_new_start is None:
            mdat_new_start = len(out)
        out += data[start:start + size]
    if mdat_new_start is None:
        with open(dst_path, "wb") as f:
            f.write(data)
        return
    # 新位置→旧位置 映射反查：需要修正的是 moov 中所有指向 mdat 内的偏移（stco / co64 / stco 之外的 stsz 不含偏移）
    # 先求旧 mdat 起点，再看每个旧偏移是否 >= 旧 mdat 起点，是则减去差值
    old_mdat_start = None
    for typ, start, size, hdr in boxes:
        if typ == b"mdat":
            old_mdat_start = start
            break
    delta = old_mdat_start - mdat_new_start
    moov_old = None
    moov_new = None
    moov_len = 0
    for typ, start, size, hdr in kept:
        if typ == b"moov":
            moov_old = start
            moov_new = offset_map[start]
            moov_len = size
            break
    if moov_old is not None and delta != 0:
        def patch(buf, box_start, box_end, old_mdat, shift):
            p = box_start
            while p + 8 <= box_end:
                bsize, btyp = struct.unpack(">I4s", buf[p:p + 8])
                hdr = 8
                if bsize == 1:
                    bsize = struct.unpack(">Q", buf[p + 8:p + 16])[0]
                    hdr = 16
                elif bsize == 0:
                    bsize = box_end - p
                if bsize < hdr or p + bsize > box_end:
                    return
                if btyp in (b"moov", b"trak", b"mdia", b"minf", b"stbl"):
                    patch(buf, p + hdr, p + bsize, old_mdat, shift)
                elif btyp == b"stco":
                    count = struct.unpack(">I", buf[p + 12:p + 16])[0]
                    base = p + 16
                    for k in range(count):
                        off = struct.unpack(">I", buf[base + k * 4:base + k * 4 + 4])[0]
                        if off >= old_mdat:
                            struct.pack_into(">I", buf, base + k * 4, off - shift)
                elif btyp == b"co64":
                    count = struct.unpack(">I", buf[p + 12:p + 16])[0]
                    base = p + 16
                    for k in range(count):
                        off = struct.unpack(">Q", buf[base + k * 8:base + k * 8 + 8])[0]
                        if off >= old_mdat:
                            struct.pack_into(">Q", buf, base + k * 8, off - shift)
                p += bsize
        patch(out, moov_new, moov_new + moov_len, old_mdat_start, delta)
    with open(dst_path, "wb") as f:
        f.write(bytes(out))


def make_clip(text, out_path):
    fd, wav_path = tempfile.mkstemp(suffix=".wav", dir=tempfile.gettempdir())
    os.close(fd)
    raw_m4a = out_path + ".raw.m4a"
    try:
        say_to_wav(text, wav_path)
        trim_wav(wav_path, wav_path + ".t.wav")
        subprocess.run(
            ["afconvert", "-f", "m4af", "-d", "aac", "-b", BITRATE, "-c", "1",
             wav_path + ".t.wav", raw_m4a],
            check=True,
        )
        remove_free_and_fix(raw_m4a, out_path)
    finally:
        for p in (wav_path, wav_path + ".t.wav", raw_m4a):
            if os.path.exists(p):
                os.remove(p)


def write_module(words, files, prompts):
    lines = [
        "// 自动生成：content/scripts/build_dict_audio.py（不要手改）",
        "// 听写播报离线音频索引：词 → 音频文件；音频用 macOS 中文语音离线合成，随小程序包一起分发。",
        "module.exports = {",
        "    voice: %s," % json.dumps(VOICE),
        "    encode: %s," % json.dumps("AAC %sbps mono %dHz" % (BITRATE, SAMPLE_RATE)),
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
    force = "--force" in sys.argv
    limit = None
    if "--limit" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit") + 1])
    os.makedirs(AUDIO_DIR, exist_ok=True)
    words = collect_words()
    if limit:
        words = words[:limit]
    files = {}
    made = 0
    skipped = 0
    total_bytes = 0
    for idx, word in enumerate(words, 1):
        name = "%04d.m4a" % idx
        path = os.path.join(AUDIO_DIR, name)
        if force or not os.path.exists(path) or os.path.getsize(path) < 400:
            make_clip(word, path)
            made += 1
        else:
            skipped += 1
        files[word] = name
        total_bytes += os.path.getsize(path)
    prompts = {}
    for key, text in PROMPTS:
        name = "p-%s.m4a" % key
        path = os.path.join(AUDIO_DIR, name)
        if force or not os.path.exists(path) or os.path.getsize(path) < 400:
            make_clip(text, path)
            made += 1
        prompts[key] = name
        total_bytes += os.path.getsize(path)
    write_module(words, files, prompts)
    # 清理已不再使用的旧音频（例如词语表改词后编号变化）
    valid = set(files.values()) | set(prompts.values())
    removed = 0
    for fn in os.listdir(AUDIO_DIR):
        if fn.endswith(".m4a") and fn not in valid:
            os.remove(os.path.join(AUDIO_DIR, fn))
            removed += 1
    print("OK words=%d made=%d skipped=%d removed=%d audio=%.1fKB (avg %.0fB)" % (
        len(words), made, skipped, removed, total_bytes / 1024.0,
        total_bytes / float(len(words) + len(prompts))))


if __name__ == "__main__":
    main()
