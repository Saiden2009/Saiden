#!/usr/bin/env python3
"""Звёздный шпиль: сжимает PNG до палитры, сохраняя полностью прозрачные пиксели прозрачными.

Нужен Pillow. Запускается из tools/icons.cjs; без Pillow иконки просто остаются полноцветными.
Использование: python3 tools/shrink-png.py файл.png [файл.png ...]
"""
import sys

from PIL import Image


def shrink(path):
    im = Image.open(path).convert('RGBA')
    alpha = im.getchannel('A')
    q = im.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    pal = (q.getpalette(rawmode='RGBA') or []) + [0, 0, 0, 0] * 256
    pal = pal[:1024]
    pal[1020:1024] = [0, 0, 0, 0]  # индекс 255 — полная прозрачность
    q.putpalette(pal, rawmode='RGBA')
    q.paste(255, mask=alpha.point(lambda v: 255 if v == 0 else 0))
    q.save(path, optimize=True)


if __name__ == '__main__':
    for f in sys.argv[1:]:
        shrink(f)
