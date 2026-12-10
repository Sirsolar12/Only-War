/**
 * Тесты рендера шаблонов слоя Foundry (ревью Q-252): F-11 — отладочные операции Мастера
 * («Перезарядить», «Заклинило») видны только при `isGM` в `debug-sheet.hbs`; F-10 —
 * replaced-кость при индексе 0 в `damage.hbs` (реальный Handlebars из node_modules).
 * Без запуска Foundry, как в `tests/system-init.test.mjs`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import HandlebarsLib from "handlebars";
import { readFileSync } from "node:fs";

const localizeLog = [];
HandlebarsLib.registerHelper("localize", (key, opts) => {
  localizeLog.push(key);
  return `${key}${opts?.hash ? ` ${JSON.stringify(opts.hash)}` : ""}`;
});
HandlebarsLib.registerHelper("concat", (...args) => args.slice(0, -1).join(""));
HandlebarsLib.registerHelper("not", (v) => !v);
HandlebarsLib.registerHelper("eq", (a, b) => a === b);
HandlebarsLib.registerHelper("gt", (a, b) => a > b);
HandlebarsLib.registerHelper("checked", (v) => (v ? "checked" : ""));
HandlebarsLib.registerHelper("join", (v, sep) => (Array.isArray(v) ? v.join(sep) : String(v ?? "")));
HandlebarsLib.registerHelper("owIsLimb", (zone) => /^(left|right)(Arm|Leg)$/.test(zone ?? ""));

const compileTemplate = (rel) =>
  HandlebarsLib.compile(readFileSync(new URL(`../../system/${rel}`, import.meta.url), "utf-8"));

const characteristics = Object.fromEntries(
  ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"].map((k) => [k, {
    base: 30, advance: 0, modifier: 0, unnatural: 0, total: 30, bonus: 3,
  }]),
);
const weapon = {
  id: "itemL", name: "Лазган", clip: { value: 60, max: 60 }, jammed: false,
  damage: { n: 1, s: 10, flat: 3, type: "energy" }, range: 100, pen: 0,
};
const sheetContext = {
  isGM: true, isNpc: false, named: false, characteristics,
  wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4,
  skills: { dodge: { rank: 1 }, parry: { rank: 1 } },
  weapons: [weapon],
  armour: [{ id: "itemF", name: "Флак", ap: 4, locations: "body", type: "flak", layer: 0, equipped: true }],
};

test("OW-UI-ATTACK-SLICE F-11: перезарядка и заклинивание — только Мастеру (debug-sheet.hbs)", () => {
  const compile = compileTemplate("templates/actor/debug-sheet.hbs");
  // Мастер: кнопка «Перезарядить» и флажок «Заклинило» на месте
  const gm = compile({ ...sheetContext, isGM: true });
  assert.ok(gm.includes('data-action="reload"'), "«Перезарядить» видна Мастеру");
  assert.ok(gm.includes('data-action="toggleJammed"'), "флажок «Заклинило» виден Мастеру");
  // Не Мастер: обоих элементов нет, остальной лист без изменений
  const player = compile({ ...sheetContext, isGM: false });
  assert.ok(!player.includes('data-action="reload"'), "«Перезарядить» скрыта");
  assert.ok(!player.includes('data-action="toggleJammed"'), "флажок «Заклинило» скрыт");
  assert.ok(player.includes('data-action="attack"'), "«Атаковать» доступна всем");
  assert.ok(player.includes('data-action="openItem"'), "«Открыть» доступна всем");
  assert.ok(player.includes('data-action="deleteItem"'), "«Удалить» доступна всем");
  assert.ok(player.includes('data-action="toggleEquipped"'), "«Надета» брони доступна всем");
  // Обработчики в debug-actor-sheet.mjs: источник шаблона содержит guard — рендер не зависит от прав
  const gmSections = (html) => (html.match(/ow-clip/g) ?? []).length;
  assert.equal(gmSections(compile({ ...sheetContext, isGM: true })), gmSections(player), "структура списка оружия одинакова");
});

test("OW-UI-ATTACK-SLICE F-10: damage.hbs помечает replaced-кость по полю каждой кости", () => {
  const compile = compileTemplate("templates/chat/damage.hbs");
  const hit = (dice) => ({
    zone: "body", dice, raw: 12, pen: 0, tb: 3, dealt: 9, fury: true, write: 9,
    critAdded: 0, critEffect: null, furyEffect: null,
  });
  // Индекс 0 — валидная замена (гнев совпал с первой костью); старый шаблон `and h.replaceIndex`
  // считал 0 ложью и не отмечал её
  const zero = compile({
    defenderName: "Культист", undone: false,
    woundsBefore: { max: 10, damage: 0, crit: 0 }, woundsAfter: { max: 10, damage: 9, crit: 0 },
    hits: [hit([{ value: 10, replaced: true }, { value: 2, replaced: false }])],
  });
  assert.ok(zero.includes('<span class="ow-die ow-die-replaced">10</span>'), "индекс 0 помечен");
  assert.equal((zero.match(/ow-die-replaced/g) ?? []).length, 1, "одна пометка");
  const none = compile({
    defenderName: "Культист", undone: false,
    woundsBefore: { max: 10, damage: 0, crit: 0 }, woundsAfter: { max: 10, damage: 2, crit: 0 },
    hits: [hit([{ value: 5, replaced: false }, { value: 3, replaced: false }])],
  });
  assert.ok(!none.includes("ow-die-replaced"), "без замены пометок нет");
});
