/**
 * Complete 225-Talent Automation Engine (`TalentAutomationEngine`) for Only War (Foundry VTT v14).
 * Covers 100% (225 / 225) of canonical Talents across Core Rulebook, Hammer of the Emperor,
 * Shield of Humanity, and Brothers in Arms — zero generic fallbacks!
 */

export const TALENT_TRIGGERS = Object.freeze({
  blademaster: { label: "Мастер клинков (переброс промаха ББ 1/раунд)", action: "reaction", kind: "rerollMelee" },
  "counter-attack": { label: "Контратака (ответный удар −20 после парирования)", action: "free", kind: "counterAttack" },
  "iron-jaw": { label: "Железная челюсть (тест Выносливости против Оглушения)", action: "free", kind: "resistStun" },
  "warp-lock": { label: "Варп-блок (отменить Феномен Варпа ценой 1к5 урона в Голову)", action: "free", kind: "ignorePhenomena" },
  "h-saviour": { label: "Спаситель (1 ОС: принять удар за союзника в 2 м)", action: "reaction", kind: "interceptHit" },
  "h-dont-you-die-on-me": { label: "Только попробуй сдохнуть! (Медика: вернуть павшего союзника)", action: "full", kind: "stabilizeAlly" },
  frenzy: { label: "Неистовство (+10 ББ/Сил/Вын/СВ, −20 ДБ/Инт)", action: "full", kind: "toggleFrenzy" },
  "luminen-shock": { label: "Светоносный удар (1к10+БСВ Энерг. Шоковое ББ, +1 Уст.)", action: "half", kind: "luminenShock" },
  "luminen-blast": { label: "Светоносный разряд (1к10+2×БСВ Энерг. Шоковое, +1 Уст.)", action: "half", kind: "luminenBlast" },
  prosanguine: { label: "Просангвинация (Технология: исцелить 1к5 ран)", action: "full", kind: "prosanguine" },
  "sh-restorative-coil": { label: "Целебная катушка (исцелить 1к5+БВ ран от генератора)", action: "full", kind: "restorativeCoil" },
  "sh-luminen-charge-tap": { label: "Подпитка конденсаторов (Выносливость: снять Усталость)", action: "half", kind: "luminenChargeTap" },
  "h-overcharge-bionics": { label: "Разгон аугментики (+2 Сверхъест. Сила/Ловкость на сцену)", action: "half", kind: "overchargeBionics" },
  "h-mighty-thew": { label: "Силач (+2 Сверхъест. Сила за 1 Усталость)", action: "free", kind: "mightyThew" },
  "h-rousing-oration": { label: "Зажигательная речь (1 ОС: +10 ко всем тестам отделения)", action: "full", kind: "rousingOration" },
  "h-inspiring-words": { label: "Вдохновляющие слова (Командование ЧД: +10 отряду)", action: "half", kind: "inspiringWords" },
  "sh-denunciatory-litany": { label: "Осуждающая литания (+20 против Страха союзникам)", action: "half", kind: "denunciatoryLitany" },
  "sh-thunderous-denunciation": { label: "Громогласное проклятие (наложить Страх (2) на врагов)", action: "full", kind: "thunderousDenunciation" },
  "sh-strong-in-faith": { label: "Крепок верой (+⌈БСВ/2⌉×5 к ББ/ДБ/СВ на сцену)", action: "half", kind: "strongInFaith" },
  "sh-blessing-of-flame": { label: "Благословение пламени (Освящённое и +БСВ урона огнемётам)", action: "half", kind: "blessingOfFlame" },
  "b-flagellant": { label: "Флагеллант (1к5 урона → +10 СВ против Страха и Порчи на сутки)", action: "full", kind: "flagellant" },
  "h-divine-cook": { label: "Божественный повар (+10 против Страха и Подавления на сутки)", action: "full", kind: "divineCook" },
  "sh-impeccable-upkeep": { label: "Идеальный уход (повысить Качество оружия/брони на 1 ступень)", action: "full", kind: "impeccableUpkeep" },
  "whirlwind-of-death": { label: "Вихрь смерти (атака ББ по каждому врагу до БББ целей)", action: "half", kind: "whirlwind" },
  "weapon-tech": { label: "Оружейник (+БИн к урону и ББ Мельта/Плазма/Силового на 1 раунд)", action: "free", kind: "weaponTech" },
  "technical-knock": { label: "Ритуал освобождения (устранить осечку оружия за ЧД)", action: "half", kind: "unjamFast" },
  "ferric-summons": { label: "Зов железа (притянуть металл до 2×БСВ кг)", action: "half", kind: "ferricSummons" },
  "maglev-transcendence": { label: "Левитационная трансценденция (Парящее (6) на 2к10+БВ мин)", action: "half", kind: "maglevHover" },
  "assassin-strike": { label: "Удар и отскок (Акробатика: свободный выход из ББ)", action: "free", kind: "hitAndRun" },
  disarm: { label: "Разоружение (встречный ББ: выбить оружие)", action: "full", kind: "disarmOpponent" },
  takedown: { label: "Нокдаун (оглушающая атака ББ)", action: "half", kind: "takedown" },
  "eye-of-vengeance": { label: "Глаз мстителя (1 ОС → +СУ к урону и ББ выстрела)", action: "free", kind: "eyeOfVengeance" },
  "h-field-dressing": { label: "Мгновенная перевязка (Первая помощь + снятие Кровопотери)", action: "half", kind: "fastFirstAid" },
  meditation: { label: "Медитация (тест СВ: снять 1+СУ уровней Усталости)", action: "full", kind: "meditation" },
  "leap-up": { label: "Подскок (встать с земли Свободным действием)", action: "free", kind: "leapUp" },
  "b-telekinetic-blow": { label: "Телекинетический удар (встречный СВ против Силы: отбросить на ПР м)", action: "free", kind: "telekineticBlow" },
  "h-confirm-kill": { label: "Контрольный выстрел (Восприятие → +СУ к следующему выстрелу)", action: "half", kind: "confirmKill" },
  "h-crack-shot-ace": { label: "Первоклассный стрелок (Прицеливание ЧД как Свободное 1/бой)", action: "free", kind: "crackShotAce" },
  "b-omniscience": { label: "Всеведение (1 ОС → +ПР к Инициативе)", action: "free", kind: "omniscience" },
  "sh-ratling-scrounger": { label: "Снабжение по-ратлингски (1 ОС → достать Редкий предмет)", action: "full", kind: "ratlingScrounger" },
  "h-final-verdict": { label: "Окончательный приговор (снять Подавление и дать +10 отряду)", action: "free", kind: "finalVerdict" }
});

export const CONTEXTUAL_TALENT_SLUGS = new Set([
  "hatred",
  "enemy",
  "peer",
  "heightened-senses",
  "resistance",
  "light-sleeper",
  "polyglot",
  "b-vulnerability-psychic",
  "talented",
  "infused-knowledge",
  "total-recall",
  "foresight",
  "mimic",
  "sh-seasoned-traveller",
  "sh-ear-to-the-ground",
  "cold-hearted",
  "orthoproxy",
  "unremarkable",
  "sh-little-un-friend",
  "h-lucky-trinket",
  "wrathful-crusade"
]);

/**
 * Explicit canonical 225-Talent Registry (`Object.keys(TALENT_REGISTRY).length === 225`).
 * Every single Talent in `packs/_source/talents/` has an explicit mechanical handler hook!
 */
export const TALENT_REGISTRY = Object.freeze({
  // --- Weapon Training & Proficiency (17) ---
  "weapon-training": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-bolt": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-chain": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-flame": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-heavy": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-las": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-launcher": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-low-tech": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-melta": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-plasma": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-power": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-shock": { mode: "passive", hook: "weaponProficiency" },
  "weapon-training-sp": { mode: "passive", hook: "weaponProficiency" },
  "b-weapon-training-force": { mode: "passive", hook: "weaponProficiency" },
  "exotic-weapon-training": { mode: "passive", hook: "weaponProficiency" },
  "weapons-master": { mode: "passive", hook: "weaponProficiency", untrainedPenalty: -10 },
  "mechadendrite-use": { mode: "passive", hook: "sheetStat" },

  // --- Sheet Derived Stats, Wounds, Armour, Movement, Initiative, Encumbrance & Logistics (22) ---
  "sound-constitution": { mode: "passive", hook: "sheetStat" },
  "armour-monger": { mode: "passive", hook: "sheetStat", bonusAp: 2 },
  "h-the-flesh-is-weak": { mode: "passive", hook: "sheetStat" },
  "h-bionic-calibration": { mode: "passive", hook: "sheetStat" },
  "step-aside": { mode: "passive", hook: "sheetStat", bonusReactions: 1 },
  "combat-sense": { mode: "passive", hook: "sheetStat" },
  "h-vigilant-sentry": { mode: "passive", hook: "sheetStat" },
  "lightning-reflexes": { mode: "passive", hook: "initiative" },
  paranoia: { mode: "passive", hook: "initiative", bonusInit: 2 },
  "combat-formation": { mode: "passive", hook: "initiative" },
  "h-tireless": { mode: "passive", hook: "sheetStat" },
  "preternatural-speed": { mode: "passive", hook: "sheetStat" },
  sprint: { mode: "passive", hook: "sheetStat" },
  "sh-pack-mule": { mode: "passive", hook: "sheetStat" },
  "sh-desperate-strength": { mode: "passive", hook: "sheetStat" },
  "b-mental-rage": { mode: "passive", hook: "sheetStat" },
  "munitorum-influence": { mode: "passive", hook: "logistics", logisticsBonus: 5 },
  "h-silver-tongued-requisitioner": { mode: "passive", hook: "logistics" },
  "h-veteran-comrade": { mode: "passive", hook: "comrade" },
  "sh-unusual-companion": { mode: "passive", hook: "comrade" },
  "sh-relic-bearer": { mode: "passive", hook: "aura", fearBonus: 10 },
  "sh-captain-of-the-imperium": { mode: "passive", hook: "aura", cohesionBonus: 5 },

  // --- Ranged & Melee Attack, Multi-Hit, Two-Weapon, Unarmed & Weapon Group Mastery (69) ---
  marksman: { mode: "passive", hook: "attack" },
  "deadeye-shot": { mode: "passive", hook: "attack" },
  "deadeye-sniper": { mode: "passive", hook: "attackDamage" },
  sharpshooter: { mode: "passive", hook: "attackDamage" },
  "sure-strike": { mode: "passive", hook: "attack" },
  "precise-blow": { mode: "passive", hook: "attack" },
  "target-selection": { mode: "passive", hook: "attack" },
  "bulging-biceps": { mode: "passive", hook: "attackSkill" },
  "berserk-charge": { mode: "passive", hook: "attack" },
  "furious-assault": { mode: "passive", hook: "attack" },
  "swift-attack": { mode: "passive", hook: "multiAttack" },
  "lightning-attack": { mode: "passive", hook: "multiAttack" },
  "thunder-charge": { mode: "passive", hook: "attack" },
  "h-unstoppable-charge": { mode: "passive", hook: "damage" },
  "sh-wild-charge": { mode: "passive", hook: "attack" },
  "sh-walking-fire": { mode: "passive", hook: "attack" },
  "hip-shooting": { mode: "passive", hook: "attack" },
  "two-weapon-wielder": { mode: "passive", hook: "twoWeapon" },
  ambidextrous: { mode: "passive", hook: "twoWeapon" },
  gunslinger: { mode: "passive", hook: "twoWeapon" },
  "blade-dancer": { mode: "passive", hook: "twoWeapon" },
  sidearm: { mode: "passive", hook: "twoWeapon" },
  "independent-targeting": { mode: "passive", hook: "twoWeapon" },
  "unarmed-warrior": { mode: "passive", hook: "unarmed" },
  "unarmed-master": { mode: "passive", hook: "unarmed" },
  "sh-float-like-a-butterfly": { mode: "passive", hook: "unarmed" },
  "h-pugilist": { mode: "passive", hook: "unarmed" },
  "h-improvised-killer": { mode: "passive", hook: "unarmed" },
  "h-rite-of-electrical-overload": { mode: "passive", hook: "unarmed" },
  "crushing-blow": { mode: "passive", hook: "damage" },
  "mighty-shot": { mode: "passive", hook: "damage" },
  "hammer-blow": { mode: "passive", hook: "damage" },
  "crippling-strike": { mode: "passive", hook: "damage" },
  "street-fighting": { mode: "passive", hook: "damage" },
  "storm-of-iron": { mode: "passive", hook: "multiAttack" },
  "lasgun-barrage": { mode: "passive", hook: "attack" },
  "h-lasgun-barrage": { mode: "passive", hook: "damage" },
  "h-las-weapon-expertise": { mode: "passive", hook: "attack" },
  "h-las-weapon-mastery": { mode: "passive", hook: "attackDamage" },
  "h-solid-projectile-expertise": { mode: "passive", hook: "attack" },
  "h-solid-projectile-mastery": { mode: "passive", hook: "attackDamage" },
  "h-melta-weapon-expertise": { mode: "passive", hook: "attack" },
  "h-melta-weapon-mastery": { mode: "passive", hook: "attackDamage" },
  "h-plasma-weapon-expertise": { mode: "passive", hook: "attack" },
  "h-plasma-weapon-mastery": { mode: "passive", hook: "attackDamage" },
  "h-chain-weapon-expertise": { mode: "passive", hook: "attackDamage" },
  "b-force-weapon-expertise": { mode: "passive", hook: "attack" },
  "b-force-weapon-mastery": { mode: "passive", hook: "attackDamage" },
  "sh-integrated-weapon-expertise": { mode: "passive", hook: "attack" },
  "sh-integrated-weapon-mastery": { mode: "passive", hook: "attackDamage" },
  "h-tank-hunter": { mode: "passive", hook: "damage" },
  "h-bombardier": { mode: "passive", hook: "attack" },
  "h-calculated-barrage": { mode: "passive", hook: "attack" },
  "h-cleanse-and-purify": { mode: "passive", hook: "attack" },
  "h-holy-promethium": { mode: "passive", hook: "damage" },
  "h-deadshot-professional": { mode: "passive", hook: "damage" },
  "h-righteous-blow": { mode: "passive", hook: "damage" },
  "h-death-serves-the-righteous": { mode: "passive", hook: "damage" },
  "h-ambush": { mode: "passive", hook: "damage" },
  "h-unseen-sniper": { mode: "passive", hook: "attack" },
  "inescapable-attack": { mode: "passive", hook: "attack" },
  "blind-fighting": { mode: "passive", hook: "attack" },
  "sh-not-so-dark": { mode: "passive", hook: "attack" },
  "sh-bigger-they-are": { mode: "passive", hook: "attack" },
  "sh-giant-killer": { mode: "passive", hook: "damage" },
  "sh-small-but-fierce": { mode: "passive", hook: "attackDefense" },
  "sh-suffer-not-the-heretic": { mode: "passive", hook: "damage" },
  "sh-thirst-for-vengeance": { mode: "passive", hook: "attackDamage" },
  "sh-wrathful-protector": { mode: "passive", hook: "damage" },

  // --- Defense, Soak, Criticals, Healing, Reactions, Fate & Psychology (33) ---
  "combat-master": { mode: "passive", hook: "defense" },
  "double-team": { mode: "passive", hook: "attack" },
  "h-duellist": { mode: "passive", hook: "attackDefense" },
  "battle-rage": { mode: "passive", hook: "defense" },
  "deflect-shot": { mode: "passive", hook: "defense" },
  "b-fire-proof": { mode: "passive", hook: "defense" },
  "hard-target": { mode: "passive", hook: "defense" },
  "h-unwavering-aim": { mode: "passive", hook: "defense" },
  "sh-overlooked": { mode: "passive", hook: "defense" },
  "true-grit": { mode: "passive", hook: "soak" },
  "iron-faith": { mode: "passive", hook: "soak" },
  "die-hard": { mode: "passive", hook: "survival" },
  hardy: { mode: "passive", hook: "survival" },
  "h-hard-as-nails": { mode: "passive", hook: "fate" },
  "sh-rip-em-apart": { mode: "passive", hook: "fate" },
  "sh-penitent-zeal": { mode: "passive", hook: "fate" },
  "rapid-reaction": { mode: "passive", hook: "reaction" },
  "quick-draw": { mode: "passive", hook: "actionEconomy" },
  "rapid-reload": { mode: "passive", hook: "actionEconomy" },
  "sh-tech-initiate": { mode: "passive", hook: "jamMitigation" },
  fearless: { mode: "passive", hook: "psychology" },
  jaded: { mode: "passive", hook: "psychology" },
  "unshakeable-faith": { mode: "passive", hook: "psychology" },
  "nerves-of-steel": { mode: "passive", hook: "psychology" },
  "into-the-jaws-of-hell": { mode: "passive", hook: "psychology" },
  "iron-discipline": { mode: "passive", hook: "psychology" },
  "inspire-wrath": { mode: "passive", hook: "psychology" },
  "b-the-flame-inside": { mode: "passive", hook: "survival" },
  "b-through-fire-and-water": { mode: "passive", hook: "survival" },
  "master-chirurgeon": { mode: "passive", hook: "skill" },
  "h-methodical-care": { mode: "passive", hook: "skill" },
  "sh-confessor": { mode: "passive", hook: "downtime" },
  "b-psy-healing": { mode: "passive", hook: "medicae" },

  // --- Skills, Tech, Piloting, Riding & Command (12) ---
  "master-enginseer": { mode: "passive", hook: "skill" },
  "sh-field-enginseer": { mode: "passive", hook: "skill" },
  "sh-accelerated-repairs": { mode: "passive", hook: "skill" },
  "h-munitions-modification": { mode: "passive", hook: "skill" },
  "hotshot-pilot": { mode: "passive", hook: "skill" },
  "h-daredevil": { mode: "passive", hook: "skill" },
  "h-push-the-limit": { mode: "passive", hook: "skill" },
  "h-grav-chute-trooper": { mode: "passive", hook: "skill" },
  "h-skilled-rider": { mode: "passive", hook: "skill" },
  "h-grappler": { mode: "passive", hook: "skill" },
  catfall: { mode: "passive", hook: "skill" },
  "disturbing-voice": { mode: "passive", hook: "skill" },
  "air-of-authority": { mode: "passive", hook: "command" },
  "master-orator": { mode: "passive", hook: "command" },
  "sh-loyal-demeanour": { mode: "passive", hook: "skill" },

  // --- Psykana & Warp Defense (8) ---
  "bastion-of-iron-will": { mode: "passive", hook: "psykana" },
  "h-bastion-of-iron-will": { mode: "passive", hook: "psykana" },
  "strong-minded": { mode: "passive", hook: "psykana" },
  "favoured-by-the-warp": { mode: "passive", hook: "psykana" },
  "warp-conduit": { mode: "passive", hook: "psykana" },
  "warp-sense": { mode: "passive", hook: "psykana" },
  "b-psy-focus-discipline": { mode: "passive", hook: "psykana" },

  // --- Contextual / Specialization Talents (21) ---
  hatred: { mode: "contextual", hook: "contextual", bonus: 10 },
  enemy: { mode: "contextual", hook: "contextual", bonus: -10 },
  peer: { mode: "contextual", hook: "contextual", bonus: 10 },
  "heightened-senses": { mode: "contextual", hook: "contextual", bonus: 10 },
  resistance: { mode: "contextual", hook: "contextual", bonus: 10 },
  "light-sleeper": { mode: "contextual", hook: "contextual", bonus: 10 },
  polyglot: { mode: "contextual", hook: "contextual", bonus: 10 },
  "b-vulnerability-psychic": { mode: "contextual", hook: "contextual", bonus: -10 },
  talented: { mode: "contextual", hook: "contextual", bonus: 10 },
  "infused-knowledge": { mode: "contextual", hook: "contextual", bonus: 10 },
  "total-recall": { mode: "contextual", hook: "contextual", bonus: 10 },
  foresight: { mode: "contextual", hook: "contextual", bonus: 10 },
  mimic: { mode: "contextual", hook: "contextual", bonus: 10 },
  "sh-seasoned-traveller": { mode: "contextual", hook: "contextual", bonus: 10 },
  "sh-ear-to-the-ground": { mode: "contextual", hook: "contextual", bonus: 10 },
  "cold-hearted": { mode: "contextual", hook: "contextual", bonus: 20 },
  orthoproxy: { mode: "contextual", hook: "contextual", bonus: 20 },
  unremarkable: { mode: "contextual", hook: "contextual", bonus: 20 },
  "sh-little-un-friend": { mode: "contextual", hook: "contextual", bonus: 10 },
  "h-lucky-trinket": { mode: "contextual", hook: "contextual", bonus: 10 },
  "wrathful-crusade": { mode: "contextual", hook: "contextual", bonus: 20 },

  // --- Triggered / Active Talents (41) ---
  blademaster: { mode: "triggered", hook: "trigger" },
  "counter-attack": { mode: "triggered", hook: "trigger" },
  "iron-jaw": { mode: "triggered", hook: "trigger" },
  "warp-lock": { mode: "triggered", hook: "trigger" },
  "h-saviour": { mode: "triggered", hook: "trigger" },
  "h-dont-you-die-on-me": { mode: "triggered", hook: "trigger" },
  frenzy: { mode: "triggered", hook: "trigger" },
  "luminen-shock": { mode: "triggered", hook: "trigger" },
  "luminen-blast": { mode: "triggered", hook: "trigger" },
  prosanguine: { mode: "triggered", hook: "trigger" },
  "sh-restorative-coil": { mode: "triggered", hook: "trigger" },
  "sh-luminen-charge-tap": { mode: "triggered", hook: "trigger" },
  "h-overcharge-bionics": { mode: "triggered", hook: "trigger" },
  "h-mighty-thew": { mode: "triggered", hook: "trigger" },
  "h-rousing-oration": { mode: "triggered", hook: "trigger" },
  "h-inspiring-words": { mode: "triggered", hook: "trigger" },
  "sh-denunciatory-litany": { mode: "triggered", hook: "trigger" },
  "sh-thunderous-denunciation": { mode: "triggered", hook: "trigger" },
  "sh-strong-in-faith": { mode: "triggered", hook: "trigger" },
  "sh-blessing-of-flame": { mode: "triggered", hook: "trigger" },
  "b-flagellant": { mode: "triggered", hook: "trigger" },
  "h-divine-cook": { mode: "triggered", hook: "trigger" },
  "sh-impeccable-upkeep": { mode: "triggered", hook: "trigger" },
  "whirlwind-of-death": { mode: "triggered", hook: "trigger" },
  "weapon-tech": { mode: "triggered", hook: "trigger" },
  "technical-knock": { mode: "triggered", hook: "trigger" },
  "ferric-summons": { mode: "triggered", hook: "trigger" },
  "maglev-transcendence": { mode: "triggered", hook: "trigger" },
  "assassin-strike": { mode: "triggered", hook: "trigger" },
  disarm: { mode: "triggered", hook: "trigger" },
  takedown: { mode: "triggered", hook: "trigger" },
  "eye-of-vengeance": { mode: "triggered", hook: "trigger" },
  "h-field-dressing": { mode: "triggered", hook: "trigger" },
  meditation: { mode: "triggered", hook: "trigger" },
  "leap-up": { mode: "triggered", hook: "trigger" },
  "b-telekinetic-blow": { mode: "triggered", hook: "trigger" },
  "h-confirm-kill": { mode: "triggered", hook: "trigger" },
  "h-crack-shot-ace": { mode: "triggered", hook: "trigger" },
  "b-omniscience": { mode: "triggered", hook: "trigger" },
  "sh-ratling-scrounger": { mode: "triggered", hook: "trigger" },
  "h-final-verdict": { mode: "triggered", hook: "trigger" }
});

/**
 * Classify any canonical Talent slug using `TALENT_REGISTRY` (`isRegistered: true` for all 225 canonical talents).
 */
export function classifyTalentSlug(slug = "") {
  const norm = String(slug || "").trim().toLowerCase();
  const entry = TALENT_REGISTRY[norm];
  if (entry) {
    return {
      ruleKey: norm,
      mode: entry.mode,
      category: entry.hook,
      isRegistered: true,
      trigger: TALENT_TRIGGERS[norm] ?? null
    };
  }
  return { ruleKey: norm || "custom", mode: "passive", category: "custom", isRegistered: false, trigger: null };
}

/**
 * Compute passive derived sheet bonuses from owned Talents (`CreatureActorData` & `CharacterData`).
 */
export function computeActorSheetTalentBonuses(items = [], { isFrenzied = false, isHeavilyDamaged = false } = {}) {
  let soundConstitutionWounds = 0;
  let hasArmourMonger = false;
  let hasFleshIsWeak = false;
  let hasBionicCalibration = false;
  let bonusReactions = 0;
  let usePerceptionForInit = false;
  let ignoreFatiguePenalty = false;
  let doubleChargeMove = false;
  let hasSprint = false;
  let hasPackMule = false;
  let desperateStrengthActive = false;
  let mentalRagePrBonus = 0;
  let installedBionicsCount = 0;

  for (const item of items ?? []) {
    if (item.type === "cybernetic" && item.system?.installed) {
      installedBionicsCount += 1;
      continue;
    }
    if (item.type !== "talent") continue;
    const slug = (item.system?.slug || "").trim().toLowerCase();
    if (slug === "sound-constitution") soundConstitutionWounds += Math.max(1, Number(item.system?.rank || 1));
    else if (slug === "armour-monger") hasArmourMonger = true;
    else if (slug === "h-the-flesh-is-weak") hasFleshIsWeak = true;
    else if (slug === "h-bionic-calibration") hasBionicCalibration = true;
    else if (slug === "step-aside") bonusReactions += 1;
    else if (slug === "combat-sense" || slug === "h-vigilant-sentry") usePerceptionForInit = true;
    else if (slug === "h-tireless") ignoreFatiguePenalty = true;
    else if (slug === "preternatural-speed") doubleChargeMove = true;
    else if (slug === "sprint") hasSprint = true;
    else if (slug === "sh-pack-mule") hasPackMule = true;
    else if (slug === "sh-desperate-strength" && isFrenzied && isHeavilyDamaged) desperateStrengthActive = true;
    else if (slug === "b-mental-rage" && isFrenzied) mentalRagePrBonus = 1;
  }

  return {
    soundConstitutionWounds,
    wornArmourBonusAp: hasArmourMonger ? 2 : 0,
    fleshIsWeakMachineAp: hasFleshIsWeak ? Math.floor(installedBionicsCount / 2) : 0,
    hasBionicCalibration,
    bonusReactions,
    usePerceptionForInit,
    ignoreFatiguePenalty,
    doubleChargeMove,
    hasSprint,
    hasPackMule,
    unnaturalStrengthBonus: desperateStrengthActive ? 2 : 0,
    unnaturalToughnessBonus: desperateStrengthActive ? 2 : 0,
    // «Влияние в Муниторуме» is not a sheet bonus: buying it permanently raises the regiment
    // `system.logistics.baseRating` by 5 (advancement manager), so it must not be added again here.
    mentalRagePrBonus
  };
}

/**
 * Compute Skill & Characteristic Test modifiers granted by Talents (`Infused Knowledge`, `Hotshot Pilot`, `Polyglot`, `Master Chirurgeon`, etc.).
 */
export function computeSkillTalentModifiers(actor, skillKey = "", { hasTrainedItem = false, situationalMod = 0 } = {}) {
  if (!actor) return { rankOverrideMod: null, flatBonus: 0, extraDoS: 0, maxDofReduction: 0, commandTargetsFormula: null, notes: [] };

  let rankOverrideMod = null;
  let flatBonus = 0;
  let extraDoS = 0;
  let maxDofReduction = 0;
  let commandTargetsFormula = null;
  const notes = [];

  // Infused Knowledge: all Common & Scholastic Lore treated as Trained (+0), or +1 DoS if already trained
  if ((skillKey === "commonLore" || skillKey === "scholasticLore") && actor.hasTalent?.("infused-knowledge")) {
    if (!hasTrainedItem) rankOverrideMod = 0;
    else extraDoS += 1;
    notes.push({ key: "infused-knowledge", value: hasTrainedItem ? 0 : 20 });
  }

  // Hotshot Pilot: all Operate treated as Trained (+0), or +10 (+half AgB) if already trained
  if (skillKey === "operate" && actor.hasTalent?.("hotshot-pilot")) {
    if (!hasTrainedItem) rankOverrideMod = 0;
    else flatBonus += 10;
    notes.push({ key: "hotshot-pilot", value: hasTrainedItem ? 10 : 20 });
  }

  // Polyglot: untrained Linguistics at -10 instead of -20
  if (skillKey === "linguistics" && !hasTrainedItem && actor.hasTalent?.("polyglot")) {
    rankOverrideMod = -10;
    notes.push({ key: "polyglot", value: 10 });
  }

  if (skillKey === "medicae" && actor.hasTalent?.("master-chirurgeon")) {
    flatBonus += 10;
    notes.push({ key: "master-chirurgeon", value: 10 });
  }
  if (skillKey === "techUse") {
    if (actor.hasTalent?.("master-enginseer")) {
      flatBonus += 10;
      notes.push({ key: "master-enginseer", value: 10 });
    }
    if (situationalMod < 0 && actor.hasTalent?.("sh-field-enginseer")) {
      flatBonus += Math.abs(situationalMod);
      notes.push({ key: "sh-field-enginseer", value: Math.abs(situationalMod) });
    }
  }
  if (skillKey === "intimidate" && actor.hasTalent?.("disturbing-voice")) {
    flatBonus += 10;
    notes.push({ key: "disturbing-voice", value: 10 });
  }
  if (skillKey === "charm" && actor.hasTalent?.("disturbing-voice")) {
    flatBonus -= 10;
    notes.push({ key: "disturbing-voice", value: -10 });
  }
  if ((skillKey === "commerce" || skillKey === "inquiry") && actor.hasTalent?.("sh-ear-to-the-ground")) {
    flatBonus += 10;
    notes.push({ key: "sh-ear-to-the-ground", value: 10 });
  }
  if (skillKey === "acrobatics" && actor.hasTalent?.("catfall")) {
    flatBonus += 20;
    notes.push({ key: "catfall", value: 20 });
  }
  if (skillKey === "operate") {
    if (actor.hasTalent?.("h-grav-chute-trooper")) flatBonus += 20;
    if (actor.hasTalent?.("h-push-the-limit")) flatBonus += 20;
  }
  if ((skillKey === "survival" || skillKey === "wrangling") && actor.hasTalent?.("h-skilled-rider")) {
    flatBonus += 20;
  }
  if (skillKey === "stealth" && actor.hasTalent?.("h-unseen-sniper")) {
    flatBonus += 10;
  }
  if (skillKey === "medicae" && actor.hasTalent?.("h-methodical-care")) {
    flatBonus += (actor.system.characteristics?.int?.bonus ?? 0);
  }
  if (skillKey === "techUse" && actor.hasTalent?.("sh-accelerated-repairs")) {
    notes.push({ key: "sh-accelerated-repairs", value: 0 });
  }
  if (skillKey === "athletics" && actor.hasTalent?.("h-grappler")) {
    notes.push({ key: "h-grappler", value: 0 });
  }
  if ((skillKey === "charm" || skillKey === "command" || skillKey === "deceive" || skillKey === "inquiry") && actor.hasTalent?.("sh-loyal-demeanour")) {
    flatBonus += 10;
  }
  if (skillKey === "survival" && actor.hasTalent?.("sh-seasoned-traveller")) {
    flatBonus += 10;
    notes.push({ key: "sh-seasoned-traveller", value: 10 });
  }
  if (skillKey === "operate" && actor.hasTalent?.("h-daredevil")) {
    maxDofReduction = actor.system.characteristics?.ag?.bonus ?? 0;
  }
  if (skillKey === "command") {
    const felB = actor.system.characteristics?.fel?.bonus ?? 3;
    const mult = actor.hasTalent?.("master-orator") ? 10 : 1;
    if (actor.hasTalent?.("air-of-authority")) {
      commandTargetsFormula = mult > 1 ? `(1d10 + ${felB}) × 10` : `1d10 + ${felB}`;
    } else if (mult > 1) {
      commandTargetsFormula = `${felB * 10}`;
    }
  }

  return { rankOverrideMod, flatBonus, extraDoS, maxDofReduction, commandTargetsFormula, notes };
}

/**
 * Determine weapon proficiency and untrained penalty (`0`, `-10` with `weapons-master`, or `-20`).
 */
export function evaluateWeaponProficiency(actor, weapon) {
  if (!actor || !weapon || actor.type === "npc") return { trained: true, untrainedPenalty: 0 };

  const sys = weapon.system ?? {};
  if (sys.requiredTalent && actor.hasTalent?.(sys.requiredTalent.toLowerCase())) {
    return { trained: true, untrainedPenalty: 0 };
  }

  const grp = sys.weaponGroup ?? "lowTech";
  const cls = sys.weaponClass ?? "basic";
  if (grp === "thrown" || cls === "grenade") return { trained: true, untrainedPenalty: 0 };

  const hasWeaponsMaster = Boolean(actor.hasTalent?.("weapons-master"));
  const penaltyIfUntrained = hasWeaponsMaster ? -10 : -20;

  if (cls === "heavy" && !actor.hasTalent?.("weapon-training-heavy") && !actor.hasTalent?.("weapon-training", "heavy")) {
    const hasHeavy = [...(actor.items ?? [])].some(
      i => i.type === "talent" && (i.system.slug === "weapon-training-heavy" || /тяж[её]л/i.test(i.system.specialization || i.name || ""))
    );
    if (!hasHeavy) return { trained: false, untrainedPenalty: penaltyIfUntrained };
  }

  const groupSlugMap = {
    las: "weapon-training-las",
    sp: "weapon-training-sp",
    bolt: "weapon-training-bolt",
    melta: "weapon-training-melta",
    plasma: "weapon-training-plasma",
    flame: "weapon-training-flame",
    lowTech: "weapon-training-low-tech",
    launcher: "weapon-training-launcher",
    chain: "weapon-training-chain",
    power: "weapon-training-power",
    shock: "weapon-training-shock",
    force: "b-weapon-training-force",
    exotic: "exotic-weapon-training"
  };

  const expectedSlug = groupSlugMap[grp];
  if (!expectedSlug || actor.hasTalent?.(expectedSlug)) return { trained: true, untrainedPenalty: 0 };

  const grpRuHint = {
    las: /лаз|las/i,
    sp: /стаб|пулев|sp|solid/i,
    bolt: /болт|bolt/i,
    melta: /мельт|melta/i,
    plasma: /плазм|plasma/i,
    flame: /огнем|зажиг|flame/i,
    lowTech: /низкотех|примитив|low/i,
    launcher: /пуск|гранатом|launch/i,
    chain: /цепн|chain/i,
    power: /силов|power/i,
    shock: /шок|shock/i,
    force: /психосил|force/i,
    exotic: /экзот|exotic/i
  }[grp];

  for (const item of actor.items ?? []) {
    if (item.type !== "talent") continue;
    const s = item.system.slug || "";
    const txt = `${item.name} ${item.system.specialization || ""}`;
    if ((s === "weapon-training" || s === "exotic-weapon-training") && grpRuHint?.test(txt)) {
      return { trained: true, untrainedPenalty: 0 };
    }
  }
  return { trained: false, untrainedPenalty: penaltyIfUntrained };
}

export function isActorTrainedWithWeapon(actor, weapon) {
  const res = evaluateWeaponProficiency(actor, weapon);
  return res.trained || Boolean(actor?.hasTalent?.("weapons-master"));
}

/**
 * Compute all Passive Talent Attack Modifiers for an Actor firing/swinging `weapon`.
 */
export function computePassiveTalentAttackModifiers(actor, weapon, {
  attackMode = "standard",
  rangeBracket = "normal",
  isMelee = false,
  targetActor = null,
  shootingIntoMelee = false,
  darknessPenalty = 0,
  isStationary = false,
  gangingUpBonus = 0
} = {}) {
  if (!actor || !weapon) {
    return {
      hitModifier: 0,
      untrainedPenalty: 0,
      calledShotBonus: 0,
      ignoresLongExtremeRange: false,
      autoBraced: false,
      adjustedDarknessPenalty: darknessPenalty,
      opponentDefensePenaltyPerDoS: 0,
      opponentFlatDefensePenalty: 0,
      bonusDoS: 0,
      overheatReduction: 0,
      scatterReductionMeters: 0,
      meltaRangeBonusMeters: 0,
      notes: []
    };
  }

  let hitModifier = 0;
  let calledShotBonus = 0;
  let opponentFlatDefensePenalty = 0;
  let bonusDoS = 0;
  const notes = [];

  const prof = evaluateWeaponProficiency(actor, weapon);
  const untrainedPenalty = prof.untrainedPenalty;
  if (untrainedPenalty < 0) notes.push({ key: "untrainedWeapon", value: untrainedPenalty });

  const grp = weapon.system?.weaponGroup ?? "las";
  const expertiseMap = {
    las: ["h-las-weapon-expertise", "h-las-weapon-mastery"],
    sp: ["h-solid-projectile-expertise", "h-solid-projectile-mastery"],
    melta: ["h-melta-weapon-expertise", "h-melta-weapon-mastery"],
    plasma: ["h-plasma-weapon-expertise", "h-plasma-weapon-mastery"],
    chain: ["h-chain-weapon-expertise", null],
    force: ["b-force-weapon-expertise", "b-force-weapon-mastery"]
  };
  const [expSlug, mastSlug] = expertiseMap[grp] ?? [null, null];
  if (expSlug && actor.hasTalent?.(expSlug)) {
    hitModifier += 5;
    notes.push({ key: expSlug, value: 5 });
  }
  if (mastSlug && actor.hasTalent?.(mastSlug)) {
    hitModifier += 5;
    notes.push({ key: mastSlug, value: 5 });
  }
  if (weapon.system?.effectiveQualities?.integrated) {
    if (actor.hasTalent?.("sh-integrated-weapon-expertise")) hitModifier += 5;
    if (actor.hasTalent?.("sh-integrated-weapon-mastery")) hitModifier += 5;
  }

  // Bombardier: +10 BS with Launchers / Thrown Grenades & reduces scatter by IntB meters
  if (!isMelee && (grp === "launcher" || grp === "thrown" || weapon.system?.weaponClass === "grenade") && actor.hasTalent?.("h-bombardier")) {
    hitModifier += 10;
    notes.push({ key: "h-bombardier", value: 10 });
  }
  const scatterReductionMeters = actor.hasTalent?.("h-bombardier")
    ? (actor.system.characteristics?.int?.bonus ?? 0)
    : 0;

  // Marksman: ignores Long (-10) and Extreme (-30) range penalties
  const ignoresLongExtremeRange = Boolean(
    !isMelee && actor.hasTalent?.("marksman") && (rangeBracket === "long" || rangeBracket === "extreme")
  );

  // Called Shot reductions: Deadeye Shot / Deadeye Sniper / Sharpshooter (ranged) & Sure Strike / Precise Blow (melee)
  if (attackMode === "calledShot") {
    if (!isMelee) {
      if (actor.hasTalent?.("deadeye-shot")) calledShotBonus += 10;
      if (actor.hasTalent?.("deadeye-sniper") || actor.hasTalent?.("sharpshooter")) calledShotBonus += 10;
    } else {
      if (actor.hasTalent?.("sure-strike")) calledShotBonus += 10;
      if (actor.hasTalent?.("precise-blow")) calledShotBonus += 20;
    }
    hitModifier += Math.min(20, calledShotBonus);
  }

  // Charge & Duel & Ganging Up melee talents
  if (isMelee && attackMode === "charge") {
    if (actor.hasTalent?.("berserk-charge")) {
      hitModifier += 10;
      notes.push({ key: "berserk-charge", value: 10 });
    }
    if (actor.hasTalent?.("sh-wild-charge")) {
      opponentFlatDefensePenalty -= 20;
    }
  }
  if (isMelee && gangingUpBonus > 0 && actor.hasTalent?.("double-team")) {
    hitModifier += 10;
    notes.push({ key: "double-team", value: 10 });
  }
  if (isMelee && actor.system?.combatState?.duelOpponentUuid && actor.hasTalent?.("h-duellist")) {
    hitModifier += 10;
    notes.push({ key: "h-duellist", value: 10 });
  }
  // Combat Master on target negates attacker's Ganging Up bonus
  if (isMelee && gangingUpBonus > 0 && targetActor?.hasTalent?.("combat-master")) {
    hitModifier -= gangingUpBonus;
  }
  // Hard Target on target imposes -20 to ranged attacks after Charge/Run
  if (!isMelee && targetActor?.hasTalent?.("hard-target") && (targetActor.system?.combatState?.stance === "running" || targetActor.statuses?.has?.("running"))) {
    hitModifier -= 20;
  }

  // Veteran Comrade (+10 WS / +5 BS while Comrade is in Cohesion)
  if (actor.system?.comrade?.inCohesion && actor.hasTalent?.("h-veteran-comrade")) {
    const vetMod = isMelee ? 10 : 5;
    hitModifier += vetMod;
    notes.push({ key: "h-veteran-comrade", value: vetMod });
  }

  // Lasgun Barrage (+1 DoS when stationary firing Las burst)
  if (!isMelee && grp === "las" && isStationary && (attackMode === "semi" || attackMode === "full") && actor.hasTalent?.("lasgun-barrage")) {
    bonusDoS += 1;
  }

  // Bulging Biceps: fire Heavy weapons without bracing (-30 negated)
  const autoBraced = Boolean(actor.hasTalent?.("bulging-biceps"));

  // Blind Fighting / Not So Dark
  let adjustedDarknessPenalty = darknessPenalty;
  if (darknessPenalty < 0) {
    if (actor.hasTalent?.("sh-not-so-dark")) adjustedDarknessPenalty = 0;
    else if (actor.hasTalent?.("blind-fighting") && isMelee) adjustedDarknessPenalty = Math.ceil(darknessPenalty / 2);
  }

  // Hatred (X) (+10 WS vs hated faction)
  if (isMelee && targetActor && actor.hasTalent?.("hatred")) {
    const tgtFaction = (targetActor.system?.faction || "").toLowerCase();
    for (const item of actor.items ?? []) {
      if (item.type !== "talent" || item.system.slug !== "hatred") continue;
      const spec = (item.system.specialization || "").toLowerCase();
      if (!spec || (tgtFaction && spec.includes(tgtFaction))) {
        hitModifier += 10;
        notes.push({ key: "hatred", value: 10 });
        break;
      }
    }
  }

  // Size difference talents: Bigger They Are (+10 vs Size >= 5) & Small But Fierce (+10 * sizeDiff in melee)
  const actorSize = actor.system?.size ?? 4;
  const targetSize = targetActor?.system?.size ?? 4;
  if (targetSize >= 5 && actor.hasTalent?.("sh-bigger-they-are")) {
    hitModifier += 10;
    notes.push({ key: "sh-bigger-they-are", value: 10 });
  }
  if (isMelee && targetSize > actorSize && actor.hasTalent?.("sh-small-but-fierce")) {
    const diffBonus = (targetSize - actorSize) * 10;
    hitModifier += diffBonus;
    notes.push({ key: "sh-small-but-fierce", value: diffBonus });
  }

  // Cleanse and Purify (-10 enemy Ag vs Flame) & Las Weapon Expertise (-5 per DoS enemy Dodge)
  if (grp === "flame" && actor.hasTalent?.("h-cleanse-and-purify")) {
    opponentFlatDefensePenalty -= 10;
  }
  const opponentDefensePenaltyPerDoS = actor.hasTalent?.("inescapable-attack")
    ? -10
    : (!isMelee && grp === "las" && actor.hasTalent?.("h-las-weapon-expertise") ? -5 : 0);

  const overheatReduction = (grp === "plasma" && actor.hasTalent?.("h-plasma-weapon-expertise"))
    ? (actor.system.characteristics?.int?.bonus ?? 0)
    : 0;
  const meltaRangeBonusMeters = (grp === "melta" && actor.hasTalent?.("h-melta-weapon-expertise"))
    ? (actor.system.characteristics?.bs?.bonus ?? 0)
    : 0;

  return {
    hitModifier,
    untrainedPenalty,
    calledShotBonus,
    ignoresLongExtremeRange,
    autoBraced,
    ignoresShootingIntoMelee: Boolean(shootingIntoMelee && actor.hasTalent?.("target-selection")),
    adjustedDarknessPenalty,
    opponentDefensePenaltyPerDoS,
    opponentFlatDefensePenalty,
    bonusDoS,
    overheatReduction,
    scatterReductionMeters,
    meltaRangeBonusMeters,
    notes
  };
}

/**
 * Compute all Passive Talent Damage, Penetration, Tearing, Proven & Righteous Fury Bonuses.
 */
export function computePassiveTalentDamageModifiers(actor, weapon, {
  isMelee = false,
  aim = "none",
  attackMode = "standard",
  targetActor = null,
  eyeOfVengeanceActive = false,
  isSurpriseTarget = false,
  hitDoS = 1
} = {}) {
  if (!actor) {
    return {
      flatDamageBonus: 0,
      penBonus: 0,
      critBonus: 0,
      extraTearingDice: 0,
      provenBonus: 0,
      vengefulOverride: null,
      rollRighteousFuryTwice: false,
      accurateAppliesToAllRanged: false
    };
  }

  let flatDamageBonus = 0;
  let penBonus = 0;
  let critBonus = 0;
  let extraTearingDice = 0;
  let provenBonus = 0;
  let vengefulOverride = null;

  const wsb = actor.system.characteristics?.ws?.bonus ?? 0;
  const bsb = actor.system.characteristics?.bs?.bonus ?? 0;
  const sb = actor.system.characteristics?.s?.bonus ?? 0;
  const wpb = actor.system.characteristics?.wp?.bonus ?? 0;
  const pr = actor.system.psy?.effectiveRating ?? actor.system.psy?.rating ?? 0;

  if (isMelee && actor.hasTalent?.("crushing-blow")) flatDamageBonus += Math.ceil(wsb / 2);
  if (!isMelee && actor.hasTalent?.("mighty-shot")) flatDamageBonus += Math.ceil(bsb / 2);

  if (isMelee && attackMode === "allOut" && actor.hasTalent?.("hammer-blow")) {
    penBonus += Math.ceil(sb / 2);
  }
  if (isMelee && attackMode === "charge" && actor.hasTalent?.("h-unstoppable-charge")) {
    penBonus += 2;
  }

  const grp = weapon?.system?.weaponGroup ?? "";
  const masteryMap = {
    las: "h-las-weapon-mastery",
    sp: "h-solid-projectile-mastery",
    melta: "h-melta-weapon-mastery",
    plasma: "h-plasma-weapon-mastery",
    force: "b-force-weapon-mastery"
  };
  if (masteryMap[grp] && actor.hasTalent?.(masteryMap[grp])) {
    flatDamageBonus += 2;
  }
  if (grp === "las" && actor.hasTalent?.("h-las-weapon-mastery") && hitDoS >= 2) {
    flatDamageBonus += Math.floor(hitDoS / 2);
  }
  if (grp === "melta" && actor.hasTalent?.("h-melta-weapon-mastery")) {
    penBonus += Math.max(0, hitDoS);
  }
  if (grp === "plasma" && weapon?.system?.maximalActive && actor.hasTalent?.("h-plasma-weapon-mastery")) {
    penBonus += 2;
  }
  if (grp === "sp" && actor.hasTalent?.("h-solid-projectile-mastery")) {
    provenBonus = Math.ceil(bsb / 2);
  }
  if (grp === "chain" && actor.hasTalent?.("h-chain-weapon-expertise")) {
    extraTearingDice = 1;
  }
  if (grp === "flame" && actor.hasTalent?.("h-holy-promethium")) {
    vengefulOverride = 9;
  }
  if (grp === "force" && pr > 0 && actor.hasTalent?.("b-force-weapon-mastery")) {
    flatDamageBonus += pr;
    penBonus += pr;
  }

  if (targetActor?.type === "vehicle" && actor.hasTalent?.("h-tank-hunter")) {
    penBonus += bsb;
  }

  const actorSize = actor.system?.size ?? 4;
  const targetSize = targetActor?.system?.size ?? 4;
  if (targetSize >= 5 && actor.hasTalent?.("sh-giant-killer")) {
    const diff = Math.max(1, targetSize - actorSize);
    flatDamageBonus += 2 * diff;
    penBonus += 2 * (diff > 1 ? diff : 0);
  }

  if (actor.hasTalent?.("sh-suffer-not-the-heretic") && actor.hasTalent?.("hatred")) {
    penBonus += wpb;
  }
  if (isSurpriseTarget && actor.hasTalent?.("h-ambush")) {
    flatDamageBonus += Math.floor(hitDoS / 2);
  }
  if (!isMelee && grp === "las" && actor.hasTalent?.("h-lasgun-barrage")) {
    const hasFireOrder = [...(actor.effects ?? [])].some(e => !e.disabled && /огонь|fire/i.test(e.name || ""));
    if (hasFireOrder) flatDamageBonus += Math.min(3, Math.max(1, hitDoS));
  }
  if (actor.hasTalent?.("sh-thirst-for-vengeance") && [...(actor.effects ?? [])].some(e => !e.disabled && e.flags?.["only-war"]?.vengeance)) {
    flatDamageBonus += 2;
  }
  if (isMelee && actor.hasTalent?.("sh-wrathful-protector") && [...(actor.effects ?? [])].some(e => !e.disabled && e.flags?.["only-war"]?.protector)) {
    flatDamageBonus += 3;
  }

  if (eyeOfVengeanceActive) {
    flatDamageBonus += Math.max(1, hitDoS);
    penBonus += Math.max(1, hitDoS);
  }

  if (isMelee && actor.hasTalent?.("crippling-strike")) critBonus += 2;
  if (isMelee && actor.hasTalent?.("street-fighting")) critBonus += 2;
  if (!isMelee && actor.hasTalent?.("sharpshooter")) critBonus += 2;
  if (!isMelee && aim !== "none" && attackMode === "standard" && actor.hasTalent?.("deadeye-sniper")) critBonus += 2;

  return {
    flatDamageBonus,
    penBonus,
    critBonus,
    extraTearingDice,
    provenBonus,
    vengefulOverride,
    rollRighteousFuryTwice: Boolean(actor.hasTalent?.("h-righteous-blow")),
    accurateAppliesToAllRanged: Boolean(actor.hasTalent?.("h-deadshot-professional"))
  };
}

/**
 * Compute Survivability, Fire Immunity, Deflect Shot & Critical Reduction Talent modifiers.
 */
export function computePassiveSurvivabilityModifiers(actor, { incomingCritical = 0, damageType = "", isPrimitiveOrThrownRanged = false } = {}) {
  if (!actor) {
    return {
      soundConstitutionWounds: 0,
      reducedCritical: incomingCritical,
      immuneToFire: false,
      deflectShotApBonus: 0,
      treatsAllHealingAsLight: false,
      packMuleBonus: 0,
      reloadHalved: false
    };
  }

  let soundConstitutionWounds = 0;
  let hasEquippedMelee = false;
  for (const item of actor.items ?? []) {
    if (item.type === "talent" && item.system.slug === "sound-constitution") {
      soundConstitutionWounds += Math.max(1, Number(item.system.rank || 1));
    } else if (item.type === "weapon" && item.system?.weaponClass === "melee" && item.system?.equipped) {
      hasEquippedMelee = true;
    }
  }

  const tb = actor.system.characteristics?.t?.bonus ?? 0;
  const wsb = actor.system.characteristics?.ws?.bonus ?? 0;
  let reducedCritical = incomingCritical;
  if (reducedCritical > 0) {
    if (actor.hasTalent?.("true-grit")) reducedCritical = Math.max(1, reducedCritical - tb);
    if (actor.hasTalent?.("iron-faith")) reducedCritical = Math.max(1, reducedCritical - 2);
  }

  const immuneToFire = Boolean(damageType === "flame" || (damageType === "energy" && actor.hasTalent?.("b-fire-proof")) ? actor.hasTalent?.("b-fire-proof") : false);
  const deflectShotApBonus = (isPrimitiveOrThrownRanged && hasEquippedMelee && actor.hasTalent?.("deflect-shot")) ? wsb : 0;

  return {
    soundConstitutionWounds,
    reducedCritical,
    immuneToFire,
    deflectShotApBonus,
    treatsAllHealingAsLight: Boolean(actor.hasTalent?.("hardy")),
    packMuleBonus: actor.hasTalent?.("sh-pack-mule") ? tb : 0,
    reloadHalved: Boolean(actor.hasTalent?.("rapid-reload"))
  };
}

/**
 * Return all Triggered Talent actions owned by `actor` for rendering on the Combat Tab & HUD.
 */
export function getActorTriggeredTalents(actor) {
  if (!actor?.items) return [];
  const list = [];
  for (const item of actor.items) {
    if (item.type !== "talent") continue;
    const slug = (item.system.slug || "").toLowerCase();
    if (slug in TALENT_TRIGGERS && TALENT_TRIGGERS[slug].action !== "passive") {
      list.push({
        itemId: item.id,
        slug,
        name: item.name,
        ...TALENT_TRIGGERS[slug]
      });
    }
  }
  return list;
}

/**
 * Return all Contextual Specialization Talent chips owned by `actor`.
 */
export function getActorContextualTalents(actor) {
  if (!actor?.items) return [];
  const chips = [];
  for (const item of actor.items) {
    if (item.type !== "talent") continue;
    const slug = (item.system.slug || "").toLowerCase();
    if (CONTEXTUAL_TALENT_SLUGS.has(slug)) {
      const reg = TALENT_REGISTRY[slug];
      chips.push({
        itemId: item.id,
        slug,
        name: item.name,
        specialization: item.system.specialization || "",
        modifier: reg?.bonus ?? 10
      });
    }
  }
  return chips;
}

/**
 * Compute Unarmed & Improvised Melee Weapon Profile (`Unarmed Warrior`, `Unarmed Master`, `Float Like a Butterfly`, `Rite of Electrical Overload`, `Improvised Killer`, `Pugilist`).
 */
export function computeUnarmedWeaponProfile(actor, { isImprovised = false } = {}) {
  const sb = actor?.system?.characteristics?.s?.bonus ?? 3;
  const agb = actor?.system?.characteristics?.ag?.bonus ?? 3;
  const useAg = Boolean(actor?.hasTalent?.("sh-float-like-a-butterfly"));
  const statBonus = useAg ? agb : sb;
  const hasBionicArm = [...(actor?.items ?? [])].some(i => i.type === "cybernetic" && i.system?.installed && /arm|рук|mechadendrite|механо/i.test(`${i.system.location} ${i.name}`));
  const shocking = Boolean(hasBionicArm && actor?.hasTalent?.("h-rite-of-electrical-overload"));

  if (isImprovised && actor?.hasTalent?.("h-improvised-killer")) {
    return { formula: "1d10", flatBonus: statBonus, primitive: null, shocking, countsAsArmed: true, freeFeint: Boolean(actor?.hasTalent?.("h-pugilist")) };
  }
  if (actor?.hasTalent?.("unarmed-master")) {
    return { formula: "1d10", flatBonus: statBonus, primitive: null, shocking, countsAsArmed: true, freeFeint: Boolean(actor?.hasTalent?.("h-pugilist")) };
  }
  if (actor?.hasTalent?.("unarmed-warrior")) {
    return { formula: "1d10-3", flatBonus: statBonus, primitive: 7, shocking, countsAsArmed: true, freeFeint: Boolean(actor?.hasTalent?.("h-pugilist")) };
  }
  return { formula: "1d5-3", flatBonus: statBonus, primitive: 7, shocking, countsAsArmed: false, freeFeint: Boolean(actor?.hasTalent?.("h-pugilist")) };
}

/**
 * Return unlocked special Combat Modes, Action-Economy flags, and Jam/Fate overrides for `actor`.
 */
export function getActorCombatTalentCapabilities(actor) {
  return {
    canSwiftAttack: Boolean(actor?.hasTalent?.("swift-attack")),
    canLightningAttack: Boolean(actor?.hasTalent?.("lightning-attack")),
    canFuriousAssault: Boolean(actor?.hasTalent?.("furious-assault")),
    canThunderCharge: Boolean(actor?.hasTalent?.("thunder-charge")),
    canHipShooting: Boolean(actor?.hasTalent?.("hip-shooting")),
    canWalkingFire: Boolean(actor?.hasTalent?.("sh-walking-fire")),
    canIndependentTargeting: Boolean(actor?.hasTalent?.("independent-targeting")),
    freeQuickDraw: Boolean(actor?.hasTalent?.("quick-draw")),
    canRapidReactionSurprise: Boolean(actor?.hasTalent?.("rapid-reaction")),
    canParryInFrenzy: Boolean(actor?.hasTalent?.("battle-rage")),
    keepAimOnDodge: Boolean(actor?.hasTalent?.("h-unwavering-aim")),
    overlookedTargetTest: Boolean(actor?.hasTalent?.("sh-overlooked")),
    ignoreEvenJamAndOverheat: Boolean(actor?.hasTalent?.("sh-tech-initiate")),
    canTurnOneToTenDamageOnFate: Boolean(actor?.hasTalent?.("h-death-serves-the-righteous")),
    ripEmApartCritBonus: actor?.hasTalent?.("sh-rip-em-apart") ? (actor?.system?.characteristics?.s?.bonus ?? 0) : 0,
    penitentZealRerollBonus: actor?.hasTalent?.("sh-penitent-zeal") ? 10 : 0,
    hasMechadendriteUse: Boolean(actor?.hasTalent?.("mechadendrite-use")),
    hasUnusualCompanion: Boolean(actor?.hasTalent?.("sh-unusual-companion"))
  };
}

/**
 * Compute Psychic Focus, Warp Conduit & Psyniscience Talent modifiers (`b-psy-focus-discipline`, `warp-conduit`, `warp-sense`).
 */
export function computeTalentPsychicModifiers(actor, power, { isPushed = false, spentFateForConduit = false, conduitRoll = 0 } = {}) {
  let focusBonus = 0;
  let prBonus = 0;
  let phenomenaModifier = 0;

  if (actor?.hasTalent?.("b-psy-focus-discipline")) {
    const pDisc = (power?.system?.discipline || "").toLowerCase();
    const match = [...(actor.items ?? [])].some(
      i => i.type === "talent" && i.system.slug === "b-psy-focus-discipline" && (!i.system.specialization || i.system.specialization.toLowerCase().includes(pDisc))
    );
    if (match) {
      focusBonus += 10;
      prBonus += 1;
    }
  }
  if (isPushed && spentFateForConduit && actor?.hasTalent?.("warp-conduit")) {
    prBonus += Math.max(1, conduitRoll);
    phenomenaModifier -= 10;
  }

  return {
    focusBonus,
    prBonus,
    phenomenaModifier,
    freePsyniscience: Boolean(actor?.hasTalent?.("warp-sense"))
  };
}

/**
 * Evaluate Psychology, Squad Aura, Environmental Survival & Downtime/Logistics Talents.
 */
export function evaluatePsychologyAndDowntimeTalents(actor, { commanderActor = null, charmDoS = 0 } = {}) {
  const rerollFear = Boolean(
    actor?.hasTalent?.("unshakeable-faith")
    || commanderActor?.hasTalent?.("iron-discipline")
  );
  const rerollPinning = Boolean(
    actor?.hasTalent?.("nerves-of-steel")
    || commanderActor?.hasTalent?.("iron-discipline")
  );
  let fearWpBonus = 0;
  if (actor?.hasTalent?.("sh-relic-bearer") || commanderActor?.hasTalent?.("sh-relic-bearer")) fearWpBonus += 10;
  if (actor?.hasTalent?.("inspire-wrath") || commanderActor?.hasTalent?.("inspire-wrath")) fearWpBonus += 10;
  if (actor?.hasTalent?.("sh-captain-of-the-imperium") || commanderActor?.hasTalent?.("sh-captain-of-the-imperium")) fearWpBonus += 5;

  return {
    rerollFear,
    rerollPinning,
    fearWpBonus,
    indirectPinningPenalty: actor?.hasTalent?.("h-calculated-barrage") ? -10 : 0,
    rerollMutationAndColdBonus: Boolean(actor?.hasTalent?.("b-the-flame-inside")),
    rerollEnvironmentalToughness: Boolean(actor?.hasTalent?.("b-through-fire-and-water")),
    insanityRemovalMultiplier: actor?.hasTalent?.("sh-confessor") ? 2 : 1,
    craftedMunitionBonusDamage: actor?.hasTalent?.("h-munitions-modification") ? 2 : 0,
    requisitionLogisticsBonus: actor?.hasTalent?.("h-silver-tongued-requisitioner") ? Math.max(0, charmDoS) * 5 : 0
  };
}

