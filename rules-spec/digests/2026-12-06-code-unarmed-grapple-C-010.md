# C-010 — код `OW-COMBAT-UNARMED-GRAPPLE`

## Вердикт
готово. Карточка реализована целиком: профиль удара (п. 1), безоружная атака (п. 2), последствия попадания (п. 3), попытка захвата (п. 4.0), состояние захвата и ход участников (п. 4.1), действия контролирующего (п. 4.2), действия жертвы (п. 4.3), товарищ — жертва захвата (п. 4.4). Все кейсы 1–50 покрываются тестами, ожидания — дословно из таблицы кейсов.

## Файлы
- `system/module/data/unarmed-grapple.mjs` — НОВЫЙ модуль (11 экспортов).
- `tests/rules/unarmed-grapple.test.mjs` — НОВЫЙ: 24 тест-блока на кейсы 1–50 + ошибки данных («Ошибки данных» п. 4.0/4.1/0/3).
- `rules-spec/08-combat/OW-COMBAT-UNARMED-GRAPPLE.md` — только `status`, `code`, `tests` и запись «**Код** (фаза 4)».

## Экспорты
| Экспорт | Правило |
|---|---|
| `unarmedProfile(char)` | п. 1 — безоружный `1к5−3+БС` (`unarmedRules: true`), «Порхай как бабочка…» → бонус Ловкости; природное оружие/«Кулачный боец» → `1к10+БС`, «Примитивное (7)», «Смертоносное»/«Мастер кулачного боя» → без «Примитивного», `unarmedRules: false` (D-071 «а»), профиль существа — приоритет |
| `unarmedAttack(ctx)` | п. 2 — `modifier: −20` только безоружного против вооружённого; `NOT_ENGAGED` |
| `unarmedHitEffects(hit)` | п. 3 — `{fatigue: 0|1, unarmedRules}` |
| `unarmedFatigue(profile, dealtTotal, targetTB)` | п. 3, D-071 «б», D-073 «а» — `unarmedRules && dealtTotal > 0 && dealtTotal ≥ targetTB`; экспорт для `OW-COMBAT-MANOEUVRES` |
| `grappleAttempt(ctx)` | п. 4.0 — цель (ACTIONS + −20 D-073 «а» + −20 «Коренастому» D-071 «в» + external), `hit` → `{controllerId, victimId, victimProneByThrow: false}`, `miss`/`evaded`/`ALREADY_GRAPPLED`/`NOT_ENGAGED`; RangeError — держит оружие, натиск с предметом, calledShot/takedown/оглушение; дубль не перенаправляет (D-076 «а») |
| `grappleState(grapple, flags)` | п. 4.1 — `reactionBans [{source: 'grapple', until: 'state'}]`, `engaged` (оба в сознании, D-118 «г», D-122), `ended`, для товарища `comradeGrappled` + `actionCaps` (D-078) |
| `validateGrappleTurn(turn, role)` | п. 4.1 — «Захват» полным (D-071 «а»); контролирующий: `ended: 'noAction'` / `release`; жертва: `GRAPPLE_ONLY` |
| `attackModifierAgainstGrappled(grapple, attackerId, opts)` | п. 4.1 — +20 ближнему бою против цели в захвате; участнику против своей противоположности 0 (D-118 «д»); дальнему бою 0 |
| `controllerAction(ctx)` | п. 4.2 — `damage`/`throw`/`push`/`ready`/`lift`/`use` [Ц9]–[Ц15]; ступени п. 0 (сверхъестественная D-019, размер [Ц19], помощь D-021/D-026); против товарища — `resolveVsComrade` |
| `victimAction(ctx)` | п. 4.3 — `escape` [Ц16] («Акробатикой» — RangeError, D-073 «б»), `slip` [Ц17][Ц32] (ранг 0 → −20), `reverse` [Ц18]; грант `extraAction` (`source: 'grappleEscape'`, `outsideBudget: true`) |
| `resolveVsComrade(a)` | п. 4.4, D-078 — без `resolveOpposed`: победа действующего (`dos` победителя) или `bothFailed`, ничьей нет |

## Соответствие кейсов
Ожидания дословно из таблицы кейсов. Особые:
- 5–13 — урон через `rawDamage`/`resolveArmourHit` по профилю `unarmedProfile`; гнев — `furyTriggered`/`resolveFury` по исходной грани; к5 = ceil(грани/2) (D-014) — «десятки как пятёрки» выполняются сами;
- 8a — `raw` задан условием кейса («условная цель»), считается напрямую через `resolveArmourHit`;
- 21 — дубль (бросок 22 при цели 32): `grappleAttempt` не вызывает `resolveDouble`, захват создаётся;
- 21a/21b — `resolveVsComrade` + `applyComradeHit` (владелец состояний — DOUBLES-COMRADE); «товарищ мёртв — захват окончен» через `grappleState({victimDead: true})`;
- 21c — `validateTurn` с `actionCaps [{source: 'grapple', cap: 'none'}]`: не-свободное → `CAPPED`, свободное → ok; `comradeGrappled` — контракт для карточки приказов (фаза 8);
- 22a — `reactionRoundStart` (ACTIONS) сохраняет запрет `until: 'state'`; при окончании захвата `grappleState` возвращает пустой список запретов;
- 24a/24b — `controllerAction('use')` → `{attackModifier: 0}`; цель считалась `attackTestModifiers` (ACTIONS) + выход этой функции;
- 43 — грант в `validateTurn`: `move` → ok (вне бюджета, п. 2.0), `standardAttack` → `ATTACK_LIMIT` (п. 4, D-072);
- 49 — `knockDownDamage` (MANOEUVRES) с профилем `unarmedProfile`; `unarmedFatigue` передаётся вызовающим (контракт MANOEUVRES), `fatigue = 1 + (unarmedFatigue ? 1 : 0)`;
- 50 — оба провалились → `bothFailed`, эффекта нет (D-025).

## Допущения
1. **Форма входа**: стороны состязательных тестов — `{char, roll, unnaturalX?, size, assistants?, gmAllowsAssist?, athleteRank?, sturdy?, wrestler?}`; `size` обеих сторон обязателен для состязательных тестов (кроме ветви товарища, где противоположной стороны нет). Цель стороны считает модуль (`testTarget` с пределом ±60); модификаторы этой карточки — помощь +10/помощника, «Коренастое» +20 жертве, +10 +10 контролирующему при `victimProneByThrow`.
2. **Право на атаку/захват** (вовлечённость или бессознательная цель рядом — `canMeleeTarget`, `OW-COMBAT-CIRCUMSTANCES`; D-118 «г») — вызывающий передаёт готовым флагом `engaged`; иначе `NOT_ENGAGED` (карточка CIRCUMSTANCES не реализована).
3. **`unarmedHitEffects`** — агрегатор п. 3: `{profile, dealtTotal, targetTB}` → `{fatigue, unarmedRules}`; сам урон считает DAMAGE → ARMOUR по профилю п. 1 (кейсы 5–10 в тестах собирают попадание из `rawDamage` + `resolveArmourHit`).
4. **Формы выходов**: `grappleAttempt` → `{result, target?, grapple?}` (`result`: `hit`/`miss`/`evaded`/`ALREADY_GRAPPLED`/`NOT_ENGAGED`); `controllerAction`/`victimAction` → `{result, winnerDos?, selfTarget?, otherTarget?, …}`; коды правил — `REQUIREMENT` (готовка предмета жертвы, `release` в чужой ход, товарищ), `GRAPPLE_ONLY`; коды `ended` захвата (`noAction`, `released`, `escaped`, `controllerDown`, `victimDead`, `otherEffect`) — именование этой карточкой.
5. **`profile` урона** несёт `bonus`/`bonusSource` (какой бонус характеристики уже в профиле) и совместим с контрактом `knockDownDamage` MANOEUVRES (`sides`, `flat`, `primitive`, `unarmedRules`).
6. **Товарищ-жертва**: признак `vsComrade` на действии контролирующего и `isComrade` на действии жертвы; размерный бонус ступеней в ветви товарища **применяется**, если вызывающий передал `other: {size}` (ревью Q-157, E9), без `other` — не применяется (в кейсе 21a не влияет: 4 против 4). Формулировка уточнена по ревью Q-157 (C-017).
7. **Огрин-товарищ**: переходы «легко ранен → тяжело ранен» — владелец состояний (`OW-COMBAT-DOUBLES-COMRADE`, его карточка); здесь выдаётся только «попадание по товарищу» (`comradeHit`), `gmInstantKill` — в `applyComradeHit`.
8. **Свободные действия жертвы**: у жертвы в захвате разрешены только «Захват» и дополнительное действие по гранту `grappleEscape` (иные свободные действия карточка не задаёт — `GRAPPLE_ONLY`).

## Вопросы к карточке
Нет.

## Не реализовано
- Кейс 24c, «Ветеран может стрелять из пистолета по другой цели» — правило вовлечённости/стрельбы в ближний бой — карточка `OW-COMBAT-CIRCUMSTANCES` (не реализована); здесь проверено: `ended` нет, `engaged: false`.
- Кейс 21b, переходы состояний товарища-огрина («легко ранен → тяжело ранен») — карточка `OW-COMBAT-DOUBLES-COMRADE` (владелец состояний); здесь — `comradeHit` за ход и продолжение захвата.
- Кейс 21c, отклонение приказа владельцем (`REQUIREMENT` у владельца приказа) — карточка приказов (фаза 8); здесь — выход `comradeGrappled` как контракт.
- Кейс 21a/21b, «вне контакта со своим персонажем» для захвата товарища как прямой цели — правило «Атаки по товарищам» (DOUBLES-COMRADE); в `grappleAttempt` не проверяется.
- «Уличный боец», «Светоносный удар», «Телекинетический удар» — карточки талантов/критов (`reviewed:`); п. 3/4.2 выдаёт точки входа (`external`, профиль).

## Результаты проверок
- `node --test tests/rules/unarmed-grapple.test.mjs` — 44/44, 0 падений.
- `npm run -s check` — lint-v14: OK; **385/385** тестов (275 базовых + 11 C-011 + тесты C-009/C-015 из ветки аналитика + 44 новых), 0 падений; i18n: OK (131 ключей); карточек 49 (implemented 35); tables: OK (31).
- Коммит: `C-010: OW-COMBAT-UNARMED-GRAPPLE …` в `arena/b2e1a170-only-war`, push — успешен.
