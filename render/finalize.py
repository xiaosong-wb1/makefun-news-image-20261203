#!/usr/bin/env python3
"""Turn the 2x render into the final 1024x1024 entry.png.

Takes render/out/page@2x.png (2048x2048 from the headless screenshot),
downscales with Lanczos, encodes as compactly as possible while staying
under the 1 MiB gate cap, and sanity-checks that no horizontal band of
the picture is blank (a guard against a silently failed render).
"""

import hashlib
import sys
from pathlib import Path

from PIL import Image

SRC = Path(__file__).resolve().parent / "out" / "page@2x.png"
DST = Path(__file__).resolve().parent / "out" / "entry.png"
CAP = 1_048_576
BANDS = 8


def band_check(img: Image.Image) -> list[float]:
    """Mean luminance of each horizontal band; the caller decides what is fatal."""
    grey = img.convert("L")
    w, h = grey.size
    rows = []
    for b in range(BANDS):
        top = h * b // BANDS
        bottom = h * (b + 1) // BANDS
        strip = grey.crop((0, top, w, bottom))
        hist = strip.histogram()
        total = sum(hist)
        mean = sum(i * n for i, n in enumerate(hist)) / total
        rows.append(round(mean, 1))
    return rows


def encode(img: Image.Image) -> tuple[bytes, str]:
    """Try plain RGB first; fall back to adaptive palette if the cap bites."""
    rgb = img.convert("RGB")
    data = encode_rgb(rgb)
    if len(data) <= CAP:
        return data, "rgb"
    pal = img.convert("RGB").quantize(colors=256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    data = encode_pal(pal)
    if len(data) <= CAP:
        return data, "palette-256"
    pal128 = img.convert("RGB").quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE)
    return encode_pal(pal128), "palette-128-nodither"


def encode_rgb(img: Image.Image) -> bytes:
    from io import BytesIO

    buf = BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def encode_pal(img: Image.Image) -> bytes:
    from io import BytesIO

    buf = BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def main() -> int:
    if not SRC.exists():
        print(f"missing input: {SRC}", file=sys.stderr)
        return 1
    big = Image.open(SRC)
    print(f"source: {big.size[0]}x{big.size[1]}")
    small = big.resize((1024, 1024), Image.LANCZOS)

    rows = band_check(small)
    print("band luminance:", rows)
    blanks = [i for i, m in enumerate(rows) if m < 4 or m > 251]
    if blanks:
        print(f"FAIL: bands {blanks} are blank (all-white or all-black render?)", file=sys.stderr)
        return 1

    data, mode = encode(small)
    if len(data) > CAP:
        print(f"FAIL: {len(data)} bytes still over the cap after palette fallback", file=sys.stderr)
        return 1

    DST.parent.mkdir(parents=True, exist_ok=True)
    DST.write_bytes(data)
    digest = hashlib.sha256(data).hexdigest()
    print(f"wrote {DST} mode={mode} bytes={len(data)} sha256={digest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
