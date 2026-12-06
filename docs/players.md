# Players' guide

The **CosmioCraft app** installs CosmioCraft on Windows, keeps it up to date, and repairs or removes it. It never
asks for a password, downloads only from the sites listed in [privacy.md](privacy.md), and checks every file against
its checksum before the file goes into your game. The app is in English and Spanish.

## What you need

- Windows 10 (version 1903 or later) or Windows 11. There's nothing else to install.
- Minecraft: Java Edition, and a launcher: the Minecraft Launcher, SKlauncher, or another one such as Prism Launcher.
- At least 8 GB of memory (16 GB is better), and about 500 MB of downloads for the first install.

## Installing the app

1. Open the [releases page](https://github.com/CosmioBeans/cosmiocraft-modpack/releases), find the newest release
   called **CosmioCraft app**, and download **CosmioCraft-Setup.exe** from its *Assets*. The releases called just
   **CosmioCraft** are the pack itself: the app downloads those for you.
2. Double-click **CosmioCraft-Setup.exe**. If Windows shows **Windows protected your PC**, click **More info**. The
   window should say *App: CosmioCraft-Setup.exe* and *Publisher: Unknown publisher*. Then click **Run anyway**.
3. Setup is in English or Spanish, matching Windows (with any other language, it asks which one you want). Click
   **Install**, then **Finish**, with **Launch CosmioCraft** ticked.

The app goes into `%LOCALAPPDATA%\Programs\CosmioCraft`, and **CosmioCraft** appears in the Start menu. Setup installs
only for your Windows account, so it never needs an administrator password. If a prompt asks whether to let the app
make changes to your device, or asks for a password, click **No** and report it (see
[Reporting a problem](#reporting-a-problem)).

### Browser warnings

The app isn't signed, and few people download it, so your browser may warn you before it keeps the file:

- **Microsoft Edge** may say the file *isn't commonly downloaded*. Point at the download, click **More actions
  (...)**, then **Keep**. In the next window, click **Show more**, then **Keep anyway**.
- **Google Chrome** may say *Suspicious download blocked*. Open the downloads list (Ctrl+J) and choose **Download
  suspicious file** for CosmioCraft-Setup.exe. Where that button sits changes between Chrome versions.

Only do this for a file you got from the releases page above.

### Smart App Control

On some Windows 11 PCs, *Smart App Control* blocks the setup and offers no **Run anyway**. Windows has no exception
for a single app, only turning Smart App Control off for the whole PC
([Microsoft's FAQ](https://support.microsoft.com/en-us/windows/smart-app-control-frequently-asked-questions-285ea03d-fa88-4d56-882e-6698afdb7003)).
Don't turn it off for CosmioCraft: report it instead.

### Antivirus programs

An antivirus can flag a new program that isn't signed, even a clean one. The app never asks for administrator
rights, never reads other programs, and downloads only from the sites in [privacy.md](privacy.md), checking every
file before using it.

If **360 Total Security** blocks or removes the setup or the app:

1. **Get the file back.** In 360, open **Virus Scan**, then the quarantine list (**View Quarantine** or
   **Quarantine**). Tick the CosmioCraft file and click **Restore**. If it offers to **add the file to the Trust
   List**, tick that too.
2. **Trust the app's folder.** Open the main menu (top right), then **Settings**, then **Trust List** on the left.
   Click **Add Directory** and pick `C:\Users\<your Windows user name>\AppData\Local\Programs\CosmioCraft`.
   `AppData` is hidden: if you can't see it, type or paste the path. Click **OK**. Add only this folder, never your
   whole Downloads folder or drive.
3. **Report it,** with the file 360 flagged and the threat name it showed (a screenshot is best).

The button names can differ a little between versions of 360. Other antivirus programs work the same way: restore
the file from quarantine, then add an exclusion for that one folder.

## Installing the pack

The app opens on **Home** and checks for the newest pack version. Close Minecraft and your launcher before you
install, update or repair: the app checks, and tells you what is still open.

**If CosmioCraft is already on this PC,** Home says *Found the pack in ...*, and the app looks after it from then
on, with its keys, extras and settings. If the pack is in more than one folder, the app first asks **Which folder do
you play from?**. When Home says that things *left over from older installs were found*, **Review** opens the
**Clean up** page.

**Otherwise, press Install.** The app asks only what it needs to:

1. **Which launcher do you use?**
   - **Minecraft Launcher (Microsoft's own)**
   - **SKlauncher**
   - **Another launcher (Prism, CurseForge, Modrinth App, ATLauncher...)**

   Launchers the app finds are marked *(found on this PC)*.
2. **Choose extras:** the optional mods, Iris Shaders, Distant Horizons and Sodium Extra. Iris and Distant Horizons
   need a good graphics card and more memory. The **Extras** page changes this later.
3. Only when the folder already has mods from somewhere else: **Mods already in this folder**. **Move them** puts
   them in a backup folder; mods from another pack usually crash the game.
4. Only when your PC has no Java 21: **Java is needed**. **Download** gets Java 21 (about 45 MB) for the app's own
   use. It doesn't change any other program.

Then the app downloads the mods, installs NeoForge, adds a **CosmioCraft** installation to your launcher with its own
game folder (`%APPDATA%\.minecraft\instances\CosmioCraft`), and sets the pack's keys and settings. Your other
installations and worlds aren't touched. To play, open your launcher and start **CosmioCraft**. The first start of
the game takes a few minutes.

### SKlauncher

- Close SKlauncher completely before you press **Install**, **Update** or **Repair**, including from the system
  tray by the clock: right-click its icon and choose **Exit**. SKlauncher reads its list of installations only when
  it starts, and can drop a new one when it saves.
- **SKlauncher 3.2:** after the install, open SKlauncher and pick **CosmioCraft** in the sidebar.
- **SKlauncher 4** keeps its own instances, and its import *copies* them, so updates wouldn't reach the copy. Create a
  NeoForge instance in SKlauncher with the Minecraft and NeoForge versions the app shows, and start it once. Then
  choose **Another launcher** in the app and pick that instance's folder (under `%APPDATA%\.sklauncher\instances`).

### Another launcher

Create an instance in that launcher with the Minecraft and NeoForge versions the app shows, start it once, and close
it. Then choose **Another launcher** and pick the instance's game folder: the one that has (or will have) the `mods`
folder. The app lists the instances it finds. Set the instance's memory in that launcher.

### macOS and Linux

The app runs only on Windows. On macOS or Linux, set the pack up by hand: create a NeoForge instance in a launcher
such as Prism Launcher, with the Minecraft and NeoForge versions in [mods.md](mods.md), and add every mod listed there
for both sides and for players, at exactly those versions.

## The app's pages

| Page | What it's for |
|---|---|
| **Home** | The installed and newest versions, and one button that does what's needed: **Install**, **Update to ...**, **Repair** or **Check again**. **Open the game folder** opens the game folder |
| **Extras** | Turns the optional mods on or off, then **Apply** |
| **Controls** | The pack's key layout, keys used by more than one action, and **Reset all keys to the pack's layout** |
| **Memory** | How much memory the game may use (Minecraft Launcher and SKlauncher). More isn't faster: leave the rest for Windows |
| **Check and repair** | **Check files** compares every pack file with the release, and **Repair** downloads only what's missing or damaged. **Clean reinstall** is for an install Repair can't fix: the game folder is renamed, nothing is deleted, and your worlds and settings are copied back |
| **Clean up** | Finds files that earlier installs left behind: downloaded releases, helper scripts, temporary files, an extra NeoForge installation in the launcher, and other game folders. Ticked items go to the Recycle Bin |
| **Uninstall** | Takes the pack off this PC (see [Uninstalling](#uninstalling)) |
| **Settings** | The language, the launcher and folder the pack is in, and **Open the logs folder** |
| **About** | The app's version, what's new, and the project page |

The **Details** button in the bottom right corner opens a pane that shows everything the app does, as it does it.

## Updating

Open **CosmioCraft** from the Start menu. When a new pack version is out, Home says so and the button reads
**Update to ...**. Only changed mods are downloaded. Replaced mods go to `backups\mods-<date>` in the game folder, not
the Recycle Bin. Mods you added yourself stay where they are.

The app doesn't update itself. When a pack version needs a newer app, Home says so and offers **Open the download
page**: download the new setup and run it over the old one. Your settings stay.

## Keys and settings

The pack gives every mod's keys a layout where nothing clashes: push-to-talk Z, ping X, voice chat menu V, world map
M, backpack B, quest book Alt+J, and rarer actions on Alt + a key. The full list is in [keys.md](keys.md).

Each install or update sets the pack's keys again, but a key you changed in game stays the way you set it, until you
press **Reset all keys to the pack's layout** on the **Controls** page. The same goes for the few settings the pack
sets in mods' config files: for example, Jade's tooltip hides while an advancement plaque is on screen, so the two
don't overlap. The app copies every file it changes in your game folder to its `backups` folder first.

## On a server

- **Logging in.** Players with a Microsoft account are logged in automatically. A server can also let in players
  without one (EasyAuth): the first time, such a player types `/register <password> <password>`, and after that
  `/login <password>` when they join. The password is for that server only; choose one you don't use anywhere else.
- **Skins.** A player without an account can pick a skin with `/skin set web classic "<image URL>"` (or `slim`), or
  `/skin set mojang <name>` to copy a player's skin.
- **Parties.** Party members share quest progress and land claims. Make a party with the **My Team** button in the
  inventory (or `/ftbteams party create <name>`), then invite friends from there (or
  `/ftbteams party invite <player>`).

## When something goes wrong

- **The game crashes or won't start.** If you added mods yourself, take them out of the game folder's `mods` folder
  first. Then use **Check files** and **Repair** on the **Check and repair** page. If the game still crashes, report
  it with the game's logs (below).
- **The server says your mods don't match.** Open **CosmioCraft**. If Home offers **Update to ...**, press it: your
  pack version must match the server's.
- **An install, update or repair stops.** Close Minecraft and the launcher, then press the button on Home again. The
  app checks every file first and changes nothing in your game until all the downloads are in.
- **Low frame rate.** Turn shaders off with K, or turn Iris and Distant Horizons off on the **Extras** page, and give
  the game the memory the **Memory** page suggests.

### Reporting a problem

Report through the project's [issues page](https://github.com/CosmioBeans/cosmiocraft-modpack/issues), or to your
server's owner, with:

1. **What you did and what happened.** If the app showed **Something went wrong**, press **Copy details** and paste
   them into your message. A screenshot helps too.
2. **The app's log.** **Settings**, then **Open the logs folder** (`%LOCALAPPDATA%\CosmioCraft\logs`). Send the
   newest file. The logs never contain passwords, sign-in tokens or account IDs, but folder paths in them can show
   your Windows user name.
3. **For a game crash,** `logs\latest.log` and the newest file in `crash-reports`, from the game folder. **Open the
   game folder** on Home takes you there.
4. Your Windows version, your launcher, and your antivirus.

## Uninstalling

- **The pack:** in the app, open **Uninstall** and pick what to remove: the CosmioCraft installation from the
  launcher, and the game folder (to the Recycle Bin, after moving your worlds, screenshots and settings to
  `Documents\CosmioCraft (kept)` if you want). With another launcher, it takes out only the pack's mods; your own mods
  stay. Minecraft, your other installations and NeoForge aren't touched.
- **The app:** Windows Settings, **Apps**, **Installed apps**, then **...** next to CosmioCraft, then **Uninstall**
  (on Windows 10: **Apps & features**, click CosmioCraft, **Uninstall**). The **Open Installed apps** button on the
  app's **Uninstall** page goes straight there. This removes the app and its own files in `%LOCALAPPDATA%\CosmioCraft`
  (settings, downloads, logs, its Java), but not the pack. To remove both, uninstall the pack first.
