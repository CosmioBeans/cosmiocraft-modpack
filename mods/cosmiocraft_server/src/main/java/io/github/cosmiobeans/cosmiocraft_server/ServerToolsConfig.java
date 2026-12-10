package io.github.cosmiobeans.cosmiocraft_server;

import net.neoforged.neoforge.common.ModConfigSpec;

/**
 * Settings in {@code config/cosmiocraft_server-common.toml}. They are {@code COMMON} settings: NeoForge never sends
 * them to players, unlike {@code SERVER} settings.
 */
public final class ServerToolsConfig {
    public static final ModConfigSpec SPEC;
    public static final ModConfigSpec.BooleanValue LOG_OPTIONAL_MOD_EVENTS;

    static {
        ModConfigSpec.Builder builder = new ModConfigSpec.Builder();
        LOG_OPTIONAL_MOD_EVENTS = builder
                .comment("Writes a log line for each event received from optional mods (FTB Quests, Chunky).",
                        "For troubleshooting.")
                .define("logOptionalModEvents", false);
        SPEC = builder.build();
    }

    private ServerToolsConfig() {
    }
}
