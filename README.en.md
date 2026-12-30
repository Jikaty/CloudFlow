# CloudFlow

[Русский](README.md) | **English**

**Music library for Windows x64** · 0.13.7 · Russian interface

Play a song from your computer and a track from your SoundCloud likes in the same queue. If you have a local copy, CloudFlow plays it first. Close the app halfway through a song and press ▶ next time to pick up where you left off.

[Install](#install) · [Import your likes](#import-your-likes) · [Listen offline](#listen-offline) · [Developer guide](docs/README.en.md) · [License](LICENSE)

![CloudFlow home screen with a mix, library sections, listening history and player controls](docs/home.png)

*The screenshots show fictional tracks in a test library. The Russian labels below match the buttons in the app.*

## Install

This guide covers the version on the main branch. The [latest release](https://github.com/Jikaty/CloudFlow/releases) may be older. Check the version in the file name and at the bottom of Settings (Настройки). If you have a 0.13.7 build, choose one of these options.

| File | How to start |
| --- | --- |
| `CloudFlow-0.13.7-Setup.exe` | Close the previous version and run the installer. It adds shortcuts to your desktop and Start menu. To update, choose the same install folder. |
| `CloudFlow-0.13.7-win-x64.zip` | Extract the whole archive and run `CloudFlow.exe` from that folder. Keep the other files next to the EXE. |

The installer is unsigned. Both builds run without a separate Node.js installation and share the same Windows user profile. If you unpack the ZIP on a USB drive, your library stays on the computer.

## Get started

| What you have | What to select |
| --- | --- |
| A few songs | **Добавить → Аудиофайлы** (Add → Audio files). Select several files at once. |
| A folder of albums | **Добавить → Папка с музыкой** (Add → Music folder). CloudFlow scans the folder and its subfolders once. |
| A folder you add music to regularly | **Добавить → Следить за папкой** (Add → Watch folder). CloudFlow looks for new files while the app is open. |
| Track links | **Добавить → SoundCloud → Ссылки** (Add → SoundCloud → Links). Paste direct links like `https://soundcloud.com/artist/track` or select a file with links. |
| An artist, track or genre in mind | Open **Обзор** (Explore) and enter a search term. You can search without personal API keys. |

CloudFlow recognizes MP3, FLAC, WAV, M4A, AAC, OGG, Opus and WebM. Playback depends on the codec. A regular import saves the path to each file. If you move a file, you may need to link it again.

Open **Главная → Все треки** (Home → All tracks) to see your full library. A song can appear in **Лайкнутые** (Likes), **SoundCloud** and **На компьютере** (On this computer) at the same time. **История** (History) lists each track once, sorted by when you last played it.

## Player and queue

**Мой микс** (My mix) on the home screen builds a new queue from your whole available library. **Перемешать** (Shuffle) in a playlist, your likes or search results uses just that list. In the mix settings, choose random order or smart mode. Smart mode favors tracks you rarely play or haven't heard in a while.

| Player control | What it does |
| --- | --- |
| Crossed arrows | Shuffle upcoming songs while the current song keeps playing. Click again to restore the original order. If the queue is empty, start a mix. |
| Previous, pause, next | Change tracks, pause or resume. Drag the bar above the player to jump to a different part of a song. |
| Arrows in a loop | Click once to repeat the queue, twice to repeat the song and a third time to turn repeat off. Hover to check the mode. |
| Heart | Like or unlike the current track. |
| List with a number | Open the queue. The count includes the current song. Move, remove or shuffle upcoming songs. |
| Speaker | Mute or restore the previous volume. Use the slider next to it to adjust the volume. |

**You can pick a song and keep shuffle on.** For example, turn on shuffle and click a song in Likes. That song plays first, then the rest of your likes play in random order. Pick a song in the queue to jump to its position. To add a song right after the current one, choose **… → Играть следующим** (Play next).

CloudFlow saves your queue, playback position, shuffle and repeat settings between sessions.

| Shortcut | Action |
| --- | --- |
| `Space` | Pause or resume |
| `Ctrl + ←` / `Ctrl + →` | Previous or next track |
| `Ctrl + F` | Go to search |
| `Ctrl + S` | Start a new library mix |

## Search and playlists

Use the top search bar to find artists and tracks in your library. Click **Искать в SoundCloud** (Search SoundCloud) to look in the catalog. In **Обзор** (Explore), switch between tracks, artists and playlists. Click a track title to open its SoundCloud page. Click the heart or add the track to a playlist to keep it in CloudFlow.

![SoundCloud search results with genre and mood filters and track actions](docs/search.png)

- **Для тебя** (For you) finds similar tracks based on several likes. **Открытия** (Discoveries) skips songs already in your library.
- **Новинки** (New releases) finds tracks published in the last 30 days. Choose a genre, tag or mood to narrow the results.
- **Найти похожие** (Find similar tracks) starts with one SoundCloud song. **Давно не слушал** brings back up to 30 songs from your history that you haven't played recently.
- **Создать плейлист** (Create playlist) saves the current selection. In **Коллекция** (Collection), you can also create an empty playlist, add or reorder tracks, rename the playlist or delete it. CloudFlow stores playlists on this computer.

## Import your likes

1. Open **Добавить → SoundCloud → Войти в SoundCloud** (Add → SoundCloud → Sign in). Sign in through the separate window, then close it.
2. Open **Лайкнутые** (Likes) and click **Перенести лайки** (Import likes). For later imports, open **Импорт и офлайн-копии** (Import and offline copies).
3. Keep CloudFlow open until the import finishes. If you only get part of the list, run the import again. To check for new likes automatically, go to **Настройки → Лайки SoundCloud** (Settings → SoundCloud likes).

CloudFlow has its own website session. Sign in there even if you're already signed in through your browser. The app imports links it can access. If you unlike a track on your phone, it may stay in your local collection. By default, the heart in the player only changes your library.

To send changes back to SoundCloud, use **OAuth**. If you have your own SoundCloud app, [set up your keys and connect your account](docs/README.en.md#connect-to-soundcloud). Then enable **Отправлять мои лайки и снятие лайков в SoundCloud** (Send likes and unlikes to SoundCloud). With your own app keys, you can also use **Профиль API** (API profile) to import public likes from a profile URL.

## Listen offline

Open **Офлайн-копии** (Offline copies) to see two groups of likes. **На компьютере** (On this computer) means CloudFlow can find the original file or a copy. **Без файла** (No file) lists the rest. The counts tell you which files are available locally. Checking download permissions on SoundCloud leaves these counts unchanged.

![Offline copies grouped by local file availability, with the list of missing files open](docs/offline.png)

| Goal | Steps |
| --- | --- |
| Link your own audio file to a SoundCloud track | Choose **… → Сохранить офлайн → Выбрать файл с компьютера** (Save offline → Choose a file from your computer). To undo this, click the green disk and select **Отвязать файл** (Unlink file). The file stays on disk. |
| Listen after disconnecting an external drive | In **Лайкнутые → Импорт и офлайн-копии** (Likes → Import and offline copies), connect a folder and click **Скопировать доступные** (Copy available files). This makes separate copies of files you already have. You can turn on automatic copying for new likes. |
| Save one track | Click **Скачать** (Download) in Explore or **… → Сохранить офлайн** (Save offline) in the library. You can also visit the artist's page and use [Download file](https://help.soundcloud.com/hc/en-us/articles/115003448787-Downloading-tracks) when available. |
| Download likes one at a time | Choose **Лайкнутые → Скачать все** (Likes → Download all). The number counts tracks with a link that still need a file. Watch progress there or click × to stop. After closing the app, start the queue again. It skips tracks that already have files. |
| Match downloaded files to tracks that still show a cloud | Select **Лайкнутые → Импорт и офлайн-копии → Найти скачанные файлы** (Likes → Import and offline copies → Find downloaded files). CloudFlow looks for a single matching M4A file named `Artist - Title`. It also runs this check before a batch download. |

Before a trip, click **Офлайн** (Offline) and try your playlist. CloudFlow skips tracks with no available file, closes the website window, stops downloads and pauses sync.

### What depends on SoundCloud

The online player uses the [official widget](https://developers.soundcloud.com/docs/api/html5-widget). Some tracks only have a preview, work in certain regions or require sign-in. Search without personal keys uses an unofficial web catalog. If SoundCloud changes it, some features may stop working for a while.

On the first automatic download, CloudFlow gets [yt-dlp](https://github.com/yt-dlp/yt-dlp) from GitHub. It runs as a separate program. A search result or a Go+ subscription doesn't guarantee that a track can be downloaded. The mobile app's offline cache stays on your phone. Only save tracks you have permission to download. See the [SoundCloud terms](https://soundcloud.com/terms-of-use) and [API terms](https://developers.soundcloud.com/docs/api/terms-of-use).

## Connection

If a track page opens but the player stays silent, choose **Настройки → Подключение → Сохранить и проверить** (Settings → Connection → Save and test). CloudFlow checks the website, widget and API separately. Choose Windows settings, a direct connection, HTTP or SOCKS5. The BlackTemple and WARP presets fill in the address and port for a client you already have running. [Read the test results](docs/guide.en.md#check-your-connection).

## Data and backups

- **Profile** — `%APPDATA%\CloudFlow` holds the `player.sqlite` database, history, settings, cover cache, a separate website session and the `Offline` folder with your copies.
- **Downloads** — the default folder is **Music → CloudFlow** in Windows. Choose another folder in **Настройки → Загрузки** (Settings → Downloads). Existing files stay in the old folder.
- **Backups** — close CloudFlow and copy your profile, downloads and original music folders. The uninstaller leaves your profile on disk.

CloudFlow contacts SoundCloud when you search, import or play tracks online. For downloads, yt-dlp may receive site cookies in a temporary file or a token from your connected account. Keep your profile, cookies, keys and screenshots with personal details private.

If playback fails, start with the [setup and troubleshooting guide](docs/guide.en.md). When reporting a bug, include the CloudFlow and Windows versions, steps to reproduce it and the error message. Remove personal details first.

## Project and license

CloudFlow is an independent project by [Jikaty](https://github.com/Jikaty). The [developer guide](docs/README.en.md) covers the source files, tools, build steps and tests.

© 2026 Jikaty. CloudFlow uses the [PolyForm Noncommercial 1.0.0 license](LICENSE). You can use, copy, change and share CloudFlow and your own versions for noncommercial purposes. **Commercial use requires separate permission from the rights holder.**

When sharing any part of the software, include the license or [a link to its terms](https://polyformproject.org/licenses/noncommercial/1.0.0) and all lines marked `Required Notice:`. Third-party components have their own licenses.
