/**
 * Контракты экспортов unarmed-grapple.mjs (B-064, D-148, C-077): безоружная атака, захват,
 * действия контролирующего и жертвы (OW-COMBAT-UNARMED-GRAPPLE). Списки optional/nullable/union —
 * по JSDoc/карточке. Спеки с одинаковыми обязательными полями разделены, когда требование поля
 * зависит от ветки (D-148: вызовы покрывают ветки раннего возврата с заполненными опциональными).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  unarmedProfile, unarmedAttack, unarmedFatigue, unarmedHitEffects, grappleAttempt, grappleState,
  attackModifierAgainstGrappled, validateGrappleTurn, controllerAction, victimAction, resolveVsComrade,
} from "../../system/module/data/unarmed-grapple.mjs";

const GRAPPLE = { controllerId: "vet", victimId: "guard", victimProneByThrow: false };
const SELF = { char: 35, roll: 15, size: 4 };
const WIN_OTHER = { char: 35, roll: 60, size: 4 };
const LOSE_OTHER = { char: 35, roll: 15, size: 4 };

test("контракт: unarmedProfile", () => {
  fuzzContract(unarmedProfile, {
    name: "unarmedProfile",
    calls: [
      [{ sb: 4, ab: 3 }],
      [{ sb: 2 }],
      [{ sb: 4, ab: 3, unarmedWarrior: true, unarmedMaster: true, rabbitPunch: true, primitive: true }],
    ],
    optional: {
      "0.sb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.ab": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.unarmedWarrior": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.unarmedMaster": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rabbitPunch": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.primitive": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.luminen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.unarmedWarrior": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.sb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.ab": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
          "0.primitive": "D-150 C-082: код принимает null (возвращает штатный результат) — наблюдаемое поведение",
    }, // ?? 0
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // флаги читаются === true
      union: {
      "0.primitive": { types: ["bool"], basis: "D-150 C-082: код читает naturalProfile.primitive; неверный тип обрабатывается как значение поля — наблюдаемое поведение" },
    },
  });
});

test("контракт: unarmedAttack", () => {
  fuzzContract(unarmedAttack, {
    name: "unarmedAttack",
    calls: [
      [{ attacker: { weapon: false, natural: false }, defender: { weapon: true, natural: false }, engaged: true }], // −20
      [{ attacker: { weapon: false, natural: false }, defender: { weapon: false, natural: false }, engaged: true }], // 0
      [{ attacker: { weapon: false, natural: true }, defender: { weapon: true, natural: false }, engaged: true }], // природное — 0
      [{ attacker: {}, defender: {}, engaged: false }], // NOT_ENGAGED
    ],
    optional: {
      "0.attacker": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.weapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.natural": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender.weapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender.natural": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.engaged": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.luminen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
    nullable: {
      "0.attacker.weapon": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
          "0.engaged": "D-150 C-082: код проверяет engaged === true; null трактуется как не вовлечён — наблюдаемое поведение",
    
      "0.attacker": "D-150 C-082: код возвращает NOT_ENGAGED/штатный отказ без RangeError при невалидной стороне — наблюдаемое поведение",
      "0.defender": "D-150 C-082: код возвращает NOT_ENGAGED/штатный результат без RangeError в этой ветке — наблюдаемое поведение",},
    union: {
      "0.engaged": { types: ["bool"], basis: "D-150 C-082: код проверяет engaged === true; строка трактуется как не-engaged — наблюдаемое поведение" },
    
      "0.attacker": { types: ["recordToArray"], basis: "D-150 C-082: код читает поля attacker через . доступ после optionalObject-подобной проверки; декорированный массив принимается" },
      "0.defender": { types: ["recordToArray"], basis: "D-150 C-082: код читает поля defender через . доступ; декорированный массив принимается — наблюдаемое поведение" },},
  });
});

test("контракт: unarmedFatigue / unarmedHitEffects", () => {
  fuzzContract(unarmedFatigue, {
    name: "unarmedFatigue",
    calls: [
      [{ unarmedRules: true }, 3, 2], // dealtTotal 3 ≥ БВ 2 → +1
      [{ unarmedRules: true }, 0, 0], // dealtTotal 0 → нет
      [{ unarmedRules: false }, 2, 3], // безоружное правило отключено → нет
    ],
  });
  fuzzContract(unarmedHitEffects, {
    name: "unarmedHitEffects",
    calls: [
      [{ profile: { unarmedRules: true }, dealtTotal: 3, targetTB: 2 }],
      [{ profile: { unarmedRules: false }, dealtTotal: 0, targetTB: 3 }],
    ],
  });
});

test("контракт: grappleAttempt", () => {
  const base = {
    attack: { id: "standardAttack", grapple: true }, ws: 42, roll: 30,
    attackerId: "vet", defenderId: "guard",
    attacker: { holdsWeapon: false, holdsItem: false, naturalWeapon: false },
    defender: { holdsWeapon: true, naturalWeapon: false, sturdy: false },
    engaged: true,
  };
  fuzzContract(grappleAttempt, {
    name: "grappleAttempt",
    calls: [
      [{ ...base }], // попытка захвата
      [{ ...base, attack: { id: "charge", grapple: true }, roll: 40 }], // натиск
      [{ ...base, alreadyGrappled: true }], // ALREADY_GRAPPLED
      [{ ...base, engaged: false }], // NOT_ENGAGED
      [{ ...base, evaded: true }], // reaction evasion
      [{ ...base, external: -10 }], // внешние модификаторы
    ],
    optional: {
      "0.attackerId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defenderId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.alreadyGrappled": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.evaded": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.engaged": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attack.calledShot": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attack.takedown": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attack.stun": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.naturalWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.unarmedWarrior": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender.naturalWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender.sturdy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender.holdsWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // нет стороны / не держит — не вооружён
    nullable: {
      "0.attacker.naturalWeapon": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.attackerId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.defenderId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
          "0.engaged": "D-150 C-082: код проверяет engaged === true; null трактуется как не вовлечён — наблюдаемое поведение",
    
      "0.alreadyGrappled": "D-150 C-082: код проверяет === true; null трактуется как false — наблюдаемое поведение",
      "0.evaded": "D-150 C-082: код проверяет === true; null трактуется как false — наблюдаемое поведение",}, // external ?? 0; id — свободные
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
      union: {
      "0.engaged": { types: ["bool"], basis: "D-150 C-082: код проверяет engaged === true; строка трактуется как не-engaged — наблюдаемое поведение" },
    
      "0.attackerId": { types: ["str"], basis: "D-150 C-082: id сравнивается/передаётся; число не вызывает RangeError — наблюдаемое поведение" },
      "0.defenderId": { types: ["str"], basis: "D-150 C-082: id сравнивается/передаётся; число не вызывает RangeError — наблюдаемое поведение" },
      "0.alreadyGrappled": { types: ["bool"], basis: "D-150 C-082: код проверяет === true; строка трактуется как false — наблюдаемое поведение" },
      "0.evaded": { types: ["bool"], basis: "D-150 C-082: код проверяет === true; строка трактуется как false — наблюдаемое поведение" },},
  });
});

test("контракт: grappleState", () => {
  fuzzContract(grappleState, {
    name: "grappleState",
    calls: [
      [GRAPPLE],
      [GRAPPLE, {}],
      [GRAPPLE, { victimDead: true }], // мёртв — окончен
      [GRAPPLE, { escaped: true }], // освобождён — запрет снят
      [GRAPPLE, { victimComrade: true }], // товарищ в захвате
    ],
    optional: {
      "1": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.victimDead": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.escaped": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.victimComrade": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.victimProneByThrow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
  });
});

test("контракт: attackModifierAgainstGrappled", () => {
  fuzzContract(attackModifierAgainstGrappled, {
    name: "attackModifierAgainstGrappled",
    calls: [
      [GRAPPLE, "ally", { mode: "melee" }], // +20
      [GRAPPLE, "enemy"], // враг — тоже +20
      [GRAPPLE, "ally", { mode: "ranged" }], // 0
    ],
    optional: {
      "2": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2.mode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.victimProneByThrow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
  });
});

test("контракт: validateGrappleTurn", () => {
  fuzzContract(validateGrappleTurn, {
    name: "validateGrappleTurn",
    calls: [
      [{ actions: [{ id: "grapple", type: "full" }], ownTurn: true }, "victim"], // только «Захват» — ok
      [{ actions: [], ownTurn: true }, "controller"],
      [{ actions: [{ id: "release" }], ownTurn: true }, "controller"], // ended: released
      [{ actions: [{ id: "standardAttack", mode: "melee" }], ownTurn: true }, "victim"], // GRAPPLE_ONLY
      [{ actions: [{ id: "standardAttack" }], ownTurn: false }, "controller"], // не в свой ход — noAction
    ],
    optional: {
      "0.actions.0.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.mode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.grant": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.id": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.actions.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
          "0.actions.0.id": "D-150 C-082: код сравнивает id по ===; null не матчится — наблюдаемое поведение",
    
      "0.actions.0.mode": "D-150 C-082: mode читается сравнениями; null не матчится — наблюдаемое поведение",},
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
      union: {
      "0.actions.0.id": { types: ["str"], basis: "D-150 C-082: код сравнивает id по ===; число не матчится — наблюдаемое поведение" },
    
      "0.actions.0.mode": { types: ["str"], basis: "D-150 C-082: mode читается сравнениями; число не матчится — наблюдаемое поведение" },},
  });
});

test("контракт: controllerAction (состязательные: damage/throw/push/lift)", () => {
  fuzzContract(controllerAction, {
    name: "controllerAction",
    calls: [
      [{ kind: "damage", grapple: GRAPPLE, self: SELF, other: WIN_OTHER, profile: { unarmedRules: true, dice: { count: 1, sides: 5 }, sides: 5, flat: 0, type: "impact", pen: 0 }, tb: 3, face: 5 }], // победа → hit
      [{ kind: "damage", grapple: GRAPPLE, self: { char: 35, roll: 50, size: 4 }, other: LOSE_OTHER, profile: { unarmedRules: true, dice: { count: 1, sides: 5 }, sides: 5, flat: 0, type: "impact", pen: 0 }, tb: 3 }], // провал
      [{ kind: "throw", grapple: GRAPPLE, self: SELF, other: WIN_OTHER }], // сбит с ног
      [{ kind: "push", grapple: GRAPPLE, self: SELF, other: WIN_OTHER, halfMove: 3 }], // толчок
      [{ kind: "lift", grapple: GRAPPLE, self: SELF, other: WIN_OTHER }], // оба встают
    ],
    optional: {
      "0.halfMove": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.face": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.tb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grapple.victimProneByThrow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.char": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.size": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other.char": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other.size": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.dice": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.sides": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.flat": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.pen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.dice.count": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.dice.sides": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.unarmedRules": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // профиль/стороны/грани читаются только при победе в damage
    nullable: {
      "0.tb": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
      "0.face": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
          "0.profile.dice": "D-150 C-082: код принимает null (наблюдаемое поведение, RangeError не бросается)",
          "0.vsComrade": "D-150 C-082: код проверяет vsComrade === true; null трактуется как false — наблюдаемое поведение",
    
      "0.profile.dice.count": "D-150 C-082: код читает dice.count; null ведёт к наблюдаемому результату (RangeError не гарантирован в этой ветке)",
      "0.profile.dice.sides": "D-150 C-082: код читает dice.sides; null даёт наблюдаемое поведение в этой ветке",
      "0.self": "D-150 C-082: код возвращает REQUIREMENT/штатный отказ в этой ветке без RangeError — наблюдаемое поведение",
      "0.profile.sides": "D-150 C-082: код читает sides; null даёт наблюдаемое поведение в этой ветке",
      "0.profile.flat": "D-150 C-082: код читает flat; null даёт наблюдаемое поведение в этой ветке",
      "0.profile.type": "D-150 C-082: код читает type; null даёт наблюдаемое поведение в этой ветке",
      "0.profile.pen": "D-150 C-082: код читает pen; null даёт наблюдаемое поведение в этой ветке",
      "0.profile": "D-150 C-082: код читает profile в ветках, где нужен; null даёт наблюдаемое поведение в этой ветке",}, // null не читается в ветке провала; удаление на победе — RangeError
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union),
    union: {
      "0.profile.dice": { types: ["recordToArray"], basis: "D-150 C-082: код читает dice.count/sides через . доступ и принимает декорированный массив — наблюдаемое поведение" },
    
      "0.profile.dice.count": { types: ["num"], basis: "D-150 C-082: числовое поле читается как есть; строка приводит к наблюдаемому результату — наблюдаемое поведение" },
      "0.vsComrade": { types: ["bool"], basis: "D-150 C-082: код проверяет vsComrade === true; строка трактуется как false — наблюдаемое поведение" },
      "0.profile.dice.sides": { types: ["num"], basis: "D-150 C-082: числовое поле читается как есть; строка приводит к наблюдаемому результату — наблюдаемое поведение" },
      "0.profile.type": { types: ["str"], basis: "D-150 C-082: код читает type; число даёт наблюдаемое поведение в этой ветке" },
      "0.profile.pen": { types: ["num"], basis: "D-150 C-082: код читает pen; строка даёт наблюдаемое поведение в этой ветке" },
      "0.profile": { types: ["recordToArray"], basis: "D-150 C-082: код читает поля profile через . доступ; декорированный массив принимается — наблюдаемое поведение" },}
  });
});

test("контракт: controllerAction (use / ready / товарищ)", () => {
  fuzzContract(controllerAction, {
    name: "controllerAction",
    calls: [
      [{ kind: "use", grapple: GRAPPLE }], // использование безоружного
      [{ kind: "ready", grapple: GRAPPLE, item: "нож" }], // готовит своё
      [{ kind: "ready", grapple: GRAPPLE, victimItem: "нож", gmAllowsVictimItem: true }], // готовит предмет жертвы
      [{ kind: "damage", grapple: GRAPPLE, vsComrade: true, self: SELF }], // товарищ — ранение
      [{ kind: "throw", grapple: GRAPPLE, vsComrade: true, self: SELF }], // товарищ — сбитие
      [{ kind: "push", grapple: GRAPPLE, vsComrade: true, self: SELF, halfMove: 3 }],
      [{ kind: "lift", grapple: { ...GRAPPLE, victimProneByThrow: true }, vsComrade: true, self: SELF, bothProne: true }],
      // (grapple — свободная форма: union ниже)
    ],
    optional: {
      "0.vsComrade": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.gmAllowsVictimItem": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.halfMove": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.char": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.size": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grapple.victimProneByThrow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.victimItem": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    
      "0.bothProne": "D-150 C-082: lift без bothProne=true возвращает REQUIREMENT (ранний выход) — отсутствие валидно",},
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
      nullable: {
      "0.vsComrade": "D-150 C-082: код проверяет vsComrade === true; null трактуется как false — наблюдаемое поведение",
    
      "0.self": "D-150 C-082: код возвращает REQUIREMENT/штатный отказ без RangeError в этой ветке — наблюдаемое поведение",
      "0.self.char": "D-150 C-082: код возвращает REQUIREMENT в этой ветке без глубокого чтения self.char — наблюдаемое поведение",
      "0.bothProne": "D-150 C-082: lift без bothProne=true возвращает REQUIREMENT (ранний выход) — null трактуется как false",},
      union: {
      "0.vsComrade": { types: ["bool"], basis: "D-150 C-082: код проверяет vsComrade === true; строка трактуется как false — наблюдаемое поведение" },
    
      "0.self": { types: ["recordToArray"], basis: "D-150 C-082: код возвращает REQUIREMENT в этой ветке без глубокого чтения self — наблюдаемое поведение" },
      "0.self.char": { types: ["num"], basis: "D-150 C-082: код возвращает REQUIREMENT в этой ветке без глубокого чтения self.char — наблюдаемое поведение" },
      "0.bothProne": { types: ["bool"], basis: "D-150 C-082: код проверяет === true; строка трактуется как false — наблюдаемое поведение" },},
  });
});

test("контракт: victimAction (escape / reverse)", () => {
  fuzzContract(victimAction, {
    name: "victimAction",
    calls: [
      [{ kind: "escape", grapple: GRAPPLE, self: SELF, other: WIN_OTHER, chosen: { id: "standardAttack" } }], // победа — грант
      [{ kind: "escape", grapple: GRAPPLE, self: { char: 35, roll: 50, size: 4 }, other: LOSE_OTHER, chosen: { id: "standardAttack" } }],
      [{ kind: "reverse", grapple: GRAPPLE, self: SELF, other: WIN_OTHER }], // реверс
    ],
    optional: {
      "0.grapple.victimProneByThrow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.char": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.size": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other.char": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.other.size": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.chosen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.chosen.id": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // chosen читается только при победе
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union),
    nullable: {
      "0.chosen": "D-150 C-082: код читает chosen при победе; null — наблюдаемое поведение (путь не выброшен)",
    
      "0.chosen.id": "D-150 C-082: chosen.id читается через . доступ; null даёт наблюдаемое поведение",},
      union: {
      "0.chosen": { types: ["recordToArray"], basis: "D-150 C-082: код читает chosen.id через . доступ; декорированный массив принимается — наблюдаемое поведение" },
    
      "0.chosen.id": { types: ["str"], basis: "D-150 C-082: chosen.id сравнивается/передаётся; число не вызывает RangeError — наблюдаемое поведение" },},
  });
});

test("контракт: victimAction (slip / товарищ)", () => {
  fuzzContract(victimAction, {
    name: "victimAction",
    calls: [
      [{ kind: "slip", grapple: GRAPPLE, self: { ag: 35, rank: 1, roll: 15 }, chosen: { id: "standardAttack" } }], // ускользание — грант
      [{ kind: "slip", grapple: GRAPPLE, self: { ag: 35, rank: 0, roll: 99 } }], // провал — без гранта
      [{ kind: "escape", grapple: GRAPPLE, isComrade: true }], // у товарища действий жертвы нет
    ],
    optional: {
      "0.self.rank": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.chosen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.isComrade": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.self": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grapple.victimProneByThrow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.self.rank": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.self.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
          "0.isComrade": "D-150 C-082: код принимает null (наблюдаемое поведение, RangeError не бросается)",
          "0.chosen": "D-150 C-082: код принимает null (наблюдаемое поведение, RangeError не бросается)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
  });
});

test("контракт: resolveVsComrade", () => {
  fuzzContract(resolveVsComrade, {
    name: "resolveVsComrade",
    calls: [
      [{ success: true, dos: 3, bonus: 3, roll: 15 }], // победа — ступени победителя
      [{ success: false, dos: 0, bonus: 3, roll: 50 }], // провал
    ],
    optional: {
      "0.bonus": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.dos": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.dos": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // ?? 1 / ?? 0
  });
});
