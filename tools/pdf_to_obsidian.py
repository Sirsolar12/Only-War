#!/usr/bin/env python3
"""
Конвертер русской «Базовой книги правил Only War» (PDF) в хранилище Obsidian.

Особенности исходного PDF: каждая физическая страница — это лист 4×4,
на котором уменьшенными Form XObject'ами размещены 16 «настоящих» страниц
книги. Поэтому сначала лист «разрезается» на отдельные страницы, затем
по каждой странице извлекается текст с учётом двух колонок, врезок
(sidebar), таблиц, буквиц, заголовков и курсива/полужирного.

Использование:
    pip install pymupdf
    python3 tools/pdf_to_obsidian.py \
        "Only_War_Core_Rulebook_Rus (5) (1) (1).pdf" "Only War — Книга правил"
"""
from __future__ import annotations

import re
import shutil
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import pymupdf

# --------------------------------------------------------------------------
# 1. Разрезание листов 4×4 на отдельные страницы
# --------------------------------------------------------------------------

CM_RE = re.compile(r"([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm\s*/(\w+) Do")


def flatten(src_path: str) -> pymupdf.Document:
    src = pymupdf.open(src_path)
    out = pymupdf.open()
    for pn, page in enumerate(src):
        height = page.rect.height
        forms = {name: bbox for (_x, name, inv, bbox) in page.get_xobjects() if inv == 0}
        for cx in page.get_contents():
            m = CM_RE.search(src.xref_stream(cx).decode("latin1"))
            if not m:
                continue
            sc, _, e, f, name = m.groups()
            sc, e, f = float(sc), float(e), float(f)
            bb = pymupdf.Rect(forms[name])
            w, h = bb.width * sc, bb.height * sc
            clip = pymupdf.Rect(e, height - f - h, e + w, height - f)
            np_ = out.new_page(width=bb.width, height=bb.height)
            np_.show_pdf_page(np_.rect, src, pn, clip=clip)
    return out


# --------------------------------------------------------------------------
# 2. Чистка текста
# --------------------------------------------------------------------------

MOJIBAKE_RE = re.compile(r"[\u00c0-\u00ff]{3,}")
MOJIBAKE_RUN = re.compile(r"[\u00a8\u00b8\u00b9\u00c0-\u00ff]+")


def _cp1251(m: re.Match) -> str:
    try:
        return m.group(0).encode("latin1").decode("cp1251")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return m.group(0)


def fix_text(s: str) -> str:
    # «ѐ» (U+0450) в этом PDF используется вместо «ё»
    s = s.replace("ѐ", "ё").replace("Ѐ", "Ё")
    # cp1251, прочитанный как latin-1 (подписи на картах, заголовки в «Братьях по оружию»)
    if MOJIBAKE_RE.search(s):
        s = MOJIBAKE_RUN.sub(_cp1251, s)
    s = s.replace("\u00ad", "").replace("\t", " ").replace("\u00a0", " ")
    return s


# --------------------------------------------------------------------------
# 3. Модель элементов
# --------------------------------------------------------------------------

HEADING_FONTS = ("CyrillicGoth", "GothicRus", "NewCyrillicGoth")


@dataclass
class Span:
    text: str
    bold: bool = False
    italic: bool = False


@dataclass
class Item:
    kind: str  # heading | para | table | dropcap
    bbox: tuple
    page: int
    spans: list = field(default_factory=list)  # для para: список строк (list[Span])
    level: int = 0
    text: str = ""
    sidebar: bool = False
    col: str = "L"  # L | R | F
    table_md: str = ""
    statblock: bool = False


def span_style(s: dict) -> tuple[bool, bool]:
    font = s["font"]
    bold = "Bold" in font or bool(s["flags"] & 16)
    italic = "Italic" in font or "Oblique" in font or bool(s["flags"] & 2)
    return bold, italic


CHAR_LABELS = {"ББ", "ДБ", "Сил", "Вын", "Лов", "Инт", "Вос", "СВ", "Тов"}
STAT_RE = re.compile(r"^(Количество ран|Скорость|Общий БВ|Броня|Размер|Маневренность|Прочность|Орудия|"
                     r"Экипаж|Вместимость|Пси-рейтинг|Особенности|Таланты|Умения|Снаряжение|Оружие|Дальность)\b")


def heading_level(size: float) -> int:
    if size >= 19:
        return 2
    if size >= 13:
        return 3
    if size >= 10:
        return 4
    return 5


def is_heading_span(s: dict) -> bool:
    return s["font"].startswith(HEADING_FONTS)


# --------------------------------------------------------------------------
# 4. Извлечение элементов одной страницы
# --------------------------------------------------------------------------


def cell_text(c) -> str:
    if c is None:
        return ""
    c = fix_text(str(c))
    c = re.sub(r"-\n(?=[а-яё])", "", c)
    c = re.sub(r"\s*\n\s*", " ", c).strip()
    return c.replace("|", "\\|")


def fix_stat_value(v: str) -> str:
    # «5/34» — сверхъестественная характеристика: надстрочный бонус + значение
    m = re.fullmatch(r"(\d+)/(\d+)", v)
    return f"{m.group(2)} ({m.group(1)})" if m else v


def statblock_md(rows: list[list]) -> str | None:
    """Блок статистики NPC/противника, найденный find_tables как таблица."""
    cells = [[cell_text(c) for c in r] for r in rows]
    for k, r in enumerate(cells):
        toks = " ".join(c for c in r if c).split()
        if len(toks) >= 6 and all(t in CHAR_LABELS for t in toks) and k + 1 < len(cells):
            vals = " ".join(c for c in cells[k + 1] if c).split()
            if len(vals) != len(toks):
                return None
            out = []
            for pre in cells[:k]:
                t = " ".join(c for c in pre if c).strip()
                if t:
                    out.append(f"**{t}**")
                    out.append("")
            out.append("| " + " | ".join(toks) + " |")
            out.append("|" + "---|" * len(toks))
            out.append("| " + " | ".join(fix_stat_value(v) for v in vals) + " |")
            extra = []
            for post in cells[k + 2:]:
                for c in post:
                    if c:
                        m = re.match(r"^([^:]{2,40}):\s*(.*)$", c)
                        if m:
                            extra.append(f"- **{m.group(1)}:** {m.group(2)}")
                        elif re.match(r"^(Скорость)\s+(.*)$", c):
                            mm = re.match(r"^(Скорость)\s+(.*)$", c)
                            extra.append(f"- **{mm.group(1)}:** {mm.group(2)}")
                        elif extra:
                            extra[-1] += " " + c
                        else:
                            extra.append(f"- {c}")
            if extra:
                out.append("")
                out.extend(extra)
            return "\n".join(out)
    return None


def table_to_md(rows: list[list]) -> tuple[str, str]:
    """Возвращает (заголовок таблицы, markdown)."""
    rows = [[cell_text(c) for c in r] for r in rows]
    rows = [r for r in rows if any(r)]
    title = ""
    if rows:
        nonempty = [c for c in rows[0] if c]
        if len(nonempty) == 1 and nonempty[0].startswith("Таблица"):
            title = nonempty[0]
            rows = rows[1:]
    if not rows:
        return title, ""
    # объединяем строки-продолжения (пустая первая ячейка => перенос текста)
    merged: list[list[str]] = []
    for r in rows:
        if merged and not r[0] and len(merged) > 1 and sum(1 for c in r if c) <= max(1, len(r) // 2):
            prev = merged[-1]
            for i, c in enumerate(r):
                if c:
                    prev[i] = (prev[i] + " " + c).strip() if prev[i] else c
            continue
        merged.append(list(r))
    ncol = max(len(r) for r in merged)
    # убираем полностью пустые колонки
    keep = [i for i in range(ncol) if any(i < len(r) and r[i] for r in merged)]
    merged = [[(r[i] if i < len(r) else "") for i in keep] for r in merged]
    head = merged[0]
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    for r in merged[1:]:
        lines.append("| " + " | ".join(r) + " |")
    return title, "\n".join(lines)


def line_text(ln) -> str:
    return fix_text("".join(s["text"] for s in ln["spans"]))


def line_bold(ln) -> bool:
    sp = [s for s in ln["spans"] if s["text"].strip()]
    return bool(sp) and all(span_style(s)[0] for s in sp)


def join_cell(parts: list[str]) -> str:
    out = ""
    for p in parts:
        p = fix_text(p).strip()
        if not p:
            continue
        if out.endswith("-") and not out.endswith(" -") and p[:1].islower():
            out = out[:-1] + p
        else:
            out = (out + " " + p).strip()
    return out.replace("|", "\\|")


def text_tables(d: dict, tab_rects: list, mid: float):
    """Таблицы, набранные табуляцией: «Таблица N-M» + полужирные заголовки колонок."""
    blocks = [b for b in d["blocks"] if b["type"] == 0]
    for bi, b in enumerate(blocks):
        lines = [ln for ln in b["lines"] if line_text(ln).strip()]
        if not lines or not re.match(r"\s*Таблица\s+\d+[-–]\d+", line_text(lines[0])):
            continue
        title_ln = lines[0]
        trect = pymupdf.Rect(title_ln["bbox"])
        # уже есть найденная таблица прямо под заголовком?
        if any(-40 <= tr.y0 - trect.y1 < 30 and tr.x0 < trect.x1 and tr.x1 > trect.x0 for tr in tab_rects):
            continue
        # заголовок может быть многострочным (обычно — одна строка)
        title_parts = [line_text(title_ln)]
        # заголовки колонок — полужирные строки сразу под названием (в любом блоке)
        hdr = [ln for bb in blocks for ln in bb["lines"]
               if ln is not title_ln and line_text(ln).strip() and line_bold(ln)
               and -3 <= ln["bbox"][1] - trect.y1 < 14 and ln["bbox"][0] >= trect.x0 - 12]
        xs: list[float] = []
        for ln in sorted(hdr, key=lambda l_: l_["bbox"][0]):
            x = ln["bbox"][0]
            if not xs or x - xs[-1] > 8:
                xs.append(x)
        if len(xs) < 2:
            continue
        left = min(xs[0], trect.x0) - 9
        in_left_col = trect.x0 < mid and max([trect.x1] + [ln["bbox"][2] for ln in hdr]) < mid + 8
        right = None if in_left_col else 10_000  # None — решим по первой строке таблицы
        if trect.x0 >= mid - 8:
            left = max(left, mid - 8)

        def col_index(x):
            k = 0
            for i, cx in enumerate(xs):
                if x + 7 >= cx:
                    k = i
            return k

        headers = [[] for _ in xs]
        for ln in sorted(hdr, key=lambda l_: (l_["bbox"][1], l_["bbox"][0])):
            headers[col_index(ln["bbox"][0])].append(line_text(ln))
        used = {id(title_ln)} | {id(ln) for ln in hdr}
        r = pymupdf.Rect(trect)
        for ln in hdr:
            r |= pymupdf.Rect(ln["bbox"])

        rows: list[list[list[str]]] = []
        last_y = max(ln["bbox"][3] for ln in hdr)
        # строки: оставшиеся строки этого блока и последующие блоки
        cand_blocks = [(b, [ln for ln in lines if id(ln) not in used])] + \
                      [(bb, [ln for ln in bb["lines"] if line_text(ln).strip()]) for bb in blocks[bi + 1:]]
        stop = False
        for bb, blines in cand_blocks:
            if stop:
                break
            if not blines:
                continue
            prev_col = None
            new_block = True
            blines = [l_ for l_ in blines if id(l_) not in used]
            if not blines:
                continue
            for ln in sorted(blines, key=lambda l_: (round(l_["bbox"][1]), l_["bbox"][0])):
                x0, y0, x1, _ = ln["bbox"]
                t = line_text(ln)
                if right is None:
                    if x0 >= mid - 8:
                        continue
                    bx1 = max(l_["bbox"][2] for l_ in blines if l_["bbox"][0] < mid - 8)
                    right = 10_000 if bx1 > mid + 8 else mid + 8
                if not (left <= x0 and x1 <= right):
                    if x1 <= left or x0 >= right:
                        continue  # другая колонка страницы
                    stop = True
                    break
                if y0 - last_y > 26 or y0 < trect.y0:
                    stop = True
                    break
                first = next((s for s in ln["spans"] if s["text"].strip()), ln["spans"][0])
                if is_heading_span(first) or re.match(r"\s*Таблица\s+\d", t):
                    stop = True
                    break
                ci = col_index(x0)
                # строка из первой колонки, «залезающая» во вторую — это уже обычный абзац
                if ci == 0 and x1 > xs[1] + 6 and len(xs) > 1:
                    stop = True
                    break
                if new_block or not rows or (ci == 0 and prev_col not in (None, 0) and rows[-1][0]):
                    rows.append([[] for _ in xs])
                    new_block = False
                rows[-1][ci].append(t)
                prev_col = ci
                used.add(id(ln))
                r |= pymupdf.Rect(ln["bbox"])
                last_y = max(last_y, ln["bbox"][3])
        # строки-продолжения (пустая первая колонка) приклеиваем к предыдущей
        merged = []
        for row in rows:
            if merged and not any(p.strip() for p in row[0]):
                for i, parts in enumerate(row):
                    merged[-1][i].extend(parts)
            else:
                merged.append(row)
        if len(merged) < 2:
            continue
        head = [join_cell(h) for h in headers]
        md = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
        for row in merged:
            md.append("| " + " | ".join(join_cell(c) for c in row) + " |")
        title = join_cell(title_parts).replace("\\|", "|")
        yield title, "\n".join(md), r, used


def page_items(page: pymupdf.Page, pno: int) -> list[Item]:
    width = page.rect.width
    mid = width / 2
    items: list[Item] = []

    # --- таблицы
    tables = []
    try:
        for t in page.find_tables().tables:
            if t.row_count < 2 or t.col_count < 2:
                continue
            tables.append(t)
    except Exception:  # noqa: BLE001
        pass
    tab_rects = []
    tab_rows = []
    d = page.get_text("dict", flags=pymupdf.TEXT_PRESERVE_WHITESPACE)
    all_lines = [ln for b in d["blocks"] if b["type"] == 0 for ln in b["lines"]]
    for t in tables:
        r = pymupdf.Rect(t.bbox)
        rows = t.extract()
        # внешняя строка заголовков (полужирный текст прямо над таблицей)
        try:
            xs = sorted({round(c[0], 1) for c in t.cells if c})
        except Exception:  # noqa: BLE001
            xs = []
        hdr_lines = []
        top = r.y0
        while True:
            cand = [ln for ln in all_lines
                    if top - 16 <= ln["bbox"][3] <= top + 2 and ln["bbox"][0] >= r.x0 - 12 and ln["bbox"][2] <= r.x1 + 12
                    and ln not in hdr_lines]
            cand = [ln for ln in cand if line_text(ln).strip()]
            if not cand:
                break
            cand = [ln for ln in cand
                    if not line_text(ln).strip().startswith("Таблица")]
            if not cand:
                break
            if not all(all(span_style(s_)[0] for s_ in ln["spans"] if s_["text"].strip()) for ln in cand):
                break
            hdr_lines.extend(cand)
            top = min(ln["bbox"][1] for ln in cand)
        # заголовок, слипшийся с первой строкой таблицы («Заголовок\nзначение»)
        if rows and not hdr_lines:
            y0r, y1r = t.rows[0].bbox[1], t.rows[0].bbox[3]
            bold_txt = {line_text(ln).strip() for ln in all_lines
                        if y0r - 5 <= ln["bbox"][1] <= y1r and r.x0 - 2 <= ln["bbox"][0] <= r.x1
                        and all(span_style(s_)[0] for s_ in ln["spans"] if s_["text"].strip())}
            r0 = rows[0]
            if all(c and "\n" in c and c.split("\n")[0].strip() in bold_txt for c in r0 if c) and any(r0):
                rows = [[(c.split("\n", 1)[0] if c else "") for c in r0],
                        [(c.split("\n", 1)[1] if c and "\n" in c else "") for c in r0]] + rows[1:]
        if hdr_lines and xs and rows:
            ncol = len(rows[0])
            hdr = [""] * ncol
            for ln in sorted(hdr_lines, key=lambda l_: (l_["bbox"][1], l_["bbox"][0])):
                cx = ln["bbox"][0] + 2
                ci = max([k for k, x in enumerate(xs) if x <= cx + 4] or [0])
                ci = min(ci, ncol - 1)
                hdr[ci] = (hdr[ci] + " " + line_text(ln).strip()).strip()
            rows = [hdr] + rows
            for ln in hdr_lines:
                r |= pymupdf.Rect(ln["bbox"])
        tab_rects.append(r)
        tab_rows.append(rows)

    def col_of(b):
        x0, _, x1, _ = b
        if x0 >= mid - 8:
            return "R"
        if x1 <= mid + 8:
            return "L"
        return "F"

    for rows, r in zip(tab_rows, tab_rects):
        sb = statblock_md(rows)
        if sb:
            it = Item("table", tuple(r), pno, table_md=sb)
            it.col = col_of(r)
            it.statblock = True
            items.append(it)
            continue
        title, md = table_to_md(rows)
        if not md:
            continue
        it = Item("table", tuple(r), pno, table_md=md, text=title)
        it.col = col_of(r)
        items.append(it)

    # --- «текстовые» таблицы без линеек, которые не нашёл find_tables
    consumed: set[int] = set()
    for title, md, r, used in text_tables(d, tab_rects, mid):
        it = Item("table", tuple(r), pno, table_md=md, text=title)
        it.col = col_of(r)
        items.append(it)
        consumed |= used

    # --- текстовые блоки
    pending_labels = []
    for b in d["blocks"]:
        if b["type"] != 0:
            continue
        lines = []
        for ln in b["lines"]:
            lrect = pymupdf.Rect(ln["bbox"])
            if id(ln) in consumed:
                continue
            if any(abs(lrect & tr) > 0.5 * abs(lrect) for tr in tab_rects if abs(lrect) > 0):
                continue
            spans = [s for s in ln["spans"] if s["text"]]
            if not spans or not "".join(s["text"] for s in spans).strip():
                continue
            lines.append((ln, spans))
        if not lines:
            continue
        bbox = pymupdf.Rect()
        for ln, _ in lines:
            bbox |= pymupdf.Rect(ln["bbox"])
        first = next(s for s in lines[0][1] if s["text"].strip())
        alltext = "".join(s["text"] for _, sp in lines for s in sp).strip()

        # буквица
        if first["size"] >= 24 and is_heading_span(first) and all(
                len("".join(s["text"] for s in sp).strip().lstrip("«\"„")) <= 1 for _, sp in lines):
            for ln, sp in lines:
                lb = pymupdf.Rect(ln["bbox"])
                it = Item("dropcap", tuple(lb), pno, text=fix_text("".join(s["text"] for s in sp).strip()))
                it.col = col_of(lb)
                items.append(it)
            continue

        # профиль характеристик в блоке статистики (ББ ДБ Сил ...)
        ltexts = [fix_text("".join(s["text"] for s in sp)).strip() for _, sp in lines]
        if len(ltexts) >= 5 and all(t in CHAR_LABELS for t in ltexts):
            pending_labels = [(t, (pymupdf.Rect(ln["bbox"]).x0 + pymupdf.Rect(ln["bbox"]).x1) / 2,
                               pymupdf.Rect(ln["bbox"])) for t, (ln, _) in zip(ltexts, lines)]
            continue
        if pending_labels and all(re.fullmatch(r"[\d\-–—()+ ]+|", t) for t in ltexts):
            vals = {lab: "" for lab, _, _ in pending_labels}
            for t, (ln, _) in zip(ltexts, lines):
                r = pymupdf.Rect(ln["bbox"])
                cx = (r.x0 + r.x1) / 2
                lab = min(pending_labels, key=lambda L: abs(L[1] - cx))[0]
                vals[lab] = (vals[lab] + " " + t).strip()
            labs = [lab for lab, _, _ in pending_labels]
            md = "| " + " | ".join(labs) + " |\n|" + "---|" * len(labs) + "\n| " + \
                 " | ".join(fix_stat_value(vals[lab].replace(" ", "")) if vals[lab] else "–" for lab in labs) + " |"
            r = pymupdf.Rect(pending_labels[0][2]) | bbox
            for _, _, lr in pending_labels:
                r |= lr
            it = Item("table", tuple(r), pno, table_md=md)
            it.col = col_of(r)
            it.statblock = True
            items.append(it)
            pending_labels = []
            continue

        # подписи в блоках статистики, набранные готическим шрифтом
        if (is_heading_span(first) and first["size"] < 10.5
                and (STAT_RE.match(alltext) or re.fullmatch(r"[\d\-–—/ ]+", alltext))):
            row = [Span(fix_text(" ".join("".join(s["text"] for s in sp).strip() for _, sp in lines)), True, False)]
            it = Item("para", tuple(bbox), pno, spans=[row])
            it.col = col_of(bbox)
            items.append(it)
            continue

        # номера страниц / мусор
        if re.fullmatch(r"\d{1,3}", alltext) and (bbox.y0 > page.rect.height - 60 or bbox.y1 < 40):
            continue

        is_table_title = bool(re.match(r"\s*Таблица\s+\d+[-–]\d+", fix_text(alltext)))
        if is_table_title and is_heading_span(first):
            row = [Span(fix_text(" ".join(line_text(ln).strip() for ln, _ in lines[:1])), True, False)]
            it = Item("para", tuple(pymupdf.Rect(lines[0][0]["bbox"])), pno, spans=[row])
            it.col = col_of(pymupdf.Rect(lines[0][0]["bbox"]))
            items.append(it)
            lines = lines[1:]
            if not lines:
                continue
            bbox = pymupdf.Rect()
            for ln, _ in lines:
                bbox |= pymupdf.Rect(ln["bbox"])
            first = next(s for s in lines[0][1] if s["text"].strip())
        if is_heading_span(first) and first["size"] >= 7.5:
            # заголовок (возможно, многострочный); если блок содержит и
            # заголовок, и обычный текст — разделяем
            head_lines, body_lines = [], []
            for ln, sp in lines:
                f0 = next((s for s in sp if s["text"].strip()), sp[0])
                (head_lines if (is_heading_span(f0) and not body_lines) else body_lines).append((ln, sp))
            htxt = " ".join("".join(s["text"] for s in sp).strip() for _, sp in head_lines)
            hb = pymupdf.Rect()
            for ln, _ in head_lines:
                hb |= pymupdf.Rect(ln["bbox"])
            it = Item("heading", tuple(hb), pno, text=fix_text(re.sub(r"\s+", " ", htxt)).strip(),
                      level=heading_level(first["size"]))
            it.col = col_of(hb)
            items.append(it)
            lines = body_lines
            if not lines:
                continue
            bbox = pymupdf.Rect()
            for ln, _ in lines:
                bbox |= pymupdf.Rect(ln["bbox"])

        para_lines = []
        for ln, sp in lines:
            row = []
            for s in sp:
                bold, italic = span_style(s)
                row.append(Span(fix_text(s["text"]), bold, italic))
            para_lines.append(row)
        it = Item("para", tuple(bbox), pno, spans=para_lines)
        it.col = col_of(bbox)
        items.append(it)

    # --- врезки: блоки с отступом от поля колонки
    margins = {}
    for c in ("L", "R"):
        xs = Counter(round(i.bbox[0]) for i in items if i.col == c and i.kind == "para")
        if xs:
            margins[c] = xs.most_common(1)[0][0]
    if "L" in margins and "R" not in margins:
        margins["R"] = margins["L"] + 287
    if "R" in margins and "L" not in margins:
        margins["L"] = margins["R"] - 287
    for it in items:
        if it.col in margins and it.kind in ("para", "heading", "table"):
            ind = it.bbox[0] - margins[it.col]
            if 4.5 <= ind <= 14.5 and it.kind != "table" and not (it.kind == "heading" and it.level <= 2):
                it.sidebar = True
            elif it.kind == "table" and ind > 4.5:
                it.sidebar = None  # таблица внутри колонки — решим по соседям

    # --- порядок чтения: полосы между элементами на всю ширину
    def ykey(i):
        return (round(i.bbox[1], 1), i.bbox[0])

    full = sorted([i for i in items if i.col == "F"], key=ykey)
    cols = [i for i in items if i.col != "F"]
    ordered: list[Item] = []
    prev_y = -1e9
    for fi in full + [None]:
        y = fi.bbox[1] if fi else 1e9
        band = [i for i in cols if prev_y - 2 <= (i.bbox[1] + i.bbox[3]) / 2 < y + 2 and i not in ordered]
        for c in ("L", "R"):
            ordered.extend(sorted([i for i in band if i.col == c], key=ykey))
        if fi:
            ordered.append(fi)
            prev_y = fi.bbox[3]
    # всё, что не попало (на всякий случай)
    for i in cols:
        if i not in ordered:
            ordered.append(i)

    # буквицы -> прикрепляем к ближайшему абзацу справа
    result = []
    for it in ordered:
        if it.kind == "dropcap":
            cands = [p for p in ordered if p.kind == "para" and p.col == it.col
                     and p.bbox[0] >= it.bbox[0] - 2 and -12 < p.bbox[1] - it.bbox[1] < 25]
            if not cands:
                cands = [p for p in ordered if p.kind == "para" and p.bbox[1] >= it.bbox[1] - 25
                         and p.bbox[0] > it.bbox[0]]
            if cands:
                tgt = min(cands, key=lambda p: abs(p.bbox[1] - it.bbox[1]))
                tgt.spans[0].insert(0, Span(it.text))
            continue
        result.append(it)

    # таблицы с неопределённой принадлежностью к врезке
    for k, it in enumerate(result):
        if it.kind == "table" and it.sidebar is None:
            nb = [result[j].sidebar for j in (k - 1, k + 1) if 0 <= j < len(result) and result[j].kind != "table"]
            it.sidebar = bool(nb) and all(nb)
        it.sidebar = bool(it.sidebar)
    return result


# --------------------------------------------------------------------------
# 5. Сборка абзацев в Markdown
# --------------------------------------------------------------------------

HYPHEN_WORDS: set[str] = set()
WORD_RE = re.compile(r"[А-Яа-яЁёA-Za-z]+-[А-Яа-яЁёA-Za-z]+")


def collect_hyphen_words(all_items: list[Item]):
    for it in all_items:
        if it.kind != "para":
            continue
        for row in it.spans:
            t = "".join(s.text for s in row)
            for w in WORD_RE.findall(t.rstrip().rstrip("-")):
                HYPHEN_WORDS.add(w.lower())


def join_lines(rows: list[list[Span]]) -> list[Span]:
    out: list[Span] = []
    for k, row in enumerate(rows):
        row = [Span(s.text, s.bold, s.italic) for s in row]
        if k + 1 < len(rows):
            # обработка переноса в конце строки
            last = row[-1]
            stripped = last.text.rstrip()
            nxt = "".join(s.text for s in rows[k + 1]).lstrip()
            if stripped.endswith("-") and not stripped.endswith(" -") and nxt[:1].islower():
                left = re.search(r"([А-Яа-яЁёA-Za-z]+)-$", stripped)
                right = re.match(r"[А-Яа-яЁёA-Za-z]+", nxt)
                keep = False
                if left and right:
                    cand = (left.group(1) + "-" + right.group(0)).lower()
                    keep = cand in HYPHEN_WORDS
                last.text = stripped if keep else stripped[:-1]
                last.text += "\u0000"  # маркер «без пробела»
            else:
                last.text = stripped + " "
        out.extend(row)
    # склеиваем и убираем маркеры
    res: list[Span] = []
    for s in out:
        if res and res[-1].bold == s.bold and res[-1].italic == s.italic:
            res[-1].text += s.text
        else:
            res.append(s)
    for s in res:
        s.text = s.text.replace("\u0000", "")
    # маркер мог оказаться на границе стилей
    return res


def render_spans(spans: list[Span]) -> str:
    parts = []
    for s in spans:
        t = s.text
        if not t.strip():
            parts.append(t)
            continue
        lead = t[: len(t) - len(t.lstrip())]
        trail = t[len(t.rstrip()):]
        core = t.strip()
        core = escape_md(core)
        if s.bold and s.italic:
            core = f"***{core}***"
        elif s.bold:
            core = f"**{core}**"
        elif s.italic:
            core = f"*{core}*"
        parts.append(lead + core + trail)
    txt = "".join(parts)
    txt = re.sub(r"[ \u2002\u2003]+", " ", txt).strip()
    # слипшиеся маркеры: "*а**б*" -> "*аб*"
    txt = txt.replace("****", "").replace("**  **", " ")
    return txt


def escape_md(t: str) -> str:
    t = t.replace("*", "\\*").replace("_", "\\_")
    t = re.sub(r"^(#+)", r"\\\1", t)
    t = t.replace("[[", "\\[\\[")
    return t


def para_text(it: Item) -> str:
    spans = join_lines(it.spans)
    txt = render_spans(spans)
    txt = re.sub(r"^[●•]\s*", "- ", txt)
    txt = re.sub(r"^(\*+)[●•]\s*", r"- \1", txt)
    return txt


TERMINAL = tuple(".!?:;»)…\"”*")


# --------------------------------------------------------------------------
# 6. Структура книги
# --------------------------------------------------------------------------

# (первая страница, имя папки, заголовок главы) — индексы страниц «разрезанного» PDF
CHAPTERS = [
    (6, "00 Предисловие", "Предисловие"),
    (25, "01 Игровой процесс", "Глава I. Игровой процесс"),
    (36, "02 Создание полка", "Глава II. Создание полка"),
    (68, "03 Создание персонажа", "Глава III. Создание персонажа"),
    (106, "04 Умения", "Глава IV. Умения"),
    (130, "05 Таланты и особенности", "Глава V. Таланты и особенности"),
    (156, "06 Арсенал", "Глава VI. Арсенал"),
    (217, "07 Психосилы", "Глава VII. Психосилы"),
    (234, "08 Бой", "Глава VIII. Бой"),
    (276, "09 Мастер", "Глава IX. Мастер"),
    (304, "10 Всегалактическая война", "Глава X. Всегалактическая война"),
    (334, "11 Противники и NPC", "Глава XI. Противники и NPC"),
    (360, "12 Смерть дикарям", "Глава XII. Смерть дикарям (приключение)"),
    (377, "13 Старые вояки", "Глава XIII. Старые вояки (приключение)"),
    (397, "14 Часто задаваемые вопросы", "Часто задаваемые вопросы"),
    (398, "15 Примечания", "Примечания"),
    (399, None, None),  # листы персонажа/отделения — формы, не конвертируются
]

# страницы без полезного текста: обложки, оглавление, англ. заставки глав, карты
SKIP_PAGES = {0, 1, 2, 3, 4, 5, 24, 35, 67, 105, 129, 155, 216, 233, 275, 303, 310, 320, 321, 333, 359, 376}

# --------------------------------------------------------------------------
# 7. Дополнения (Дополнения.pdf): три книги в одном файле
# --------------------------------------------------------------------------

ADDITIONS_ROOT = "Only War — Дополнения"

ADDITIONS = [
    dict(
        name="Молот Императора",
        book="Only War: Молот Императора (Hammer of the Emperor)",
        offset=0,
        skip={0, 1, 2, 3},
        chapters=[
            (4, "00 Вступление", "Вступление"),
            (6, "01 Герои Империума", "Глава I. Герои Империума"),
            (49, "02 Полевая тренировка", "Глава II. Полевая тренировка"),
            (83, "03 Правила войны", "Глава III. Правила войны"),
            (130, "04 Примечания", "Примечания"),
            (132, None, None),
        ],
        split={
            ("03 Правила войны", "Новые таланты"): (4, "Таланты", "талант"),
            ("03 Правила войны", "Новые приказы"): (4, "Приказы", "приказ"),
        },
    ),
    dict(
        name="Щит Человечества",
        book="Only War: Щит Человечества (Shield of Humanity)",
        offset=132,
        skip={132, 133, 134},
        chapters=[
            (135, "00 Вступление", "Вступление"),
            (143, "01 Защитники Империума", "Глава I. Защитники Империума"),
            (166, "02 Подготовка специалистов", "Глава II. Подготовка специалистов"),
            (210, "03 Пламя битвы", "Глава III. Пламя битвы"),
            (257, "04 Примечания", "Примечания"),
            (258, None, None),
        ],
        split={
            ("03 Пламя битвы", "Новые таланты"): (4, "Таланты", "талант"),
            ("03 Пламя битвы", "Новые приказы"): (4, "Приказы", "приказ"),
            ("03 Пламя битвы", "Новая техника Имперской Гвардии"): (4, "Боевая техника", "техника"),
        },
    ),
    dict(
        name="Братья по оружию",
        book="Only War: Братья по оружию (Книга приписанного специалиста II)",
        offset=258,
        skip={258, 259, 260, 261, 263, 299, 315, 391},
        chapters=[
            (262, "00 Вступление", "Вступление"),
            (264, "01 Воины Империума", "Глава I. Воины Империума"),
            (300, "02 Псайкана Милитарум", "Глава II. Псайкана Милитарум"),
            (316, "03 Жизнь гвардейца", "Глава III. Жизнь гвардейца"),
            (392, "04 Аэронавтика Империалис", "Глава IV. Аэронавтика Империалис"),
            (430, "05 Примечания", "Примечания"),
            (431, None, None),
        ],
        split={
            ("02 Псайкана Милитарум", "Психические таланты"): (4, "Таланты", "талант"),
            ("02 Псайкана Милитарум", "Новые психосилы Биомантии"): (4, "Психосилы", "психосила"),
            ("02 Псайкана Милитарум", "Новые психосилы Пиромантии"): (4, "Психосилы", "психосила"),
            ("02 Псайкана Милитарум", "Новые психосилы Прорицаний"): (4, "Психосилы", "психосила"),
            ("02 Псайкана Милитарум", "Новые психосилы Телекинеза"): (4, "Психосилы", "психосила"),
            ("02 Псайкана Милитарум", "Новые психосилы Телепатии"): (4, "Психосилы", "психосила"),
            ("02 Псайкана Милитарум", "Эсхатология"): (4, "Психосилы", "психосила"),
            ("03 Жизнь гвардейца", "Укрепления Имперской Гвардии"): (4, "Укрепления", "укрепление"),
            ("04 Аэронавтика Империалис", "Авиация Империума и Северова домината"): (4, "Самолёты", "техника"),
            ("04 Аэронавтика Империалис", "Авиация орков"): (4, "Самолёты", "техника"),
            ("04 Аэронавтика Империалис", "Авиация Хаоса"): (4, "Самолёты", "техника"),
        },
    ),
]


def extract_pages(doc, skip: set, limit: int):
    import os
    import pickle

    cache = os.environ.get("OW_CACHE")  # для отладки: кэш извлечённых элементов
    if cache and os.path.exists(cache):
        return pickle.load(open(cache, "rb"))
    n = doc.page_count
    pages_items: dict[int, list[Item]] = {}
    for i in range(min(n, limit)):
        if i in skip:
            continue
        pages_items[i] = page_items(doc[i], i)
        print(f"\rстраница {i + 1}/{n}", end="", file=sys.stderr)
    print(file=sys.stderr)
    if cache:
        pickle.dump(pages_items, open(cache, "wb"))
    return pages_items


def auto_skip(doc, limit: int) -> set:
    """Страницы почти без русского текста: обложки, английские заставки глав."""
    skip = set()
    for i in range(min(doc.page_count, limit)):
        txt = fix_text(doc[i].get_text())
        if len(re.findall(r"[а-яА-ЯёЁ]", txt)) < 20:
            skip.add(i)
    return skip


def chapters_from(cfg_chapters, pages_items):
    chapters = []
    for k, (start, folder, title) in enumerate(cfg_chapters):
        if folder is None:
            continue
        end = cfg_chapters[k + 1][0]
        items = [it for i in range(start, end) if i in pages_items for it in pages_items[i]]
        chapters.append((folder, title, start, end, items))
    return chapters


def main(src: str, out_dir: str):
    import obsidian_writer as W

    doc = flatten(src)
    out = Path(out_dir)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    if Path(src).name.startswith("Дополнения"):
        skip = auto_skip(doc, doc.page_count)
        for b in ADDITIONS:
            skip |= b["skip"]
        pages_items = extract_pages(doc, skip, doc.page_count)
        collect_hyphen_words([it for i in sorted(pages_items) for it in pages_items[i]])
        books = []
        for b in ADDITIONS:
            root = f"{b['name']} — Оглавление"
            W.configure(book=b["book"], root_note=root, root_label=b["name"],
                        tables_note=f"Указатель таблиц — {b['name']}", prefix=f"{b['name']}/",
                        page_offset=b["offset"], tag="only-war/" + b["name"].replace(" ", "-").lower(),
                        split=b["split"],
                        intro=(f"Русский перевод дополнения **{b['book'].split(': ', 1)[1]}** для Only War, "
                               "разобранный на заметки Obsidian. Номера страниц в свойстве `source` "
                               "соответствуют страницам этой книги."))
            W.write_vault(out, chapters_from(b["chapters"], pages_items), para_text)
            books.append((b, root))
        lines = ["---", f'title: "{ADDITIONS_ROOT}"', "tags:", "  - only-war", "  - only-war/оглавление", "---", "",
                 f"# {ADDITIONS_ROOT}", "",
                 "Дополнения к Only War из файла «Дополнения.pdf», разобранные на заметки Obsidian.", ""]
        for b, root in books:
            lines.append(f"- [[{b['name']}/{root}|{b['name']}]] — {b['book'].split(': ', 1)[1]}")
        lines.append("")
        (out / f"{ADDITIONS_ROOT}.md").write_text("\n".join(lines), encoding="utf-8")
        return

    # основная книга правил
    skip = auto_skip(doc, 399) | SKIP_PAGES
    pages_items = extract_pages(doc, skip, 399)
    collect_hyphen_words([it for i in sorted(pages_items) for it in pages_items[i]])
    W.write_vault(out, chapters_from(CHAPTERS, pages_items), para_text)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).parent))
    main(sys.argv[1], sys.argv[2])
