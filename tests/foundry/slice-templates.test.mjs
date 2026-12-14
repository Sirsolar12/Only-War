/**
 * Тесты рендера шаблонов слоя Foundry: настоящим Handlebars (node_modules) с **только** помощниками
 * ядра v14 из PITFALLS §5 и помощниками системы — подставные `join`/`selected`/`contains` удалены
 * (прогон 1 п. 7, Q-256). F-11 — GM-only отладочные операции; F-10 — replaced-кость при индексе 0;
 * C-064 — листы предмета (weapon и armour) и актёра с бронёй рендерятся без исключений, выбранные
 * значения `<select>` и отмеченные зоны соответствуют данным (контексты — из `_prepareContext`).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import HandlebarsLib from "handlebars";
import { readFileSync } from "node:fs";

/* global game */
// Подписи зон и классов для проверки локализованных строк (остальное — ключ как есть)
const LABELS = {
  "OW.HitLocation.head.label": "Голова",
  "OW.HitLocation.rightArm.label": "Правая рука",
  "OW.HitLocation.leftArm.label": "Левая рука",
  "OW.HitLocation.body.label": "Торс",
  "OW.HitLocation.rightLeg.label": "Правая нога",
  "OW.HitLocation.leftLeg.label": "Левая нога",
};
globalThis.game = {
  i18n: { localize: (key) => LABELS[key] ?? key },
  user: { isGM: true },
};
globalThis.Handlebars = {
  registerHelper: (name, fn) => HandlebarsLib.registerHelper(name, fn), // хелперы only-war — в реальный Handlebars
};

// Помощники ядра v14 — только перечень PITFALLS §5, используемый шаблонами среза
HandlebarsLib.registerHelper("localize", (key, opts) => {
  const text = game.i18n.localize(key);
  return `${text}${opts?.hash ? ` ${JSON.stringify(opts.hash)}` : ""}`;
});
HandlebarsLib.registerHelper("concat", (...args) => args.slice(0, -1).join(""));
HandlebarsLib.registerHelper("not", (v) => !v);
HandlebarsLib.registerHelper("eq", (a, b) => a === b);
HandlebarsLib.registerHelper("gt", (a, b) => a > b);
HandlebarsLib.registerHelper("checked", (v) => (v ? "checked" : ""));
HandlebarsLib.registerHelper("disabled", (v) => (v ? "disabled" : "")); // ядро v14 (PITFALLS §5)
// `selectOptions` (PITFALLS §5, Q-257-2): по декларации v14 — value и selected строки,
// БЕЗ неявного приведения (числовой selected выбор не даёт — ловится тестами ниже)
HandlebarsLib.registerHelper("selectOptions", (choices, options) => {
  const { selected = "", localize = false } = options?.hash ?? {};
  const out = (choices ?? []).map(({ value, label }) => {
    const text = localize ? game.i18n.localize(label) : label;
    const isSelected = selected === value;
    return `<option value="${value}"${isSelected ? " selected" : ""}>${text}</option>`;
  });
  return new HandlebarsLib.SafeString(out.join(""));
});
// Хелперы системы — из реального config.mjs/only-war.mjs
HandlebarsLib.registerHelper("owIsLimb", (zone) => /^(left|right)(Arm|Leg)$/.test(zone ?? ""));

// CONFIG.OW — реальные словари системы (инициализация их кладёт в CONFIG в init)
const { OW } = await import("../../system/module/config.mjs");
globalThis.CONFIG = { OW };

// Подставной foundry: базовые листы с _prepareContext (его вызывает super в листах среза)
const mixinBase = (Base) => class extends Base {};
/** Разворачивает плоские ключи формы во вложенный объект — контракт `_processFormData` (Q-282 1.1). */
const expandFlat = (obj) => {
  const out = {};
  for (const [key, value] of Object.entries(obj)) {
    const segs = key.split(".");
    let node = out;
    for (let i = 0; i < segs.length - 1; i += 1) {
      if (typeof node[segs[i]] !== "object" || node[segs[i]] === null) node[segs[i]] = {};
      node = node[segs[i]];
    }
    node[segs.at(-1)] = value;
  }
  return out;
};
globalThis.foundry = {
  applications: {
    api: { HandlebarsApplicationMixin: mixinBase },
    sheets: {
      ItemSheetV2: class ItemSheetV2 {
        async _prepareContext() { return {}; }
        // Мок DocumentSheetV2 v14 (D-155, кейс 40; Q-282 1.1): базовый _prepareSubmitData
        // вызывает this._processFormData, затем document.validate (бросает на aptitudes
        // длины 1 или с "") и только потом возвращает результат
        _processFormData(event, form, formData) {
          return expandFlat(formData?.object ?? {});
        }
        _prepareSubmitData(event, form, formData, updateData) {
          const data = this._processFormData(event, form, formData);
          this.document.validate({ changes: data, clean: true, fallback: false });
          return data;
        }
      },
      ActorSheetV2: class ActorSheetV2 { async _prepareContext() { return {}; } },
    },
  },
};
/** Мок `document.validate` (Q-282 1.1): отвергает aptitudes длины 1 и с пустой строкой. */
const mockDocument = () => ({
  validate({ changes }) {
    const a = changes?.system?.aptitudes;
    if (a === undefined) return;
    const values = Array.isArray(a) ? a : Object.values(a);
    if (values.length === 1 || values.some((v) => v === "")) {
      throw new Error(`aptitudes отвергнуты validate: ${JSON.stringify(a)}`);
    }
  },
});

const { DebugItemSheet, prepareAptitudes } = await import("../../system/module/applications/sheets/debug-item-sheet.mjs");
const { DebugActorSheet } = await import("../../system/module/applications/sheets/debug-actor-sheet.mjs");

const compileTemplate = (rel) =>
  HandlebarsLib.compile(readFileSync(new URL(`../../system/${rel}`, import.meta.url), "utf-8"));

const contextOf = (Sheet, doc) => {
  const sheet = Object.create(Sheet.prototype);
  sheet.item = doc; // у листа предмета
  sheet.actor = doc; // у листа актёра (нужно одно из двух)
  return sheet._prepareContext({});
};

const characteristics = Object.fromEntries(
  ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"].map((k) => [k, {
    base: 30, advance: 0, modifier: 0, unnatural: 0, total: 30, bonus: 3,
  }]),
);
const weaponView = {
  id: "itemL", class: "melee", range: 0, rof: { single: true, semi: 0, full: 0 },
  damage: { n: 1, s: 10, flat: 0, type: "impact" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false,
};
const armourDoc = {
  id: "itemF", type: "armour", name: "Флак",
  system: { ap: 4, locations: ["head", "body"], type: "flak", layer: 0, equipped: true },
};

test("OW-UI-ATTACK-SLICE C-064: лист предмета-оружия рендерится, выбор в <select> соответствует данным", async () => {
  const item = {
    type: "weapon", name: "Новое оружие",
    system: { class: "melee", range: 0, rof: { single: true, semi: 0, full: 0 },
      damage: { n: 1, s: 10, flat: 0, type: "impact" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false },
  };
  const context = await contextOf(DebugItemSheet, item);
  assert.equal(context.isWeapon, true, "isWeapon");
  assert.deepEqual(context.classChoices.map((c) => c.value),
    ["melee", "thrown", "pistol", "basic", "heavy", "vehicle"], "варианты класса — из CONFIG.OW");
  const html = compileTemplate("templates/item/debug-sheet.hbs")(context);
  assert.ok(html.includes('<option value="melee" selected>'), "class melee выбран");
  assert.ok(!html.includes('<option value="basic" selected>'), "basic не выбран");
  assert.ok(html.includes('<option value="10" selected>'), "damage.s 10 выбран (контекст — строкой, Q-257-2)");
  assert.ok(html.includes('<option value="impact" selected>'), "damage.type impact выбран");
  assert.ok(!html.includes("Missing helper"), "без Missing helper");
  // Q-257-2: второй вариант — к5; ровно один selected у кубатуры
  const five = compileTemplate("templates/item/debug-sheet.hbs")(
    await contextOf(DebugItemSheet, { ...item, system: { ...item.system, damage: { ...item.system.damage, s: 5 } } }));
  assert.ok(five.includes('<option value="5" selected>'), "damage.s 5 выбран");
  assert.ok(!five.includes('<option value="10" selected>'), "10 не выбран");
  assert.equal((five.match(/name="system\.damage\.s"[^<]*<option value="\d+" selected>/g) ?? []).length, 1,
    "ровно один selected в select кубатуры");
  // Прогон 2: имя предмета редактируется на листе
  assert.ok(html.includes('<input type="text" name="name" value="Новое оружие" required>'), "поле имени предмета");
  // Прогон 3: у Мастера обойма и осечка редактируются
  assert.ok(/name="system\.clip\.value"[^>]*min="0" >/.test(html), "clip.value у Мастера не отключено");
  assert.ok(/name="system\.jammed"\s*>/.test(html), "jammed у Мастера не отключено");
  // …у не-Мастера отключены (отключённые поля форма не отправляет; ⚙️ A7, A8)
  game.user.isGM = false;
  try {
    const ctxP = await contextOf(DebugItemSheet, item);
    const htmlP = compileTemplate("templates/item/debug-sheet.hbs")(ctxP);
    assert.ok(/name="system\.clip\.value"[^>]*disabled>/.test(htmlP), "clip.value у Игрока отключено");
    assert.ok(/name="system\.jammed"[^>]*disabled>/.test(htmlP), "jammed у Игрока отключено");
    assert.ok(!/name="system\.clip\.max"[^>]*disabled/.test(htmlP), "clip.max у Игрока доступно");
  } finally { game.user.isGM = true; }
});

test("OW-UI-ATTACK-SLICE C-064: лист предмета-брони рендерится, отмеченные зоны соответствуют locations", async () => {
  const context = await contextOf(DebugItemSheet, armourDoc);
  assert.equal(context.isArmour, true, "isArmour");
  assert.deepEqual(context.locationChoices.map((c) => [c.id, c.checked]),
    [["head", true], ["rightArm", false], ["leftArm", false], ["body", true], ["rightLeg", false], ["leftLeg", false]],
    "признак «входит» подготовлен контекстом");
  assert.equal(context.locationChoices[0].label, "Голова", "подписи зон локализованы");
  const html = compileTemplate("templates/item/debug-sheet.hbs")(context);
  assert.ok(html.includes('<option value="flak" selected>'), "type flak выбран");
  // Зоны — элемент ядра <multi-checkbox name="system.locations"> (отдаёт массив), отмеченные — <option selected>
  assert.ok(html.includes('<multi-checkbox name="system.locations">'), "элемент multi-checkbox с именем поля");
  assert.ok(!/<input[^>]*name="system\.locations"/.test(html), "нет одноимённых input (форма отдала бы boolean)");
  assert.ok(html.includes('<option value="head" selected>'), "голова отмечена");
  assert.ok(html.includes('<option value="body" selected>'), "торс отмечен");
  assert.ok(html.includes('<option value="rightArm" >'), "правая рука не отмечена");
  assert.ok(html.includes("Правая рука"), "подпись неотмеченной зоны локализована");
});

/* ─── OW-DATA-ITEM кейс 40 (D-155): лист таланта — два select, одна склонность не сохраняется ─── */

test("OW-DATA-ITEM кейс 40: prepareAptitudes — одна склонность не уходит, [] и пара нормализуются (D-155)", () => {
  assert.equal(prepareAptitudes("ws", ""), undefined, "одна выбранная — не отправлять");
  assert.equal(prepareAptitudes("", "bs"), undefined, "в обратном порядке — не отправлять");
  assert.deepEqual(prepareAptitudes(undefined, undefined), [], "оба пустых — [] (склонности не заданы)");
  assert.deepEqual(prepareAptitudes("", ""), [], "пустые строки — []");
  assert.deepEqual(prepareAptitudes("ws", "bs"), ["ws", "bs"], "две — массив из двух");
  assert.deepEqual(prepareAptitudes(" ws ", "bs"), ["ws", "bs"], "обрезка пробелов");
  assert.deepEqual(prepareAptitudes("ws", "ws"), ["ws", "ws"], "повтор уходит — отклонит инвариант п. 8");
});

test("OW-DATA-ITEM кейс 40: debug-sheet.hbs — два select склонностей с пустым вариантом (D-155)", async () => {
  const talent = {
    type: "talent", name: "Талант",
    system: { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] },
  };
  const context = await contextOf(DebugItemSheet, talent);
  assert.equal(context.isTalent, true, "isTalent");
  assert.equal(context.aptitudeChoices[0].value, "", "пустой вариант «—» первым");
  assert.ok(context.aptitudeChoices.some((c) => c.value === "ws" && c.value !== ""), "варианты склонностей из CONFIG.OW");
  const html = compileTemplate("templates/item/debug-sheet.hbs")(context);
  const block0 = html.match(/<select name="system\.aptitudes\.0">[\s\S]*?<\/select>/)?.[0] ?? "";
  const block1 = html.match(/<select name="system\.aptitudes\.1">[\s\S]*?<\/select>/)?.[0] ?? "";
  assert.ok(block0 && block1, "два select с именами system.aptitudes.0/.1");
  assert.ok(!/<input[^>]*name="system\.aptitudes\.[01]"/.test(html), "текстовых полей склонностей нет");
  assert.ok(block0.includes('<option value=""'), "пустой вариант в первом select");
  assert.ok(block0.includes('<option value="ws" selected>'), "ws выбран в первом");
  assert.ok(!block0.includes('value="bs" selected>'), "bs не выбран в первом");
  assert.ok(block1.includes('<option value="bs" selected>'), "bs выбран во втором");
  assert.ok(!block1.includes('value="ws" selected>'), "ws не выбран во втором");
  // пустой Create Item (кейс 39): aptitudes [] — оба select на пустом варианте
  const emptyCtx = await contextOf(DebugItemSheet, { ...talent, system: { ...talent.system, aptitudes: [] } });
  assert.equal(emptyCtx.aptitude0, "", "aptitude0 пуст");
  assert.equal(emptyCtx.aptitude1, "", "aptitude1 пуст");
  const htmlE = compileTemplate("templates/item/debug-sheet.hbs")(emptyCtx);
  const e0 = htmlE.match(/<select name="system\.aptitudes\.0">[\s\S]*?<\/select>/)?.[0] ?? "";
  assert.ok(e0.includes('<option value="" selected>'), "пустой вариант selected при []");
});

test("OW-DATA-ITEM кейс 40: нормализация в _processFormData до validate (D-155, Q-282 1.1)", () => {
  const sheet = Object.create(DebugItemSheet.prototype);
  sheet.document = mockDocument(); // порядок v14: _processFormData → validate → возврат
  const form = (a0, a1, extra = {}) => ({ object: { "system.aptitudes.0": a0, "system.aptitudes.1": a1, ...extra } });
  // мок кусается: сырое значение формы одной склонности (до нормализации) validate отвергает —
  // именно его увидел бы базовый хук, если бы нормализация стояла после super._prepareSubmitData
  assert.throws(() => sheet.document.validate({ changes: { system: { aptitudes: { 0: "ws", 1: "" } } } }),
    /aptitudes отвергнуты validate/, "мок validate ловит сырое «одна склонность»");
  // одна выбранная → _prepareSubmitData не бросает, system.aptitudes в результате нет, tier есть
  const one = sheet._prepareSubmitData({}, {}, form("ws", "", { "system.tier": "1" }));
  assert.equal("system.aptitudes" in one.system, false, "одна склонность — ключа нет");
  assert.equal(one.system.tier, "1", "tier из формы в результате");
  // две → сохраняются
  const two = sheet._prepareSubmitData({}, {}, form("ws", "bs"));
  assert.deepEqual(two.system.aptitudes, ["ws", "bs"], "две склонности — массив");
  // две пустые → []
  const none = sheet._prepareSubmitData({}, {}, form("", ""));
  assert.deepEqual(none.system.aptitudes, [], "пустая пара — []");
  // не лист таланта (нет полей aptitudes) — данные не трогаются
  const other = sheet._prepareSubmitData({}, {}, { object: { "system.tier": "2" } });
  assert.equal(other.system.tier, "2", "без полей aptitudes — tier не тронут");
  assert.equal("aptitudes" in (other.system ?? {}), false, "aptitudes не появился");
});

test("OW-UI-ATTACK-SLICE C-064: лист актёра с бронёй рендерится, строка зон — готовая локализованная (без join)", async () => {
  const actor = {
    type: "character",
    system: {
      characteristics, wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4,
      skills: { dodge: { rank: 1 }, parry: { rank: 1 } },
    },
    items: [
      { id: "itemL", type: "weapon", name: "Меч", weaponView: () => weaponView },
      armourDoc,
    ],
  };
  const context = await contextOf(DebugActorSheet, actor);
  assert.equal(context.isGM, true, "isGM из game.user");
  assert.equal(context.armour[0].locationsLine, "Голова, Торс", "строка зон собрана в _prepareContext");
  const html = compileTemplate("templates/actor/debug-sheet.hbs")(context);
  assert.ok(html.includes("Голова, Торс"), "локализованные зоны в строке брони");
  assert.ok(html.includes('data-action="reload"'), "Мастер видит «Перезарядить»");
  assert.ok(html.includes('data-action="attack"'), "«Атаковать» на месте");
  // Прогон 2: имя актёра редактируется на листе
  assert.ok(html.includes('name="name" value="'), "поле имени актёра");
});

test("OW-UI-ATTACK-SLICE C-064: перезарядка/заклинивание скрыты у не-Мастера (режим не-владельца профиля)", async () => {
  game.user.isGM = false;
  try {
    const actor = {
      type: "character",
      system: {
        characteristics, wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4,
        skills: { dodge: { rank: 0 }, parry: { rank: 0 } },
      },
      items: [{ id: "itemL", type: "weapon", name: "Меч", weaponView: () => weaponView }],
    };
    const context = await contextOf(DebugActorSheet, actor);
    const html = compileTemplate("templates/actor/debug-sheet.hbs")(context);
    assert.ok(!html.includes('data-action="reload"'), "«Перезарядить» скрыта");
    assert.ok(!html.includes('data-action="toggleJammed"'), "флажок «Заклинило» скрыт");
    assert.ok(html.includes('data-action="attack"'), "«Атаковать» доступна");
  } finally {
    game.user.isGM = true;
  }
});

test("OW-DATA-ACTOR (Q-271 R1, C-081): aptitudes — настоящий Set в контексте листа; сохранение формы даёт допустимый набор", async () => {
  const actor = {
    type: "character",
    system: {
      characteristics, wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4,
      skills: { dodge: { rank: 1 }, parry: { rank: 1 } },
      aptitudes: new Set(["general", "ws"]), // рантайм-форма SetField (PITFALLS §5)
    },
    items: [],
  };
  const context = await contextOf(DebugActorSheet, actor);
  assert.deepEqual(context.aptitudeChoices.filter((c) => c.checked).map((c) => c.id), ["general", "ws"],
    "отмечены ровно склонности из Set (Set.has, не includes по массиву)");
  const html = compileTemplate("templates/actor/debug-sheet.hbs")(context);
  assert.ok(html.includes('<option value="general" selected>'), "general отмечен");
  assert.ok(html.includes('<option value="ws" selected>'), "ws отмечен");
  assert.ok(html.includes('<option value="ag" >'), "ag не отмечен");
});

test("OW-UI-ATTACK-SLICE F-11: перезарядка и заклинивание — только Мастеру (debug-sheet.hbs)", () => {
  const compile = compileTemplate("templates/actor/debug-sheet.hbs");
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
  const gm = compile({ ...sheetContext, isGM: true });
  assert.ok(gm.includes('data-action="reload"'), "«Перезарядить» видна Мастеру");
  assert.ok(gm.includes('data-action="toggleJammed"'), "флажок «Заклинило» виден Мастеру");
  const player = compile({ ...sheetContext, isGM: false });
  assert.ok(!player.includes('data-action="reload"'), "«Перезарядить» скрыта");
  assert.ok(!player.includes('data-action="toggleJammed"'), "флажок «Заклинило» скрыт");
  assert.ok(player.includes('data-action="attack"'), "«Атаковать» доступна всем");
  assert.ok(player.includes('data-action="openItem"'), "«Открыть» доступна всем");
  assert.ok(player.includes('data-action="deleteItem"'), "«Удалить» доступна всем");
  assert.ok(player.includes('data-action="toggleEquipped"'), "«Надета» брони доступна всем");
});

test("OW-UI-ATTACK-SLICE F-10: damage.hbs помечает replaced-кость по полю каждой кости", () => {
  const compile = compileTemplate("templates/chat/damage.hbs");
  const hit = (dice) => ({
    zone: "body", dice, raw: 12, pen: 0, tb: 3, dealt: 9, fury: true, write: 9,
    critAdded: 0, critEffect: null, furyEffect: null,
  });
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

// Q260-2 (C-070): контракт v14 — и value, и selected у <select> — СТРОКИ (мутация «вернуть числовой контракт» роняет тест)
test("OW-UI-ATTACK-SLICE Q260-2 (C-070): damageSizeChoices[].value и damageSizeSelected — строки", async () => {
  const item = {
    type: "weapon", name: "Кубатурное оружие",
    system: { class: "melee", range: 0, rof: { single: true, semi: 0, full: 0 },
      damage: { n: 1, s: 5, flat: 0, type: "impact" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false },
  };
  const context = await contextOf(DebugItemSheet, item);
  assert.ok(Array.isArray(context.damageSizeChoices) && context.damageSizeChoices.length === 2, "два варианта кубатуры");
  for (const c of context.damageSizeChoices) {
    assert.equal(typeof c.value, "string", `value «${c.value}» — строка (контракт selectOptions v14)`);
  }
  assert.equal(typeof context.damageSizeSelected, "string", "damageSizeSelected — строка");
  assert.equal(context.damageSizeSelected, "5", "damage.s 5 → «5»");
  // у брони damage нет — damageSizeSelected undefined, шаблон не должен упасть
  const armourCtx = await contextOf(DebugItemSheet, {
    type: "armour", name: "Флак", system: { ap: 4, locations: ["body"], type: "flak", layer: 0, equipped: true },
  });
  assert.equal(armourCtx.damageSizeSelected, undefined, "у брони damage нет — selected undefined");
});

// Q-259 (в, C-070): лист актёра — docName равен имени актёра, у поля имени есть required
test("OW-UI-ATTACK-SLICE Q-259 (C-070): лист актёра — docName из актёра, имя required", async () => {
  const actor = {
    type: "character", name: "Сержант Келлер",
    system: {
      characteristics, wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4,
      skills: { dodge: { rank: 0 }, parry: { rank: 0 } },
    },
    items: [],
  };
  const context = await contextOf(DebugActorSheet, actor);
  assert.equal(context.docName, "Сержант Келлер", "docName равен имени актёра (мутация: убрать docName — тест падает)");
  const html = compileTemplate("templates/actor/debug-sheet.hbs")(context);
  assert.ok(html.includes('<input type="text" name="name" value="Сержант Келлер" required>'),
    "поле имени актёра: значение из docName и required (мутация: удалить required — тест падает)");
});
