# Contributing

Suggestions and fixes are welcome: open an [issue](https://github.com/cosmiobeans/cosmiocraft-modpack/issues) to
suggest a mod or report a problem, or a pull request for a fix. What goes into the pack is up to the maintainer.

## Setting up

You need Python 3.11 or newer and Git. The tools use only Python's standard library.

```sh
tools/check-mods.py          # reads every mod jar's own metadata: conflicts, missing or wrong-version dependencies
tools/check-quests.py        # checks every id in the quest book against the jars, and that every mod is covered
tools/build-quests.py --check
tools/make-docs.py           # regenerates docs/keys.md and docs/mods.md
tools/build-release.py dev   # builds a test release in dist/
```

The first run of `check-mods.py` and `check-quests.py` downloads every jar (about 600 MB) into `downloads/`, which
git ignores; later runs reuse it.

## Adding or changing a mod

Every mod is an entry in [`pack/mods.json`](pack/mods.json):

| Field | Meaning |
|---|---|
| `name`, `slug`, `page` | The mod's name, its Modrinth slug (or another unique id), and its page |
| `source`, `project_id`, `version_id`, `version` | Where the exact file comes from |
| `filename`, `url`, `sha512`, `size` | The exact file. Players' games and servers download exactly this, and refuse anything whose SHA-512 doesn't match |
| `side` | `both` (the server and every player's game), `client` (players' games only) or `server` (the server only) |
| `status` | `included` (in the pack), `optional` (players choose it in the menu), `proposed` (suggested, not decided yet) or `rejected` (left out; the reason is in `notes`) |
| `requires` | Slugs of other entries it needs |
| `license`, `notes` | The mod's license, and anything worth knowing about it |

Rules:

1. **Minecraft 1.21.1 and NeoForge only.** The file must be a NeoForge build whose metadata accepts 1.21.1.
2. **Pin exact files.** Copy `version_id`, `filename`, `url`, `sha512` and `size` from the source's API; never write
   "latest" or edit a URL by hand.
3. **Modrinth first.** Mods come from Modrinth, whose links are permanent and checksummed. The one exception is FTB
   Library, FTB Teams and FTB Quests, which aren't on Modrinth: they come straight from FTB's own Maven
   (`maven.ftb.dev`), checked against the Maven's own SHA-512. Nothing is ever re-hosted. A new download site also
   needs adding to `$AllowedHosts` in `client/Common.ps1` and `MOD_HOSTS` in `tools/build-release.py`.
4. **Get `side` right.** Content mods (blocks, items, mobs, dimensions) are `both`: the server refuses players who
   don't have them.
5. **Every content mod gets quests,** in the same change. Libraries and mods with nothing to quest on go in
   `pack/quests/no-quests.toml` with the reason. See [docs/quests.md](docs/quests.md).
6. **Every key gets a place** in [`pack/keybinds.json`](pack/keybinds.json): no two in-game actions on the same key,
   or left unbound with the reason. Check the key names against a real `options.txt`.
7. **Keep rejected entries,** with the reason in `notes`, so the same mod isn't tried twice.

Then run the checks above until they pass, `tools/make-docs.py`, and test in a real game and on a server before a
release.

## Scripts

- `client/` runs on players' PCs, on Windows PowerShell 5.1: plain ASCII only (5.1 misreads other files), no
  PowerShell 7 syntax. It must never ask for or store a password, must check every download's hash, and must copy
  anything it changes in a player's game into the game folder's `backups` first.
- `server/*.sh` must run on bash 3.2 and on both GNU and BSD tools; `server/update.ps1` follows the client's rules.
  They must check every download, back up before replacing, and leave files the pack doesn't own alone.
- Line endings are fixed by `.gitattributes`: CRLF for `.ps1` and `.cmd`, LF for everything else.

## Releases

1. Add a `## [x.y.z] - YYYY-MM-DD` section at the top of [CHANGELOG.md](CHANGELOG.md).
2. Commit, then tag and push: `git tag vx.y.z && git push origin main vx.y.z`.
3. The release workflow runs every check, builds the zip, the tar.gz and `SHA256SUMS`, and publishes them as the
   GitHub release, with the changelog section as its notes.

Versions follow [Semantic Versioning](https://semver.org/) as it applies to a pack: a new major version for a change
that needs a new world (new world generation everywhere, a new Minecraft version), minor for added or removed mods
and quests, patch for fixes and updated mod versions.
