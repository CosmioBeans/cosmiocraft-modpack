package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/**
 * Undoes the last update, or the install, from its backup folder ({@link UpdateBackup}). The server is stopped for
 * it, and stays stopped. A backup of an earlier update isn't used in its place: the files of the updates after it
 * would stay, mixed with the ones put back.
 */
final class UpdateRollback extends UpdatePart {
    private final UpdateServer game;

    UpdateRollback(Update run) {
        super(run);
        game = new UpdateServer(run);
    }

    int rollback() throws Update.Stop, IOException {
        UpdateBackup bk = UpdateBackup.undoable(settings.backups(), server);
        if (bk == null) throw new Update.Stop("there is no update to undo in " + settings.backups() + ".");
        String fromVersion = orQuestion(bk.field("from"));
        String toVersion = orQuestion(bk.field("to"));
        boolean wasInstall = fromVersion.equals("none");
        // A backup of an earlier update undoes nothing (UpdateBackup.isOf).
        String installed = UpdateState.read(tool.resolve("state")).version();
        if (!bk.isOf(installed)) {
            throw new Update.Stop("the newest backup (" + bk.dir + ") is of the "
                + (wasInstall ? "install of " + release.name + " " + toVersion : "update from " + fromVersion + " to " + toVersion)
                + ", and the server has\n   " + release.name + " " + installed + ": there is no backup of the update to " + installed
                + ", so it can't be undone. Nothing was changed.\n   "
                + (windows ? "update.bat " : "An update with ") + versionOption(toVersion) + " goes back to " + toVersion + ".");
        }
        String question;
        if (wasInstall) {
            step("Undoing the install of " + release.name + " " + toVersion + " (" + bk.dir + ")");
            note("This takes out what the install put in: the pack's mods, NeoForge's start files, the quest book and the");
            note("pack's settings. The world, server.properties and mods added by hand stay.");
            question = "Take out what the install put in?";
        } else {
            step("Undoing the update from " + fromVersion + " to " + toVersion + " (" + bk.dir + ")");
            question = "Put the server's files back as they were before that update?";
        }
        String waiting = game.pendingVersion();
        if (waiting != null) {
            note("The downloaded update to " + release.name + " " + waiting + ", which waits for the server's next start, is dropped as well.");
        }
        if (!yes && !ask(question, true)) throw new Update.Stop("nothing was changed.");
        // The files can't change under a running server, so it is stopped, and left stopped.
        boolean running = outside.serverRunning(server);
        if (running) game.stopServer();
        else if (control != null) quietly(() -> game.serverCommand("stop"));   // one waiting to restart after a crash
        game.clearPending();
        bk.restore(server, this::warn);
        if (wasInstall) {
            note("Done: what the install put in is taken out. " + (windows ? "update.bat" : "./update.sh") + " puts the pack back in.");
        } else {
            note("Done: the server has " + fromVersion + "'s files again.");
        }
        for (String w : List.of("world.tar.gz", "world.zip")) {
            Path world = bk.dir.resolve(w);
            if (Files.isRegularFile(world)) {
                note("The world as it was before is in " + world + " (not put back: the dashboard's World page restores it,");
                note("or stop the server, rename the world folder, and unpack this in the server folder).");
            }
        }
        if (!wasInstall && (running || control != null)) note("The server stays stopped. " + startHint() + " starts it again.");
        return 0;
    }

    private static String orQuestion(String s) {
        return s == null || s.isEmpty() ? "?" : s;
    }
}
