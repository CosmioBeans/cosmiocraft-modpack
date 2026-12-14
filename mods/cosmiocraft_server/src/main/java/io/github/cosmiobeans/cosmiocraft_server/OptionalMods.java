package io.github.cosmiobeans.cosmiocraft_server;

import java.util.List;
import net.neoforged.fml.ModList;

/**
 * Mod ids of the optional mods this mod can work with. Code that uses one of them lives in the {@code integration}
 * package and runs only after {@link #isLoaded} says the mod is there, so the server starts without them.
 */
public final class OptionalMods {
    public static final String FTB_QUESTS = "ftbquests";
    public static final String FTB_TEAMS = "ftbteams";
    public static final String CHUNKY = "chunky";

    private static final List<String> ALL = List.of(FTB_QUESTS, FTB_TEAMS, CHUNKY);

    private OptionalMods() {
    }

    public static boolean isLoaded(String modId) {
        return ModList.get().isLoaded(modId);
    }

    /** The optional mods that are installed, for the log. */
    public static List<String> present() {
        return ALL.stream().filter(OptionalMods::isLoaded).toList();
    }
}
