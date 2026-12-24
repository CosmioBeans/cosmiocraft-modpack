package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * What an apply changes, as a file for a program to read. The dashboard's Server page shows it before an update: it
 * runs the updater with {@link #ENV} naming a file, and the release that is applied writes the file, so the list is
 * that release's own. A file that goes in under the name of one already there is marked "replaces", and is not
 * among the removed ones.
 *
 * <pre>
 *   { "name": "CosmioCraft", "from": "1.6.4", "to": "1.6.5", "nothing": false,
 *     "mods":  { "keep": 148, "add": [{ "file": "a.jar", "name": "A", "size": 1234, "replaces": false }],
 *                "remove": ["b.jar"], "own": ["mine.jar"], "bytes": 1234 },
 *     "packs": { "keep": 1, "add": [], "remove": [], "bytes": 0 },
 *     "folders": ["config/ftbquests/quests"],
 *     "settings": [{ "name": "...", "file": "config/x.toml", "why": "..." }],
 *     "neoforge": "21.1.267" }
 * </pre>
 *
 * "from" is left out before the first update, and "neoforge" when NeoForge stays as it is.
 */
final class UpdateReport {
    /** The environment variable that names the file to write. */
    static final String ENV = "COSMIOCRAFT_REPORT";

    private UpdateReport() {}

    /** The report of a plan, with its members in the order of the example above. */
    static Map<String, Object> of(UpdateRelease release, String from, UpdatePlan.Plan p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", release.name);
        if (from != null && !from.isEmpty()) m.put("from", from);
        m.put("to", release.version);
        m.put("nothing", p.nothing());

        Map<String, Object> mods = new LinkedHashMap<>();
        Set<String> added = new HashSet<>();
        List<Object> add = new ArrayList<>();
        for (UpdateRelease.Mod mod : p.get) {
            added.add(mod.file());
            add.add(file(mod.file(), mod.name(), mod.size(), p.remove.contains(mod.file())));
        }
        mods.put("keep", p.keep);
        mods.put("add", add);
        mods.put("remove", p.remove.stream().filter(f -> !added.contains(f)).toList());
        mods.put("own", List.copyOf(p.theirs));
        mods.put("bytes", p.bytes);
        m.put("mods", mods);

        Map<String, Object> packs = new LinkedHashMap<>();
        Set<String> addedPacks = new HashSet<>();
        List<Object> addPacks = new ArrayList<>();
        for (UpdateRelease.PackFile f : p.getPacks) {
            addedPacks.add(f.path());
            addPacks.add(file(f.path(), f.name(), f.size(), p.removePacks.contains(f.path())));
        }
        packs.put("keep", p.packKeep);
        packs.put("add", addPacks);
        packs.put("remove", p.removePacks.stream().filter(f -> !addedPacks.contains(f)).toList());
        packs.put("bytes", p.packBytes);
        m.put("packs", packs);

        m.put("folders", List.copyOf(p.mirrors));
        List<Object> settings = new ArrayList<>();
        for (UpdateRelease.Setting s : p.settings) {
            Map<String, Object> one = new LinkedHashMap<>();
            one.put("name", ConfigEdit.shown(s.name()));
            one.put("file", ConfigEdit.shown(s.file()));
            one.put("why", ConfigEdit.shown(s.why()));
            settings.add(one);
        }
        m.put("settings", settings);
        if (p.neoforge) m.put("neoforge", release.neoforge);
        return m;
    }

    private static Map<String, Object> file(String file, String name, long size, boolean replaces) {
        Map<String, Object> one = new LinkedHashMap<>();
        one.put("file", file);
        one.put("name", name);
        one.put("size", size);
        one.put("replaces", replaces);
        return one;
    }

    static void write(Path file, UpdateRelease release, String from, UpdatePlan.Plan p) throws IOException {
        FileReplace.write(file, Json.write(of(release, from, p)));
    }
}
