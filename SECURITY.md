# Security

## Reporting a vulnerability

Vulnerabilities are reported privately, through GitHub's private vulnerability reporting: the repository's
**Security** tab, then **Report a vulnerability**
([direct link](https://github.com/CosmioBeans/cosmiocraft-modpack/security/advisories/new)). Not as a public issue.

A report names:

- what is affected: the CosmioCraft app, the server's install, update or uninstall scripts, the server dashboard and
  updater, one of the pack's own two mods, or the release tools;
- the version (the app's sidebar shows the app's and the pack's; `update.sh --check` shows a server's);
- the steps that show the problem, and what an attacker gains.

The report stays private until a release with the fix is out.

## Scope

Fixes go into new releases, not into old ones: the newest pack release, app release and release of each of the
pack's own mods.

A problem in another author's mod goes to that mod's author. A report here still helps when the pack's settings or
pinned versions expose it, since the pack can change a setting, pin another version or leave the mod out.
