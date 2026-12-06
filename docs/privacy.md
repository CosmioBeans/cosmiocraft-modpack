# Privacy

This page is about the CosmioCraft app for Windows (`app/`).

The app collects nothing about you. It has no telemetry, no analytics and no account, and it never sends crash
reports. It talks to the internet only to download the pack and what the pack needs.

## What it connects to

| Site | Why |
|---|---|
| `api.github.com`, `github.com` | The pack's releases: which version is newest, the release files and their checksums |
| `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `github-releases.githubusercontent.com` | GitHub's download servers, which `github.com` sends release downloads to |
| `cdn.modrinth.com` | The mods |
| `maven.ftb.dev` | FTB Library, FTB Teams and FTB Quests, which aren't on Modrinth |
| `maven.neoforged.net` | The NeoForge installer |
| `api.adoptium.net` | Only on a PC with no Java 21: where to download Eclipse Temurin 21, which is itself downloaded from GitHub |

Every request:

- uses HTTPS;
- goes only to the sites above. The app refuses any other address, redirects included;
- names the app and its version (`CosmioCraft-App/0.1.0`), and nothing about you or your PC;
- carries no cookies and no login.

Like any download, these sites see your IP address. Their own privacy policies apply.

To add NeoForge to the game, the app runs NeoForge's own installer. That installer downloads Minecraft's and
NeoForge's libraries from Mojang's and NeoForge's servers. Your Minecraft launcher is a separate program with its own
privacy terms.

Web pages, such as a release page or this repository, open in your browser, and only when you click a link.

## What it keeps on your PC

- **`%LOCALAPPDATA%\CosmioCraft`:**
  - `settings.json`: your launcher, game folder, language and choices;
  - `cache`: the pack's data from each release, so the app works while GitHub can't be reached, and the NeoForge
    installer;
  - `logs`: one file per day, newest 10 kept;
  - `java`: the Java the app downloaded, if any.
- **In the game folder:**
  - `cosmiocraft-installer.json`: which files are the pack's, the optional mods you chose, and the keys and settings
    the pack set;
  - `backups`: copies of files the app changed.

The logs hide login tokens and account ids. They do show folder paths, and a path can contain your Windows user
name. The logs stay on your PC unless you send them to someone yourself.

## Removing it

- Uninstalling the app (Windows Settings, Apps) removes the app and `%LOCALAPPDATA%\CosmioCraft`.
- The app's **Uninstall** page removes the pack from your game. You choose what happens to your worlds and settings.
