#!/usr/bin/env python3
"""Generate a labeled multi-country stadium contact sheet (2x3 grid) and SHA-256 art hash log."""
import hashlib
import os
import sys
from PIL import Image, ImageDraw

PROOF_DIR = sys.argv[1] if len(sys.argv) > 1 else os.path.join("monster-world-tour", "proof", "chunk3")
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

THEMES = [
    ("stadium-br-1340x800.png", "BRAZIL (Statue + Rainforest)"),
    ("stadium-us-1340x800.png", "UNITED STATES (Statue + Canyon)"),
    ("stadium-au-1340x800.png", "AUSTRALIA (Opera House + Uluru)"),
    ("stadium-it-1340x800.png", "ITALY (Colosseum + Leaning Tower)"),
    ("stadium-jp-1340x800.png", "JAPAN (Mt. Fuji + Castle)"),
    ("stadium-se-1340x800.png", "SWEDEN (Vasa Ship + Gamla Stan)"),
]


def compress_png_under_limit(img: Image.Image, out_path: str, max_bytes: int = 290_000) -> None:
    img.save(out_path, format="PNG", optimize=True)
    if os.path.getsize(out_path) <= max_bytes:
        return
    quant = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
    quant.save(out_path, format="PNG", optimize=True)


def main() -> None:
    tile_w, tile_h = 480, 286
    cols, rows = 3, 2
    pad = 12
    header_h = 28
    sheet_w = pad * (cols + 1) + tile_w * cols
    sheet_h = pad * (rows + 1) + (tile_h + header_h) * rows

    sheet = Image.new("RGB", (sheet_w, sheet_h), (11, 19, 38))
    draw = ImageDraw.Draw(sheet)

    for idx, (fname, title) in enumerate(THEMES):
        src = os.path.join(PROOF_DIR, fname)
        if not os.path.exists(src):
            raise FileNotFoundError(f"Missing theme screenshot: {src}")
        im = Image.open(src).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        r = idx // cols
        c = idx % cols
        x = pad + c * (tile_w + pad)
        y = pad + r * (tile_h + header_h + pad)
        draw.rectangle([x, y, x + tile_w, y + header_h - 3], fill=(22, 35, 64))
        draw.text((x + 10, y + 7), title, fill=(253, 224, 71))
        sheet.paste(im, (x, y + header_h))

    out_sheet = os.path.join(PROOF_DIR, "contact-sheet-themes.png")
    compress_png_under_limit(sheet, out_sheet, max_bytes=295_000)

    hash_lines = []
    for root_dir in [
        os.path.join(REPO_ROOT, "monster-world-tour", "assets"),
        PROOF_DIR,
    ]:
        for dirpath, _, filenames in sorted(os.walk(root_dir)):
            for fn in sorted(filenames):
                if not fn.endswith((".svg", ".png", ".json")):
                    continue
                fp = os.path.join(dirpath, fn)
                if fn.endswith(".png") and os.path.getsize(fp) > 300_000:
                    im = Image.open(fp)
                    compress_png_under_limit(im, fp, max_bytes=290_000)
                digest = hashlib.sha256(open(fp, "rb").read()).hexdigest()
                rel = os.path.relpath(fp, REPO_ROOT)
                hash_lines.append(f"{digest}  {os.path.getsize(fp):>7d}  {rel}")

    hash_path = os.path.join(PROOF_DIR, "art-hashes.txt")
    with open(hash_path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(hash_lines) + "\n")

    print(f"Contact sheet written: {out_sheet} ({os.path.getsize(out_sheet)} bytes)")
    print(f"Art hashes written: {hash_path} ({len(hash_lines)} files)")


if __name__ == "__main__":
    main()
