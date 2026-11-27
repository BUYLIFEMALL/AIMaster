# MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET — 합성 입력 2개 생성(표준 라이브러리만, 무비용)
# 사용: python -I make_inputs_v162.py <출력 폴더>
#   tone.wav : 48kHz 모노 16비트, 2.000초, 440Hz 사인, 진폭 0.1, 앞뒤 20ms 페이드
#   bg.png   : 1080x1920 RGB, 위에서 아래로 남색→청록 세로 그라데이션(글자 없음)
import math, struct, sys, zlib, os

out = sys.argv[1]
os.makedirs(out, exist_ok=True)

RATE, SEC, FREQ, AMP, FADE = 48000, 2.0, 440.0, 0.1, 0.020
n = int(RATE * SEC)
fade_n = int(RATE * FADE)
frames = bytearray()
for i in range(n):
    g = min(1.0, i / fade_n, (n - 1 - i) / fade_n)
    v = AMP * g * math.sin(2 * math.pi * FREQ * i / RATE)
    frames += struct.pack("<h", int(round(v * 32767)))
with open(os.path.join(out, "tone.wav"), "wb") as f:
    f.write(b"RIFF" + struct.pack("<I", 36 + len(frames)) + b"WAVE")
    f.write(b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, RATE, RATE * 2, 2, 16))
    f.write(b"data" + struct.pack("<I", len(frames)) + frames)

W, H = 1080, 1920
top, bot = (30, 27, 75), (8, 145, 178)
raw = bytearray()
for y in range(H):
    t = y / (H - 1)
    px = bytes(int(round(top[k] + (bot[k] - top[k]) * t)) for k in range(3))
    raw += b"\x00" + px * W
def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
with open(os.path.join(out, "bg.png"), "wb") as f:
    f.write(png)
print("ok", n, "samples,", len(png), "png bytes")
