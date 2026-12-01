#!/usr/bin/env python3
"""
Extract verbatim rule tables from the Russian Only War rulebook PDFs shipped in the
repository root and write them to `module/data/tables/rulebook-tables.mjs`.

The generated module is the single source of truth for every random/critical table
used by the system at runtime (critical injuries, Warp phenomena, Perils, Shock,
Mental Trauma, Malignancies, vehicle criticals, ...) and for the `tables` compendium
(`tools/data/rulebook-rolltables.mjs`).

Usage:
    pip install pymupdf
    python3 tools/extract-rulebook-tables.py

The script is deterministic: the same PDFs always produce the same output.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORE_PDF = ROOT / "Only_War_Core_Rulebook_Rus (5) (1) (1).pdf"
SUPP_PDF = ROOT / "Дополнения.pdf"
OUT = ROOT / "module" / "data" / "tables" / "rulebook-tables.mjs"
EXTRA_OUT = ROOT / "tools" / "data" / "rulebook-rolltables-extra.generated.mjs"

MOJIBAKE_RUN = re.compile(r"[\u00C0-\u00FF][\u00A0-\u00FF\s\d\-«»().,:;!?]*")


def fix_mojibake(line: str) -> str:
    """Some headings in `Дополнения.pdf` use a legacy font: cp1251 bytes rendered as latin-1."""

    def repl(m: re.Match) -> str:
        seg = m.group(0)
        try:
            return seg.encode("latin-1").decode("cp1251")
        except (UnicodeEncodeError, UnicodeDecodeError):
            return seg

    return MOJIBAKE_RUN.sub(repl, line)


def normalize(text: str) -> str:
    text = text.replace("\u0450", "ё").replace("\u0400", "Ё")  # PDF uses Cyrillic "ѐ" for "ё"
    text = text.replace("\u00a0", " ")
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def load_lines(pdf: Path) -> list[str]:
    try:
        import pymupdf  # type: ignore
    except ImportError:  # pragma: no cover
        import fitz as pymupdf  # type: ignore
    doc = pymupdf.open(str(pdf))
    lines: list[str] = []
    for page in doc:
        for raw in page.get_text().split("\n"):
            lines.append(fix_mojibake(raw.rstrip()))
    return lines


KU_KEY = re.compile(r"^(10\+|[1-9])\s*\*?$")
INT_KEY = re.compile(r"^(\d{1,2}\+?)$")
RANGE_KEY = re.compile(r"^(<\s*0|\d{1,3}\s*[-–]\s*\d{1,3}|\d{1,3}\+|00|\d{1,3})\s*\*?$")


def parse_range(key: str, die_max: int, allow_zero: bool = False) -> tuple[int, int]:
    key = key.replace("–", "-").replace(" ", "").rstrip("*")
    if key.startswith("<"):
        return (-999, -1)
    if key == "00":
        return (100, 100)
    if key.endswith("+"):
        return (int(key[:-1]), 999)
    if "-" in key:
        a, b = key.split("-")
        lo, hi = int(a), int(b)
        if hi == 0 and die_max in (10, 100):  # "81-00", "9-0"
            hi = die_max
        return (lo, hi)
    if key == "0" and die_max == 10 and not allow_zero:  # d10 tables print the 10 as "0"
        return (10, 10)
    return (int(key), int(key))


def join_text(parts: list[str]) -> str:
    out = ""
    for s in parts:
        s = s.strip()
        if not s:
            continue
        if out.endswith("-") and s[:1].islower():
            out = out[:-1] + s
        elif out:
            out += " " + s
        else:
            out = s
    return normalize(out)


def extract(lines: list[str], spec: dict) -> dict:
    header = spec["header"]
    occurrences = [i for i, l in enumerate(lines) if l.strip().startswith(header)]
    if not occurrences:
        raise SystemExit(f"Header not found: {header}")
    start = occurrences[spec.get("occurrence", 0)]
    key_re = {"ku": KU_KEY, "int": INT_KEY}.get(spec["kind"], RANGE_KEY)
    skip = set(spec.get("skip", [])) | {"КУ", "Эффект", "Результат", "Бросок к100", "Бросок к10", "Бросок к5"}
    # Column-header fragments: only ignored before the first row (they can be real cell text later,
    # e.g. the psychic power «Бросок» in Table 6-22).
    header_skip = {"Бросок 1к10", "Бросок 1к100", "Бросок", "к10", "к100"}
    stops = spec.get("stops", [])
    pauses = [normalize(pa) for pa in spec.get("pauses", [])]
    paused = False
    label_words = spec.get("label_words")  # optional per-row label column word counts (vehicle hit zones)
    rows: list[dict] = []
    notes: list[str] = []
    buf: list[str] = []

    def flush():
        if rows:
            rows[-1]["parts"] = buf.copy()

    i = start + 1
    while i < len(lines):
        s = lines[i].strip()
        i += 1
        if s.startswith("===== PDF PAGE") or not s:
            continue
        if s.startswith("Таблица ") and not s.startswith(header):
            break
        if s.startswith(header):  # continuation header, e.g. «… (продолжение)»
            paused = False
            continue
        if paused:
            continue
        if any(normalize(s).startswith(pa) for pa in pauses):
            # Body text interrupts a split table: ignore everything up to the continuation header.
            paused = True
            continue
        if any(s.startswith(st) for st in stops):
            break
        if s in skip or (not rows and s in header_skip):
            continue
        if re.fullmatch(r"[А-ЯЁA-Z]", s):  # stray drop capital of the following section
            continue
        if s.startswith("*") and rows:
            notes.append(normalize(s.lstrip("* ")))
            continue
        m = key_re.match(s)
        if m and m.group(1) in spec.get("key_fixes", {}):
            m = re.match(r"(.*)", spec["key_fixes"][m.group(1)])
        if m and (spec.get("max_rows") is None or len(rows) < spec["max_rows"]):
            flush()
            buf = []
            rows.append({"key": m.group(1), "parts": []})
            continue
        if rows:
            buf.append(s)
    flush()

    if spec.get("label_column"):
        # Two-column body (short title column + description): leading short lines form the label.
        for r in rows:
            label: list[str] = []
            parts = [p.strip() for p in r["parts"] if p.strip()]
            while parts and len(label) < 3 and len(parts[0]) <= spec.get("label_max", 26) and len(parts) > 1:
                label.append(parts.pop(0))
            r["label"] = normalize(" ".join(label)).replace("- ", "-")  # label hyphens are real (Логически-кортикальная)
            r["parts"] = parts

    die_max = spec.get("die_max", 100)
    out_rows = []
    for idx, r in enumerate(rows):
        text = join_text(r["parts"])
        for cut in spec.get("trim_after", []):
            if cut in text:
                text = text.split(cut)[0].strip()
        if spec["kind"] in ("ku", "int"):
            lo = int(r["key"].rstrip("+*").strip())
            hi = 999 if (r["key"].strip().endswith("+") or idx == len(rows) - 1) else lo
        else:
            lo, hi = parse_range(r["key"], die_max, spec.get("allow_zero", False))
        row = {"min": lo, "max": hi, "key": r["key"].replace(" ", "").rstrip("*"), "text": text}
        if r.get("label"):
            row["label"] = r["label"]
        elif label_words:
            words = text.split(" ")
            n = label_words[idx]
            row["label"] = " ".join(words[:n])
            row["text"] = " ".join(words[n:])
        else:
            m = re.match(r"^([^:]{2,60}):\s+(.*)$", text)
            if spec.get("titled") and m:
                row["label"] = m.group(1).strip()
                row["text"] = m.group(2).strip()
        out_rows.append(row)

    return {
        "id": spec["id"],
        "number": spec["number"],
        "title": spec["title"],
        "source": spec["source"],
        "die": spec["die"],
        "rows": out_rows,
        "notes": notes + spec.get("extra_notes", []),
    }


CRIT_TABLES = [
    ("8-7", "energy", "arm", "Эффекты энергетического критического урона в руку"),
    ("8-8", "energy", "body", "Эффекты энергетического критического урона в торс"),
    ("8-9", "energy", "head", "Эффекты энергетического критического урона в голову"),
    ("8-10", "energy", "leg", "Эффекты энергетического критического урона в ногу"),
    ("8-11", "explosive", "arm", "Эффекты взрывного критического урона в руку"),
    ("8-12", "explosive", "body", "Эффекты взрывного критического урона в торс"),
    ("8-13", "explosive", "head", "Эффекты взрывного критического урона в голову"),
    ("8-14", "explosive", "leg", "Эффекты взрывного критического урона в ногу"),
    ("8-15", "impact", "arm", "Эффекты ударного критического урона в руку"),
    ("8-16", "impact", "body", "Эффекты ударного критического урона в торс"),
    ("8-17", "impact", "head", "Эффекты ударного критического урона в голову"),
    ("8-18", "impact", "leg", "Эффекты ударного критического урона в ногу"),
    ("8-19", "rending", "arm", "Эффекты резаного критического урона в руку"),
    ("8-20", "rending", "body", "Эффекты резаного критического урона в торс"),
    ("8-21", "rending", "head", "Эффекты резаного критического урона в голову"),
    ("8-22", "rending", "leg", "Эффекты резаного критического урона в ногу"),
]

VEHICLE_CRITS = [
    ("8-25", "weapon", "Критические попадания по орудию"),
    ("8-26", "motiveSystems", "Критические попадания по ходовой части"),
    ("8-27", "turret", "Критические попадания в башню"),
    ("8-28", "hull", "Критические попадания в корпус"),
]

CORE_SPECS: list[dict] = []
for num, dmg, loc, title in CRIT_TABLES:
    CORE_SPECS.append({
        "id": f"crit-{dmg}-{loc}",
        "number": num,
        "title": title,
        "header": f"Таблица {num} «{title}»",
        "kind": "ku",
        "die": "КУ",
        "source": {"book": "core", "page": "254"},
        "trim_after": ["Состояния персонажей и особый урон"],
        "meta": {"damageType": dmg, "location": loc},
    })
for num, loc, title in VEHICLE_CRITS:
    CORE_SPECS.append({
        "id": f"vehicle-crit-{loc}",
        "number": num,
        "title": title,
        "header": f"Таблица {num} «{title}»",
        "kind": "ku",
        "die": "КУ",
        "source": {"book": "core", "page": "273"},
        "stops": ["Множественные попадания по технике", "Потеря управления, крушения"],
        "meta": {"vehicleLocation": loc},
    })

CORE_SPECS += [
    {
        "id": "vehicle-hit-locations", "number": "8-24", "title": "Зоны попадания техники",
        "header": "Таблица 8-24 «Зоны попадания техники»", "kind": "range", "die": "1d100",
        "skip": ["Зона", "Описание"], "label_words": [2, 1, 1, 1], "source": {"book": "core", "page": "272"},
    },
    {
        "id": "vehicle-loss-of-control", "number": "8-29", "title": "Потеря управления",
        "header": "Таблица 8-29 «Потеря управления»", "kind": "range", "die": "1d5", "die_max": 5,
        "skip": ["Направление"], "stops": ["Потерявшая управление техника"],
        "source": {"book": "core", "page": "275"},
    },
    {
        "id": "vehicle-fire", "number": "8-32", "title": "Пожар",
        "header": "Таблица 8-32 «Пожар»", "kind": "range", "die": "1d10", "die_max": 10,
        "stops": ["Шанс взрыва растёт", "Шанс взрыва растѐт"],
        "source": {"book": "core", "page": "277"},
        "extra_notes": ["Шанс взрыва растёт с каждым раундом. Если пожар не потушен, то за каждый раунд после первого Мастер прибавляет к броску +1."],
    },
    {
        "id": "warp-phenomena", "number": "7-2", "title": "Варп-феномены",
        "header": "Таблица 7-2 «Варп-феномены»", "kind": "range", "die": "1d100",
        "titled": True, "occurrence": -1, "source": {"book": "core", "page": "219"},
    },
    {
        "id": "perils-of-the-warp", "number": "7-3", "title": "Варп-прорывы",
        "header": "Таблица 7-3 «Варп-прорывы»", "kind": "range", "die": "1d100",
        "titled": True, "occurrence": -1, "stops": ["Малые проявления"], "source": {"book": "core", "page": "220"},
    },
    {
        "id": "shock", "number": "9-5", "title": "Шок",
        "header": "Таблица 9-5 «Шок»", "kind": "range", "die": "1d100",
        "stops": ["Очень нехорошие вещи"], "skip": ["П"], "source": {"book": "core", "page": "297"},
        "extra_notes": ["Сделайте бросок к100 и прибавьте к результату +10 за каждую ступень провала в тесте страха."],
    },
    {
        "id": "mental-trauma", "number": "9-8", "title": "Психические травмы",
        "header": "Таблица 9-8 «Психические травмы»", "kind": "range", "die": "1d100",
        "stops": ["Лишь безумец имеет силу процветать"], "source": {"book": "core", "page": "298"},
        "extra_notes": ["Сделайте бросок к100, прибавив +10 за каждую ступень провала в тесте на травму.",
                        "В русском издании строка 121-130 в таблице отсутствует (после 101-120 сразу идёт 131-140)."],
    },
    {
        "id": "malignancies", "number": "9-9", "title": "Осквернения",
        "header": "Таблица 9-9 «Осквернения»", "kind": "range", "die": "1d100",
        "titled": True, "stops": ["Очисти нечестивца"], "source": {"book": "core", "page": "300"},
    },
]

SUPP_SPECS: list[dict] = [
    {
        "id": "crit-mount", "number": "3-23", "title": "Эффекты критического урона для скакунов",
        "header": "Таблица 3-23 «Эффекты критического урона для скакунов»", "kind": "ku", "die": "КУ",
        "stops": ["Вылет из седла"], "source": {"book": "hammer", "page": "89"},
    },
    {
        "id": "crit-fortification", "number": "3-3", "title": "Критические попадания по фортификациям",
        "header": "Таблица 3-3 «Критические попадания по фортификациям»", "kind": "int", "die": "КУ",
        "titled": True, "stops": ["Укрепления"], "source": {"book": "brothers", "page": "68"},
    },
]


# ---------------------------------------------------------------------------------------------
# Compendium-only random tables (not needed by runtime code). Written to
# `tools/data/rulebook-rolltables-extra.generated.mjs` and turned into RollTables by
# `tools/data/rulebook-rolltables.mjs` together with the runtime tables above.
# ---------------------------------------------------------------------------------------------
H, S, B = "hammer", "shield", "brothers"
MODEL_TABLES = [
    ("model-gear-merits", "3-22", "Достоинства разных моделей снаряжения", 10),
    ("model-gear-flaws", "3-23", "Недостатки разных моделей снаряжения", 5),
    ("model-ranged-merits", "3-24", "Достоинства разных моделей дистанционного оружия", 10),
    ("model-ranged-flaws", "3-25", "Недостатки разных моделей дистанционного оружия", 10),
    ("model-melee-merits", "3-26", "Достоинства разных моделей оружия ближнего боя", 10),
    ("model-melee-flaws", "3-27", "Недостатки разных моделей оружия ближнего боя", 10),
]
TROPHY_TABLES = [
    ("trophies-severan", "3-19", "Трофеи: солдаты Северова домината"),
    ("trophies-lost-and-damned", "3-20", "Трофеи: Пропащие и проклятые"),
    ("trophies-orks", "3-21", "Трофеи: орки Мракозуба"),
    ("trophies-kroot", "3-22", "Трофеи: крууты-наёмники"),
    ("trophies-dark-eldar", "3-23", "Трофеи: Дети Шипов"),
]
BROTHERS_MODEL_TABLES = [
    ("model-armour-merits", "3-15", "Достоинства разных моделей брони"),
    ("model-armour-flaws", "3-16", "Недостатки разных моделей брони"),
    ("model-vehicle-merits", "3-17", "Достоинства разных моделей боевой техники"),
    ("model-vehicle-flaws", "3-18", "Недостатки разных моделей боевой техники"),
]


def _spec(pdf, tid, num, title, die, **kw):
    die_max = {"1d5": 5, "1d10": 10, "1d100": 100}.get(die, 100)
    base = {"pdf": pdf, "id": tid, "number": num, "title": title, "header": f"Таблица {num} «{title}»",
            "kind": "range", "die": die, "die_max": die_max}
    base.update(kw)
    return base


EXTRA_SPECS: list[dict] = [
    # --- Core Rulebook -------------------------------------------------------------------------
    _spec("core", "comrade-personality", "3-21", "Характеры", "1d100", label_column=True, expect_rows=50,
          skip=["Характер", "Описание"], source={"book": "core", "page": "103"}, key_fixes={"10-11": "11-12"},
          stops=["Персонажи Only War и других игровых систем"], pauses=["Чем персонаж готов пожертвовать?"],
          extra_notes=["В книге шестая строка ошибочно обозначена «10-11»; по порядку таблицы это результат 11-12."]),
    _spec("core", "random-gear", "6-5", "Случайное снаряжение", "1d100", skip=["Случайный предмет"],
          source={"book": "core", "page": "162"}, expect_rows=26, stops=["Помните, что формально"], runtime=True,
          extra_notes=["Бросок к100 получает модификатор из таблицы 6-4 «Результаты запросов снаряжения» (−20, −10, +0, +10 или +20)."]),
    _spec("core", "hallucinogens", "6-7", "Эффекты галлюциногенов", "1d10", expect_rows=10, stops=["Дымовое (Х)"],
          source={"book": "core", "page": "170"}),
    _spec("core", "em-field", "6-8", "Эффекты электромагнитного поля", "1d10", expect_rows=5,
          stops=["Лазерное оружие"],
          extra_notes=["Строка 9-0 в русском издании оборвана и приведена дословно. Ослабление поля на одну ступень за раунд описано в особенности «Электромагнитное (Х)»."],
          source={"book": "core", "page": "172"}),
    _spec("core", "screamer-effects", "6-22", "Эффекты жути", "1d100", skip=["Психосила"], expect_rows=25, stops=["Забой"],
          source={"book": "core", "page": "199"}),
    _spec("core", "hit-locations", "8-3", "Зоны попадания", "1d100", skip=["Зона попадания"], expect_rows=6,
          stops=["Пример:"], source={"book": "core", "page": "247"},
          extra_notes=["Для определения зоны попадания цифры броска на попадание читаются в обратном порядке (например, 27 → 72)."]),
    _spec("core", "waaagh-perils", "11-1", "Вааагр-прорывы", "1d100", titled=True, expect_rows=5,
          stops=["Боевая техника орков"], source={"book": "core", "page": "352"}),
    # --- «Молот Императора» --------------------------------------------------------------------
    {"pdf": "supp", "kind": "grid", "id": "model-modification-count", "number": "3-21", "title": "Количество изменений",
     "header": "Таблица 3-21 «Количество изменений»", "die": "1d10", "die_max": 10, "rows": 5,
     "columns": ["Количество достоинств", "Количество недостатков"], "source": {"book": H, "page": "75"}},
    *[_spec("supp", tid, num, title, "1d5" if n == 5 else "1d10", titled=True, expect_rows=n,
            skip=["Изменение модели"], source={"book": H, "page": "76"}, stops=["Катачанский клык"],
            extra_notes=(["В таблице пять результатов: бросайте 1к5."] if n == 5 else []))
      for tid, num, title, n in MODEL_TABLES],
    # --- «Щит Человечества» --------------------------------------------------------------------
    _spec("supp", "ogryn-personality", "3-10", "Характеры огринов", "1d10", label_column=True, expect_rows=10,
          stops=["Товарищи-ратлинги"],
          skip=["Характер", "Описание"], source={"book": S}),
    _spec("supp", "ratling-personality", "3-11", "Характеры ратлингов", "1d10", label_column=True, expect_rows=10,
          stops=["Товарищи-сервиторы"],
          skip=["Характер", "Описание"], source={"book": S}),
    _spec("supp", "servitor-deviations", "3-12", "Отклонения сервиторов", "1d10", label_column=True, stops=["Модели сервиторов"],
          expect_rows=10, skip=["Отклонение", "Описание"], source={"book": S}),
    # --- «Братья по оружию» --------------------------------------------------------------------
    _spec("supp", "ork-world-encounters", "3-4", "Столкновения на орочьих мирах", "1d10", titled=True,
          expect_rows=15, source={"book": B, "page": "81"}, stops=["Радиоактивное и химическое"]),
    _spec("supp", "toxin-radiation-exposure", "3-5", "Воздействие токсинов и радиации", "1d10", titled=True,
          allow_zero=True, expect_rows=12, source={"book": B, "page": "83"}, stops=["Новый ветеранский талант"],
          extra_notes=["Обладатели таланта «Сопротивляемость (Радиация)» или «Сопротивляемость (Токсины)» могут изменить результат броска на единицу."]),
    _spec("supp", "cold-critical-effects", "3-7", "Эффекты критического урона от холода", "1d10", kind="int",
          expect_rows=10, source={"book": B, "page": "87"}, stops=["Морозы и фортификации"]),
    _spec("supp", "mutations", "3-8", "Мутации", "1d100", titled=True, expect_rows=21, skip=["Мутация"],
          source={"book": B, "page": "89"}, stops=["Расширенный арсенал"]),
    *[_spec("supp", tid, num, title, "1d10", titled=True, expect_rows=10, skip=["Изменение модели"],
            source={"book": B, "page": "99"}, stops=["Трофеи"]) for tid, num, title in BROTHERS_MODEL_TABLES],
    *[_spec("supp", tid, num, title, "1d100", expect_rows=100, skip=["Трофей"], source={"book": B},
            stops=["Гвардейское жалованье"])
      for tid, num, title in TROPHY_TABLES],
    _spec("supp", "enemy-aces", "4-7", "Асы", "1d10", titled=True, expect_rows=10, skip=["Преимущество"],
          source={"book": B}),
    _spec("supp", "enemy-ace-aircraft", "4-8", "Самолёты асов", "1d10", titled=True, expect_rows=10,
          skip=["Преимущество"], source={"book": B}, stops=["Примечания"]),
]


def extract_grid(lines: list[str], spec: dict) -> dict:
    """Numeric grid tables (key followed by N value cells), e.g. «Количество изменений»."""
    header = spec["header"]
    start = [i for i, l in enumerate(lines) if l.strip().startswith(header)][spec.get("occurrence", 0)]
    cols = spec["columns"]
    tokens: list[str] = []
    for l in lines[start + 1:]:
        s = l.strip()
        if not s or s.startswith("===== PDF PAGE"):
            continue
        if s.startswith("Таблица ") or any(s.startswith(st) for st in spec.get("stops", [])):
            break
        tokens.append(s)
    first = next(i for i, t in enumerate(tokens) if RANGE_KEY.match(t))
    body = tokens[first:first + spec["rows"] * (len(cols) + 1)]
    rows = []
    for n in range(spec["rows"]):
        chunk = body[n * (len(cols) + 1):(n + 1) * (len(cols) + 1)]
        key = chunk[0].replace(" ", "")
        lo, hi = parse_range(key, spec.get("die_max", 100))
        text = "; ".join(f"{c}: {v}" for c, v in zip(cols, chunk[1:]))
        rows.append({"min": lo, "max": hi, "key": key, "text": text})
    return {"id": spec["id"], "number": spec["number"], "title": spec["title"], "source": spec["source"],
            "die": spec["die"], "rows": rows, "notes": spec.get("extra_notes", [])}


def validate(table: dict, spec: dict) -> list[str]:
    """Rows must be strictly ascending and contiguous; catches stray page numbers or lost rows."""
    problems = []
    rows = table["rows"]
    if spec.get("expect_rows") and len(rows) != spec["expect_rows"]:
        problems.append(f"expected {spec['expect_rows']} rows, got {len(rows)}")
    for a, b in zip(rows, rows[1:]):
        if a["max"] < 999 and b["min"] != a["max"] + 1:
            problems.append(f"gap/overlap between {a['key']} and {b['key']}")
    for r in rows:
        if not r["text"] and not r.get("label"):
            problems.append(f"empty row {r['key']}")
        if len(r["text"]) > spec.get("max_row_chars", 1500):
            problems.append(f"row {r['key']} is {len(r['text'])} chars long (missing stop?)")
    return problems


def main() -> int:
    if not CORE_PDF.exists() or not SUPP_PDF.exists():
        print("Rulebook PDFs not found in repository root", file=sys.stderr)
        return 1
    core = load_lines(CORE_PDF)
    supp = load_lines(SUPP_PDF)
    tables: dict[str, dict] = {}
    for spec in CORE_SPECS:
        t = extract(core, spec)
        if spec.get("meta"):
            t["meta"] = spec["meta"]
        tables[t["id"]] = t
    for spec in SUPP_SPECS:
        t = extract(supp, spec)
        if spec.get("meta"):
            t["meta"] = spec["meta"]
        tables[t["id"]] = t

    extra: dict[str, dict] = {}
    failures = 0
    for spec in EXTRA_SPECS:
        src = core if spec["pdf"] == "core" else supp
        t = extract_grid(src, spec) if spec["kind"] == "grid" else extract(src, spec)
        for problem in validate(t, spec):
            failures += 1
            print(f"!! {spec['id']}: {problem}", file=sys.stderr)
        # `runtime` tables are read by system code (e.g. Table 6-5 by the requisition engine).
        (tables if spec.get("runtime") else extra)[t["id"]] = t

    OUT.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(tables, ensure_ascii=False, indent=2)
    OUT.write_text(
        "/**\n"
        " * AUTO-GENERATED by `tools/extract-rulebook-tables.py` from the rulebook PDFs.\n"
        " * Verbatim Russian table text (Core Rulebook & «Дополнения»). Do not edit by hand —\n"
        " * mechanical annotations live in `critical-effects-data.mjs` / `helpers/psychology.mjs`.\n"
        " */\n"
        f"export const RULEBOOK_TABLES = Object.freeze({body});\n\n"
        "export default RULEBOOK_TABLES;\n",
        encoding="utf-8",
    )
    EXTRA_OUT.write_text(
        "/**\n"
        " * AUTO-GENERATED by `tools/extract-rulebook-tables.py` from the rulebook PDFs.\n"
        " * Verbatim compendium-only random tables (not imported by runtime code). Do not edit by hand.\n"
        " */\n"
        f"export const RULEBOOK_EXTRA_TABLES = Object.freeze({json.dumps(extra, ensure_ascii=False, indent=2)});\n\n"
        "export default RULEBOOK_EXTRA_TABLES;\n",
        encoding="utf-8",
    )
    for t in list(tables.values()) + list(extra.values()):
        print(f"{t['number']:>5} {t['id']:<28} rows={len(t['rows'])} keys={[r['key'] for r in t['rows']][:12]}")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
