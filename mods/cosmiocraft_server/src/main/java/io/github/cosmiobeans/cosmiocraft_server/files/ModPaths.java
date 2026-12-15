package io.github.cosmiobeans.cosmiocraft_server.files;

import java.nio.file.Path;

/**
 * Where the mod's files live. The server folder holds the files about the server
 * ({@code <server>/cosmiocraft/server-mod/}); the world folder holds the records that belong to the world
 * ({@code <world>/cosmiocraft/}), so they travel with its backups.
 */
public record ModPaths(Path server) {
    public Path folder() {
        return server.resolve("cosmiocraft").resolve("server-mod");
    }

    public Path state() {
        return folder().resolve("state.json");
    }

    /** Every game rule with its value and its default. */
    public Path rules() {
        return folder().resolve("rules.json");
    }

    public Path control() {
        return folder().resolve("control.json");
    }

    public Path addresses() {
        return folder().resolve("addresses.json");
    }

    /** The /cosmiocraft commands this mod passes to the server dashboard, one file each. */
    public Path requests() {
        return folder().resolve("requests");
    }

    /** The server dashboard's own folder, where it answers the requests and says that it runs. */
    public Path dashboard() {
        return server.resolve("cosmiocraft").resolve("dashboard");
    }

    /** The pack release the server runs, written by the pack's updaters. */
    public Path release() {
        return server.resolve("cosmiocraft").resolve("release").resolve("pack").resolve("release.json");
    }

    /** The folder the pack's updater holds while it works. */
    public Path updateLock() {
        return server.resolve("cosmiocraft").resolve("lock");
    }

    public Path crashReports() {
        return server.resolve("crash-reports");
    }

    public static Path worldRecords(Path world) {
        return world.resolve("cosmiocraft");
    }
}
