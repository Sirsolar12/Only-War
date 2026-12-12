# C-033 — код: исправления по ревью Q-178 (`OW-COMBAT-AMMO-SPECIAL`)

## Вердикт
готово. К каждому пункту — тест. Дайджест ревью `2026-12-06-ammo-special-code-review1-bb38c24a.md` в репозитории ещё не был опубликован — работа выполнена по заданию очереди (B1/O1/O3) и нормативной таблице п. 0 уточнённой карточки (снимок `30c8c8e1`, с уточнениями Q-180 и позицией Q-183).

## B1 — `fits` каталога строго по нормативной таблице п. 0
`system/module/data/ammo-special.mjs`, `AMMO_CATALOG` (было → стало):
- «Буря» `stormBolts`: `["bolt"]` → `["boltPistol", "boltgun", "heavyBolter"]` — узкие теги (Q-180): штурмовой болтер (только `bolt`) «Бурю» не несёт (26d);
- бронебойные: `["autogun","sniperRifle","handCannon","stubPistol","stubRevolver"]` → `["stubRevolver","stubPistol","sniperRifle","handCannon","autopistol","autogun"]` (+`autopistol` — 26a);
- взрывные стрелы: `["bow","crossbow","bolt"]` → `["bow","crossbow","handCrossbow"]` — `bolt` убран («болты» — арбалетные; 26b: болтер + взрывные стрелы → `AMMO_TYPE`);
- «Вспышки» `flash`: `["las"]` → `["lasPistol","lasCarbine","lasgun","longLas"]` — общий `las` совместимость не даёт (26d: лазпушка → `AMMO_TYPE`);
- «Ампутатор»: `["autogun","sniperRifle","handCannon","stubPistol","stubRevolver","navyPistol"]` → `["stubRevolver","stubPistol","shotgun","sniperRifle","handCannon","autopistol","autogun"]` (+`shotgun` — 26a; +`autopistol`; −`navyPistol`: флотский пистолет теперь тегируется `stub`+`autopistol` [Ц24], кейс 26 остаётся зелёным);
- «Инферно»: `["bolt"]` → `["shotgun", "bolt"]` — все дробовики, включая дробовик «Потрошитель» (без запрета, Q-183, 26e);
- «Кровопийца»: → `["stubRevolver","stubPistol","handCannon","autopistol","autogun"]` (−`sniperRifle` — 26b);
- «Дум-дум»: `["stubPistol","stubRevolver"]` → `["stubRevolver","stubPistol","sniperRifle","handCannon"]` (+снайперская и ручная пушка — 26a; дробовик → `AMMO_TYPE` — 26b);
- разрывные `hollowPoint`: → `["stubRevolver","stubPistol","sniperRifle","autopistol","autogun"]` (−`handCannon` — 26b, −`navyPistol`);
- отравленные: `["bow","crossbow"]` → `["lowTechRanged"]` (праща — 26a);
- трассеры: `["autogun","stubPistol","stubRevolver","handCannon"]` → `["stub"]` (всё стаб-оружие; 26a: автопистолет + трассеры ok);
- «Пули для дробовика», прометии (`flamer`), Mk XVI (`sniperRifle`) — без изменений.
Фикстуры тестов дополнены тегами по семантике карточки: `lasgun`/`longLas` носят и общий `las`, и узкий тип; `boltgun` — `bolt`+`boltgun`; `bow`/`handCrossbow`/`sling` — `lowTechRanged`; флотский пистолет — `stub`+`autopistol` (кейс 26: свой боеприпас — `fits: ["stub"]`, «Разрывное» сохраняется по `nativeAmmo`).

## O1 — мёртвый код
Из `applyAmmoProfile` удалён неиспользуемый `weaponTraits` (сборка `TRAIT_KEYS` из профиля, результат не читался).

## O3 — id бронебойных пуль
`"telescopic"` → `"manStopper"` в каталоге и всех тестах (кейсы 3, 27, 25b). `mk16-telescopic` — другой id (Mk XVI профиль), не тронут. Внешних ссылок на старый id в `system/`/`tests/` нет (проверено grep).

## Тесты (`tests/rules/ammo-special.test.mjs`, 32/32)
+5 блоков: 26a (8 совместимостей ok), 26b (4 несовместимости `AMMO_TYPE`), 26c (узкие теги — ok), 26d (узкие теги — `AMMO_TYPE`), 26e (дробовик «Потрошитель» без запрета + «Инферно»/пули; пистолет «Потрошитель» — `AMMO_SPECIAL_FORBIDDEN`). Обновлены: id `manStopper` (3, 27, 25b), фикстуры, свой боеприпас кейса 26.

## Файлы
- `system/module/data/ammo-special.mjs` — каталог (`fits` ×11, id manStopper), `applyAmmoProfile` (−`weaponTraits`).
- `tests/rules/ammo-special.test.mjs` — +5 блоков, фикстуры, переименование id.
- `rules-spec/08-combat/OW-COMBAT-AMMO-SPECIAL.md` — запись «**Код, ревью Q-178** (C-033)».

## Не менялось
`canLoad` (порядок запрета → тегов), `applyAmmo`, `loadSpecialAmmo`, `blindRounds`, `bloodletterHit/Raw`, `tracerDos/Flame`, `vsMachineRaw`, `fireMods`, `mk16-*`, `tests/scenarios/*`. Решения D-013…D-126 — правила, не код.

## Проверка
`node --test tests/rules/ammo-special.test.mjs` — 32/32. `npm run -s check`: lint-v14 OK; тесты **787/787** (после merge аналитика в начале хода; +5 моих блоков 26a–26e); i18n OK (131); карточек 49 (verified 2, implemented 47); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `30c8c8e1`; дайджест ревью `…ammo-special-code-review1-bb38c24a.md` — по тексту задания очереди.
