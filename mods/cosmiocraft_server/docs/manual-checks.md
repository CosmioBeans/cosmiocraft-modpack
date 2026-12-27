# Manual Checks

The JUnit tests, the GameTests and the raw-protocol runs on the local test server cover most of the mod. These
checks need real players' games or a real server setup, so they are done by hand before a release that changes the
parts they cover.

Each check names what to do and what to see. Run them on a test server, never on the real one.

## With Real Games

1. **NeoForge refusal text, NeoForge client.** Join with a NeoForge game whose mods differ from the server's (one
   mod missing). The disconnect screen shows NeoForge's list of failing mods and, as the reason, this mod's text:
   the pack version, the mods by name and the line about the CosmioCraft app, in the game's language (try `es_ar`
   and `de_de`). The event file has a `refused` event with `reason` `channels`, the address and the channels.
2. **Refusal text, game without NeoForge.** Join with a game without NeoForge (Minecraft 1.21.1 from the official
   launcher). The screen shows this mod's text naming NeoForge, in the game's language. The event is `refused` with
   `reason` `no-neoforge`.
3. **Matching game.** Join with the full pack. Nothing is refused; `join` and, on leaving, `leave` events appear with
   the game's language and `account`.
4. **Ping.** Open the multiplayer list with the server in it: it shows the server as usual (description, players,
   version). The app reads the `cosmiocraft` object.
5. **Chat lines.** With two players in different languages: enter the Nether for the first time on a new world (one
   chat line for each player in their language), pass a Common Works threshold
   (`scoreboard players set #bridge cc_works 260`), and leave and rejoin after a first to see the "since the last
   session" line.
6. **Countdown titles.** Write control.json with `restartAt` 11 minutes ahead. Titles show at 10, 5 and 1 minutes,
   in each player's language, and the server keeps running at the time.
7. **Address alert.** Join as an operator. Log in with a second game under a name that has joined before, from
   another machine on the network. The operator gets one chat line in their language.

## Server Setups

8. **Online mode.** With `online-mode=true`, Microsoft accounts join normally, `account` is `microsoft`, and an
   offline game is refused with `reason` `unverified` or at encryption.
9. **EasyAuth.** With EasyAuth on an offline-mode server, registration and login work as before with the hold off
   and with the hold on. With the hold on, a whitelisted name from a new address is refused before EasyAuth asks for
   a password; after `/cosmiocraft approve <name>` (`approve <name> <address>` when the name was held from two
   addresses) the next login reaches EasyAuth's password prompt as usual.
   EasyAuth asks for the password after the join, so its kicks are not refusals: they write `join` and `leave`
   events and do not count toward the throttle. Such a join adds no address to addresses.json; a join whose player
   gives the password adds it within a second of the login.
10. **Proxy.** Behind a proxy (all players share one address), set `throttle = false` or list the proxy's address in
    `throttleExempt`, and check that refusals of one player never block the others.
11. **Save-off.** Run `save-off`, wait 30 s, and check that state.json's `time` stops changing while the event file
    keeps growing; after `save-on`, state.json is written again within 10 s.
12. **FTB Quests chapter.** Complete a whole chapter with a party. A `chapter` event names the party and its online
    members; the first party gets a chat line with the chapter title in each player's language (from the quest
    book's own translations, or English).
13. **Chunky with players.** Start a Chunky task (`chunky radius 500`, `chunky start`), join: the task pauses
    (`pregen-paused`). Leave: it continues (`pregen-continued`). Create `<server>/cosmiocraft/lock` and repeat:
    nothing is paused or continued while the file is there. Delete it: within a second the task is paused or
    continued as the players online ask for.
14. **Crash.** End the server process from the task manager. The next start's events have a `run-start` and no
    `run-stop` for the earlier run. A crash that writes a crash report gives `run-stop` with `clean` false and the
    report's name.
15. **The console's choices.** With the dashboard beside the server, type `game` on its Console page: the list
    above the prompt offers `gamemode` and `gamerule`. Tab takes the first and the next Tab the second; a space
    after `gamemode` offers the four game modes; `kick ` offers the selectors with their notes; `nope` shows
    "Unknown or incomplete command" in red; a rule that takes a number shows `[<value>]`. Escape closes the list,
    and the server log gets no line for any of it. With `mods/scripts/testserver.ps1 -Commands` the same questions
    go over RCON as `cosmiocraft choices game|`.
