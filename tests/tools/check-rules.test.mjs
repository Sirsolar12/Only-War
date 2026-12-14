/**
 * Тесты самого проверяющего скрипта: он обязан ловить выдуманные цитаты,
 * код по непроверенным карточкам и экспорт без @rule/@internal.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../tools/rules/check-rules.mjs");
const NOTE = "Only War — Книга правил/01 Игровой процесс/08 Ступени.md";

function makeRoot(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ow-rules-"));
  const all = {
    [NOTE]: "---\nsource: test\n---\n# Ступени\n\n## Правило\n\nЕсли результат броска равен или меньше значения характеристики, персонаж получает одну ступень успеха. За каждые 10 очков — ещё одну.\n",
    ...files
  };
  for (const [rel, text] of Object.entries(all)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const card = ({ status = "draft", quote, extra = "" }) => `---
id: OW-TEST-DEGREES
title: Тест
status: ${status}
verified_by: ${status === "draft" ? "" : "проверяющий"}
keywords: [ступень успеха]
${extra}---
# Тест
## Источники
- [[${NOTE.replace(/\.md$/, "")}#Правило]]
## Цитаты
> [!quote] ${NOTE}
> ${quote}

## Тест-кейсы
| # | Вход | Ожидается |
|---|---|---|
| 1 | 12 / 55 | 5 |
`;

const run = root => spawnSync(process.execPath, [SCRIPT], { env: { ...process.env, OW_RULES_ROOT: root }, encoding: "utf8" });
const GOOD_QUOTE = "Если результат броска равен или меньше значения характеристики, персонаж получает одну ступень успеха.";

test("дословная цитата проходит", () => {
  const r = run(makeRoot({ "rules-spec/a.md": card({ quote: GOOD_QUOTE }) }));
  assert.equal(r.status, 0, r.stderr);
});

test("цитата с подменённым словом — ошибка", () => {
  const r = run(makeRoot({ "rules-spec/a.md": card({ quote: GOOD_QUOTE.replace("одну", "две") }) }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /цитата не найдена/);
});

test("несуществующий заголовок в ссылке — ошибка", () => {
  const r = run(makeRoot({ "rules-spec/a.md": card({ quote: GOOD_QUOTE }).replace("#Правило", "#Нет такого") }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /нет заголовка/);
});

test("@rule на черновик — ошибка; на verified — OK", () => {
  // тег собирается из частей, чтобы сам этот файл не считался кодом с @rule
  const code = `/** ${"@"}rule OW-TEST-DEGREES */\nexport function degrees() {}\n`;
  const draft = run(makeRoot({ "rules-spec/a.md": card({ quote: GOOD_QUOTE }), "system/module/dice/d.mjs": code }));
  assert.equal(draft.status, 1);
  assert.match(draft.stderr, /код по непроверенному правилу/);
  const ok = run(makeRoot({ "rules-spec/a.md": card({ status: "verified", quote: GOOD_QUOTE }), "system/module/dice/d.mjs": code }));
  assert.equal(ok.status, 0, ok.stderr);
});

test("export без @rule/@internal в модулях механик — ошибка", () => {
  const r = run(makeRoot({ "rules-spec/a.md": card({ quote: GOOD_QUOTE }), "system/module/dice/d.mjs": "export const x = 1;\n" }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /export без/);
});

test("verified: не просмотренная заметка с ключевым словом — ошибка полноты", () => {
  const r = run(makeRoot({
    "rules-spec/a.md": card({ status: "verified", quote: GOOD_QUOTE }),
    "Only War — Книга правил/05 Таланты/Талант.md": "# Талант\n\nДаёт дополнительную ступень успеха при атаке.\n"
  }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /не просмотрено заметок/);
});
