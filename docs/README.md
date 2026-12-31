# CloudFlow для разработчиков

**Русский** | [English](README.en.md)

[О приложении](../README.md) · [Руководство пользователя](guide.md) · [Сборка](#сборка) · [Карта кода](#карта-кода) · [Тесты](#тесты) · [Лицензия](../LICENSE)

Здесь описана версия **1.1.2 для Windows x64**. Чтобы разобраться в обычном запуске, начни с [main.ts](../main.ts), затем открой [preload.cjs](../preload.cjs) и [player.ts](../player.ts). Для изменения конкретного экрана удобнее начать с [карты кода](#карта-кода).

> [PolyForm Noncommercial 1.0.0](../LICENSE) разрешает изучать и изменять CloudFlow, собирать и распространять свои версии в некоммерческих целях. При распространении передай получателям условия лицензии или ссылку на них и все уведомления с пометкой `Required Notice:`.

Если хочешь сообщить об ошибке без патча, создай задачу. Опиши проблему, ожидаемое поведение и короткий сценарий воспроизведения. Если у тебя есть доступ к [задачам проекта](https://github.com/Jikaty/CloudFlow/issues), проверь похожие обращения. Если планируешь отправить патч в CloudFlow, сначала обсуди его с автором.

## Сборка

### Рабочая среда

Проверенная конфигурация проекта — Windows x64, PowerShell, Node.js 24.22.0 и Electron 45.8.3 win32-x64. Системный Node запускает тесты и сборочные скрипты. Само приложение использует Node из Electron. Electron не указан в зависимостях npm, его исполняемый файл берётся из соседней папки.

1. Установи [Node.js 24](https://nodejs.org/dist/latest-v24.x/) для Windows x64.
2. Возьми архив `electron-v45.8.3-win32-x64.zip` из [выпусков Electron](https://github.com/electron/electron/releases). Сверь SHA-256 с `SHASUMS256.txt` того же выпуска. Распакуй **весь** архив в `runtime` рядом с репозиторием. Если нужного выпуска нет в доступном источнике, запроси у автора проверенный runtime. Подмена версии требует отдельной проверки.
3. Открой PowerShell в корне репозитория. Все пути ниже отсчитываются от этой папки.

```text
workspace/
├── runtime/
│   ├── electron.exe
│   ├── resources/
│   └── ...
├── CloudFlow/             ← здесь package.json и сборочные скрипты
│   ├── docs/
│   └── app/               ← создаёт build.cjs
└── bundle0120/            ← создаёт pack.mjs
    ├── CloudFlow.exe
    └── resources/app.asar
```

```powershell
node --version
Get-Content ..\runtime\version
Test-Path ..\runtime\electron.exe
npm.cmd ci
npm.cmd test
npm.cmd run build
```

`npm.cmd` работает и в оболочках, где политика PowerShell блокирует `npm.ps1`. Если установка не удалась, проверь версию Node, доступ к реестру npm и соответствие [package-lock.json](../package-lock.json) файлу [package.json](../package.json). Не заменяй lock-файл ради локального запуска.

### Первый запуск с отдельной библиотекой

Обычный `npm.cmd start` использует профиль CloudFlow текущего пользователя. Чтобы тестовые лайки и настройки не попали в основную библиотеку, после сборки запусти приложение с отдельным каталогом данных.

```powershell
$profileDir = Join-Path $env:TEMP ("CloudFlow-dev-" + [guid]::NewGuid())
& ..\runtime\electron.exe "--user-data-dir=$profileDir" .\app
```

Профиль изолирует SQLite и сессию сайта. Папка загрузок по умолчанию всё равно находится в «Музыке» текущего пользователя. Для ручных проверок выбери отдельную папку в настройках. Не подключай к тестовому профилю личную коллекцию или основной аккаунт.

Команда запускает однократную сборку. После изменения исходников закрой тестовое окно и повтори `npm.cmd run build`. [build.cjs](../build.cjs) собирает интерфейс в `app/ui.js` и `app/ui.css`, основной процесс в `app/main.cjs`, а чтение метаданных в `app/metadata.mjs`. Также копируются HTML, preload, виджет и графика. esbuild удаляет аннотации TypeScript. Отдельной проверки типов в скрипте нет.

## Технологии и первоисточники

Версии прямых зависимостей приведены по [lock-файлу](../package-lock.json). В нём же есть полное дерево транзитивных зависимостей, адреса пакетов и контрольные суммы. Ссылки ниже ведут к документации и исходникам соответствующих проектов.

| Компонент | Для чего нужен |
| --- | --- |
| [Electron](https://www.electronjs.org/docs/latest/) 45.8.3 | Окна Chromium, IPC, сессии, системные диалоги и протокол `flow://` |
| [Node.js](https://nodejs.org/api/) и [node:sqlite](https://nodejs.org/api/sqlite.html) | Файлы, процессы, локальный HTTP-сервер OAuth и встроенная [SQLite](https://sqlite.org/docs.html) |
| [TypeScript](https://www.typescriptlang.org/docs/), [React и React DOM](https://react.dev/) 19.3.1 | Логика приложения, компоненты TSX и подписка на состояние плеера |
| [esbuild](https://esbuild.github.io/) 0.28.2 | Сборка кода и стилей, подключение шрифтов |
| [music-metadata](https://github.com/Borewit/music-metadata) 13.11.0 | Теги, длительность и встроенные обложки |
| [Lucide React](https://lucide.dev/) 0.545.0 и [Manrope через Fontsource](https://fontsource.org/fonts/manrope) 6.0.0 | Иконки и шрифт интерфейса |
| [Playwright Core](https://playwright.dev/docs/api/class-electron) 1.66.1, [LinkeDOM](https://github.com/WebReflection/linkedom) 0.18.15 | Запуск Electron в тестах и проверка разбора HTML |
| [sharp](https://sharp.pixelplumbing.com/) 0.35.6, [png-to-ico](https://github.com/steambap/png-to-ico) 3.0.2 | Генерация PNG в [art.cjs](../art.cjs) и преобразование иконки в ICO |
| [@electron/asar](https://github.com/electron/asar) 4.3.4 | Упаковка каталога приложения |
| [pe-library](https://github.com/jet2jet/pe-library-js) 2.0.3 и [resedit](https://github.com/jet2jet/resedit-js) 3.1.1 | Иконка, название и версия Windows EXE |
| [NSIS 3](https://nsis.sourceforge.io/Docs/) | Установщик и удаление приложения для текущего пользователя |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) и [FFmpeg](https://ffmpeg.org/documentation.html) | Отдельный процесс загрузки и необязательная обработка аудио. Их версии не зафиксированы в npm |

### Лицензии прямых зависимостей npm

По данным lock-файла, React, React DOM, esbuild, music-metadata, @electron/asar, pe-library, png-to-ico и resedit используют MIT. У lucide-react и linkedom указана ISC, у playwright-core и sharp — Apache-2.0, у Manrope — OFL-1.1. Перед распространением сверяй тексты лицензий в каталогах установленных пакетов и уведомления конкретной сборки Electron.

## Карта кода

| Если работаешь над… | Где искать |
| --- | --- |
| Запуском, файлами, протоколом и IPC | [main.ts](../main.ts), [preload.cjs](../preload.cjs), [index.html](../index.html) |
| Главной, библиотекой, плейлистами, меню и нижней панелью | [ui.tsx](../ui.tsx), [style.css](../style.css), [Wave.tsx](../Wave.tsx) |
| Очередью, повтором, громкостью и синхронизацией | [player.ts](../player.ts). В [core.mjs](../core.mjs) находятся алгоритмы микса, разбор ссылок и параметры прокси |
| Локальной библиотекой | [library.mjs](../library.mjs) объединяет записи, [metadata.mjs](../metadata.mjs) читает теги, [folders.ts](../folders.ts) сканирует папки, [copies.ts](../copies.ts) создаёт копии |
| Каталогом и разделом «Офлайн-копии» | [Explore.tsx](../Explore.tsx), [catalog.mjs](../catalog.mjs), [scv2.mjs](../scv2.mjs) |
| Входом и переносом лайков | [account.ts](../account.ts), [authorize.mjs](../authorize.mjs), [liked-page.mjs](../liked-page.mjs) |
| Онлайн-воспроизведением | [widget.html](../widget.html), [widget.js](../widget.js) и обработчик сообщений в [player.ts](../player.ts) |
| Обложками и длительностью | [artwork.ts](../artwork.ts), [durations.ts](../durations.ts), [Duration.tsx](../Duration.tsx) |
| Загрузками | [downloads.ts](../downloads.ts) управляет процессами, [downloads.mjs](../downloads.mjs) формирует аргументы и разбирает вывод, [player.ts](../player.ts) ведёт очередь лайков |
| Дистрибутивом | [build.cjs](../build.cjs), [pack.mjs](../pack.mjs), [setup.nsi](../setup.nsi) |

### Как команда из интерфейса доходит до диска

1. React вызывает функцию из `player.ts`. В объекте `s` находятся сохраняемые данные, в `view` — состояние открытого экрана, диалогов и текущих задач. `map` индексирует треки по идентификатору.
2. Через `window.flow` интерфейс вызывает метод из списка в `preload.cjs`. Основное окно работает с изоляцией контекста и песочницей. Node.js в странице отключён.
3. Обёртка `route` в `main.ts` проверяет отправителя и адрес главного фрейма. Основной процесс обращается к файлам, SQLite или сети и возвращает результат. Долгие операции также посылают события, например `downloadProgress` и `savedAudio`.
4. `save` обновляет состояние и вызывает IPC сохранения. `update` уведомляет React через `useSyncExternalStore`. Изменения позиции воспроизведения записываются отдельно.

При добавлении команды проверь обе стороны IPC и обработку офлайн-режима. Не передавай странице Node API, произвольные пути или токены. Справочные материалы Electron — [модель процессов](https://www.electronjs.org/docs/latest/tutorial/process-model), [IPC](https://www.electronjs.org/docs/latest/tutorial/ipc), [contextBridge](https://www.electronjs.org/docs/latest/api/context-bridge) и [изоляция контекста](https://www.electronjs.org/docs/latest/tutorial/context-isolation).

### Профиль и данные

Основной файл — `%APPDATA%\CloudFlow\player.sqlite`. Прежде чем исследовать проблему с библиотекой, закрой приложение и сделай резервную копию профиля. Для анализа используй копию базы в режиме чтения.

| Где хранится | Что внутри |
| --- | --- |
| `kv`, ключи `state` и `pos` | Треки, лайки, плейлисты, история, очередь, текущий индекс, исходный порядок до перемешивания, повтор, громкость и позиция |
| `kv`, ключи `files`, `roots`, `stamps`, `excluded` | Соответствие локальных ID путям, отслеживаемые папки, размер и время изменения файлов, исключения |
| `kv`, ключи `proxy` и `downloadDir` | Сетевые настройки и выбранная папка загрузок |
| `kv`, ключи `apiKeys`, `scOAuth`, `v2Client` | Ключи и OAuth-токены защищаются через [safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage). Идентификатор веб-каталога кэшируется отдельно. Вся база целиком не зашифрована |
| `covers`, `sc_art`, `sc_duration` | Обложки локальных файлов, до 2 500 миниатюр SoundCloud и длительности по URL |
| `Offline` и `bin` в профиле | Копии аудио и вспомогательные исполняемые файлы |
| `persist:cloudflow-site` | Отдельная сессия Electron для окна сайта и фонового импорта |

У локальной записи ID обычно UUID, у записи SoundCloud — нормализованная ссылка. Поле `localId` связывает её с файлом. При слиянии записей нужно сохранить ссылки в лайках, истории, плейлистах и очереди. Проверь также позицию текущего трека и `sourceOrder`.

### Плеер и файлы

- `start` формирует очередь, `play` выбирает источник, `move` переходит между доступными треками. `toggleShuffle` сохраняет текущую позицию и меняет только остаток очереди. Ручной выбор в списке при активном перемешивании ставит выбранный ID первым. `toggleRepeat` включает и выключает повтор текущего трека (`one` и `off`).
- `mix` убирает дубликаты. В случайном режиме применяется перемешивание Фишера — Йетса. В умном режиме вес зависит от числа прослушиваний и давности последнего запуска.
- Локальное аудио получает HTML Audio через `flow://home/audio/<id>`. Сначала `copies.resolve` ищет отдельную копию, затем исходный файл. Онлайн-плеер использует изолированный фрейм `flow://bridge` и [SoundCloud Widget API](https://developers.soundcloud.com/docs/api/html5-widget). Родитель проверяет и источник сообщения, и окно отправителя.
- Сканирование папок запускается примерно раз в 12 секунд, если есть что проверять. Автопривязка требует однозначной пары по исполнителю и названию. Если известны обе длительности, допустимо расхождение до трёх секунд.
- `recoverDownloads` отдельно обрабатывает M4A в выбранной папке. Имя `Исполнитель - Название` сравнивается после нормализации Unicode NFC и приведения регистра. Неоднозначные совпадения пропускаются. При сканировании папок действуют отдельные правила сопоставления по тегам.

## Подключение SoundCloud

| Сценарий | Реализация и первоисточники |
| --- | --- |
| Вход на сайт | Отдельная сессия открывает страницу лайков. [liked-page.mjs](../liked-page.mjs) читает доступные записи порциями. Фоновая проверка после первого переноса запускается примерно раз в минуту при включённой настройке. Изменения разметки сайта могут нарушить импорт. |
| Официальный API | [Руководство SoundCloud](https://developers.soundcloud.com/docs/api/guide) и [справочник API](https://developers.soundcloud.com/docs/api/explorer/open-api). Каталог использует учётные данные приложения. Изменения лайков требуют пользовательской авторизации. |
| Веб-каталог | [scv2.mjs](../scv2.mjs) обращается к `api-v2.soundcloud.com`. Это неофициальная интеграция. Без ключей она используется сразу, с ключами — при ошибках официального каталога 401, 403 или 404. При 429 официальный каталог делает паузу на 15 минут. См. [лимиты API](https://developers.soundcloud.com/docs/api/rate-limits). |
| Поиск | Обычная выдача идёт страницами по 30 записей. Для жанра, тега и новинок веб-каталог запрашивает до 100 треков и фильтрует их локально. При пустом строгом совпадении по тегам возможна более широкая выдача. Ограничение новинок в 30 дней сохраняется. |
| Метаданные | Миниатюры берутся через [oEmbed](https://developers.soundcloud.com/docs/oembed) и CDN. Длительность читается из публичной страницы или уточняется при воспроизведении. |

### OAuth для собственного приложения

1. Проверь [условия регистрации приложения](https://developers.soundcloud.com/docs/api/register-app). Для текущей реализации нужен адрес возврата `http://127.0.0.1:48379/soundcloud/callback`. Он должен точно совпадать с адресом в [authorize.mjs](../authorize.mjs).
2. В **Настройки → Каталог SoundCloud** укажи Client ID и Client Secret и нажми **Подключить ключи**. Если заданы обе переменные `SOUNDCLOUD_CLIENT_ID` и `SOUNDCLOUD_CLIENT_SECRET`, они имеют приоритет. Не добавляй значения в исходники, логи и снимки экрана.
3. Нажми **Подключить лайки через браузер**. Модуль авторизации использует PKCE, проверяет `state` и ждёт локальный ответ до трёх минут. При занятом порте проверь, нет ли второго процесса авторизации.
4. В **Лайки SoundCloud** можно включить отправку изменений и запустить **Сверить лайки сейчас**. При автопроверке OAuth сверяет первую страницу примерно раз в пять минут. Полная сверка выполняется при изменении первой страницы, по истечении часа или по явному запросу.
5. Для отключения выбери **Отключить OAuth**, затем **Удалить ключи**, если они были добавлены через интерфейс. Сеанс сайта очищается отдельно.

### Загрузки и сеть

Первая автоматическая загрузка при отсутствии локального инструмента получает `yt-dlp.exe` из [GitHub Releases](https://github.com/yt-dlp/yt-dlp/releases). `CLOUDFLOW_YTDLP` и `CLOUDFLOW_FFMPEG` позволяют задать пути к доверенным исполняемым файлам. FFmpeg также ищется в `bin` профиля. Приложение не устанавливает его автоматически. Для тестов `CLOUDFLOW_YTDLP` может указывать на локальную JS-фикстуру.

При наличии входа на сайт процессу передаётся временный файл cookies. Альтернативный путь использует OAuth-токен в аргументах процесса. Не публикуй дампы процессов, переменные окружения, содержимое временных файлов и полный вывод с параметрами запуска. Учитывай [условия SoundCloud](https://soundcloud.com/terms-of-use), [условия API](https://developers.soundcloud.com/docs/api/terms-of-use) и [доступность скачивания на сайте](https://help.soundcloud.com/hc/en-us/articles/115003448787-Downloading-tracks).

В массовой очереди активен один трек за раз. `downloads.ts` читает UTF-8 потоком, принимает прогресс `CFP` и путь `CF_FILE`, а также проверяет отдельный `result.txt`. После проверки файла `finished` запускает разбор метаданных и посылает `savedAudio`. Состояние очереди загрузок живёт в памяти. После перезапуска уже привязанные треки пропускаются при новом запуске.

Явно выбранные HTTP, SOCKS5 и прямой режим передаются также в yt-dlp. В системном режиме Electron и yt-dlp определяют маршрут самостоятельно. Успешный тест сайта в настройках сам по себе не подтверждает доступность внешнего инструмента. При включении офлайн-режима приложение ограничивает сетевые запросы сессий, останавливает задачи и закрывает окно сайта.

## Тесты

[Скрипт npm test](../package.json) запускает тесты Node без сборки Electron. Для проверок интерфейса сначала собери EXE. Скрипты ожидают именно путь `../bundle0120/CloudFlow.exe`, хотя версия приложения уже 1.1.2.

```powershell
npm.cmd test
npm.cmd run build
node pack.mjs
node controls-test.cjs
node repeat-test.cjs
node catalog-test.cjs
node keyless-test.cjs
node download-network-test.cjs
node -r ./qa-no-art.cjs widget-test.cjs
node -r ./qa-no-art.cjs playlist-test.cjs
node -r ./qa-no-art.cjs download-test.cjs
```

| Что изменилось | Какие сценарии проверить |
| --- | --- |
| Плеер и очередь | [controls](../controls-test.cjs), [repeat](../repeat-test.cjs), [widget](../widget-test.cjs), [playlist](../playlist-test.cjs). Проверяй ручной выбор, непрерывность воспроизведения, возврат порядка и перезапуск. |
| Импорт, файлы и копии | [offline](../offline-test.cjs), [copies](../copies-test.cjs), [download](../download-test.cjs). Отключи тестовый источник после копирования. |
| Каталог и загрузки | [catalog](../catalog-test.cjs) имитирует API. [keyless](../keyless-test.cjs) подменяет веб-каталог и yt-dlp, создаёт беззвучный WAV, проверяет Unicode, отмену, ошибку и привязку после перезапуска. [download-network](../download-network-test.cjs) проверяет передачу прокси, отмену повтора и остановку при серии сетевых ошибок. |
| Лайки и фоновые задачи | [likes](../likes-test.cjs), [hidden](../hidden-test.cjs), [sync](../sync-test.cjs). Для парсера дополнительно см. [синтетический импорт](../transfer.test.mjs). |
| Большие списки и обложки | [home](../home-test.cjs), [viewport](../viewport-test.cjs), [artwork](../artwork-test.cjs). Проверь прокрутку, отложенную загрузку и кэш. |
| Сеть и внешние страницы | [network](../network-test.cjs), [account](../account-test.cjs), [popup](../popup-test.cjs), [artwork-live](../artwork-live-test.cjs). Эти сценарии зависят от внешних сервисов и сетевых настроек. |

[qa-no-art.cjs](../qa-no-art.cjs) подменяет часть запросов к SoundCloud. Он не изолирует всю сеть. [test.cjs](../test.cjs) запускает сборку из `app`, [packaged.cjs](../packaged.cjs) проверяет EXE, а [restore.cjs](../restore.cjs) использует последний профиль `qa<число>`. Запускай восстановление сразу после соответствующего прогона. Тестовые папки, снимки и WAV могут остаться рядом с репозиторием.

## Упаковка Windows

Выполняй этот раздел для разрешённой сборки. Скрипт [pack.mjs](../pack.mjs) копирует runtime поверх `../bundle0120`. Используй чистую рабочую папку, чтобы старые файлы не попали в установщик. Проверь, что каталог `app` также содержит только результаты текущей сборки.

```powershell
npm.cmd run build
node pack.mjs
Get-Content .\app\package.json
(Get-Item ..\bundle0120\CloudFlow.exe).VersionInfo.FileVersion
```

Установи NSIS 3 и добавь `makensis.exe` в PATH текущей оболочки. [setup.nsi](../setup.nsi) ищет `bundle0120`, `app.ico` и `remove.nsh` рядом с собой. Поэтому сборочный скрипт запускается из копии в родительской папке.

```powershell
New-Item -ItemType Directory -Force -Path ..\..\outputs | Out-Null
Copy-Item .\setup.nsi ..\setup.nsi
makensis.exe ..\setup.nsi
Get-FileHash ..\..\outputs\CloudFlow-1.1.2-Setup.exe -Algorithm SHA256
```

Для ZIP можно использовать встроенный в современные версии Windows `tar.exe`. Следующая команда создаёт архив с папкой `bundle0120` внутри.

```powershell
tar.exe -a -cf ..\..\outputs\CloudFlow-1.1.2-win-x64.zip -C .. bundle0120
Get-FileHash ..\..\outputs\CloudFlow-1.1.2-win-x64.zip -Algorithm SHA256
```

### Перед выпуском

- Сверь версии в `package.json`, `package-lock.json`, `build.cjs`, обеих записях версии в `pack.mjs`, `setup.nsi`, подвале настроек и документации.
- Сделай чистую сборку. Проверь распакованный ZIP, версию EXE и `app.asar`. В отдельном профиле проверь установку, обновление и удаление. Убедись, что пользовательские файлы и база сохранились.
- Проверь `CloudFlow-LICENSE.txt`, `NOTICE.txt`, `LICENSE` и `LICENSES.chromium.html` в дистрибутиве. `pack.mjs` собирает уведомления из явного списка пакетов. При изменении зависимостей сверь его с фактическим содержимым сборки.
- [PolyForm Noncommercial 1.0.0](../LICENSE) относится к собственным компонентам проекта. Сторонние библиотеки, шрифт и внешние инструменты сохраняют свои лицензии. Учитывай условия конкретных сборок [yt-dlp](https://github.com/yt-dlp/yt-dlp#license) и [FFmpeg](https://ffmpeg.org/legal.html), если меняешь состав дистрибутива.
- В отчёте о проверке раздели результаты тестов на фикстурах и проверок с реальными сервисами. Не публикуй профили, чужую музыку, секреты и материалы частного репозитория без разрешения.
