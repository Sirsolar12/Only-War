"""Рендер страницы PDF (после flatten) в PNG для визуальной сверки цитат.

Часть врезок в «Дополнения.pdf» (блоки приказов и улучшений) набрана белым
текстом на тёмной подложке, которая при рендере flatten-страницы не выводится:
на обычном PNG такой блок выглядит пустым. Ключ --dark подкладывает серый фон,
и белый текст становится видимым.

    python3 tools/pdf_render_page.py "Дополнения.pdf" 76 .cache/p76.png --dark
    python3 tools/pdf_render_page.py "Дополнения.pdf" 188 .cache/p188.png --dark --top 420

Индекс — номер flatten-страницы (`tools/pdf_to_obsidian.flatten`). Нужен pymupdf.
"""
import argparse
import sys
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pdf_to_obsidian import flatten  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("index", type=int)
    ap.add_argument("out")
    ap.add_argument("--dpi", type=int, default=200)
    ap.add_argument("--dark", action="store_true", help="серый фон для белого текста")
    ap.add_argument("--top", type=float, default=None, help="обрезать по высоте (pt)")
    a = ap.parse_args()

    page = flatten(a.pdf)[a.index]
    clip = pymupdf.Rect(0, 0, page.rect.width, a.top) if a.top else None
    if not a.dark:
        page.get_pixmap(dpi=a.dpi, clip=clip).save(a.out)
        return
    pix = page.get_pixmap(dpi=a.dpi, alpha=True, clip=clip)
    s, n = pix.samples, pix.width * pix.height
    bg = 60
    out = bytearray(n * 3)
    for i in range(n):
        r, g, b, al = s[4 * i:4 * i + 4]
        out[3 * i] = (r * al + bg * (255 - al)) // 255
        out[3 * i + 1] = (g * al + bg * (255 - al)) // 255
        out[3 * i + 2] = (b * al + bg * (255 - al)) // 255
    pymupdf.Pixmap(pymupdf.csRGB, pix.width, pix.height, bytes(out), False).save(a.out)


if __name__ == "__main__":
    main()
