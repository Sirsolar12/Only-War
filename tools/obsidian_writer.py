"""
Сборка заметок Obsidian из потока элементов, извлечённых из PDF.
Вызывается из pdf_to_obsidian.py.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

BOOK = "Only War: Базовая книга правил"
ROOT_NOTE = "Only War — Книга правил"
ROOT_LABEL = "Книга правил"
TABLES_NOTE = "Указатель таблиц"
PREFIX = ""  # подпапка книги внутри хранилища (для дополнений)
PAGE_OFFSET = 0
TAG = "only-war"
INTRO = ("Русский перевод базовой книги правил **Only War** (Fantasy Flight Games), "
         "разобранный на заметки Obsidian. Номера страниц в свойстве `source` соответствуют "
         "страницам книги.")


def configure(**kw):
    """Настройка писателя под конкретную книгу."""
    g = globals()
    for k, v in kw.items():
        if k == "split":
            g["SPLIT"] = v
        else:
            g[k.upper()] = v

# Разделы, подразделы которых выносятся в отдельные заметки в подпапке.
# (папка главы, заголовок раздела) -> (уровень дочерних заголовков, имя подпапки, тип для frontmatter)
SPLIT = {
    ("04 Умения", "*"): None,  # умения и так уровня 3
    ("05 Таланты и особенности", "Таланты"): (4, "Таланты", "талант"),
    ("05 Таланты и особенности", "Описание особенностей"): (4, "Особенности", "особенность"),
    ("06 Арсенал", "Особенности оружия"): (4, "Особенности оружия", "особенность-оружия"),
    ("06 Арсенал", "Особенности боевой техники"): (4, "Особенности техники", "особенность-техники"),
    ("07 Психосилы", "Биомантия"): (4, "Биомантия", "психосила"),
    ("07 Психосилы", "Пиромантия"): (4, "Пиромантия", "психосила"),
    ("07 Психосилы", "Прорицание"): (4, "Прорицание", "психосила"),
    ("07 Психосилы", "Телекинез"): (4, "Телекинез", "психосила"),
    ("07 Психосилы", "Телепатия"): (4, "Телепатия", "психосила"),
    ("06 Арсенал", "Боевая техника Имперской Гвардии"): (4, "Боевая техника", "техника"),
    ("08 Бой", "Описания действий"): (4, "Действия", "действие"),
    ("08 Бой", "Боевые условия"): (4, "Боевые условия", "боевое-условие"),
    ("08 Бой", "Состояния персонажей и особый урон"): (4, "Состояния", "состояние"),
    ("11 Противники и NPC", "Хаос"): (4, "Хаос", "противник"),
    ("11 Противники и NPC", "Боевая техника Хаоса"): (4, "Хаос", "противник"),
    ("11 Противники и NPC", "Тёмные эльдары"): (4, "Тёмные эльдары", "противник"),
    ("11 Противники и NPC", "Боевая техника тёмных эльдаров"): (4, "Тёмные эльдары", "противник"),
    ("11 Противники и NPC", "Орки"): (4, "Орки", "противник"),
    ("11 Противники и NPC", "Боевая техника орков"): (4, "Орки", "противник"),
    ("11 Противники и NPC", "NPC"): (4, "NPC", "npc"),
}


@dataclass
class Ev:
    kind: str  # heading | para | table
    text: str = ""
    level: int = 0
    sidebar: bool = False
    page: int = 0
    table_md: str = ""
    open: bool = False  # абзац не закончен (для склейки)


@dataclass
class Note:
    title: str
    level: int
    page_from: int
    folder: str
    chapter_title: str
    body: list = field(default_factory=list)  # list[Ev]
    children: list = field(default_factory=list)
    parent: "Note | None" = None
    path: str = ""  # путь без .md относительно корня хранилища
    kind: str = "раздел"
    page_to: int = 0


TERMINAL_RE = re.compile(r"[.!?:;»)…\"”\]]\**$")


def safe_name(s: str) -> str:
    s = s.replace("*", "").replace("\\", "")
    s = re.sub(r'[/:?"<>|#^\[\]]', "", s)
    s = re.sub(r"\s+", " ", s).strip().rstrip(".")
    return s[:100]


def plain(s: str) -> str:
    return re.sub(r"\\([*_#\[])", r"\1", s.replace("**", "").replace("*", "")).strip()


# --------------------------------------------------------------------------


def items_to_events(items, para_text, chapter_title) -> list[Ev]:
    evs: list[Ev] = []
    prev_heading_item = None
    for it in items:
        if it.kind == "heading":
            t = it.text.strip()
            if not t:
                continue
            # многострочные заголовки, разбитые на блоки
            if (evs and evs[-1].kind == "heading" and prev_heading_item is not None
                    and prev_heading_item.level == it.level and prev_heading_item.page == it.page
                    and prev_heading_item.col == it.col and -20 <= it.bbox[1] - prev_heading_item.bbox[3] < 12):
                evs[-1].text += " " + t
                prev_heading_item = it
                continue
            evs.append(Ev("heading", t, level=it.level, sidebar=it.sidebar, page=it.page))
            prev_heading_item = it
            continue
        prev_heading_item = None
        if it.kind == "table":
            evs.append(Ev("table", it.text, sidebar=it.sidebar, page=it.page, table_md=it.table_md))
            continue
        txt = para_text(it)
        if not txt.strip():
            continue
        # склейка абзаца, разорванного переходом колонки/страницы/врезкой
        starts_lower = bool(re.match(r"^[\*_]*[а-яёa-z0-9,(–-]", txt))
        if starts_lower:
            for j in range(len(evs) - 1, max(-1, len(evs) - 6), -1):
                e = evs[j]
                if e.kind == "heading" and not e.sidebar:
                    break
                if e.kind == "para" and (e.sidebar == it.sidebar or j == len(evs) - 1):
                    if e.open:
                        if e.text.endswith("-") and not e.text.endswith(" -"):
                            e.text = e.text[:-1] + txt
                        else:
                            e.text = e.text + " " + txt
                        e.open = not TERMINAL_RE.search(e.text)
                        txt = None
                    break
            if txt is None:
                continue
        evs.append(Ev("para", txt, sidebar=it.sidebar, page=it.page, open=not TERMINAL_RE.search(txt)))
    # заголовок таблицы отдельным абзацем -> в таблицу
    res = []
    for k, e in enumerate(evs):
        if (e.kind == "para" and re.match(r"^\**Таблица\s+\d+[-–]\d+", e.text) and len(e.text) < 160):
            nxt = next((x for x in evs[k + 1:k + 3] if x.kind == "table"), None)
            if nxt is not None and not nxt.text:
                nxt.text = plain(e.text)
                continue
            e.text = "**" + plain(e.text) + "**"
            e.open = False
        res.append(e)
    evs = res
    # одиночный заголовок «врезки» без содержимого — обычный заголовок
    for k, e in enumerate(evs):
        if e.kind == "heading" and e.sidebar:
            nxt = evs[k + 1] if k + 1 < len(evs) else None
            if nxt is None or not nxt.sidebar:
                e.sidebar = False
    # «*текст* *текст*» -> «*текст текст*»
    for e in evs:
        if e.kind == "para":
            e.text = re.sub(r"(?<!\*)\*(?!\*) (?=\*[^*])", " ", e.text)
            e.text = re.sub(r"(?<=[^*\s])\* \*(?=[^*\s])", " ", e.text)
            e.text = re.sub(r"(?<=[^*\s])\*\* \*\*(?=[^*\s])", " ", e.text)
    # убираем заголовок главы («Глава I» + «Название»)
    while evs and evs[0].kind == "heading" and (
            re.match(r"^Глава [IVXL]+\b", evs[0].text) or plain(evs[0].text) in chapter_title):
        evs.pop(0)
    return evs


# --------------------------------------------------------------------------


def build_notes(folder, chapter_title, start, evs) -> tuple[Note, list[Note]]:
    root = Note(chapter_title, 1, start, folder, chapter_title, kind="глава")
    notes: list[Note] = []
    stack: list[Note] = [root]
    split_ctx = None  # (note, child_level, subfolder, kind)
    for e in evs:
        if e.kind == "heading" and not e.sidebar:
            lvl = e.level
            title = plain(e.text)
            # активный раздел с выносом подразделов
            if split_ctx and lvl < split_ctx[1] and lvl <= split_ctx[0].level:
                split_ctx = None
            if split_ctx and lvl == split_ctx[1]:
                parent = split_ctx[0]
                n = Note(title, lvl, e.page, folder, chapter_title, parent=parent, kind=split_ctx[3])
                n.subfolder = split_ctx[2]
                parent.children.append(n)
                notes.append(n)
                stack = stack[: stack.index(parent) + 1] + [n]
                continue
            if lvl in (2, 3):
                while len(stack) > 1 and stack[-1].level >= lvl:
                    stack.pop()
                if split_ctx and split_ctx[0] not in stack:
                    split_ctx = None
                parent = stack[-1]
                n = Note(title, lvl, e.page, folder, chapter_title, parent=parent)
                parent.children.append(n)
                notes.append(n)
                stack.append(n)
                key = (folder, title)
                if key in SPLIT and SPLIT[key]:
                    split_ctx = (n,) + SPLIT[key]
                else:
                    split_ctx = None
                continue
        stack[-1].body.append(e)
    return root, notes


# --------------------------------------------------------------------------


def render_table(e: Ev, tables_index: list, note: Note) -> list[str]:
    out = []
    bid = None
    if e.text:
        m = re.search(r"Таблица\s+(\d+)[-–](\d+)", e.text)
        bid = f"table-{m.group(1)}-{m.group(2)}" if m else None
        out.append(f"**{e.text}**")
        out.append("")
    out.extend(e.table_md.split("\n"))
    if bid:
        out.append(f"^{bid}")
        tables_index.append((e.text, note, bid))
    return out


def render_body(note: Note, tables_index: list) -> str:
    lines: list[str] = []
    i = 0
    body = note.body
    while i < len(body):
        e = body[i]
        if e.sidebar:
            # группа элементов врезки -> callout
            grp = []
            while i < len(body) and body[i].sidebar:
                grp.append(body[i])
                i += 1
            title = ""
            if grp[0].kind == "heading":
                title = plain(grp[0].text)
                grp = grp[1:]
            elif grp[0].kind == "table" and grp[0].text:
                pass
            ctype = "example" if title.lower().startswith("пример") else "info"
            if not title and grp and grp[0].kind == "para" and re.match(r"^[*_]*[«\"„]", grp[0].text):
                ctype = "quote"
            block = [f"> [!{ctype}] {title}".rstrip()]
            first = True
            for g in grp:
                if not first:
                    block.append(">")
                first = False
                if g.kind == "heading":
                    block.append(f"> **{plain(g.text)}**")
                elif g.kind == "table":
                    for ln in render_table(g, tables_index, note):
                        block.append(("> " + ln).rstrip())
                else:
                    block.append("> " + g.text)
            lines.extend(block)
            lines.append("")
            continue
        # «Пример:» + абзацы курсивом -> callout [!example]
        if e.kind == "para" and re.fullmatch(r"\**Пример[^*]{0,20}:?\**", e.text.strip()):
            j = i + 1
            exs = []
            while j < len(body) and body[j].kind == "para" and not body[j].sidebar and \
                    re.match(r"^\*[^*].*\*$", body[j].text.strip()):
                exs.append(body[j].text.strip())
                j += 1
            if exs:
                lines.append(f"> [!example] {plain(e.text).rstrip(':')}")
                for k, x in enumerate(exs):
                    if k:
                        lines.append(">")
                    lines.append("> " + x)
                lines.append("")
                i = j
                continue
        if e.kind == "heading":
            depth = max(2, min(6, e.level - note.level + 1))
            if note.level == 1:
                depth = max(2, min(6, e.level - 1))
            t = plain(e.text)
            if re.match(r"^Пример", t) and e.level >= 4:
                lines.append(f"**{t}**")
            else:
                lines.append("#" * depth + " " + t)
            lines.append("")
        elif e.kind == "table":
            lines.extend(render_table(e, tables_index, note))
            lines.append("")
        else:
            lines.append(e.text)
            lines.append("")
        i += 1
    txt = "\n".join(lines).strip()
    # пример как callout: «Пример: ...» абзацы
    txt = re.sub(r"\n{3,}", "\n\n", txt)
    return txt


def yaml_str(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def assign_paths(chapters_notes):
    used: dict[str, int] = {}
    for root, notes in chapters_notes:
        folder = root.folder
        root.path = f"{PREFIX}{folder}/{safe_name(root.title)}"
        counter = 0
        for n in notes:
            sub = getattr(n, "subfolder", None)
            if sub:
                name = safe_name(n.title)
                base = f"{PREFIX}{folder}/{sub}/{name}"
                path = base
                k = 2
                while path.lower() in used:
                    path = f"{base} ({k})"
                    k += 1
            else:
                counter += 1
                name = f"{counter:02d} {safe_name(n.title)}"
                path = f"{PREFIX}{folder}/{name}"
            used[path.lower()] = 1
            n.path = path


def link(n: Note, alias: str | None = None) -> str:
    a = alias if alias is not None else n.title
    return f"[[{n.path}|{a}]]"


def toc_lines(n: Note, depth=0) -> list[str]:
    out = []
    for c in n.children:
        out.append("  " * depth + f"- {link(c)}")
        sub = getattr(c, "_collapsed", False)
        if not sub:
            out.extend(toc_lines(c, depth + 1))
    return out


def write_vault(out: Path, chapters, para_text):
    chapters_notes = []
    for folder, title, start, end, items in chapters:
        evs = items_to_events(items, para_text, title)
        root, notes = build_notes(folder, title, start, evs)
        root.page_to = end - 1
        chapters_notes.append((root, notes))
        # диапазоны страниц
        seq = [root] + notes
        for k, n in enumerate(seq):
            if k + 1 < len(seq):
                n.page_to = max(n.page_from, seq[k + 1].page_from)
            else:
                n.page_to = end - 1
        root.page_to = end - 1
    assign_paths(chapters_notes)

    tables_index: list = []
    all_seq: list[Note] = []
    for root, notes in chapters_notes:
        all_seq.append(root)
        all_seq.extend(notes)

    for idx, n in enumerate(all_seq):
        body = render_body(n, tables_index)
        fm = ["---"]
        fm.append(f"title: {yaml_str(n.title)}")
        if n.kind != "глава":
            fm.append(f"aliases:\n  - {yaml_str(n.title)}")
        fm.append(f"chapter: {yaml_str(n.chapter_title)}")
        fm.append(f"type: {n.kind}")
        pf, pt = n.page_from - PAGE_OFFSET, n.page_to - PAGE_OFFSET
        pages = f"{pf}" if pf == pt else f"{pf}–{pt}"
        fm.append(f"source: {yaml_str(BOOK + ', с. ' + pages)}")
        fm.append("tags:")
        fm.append("  - only-war")
        if TAG != "only-war":
            fm.append(f"  - {TAG}")
        fm.append(f"  - only-war/{n.kind.replace(' ', '-')}")
        chnum = n.folder.split(" ")[0]
        fm.append(f"  - {TAG}/глава-{chnum}")
        fm.append("---")
        parts = ["\n".join(fm), ""]
        parts.append(f"# {n.title}")
        parts.append("")
        if n.parent is not None:
            crumbs = []
            p = n.parent
            while p is not None:
                crumbs.append(link(p))
                p = p.parent
            crumbs.append(f"[[{PREFIX}{ROOT_NOTE}|{ROOT_LABEL}]]")
            parts.append("> " + " › ".join(reversed(crumbs)))
            parts.append("")
        else:
            parts.append(f"> [[{PREFIX}{ROOT_NOTE}|{ROOT_LABEL}]]")
            parts.append("")
        if body:
            parts.append(body)
            parts.append("")
        if n.children:
            parts.append("## Содержание" if n.kind == "глава" else "## Подразделы")
            parts.append("")
            if n.kind == "глава":
                parts.extend(toc_lines(n))
            else:
                parts.extend(f"- {link(c)}" for c in n.children)
            parts.append("")
        # навигация
        prev_n = all_seq[idx - 1] if idx > 0 else None
        next_n = all_seq[idx + 1] if idx + 1 < len(all_seq) else None
        nav = []
        nav.append(f"← {link(prev_n)}" if prev_n else "")
        nav.append(f"[[{PREFIX}{ROOT_NOTE}|Оглавление]]")
        nav.append(f"{link(next_n)} →" if next_n else "")
        parts.append("---")
        parts.append(" | ".join(x for x in nav if x))
        parts.append("")
        p = out / (n.path + ".md")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text("\n".join(parts), encoding="utf-8")

    # корневая заметка
    lines = ["---", f"title: {yaml_str(ROOT_NOTE)}", "tags:", "  - only-war", "  - only-war/оглавление", "---", "",
             f"# {ROOT_NOTE}", "", INTRO, "",
             f"- [[{PREFIX}{TABLES_NOTE}|Указатель таблиц]]", ""]
    for root, notes in chapters_notes:
        lines.append(f"## {link(root)}")
        lines.append("")
        for c in root.children:
            lines.append(f"- {link(c)}")
        lines.append("")
    (out / PREFIX).mkdir(parents=True, exist_ok=True)
    (out / f"{PREFIX}{ROOT_NOTE}.md").write_text("\n".join(lines), encoding="utf-8")

    # указатель таблиц
    def tkey(t):
        m = re.search(r"(\d+)[-–](\d+)", t[0])
        return (int(m.group(1)), int(m.group(2))) if m else (99, 99)

    tl = ["---", f"title: {yaml_str(TABLES_NOTE)}", "tags:", "  - only-war", "  - only-war/оглавление", "---", "",
          f"# {TABLES_NOTE}", "", f"> [[{PREFIX}{ROOT_NOTE}|{ROOT_LABEL}]]", ""]
    seen = set()
    for title, note, bid in sorted(tables_index, key=tkey):
        if bid in seen:
            continue
        seen.add(bid)
        tl.append(f"- [[{note.path}#^{bid}|{plain(title)}]] — {note.title}")
    tl.append("")
    (out / f"{PREFIX}{TABLES_NOTE}.md").write_text("\n".join(tl), encoding="utf-8")
    print(f"заметок: {len(all_seq)}, таблиц: {len(seen)}")
