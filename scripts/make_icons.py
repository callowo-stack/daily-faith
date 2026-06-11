#!/usr/bin/env python3
"""Generate PWA icons (gold cross on deep blue, rounded) without external deps."""
import struct, zlib, os

BG = (30, 41, 82)        # deep blue
GOLD = (240, 195, 80)    # warm gold

def make(size, path, pad_ratio=0.0):
    px = bytearray()
    cx = size / 2
    # cross geometry (relative to drawable area after padding)
    pad = size * pad_ratio
    s = size - 2 * pad
    bar = s * 0.16                 # bar thickness
    v_top, v_bot = pad + s * 0.14, pad + s * 0.86
    h_y = pad + s * 0.40           # horizontal bar center
    h_left, h_right = pad + s * 0.22, pad + s * 0.78
    r = size * 0.18                # corner radius
    for y in range(size):
        row = bytearray([0])  # filter byte
        for x in range(size):
            # rounded-corner mask
            dx = max(r - x, x - (size - 1 - r), 0)
            dy = max(r - y, y - (size - 1 - r), 0)
            if dx * dx + dy * dy > r * r:
                row += bytes((0, 0, 0, 0))
                continue
            in_v = abs(x - cx) <= bar / 2 and v_top <= y <= v_bot
            in_h = abs(y - h_y) <= bar / 2 and h_left <= x <= h_right
            c = GOLD if (in_v or in_h) else BG
            row += bytes((c[0], c[1], c[2], 255))
        px += row
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(px), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)
    print(path, len(png), "bytes")

os.makedirs("icons", exist_ok=True)
make(192, "icons/icon-192.png")
make(512, "icons/icon-512.png")
make(512, "icons/maskable-512.png", pad_ratio=0.12)
