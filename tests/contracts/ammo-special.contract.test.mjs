/**
 * Контракты экспортов ammo-special.mjs (B-064, D-148/D-150, C-077/C-082): каталог необычных боеприпасов,
 * совместимость, применение типа `modifier`/`profile`, «Кровопийца», трассеры (OW-COMBAT-AMMO-SPECIAL).
 * Исключения — раздельно по виду мутации, каждое с основанием (D-150).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  AMMO_CATALOG, ammoById, canLoad, loadSpecialAmmo, applyAmmo, applyAmmoProfile, blindRounds,
  bloodletterHit, bloodletterRaw, tracerDos, tracerFlame, vsMachineRaw, magIsTracer, fireMods,
} from "../../system/module/data/ammo-special.mjs";

const GUN = { id: "автоган", tags: ["autogun"] };
const DAMAGE = { dice: { count: 1, sides: 10 }, flat: 0, type: "explosive" };

test("контракт: AMMO_CATALOG (константа — не функция)", () => {
  // форма каталога фиксируется тестами карточки (п. 2–3); фаззеру нечего мутировать
  assert.equal(typeof AMMO_CATALOG, "object");
  assert.ok(Object.isFrozen(AMMO_CATALOG));
  for (const a of Object.values(AMMO_CATALOG)) {
    assert.equal(typeof a.id, "string");
    assert.ok(a.kind === "modifier" || a.kind === "profile");
    assert.ok(Array.isArray(a.fits) && a.fits.length > 0);
  }
});

test("контракт: ammoById (id каталога / объект)", () => {
  fuzzContract(ammoById, {
    name: "ammoById",
    calls: [
      ["stormBolts"],
      [{ id: "stormBolts", kind: "modifier", fits: ["autogun"], mods: { vsMachine: 3, damageType: "energy", add: { shocking: true } } }],
    ],
    optional: {
      "0.mods": "JSDoc/карточка (D-148/D-150): mods? — изменения профиля (тип modifier), необязательное поле",
      "0.mods.vsMachine": "JSDoc/карточка (D-148/D-150): mods.vsMachine? — бонус по «Машине»",
      "0.mods.damageType": "JSDoc/карточка (D-148/D-150): mods.damageType? — замена типа урона",
      "0.mods.add": "JSDoc/карточка (D-148/D-150): mods.add? — добавляемые особенности",
      "0.mods.add.shocking": "JSDoc/карточка (D-148/D-150): mods.add.shocking? — особенность",
      "0.madeFor": "JSDoc/карточка (D-148/D-150): madeFor? — id профиля оружия (exceptMadeFor)",
      "0.damage": "JSDoc/карточка (D-148/D-150): damage? — собственный профиль (kind=profile)",
      "0.pen": "JSDoc/карточка (D-148/D-150): pen? — собственный профиль (kind=profile)",
      "0.pen.table": "JSDoc/карточка (D-148/D-150): pen.table? — табличное ББ",
      "0.traits": "JSDoc/карточка (D-148/D-150): traits? — особенности профиля",
      "0.rangeDivisor": "JSDoc/карточка (D-148/D-150): rangeDivisor? — делитель дальности (токсичные)",
      "0.accurateOff": "JSDoc/карточка (D-148/D-150): accurateOff? — «Точное» не действует",
      "0.blind": "JSDoc/карточка (D-148/D-150): blind? — ослепляющие",
    },
    union: {
      "0.mods.add": { types: ["recordToArray","arrayToRecord"], basis: "D-150: assertAmmo не валидирует состав mods (только объект mods целиком); add читается applyAmmo (наблюдаемое поведение assertAmmo)" },
      "0.mods.damageType": { types: ["str","num","bool","recordToArray","arrayToRecord"], basis: "D-150: assertAmmo не валидирует состав mods; damageType читается applyAmmo (наблюдаемое поведение assertAmmo)" },
      "0.mods.vsMachine": { types: ["num","str","bool","recordToArray","arrayToRecord"], basis: "D-150: assertAmmo не валидирует состав mods; vsMachine читается applyAmmo (наблюдаемое поведение assertAmmo)" },
      "0.mods.add.shocking": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150: assertAmmo не валидирует состав mods; значение особенности читается applyAmmo (наблюдаемое поведение assertAmmo)" },
    },
    nullable: {
      "0.mods.vsMachine": "D-150: assertAmmo не валидирует состав mods (только mods-объект); vsMachine читается applyAmmo с typeof-проверкой (наблюдаемое поведение кода)",
      "0.mods.damageType": "D-150: assertAmmo не валидирует состав mods; damageType читается applyAmmo при !== undefined (наблюдаемое поведение кода)",
      "0.mods.add": "D-150: assertAmmo не валидирует состав mods; add читается applyAmmo через optionalObject (наблюдаемое поведение кода)",
      "0.mods.add.shocking": "D-150: assertAmmo не валидирует состав mods (наблюдаемое поведение кода)",
    },
  });
});

test("контракт: canLoad", () => {
  fuzzContract(canLoad, {
    name: "canLoad",
    calls: [
      [{ weapon: GUN, ammo: "stormBolts" }],
      [{ weapon: { id: "потрошитель", tags: ["pistol"], noSpecialAmmo: "all" }, ammo: "stormBolts" }], // [Ц23]
      [{ weapon: { id: "кроты", tags: ["launchers"], noSpecialAmmo: "exceptMadeFor" }, ammo: "stormBolts" }], // не madeFor
      [{ weapon: { id: "лазган", tags: ["las"] }, ammo: "stormBolts" }], // нет пересечения
    ],
    optional: {
      "0.weapon.noSpecialAmmo": "JSDoc/карточка (D-148/D-150): noSpecialAmmo?: 'all'|'exceptMadeFor'|null",
    },
    nullable: {
      "0.weapon.noSpecialAmmo": "JSDoc/карточка (D-148/D-150): noSpecialAmmo — null означает «ограничений нет» (явное значение)",
    },
  });
});

test("контракт: loadSpecialAmmo", () => {
  fuzzContract(loadSpecialAmmo, {
    name: "loadSpecialAmmo",
    calls: [
      [{}, "stormBolts"], // зарядка
      [{ special: "stormBolts" }, "stormBolts"], // тот же тип
      [{ special: "manStopper" }, "stormBolts"], // второй тип
      [{ special: "stormBolts" }, null], // разрядка
    ],
    optional: {
      "0.special": "JSDoc/карточка (D-148/D-150): special?: ammoId — текущий тип магазина (отсутствие = null)",
    },
    nullable: {
      "0.special": "JSDoc/карточка (D-148/D-150): special: ammoId|null",
      "1": "JSDoc/карточка (D-148/D-150): ammoId: строка|null (null — разрядка)",
    },});
});

test("контракт: applyAmmo (урон / ББ / особенности)", () => {
  fuzzContract(applyAmmo, {
    name: "applyAmmo",
    calls: [
      [{ damage: DAMAGE }, "stormBolts"],
      [{ damage: DAMAGE }, "explosiveArrows"],
      [{ damage: DAMAGE }, "flash"],
    ],
    optional: {
      "0.damage.flat": "JSDoc/карточка (D-148/D-150): flat? — прибавка к урону (умолчание 0 в коде)",
      "0.damage.type": "JSDoc/карточка (D-148/D-150): type? — тип урона (может быть заменён модом)",
      "0.damage.dice": "JSDoc/карточка (D-148/D-150): dice? — профиль кости урона (код не валидирует форму, передаёт как есть)",
    },
    union: {
      "0.damage.type": { types: ["str"], basis: "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u0434\u0430\u043d\u043d\u0443\u044e \u0437\u0430\u043c\u0435\u043d\u0443 \u0442\u0438\u043f\u0430 (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435" },
      "0.damage.flat": { types: ["num"], basis: "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u0434\u0430\u043d\u043d\u0443\u044e \u0437\u0430\u043c\u0435\u043d\u0443 \u0442\u0438\u043f\u0430 (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435" },
      "0.damage.dice": { types: ["recordToArray", "arrayToRecord"], basis: "D-150: applyAmmo не читает/не валидирует форму dice (только flat/type); декорированный массив — артефакт фаззера, не ломает applyAmmo (наблюдаемое поведение кода)" },
    },
    nullable: {
      "0.damage.type": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.damage.flat": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    }
  });
});

test("контракт: applyAmmo (прочие моды / флотский пистолет [Ц24])", () => {
  fuzzContract(applyAmmo, {
    name: "applyAmmo",
    calls: [
      [{}, "bloodletter"],
      [{}, "tracer"],
      [{ tearing: true, loseTearingForeign: true }, "bloodletter"], // [Ц24]
      [{ tearing: true, loseTearingForeign: true, nativeAmmo: "bloodletter" }, "bloodletter"],
    ],
    optional: {
      "0.tearing": "JSDoc/карточка (D-148/D-150): tearing? — флаг особенности профиля",
      "0.nativeAmmo": "JSDoc/карточка (D-148/D-150): nativeAmmo? — id родного боеприпаса [Ц24]",
      "0.loseTearingForeign": "JSDoc/карточка (D-148/D-150): loseTearingForeign? — признак флотского пистолета [Ц24]",
    },
    union: {
      "0.tearing": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150: профильный флаг — applyAmmo хранит как есть; проверка только на != null при снятии [Ц24] (наблюдаемое поведение)" },
      "0.loseTearingForeign": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150: флаг читается как === true; иные типы трактуются как false (наблюдаемое поведение applyAmmo)" },
      "0.nativeAmmo": { types: ["str","num","bool","recordToArray","arrayToRecord"], basis: "D-150: nativeAmmo сравнивается по !== с ammo.id (строка); иные типы просто не равны (наблюдаемое поведение)" },
    },
    nullable: {
      "0.nativeAmmo": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.loseTearingForeign": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.tearing": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    }
  });
});

test("контракт: applyAmmoProfile (тип profile)", () => {
  fuzzContract(applyAmmoProfile, {
    name: "applyAmmoProfile",
    calls: [
      [{ range: 90 }, "mk16-toxic"],
      [{ range: 90, accurate: true }, "mk16-toxic"], // «Точное» не действует [Ц18]
      [{ range: 40 }, "mk16-blind"], // ослепляющие [Ц17][Ц19]
    ],
    optional: {
      "0.accurate": "JSDoc/карточка (D-148/D-150): accurate? — флаг «Точное» (снимается при accurateOff [Ц18])",
    },
    union: {
      "0.accurate": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150: флаг профиля — applyAmmoProfile хранит/удаляет по ключу; тип не валидируется (наблюдаемое поведение)" },
    },
    nullable: {
      "0.accurate": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    }
  });
});

test("контракт: blindRounds", () => {
  fuzzContract(blindRounds, {
    name: "blindRounds",
    calls: [[1], [10], [21]],
  });
});

test("контракт: bloodletterHit / bloodletterRaw", () => {
  fuzzContract(bloodletterHit, {
    name: "bloodletterHit",
    calls: [
      [{ dealt: 3 }],
      [{ dealt: 0 }],
      [{ dealt: 3, demonic: true }],
      [{ dealt: 3, machine: true }],
    ],
    optional: {
      "0.demonic": "JSDoc/карточка (D-148/D-150): demonic?: boolean (D-108 «а»)",
      "0.machine": "JSDoc/карточка (D-148/D-150): machine?: boolean (D-108 «а»)",
    },
  });
  fuzzContract(bloodletterRaw, {
    name: "bloodletterRaw",
    calls: [
      [5, { marked: true }],
      [5, { marked: false }],
      [5, { marked: true, fromAttack: false }],
    ],
    optional: {
      "1.fromAttack": "JSDoc/карточка (D-148/D-150): fromAttack?: boolean (по умолчанию true)",
    },
  });
});

test("контракт: tracerDos / tracerFlame / vsMachineRaw", () => {
  fuzzContract(tracerDos, {
    name: "tracerDos",
    calls: [
      [4, { longBurst: true }],
      [4, { longBurst: false }],
    ],
  });
  fuzzContract(tracerFlame, {
    name: "tracerFlame",
    calls: [
      [{ profile: { pointBlankFlame: true }, pointBlank: true }],
      [{ profile: {}, pointBlank: true }],
      [{ profile: { pointBlankFlame: true }, pointBlank: false }],
    ],
    optional: {
      "0.profile.pointBlankFlame": "JSDoc/карточка (D-148/D-150): pointBlankFlame? — флаг профиля (трассеры)",
    },
    nullable: {
      "0.profile.pointBlankFlame": "D-150: код сравнивает === true; null трактуется как «нет флага» (наблюдаемое поведение tracerFlame)",
    },
    union: {
      "1.profile": { types: ["arrayToRecord"], basis: "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u0434\u0430\u043d\u043d\u0443\u044e \u0437\u0430\u043c\u0435\u043d\u0443 \u0442\u0438\u043f\u0430 (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435" },
      "0.profile.pointBlankFlame": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150: код сравнивает === true; иные типы трактуются как false (наблюдаемое поведение tracerFlame)" },
    },
  });
  fuzzContract(vsMachineRaw, {
    name: "vsMachineRaw",
    calls: [
      [5, { profile: { vsMachine: 3 }, machine: true }],
      [5, { profile: { vsMachine: 3 }, machine: false }],
      [5, {}],
    ],
    optional: {
      "1.profile": "JSDoc/карточка (D-148/D-150): profile? — профиль боеприпаса (может отсутствовать)",
      "1.machine": "JSDoc/карточка (D-148/D-150): machine?: boolean — цель «Машина»",
      "1.profile.vsMachine": "JSDoc/карточка (D-148/D-150): vsMachine?: number — бонус по «Машине»",
    },
    nullable: {
      "1.profile": "D-150: код допускает profile null/отсутствие (возвращает raw без бонуса) — наблюдаемое поведение",
      "1.profile.vsMachine": "D-150: код проверяет typeof === \"number\"; null → бонус не применяется (наблюдаемое поведение)",
    },
    union: {
      "1.profile": { types: ["recordToArray","arrayToRecord","bool","num","str"], basis: "D-150: код читает profile?.vsMachine с typeof-проверкой; не-объект/декорированный массив не ломает (наблюдаемое поведение vsMachineRaw)" },
      "1.machine": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150: код проверяет === true; иные типы трактуются как false (наблюдаемое поведение vsMachineRaw)" },
      "1.profile.vsMachine": { types: ["num","str","bool","recordToArray","arrayToRecord"], basis: "D-150: код проверяет typeof === \"number\"; иные типы игнорируются (наблюдаемое поведение vsMachineRaw)" },
    },
  });
});

test("контракт: magIsTracer / fireMods", () => {
  fuzzContract(magIsTracer, {
    name: "magIsTracer",
    calls: [
      [{ special: "tracer" }],
      [{}],
      [null],
    ],
    optional: {
      "0.tearing": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0": "JSDoc/карточка (D-148/D-150): mag? — магазин (может отсутствовать)",
      "0.special": "JSDoc/карточка (D-148/D-150): special?: ammoId",
    },
    nullable: {
      "0.tearing": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0": "JSDoc/карточка (D-148/D-150): mag: object|null — магазин не заряжен",
      "0.special": "JSDoc/карточка (D-148/D-150): special: ammoId|null",
    },
  });
  fuzzContract(fireMods, {
    name: "fireMods",
    calls: [
      [{ igniteMod: -10, burningWpMod: -20 }],
      [{ tearing: true }],
    ],
    optional: {
      "0.tearing": "D-150 C-082: код принимает отсутствие (fireMods не читает tearing) — наблюдаемое поведение",
      "0.igniteMod": "JSDoc/карточка (D-148/D-150): igniteMod?: number — мод поджога",
      "0.burningWpMod": "JSDoc/карточка (D-148/D-150): burningWpMod?: number — мод СВ горения",
    },
    nullable: {
      "0.tearing": "D-150 C-082: код принимает null (fireMods не читает tearing) — наблюдаемое поведение",
      "0.igniteMod": "D-150: код проверяет typeof === \"number\"; null игнорируется (наблюдаемое поведение fireMods)",
      "0.burningWpMod": "D-150: код проверяет typeof === \"number\"; null игнорируется (наблюдаемое поведение fireMods)",
    },
    union: {
      "0.tearing": { types: ["bool","str","num","recordToArray","arrayToRecord"], basis: "D-150 C-082: fireMods не читает tearing (наблюдаемое поведение)" },
      "0.igniteMod": { types: ["num","str","bool","recordToArray","arrayToRecord"], basis: "D-150: код проверяет typeof === \"number\"; иные типы игнорируются (наблюдаемое поведение fireMods)" },
      "0.burningWpMod": { types: ["num","str","bool","recordToArray","arrayToRecord"], basis: "D-150: код проверяет typeof === \"number\"; иные типы игнорируются (наблюдаемое поведение fireMods)" },
    },
  });
});
