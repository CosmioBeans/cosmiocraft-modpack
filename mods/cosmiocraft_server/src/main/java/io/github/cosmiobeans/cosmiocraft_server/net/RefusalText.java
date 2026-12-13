package io.github.cosmiobeans.cosmiocraft_server.net;

import io.github.cosmiobeans.cosmiocraft_server.Translations;
import java.util.List;

/**
 * The message a refused client reads, in its own language: the server's pack version, then what does not match,
 * then where the fix is. Plain text, because the refused client has none of this mod's files.
 */
public final class RefusalText {
    private RefusalText() {
    }

    /**
     * @param packVersion   the pack version from release.json, or null when unknown
     * @param vanillaClient true for a client without NeoForge
     * @param neoForge      the server's NeoForge version
     * @param mods          names of the mods whose channels failed, possibly empty
     */
    public static String compose(String language, String packVersion, boolean vanillaClient, String neoForge,
            List<String> mods) {
        String pack = packVersion == null
                ? Translations.text(language, "refusal.pack_unknown")
                : Translations.text(language, "refusal.pack", packVersion);
        String problem;
        if (vanillaClient) {
            problem = Translations.text(language, "refusal.vanilla", neoForge);
        } else if (mods.isEmpty()) {
            problem = Translations.text(language, "refusal.mods_unknown");
        } else {
            problem = Translations.text(language, "refusal.mods", String.join(", ", mods));
        }
        return pack + " " + problem + " " + Translations.text(language, "refusal.app");
    }
}
