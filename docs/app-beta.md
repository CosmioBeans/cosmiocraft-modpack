# Testing the CosmioCraft app (beta)

[Español](app-beta.es.md)

The **CosmioCraft app** is a Windows program that installs, updates, repairs and removes the pack. It replaces the
PowerShell menu described in the [players' guide](players.md). Version 0.1 is a beta: it should work, but you are
among the first to try it. Please tell us what goes wrong, and what is confusing (see
[When something goes wrong](#when-something-goes-wrong)).

## Before you start

- You need Windows 10 (version 1903 or later) or Windows 11. There's nothing else to install.
- **You don't need to uninstall anything.** If the PowerShell menu installed the pack, the app finds it and
  looks after it from then on. Your worlds, keys and settings stay as they are. The app's setup replaces the
  menu: same Start menu entry, same folder.
- Close Minecraft and your launcher. SKlauncher can keep running in the system tray (by the clock): right-click its
  icon and choose **Exit**.
- The first install downloads about 500 MB.

## 1. Download

Open the project's [releases page](https://github.com/CosmioBeans/cosmiocraft-modpack/releases). Find the newest
release called **CosmioCraft app 0.1.x**, marked *Pre-release*, and download **CosmioCraft-Setup.exe** from its
*Assets*. The release marked *Latest* is the pack itself. That's what the app downloads, not you.

The app isn't signed yet (that's planned), and few people have downloaded it so far. So your browser may warn you
before it keeps the file:

- **Microsoft Edge** may say the file *isn't commonly downloaded*. Point at the download and click
  **More actions (...)**, then **Keep**. In the next window click **Show more**, then **Keep anyway**.
- **Google Chrome** may say *Suspicious download blocked*. Open the downloads list (Ctrl+J) and choose
  **Download suspicious file** for CosmioCraft-Setup.exe. Where that button sits changes between Chrome
  versions.

Only do this for a file you got from the releases page above.

## 2. Install

1. Double-click **CosmioCraft-Setup.exe**.
2. Windows may show **Windows protected your PC**. Click **More info**. The window should say
   *App: CosmioCraft-Setup.exe* and *Publisher: Unknown publisher*. Then click **Run anyway**.
3. Setup never asks for an administrator password, because it installs only for your Windows account. **If you
   get a prompt asking whether to let the app make changes to your device, or asking for a password, click No**,
   and tell us: something isn't right.
4. Setup is in English or Spanish, matching Windows (with another language, it asks). Click **Install**, then
   **Finish**. Leave
   **Launch CosmioCraft** ticked.

The app goes into `%LOCALAPPDATA%\Programs\CosmioCraft`, and **CosmioCraft** appears in the Start menu.

**Smart App Control.** On some Windows 11 PCs a message about *Smart App Control* blocks the setup, with no
**Run anyway**. Microsoft offers no exception for a single app, only turning Smart App Control off for the whole
PC ([Microsoft's FAQ](https://support.microsoft.com/en-us/windows/smart-app-control-frequently-asked-questions-285ea03d-fa88-4d56-882e-6698afdb7003)).
Please don't turn it off for this beta. Tell us instead: the signed version of the app will fix this.

## 3. Antivirus programs (360 Total Security and others)

A new program that isn't signed yet sometimes gets flagged by an antivirus, even when it's clean. The app never
asks for administrator rights. It doesn't read other programs, and it downloads only from the sites listed in
[privacy.md](privacy.md), checking every file before using it.

If **360 Total Security** blocks or removes the setup or the app:

1. **Get the file back.** In 360, open **Virus Scan**, then the quarantine list (**View Quarantine** or
   **Quarantine**). Tick the CosmioCraft file and click **Restore**. If it offers to **add the file to the Trust
   List**, tick that too.
2. **Trust the app's folder.** Open the main menu (top right), then **Settings**, then **Trust List** on the left.
   Click **Add Directory** and pick the folder
   `C:\Users\<your Windows user name>\AppData\Local\Programs\CosmioCraft`. `AppData` is hidden: if you can't see it,
   type or paste the path. Click **OK**. Add only this folder, never your whole Downloads folder or drive.
3. **Tell us** which file 360 flagged and the threat name it showed (a screenshot is best). We report false
   alarms to the antivirus makers.

360 doesn't publish step-by-step help for this, so the names above come from other guides and may differ a little
in your version. Other antivirus programs have the same two steps: restore from quarantine, then an exclusion
for that one folder.

## 4. First start

The app opens on **Home** and checks for the newest pack version.

**If the pack is already installed** (by the PowerShell menu), Home says *Found the pack in ...*. *The app
looks after it from now on.* There's nothing more to do. If you played from more than one folder, it first asks
**Which folder do you play from?**. It may also say that things *left over from older installs were found*:
**Review** opens the **Clean up** page. Look at the list before you press
**Send ticked items to the Recycle Bin**. Everything goes to the Recycle Bin, so nothing is lost for good.

**If the pack isn't installed yet,** press **Install**. The app asks only what it must:

1. **Which launcher do you use?**
   - **Minecraft Launcher (Microsoft's own)**
   - **SKlauncher**
   - **Another launcher (Prism, CurseForge, Modrinth App, ATLauncher...)**

   Launchers the app found are marked *(found on this PC)*.
2. **Choose extras:** the optional mods (Iris Shaders, Distant Horizons, Sodium Extra). Iris and Distant Horizons
   need a good graphics card and more memory. You can change this later on the **Extras** page.
3. Only if the folder already has mods from somewhere else: **Mods already in this folder**. **Move them** puts
   them in a backup folder; mods from another pack usually crash the game.
4. Only if your PC has no Java 21: **Java is needed**. **Download** gets Java 21 (about 45 MB) for the app's own
   use. It doesn't change any other program.

Then it downloads the mods, installs NeoForge, adds a **CosmioCraft** installation to your launcher with its own
game folder (`%APPDATA%\.minecraft\instances\CosmioCraft`), and sets the pack's keys and settings. To play, open
your launcher and start **CosmioCraft**. The first start of the game takes a few minutes.

### SKlauncher

- Close SKlauncher completely before you press Install, Update or Repair, including from the system tray. It
  reads its list of installations only when it starts, and can drop a new one when it saves. The app checks and
  tells you if SKlauncher is still running.
- **SKlauncher 3.2** (the usual version): after the install, open SKlauncher and pick **CosmioCraft** in the
  sidebar.
- **SKlauncher 4 (beta)** keeps its own instances, and its import *copies* them, so the app's updates wouldn't
  reach the copy. With SKlauncher 4, first create a NeoForge instance in SKlauncher with the Minecraft and
  NeoForge versions the app shows, and start it once. Then choose **Another launcher** in the app and pick that
  instance's folder (under `%APPDATA%\.sklauncher\instances`). We haven't tested this yet: please tell us how it
  goes.

### Another launcher

First create an instance in that launcher with the Minecraft and NeoForge versions the app shows, start it once,
and close it. Then choose **Another launcher** and pick the instance's game folder: the one that has (or will
have) the `mods` folder. The app lists the instances it found. Set the instance's memory in that launcher.

## 5. The pages

| Page | What it's for |
|---|---|
| **Home** | The installed and newest versions, and one button that does what's needed: **Install**, **Update to ...**, **Repair** or **Check again** |
| **Extras** | Turn the optional mods on or off, then **Apply** |
| **Controls** | The pack's key layout, keys used by more than one action, and **Reset all keys to the pack's layout** |
| **Memory** | How much memory the game may use (Minecraft Launcher and SKlauncher). More isn't faster |
| **Check and repair** | **Check files** compares every pack file with the release, and **Repair** downloads only what's missing or damaged. **Clean reinstall** is for an install Repair can't fix: the game folder is renamed, nothing is deleted, and your worlds and settings are copied back |
| **Clean up** | Finds what older ways of installing left behind. Ticked items go to the Recycle Bin |
| **Uninstall** | Takes the pack off this PC (see [Uninstalling](#uninstalling)) |
| **Settings** | Language, the launcher and folder the pack is in, and **Open the logs folder** |
| **About** | The app's version, what's new, and the project page |

The **Details** button in the bottom right corner opens a pane that shows everything the app does, as it does it.

## Updating

Open **CosmioCraft** from the Start menu. When a new pack version is out, Home says so and the button reads
**Update to ...**. Only changed mods are downloaded. Replaced mods go to `backups\mods-<date>` in the game folder.
Mods you added yourself stay where they are.

Version 0.1 of the app doesn't update itself yet. If a pack version needs a newer app, Home says so and offers
**Open the download page**. Run the new setup over the old one; your settings are kept.

## When something goes wrong

Please send us:

1. **What you did and what happened.** If the app showed **Something went wrong**, press **Copy details** and
   paste them into your message. A screenshot helps too.
2. **The app's log.** **Settings**, then **Open the logs folder** (`%LOCALAPPDATA%\CosmioCraft\logs`). Send the
   newest file. The logs never contain passwords, sign-in tokens or account IDs, but folder paths in them may show
   your Windows user name.
3. Your Windows version, your launcher, and your antivirus.

If the **game** crashes, also send `logs\latest.log` and the newest file in `crash-reports` from the game folder.
**Open the game folder** on Home takes you there.

Report through the project's [issues page](https://github.com/CosmioBeans/cosmiocraft-modpack/issues), or to
whoever sent you here.

## Uninstalling

- **The pack:** in the app, open **Uninstall**. Pick what to remove: the CosmioCraft installation from the launcher,
  and the game folder (to the Recycle Bin, after moving your worlds, screenshots and settings to
  `Documents\CosmioCraft (kept)` if you want). With another launcher, it takes out only the pack's mods; your own
  mods stay. Minecraft, your other installations and NeoForge aren't touched.
- **The app:** Windows Settings, **Apps**, **Installed apps**, then **...** next to CosmioCraft, then
  **Uninstall** (on Windows 10: **Apps & features**, click CosmioCraft, **Uninstall**). The **Open Installed apps** button on the Uninstall page goes straight there. This removes the
  app and its own files in `%LOCALAPPDATA%\CosmioCraft` (settings, downloads, logs, its Java), but not the pack.
  To remove both, uninstall the pack first.
