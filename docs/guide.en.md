# CloudFlow setup and troubleshooting

[Русский](guide.md) | **English**

[Get started](../README.en.md) · [Developer guide](README.en.md) · [License](../LICENSE)

This guide covers CloudFlow 1.2.0 for Windows x64. Check your version at the bottom of **Настройки** (Settings). If your screen looks different, check which `CloudFlow.exe` you opened. The Start menu shortcut runs the installed version. The EXE inside the extracted ZIP runs the version in that folder.

## Get ready for a trip

If you keep music on an external drive and plan to travel with just your laptop, copy the tracks you want before you leave.

1. Connect the drive. In **Лайкнутые → Импорт и офлайн-копии** (Likes → Import and offline copies), click **Подключить папку** (Connect folder). In offline mode, look for **Копии на ПК** (Copies on this PC).
2. Open **Настройки → Офлайн и папки → Проверить сейчас** (Settings → Offline and folders → Check now). CloudFlow scans subfolders and checks saved paths. While the app is running, it checks about every 12 seconds.
3. Open **Офлайн-копии → Без файла** (Offline copies → No file). Check the artist and title of each song you expect to find on the drive. If both lengths are known, they must be within three seconds of each other for an automatic match. If several files match, choose one by hand.
4. Go back to **Лайкнутые → Импорт и офлайн-копии** and click **Скопировать доступные** (Copy available files). Wait for the process to finish. CloudFlow makes extra copies in `%APPDATA%\CloudFlow\Offline`, so check your free space first.
5. Disconnect the drive, click **Офлайн** (Offline) and play a few songs. If CloudFlow skips a track, check whether it finished copying.

**Why are the counts different?** «На компьютере» (On this computer) counts available originals and copies. «Копии на ПК» counts only the extra copies in your profile. If the drive has 50 liked songs and you've copied 20, you'll see 50 and 20 while the drive is connected.

Automatic copying covers current and new matches while the app runs. Click **Остановить** (Stop) to turn it off and end the queue after the current file. The folder button opens the copies folder. File names include internal IDs. Removing a like keeps the copy on disk.

## A track still shows a cloud even though I have the file

**Не скачано (Not downloaded)** means CloudFlow found an incomplete or damaged copy. Go online and click the status icon, then **Скачать заново** to start a fresh download. The old file stays on disk.

**The cloud means CloudFlow can't find a linked local file.** You can try to download the track or link a file you already have.

**If you downloaded the track in CloudFlow**, open **Настройки → Загрузки** (Settings → Downloads). The default folder is `CloudFlow` inside your Windows Music folder. If you changed the path, the app now checks the new folder.

Click **Лайкнутые → Импорт и офлайн-копии → Найти скачанные файлы** (Likes → Import and offline copies → Find downloaded files). CloudFlow checks M4A files directly inside the downloads folder. It compares each file name with the artist and title of a liked track, for example `CloudFlow Demo - Белые ночи.m4a`. It links only unique matches. **Скачать все** (Download all) runs the same check before starting the queue.

**If you got the file elsewhere**, choose **… → Сохранить офлайн → Выбрать файл с компьютера** (Save offline → Choose a file from your computer). For a whole collection, try **Добавить → Следить за папкой** (Add → Watch folder). This checks tags and subfolders. For files without tags, use a name like `Artist - Title.wav`.

**If you linked the wrong recording**, click the green disk, select **Отвязать файл** (Unlink file) and choose the right file. This helps when live and studio recordings have the same title.

## Why did Download all save fewer tracks than expected?

The number on the button counts liked tracks with links that need a file when you start. CloudFlow may find some files on disk during the first check. Some tracks may be unavailable for download.

| What you see | What to check |
| --- | --- |
| Downloading the tool | The first run needs access to GitHub. CloudFlow saves [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases) in `%APPDATA%\CloudFlow\bin`. |
| Sign-in required | Open **Добавить → SoundCloud → Войти в SoundCloud** (Add → SoundCloud → Sign in). Your browser and CloudFlow can have different sessions. |
| One track fails | Check the track on the artist's page. If you already have a copy you can use, link it by hand. |
| Rate limit or lost connection | CloudFlow retries after three seconds for a temporary network error. It stops after three tracks in a row fail with network errors. HTTP 429 stops the queue immediately. Wait for access to return, then click **Скачать все** again. CloudFlow skips linked files. |
| Can't write the file | Check your free space and folder permissions. Choose another folder in **Настройки → Загрузки** (Settings → Downloads). |
| You closed the app during a download | Closing the app cancels the active job. Start the queue again when you reopen CloudFlow. You can switch pages inside the app while downloads run. |

If you've connected your API keys, **Проверить лайки** (Check likes) in Offline copies asks SoundCloud whether the artist allows downloads. It only checks permissions. Use the separate buttons to import likes, scan your folders or start downloads. [SoundCloud's guide to downloading tracks](https://help.soundcloud.com/hc/en-us/articles/115003448787-Downloading-tracks).

## Likes and sign-in

- **How do I import one track?** In CloudFlow's website window, right-click a track link and choose **Добавить трек в CloudFlow** (Add track to CloudFlow). You can also paste a direct link in **Добавить → SoundCloud → Ссылки** (Add → SoundCloud → Links). To import direct links from a file, use TXT, CSV, JSON, HTML, M3U or M3U8.
- **Only some likes came through.** Check the account in **Мои лайки** (My likes) and run the manual import again. The background check looks for new tracks and stops when it finds a group of known songs. It can miss older tracks after a partial import.
- **Likes from my phone are missing.** Turn off **Офлайн**, keep CloudFlow open and check **Настройки → Лайки SoundCloud → Проверять новые лайки** (Settings → SoundCloud likes → Check for new likes). After the first website import, CloudFlow checks about once a minute. With OAuth it checks about every five minutes. Click **Сверить лайки сейчас** (Sync likes now) to check right away.
- **I removed a like in CloudFlow, but it's still on SoundCloud.** To send changes to SoundCloud, [connect OAuth](README.en.md#connect-to-soundcloud) and enable that option. With a regular website login, changes stay local. Removing a like keeps the track in your library and playlists. To remove it from the library, use **Главная → Все треки → … → Убрать из библиотеки** (Home → All tracks → Remove from library).
- **How do I switch accounts?** In **Добавить → SoundCloud → Аккаунт** (Add → SoundCloud → Account), choose **Очистить сессию сайта в CloudFlow** (Clear website session). If you connected OAuth, also select **Настройки → Каталог SoundCloud → Отключить OAuth** (Settings → SoundCloud catalog → Disconnect OAuth). Imported tracks stay in your library.

## Playback and search

**I see the cover but the song won't play offline.** CloudFlow saves covers and track lengths separately from audio. A green disk means a local file is available. A cloud means the track uses an online source. A dash means the length is unknown. The player can update it during playback.

**The order changed when I picked a track.** Clicking a song in the library or a playlist creates a queue from that list. To jump to a different song in your current mix, open the queue at the bottom right. To add one song after the current one, use **Играть следующим** (Play next).

**I can only see part of a large collection.** CloudFlow draws rows as you scroll. Local search and shuffle use the full list. SoundCloud returns results in batches. Click **Показать ещё** (Show more) if available before saving the results as a playlist.

**Online tracks won't play.** Open the track on SoundCloud. The artist's embed settings, your region and track availability affect the [official widget](https://developers.soundcloud.com/docs/api/html5-widget). After several tracks fail in a row, the player stops trying automatically. Try a local file to check the sound on your computer.

## Check your connection

Open **Настройки → Подключение** (Settings → Connection), choose a mode and click **Сохранить и проверить** (Save and test). Check the results for the website, widget and API separately. Each can have a different result.

| Mode | Connection |
| --- | --- |
| Системные настройки (System settings) | Windows connection settings |
| Напрямую / zapret (Direct) | Direct connection without an in-app proxy. System routes and VPNs may still affect traffic. |
| HTTP or SOCKS5 | The server and port you enter, without a password |
| BlackTemple | SOCKS5 preset at `127.0.0.1:10808` |
| WARP | SOCKS5 preset at `127.0.0.1:40000` |

Presets fill in the fields. Start the client yourself and check that it listens on the selected port. CloudFlow also applies a manual proxy or direct connection to new downloads. In system mode, network routes can differ.

The test runs without credentials. **HTTP 401** at `/me` can mean the API expects you to sign in. **403** means access was denied. **429** means a temporary request limit. When that happens, CloudFlow pauses official catalog requests for 15 minutes. [SoundCloud rate limits](https://developers.soundcloud.com/docs/api/rate-limits).

## Backups and bug reports

Close CloudFlow and copy `%APPDATA%\CloudFlow`. Back up your original music folders and downloads separately. On another computer, paths may change and you may need to sign in again. The backup contains personal data.

Use this template to report a problem.

```text
CloudFlow and Windows versions
How you started the app (installer or ZIP)
Page and action just before the error
Source (file, link, website import or OAuth)
Expected result
Actual result and error message
Does it happen again after a restart?
```

Hide your Windows username, email, personal paths and private links. Leave out the database, browser profile, cookies, tokens and app keys.
