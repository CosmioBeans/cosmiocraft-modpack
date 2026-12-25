#!/usr/bin/env python3
"""Makes the pack's music file from pack/music.json, and keeps the mod's disc files in step with it.

The pack's music is other people's work under a free license (CC0 or CC BY). The repository holds no audio: it holds
the list, pack/music.json, with each track's page, license and the SHA-256 of the file downloaded from that page.
This tool checks the list, and from the downloaded files makes

    dist/cosmiocraft_music-<version>.jar

a mod without code that players' games load like any other: the tracks as Ogg Vorbis (in stereo for the game's
music, in mono for the jukebox, which places its sound in the world), the list of sounds, and the credits. Released
by hand as the pre-release cosmiocraft_music-<version> and pinned in pack/mods.json like the pack's own mods. The
CosmioCraft mod decides where the music plays (client/music/PackMusic.java) and has a disc for each track; this tool
writes the files of the mod that follow from the list (a jukebox song and an item model per track), and draws a
disc's picture in the list's two colors where the mod has none yet (delete a picture to have it drawn again; needs
Pillow).

    tools/build-music.py            write the mod's files, then make the music file (needs ffmpeg and the downloads)
    tools/build-music.py --check    only check the list and the mod's files (exit 1 on a fault); needs neither

The downloaded files are looked for in downloads/music/, under the names the list gives. A track is never edited:
it is converted, and played at the level the list asks for (its measured loudness against the level wanted, as the
volume of its entry in the list of sounds).
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
LIST = os.path.join(ROOT, "pack", "music.json")
SOURCES = os.path.join(ROOT, "downloads", "music")
OWN_MOD = "cosmiocraft"
OWN_RESOURCES = os.path.join(ROOT, "mods", OWN_MOD, "src", "main", "resources")
REPOSITORY = "https://github.com/CosmioBeans/cosmiocraft-modpack"

# The licenses a track may have: both let anyone share the file, also in a pack, and neither forbids a use.
LICENSES = {
    "CC0-1.0": ("CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
    "CC-BY-4.0": ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"),
}
# Where the CosmioCraft mod plays music; a track is in all three unless its "plays" names fewer.
PLACES = ("menu", "overworld", "space")
KEY = re.compile(r"[a-z][a-z0-9_]*")
SHA256 = re.compile(r"[0-9a-f]{64}")
COLOR = re.compile(r"#[0-9a-f]{6}")
# A disc's picture, 16 by 16: the widths of the rows of a 14-pixel circle, and of the label in its middle.
DISC_ROWS = (6, 10, 12, 12, 14, 14, 14, 14, 14, 14, 12, 12, 10, 6)
LABEL_ROWS = (4, 6, 6, 6, 6, 4)
# Ogg Vorbis quality: 4 is about 120 kbit/s in stereo, 3 about 70 kbit/s in mono.
MUSIC_QUALITY = "4"
DISC_QUALITY = "3"
PACK_FORMAT = 34  # resource packs of Minecraft 1.21.1
ZIP_TIME = (1980, 1, 1, 0, 0, 0)


def load():
    return json.loads(read(LIST))


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def faults(music):
    """What is wrong with the list itself, as sentences."""
    found = []
    for name, kind in (("id", str), ("name", str), ("version", str), ("music_loudness", (int, float)),
                       ("disc_loudness", (int, float)), ("tracks", list)):
        if not isinstance(music.get(name), kind):
            found.append(f"pack/music.json: \"{name}\" is missing or of the wrong kind")
    if found:
        return found
    if not KEY.fullmatch(music["id"]):
        found.append("pack/music.json: \"id\" is not a mod id")
    if not re.fullmatch(r"\d+\.\d+\.\d+", music["version"]):
        found.append("pack/music.json: \"version\" is not three numbers")
    if not music["tracks"]:
        found.append("pack/music.json: no track is listed")
    seen = set()
    for i, track in enumerate(music["tracks"]):
        where = f"pack/music.json, track {i + 1}"
        if not isinstance(track, dict):
            found.append(f"{where}: not an entry")
            continue
        key = track.get("key")
        if not isinstance(key, str) or not KEY.fullmatch(key):
            found.append(f"{where}: \"key\" must be lower-case letters, digits and underscores")
            continue
        where = f"pack/music.json, {key}"
        if key in seen:
            found.append(f"{where}: the key is listed twice")
        seen.add(key)
        for name in ("title", "artist", "album", "page", "license", "source", "sha256"):
            if not isinstance(track.get(name), str) or not track[name].strip():
                found.append(f"{where}: \"{name}\" is missing")
        for name in ("year", "size", "seconds"):
            if not isinstance(track.get(name), int) or isinstance(track.get(name), bool) or track[name] <= 0:
                found.append(f"{where}: \"{name}\" must be a whole number above zero")
        if not isinstance(track.get("loudness"), (int, float)) or isinstance(track.get("loudness"), bool):
            found.append(f"{where}: \"loudness\" must be a number (LUFS, as ffmpeg's ebur128 measures it)")
        if isinstance(track.get("license"), str) and track["license"] not in LICENSES:
            found.append(f"{where}: the license \"{track['license']}\" is not one a track may have "
                         f"({', '.join(sorted(LICENSES))})")
        if isinstance(track.get("page"), str) and not re.fullmatch(r"https://[^\s\"<>]+", track["page"]):
            found.append(f"{where}: \"page\" must be a plain https address")
        if isinstance(track.get("sha256"), str) and not SHA256.fullmatch(track["sha256"]):
            found.append(f"{where}: \"sha256\" must be 64 lower-case hex digits")
        if isinstance(track.get("source"), str) and (os.path.basename(track["source"]) != track["source"]):
            found.append(f"{where}: \"source\" is a file name, without a folder")
        plays = track.get("plays", list(PLACES))
        if not isinstance(plays, list) or not plays or any(p not in PLACES for p in plays):
            found.append(f"{where}: \"plays\" names places out of {', '.join(PLACES)}")
        disc = track.get("disc")
        if not isinstance(disc, list) or len(disc) != 2 or not all(
                isinstance(c, str) and COLOR.fullmatch(c) for c in disc):
            found.append(f"{where}: \"disc\" is two colors like #2fa3b8: the disc's label and its lit shade")
        if "notes" in track and not isinstance(track["notes"], str):
            found.append(f"{where}: \"notes\" is a text")
    return found


def volume(wanted, measured):
    """The share of full volume that brings a track from its measured loudness to the wanted one; never above 1."""
    return round(min(1.0, 10 ** ((wanted - measured) / 20)), 2)


def sound(music, track, kind):
    return f"{music['id']}:{kind}/{track['key']}"


def sounds_json(music):
    """The music file's list of sounds: one event per place, and one per disc."""
    events = {}
    for place in PLACES:
        events[f"music.{place}"] = {"sounds": [
            {"name": sound(music, t, "music"), "stream": True, "volume": volume(music["music_loudness"], t["loudness"])}
            for t in music["tracks"] if place in t.get("plays", PLACES)]}
    for t in music["tracks"]:
        events[f"disc.{t['key']}"] = {"sounds": [
            {"name": sound(music, t, "disc"), "stream": True, "volume": volume(music["disc_loudness"], t["loudness"])}]}
    return events


def tracks_json(music):
    """What the CosmioCraft mod shows when a track starts: title and artist by the sound's id."""
    return {"tracks": {sound(music, t, "music"): {"title": t["title"], "artist": t["artist"]}
                       for t in music["tracks"]}}


def credit_line(track):
    name, address = LICENSES[track["license"]]
    return f"\"{track['title']}\" by {track['artist']}, from the album {track['album']} ({track['year']}), {name}"


def credits(music):
    lines = [f"# {music['name']} {music['version']}", "",
             "The music of the CosmioCraft pack. Each track is its artist's work, shared under the license named",
             "with it. The files here are the artists' own files, converted to Ogg Vorbis (and to mono for the",
             "jukebox); nothing else was changed.", ""]
    for track in music["tracks"]:
        name, address = LICENSES[track["license"]]
        lines += [f"- {credit_line(track)}", f"  {track['page']}", f"  License: {name}, {address}"]
        if track.get("notes"):
            lines.append(f"  {track['notes']}")
    lines += ["", f"The list this file is made from: {REPOSITORY}/blob/main/pack/music.json", ""]
    return "\n".join(lines)


def mods_toml(music):
    artists = sorted({t["artist"] for t in music["tracks"]})
    licenses = " AND ".join(sorted({t["license"] for t in music["tracks"]}))
    listed = "; ".join(credit_line(t) for t in music["tracks"])
    return "\n".join([
        "# Made by tools/build-music.py of the CosmioCraft pack: a mod without code, only sounds.",
        'modLoader="lowcodefml"',
        'loaderVersion="[1,)"',
        f'license="{licenses}"',
        f'issueTrackerURL="{REPOSITORY}/issues"',
        "",
        "[[mods]]",
        f'modId="{music["id"]}"',
        f'version="{music["version"]}"',
        f'displayName="{music["name"]}"',
        f'authors="{", ".join(artists)}"',
        f'displayURL="{REPOSITORY}/blob/main/docs/music.md"',
        f"credits='''{listed}'''",
        "description='''The music of the CosmioCraft pack: tracks under a free license, played by the CosmioCraft "
        "mod in the menus, in the Overworld and in space, and by the pack's music discs. CREDITS.md in this file "
        "names each track, its artist, its page and its license.'''",
        "",
        f'[[dependencies.{music["id"]}]]',
        'modId="minecraft"',
        'type="required"',
        'versionRange="[1.21.1,1.22)"',
        'ordering="NONE"',
        'side="CLIENT"',
        ""])


def jukebox_song(music, track, number):
    return {"comparator_output": number, "description": {"translate": f"jukebox_song.{OWN_MOD}.{track['key']}"},
            "length_in_seconds": float(track["seconds"]), "sound_event": {"sound_id": f"{music['id']}:disc.{track['key']}"}}


def mod_files(music):
    """The files of the CosmioCraft mod that follow from the list, by their path under its resources."""
    files = {}
    for number, track in enumerate(music["tracks"], start=1):
        key = track["key"]
        files[f"data/{OWN_MOD}/jukebox_song/{key}.json"] = jukebox_song(music, track, min(number, 15))
        files[f"assets/{OWN_MOD}/models/item/music_disc_{key}.json"] = {
            "parent": "minecraft:item/template_music_disc", "textures": {"layer0": f"{OWN_MOD}:item/music_disc_{key}"}}
    return {path: json.dumps(value, indent=2) + "\n" for path, value in files.items()}


def mod_faults(music):
    """Where the CosmioCraft mod is out of step with the list."""
    found = []
    files = mod_files(music)
    for path, text in files.items():
        full = os.path.join(OWN_RESOURCES, path)
        if not os.path.exists(full) or read(full) != text:
            found.append(f"mods/{OWN_MOD}: {path} is out of date. Run tools/build-music.py.")
    songs = os.path.join(OWN_RESOURCES, "data", OWN_MOD, "jukebox_song")
    for name in sorted(os.listdir(songs)) if os.path.isdir(songs) else []:
        if f"data/{OWN_MOD}/jukebox_song/{name}" not in files:
            found.append(f"mods/{OWN_MOD}: data/{OWN_MOD}/jukebox_song/{name} has no track in pack/music.json")
    for track in music["tracks"]:
        key = track["key"]
        texture = f"assets/{OWN_MOD}/textures/item/music_disc_{key}.png"
        if not os.path.exists(os.path.join(OWN_RESOURCES, texture)):
            found.append(f"mods/{OWN_MOD}: {texture} is missing")
        for language in ("en_us", "es_es"):
            path = os.path.join(OWN_RESOURCES, "assets", OWN_MOD, "lang", language + ".json")
            texts = json.loads(read(path)) if os.path.exists(path) else {}
            for text in (f"item.{OWN_MOD}.music_disc_{key}", f"jukebox_song.{OWN_MOD}.{key}"):
                if text not in texts:
                    found.append(f"mods/{OWN_MOD}: lang/{language}.json has no \"{text}\"")
    return found


def disc_picture(label, shine):
    """A music disc as the game draws its own: dark vinyl lit from the upper left, a groove, a label and its hole."""
    from PIL import Image

    def color(text):
        return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5))

    def cells(widths, top):
        return {(x, top + row) for row, width in enumerate(widths) for x in range(8 - width // 2, 8 + width // 2)}

    def inside(group):
        return {(x, y) for x, y in group if {(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)} <= group}

    vinyl, light, dark, groove, hole = (40, 38, 47), (92, 90, 106), (22, 21, 28), (60, 58, 71), (18, 17, 23)
    body, middle = cells(DISC_ROWS, 1), cells(LABEL_ROWS, 5)
    inner = inside(body)
    grooved = inside(inner) - middle
    picture = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for x, y in body:
        lit = x + y - 15                      # below zero toward the upper left, where the light comes from
        if (x, y) not in inner:
            shade = light if lit < -3 else dark if lit > 3 else vinyl
        elif (x, y) in middle:
            shade = hole if x in (7, 8) and y in (7, 8) else color(shine) if lit < -2 else color(label)
        else:
            shade = groove if (x, y) in grooved and lit < -1 and (x + y) % 2 == 0 else vinyl
        picture.putpixel((x, y), shade + (255,))
    return picture


def draw_missing_discs(music):
    for track in music["tracks"]:
        rel = f"assets/{OWN_MOD}/textures/item/music_disc_{track['key']}.png"
        full = os.path.join(OWN_RESOURCES, rel)
        if os.path.exists(full):
            continue
        os.makedirs(os.path.dirname(full), exist_ok=True)
        disc_picture(*track["disc"]).save(full, optimize=True)
        print("drew", f"mods/{OWN_MOD}/src/main/resources/{rel}")


def write_mod_files(music):
    for path, text in mod_files(music).items():
        full = os.path.join(OWN_RESOURCES, path)
        if os.path.exists(full) and read(full) == text:
            continue
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        print("wrote", f"mods/{OWN_MOD}/src/main/resources/{path}")


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def source_faults(music):
    found = []
    for track in music["tracks"]:
        path = os.path.join(SOURCES, track["source"])
        if not os.path.exists(path):
            found.append(f"downloads/music/{track['source']} is missing: download it from {track['page']}")
        elif os.path.getsize(path) != track["size"] or sha256_of(path) != track["sha256"]:
            found.append(f"downloads/music/{track['source']} is not the file pack/music.json lists (size or SHA-256)")
    return found


def encode(ffmpeg, source, target, track, mono):
    name, address = LICENSES[track["license"]]
    tags = {"title": track["title"], "artist": track["artist"], "album": track["album"], "date": str(track["year"]),
            "license": address, "comment": f"Converted to Ogg Vorbis for the CosmioCraft pack from {track['page']}"}
    command = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", source, "-map", "0:a:0", "-map_metadata", "-1",
               "-vn", "-c:a", "libvorbis", "-q:a", DISC_QUALITY if mono else MUSIC_QUALITY, "-ac", "1" if mono else "2",
               "-fflags", "+bitexact", "-flags:a", "+bitexact", "-serial_offset", "1"]
    for tag, value in tags.items():
        command += ["-metadata", f"{tag}={value}"]
    subprocess.run(command + [target], check=True)


def add(archive, name, data, stored=False):
    info = zipfile.ZipInfo(name, ZIP_TIME)
    info.external_attr = 0o644 << 16
    info.compress_type = zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED
    archive.writestr(info, data)


def build(music):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        sys.exit("ffmpeg is not installed: it converts the downloaded tracks to Ogg Vorbis.")
    found = source_faults(music)
    if found:
        sys.exit("\n".join(found))
    out = os.path.join(ROOT, "dist", f"{music['id']}-{music['version']}.jar")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    text = lambda value: (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    with tempfile.TemporaryDirectory() as work, zipfile.ZipFile(out, "w") as archive:
        add(archive, "META-INF/neoforge.mods.toml", mods_toml(music).encode("utf-8"))
        add(archive, "pack.mcmeta", text({"pack": {"description": music["name"], "pack_format": PACK_FORMAT}}))
        add(archive, "CREDITS.md", credits(music).encode("utf-8"))
        add(archive, f"assets/{music['id']}/sounds.json", text(sounds_json(music)))
        add(archive, f"assets/{music['id']}/tracks.json", text(tracks_json(music)))
        for track in music["tracks"]:
            for kind, mono in (("music", False), ("disc", True)):
                target = os.path.join(work, f"{kind}-{track['key']}.ogg")
                encode(ffmpeg, os.path.join(SOURCES, track["source"]), target, track, mono)
                with open(target, "rb") as f:
                    data = f.read()
                add(archive, f"assets/{music['id']}/sounds/{kind}/{track['key']}.ogg", data, stored=True)
                print(f"  {kind}/{track['key']}.ogg  {len(data) / 1048576:.1f} MB")
    with open(out, "rb") as f:
        digest = hashlib.sha512(f.read()).hexdigest()
    print(f"made dist/{os.path.basename(out)}: {os.path.getsize(out)} bytes, SHA-512 {digest}")


def main():
    args = sys.argv[1:]
    if args not in ([], ["--check"]):
        sys.exit("usage: tools/build-music.py [--check]")
    music = load()
    found = faults(music)
    if found:
        sys.exit("\n".join(found))
    if args:
        found = mod_faults(music)
        if found:
            sys.exit("\n".join(found))
        print(f"music is in order: {len(music['tracks'])} tracks, {sum(t['seconds'] for t in music['tracks'])} seconds")
        return
    write_mod_files(music)
    draw_missing_discs(music)
    build(music)
    found = mod_faults(music)
    if found:
        sys.exit("\n".join(found))


if __name__ == "__main__":
    main()
