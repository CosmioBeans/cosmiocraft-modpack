<!-- Made by tools/make-docs.py from pack/music.json. Edit that file and run the tool, not this page. -->

# Music

CosmioCraft has music of its own: 6 tracks, 34 minutes, by Stellardrone. Each is its artist's work, shared by the artist under the license named with it. The pack plays the artist's own file, converted to Ogg Vorbis (and to mono for the jukebox); nothing else is changed.

| Track | Artist | Album | Length | License |
|---|---|---|---:|---|
| [In Time](https://stellardrone.bandcamp.com/track/in-time) | Stellardrone | Light Years (2013) | 3:47 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Endeavour](https://stellardrone.bandcamp.com/track/endeavour) | Stellardrone | Echoes (2012) | 5:32 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Nightscape](https://stellardrone.bandcamp.com/track/nightscape) | Stellardrone | Echoes (2012) | 8:36 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Stardome](https://stellardrone.bandcamp.com/track/stardome) | Stellardrone | Echoes (2012) | 5:19 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Oumuamua](https://stellardrone.bandcamp.com/track/oumuamua) | Stellardrone | Kosmos (2026) | 5:29 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Rendezvous With Rama](https://stellardrone.bandcamp.com/track/rendezvous-with-rama) | Stellardrone | Between The Rings (2017) | 6:13 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

- **Nightscape**: The album's page says: Track "Nightscape" contains audio material from freesound.org.

## Where It Plays

- **The main menu and its screens** play only these tracks.
- **The Overworld** plays them in turn with the game's own songs: about every second song is one of them, with the game's pauses between songs.
- **Space**, the planets and orbits of Northstar, plays only these tracks. They have no music of their own.
- Every other dimension keeps its own music.

The main menu and the pause menu name the track and its artist for as long as it plays. In a world the music plays unannounced; with **Name the Track** on, a line above the hotbar names a track as it starts. The volume is the game's **Music** slider.

## Music Discs

Each track has a music disc for the jukebox. The discs lie in the chests of Northstar's bases on the Moon and Mars, and are among the rewards of the vaults in the Luna and Martian chambers.

## Settings

**Mods**, **CosmioCraft**, **Config** in the game, or `config/cosmiocraft-client.toml` in the game folder, section `music`:

| Setting | In the File | Default | What It Does |
|---|---|---|---|
| In the Menus | `menus` | `true` | The main menu and its screens play only the pack's music. |
| Share in the Overworld | `overworldShare` | `50` | Of 100 songs in the Overworld, how many are the pack's. `0`: none. |
| In Space | `space` | `true` | Northstar's planets and orbits play the pack's music. |
| Name the Track | `trackLine` | `false` | A line above the hotbar names a track as it starts in a world. Off, the music plays unannounced. |

## The Files

The music is a mod of its own without code, **CosmioCraft Music**, in players' games only: a file of sounds that [`tools/build-music.py`](../tools/build-music.py) makes from [`pack/music.json`](../pack/music.json) and the tracks downloaded from their pages. The repository holds the list, never the audio. Without that file the game plays its own music everywhere, and a disc plays in silence. [CONTRIBUTING.md](../CONTRIBUTING.md) has the rules for a new track.
