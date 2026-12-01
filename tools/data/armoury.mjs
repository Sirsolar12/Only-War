import { makeItemDoc } from "../pack-helpers.mjs";

const qMap = (...pairs) => {
  const out = {};
  for (const [k, v = null] of pairs) out[k] = { value: v === null ? null : Number(v) };
  return out;
};
const rof = (single = true, semi = 0, full = 0) => ({ single, semi, full });

export function buildArmouryDocs() {
  const docs = [];
  let sort = 100;

  /* ------------------------------------------------------------------------ */
  /*  1. Ranged Weapons (Tables 6-3 .. 6-11)                                  */
  /* ------------------------------------------------------------------------ */

  const rangedWeapons = [
    // Las Weapons (Table 6-3)
    ["laspistol", "Лазпистолет", "las", "pistol", 30, rof(true, 2, 0), "1d10+2", "energy", 0, 30, "half", qMap(["reliable", null]), false, 1.5, "common", 5],
    ["lascarbine", "Лазкарабин", "las", "basic", 75, rof(true, 2, 0), "1d10+3", "energy", 0, 60, "half", qMap(["reliable", null]), true, 2.5, "common", 5],
    ["lasgun-m36", "Лазган М36", "las", "basic", 100, rof(true, 3, 0), "1d10+3", "energy", 0, 60, "full", qMap(["reliable", null]), true, 4, "common", 5],
    ["long-las", "Длиннолаз", "las", "basic", 150, rof(true, 0, 0), "1d10+3", "energy", 1, 40, "full", qMap(["accurate", null], ["felling", 4], ["reliable", null]), true, 4.5, "scarce", 10],
    ["triplex-lasgun", "Лазган «Триплекс»", "las", "basic", 100, rof(true, 3, 0), "1d10+3", "energy", 0, 30, "full", qMap(["reliable", null]), true, 4.5, "rare", 13],
    ["bullpup-lasgun", "Лазган булл-пап", "las", "basic", 90, rof(true, 2, 0), "1d10+3", "energy", 0, 60, "full", qMap(["reliable", null]), true, 3.5, "scarce", 8],
    ["hotshot-laspistol", "Пробивной лазпистолет", "las", "pistol", 20, rof(true, 2, 0), "1d10+4", "energy", 7, 40, "2full", {}, false, 4, "rare", 15],
    ["hotshot-lasgun", "Пробивной лазган", "las", "basic", 60, rof(true, 3, 0), "1d10+4", "energy", 7, 30, "2full", {}, true, 6, "rare", 18],
    ["laslock", "Лазлок", "las", "basic", 70, rof(true, 0, 0), "1d10+4", "energy", 0, 1, "half", qMap(["unreliable", null]), true, 4, "plentiful", 3],
    ["lascannon", "Лазпушка", "las", "heavy", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 5, "2full", qMap(["proven", 3]), true, 55, "veryRare", 30],
    ["multilaser", "Мультилазер", "las", "heavy", 150, rof(false, 0, 5), "2d10+10", "energy", 2, 100, "2full", qMap(["reliable", null]), true, 35, "veryRare", 28],

    // Solid Projectile Weapons (Table 6-4)
    ["autopistol", "Автопистолет", "solidProjectile", "pistol", 30, rof(true, 0, 6), "1d10+2", "impact", 0, 18, "full", {}, false, 1.5, "average", 5],
    ["stub-automatic", "Автоматический стаббер", "solidProjectile", "pistol", 30, rof(true, 3, 0), "1d10+3", "impact", 0, 9, "full", {}, false, 1.5, "abundant", 3],
    ["stub-revolver", "Стаб-револьвер", "solidProjectile", "pistol", 30, rof(true, 0, 0), "1d10+3", "impact", 0, 6, "2full", qMap(["reliable", null]), false, 1.5, "plentiful", 3],
    ["hand-cannon", "Ручная пушка", "solidProjectile", "pistol", 35, rof(true, 0, 0), "1d10+4", "impact", 2, 5, "2full", {}, false, 3, "scarce", 8],
    ["autogun", "Автоган", "solidProjectile", "basic", 100, rof(true, 3, 10), "1d10+3", "impact", 0, 30, "full", {}, true, 5, "average", 5],
    ["shotgun", "Дробовик", "solidProjectile", "basic", 30, rof(true, 0, 0), "1d10+4", "impact", 0, 8, "2full", qMap(["scatter", null]), true, 5, "common", 5],
    ["pump-action-shotgun", "Помповый дробовик", "solidProjectile", "basic", 30, rof(true, 0, 0), "1d10+4", "impact", 0, 12, "2full", qMap(["scatter", null]), true, 5, "average", 7],
    ["combat-shotgun", "Боевой дробовик", "solidProjectile", "basic", 30, rof(true, 3, 0), "1d10+4", "impact", 0, 18, "full", qMap(["scatter", null]), true, 6.5, "scarce", 10],
    ["ripper-gun", "Дробовик «Потрошитель»", "solidProjectile", "heavy", 30, rof(true, 0, 6), "1d10+8", "impact", 0, 36, "2full", qMap(["ogrynProof", null], ["scatter", null]), true, 35, "veryRare", 20],
    ["sniper-rifle", "Снайперская винтовка", "solidProjectile", "basic", 200, rof(true, 0, 0), "1d10+4", "impact", 3, 20, "full", qMap(["accurate", null], ["reliable", null]), true, 5, "scarce", 12],
    ["ratling-rifle", "Винтовка ратлингов", "solidProjectile", "basic", 180, rof(true, 0, 0), "1d10+4", "impact", 2, 6, "full", qMap(["accurate", null]), true, 3.5, "rare", 12],
    ["heavy-stubber", "Тяжёлый стаббер", "solidProjectile", "heavy", 100, rof(false, 0, 8), "1d10+5", "impact", 3, 75, "2full", qMap(["ogrynProof", null]), true, 30, "average", 15],
    ["autocannon", "Автопушка", "solidProjectile", "heavy", 300, rof(true, 3, 0), "3d10+8", "impact", 6, 20, "2full", qMap(["reliable", null]), true, 40, "veryRare", 25],

    // Bolt Weapons (Table 6-5)
    ["bolt-pistol", "Болт-пистолет", "bolt", "pistol", 30, rof(true, 2, 0), "1d10+5", "explosive", 4, 8, "full", qMap(["tearing", null]), false, 3.5, "veryRare", 20],
    ["bolter", "Болтер", "bolt", "basic", 100, rof(true, 3, 0), "1d10+5", "explosive", 4, 24, "full", qMap(["tearing", null]), true, 7, "veryRare", 22],
    ["storm-bolter", "Штурмовой болтер", "bolt", "basic", 90, rof(true, 2, 4), "1d10+5", "explosive", 4, 60, "2full", qMap(["storm", null], ["tearing", null]), true, 9, "extremelyRare", 30],
    ["heavy-bolter", "Тяжёлый болтер", "bolt", "heavy", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", qMap(["tearing", null]), true, 40, "veryRare", 25],

    // Melta Weapons (Table 6-6)
    ["inferno-pistol", "Инферно-пистолет", "melta", "pistol", 10, rof(true, 0, 0), "2d10+10", "energy", 12, 3, "full", qMap(["melta", null]), false, 3, "nearUnique", 35],
    ["meltagun", "Мельтаган", "melta", "basic", 20, rof(true, 0, 0), "2d10+10", "energy", 12, 5, "full", qMap(["melta", null]), true, 8, "veryRare", 22],
    ["multi-melta", "Мультимельта", "melta", "heavy", 60, rof(true, 0, 0), "2d10+16", "energy", 12, 10, "2full", qMap(["blast", 1], ["melta", null]), true, 40, "extremelyRare", 32],

    // Plasma Weapons (Table 6-7)
    ["plasma-pistol", "Плазменный пистолет", "plasma", "pistol", 30, rof(true, 2, 0), "1d10+6", "energy", 6, 10, "3full", qMap(["maximal", null], ["overheats", null]), false, 4, "veryRare", 22],
    ["plasma-gun", "Плазменный ружейный комплекс (Плазмаган)", "plasma", "basic", 90, rof(true, 2, 0), "1d10+7", "energy", 6, 24, "5full", qMap(["maximal", null], ["overheats", null]), true, 9, "veryRare", 24],
    ["plasma-cannon", "Плазменная пушка", "plasma", "heavy", 120, rof(true, 0, 0), "2d10+10", "energy", 8, 16, "5full", qMap(["blast", 1], ["maximal", null], ["overheats", null], ["unreliable", null]), true, 40, "extremelyRare", 32],

    // Flame Weapons (Table 6-8)
    ["hand-flamer", "Ручной огнемёт", "flame", "pistol", 10, rof(true, 0, 0), "1d10+4", "energy", 2, 2, "2full", qMap(["flame", null], ["spray", null]), false, 3.5, "rare", 10],
    ["flamer", "Огнемёт", "flame", "basic", 20, rof(true, 0, 0), "1d10+4", "energy", 2, 6, "2full", qMap(["flame", null], ["spray", null]), true, 6, "scarce", 10],
    ["heavy-flamer", "Тяжёлый огнемёт", "flame", "heavy", 30, rof(true, 0, 0), "1d10+5", "energy", 4, 10, "2full", qMap(["flame", null], ["spray", null]), true, 45, "rare", 15],

    // Launchers (Table 6-9)
    ["grenade-launcher", "Гранатомёт", "launcher", "basic", 60, rof(true, 0, 0), "2d10", "explosive", 0, 6, "2full", qMap(["blast", 3]), true, 12, "scarce", 10],
    ["missile-launcher", "Ракетная установка", "launcher", "heavy", 300, rof(true, 0, 0), "3d10+10", "explosive", 8, 1, "full", qMap(["concussive", 3]), true, 35, "rare", 15],
    ["mortar", "Миномёт", "launcher", "heavy", 300, rof(true, 0, 0), "2d10", "explosive", 3, 1, "full", qMap(["blast", 5], ["inaccurate", null], ["indirect", 2]), true, 40, "scarce", 14],

    // Low-Tech & Exotic Ranged (Tables 6-10, 6-11)
    ["bow", "Лук", "lowTech", "basic", 30, rof(true, 0, 0), "1d10", "rending", 0, 1, "half", qMap(["primitive", 6], ["reliable", null]), true, 2, "common", 2],
    ["crossbow", "Арбалет", "lowTech", "basic", 30, rof(true, 0, 0), "1d10", "rending", 0, 1, "2full", qMap(["primitive", 7]), true, 3, "common", 3],
    ["sling", "Праща", "lowTech", "pistol", 15, rof(true, 0, 0), "1d10-1", "impact", 0, 1, "free", qMap(["primitive", 6]), false, 0.5, "ubiquitous", 1],
    ["needle-pistol", "Игольчатый пистолет", "exotic", "pistol", 30, rof(true, 0, 0), "1d10", "rending", 0, 6, "full", qMap(["accurate", null], ["toxic", 5]), false, 1.5, "veryRare", 25],
    ["needle-rifle", "Игольчатая снайперская винтовка", "exotic", "basic", 180, rof(true, 0, 0), "1d10", "rending", 0, 6, "2full", qMap(["accurate", null], ["felling", 1], ["toxic", 5]), true, 2, "veryRare", 28],
    ["web-pistol", "Сетевой пистолет", "exotic", "pistol", 30, rof(true, 0, 0), "0", "impact", 0, 1, "full", qMap(["snare", 0]), false, 3.5, "rare", 16],
    ["webber", "Сетемёт", "exotic", "basic", 50, rof(true, 0, 0), "0", "impact", 0, 1, "full", qMap(["blast", 5], ["snare", 1]), true, 8, "rare", 20]
  ];

  for (const [slug, name, weaponGroup, weaponClass, range, rofObj, formula, type, pen, clip, reload, qualities, twoHanded, weight, availability, kitPointCost] of rangedWeapons) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: "icons/svg/sword.svg",
        sort,
        system: {
          weaponClass,
          weaponGroup,
          range,
          rangeFormula: "",
          rof: rofObj,
          damage: { formula, type, addSB: false, maxSB: null },
          penetration: pen,
          clip: { value: clip, max: clip, loadedAmmoId: null },
          reload,
          qualities,
          lasMode: "standard",
          maximalActive: false,
          jammed: false,
          twoHanded,
          requiredTalent: "",
          upgrades: [],
          mount: { slot: "none", facingArcs: [], crewIndex: null },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "172-182" },
          description: `<p>${name} — стандартное вооружение Арсенала Империума.</p>`
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  2. Grenades, Missiles & Explosives (Table 6-12)                         */
  /* ------------------------------------------------------------------------ */

  const grenadesAndMissiles = [
    ["frag-grenade", "Фраг-граната", "explosive", "grenade", 12, "3 * @sb", "2d10", "explosive", 0, qMap(["blast", 3]), 0.5, "common", 2],
    ["krak-grenade", "Крак-граната", "explosive", "grenade", 12, "3 * @sb", "2d10+4", "explosive", 6, qMap(["concussive", 0]), 0.5, "rare", 15],
    ["smoke-grenade", "Дымовая граната", "explosive", "grenade", 12, "3 * @sb", "0", "impact", 0, qMap(["smoke", 6]), 0.5, "common", 2],
    ["blind-grenade", "Слепящая граната", "explosive", "grenade", 12, "3 * @sb", "0", "impact", 0, qMap(["smoke", 3]), 0.5, "rare", 10],
    ["photon-flash-grenade", "Фотонная светошумовая граната", "explosive", "grenade", 12, "3 * @sb", "0", "energy", 0, qMap(["blast", 6]), 0.5, "scarce", 5],
    ["stun-grenade", "Оглушающая граната", "explosive", "grenade", 12, "3 * @sb", "0", "explosive", 0, qMap(["blast", 3], ["concussive", 2]), 0.5, "common", 5],
    ["fire-bomb", "Зажигательная бомба", "explosive", "grenade", 12, "3 * @sb", "1d10+3", "energy", 6, qMap(["blast", 3], ["flame", null]), 0.5, "plentiful", 2],
    ["hallucinogen-grenade", "Галлюциногенная граната", "explosive", "grenade", 12, "3 * @sb", "0", "impact", 0, qMap(["blast", 6], ["hallucinogenic", 2]), 0.5, "rare", 10],
    ["haywire-grenade", "Электромагнитная граната", "explosive", "grenade", 12, "3 * @sb", "0", "energy", 0, qMap(["haywire", 3]), 0.5, "veryRare", 18],
    ["choke-grenade", "Удушающая граната", "explosive", "grenade", 12, "3 * @sb", "1d10", "impact", 0, qMap(["blast", 4], ["toxic", 1]), 0.5, "scarce", 6],
    ["melta-bomb", "Мельта-бомба", "explosive", "grenade", 0, "", "6d10", "energy", 12, qMap(["blast", 2], ["melta", null]), 12, "veryRare", 25],
    ["demo-charge", "Подрывной заряд (1 кг)", "explosive", "grenade", 4, "", "3d10", "explosive", 4, qMap(["blast", 5], ["concussive", 3]), 1, "scarce", 10],
    ["anti-personnel-mine", "Противопехотная мина", "explosive", "grenade", 0, "", "2d10+2", "explosive", 2, qMap(["blast", 4]), 2, "average", 5],
    ["anti-tank-mine", "Противотанковая мина", "explosive", "grenade", 0, "", "4d10+5", "explosive", 10, qMap(["blast", 2], ["concussive", 2]), 6, "scarce", 12],
    ["frag-missile", "Фраг-ракета", "launcher", "heavy", 300, "", "2d10", "explosive", 2, qMap(["blast", 5]), 1, "average", 5],
    ["krak-missile", "Крак-ракета", "launcher", "heavy", 300, "", "3d10+10", "explosive", 8, qMap(["concussive", 3], ["proven", 2]), 1, "scarce", 15]
  ];

  for (const [slug, name, weaponGroup, weaponClass, range, rangeFormula, formula, type, pen, qualities, weight, availability, kitPointCost] of grenadesAndMissiles) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: "icons/svg/explosion.svg",
        sort,
        system: {
          weaponClass,
          weaponGroup,
          range,
          rangeFormula,
          rof: rof(true, 0, 0),
          damage: { formula, type, addSB: false, maxSB: null },
          penetration: pen,
          clip: { value: 1, max: 1, loadedAmmoId: null },
          reload: "-",
          qualities,
          lasMode: "standard",
          maximalActive: false,
          jammed: false,
          twoHanded: false,
          requiredTalent: "",
          upgrades: [],
          mount: { slot: "none", facingArcs: [], crewIndex: null },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "183-185" },
          description: `<p>${name} — взрывчатый боеприпас Муниторума.</p>`
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  3. Melee Weapons (Tables 6-13 .. 6-17)                                  */
  /* ------------------------------------------------------------------------ */

  const meleeWeapons = [
    ["chainsword", "Цепной меч", "chain", "1d10+2", "rending", 2, qMap(["balanced", null], ["tearing", null]), false, 6, "average", 8],
    ["chainaxe", "Цепной топор", "chain", "1d10+4", "rending", 2, qMap(["tearing", null]), true, 13, "average", 10],
    ["chainknife", "Цепной нож", "chain", "1d10+1", "rending", 2, qMap(["tearing", null]), false, 2, "scarce", 8],
    ["eviscerator", "Потрошитель (Эвисцератор)", "chain", "2d10", "rending", 9, qMap(["proven", 3], ["razorSharp", null], ["tearing", null], ["unwieldy", null]), true, 15, "veryRare", 22],
    ["power-sword", "Силовой меч", "power", "1d10+5", "energy", 5, qMap(["balanced", null], ["powerField", null]), false, 3, "veryRare", 25],
    ["power-axe", "Силовой топор", "power", "1d10+7", "energy", 7, qMap(["powerField", null], ["unbalanced", null]), false, 6, "veryRare", 25],
    ["power-maul-high", "Силовая булава (полная мощность)", "power", "1d10+5", "energy", 4, qMap(["powerField", null], ["shocking", null]), false, 3.5, "veryRare", 22],
    ["power-fist", "Силовой кулак", "power", "2d10", "energy", 9, qMap(["powerField", null], ["unwieldy", null]), false, 13, "veryRare", 30],
    ["omnissian-axe", "Топор Омниссии", "power", "2d10+4", "energy", 6, qMap(["powerField", null], ["unbalanced", null]), true, 8, "extremelyRare", 30],
    ["force-staff", "Психосиловой посох", "force", "1d10+1", "impact", 2, qMap(["balanced", null], ["force", null]), true, 2, "extremelyRare", 28],
    ["force-sword", "Психосиловой меч", "force", "1d10+1", "rending", 2, qMap(["balanced", null], ["force", null]), false, 3, "nearUnique", 32],
    ["shock-maul", "Шоковая дубинка", "shock", "1d10+3", "impact", 0, qMap(["shocking", null]), false, 2.5, "scarce", 8],
    ["shock-whip", "Шоковый кнут", "shock", "1d10+1", "rending", 0, qMap(["flexible", null], ["shocking", null]), false, 3, "extremelyRare", 24],
    ["combat-knife", "Боевой нож", "lowTech", "1d10", "rending", 0, {}, false, 1, "plentiful", 2],
    ["sword", "Меч", "lowTech", "1d10", "rending", 0, qMap(["balanced", null]), false, 3, "common", 3],
    ["great-weapon", "Двуручный меч / секира", "lowTech", "2d10", "rending", 0, qMap(["unbalanced", null]), true, 7, "scarce", 5],
    ["warhammer", "Боевой молот", "lowTech", "1d10+3", "impact", 1, qMap(["concussive", 1], ["primitive", 8]), true, 4.5, "scarce", 5],
    ["spear", "Копьё", "lowTech", "1d10", "rending", 0, qMap(["primitive", 8]), true, 3, "common", 2],
    ["hunting-lance", "Охотничье копьё (взрывной наконечник)", "lowTech", "2d10+3", "explosive", 7, qMap(["concussive", 3]), false, 4, "scarce", 9],
    ["staff", "Посох", "lowTech", "1d10", "impact", 0, qMap(["balanced", null], ["primitive", 7]), true, 3, "plentiful", 1],
    ["truncheon", "Дубинка", "lowTech", "1d10", "impact", 0, qMap(["primitive", 7]), false, 2, "plentiful", 1],
    ["brass-knuckles", "Кастет", "lowTech", "1d10-1", "impact", 0, qMap(["primitive", 7]), false, 0.5, "plentiful", 1],
    ["shield-melee", "Боевой щит (удар)", "lowTech", "1d10-2", "impact", 0, qMap(["defensive", null], ["primitive", 8]), false, 5, "common", 4]
  ];

  for (const [slug, name, weaponGroup, formula, type, pen, qualities, twoHanded, weight, availability, kitPointCost] of meleeWeapons) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: "icons/svg/sword.svg",
        sort,
        system: {
          weaponClass: "melee",
          weaponGroup,
          range: 0,
          rangeFormula: "",
          rof: rof(false, 0, 0),
          damage: { formula, type, addSB: true, maxSB: null },
          penetration: pen,
          clip: { value: 0, max: 0, loadedAmmoId: null },
          reload: "-",
          qualities,
          lasMode: "standard",
          maximalActive: false,
          jammed: false,
          twoHanded,
          requiredTalent: "",
          upgrades: [],
          mount: { slot: "none", facingArcs: [], crewIndex: null },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "186-190" },
          description: `<p>${name} — оружие ближнего боя (+ Бонус Силы к урону).</p>`
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  4. Weapon Modifications & Special Ammunition (Tables 6-18, 6-19)        */
  /* ------------------------------------------------------------------------ */

  const modifications = [
    ["aux-grenade-launcher", "Подствольный гранатомёт", "underbarrel", ["basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 2.5, "rare", 12, "Компактный однозарядный гранатомёт (45 м), закреплённый под стволом винтовки."],
    ["backpack-ammo-supply", "Ранцевое боепитание", "ammoFeed", ["basic", "heavy"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 5 }, 15, "scarce", 8, "Увеличивает боезапас оружия в 5 раз, но не допускает быстрой перезарядки в бою."],
    ["bipod", "Сошки / Тренога", "underbarrel", ["basic", "heavy"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 2, "common", 3, "Опора для стрельбы без отдачи из основного или тяжёлого оружия."],
    ["compact", "Компактная модификация", "other", ["pistol", "basic"], { hitBonus: 0, singleShotBonus: 0, damageDelta: -1, penDelta: 0, clipMultiplier: 0.5 }, 0, "average", 5, "Вдвое уменьшает вес, дистанцию и магазин оружия (+20 к скрытому ношению, -1 к урону)."],
    ["custom-grip", "Анатомическая рукоять", "grip", ["melee", "pistol", "basic"], { hitBonus: 5, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0, "rare", 7, "Индивидуальная подгонка под руку владельца: +5 ко всем тестам атаки этим оружием (-5 для чужаков)."],
    ["exterminator", "Экстерминатор (одноразовый огнемёт)", "underbarrel", ["melee", "basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 1, "common", 5, "Однозарядный пиропатрон (Огнемёт, 15 м, 1к10+4 Е, ББ 2, Распыление, Зажигательное)."],
    ["forearm-weapon-mount", "Наручное крепление", "grip", ["pistol"], { hitBonus: -10, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 1, "scarce", 7, "Закрепляет пистолет на предплечье (-10 к ДБ, снижает дистанцию на треть), освобождая ладонь."],
    ["melee-attachment", "Штык / Цепной штык", "barrel", ["basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 1, "plentiful", 2, "Позволяет использовать стрелковое оружие в рукопашной как копьё (1к10 Р)."],
    ["mono", "Монозаточка", "other", ["melee"], { hitBonus: 0, singleShotBonus: 0, penDelta: 2, clipMultiplier: 1 }, 0, "scarce", 3, "Мономолекулярная кромка убирает «Примитивное» у низкотехнологичного клинка и даёт +2 к бронебойности."],
    ["motion-predictor", "Предиктор движения", "sight", ["basic", "heavy"], { hitBonus: 10, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0.5, "veryRare", 15, "Дух когитатора даёт +10 к Дальнему бою при стрельбе короткой или длинной очередью."],
    ["omni-scope", "Омни-прицел", "sight", ["basic"], { hitBonus: 0, singleShotBonus: 10, penDelta: 0, clipMultiplier: 1 }, 2, "veryRare", 18, "Совмещает оптический, лазерный и тепловизионный прицелы в едином корпусе."],
    ["photo-sight", "Фотоприцел (ПНВ)", "sight", ["basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0.5, "veryRare", 12, "Устраняет штрафы за стрельбу в темноте и сумерках."],
    ["preysense-sight", "Тепловизионный прицел", "sight", ["basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0.5, "veryRare", 15, "Устраняет штрафы за темноту и даёт +20 к Восприятию по тепловому следу в ночи."],
    ["quick-release", "Быстросъёмный ремень", "stock", ["basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0, "scarce", 3, "Позволяет мгновенно убирать оружие за спину в качестве Свободного действия."],
    ["red-dot-laser-sight", "Коллиматорный лазерный целеуказатель", "sight", ["pistol", "basic"], { hitBonus: 0, singleShotBonus: 10, penDelta: 0, clipMultiplier: 1 }, 0.5, "scarce", 10, "Даёт бонус +10 к тестам Дальнего боя при совершении одиночного выстрела."],
    ["reinforced", "Усиленная конструкция", "other", ["melee", "pistol", "basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 1, "scarce", 5, "Утяжеляет оружие на 20%, делая его устойчивым к поломке при Парировании силовых мечей."],
    ["sacred-inscriptions", "Священные письмена", "other", ["melee", "pistol", "basic", "heavy"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0, "scarce", 5, "Литании веры дают бонус +10 к тестам против Страха и Подавления, пока оружие в руках."],
    ["silencer", "Глушитель", "barrel", ["pistol", "basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0.5, "plentiful", 3, "Приглушает звук выстрела авто- и стаб-оружия (-20 к Бдительности для обнаружения звука)."],
    ["suspensors", "Суспензоры", "other", ["heavy"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0, "extremelyRare", 25, "Гравитационные компенсаторы уменьшают вес тяжёлого оружия вдвое и дают «Автостабилизацию»."],
    ["telescopic-sight", "Оптический прицел", "sight", ["basic"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0.5, "average", 6, "При полном действии «Прицеливания» отменяет штрафы за дальнюю и предельную дистанцию."],
    ["tox-dispenser", "Дозатор токсина", "other", ["melee"], { hitBonus: 0, singleShotBonus: 0, penDelta: 0, clipMultiplier: 1 }, 0.5, "rare", 12, "За ЧД подаёт яд на лезвие клинка, наделяя его особенностью «Токсичное (2)» на 1 раунд."]
  ];

  for (const [slug, name, slot, allowedWeaponClasses, modPatch, weight, availability, kitPointCost, desc] of modifications) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "modification",
        img: "icons/svg/wrench.svg",
        sort,
        system: {
          targetType: "weapon",
          slot,
          allowedWeaponClasses,
          modifiers: {
            hitBonus: 0,
            singleShotBonus: 0,
            damageDelta: 0,
            penDelta: 0,
            rangeDelta: 0,
            clipMultiplier: 1,
            armourFront: 0,
            armourSide: 0,
            armourRear: 0,
            manoeuvrability: 0,
            tacticalSpeed: 0,
            speedMultiplier: 1,
            ...modPatch
          },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "191-194" },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  const ammunitions = [
    ["charge-pack-basic", "Батарея (основная лазгана)", "standard", ["las"], ["basic"], 0, "", 0, 1, {}, 0.3, "plentiful", 1, "Стандартная энергетическая батарея на 60 выстрелов лазгана М36 или лазкарабина."],
    ["charge-pack-pistol", "Батарея (пистолетная)", "standard", ["las"], ["pistol"], 0, "", 0, 1, {}, 0.2, "plentiful", 1, "Энергетическая батарея на 30 выстрелов лазпистолета."],
    ["hotshot-charge-pack", "Пробивная батарея (одноразовая)", "special", ["las"], ["pistol", "basic"], 1, "", 4, 1, qMap(["tearing", null]), 0.3, "scarce", 8, "Сверхмощный однозарядный аккумулятор: +1 к урону, ББ 4 и «Разрывное», но опустошает магазин одним выстрелом."],
    ["solid-rounds", "Стандартные пули (обойма)", "standard", ["solidProjectile"], ["pistol", "basic", "heavy"], 0, "", 0, 1, {}, 0.3, "ubiquitous", 1, "Стандартные патроны для стаб- и автооружия."],
    ["amputator-shells", "Разрывные патроны «Ампутатор»", "special", ["solidProjectile"], ["pistol", "basic"], 2, "", 0, 1, {}, 0.4, "extremelyRare", 20, "Микрозаряды внутри пули увеличивают урон стаб-оружия и дробовиков на +2."],
    ["bleeder-rounds", "Патроны «Кровопускатель»", "special", ["solidProjectile"], ["pistol", "basic"], 0, "", 0, 1, {}, 0.4, "rare", 10, "Антикоагулянтный состав внутри пули вызывает неминуемую Кровопотерю при ранении живой цели."],
    ["dumdum-bullets", "Экспансивные пули «Дум-дум»", "special", ["solidProjectile"], ["pistol"], 2, "", 0, 1, {}, 0.3, "scarce", 5, "Увеличивают урон пистолетов и револьверов на +2, но удваивают эффективные Очки Брони цели."],
    ["expel-shot", "Зажигательная картечь «Инферно»", "special", ["solidProjectile"], ["pistol", "basic"], 0, "", 0, 1, qMap(["flame", null]), 0.4, "rare", 10, "Фосфорные заряды для дробовиков наделяют выстрел особенностью «Зажигательное»."],
    ["man-stopper-bullets", "Бронебойные пули «Стоппер»", "special", ["solidProjectile"], ["pistol", "basic"], 0, "", 3, 1, {}, 0.4, "scarce", 7, "Твёрдосплавный сердечник увеличивает Бронебойность стаб-оружия и снайперских винтовок на +3."],
    ["tox-rounds", "Токсичные патроны", "special", ["solidProjectile", "bolt"], ["pistol", "basic"], -2, "", 0, 1, qMap(["toxic", 1]), 0.4, "scarce", 8, "Капсулы с нейротоксином снижают базовый урон на 2, но придают особенность «Токсичное (1)»."],
    ["tracer-rounds", "Трассирующие патроны", "special", ["solidProjectile"], ["basic", "heavy"], 0, "", 0, 1, {}, 0.4, "average", 4, "При стрельбе длинной очередью дают +5 к Дальнему бою (или подсвечивают цель напарникам)."],
    ["bolts-standard", "Стандартные болты (магазин)", "standard", ["bolt"], ["pistol", "basic", "heavy"], 0, "", 0, 1, {}, 0.6, "rare", 8, "Реактивные масс-реактивные снаряды калибра .75 для болтерного оружия."],
    ["kraken-bolts", "Болты «Кракен»", "special", ["bolt"], ["pistol", "basic", "heavy"], 0, "", 4, 1.5, {}, 0.7, "extremelyRare", 25, "Адамантиевый сердечник увеличивает ББ болтера до 8 и увеличивает дальность стрельбы на 50%."],
    ["tempest-bolts", "Болты «Буря»", "special", ["bolt"], ["pistol", "basic"], 0, "energy", 0, 1, qMap(["shocking", null]), 0.7, "nearUnique", 30, "Плазменно-электромагнитная боеголовка меняет тип урона на Энергетический, даёт «Шоковое» и наносит +3 урона машинам."],
    ["promethium-canister", "Баллон прометия", "standard", ["flame"], ["pistol", "basic", "heavy"], 0, "", 0, 1, {}, 1.5, "common", 2, "Топливный бак очищенного прометия для огнемётов."],
    ["plasma-flask", "Плазменная колба", "standard", ["plasma"], ["pistol", "basic", "heavy"], 0, "", 0, 1, {}, 1, "scarce", 6, "Магнитная колба водородного топлива для плазменного оружия."],
    ["melta-canister", "Канистра пирум-петрола", "standard", ["melta"], ["pistol", "basic", "heavy"], 0, "", 0, 1, {}, 1, "scarce", 6, "Двухкомпонентный заряд для мельтаганов и мультимельт."]
  ];

  for (const [slug, name, ammoType, weaponGroups, weaponClasses, damageDelta, damageType, penDelta, rangeMultiplier, addQualities, weight, availability, kitPointCost, desc] of ammunitions) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "ammunition",
        img: "icons/svg/chest.svg",
        sort,
        system: {
          ammoType,
          weaponGroups,
          weaponClasses,
          modifiers: {
            damageDelta,
            damageType,
            penDelta,
            rangeMultiplier,
            addQualities,
            removeQualities: []
          },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "194-196" },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  5. Body Armour & Force Fields (Tables 6-20, 6-21)                       */
  /* ------------------------------------------------------------------------ */

  const armours = [
    ["heavy-leathers", "Тяжёлая кожаная куртка", "mundane", { head: 0, rightArm: 1, leftArm: 1, body: 1, rightLeg: 0, leftLeg: 0 }, false, null, 5, "common", 2, "Плотная проклёпанная кожа или шкура зверя."],
    ["imperial-robes", "Ряса Экклезиархии / Мантия", "mundane", { head: 0, rightArm: 1, leftArm: 1, body: 1, rightLeg: 1, leftLeg: 1 }, false, null, 4, "average", 3, "Бронированная ткань духовных одеяний Министорума."],
    ["chainmail-coat", "Кольчуга", "primitive", { head: 0, rightArm: 3, leftArm: 3, body: 3, rightLeg: 3, leftLeg: 3 }, false, 35, 15, "common", 3, "Стальная кольчужная рубаха феодальных миров (Примитивная броня)."],
    ["feudal-plate", "Феодальные латы", "primitive", { head: 5, rightArm: 5, leftArm: 5, body: 5, rightLeg: 5, leftLeg: 5 }, false, 25, 30, "scarce", 6, "Кованые стальные доспехи низкотехнологичных миров."],
    ["flak-helmet", "Флак-шлем", "flak", { head: 2, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, true, null, 2, "abundant", 2, "Стандартный противоосколочный шлем Гвардии (+1 ОБ против Взрывов)."],
    ["flak-gauntlets", "Флак-перчатки", "flak", { head: 0, rightArm: 2, leftArm: 2, body: 0, rightLeg: 0, leftLeg: 0 }, true, null, 1, "abundant", 2, "Армированные противоосколочные наручи."],
    ["light-flak-cloak", "Лёгкий флак-плащ", "flak", { head: 0, rightArm: 2, leftArm: 2, body: 2, rightLeg: 2, leftLeg: 2 }, true, 55, 4, "scarce", 6, "Длинный противоосколочный плащ офицеров и комиссаров (+1 ОБ против Взрывов)."],
    ["flak-vest", "Флак-жилет", "flak", { head: 0, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 }, true, 60, 5, "average", 4, "Противоосколочный бронежилет для защиты корпуса (+1 ОБ против Взрывов)."],
    ["flak-coat", "Флак-шинель", "flak", { head: 0, rightArm: 3, leftArm: 3, body: 3, rightLeg: 0, leftLeg: 0 }, true, 60, 8, "average", 6, "Тяжёлая противоосколочная шинель Крига и осадных полков (+1 ОБ против Взрывов)."],
    ["imperial-guard-flak-armour", "Гвардейский флак-доспех", "flak", { head: 4, rightArm: 4, leftArm: 4, body: 4, rightLeg: 4, leftLeg: 4 }, true, 50, 11, "scarce", 10, "Полный уставной комплект брони Астра Милитарум (даёт 5 ОБ против Взрывов при непрямом попадании)."],
    ["mesh-vest", "Ячеистый жилет", "mesh", { head: 0, rightArm: 0, leftArm: 0, body: 4, rightLeg: 0, leftLeg: 0 }, false, null, 2, "rare", 12, "Термопластиковая ячеистая броня скрытого ношения."],
    ["mesh-cloak", "Ячеистый плащ", "mesh", { head: 4, rightArm: 4, leftArm: 4, body: 4, rightLeg: 4, leftLeg: 4 }, false, 60, 3, "veryRare", 18, "Лёгкий плащ с капюшоном из термопластиковых микроячеек."],
    ["carapace-helm", "Панцирный шлем", "carapace", { head: 4, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, false, null, 2, "rare", 8, "Керамито-армапластовый шлем ветеранов."],
    ["carapace-chestplate", "Панцирный нагрудник", "carapace", { head: 0, rightArm: 0, leftArm: 0, body: 6, rightLeg: 0, leftLeg: 0 }, false, 55, 7, "rare", 14, "Тяжёлая армапластовая кираса."],
    ["enforcer-light-carapace", "Лёгкий панцирный доспех арбитров", "carapace", { head: 5, rightArm: 5, leftArm: 5, body: 5, rightLeg: 5, leftLeg: 5 }, false, 45, 15, "rare", 18, "Полный комплект панцирной брони сил правопорядка."],
    ["storm-trooper-carapace", "Панцирный доспех штурмовика", "carapace", { head: 6, rightArm: 6, leftArm: 6, body: 6, rightLeg: 6, leftLeg: 6 }, false, 45, 15, "veryRare", 25, "Элитный герметизируемый панцирный доспех со встроенным прибором ночного видения и вокс-бусиной."],
    ["light-power-armour", "Лёгкий силовой доспех", "power", { head: 7, rightArm: 7, leftArm: 7, body: 7, rightLeg: 7, leftLeg: 7 }, false, 40, 40, "veryRare", 35, "Силовой доспех Инквизиции и высших офицеров (+1 к БС, Размер +1, автономное питание)."]
  ];

  for (const [slug, name, armourType, locations, flakBlastBonus, maxAgility, weight, availability, kitPointCost, desc] of armours) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "armour",
        img: "icons/svg/shield.svg",
        sort,
        system: {
          armourType,
          locations,
          flakBlastBonus,
          maxAgility,
          powerArmour: {
            sbBonus: armourType === "power" ? 1 : 0,
            sizeBonus: armourType === "power" ? 1 : 0,
            powered: true,
            battery: { value: 10, max: 10 }
          },
          forceField: { enabled: false, rating: 0, overloadOverride: null, overloaded: false },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "196-198" },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  const forceFields = [
    ["refractor-field", "Преломляющее поле (Рефрактор)", 30, 0.5, "veryRare", 25, "Генератор энергетического ореола с Защитным рейтингом 30 (перегрузка на 01–10)."],
    ["rosarius", "Розарий Министорума", 45, 0.5, "extremelyRare", 32, "Священный амулет Экклезиархии с могучим силовым полем (Защита 45, перегрузка 01–10)."],
    ["displacer-field", "Смещающее поле", 55, 1, "nearUnique", 40, "Варп-генератор (Защита 55): при срабатывании телепортирует владельца на 2к10 м в случайном направлении."]
  ];

  for (const [slug, name, rating, weight, availability, kitPointCost, desc] of forceFields) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "armour",
        img: "icons/svg/aura.svg",
        sort,
        system: {
          armourType: "forceField",
          locations: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 },
          flakBlastBonus: false,
          maxAgility: null,
          powerArmour: { sbBonus: 0, sizeBonus: 0, powered: true, battery: { value: 10, max: 10 } },
          forceField: { enabled: true, rating, overloadOverride: null, overloaded: false },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "198" },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  6. Clothing, Drugs, Tools & Standard Regimental Kit (Tables 6-22..23)   */
  /* ------------------------------------------------------------------------ */

  const gearItems = [
    ["uniform-guard", "Полевая униформа полка", "clothing", 2, "abundant", 2, "Стандартное обмундирование Имперской Гвардии."],
    ["poor-weather-gear", "Всепогодная экипировка", "survival", 3, "common", 2, "Непромокаемый плащ-палатка и утеплённая подстёжка (+20 против непогоды)."],
    ["commissar-uniform", "Комиссарская униформа", "clothing", 2, "rare", 8, "Чёрная шинель, фуражка и кушак Оффицио Префектус."],
    ["chameleoline-cloak", "Хамелеолиновый плащ", "clothing", 0.5, "rare", 10, "Мимикрирующая ткань даёт +20 к «Скрытности» (и штраф -30 стрелкам при неподвижности)."],
    ["grav-chute", "Гравишют", "survival", 15, "rare", 10, "Антигравитационный ранец для безопасного десантирования с орбиты или «Валькирии»."],
    ["jump-pack", "Прыжковый ранец", "tool", 25, "rare", 15, "Реактивный ранец даёт «Летун (12)» короткими прыжками при умении Управления (Воздушный)."],
    ["photo-visor", "Фотовизор / Защитные очки", "clothing", 0.5, "scarce", 8, "Даёт «Ночное зрение» и защищает глаза от светошумовых и фотонных вспышек."],
    ["preysense-goggles", "Тепловизионные очки", "clothing", 0.5, "rare", 15, "Инфракрасное зрение в темноте (+20 к Восприятию по тепловым источникам)."],
    ["rebreather", "Респиратор (Изолирующий противогаз)", "survival", 1, "scarce", 5, "Полный иммунитет к газам, дыму и воде в течение 1 часа работы картриджа."],
    ["filtration-plugs", "Фильтрующие пробки", "survival", 0, "common", 2, "Носовые фильтры дают +20 к Выносливости против газов и пыли."],
    ["recoil-gloves", "Перчатки гашения отдачи", "clothing", 0.5, "rare", 10, "Позволяют стрелять из основного оружия одной рукой без штрафа -20."],
    ["survival-suit", "Костюм выживания", "survival", 2, "plentiful", 3, "Защищает от экстремальной жары и лютых морозов (+20 к Выносливости)."],
    ["void-suit", "Скафандр (Пустотный костюм)", "survival", 8, "scarce", 8, "Герметичный скафандр с запасом воздуха на 12 часов для работы в вакууме."],

    ["de-tox", "Детокс", "drug", 0.1, "rare", 10, "Немедленно снимает действие всех наркотиков, ядов и токсинов (оглушает на 1к10 - БВ раундов)."],
    ["frenzon", "Озверин (Френзон)", "drug", 0.1, "veryRare", 15, "Немедленно вводит бойца в состояние таланта «Неистовство» на 1к10 минут."],
    ["lho-sticks", "Палочка лхо (пачка)", "drug", 0.1, "common", 1, "Лёгкий успокаивающий растительный табак солдат Гвардии."],
    ["obscura", "Обскура", "drug", 0.1, "rare", 8, "Запрещённый наркотик забвения (снимает стресс, но вызывает -20 к ББ/ДБ и привыкание)."],
    ["ration-pack", "Полевой паёк (недельный запас)", "ration", 2, "ubiquitous", 1, "Концентрированные белковые брикеты и обеззараживающие таблетки Муниторума."],
    ["recaf", "Рекаф (термофляга)", "ration", 0.5, "abundant", 2, "Горячий тонизирующий напиток: снимает 1 уровень усталости от недосыпа на 1 час."],
    ["sacred-unguent", "Священное масло", "tool", 0.2, "veryRare", 10, "Благословенный елей Механикус: мгновенно снимает Осечку оружия или защищает его от заклинивания на целый бой."],
    ["slaught", "Бойня (Слот)", "drug", 0.1, "scarce", 10, "Боевой стимулятор рефлексов: +3 к Бонусам Ловкости и Восприятия на 2к10 минут (с риском истощения)."],
    ["stimm", "Стимм", "drug", 0.1, "average", 5, "На 3к10 раундов позволяет полностью игнорировать штрафы от ранений, критического урона и усталости."],
    ["tranq", "Транквилизатор", "drug", 0.1, "abundant", 3, "Обезболивающее средство, притупляющее чувства и страх."],
    ["amasec", "Амасек (фляга)", "ration", 0.5, "average", 4, "Крепкий дистиллированный алкоголь для поднятия боевого духа."],

    ["auspex", "Ауспик (Биосканер)", "tool", 0.5, "scarce", 12, "Даёт +20 к Бдительности и позволяет засекать движение, радиацию и формы жизни сквозь стены на 50 м."],
    ["camo-netting", "Маскировочная сеть", "kit", 4, "common", 3, "Позволяет укрыть огневую точку или технику (+20 к Скрытности на позиции)."],
    ["chrono", "Хронометр", "tool", 0.1, "abundant", 1, "Надёжные армейские часы с таймером синхронизации атак."],
    ["clip-drop-harness", "Страховочная сбруя", "tool", 2, "common", 3, "Даёт +30 к «Атлетике» при скалолазании и предотвращает падение при срыве."],
    ["combi-tool", "Комби-инструмент", "tool", 1, "rare", 8, "Универсальный священный инструмент, дающий бонус +10 ко всем тестам «Технологии»."],
    ["data-slate", "Инфопланшет", "comms", 0.5, "common", 3, "Портативный считыватель карт, приказов штаба и технических схем."],
    ["demolition-kit", "Набор подрывника", "kit", 8, "scarce", 12, "Детонаторы, катушка кабеля, пластит и таймеры (+10 к закладке и обезвреживанию взрывчатки)."],
    ["diagnostor", "Диагностор", "medical", 4, "rare", 15, "Медицинский сканер даёт +20 к «Медике» при диагностике болезней, ядов и внутренних травм."],
    ["entrenching-tool", "Пехотная лопатка", "tool", 1.5, "plentiful", 2, "Уставной шанцевый инструмент (в рукопашной может служить дубинкой или топориком)."],
    ["field-suture", "Полевой шовный пакет", "medical", 0.5, "average", 4, "Одноразовый набор скоб и синтекожи, дающий +30 к тесту остановки Кровопотери."],
    ["glow-globe", "Светосфера / Фонарь", "tool", 0.5, "abundant", 1, "Освещает радиус 12 метров ярким ровным светом в течение 5 часов."],
    ["grapnel", "Абордажная кошка с тросом", "tool", 2, "common", 3, "Пневматический крюк-кошка со стальным тросом длиной 100 метров."],
    ["injector", "Инъектор", "medical", 0.5, "plentiful", 2, "Пневмошприц для мгновенного введения боевых стимуляторов сквозь одежду."],
    ["lascutter", "Лазерный резак", "tool", 4, "average", 6, "Прорезает 10 см переборок в раунд (в ближнем бою: 2к10+3 Е, ББ 10, Громоздкое)."],
    ["magnoculars", "Магнокль (Полевой бинокль)", "tool", 0.5, "average", 3, "Электронный бинокль с дальномером, компасом и тепловым усилением."],
    ["manacles", "Кандалы / Наручники", "tool", 1, "plentiful", 2, "Прочные пласталевые оковы для конвоирования пленных."],
    ["medikit", "Медицинский набор", "medical", 2, "common", 8, "Полевая аптечка даёт бонус +20 к тестам умения «Медика»."],
    ["advanced-medikit", "Улучшенный медицинский чемодан", "medical", 5, "rare", 18, "Полевой хирургический комплекс, позволяющий применять «Медику» даже без изучения (+20 обученному врачу)."],
    ["micro-bead", "Микро-бусина (Личный вокс)", "comms", 0, "average", 4, "Внутриушной переговорный приёмопередатчик с дальностью связи до 1 километра."],
    ["multikey", "Мультиключ", "tool", 0.2, "scarce", 10, "Электронно-механическая отмычка даёт +30 к тестам умения «Безопасность» при вскрытии замков."],
    ["pict-recorder", "Пикт-рекордер", "comms", 1, "average", 4, "Аппарат для записи и воспроизведения голографических и плоских изображений и звука."],
    ["psy-focus", "Психофокус", "relic", 0.2, "average", 5, "Освящённый талисман концентрации даёт +10 ко всем тестам Сотворения психосил."],
    ["rucksack", "Армейский ранец и спальник", "kit", 2, "ubiquitous", 1, "Вместительный походный вещмешок на 30 кг снаряжения и одеяло."],
    ["screamer", "Сигнальный датчик «Крикун»", "tool", 2, "average", 4, "Периметральная сирена, срабатывающая на движение или звук (тест Бдительности 75)."],
    ["stummer", "Поглотитель звука «Молчун»", "tool", 2, "average", 5, "Генерирует купол тишины: +30 к тестам бесшумного передвижения («Скрытность») на 20 минут."],
    ["uplifting-primer", "Памятка имперского гвардейца", "misc", 0.2, "ubiquitous", 0, "Священный устав Департаменто Муниторум (утеря карается расстрелом!)."],
    ["vox-caster", "Ранцевая вокс-станция", "comms", 4, "scarce", 10, "Дальняя полковая радиостанция с радиусом связи до 100 км и выходом на орбиту."]
  ];

  for (const [slug, name, gearCategory, weight, availability, kitPointCost, desc] of gearItems) {
    const isConsumable = gearCategory === "drug" || gearCategory === "ration";
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "gear",
        img: "icons/svg/item-bag.svg",
        sort,
        system: {
          gearCategory,
          consumable: { enabled: isConsumable, uses: { value: 1, max: 1 }, autoDestroy: false },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "199-203" },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  7. Cybernetics & Bionics (Table 6-24)                                   */
  /* ------------------------------------------------------------------------ */

  const cybernetics = [
    ["bionic-arm", "Бионическая рука", "rightArm", 2, "scarce", 15, "Заменяет утраченную руку; при Хорошем качестве даёт +10 к тонкой моторике, при Высшем — +10 к Силе руки."],
    ["bionic-leg", "Бионическая нога", "rightLeg", 3, "scarce", 15, "Стальной протез ноги; при Хорошем качестве даёт +10 к прыжкам, при Высшем — талант «Спринт»."],
    ["bionic-respiratory", "Бионические лёгкие", "internal", 1, "rare", 18, "Дают бонус +20 к тестам Выносливости против удушья, дыма и токсичных газов."],
    ["bionic-heart", "Бионическое сердце", "internal", 1, "rare", 20, "Добавляет +1 Очко Брони на корпус и даёт талант «Спринт»."],
    ["cybernetic-senses-sight", "Кибернетические глаза", "head", 0.2, "rare", 16, "Заменяют зрение: защищают от ослепления; Хорошее качество даёт фотовизор и +10 к зрительной Бдительности."],
    ["cybernetic-senses-hearing", "Кибернетический слух", "head", 0.2, "rare", 16, "Защищает от звуковой глухоты; Хорошее качество даёт +10 к слуховой Бдительности и встроенный микро-вокс."],
    ["augur-array", "Аугурный модуль", "implant", 0.5, "rare", 18, "Вживлённый в череп ауспик, позволяющий сканировать пространство силой мысли."],
    ["autosanguine", "Автосангвинаторы", "internal", 0.5, "veryRare", 22, "Микромашины в крови: персонаж всегда считается легкораненым и восстанавливает 2 раны в сутки."],
    ["baleful-eye", "Дурной глаз (Лазерный имплантат)", "head", 0.2, "extremelyRare", 30, "Встроенный в глазницу пробивной лазпистолет (дальность 10 м, 1к10+4 Е, ББ 7)."],
    ["cerebral-implants", "Церебральные имплантаты", "head", 0.5, "veryRare", 25, "Восстанавливают мозг; при Хорошем качестве дают «Сверхъестественный Интеллект (+2)» и +20 к Логике."],
    ["cranial-armour", "Черепное бронирование", "head", 0.5, "common", 8, "Подкожные бронепластины добавляют +1 Очко Брони на зону попадания «Голова»."],
    ["ferric-lure-implants", "Магнитные имплантаты", "rightArm", 0.5, "rare", 14, "Электромагниты в ладони открывают доступ к таланту «Зов железа»."],
    ["interface-port", "Интерфейсный порт", "head", 0.1, "average", 7, "Разъём прямого подключения к когитаторам (+10 к Обыденному знанию, Логике и Безопасности)."],
    ["internal-reservoir", "Внутренний энергорезервуар", "internal", 1, "rare", 15, "Позволяет накапливать заряд катушки потенции без получения усталости раз в сутки."],
    ["locator-matrix", "Матрица позиционирования", "implant", 0.2, "rare", 12, "Безошибочно определяет координаты владельца и направление на север (+20 к Навигации)."],
    ["luminen-capacitor", "Светоносные батареи", "internal", 1, "veryRare", 20, "Позволяют подзаряжать механизмы касанием и изучать таланты «Светоносный удар/разряд»."],
    ["maglev-coils", "Левитационная катушка", "internal", 4, "veryRare", 24, "Гравитационные индукторы для замедления падения и таланта «Левитационная трансценденция»."],
    ["mind-impulse-unit", "Блок мыслеуправления (БМУ)", "implant", 0.5, "rare", 15, "Нейроинтерфейс даёт +10 к «Технологии», «Управлению» и стрельбе из подключённой техники/оружия."],
    ["subskin-armour", "Подкожная броня", "body", 2, "veryRare", 22, "Керамитовые пластины под кожей дают +2 Очка Брони на Корпус, Руки и Ноги."],
    ["synthmuscle", "Синтемышцы", "body", 2, "rare", 20, "Усиливают мускулатуру, даруя особенность «Сверхъестественная Сила (+1)»."],
    ["vox-implant", "Вокс-имплантат", "head", 0.2, "common", 6, "Голосовой синтезатор в гортани (при Хорошем качестве усиливает голос как мегафон)."],
    ["ballistic-mechadendrite", "Оружейный механодендрит", "implant", 4, "veryRare", 20, "Стальное щупальце со встроенным компактным лазпистолетом (позволяет стрелять как Реакция или Свободное действие)."],
    ["manipulator-mechadendrite", "Манипуляторный механодендрит", "implant", 6, "scarce", 14, "Мощный промышленный захват даёт +20 к силовым проверкам и наносит 1к10+2 ударного урона."],
    ["medicae-mechadendrite", "Медицинский механодендрит", "implant", 3, "veryRare", 18, "Хирургическое щупальце даёт +10 к «Медике», содержит 6 доз препаратов и останавливает кровопотерю (+10) и ампутации."],
    ["optical-mechadendrite", "Оптический механодендрит", "implant", 2, "rare", 15, "Гибкий перископ с ИК-датчиками и фонарём (+10 к зрительному Восприятию и микроскопии)."],
    ["utility-mechadendrite", "Ремесленный (Вспомогательный) механодендрит", "implant", 3, "rare", 15, "Универсальное инженерное щупальце (+10 к «Технологии», кадило с благовониями и защитный разрядник)."]
  ];

  for (const [slug, name, location, weight, availability, kitPointCost, desc] of cybernetics) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "cybernetic",
        img: "icons/svg/eye.svg",
        sort,
        system: {
          location,
          installed: true,
          locationToughnessBonus: slug === "bionic-arm" || slug === "bionic-leg" ? 2 : 0,
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "core", page: "204-205" },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  return docs;
}
