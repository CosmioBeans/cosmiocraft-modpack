package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** What the server got from its last update: cosmiocraft/state. Setting values are in ConfigEdit's form. */
record UpdateState(String version, String neoforge, List<String> mods, List<String> packFiles,
                   Map<String, String> settings) {
    static UpdateState read(Path file) throws IOException {
        if (!Files.isRegularFile(file)) return new UpdateState(null, null, List.of(), List.of(), Map.of());
        byte[] raw = Files.readAllBytes(file);
        String version = null;
        String neoforge = null;
        List<String> mods = new ArrayList<>();
        List<String> packs = new ArrayList<>();
        for (String l : new ConfigEdit.Lines(new String(raw, StandardCharsets.UTF_8)).lines) {
            if (l.startsWith("version=") && version == null) version = l.substring(8).strip();
            else if (l.startsWith("neoforge=") && neoforge == null) neoforge = l.substring(9).strip();
            else if (l.startsWith("mod=")) mods.add(l.substring(4));
            else if (l.startsWith("packfile=")) packs.add(l.substring(9));
        }
        Map<String, String> settings = new LinkedHashMap<>();
        for (String l : new ConfigEdit.Lines(new String(raw, StandardCharsets.ISO_8859_1)).lines) {
            if (!l.startsWith("setting=")) continue;
            int tab = l.indexOf('\t');
            if (tab > 8) settings.putIfAbsent(l.substring(8, tab), l.substring(tab + 1));
        }
        return new UpdateState(version, neoforge, mods, packs, settings);
    }
}
