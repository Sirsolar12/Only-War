# C-026 — код: `OW-COMBAT-AMMO-SPECIAL` (необычные боеприпасы)

## Вердикт
готово. Карточка (`verified`, Q-159 PASS) реализована целиком по «Формализации» пп. 0–5 и всем тест-кейсам 1–29 (включая 14a, 25a, 25b, 25c): модуль `ammo-special.mjs` (13 экспортов), 27 тест-блоков. Интеграции проверены на живых соседях: PENETRATION (`hitPenetration`), ARMOUR п. 0 (`resolveArmourHit` с `doubleAP`), AMMO (C-024: `resolveAmmoDraw` → `NO_AMMO`), JAMS (`resolveJam` + `sprayJamFaces`), dice/auto (`resolveRolledTest`).

## Файлы
- `system/module/data/ammo-special.mjs` — новый модуль.
- `tests/rules/ammo-special.test.mjs` — новый, 27 блоков.
- `rules-spec/08-combat/OW-COMBAT-AMMO-SPECIAL.md` — `status: implemented`, `code:`/`tests:`, запись «**Код** (фаза 4, C-026)», строка журнала.

## Реализация
- **П. 0** — `loadSpecialAmmo(mag, ammoId)`: магазин получает `special: ammoId|null`; второй тип → `{ ok: false, code: 'ONE_SPECIAL_PER_MAG' }` [Ц1], тот же — no-op, `null` — разрядка поля (кейс 24). Эффекты двух типов не складываются по построению: профиль применяется от **одного** боеприпаса.
- **П. 1** — `canLoad({ weapon, ammo })`, порядок ревью Q-110/Q-124: (1) `noSpecialAmmo: 'all'` → `AMMO_SPECIAL_FORBIDDEN` **до тегов** (кейс 25: и с несовпадающими тегами; `madeFor` игнорируется — пистолет «Потрошитель» [Ц23], «Адский удар» [Ц21]); `'exceptMadeFor'` → запрет, кроме `ammo.madeFor === weapon.id` («Кроты» [Ц22], кейс 25b: madeFor 'mole' допускается — дальше теги); (2) `ammo.fits ∩ weapon.tags ≠ ∅`, иначе `AMMO_TYPE` (кейсы 14-автоган, 27). Снайперская — по спискам [Ц20].
- **П. 2** — `applyAmmo(profile, ammo)` (тип `modifier`, D-045 — изменения профиля): `damageFlat` (+2 «Ампутатор», +1 разрывные/пули дробовика/«Вспышка»), `damageType` («Буря» → `energy`, взрывные → `explosive`), `vsMachine` +3 [Ц2] — прибавка к `raw` по «Машине» (`vsMachineRaw`, кейсы 1–2); ББ — `adds[]` (+3 бронебойные, +1 разрывные/алхимический прометий, +2 пули дробовика) и `floors[]` (4 у «Вспышки»: `max(1, 4) = 4` у длиннолаза — через `hitPenetration`, кейс 6); особенности — плоские флаги (add: `shocking`/`tearing`/`flame`/`toxic 2`/`smoke 1`; remove: `primitive`, `reliable`, `spray`; «уже есть — без изменений», «теряет отсутствующую — без изменений» — кейсы 4, 8, 16); `attackMod: -10` (взрывные); «Вспышка» `magSize: 1` + интеграция `resolveAmmoDraw` (магазин 1, очередь → `NO_AMMO`, D-101 «а»); флотский пистолет: `loseTearingForeign` + чужой `ammo.id ≠ nativeAmmo` → «Разрывное» снято [Ц24] (кейс 26).
- **Данные для ONHIT/ARMOUR/JAMS/FIRE (draft-стыки)**: `onDamage: 'bloodletter'` (п. 4), `hitFlags: ['doubleAP']` → вход `hit.doubleAP` ARMOUR п. 0 (кейс 14a: raw 10, флак-жилет ОБ 3, БВ 3 → 1; без флага 4 — D-051, Q-159), `sprayJamFaces: [8, 9]` чёрного прометия → `resolveJam` kind spray осечка на 8–9 даже у «Надёжного» (кейс 23, D-070), `igniteMod −10`/`burningWpMod −20` алхимического прометия → `fireMods(profile)` даёт `{ igniteMod, wpMods: [−20] }` для тестов FIRE (кейс 22, [Ц14]), `pointBlankFlame` трассеров → `tracerFlame({ profile, pointBlank })` — «Огненное» только в упор [Ц13] (кейс 21).
- **П. 3** — `applyAmmoProfile(profile, ammo)` (тип `profile`, Mk XVI [Ц16]): `ammo.damage`/`ammo.pen`/`ammo.traits` поверх профиля оружия, «Точное» сохраняется (бронебойные Mk XVI), у ослепляющих `damage: null` — урона нет, «Взрыв (5)» [Ц17]. Токсичные [Ц18]: `range = ⌈range / 2⌉` (D-045, кейс 25c: 175 → **88**), `accurateOff: true` — «Точное» не действует (ни бонус прицеливания, ни доп. кости QUALITY-DAMAGE). `blindRounds(dof) = 1 + ⌊dof / 10⌋` (кейс 29: dof 21 → 3, dof 10 → 2; тест Лов +10, провал → `blind`, OW-COMBAT-CONDITIONS п. 2).
- **П. 4** — «Кровопийца» (D-108 «а»/«б»): `bloodletterHit({ dealt, demonic, machine })` → `{ bleeding, mark }` при `dealt > 0` и не «Демоническое»/«Машина» [Ц8] (кейсы 9–11); `bloodletterRaw(raw, { marked, fromAttack })` → `raw + 2` для **любого** попадания атакой по помеченной цели, урон не от атак (огонь/падение/вакуум) — без прибавки (кейс 13); метка логическая — не копится (кейс 12: +2, не +4), повторное попадание снова открывает кровотечение; «со следующей атаки» — вызывающая сторона не считает `marked` на попадании, поставившем метку (другие попадания той же очереди — без прибавки). Перевязка снимает кровотечение, но не метку — состояния у CONDITIONS, метка — до `endOfCombat` у владельца.
- **П. 5** — `tracerDos(dos0, { longBurst })` = `dos₀ + ⌈dos₀ / 2⌉` только при длинной очереди (кейсы 18: 3 → 5, 20: короткая — без прибавки); прочие прибавки («Шквал лазогня») считаются от `dos₀` сверху (кейс 19: 3 + 2 + 1 = 6) — прибавка идёт в ступени для всех целей BURST-HITS.

## Формы выхода для владельцев
- **AMMO (C-024)**: поле `special` магазина задаёт `loadSpecialAmmo`; «Вспышка» — `profile.magSize = 1` → `capacity` нового магазина 1; очереди → `NO_AMMO` на `resolveAmmoDraw` (проверено тестом 5).
- **ONHIT (draft)**: `profile.onDamage` ('bloodletter') — после `dealt > 0` вызывает `bloodletterHit`; `hitFlags` → `hit.doubleAP` в ARMOUR; `igniteMod`/`burningWpMod` — моды тестов возгорания/СВ (вход `fireMods`); `pointBlankFlame` — `tracerFlame` на поджоге в упор.
- **CIRCUMSTANCES**: `profile.attackMod` (−10 взрывных) — вклад в тест атаки с пределом ±60.
- **BURST-HITS/USE**: трассеры — `tracerDos(dos0, { longBurst: true })` при длинной очереди (в т. ч. подавлении длинной очередью); «Огонь!» +5 — сверху (карточка ORDERS).

## Не реализовано (границы объёма карточки)
- Ракеты «Мантикоры», тяжёлые мины, осадный снаряд — артиллерия, фаза 12 (ББ осадного — в PENETRATION).
- Поджог предметов трассерами с дистанции больше «в упор» — решение Мастера [Ц13].
- Техника −5 к маневренности от чёрного прометия — фаза 12.

## Проверка
`node --test tests/rules/ammo-special.test.mjs` — 27/27 (правки только теста: итоговый ББ `hitPenetration` — ключ `profile`; объект-боеприпас для штатного патрона флотского пистолета; код верен). `npm run -s check`: lint-v14 OK; тесты **715/715** (645 + 27 моих + 43 приехавших с C-024 AMMO в merge аналитика); i18n OK (131); карточек 49 (draft 3, verified 1, implemented 45); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `15ea19a`, задание — очередь C-026.
