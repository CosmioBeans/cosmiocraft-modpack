# Notes for coding agents

Read [CONTRIBUTING.md](CONTRIBUTING.md) first: its rules for `pack/mods.json`, quests, keys and scripts apply to
every change. In short:

- `pack/` is the source of truth. Scripts never carry their own mod lists; generated files (`docs/keys.md`,
  `docs/mods.md`, everything in `dist/`) are rebuilt with the tools, never edited by hand.
- Pin exact files (version id, URL, SHA-512, size from the source's API). Never commit jars or other downloads.
- Mod status changes (`proposed` to `included` or `rejected`) are the maintainer's decision.
- Every content mod gets quests and every key a place in the layout, in the same change that adds the mod.
- `client/` and `server/update.ps1`: Windows PowerShell 5.1, ASCII only. `server/*.sh`: bash 3.2, GNU and BSD tools.
- Never rename a released chapter or quest key: players' quest progress is stored by ids made from those keys.
- Before finishing, run `tools/build-quests.py --check`, `tools/make-docs.py --check`, and, when mods or quests
  changed, `tools/check-mods.py` and `tools/check-quests.py`.

Machine-specific notes (how a particular server is run, where it lives) go in `AGENTS.local.md`, which git ignores.
