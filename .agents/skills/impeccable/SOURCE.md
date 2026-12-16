# Impeccable 4.13.16 · локальная текстовая адаптация

Исходный проект — Paul Bakaus, Apache License 2.0. Локальный вариант `local-text` не является полной официальной сборкой. Адреса приведены для атрибуции.

- Репозиторий и исходный коммит — https://github.com/pbakaus/impeccable/tree/df119e726bdb4cb2d3a86a9c45b91eaaaabb5135
- Тег — `skill-v4.13.16`
- Дистрибутив — https://github.com/pbakaus/impeccable/releases/download/skill-v4.13.16/universal.zip
- Файлы инструкций взяты из `.agents/skills/impeccable/` внутри архива.
- LICENSE и NOTICE.md сохранены без изменений из корня указанного коммита. Упоминание компонентов в NOTICE.md не означает их установки.
- Проверены размер архива (18 295 321 байт), SHA-256 и подпись Ed25519. Ключ `release-2026-09` из `scripts/bundle-signing-keys.json` указанного коммита — `7433133bb92da2c0da4186925f36dbd36219c11192451df56f25fd6a23dd7db9`.

## Изменения

- SKILL.md переписан на русском языке. Сохранены имя, исходная версия, выбор цели интерфейса и тематических руководств. Добавлены ограничения на чтение, область задачи и формат ответа.
- В 15 англоязычных руководствах сохранены отобранные критерии дизайна. Вставлены отметки об адаптации, сокращены и отредактированы выдержки, добавлены пояснения для анализа по тексту. Диапазоны ниже относятся к исходным строкам с нумерацией от единицы.
- Сценарии ограничены рекомендациями в чате. Из аудита и критики исключены автоматическая диагностика, присвоение оценок по умолчанию, привлечение агентов, запуск браузера и сохранение результатов. Предложения по доработке не применяются к файлам.
- Исключены настройка проекта, создание документов, исполняемые части, фоновые действия, автоматизация, сеть, телеметрия, обновления, интерактивный и нативные режимы. Отдельных зависимостей нет.
- SOURCE.md создан локально. Его собственная сумма исключена во избежание самоссылки.

## Исходные фрагменты

| Руководство | Использованные строки до адаптации |
|---|---|
| reference/audit.md | 14–20, 27–28, 30–31, 39–42, 49–50, 52–53 |
| reference/critique.md | 121–121, 134–136 |
| reference/critique-rubric.md | 47–47, 49–51, 53–54, 118–120, 138–140, 158–160, 178–180, 198–200, 218–220, 238–240, 258–260, 278–280, 298–300 |
| reference/polish.md | 31–31 |
| reference/adapt.md | 13–29, 40–42 |
| reference/harden.md | 8–13, 25–29, 178–182 |
| reference/layout.md | 18–24, 47–48, 51–56 |
| reference/typeset.md | 18–23, 46–46, 49–51, 53–55 |
| reference/colorize.md | 31–35, 42–43, 46–48 |
| reference/animate.md | 15–21, 54–59, 79–79 |
| reference/clarify.md | 7–16, 35–35, 43–43, 59–61 |
| reference/optimize.md | 112–114 |
| reference/distill.md | 10–21 |
| reference/quieter.md | 17–29, 39–40 |
| reference/craft-floor.md | 14–14, 16–17 |

## SHA-256 исходных файлов

```text
91db45cbe75895da50e14be0295e76ea685cd8f72e6e5dc3f1b1c28ae631e654  universal.zip
1135afe2d0eff4588f477f75c320866ed9bc5537b82434df776a4244ebf6a5cf  universal.zip.sig.json
02bb8c3b4e70190e3986c0404ad2fd8d639b4f534252d82379cc1b502b6d1812  LICENSE
8c71f64b2cfcfedcb927ae7e3ef2220279f5c516611d3f5487b291add8cc1308  NOTICE.md
13a9adb502237d409e1341df034d020df6206bd44f6879d80b4ded48d751d20b  SKILL.md
fa68e46b9d163923717da6b3826782ded4a4d32434553994b5dd10bdf08d7399  reference/adapt.md
737325d1985d876ecd366ae7d25120c434711a7e9288dc24a6baa84d8b58e94c  reference/animate.md
1e62235cf69a81b2e759b0e9c225d593045b49d43a08d1c20e0099a47f0ddaf9  reference/audit.md
173dd66abe65633910dcb04a51f40d6ff2a793f87088f022a02fc4cad24dd133  reference/clarify.md
bc5f71f1129d0f2c310d913d07c8dc609a1d25644121bd78c308f42d52a0b9e9  reference/colorize.md
af89bf8e7209a4b35dec426ccab416cab543bd84740b729c42c10e309a6999bc  reference/craft-floor.md
ba070404e3f61c62b40c25a5d096b803825408de12a0fbb559b1587c89692866  reference/critique-rubric.md
c2701c41d54fe44de34d0abf083a34695e587a14ac74111f4bd3ef48ab883aa1  reference/critique.md
dcf3b5ccf15d5d048114291129685faf9639d15f4def15ab0a68e4acdc1ef94a  reference/distill.md
4167eb7fc456cdfe09ff0ac2dbcb5e59cee57e590137aab6cc8ec08aafb6d775  reference/harden.md
9d5546711d51122cb47ec855a7e7f223bfb9ceed22f04fbd7add431c7dd26b02  reference/layout.md
092c85e5a644e6e528aaff0f341ee1ed57e012c195162fef0a5fc97605f9bb73  reference/optimize.md
e5f14064b59379f7c1fe1939485806342108b055f79c1fd1eda49516f8f4389c  reference/polish.md
e3bfcb08302cf14347f2a09de6460b1ec8df12dbf2c7d8474bede9a159298c3a  reference/quieter.md
e92e6b687dea48ee4b9e7456cd96d10828a79bae98ed0c31a2483cb3b7ce5ae1  reference/typeset.md
```

## SHA-256 установленных файлов

```text
02bb8c3b4e70190e3986c0404ad2fd8d639b4f534252d82379cc1b502b6d1812  LICENSE
8c71f64b2cfcfedcb927ae7e3ef2220279f5c516611d3f5487b291add8cc1308  NOTICE.md
07afdf2060b1838ddc7b4c1d73dac40b5f9a9d34f1aad064f55d0b9d52199391  SKILL.md
bba07c1edb59308052aa74254eb882876395eb5f828b92ead99d620ed71d89a7  reference/adapt.md
8eced9dac4347ee83ddce3df4363d97ecb03aa72df1862bf525e61b3495d2d47  reference/animate.md
1e3de785bead88d2d9147130a8c355134012727f9154c47d56a635136409f249  reference/audit.md
92da3a528b184c7b80ab72671b020d2ee968b3487c1830759991156c8c9be573  reference/clarify.md
9fb04f172b3909d4248afcc5b1972ea3d8e7d93226d6fddfd44e5dd8b47d0b56  reference/colorize.md
f000fed2b069c0e5743bfa750172ea6d4a1093d7af508b83146bb1cd7922df6b  reference/craft-floor.md
a6ad254a4ddfe10d8b40c7ce0bbd8d2c78641996ff71218e32b8bbd00c244886  reference/critique-rubric.md
c27f1e694dd19f1bfc9f49b549b8135bed403f4d69c3b3952d884fbf5531128e  reference/critique.md
2642b48c845a1a11654c9543bda5ac83f04a59263d15cbd0ae2a6912ef26e720  reference/distill.md
daa27d06a538cf71ede1b176f768ce219ea9fecf409ff797d5538b66c79d7eef  reference/harden.md
68e2d88bee9263a9c366a72c16684cd9c212b55487c8a5c891a9a1a5b74c2cf0  reference/layout.md
8ae13f82874fc4e42caaeb01727fbc1459ac0a51751ac010374b20ddb242b692  reference/optimize.md
823e36772ff6f2073a72a62924e2efc43be188b44c0e5199fa143e1b27cc5af7  reference/polish.md
bb4a33c919a2dcb599f179d0fd334d75b4e3514a09e049362d7bbb38d2e62007  reference/quieter.md
54c4131dc424efa4d7fbfa5b5cdf90955e5ec9b32055586bd20ceead6af32f1d  reference/typeset.md
```
