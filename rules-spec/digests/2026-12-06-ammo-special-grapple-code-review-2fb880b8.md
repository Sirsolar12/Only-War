# Q-187: ревью кода — исправления C-033 (`ammo-special`) и C-034 (`unarmed-grapple`)

Дата: **2026-12-06**. Роль: **ревьюер** (по «Порядку для ревьюера» `REVIEW_QUEUE.md`). Задача Q-187.
Объём: **только** исправления C-033 (по ревью Q-178: B1 + O1 + O3, с уточнениями Q-180 и позицией Q-183) и C-034 (по сценариям T-002, расхождение №4). Объекты: `system/module/data/ammo-special.mjs` + `tests/rules/ammo-special.test.mjs` (исполнитель **C-033**, отчёт `rules-spec/digests/2026-12-06-code-q178-ammo-special-C-033.md`); `system/module/data/unarmed-grapple.mjs` + `tests/rules/unarmed-grapple.test.mjs` + `tests/scenarios/melee.test.mjs` (исполнитель **C-034**, отчёт `rules-spec/digests/2026-12-06-code-t002-grapple-C-034.md`).
Снимок задания: **`2fb880b8`**; базы дифов — `bb38c24a` (снимок ревью Q-178) для ammo-special, `a6569c0b` (предыдущий снимок) для grapple/сценария. Экология снимка: `npm ci` — 0 ошибок; `npm test` — **795/795, 0 fail, 0 skipped, 0 todo** (милосcный todo снят — SCN-T-002-4 теперь проходит).

## Вердикт

**PASS (обе карточки).** C-033: `AMMO_CATALOG.fits` дословно совпадает с нормативной таблицей п. 0 карточки по всем 13 строкам (сверено построчно); `weaponTraits` удалён, `TRAIT_KEYS` сохранён (живая валидация `mods.add`/`mods.remove`); id `manStopper`, остатков `telescopic` нет (`mk16-telescopic` — другой id, не тронут). C-034: `external` сторон реализован в `sideOf` — одной точке всех состязательных ветвей, отдельная вставка в `slip`; валидация `intAny`, предел ±60 по D-016 внутри `testTarget`/`skillTestTarget`; `melee.test.mjs` — единственный хунк, снят только `todo`, ожидания тестировщика не тронуты. Тесты без подгонки. Код не правился; замечаний уровня блокера нет.

## C-033 — AMMO-SPECIAL (B1/Q-178 + O1 + O3)

**B1 — `fits` каталога.** Построчная сверка кода с таблицей «Состав `fits` — нормативно» п. 0 карточки: «Буря» `boltPistol`/`boltgun`/`heavyBolter`; бронебойные (id `manStopper`) `stubRevolver`/`stubPistol`/`sniperRifle`/`handCannon`/`autopistol`/`autogun`; взрывные стрелы `bow`/`crossbow`/`handCrossbow` (без `bolt`); «Вспышки» `lasPistol`/`lasCarbine`/`lasgun`/`longLas`; «Ампутатор» `stubRevolver`/`stubPistol`/`shotgun`/`sniperRifle`/`handCannon`/`autopistol`/`autogun`; «Инферно» `shotgun`/`bolt`; «Кровопийца» `stubRevolver`/`stubPistol`/`handCannon`/`autopistol`/`autogun`; «Дум-дум» `stubRevolver`/`stubPistol`/`sniperRifle`/`handCannon`; разрывные `stubRevolver`/`stubPistol`/`sniperRifle`/`autopistol`/`autogun`; отравленные `lowTechRanged`; пули для дробовика `shotgun`; трассеры `stub`; прометий `flamer`. **Совпадение дословное.** Прежние 9 запрещённых пар из Q-178 устранены, 3 лишних (`bolt` у взрывных, `sniperRifle` у «Кровопийцы», `handCannon` у разрывных) убраны — диф показывает ровно это.

**O1.** Из `applyAmmoProfile` удалены две строки сборки `weaponTraits` (результат не читался). `TRAIT_KEYS` остался — используется валидацией ключей `mods.add`/`mods.remove` (не мёртвый). Профильный путь (`mk16-telescopic`: `profile` + `range`/`accurateOff`/`blind`) и модификаторный (`applyAmmo`) работают — проба П2.

**O3.** `telescopic` → `manStopper` в каталоге и тестах; `grep '"telescopic"'` по `system/`/`tests/` — пусто; `AMMO_CATALOG.telescopic === undefined` (проба П2); `mk16-telescopic` не тронут.

**Кейсы 26a–26e.** Тесты: +5 блоков, диф +54/−10 — 26a (8 совместимостей ok: автопистолет+бронебойные, дробовик+«Ампутатор»/«Инферно», снайперская/ручная пушка+«Дум-дум», ручной арбалет+взрывные, праща+отравленные, автопистолет+трассеры), 26b (4 `AMMO_TYPE`: болтер+взрывные, снайперская+«Кровопийца», ручная пушка+разрывные, дробовик+«Дум-дум»), 26c/26d (узкие теги Q-180 — ok и `AMMO_TYPE`), 26e (Q-183: дробовик «Потрошитель» без запрета, пистолет — `AMMO_SPECIAL_FORBIDDEN` до тегов). Фикстурам добавлены теги семейств по карточке (`stub`, `lasgun`/`longLas` + общий `las`, `boltgun`, `lowTechRanged`, флотский `stub`+`autopistol` [Ц24] — кейс 26 остаётся зелёным). Запись карточки `OW-COMBAT-AMMO-SPECIAL.md:270` дословна.

## C-034 — UNARMED-GRAPPLE (T-002 №4)

**Реализация — `sideOf`** (общая точка всех состязательных сторон): `external = s.external ?? 0`, `intAny` (нецелое/не-число → `RangeError`), в сумму модификаторов как `{source: "external"}` — предел ±60 применяется внутри `testTarget`/`skillTestTarget` (D-016), отдельного клипа нет — предел общий. Покрытие:
- `controllerAction`: `self.external` и `other.external` (сопротивление жертвы в `damage`/`throw`/`push`/`lift`) — через `sideOf`;
- `victimAction`: `escape`/`reverse` — обе стороны через `sideOf`; `slip` — ветвь не `sideOf`, `self.external` добавлен отдельно в `skillTestTarget`;
- `grappleAttempt`: прежний `ctx.external` (п. 4.0) — не менялся.
JSDoc `sideOf`/`controllerAction`/`victimAction` обновлены. Внешних потребителей (в `system/module` вне модуля) `controllerAction`/`victimAction` не имеют — форма входа расширена опциональным полем, обратная совместимость полная (без `external` — цели прежние, проба П3).

**Тесты.** +2 блока, диф — только вставки (+33, 0 удалений): #50a (карточный: гвардеец Сил 35, `self.external: −10` → цель 25, 2 СУ против 1 СУ Ветерана 60 → `escaped` + грант `{kind: 'extraAction', source: 'grappleEscape', id: 'move', type: 'half', subtypes: ['move'], outsideBudget: true}`) и контракт external (по умолчанию 0, обе стороны `controllerAction`, `slip`, `RangeError` на нецелое/не-число, предел ±60: сумма −70 → цель `char − 60`). Итого модуль 50/50.

**Сценарий.** `tests/scenarios/melee.test.mjs` — диф ровно один хунк: снят `todo` у SCN-T-002-4 (разрешённое исключение из D-126, отмечено в карточке п. 0); ожидания тестировщика не тронуты (`[25, 2]` на месте — проверено diff и grep); сценарий 5/5, todo 0. Запись карточки `OW-COMBAT-UNARMED-GRAPPLE.md:642` дословна.

## Стыки

- **Карточка ↔ каталог**: нормативная таблица п. 0 ↔ `AMMO_CATALOG` — дословно (13 строк); теги оружия — в данных оружия, фикстуры согласованы с семантикой карточки.
- **canLoad ↔ порядок проверок**: запрет `noSpecialAmmo` первым (`AMMO_SPECIAL_FORBIDDEN`), затем теги (`AMMO_TYPE`) — не менялся, пробы П1 подтверждают обе ветви.
- **sideOf ↔ D-016**: предел ±60 — общий механизм `testTarget`/`skills.mjs`, дублирования нет; `external` входит в сумму до клипа.
- **melee-сценарий ↔ отчёт T-002**: единственное изменение — todo; стык закрыт, T-002/4 зелёный.

## Пробы (свои примеры, все зелёные)

- **П1 (fits, 13 пар)**: лазпушка (`las`) + «Вспышки» → `AMMO_TYPE`, лазпистолет → ok; штурмовой болтер + «Буря» → `AMMO_TYPE`, тяжёлый болтер → ok, штурмовой + «Инферно» → ok; дробовик + «Дум-дум» → `AMMO_TYPE`; флотский (`stub`+`autopistol`) + бронебойные/трассеры → ok; праща + отравленные → ok; ручной арбалет + взрывные → ok; ручная пушка + разрывные → `AMMO_TYPE`; пистолет «Потрошитель» + «Инферно» → `AMMO_SPECIAL_FORBIDDEN` (запрет первым); дробовик «Потрошитель» + пули → ok.
- **П2 (O1/O3)**: `AMMO_CATALOG.telescopic` отсутствует, `manStopper` с `penAdds [3]`; `applyAmmoProfile` для Mk XVI возвращает `profile`/`range` 350 (без `weaponTraits`); `applyAmmo` «Буря» на болтер — `damage.type: 'energy'`, `vsMachine: 3`.
- **П3 (external во всех сторонах)**: escape — `self.external −10` → цель 30, `other.external +5` → 55 (без external — 40/50), победа жертвы → `escaped` + грант; slip — 45 + 10 (ранг 2) − 10 = 45, грант выдаётся; `controllerAction throw` — `self.external +10` → 70, `other.external −20` → 15, результат состязания корректен.
- **П4 (валидация)**: `−10.5`, `"устал"`, `0.5`, `1.5` в self/other у `controllerAction`/`escape`/`slip` — все `RangeError`.
- **П5 (предел ±60)**: `char 35, external −70` → цель `−25` = `char − 60` (D-016 внутри `testTarget`).
- **П6 (сценарий)**: `node --test tests/scenarios/melee.test.mjs` — 5/5, todo 0; ожидание `[25, 2]` в исходнике не менялось.

## Наблюдения (не блокеры)

- **O1**: тест-фикстура `stubPistol` несёт теги `["stubPistol"]` без семейного `stub` (автопистолет в тех же фикстурах — `["autopistol", "stub"]`). Ни одно ожидание от этого не зависит (трассеры проверяются на автопистолете, «Кровопийца»/«Ампутатор» — по прямому тегу типа), но по convention карточки оружие группы «Стаб» носит семейный тег вместе с типом. Косметика данных фикстуры на будущее; исправления не требует.

## Итог

Обе карточки — **PASS**, код не правился. Отчёт: `rules-spec/digests/2026-12-06-ammo-special-grapple-code-review-2fb880b8.md`. Счёт снимка: 795/795, 0 fail, 0 skipped, 0 todo.
