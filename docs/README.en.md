# CloudFlow developer guide

[Русский](README.md) | **English**

[About CloudFlow](../README.en.md) · [User guide](guide.en.md) · [Build](#build) · [Code map](#code-map) · [Tests](#tests) · [License](../LICENSE)

This guide covers **1.2.0 for Windows x64**. To follow the startup process, start with [main.ts](../main.ts), then read [preload.cjs](../preload.cjs) and [player.ts](../player.ts). To work on a particular screen, use the [code map](#code-map).

> [PolyForm Noncommercial 1.0.0](../LICENSE) lets you study, change, build and distribute your own versions of CloudFlow for noncommercial purposes. When sharing the software, include the terms or a link to them and all lines marked `Required Notice:`.

To report a bug, describe what happened, what you expected and how to reproduce it. Check for similar [issues](https://github.com/Jikaty/CloudFlow/issues) if you have access. If you plan to submit a patch, discuss it with the author first.

## Build

### Set up your workspace

The project was tested with Windows x64, PowerShell, Node.js 24.22.0 and Electron 45.8.3 win32-x64. System Node runs the tests and build scripts. The app uses the Node runtime inside Electron. CloudFlow loads Electron from a folder next to the repository, outside the npm dependencies.

1. Install [Node.js 24](https://nodejs.org/dist/latest-v24.x/) for Windows x64.
2. Get `electron-v45.8.3-win32-x64.zip` from [Electron releases](https://github.com/electron/electron/releases). Check its SHA-256 against `SHASUMS256.txt` from the same release. Extract the **whole archive** into `runtime` next to the repository. If you can't find the release, ask the author for the tested runtime. Test other versions separately.
3. Open PowerShell in the repository root. All paths below start there.

```text
workspace/
├── runtime/
│   ├── electron.exe
│   ├── resources/
│   └── ...
├── CloudFlow/             ← package.json and build scripts
│   ├── docs/
│   └── app/               ← created by build.cjs
└── bundle0120/            ← created by pack.mjs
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

Use `npm.cmd` if PowerShell blocks `npm.ps1`. If installation fails, check your Node version, access to the npm registry and whether [package-lock.json](../package-lock.json) matches [package.json](../package.json). Keep the original lock file for local builds.

### First run with a separate library

By default, `npm.cmd start` opens the current user's CloudFlow profile. After building, launch the app with a separate data folder to keep test likes and settings out of your main library.

```powershell
$profileDir = Join-Path $env:TEMP ("CloudFlow-dev-" + [guid]::NewGuid())
& ..\runtime\electron.exe "--user-data-dir=$profileDir" .\app
```

The profile keeps the database and website session separate. Downloads still go to the current user's Music folder by default. Choose a separate folder in Settings for manual tests. Use test music and a test account.

The build runs once. After a source change, close the test window and run `npm.cmd run build` again. [build.cjs](../build.cjs) writes the UI to `app/ui.js` and `app/ui.css`, the main process to `app/main.cjs` and the metadata reader to `app/metadata.mjs`. It also copies HTML, the preload script, the widget and graphics. esbuild strips TypeScript annotations. Run type checks separately if needed.

## Tools and references

The versions below come from [package-lock.json](../package-lock.json). It also lists indirect dependencies, package URLs and checksums. Follow the links for each project's documentation or source code.

| Component | Role |
| --- | --- |
| [Electron](https://www.electronjs.org/docs/latest/) 45.8.3 | Chromium windows, IPC, sessions, system dialogs and the `flow://` protocol |
| [Node.js](https://nodejs.org/api/) and [node:sqlite](https://nodejs.org/api/sqlite.html) | Files, processes, local HTTP server for OAuth and built-in [SQLite](https://sqlite.org/docs.html) |
| [TypeScript](https://www.typescriptlang.org/docs/), [React and React DOM](https://react.dev/) 19.3.1 | App logic, TSX components and player state updates |
| [esbuild](https://esbuild.github.io/) 0.28.2 | Bundle code, styles and fonts |
| [music-metadata](https://github.com/Borewit/music-metadata) 13.11.0 | Tags, track lengths and embedded covers |
| [Lucide React](https://lucide.dev/) 0.545.0 and [Manrope via Fontsource](https://fontsource.org/fonts/manrope) 6.0.0 | Interface icons and font |
| [Playwright Core](https://playwright.dev/docs/api/class-electron) 1.66.1, [LinkeDOM](https://github.com/WebReflection/linkedom) 0.18.15 | Launch Electron in tests and check HTML parsing |
| [sharp](https://sharp.pixelplumbing.com/) 0.35.6, [png-to-ico](https://github.com/steambap/png-to-ico) 3.0.2 | Generate PNGs in [art.cjs](../art.cjs) and convert the app icon to ICO |
| [@electron/asar](https://github.com/electron/asar) 4.3.4 | Package the app folder |
| [pe-library](https://github.com/jet2jet/pe-library-js) 2.0.3 and [resedit](https://github.com/jet2jet/resedit-js) 3.1.1 | Set the Windows EXE icon, name and version |
| [NSIS 3](https://nsis.sourceforge.io/Docs/) | Install and uninstall for the current Windows user |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/documentation.html) | Separate download process and optional audio processing. npm doesn't pin these versions. |

### Direct npm dependency licenses

The lock file lists MIT for React, React DOM, esbuild, music-metadata, @electron/asar, pe-library, png-to-ico and resedit. It lists ISC for lucide-react and linkedom, Apache-2.0 for playwright-core and sharp, and OFL-1.1 for Manrope. Before distribution, check the license files of the installed packages and the notices in your Electron build.

## Code map

| Area | Files |
| --- | --- |
| Startup, files, protocol and IPC | [main.ts](../main.ts), [preload.cjs](../preload.cjs), [index.html](../index.html) |
| Home, library, playlists, menus and player bar | [ui.tsx](../ui.tsx), [style.css](../style.css), [Wave.tsx](../Wave.tsx) |
| Queue, repeat, volume and sync | [player.ts](../player.ts). See [core.mjs](../core.mjs) for mix logic, link parsing and proxy options. |
| Local library | [library.mjs](../library.mjs) merges tracks, [metadata.mjs](../metadata.mjs) reads tags, [folders.ts](../folders.ts) scans folders and [copies.ts](../copies.ts) makes copies. |
| Catalog and offline copies | [Explore.tsx](../Explore.tsx), [catalog.mjs](../catalog.mjs), [scv2.mjs](../scv2.mjs) |
| Sign-in and likes import | [account.ts](../account.ts), [authorize.mjs](../authorize.mjs), [liked-page.mjs](../liked-page.mjs) |
| Online playback | [widget.html](../widget.html), [widget.js](../widget.js) and the message handler in [player.ts](../player.ts) |
| Covers and track lengths | [artwork.ts](../artwork.ts), [durations.ts](../durations.ts), [Duration.tsx](../Duration.tsx) |
| Downloads | [downloads.ts](../downloads.ts) manages processes, [downloads.mjs](../downloads.mjs) builds arguments and reads output, and [player.ts](../player.ts) manages the queue for liked tracks. |
| Distribution | [build.cjs](../build.cjs), [pack.mjs](../pack.mjs), [setup.nsi](../setup.nsi) |

### From a click to a saved change

1. React calls a function in `player.ts`. The app stores data to save in `s` and the current screen, dialogs and tasks in `view`. The `map` object indexes tracks by ID.
2. The UI uses `window.flow` to call a method listed in `preload.cjs`. The main window uses context isolation and a sandbox, with Node.js disabled on the page.
3. The `route` wrapper in `main.ts` checks the sender and main frame URL. The main process works with files, SQLite or the network and returns a result. Long tasks also send events such as `downloadProgress` and `savedAudio`.
4. The `save` function updates state and sends an IPC request to save it. The `update` function tells React about changes through `useSyncExternalStore`. The player saves position changes separately.

When adding a command, check both sides of IPC and how it works offline. Keep Node APIs, arbitrary file paths and tokens out of the page. See Electron's [process model](https://www.electronjs.org/docs/latest/tutorial/process-model), [IPC](https://www.electronjs.org/docs/latest/tutorial/ipc), [contextBridge](https://www.electronjs.org/docs/latest/api/context-bridge) and [context isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation).

### Profile and data

The main database is `%APPDATA%\CloudFlow\player.sqlite`. Before investigating a library issue, close the app and back up the profile. Open a copy of the database in read-only mode.

| Location | Contents |
| --- | --- |
| `kv` keys `state` and `pos` | Tracks, likes, playlists, history, queue, current index, original order before shuffle, repeat, volume and playback position |
| `kv` keys `files`, `roots`, `stamps`, `excluded` | Local IDs and file paths, watched folders, file sizes, modification times and exclusions |
| `kv` keys `proxy` and `downloadDir` | Network settings and downloads folder |
| `kv` keys `apiKeys`, `scOAuth`, `v2Client` | [safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage) protects keys and OAuth tokens. The app caches the web catalog ID separately. The rest of the database can contain plain text. |
| `covers`, `sc_art`, `sc_duration` | Local covers, up to 2,500 SoundCloud thumbnails and track lengths by URL |
| Profile folders `Offline` and `bin` | Audio copies and helper programs |
| `persist:cloudflow-site` | Separate Electron session for the website window and background imports |

Local tracks usually have a UUID. SoundCloud tracks use a normalized URL as their ID. The `localId` field links a track to a file. When merging tracks, keep references in likes, history, playlists and the queue. Check the current track's position and `sourceOrder` too.

### Player and files

- `start` builds the queue, `play` picks the source and `move` skips to the next available track in either direction. `toggleShuffle` keeps the current position and shuffles only the remaining tracks. Picking a song from a list with shuffle on puts its ID first. `toggleRepeat` switches track repeat between `one` and `off`.
- `mix` removes duplicates. Random mode uses the Fisher–Yates shuffle. Smart mode weighs each track by play count and time since the last play.
- HTML Audio reads local audio from `flow://home/audio/<id>`. The function `copies.resolve` checks for a separate copy first, then the original file. Online playback uses the isolated `flow://bridge` frame and the [SoundCloud Widget API](https://developers.soundcloud.com/docs/api/html5-widget). The parent checks the message origin and the sending window.
- Folder scans run about every 12 seconds when there are paths to check. Automatic linking requires a unique artist and title match. If both lengths are known, the difference can be up to three seconds.
- `recoverDownloads` checks M4A files in the selected folder separately. It compares `Artist - Title` names after Unicode NFC normalization and case conversion. It skips ambiguous matches. Folder scans use separate rules for matching tags.

## Connect to SoundCloud

| Feature | How it works |
| --- | --- |
| Website sign-in | A separate session opens the likes page. [liked-page.mjs](../liked-page.mjs) reads available tracks in batches. After the first import, CloudFlow checks about once a minute if enabled. Site layout changes can break imports. |
| Official API | See the [SoundCloud guide](https://developers.soundcloud.com/docs/api/guide) and [API reference](https://developers.soundcloud.com/docs/api/explorer/open-api). The catalog uses app credentials. Changing likes requires user authorization. |
| Web catalog | [scv2.mjs](../scv2.mjs) calls `api-v2.soundcloud.com`. This unofficial integration runs by default without keys. With keys, it takes over if the official catalog returns 401, 403 or 404. A 429 pauses the official catalog for 15 minutes. See [API rate limits](https://developers.soundcloud.com/docs/api/rate-limits). |
| Search | A regular page contains 30 results. For genres, tags and new releases, the web catalog requests up to 100 tracks and filters them locally. If strict tag matching finds nothing, it may broaden the results. New releases keep the 30-day limit. |
| Metadata | Thumbnails come from [oEmbed](https://developers.soundcloud.com/docs/oembed) and the CDN. CloudFlow reads the length from the public track page or updates it during playback. |

### Set up OAuth for your own app

1. Read the [app registration requirements](https://developers.soundcloud.com/docs/api/register-app). Set the callback URL to `http://127.0.0.1:48379/soundcloud/callback`. It must match [authorize.mjs](../authorize.mjs) exactly.
2. Open **Настройки → Каталог SoundCloud** (Settings → SoundCloud catalog), enter your Client ID and Client Secret and click **Подключить ключи** (Connect keys). If both `SOUNDCLOUD_CLIENT_ID` and `SOUNDCLOUD_CLIENT_SECRET` are set, they take priority. Keep these values out of source files, logs and screenshots.
3. Click **Подключить лайки через браузер** (Connect likes through the browser). The app uses PKCE, checks `state` and waits up to three minutes for a local callback. If the port is busy, check for a second sign-in process.
4. In **Лайки SoundCloud** (SoundCloud likes), enable sending changes and click **Сверить лайки сейчас** (Sync likes now). With automatic checks on, OAuth checks the first page about every five minutes. A change to that page, an hour since the last full check or a manual request triggers a full sync.
5. To disconnect, click **Отключить OAuth** (Disconnect OAuth), then **Удалить ключи** (Remove keys) if you added them in the UI. Clear the website session separately.

### Downloads and network

If the local tool is missing, the first automatic download gets `yt-dlp.exe` from [GitHub Releases](https://github.com/yt-dlp/yt-dlp/releases). Use `CLOUDFLOW_YTDLP` and `CLOUDFLOW_FFMPEG` to set paths to trusted programs. CloudFlow also looks for FFmpeg in the profile's `bin` folder. Install it separately if needed. For tests, `CLOUDFLOW_YTDLP` can point to a local JS fixture.

With website sign-in, the process receives a temporary cookie file. The OAuth option passes a token in the process arguments. Keep process dumps, environment variables, temporary files and full command output private. See the [SoundCloud terms](https://soundcloud.com/terms-of-use), [API terms](https://developers.soundcloud.com/docs/api/terms-of-use) and [track download options](https://help.soundcloud.com/hc/en-us/articles/115003448787-Downloading-tracks).

The batch queue processes one track at a time. `downloads.ts` reads a UTF-8 stream, handles `CFP` progress and the `CF_FILE` path, and checks a separate `result.txt`. After checking the file, `finished` starts metadata parsing and sends `savedAudio`. The queue lives in memory. Start it again after restarting the app to skip tracks with linked files.

CloudFlow passes manual HTTP, SOCKS5 and direct settings to yt-dlp. In system mode, Electron and yt-dlp choose their routes separately. The website test in Settings only covers the app's connection. Offline mode limits network requests from sessions, stops jobs and closes the website window.

## Tests

The [npm test script](../package.json) runs Node tests without building Electron. Build the EXE before UI tests. The scripts expect `../bundle0120/CloudFlow.exe` even though the app version is 1.2.0.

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

| Area | Tests and checks |
| --- | --- |
| Player and queue | [controls](../controls-test.cjs), [repeat](../repeat-test.cjs), [widget](../widget-test.cjs), [playlist](../playlist-test.cjs). Check manual selection, continuous playback, order after shuffle and restart behavior. |
| Imports, files and copies | [offline](../offline-test.cjs), [copies](../copies-test.cjs), [download](../download-test.cjs). Disconnect the test source after copying. |
| Catalog and downloads | [catalog](../catalog-test.cjs) mocks the API. [keyless](../keyless-test.cjs) replaces the web catalog and yt-dlp, creates a silent WAV and checks Unicode, cancellation, failure and linking after restart. [download-network](../download-network-test.cjs) checks proxy settings, retry cancellation and stopping after repeated network errors. |
| Likes and background work | [likes](../likes-test.cjs), [hidden](../hidden-test.cjs), [sync](../sync-test.cjs). For the parser, see the [synthetic import test](../transfer.test.mjs). |
| Large lists and covers | [home](../home-test.cjs), [viewport](../viewport-test.cjs), [artwork](../artwork-test.cjs). Check scrolling, lazy loading and caching. |
| Network and external pages | [network](../network-test.cjs), [account](../account-test.cjs), [popup](../popup-test.cjs), [artwork-live](../artwork-live-test.cjs). These depend on external services and network settings. |

[qa-no-art.cjs](../qa-no-art.cjs) mocks some SoundCloud requests. Other requests can still reach the network. [test.cjs](../test.cjs) runs the build in `app`, [packaged.cjs](../packaged.cjs) tests the EXE and [restore.cjs](../restore.cjs) uses the latest `qa<number>` profile. Run the restore check right after the matching test. Test folders, screenshots and WAV files may stay next to the repository.

## Windows packaging

For a build you have permission to distribute, start with a clean workspace. [pack.mjs](../pack.mjs) copies the runtime over `../bundle0120`. Old files in that folder can end up in the installer. Check that `app` contains only the current build.

```powershell
npm.cmd run build
node pack.mjs
Get-Content .\app\package.json
(Get-Item ..\bundle0120\CloudFlow.exe).VersionInfo.FileVersion
```

Install NSIS 3 and add `makensis.exe` to the current shell's PATH. [setup.nsi](../setup.nsi) looks for `bundle0120`, `app.ico` and `remove.nsh` next to the script. Run a copy of the script from the parent folder.

```powershell
New-Item -ItemType Directory -Force -Path ..\..\outputs | Out-Null
Copy-Item .\setup.nsi ..\setup.nsi
makensis.exe ..\setup.nsi
Get-FileHash ..\..\outputs\CloudFlow-1.2.0-Setup.exe -Algorithm SHA256
```

For a ZIP, use `tar.exe` on recent versions of Windows. The archive will contain the `bundle0120` folder.

```powershell
tar.exe -a -cf ..\..\outputs\CloudFlow-1.2.0-win-x64.zip -C .. bundle0120
Get-FileHash ..\..\outputs\CloudFlow-1.2.0-win-x64.zip -Algorithm SHA256
```

### Before a release

- Compare the versions in `package.json`, `package-lock.json`, `build.cjs`, both version entries in `pack.mjs`, `setup.nsi`, the Settings footer and the docs.
- Make a clean build. Check the extracted ZIP, EXE version and `app.asar`. Test installation, updates and removal in a separate profile. Check that user files and the database survive.
- Check `CloudFlow-LICENSE.txt`, `NOTICE.txt`, `LICENSE` and `LICENSES.chromium.html` in the package. The list of packages in `pack.mjs` controls which notices it collects. Compare it with the actual build after dependency changes.
- [PolyForm Noncommercial 1.0.0](../LICENSE) covers CloudFlow's own components. Third-party libraries, fonts and tools have their own licenses. If you change the package, review the terms for the builds of [yt-dlp](https://github.com/yt-dlp/yt-dlp#license) and [FFmpeg](https://ffmpeg.org/legal.html) you include.
- Report tests with fixtures and tests with live services separately. Get permission before publishing profiles, other people's music, secrets or material from the private repository.
