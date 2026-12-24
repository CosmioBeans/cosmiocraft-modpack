package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.Arrays;

/**
 * The files that start the server: start.sh, or start.bat with cosmiocraft\\java-path.bat, which put an update that
 * waits in before the game starts, and cosmiocraft/java.txt, the Java the game starts with.
 */
final class UpdateStartFiles extends UpdatePart {
    UpdateStartFiles(Update run) {
        super(run);
    }

    /** start.sh, which starts a server without a system service (the server folder has update.sh from install.sh). */
    static String startScript(String name) {
        return "#!/bin/sh\n"
            + "# Starts this " + name + " server in this terminal; typing stop stops it. An update that update.sh downloaded while the\n"
            + "# server was running goes in first. Settings: cosmiocraft/settings.conf\n"
            + "{\n"
            + "  here=$(cd \"$(dirname \"$0\")\" && pwd -P) || exit 1\n"
            + "  if [ -f \"$here/cosmiocraft/pending/ready\" ]; then\n"
            + "    bash \"$here/cosmiocraft/pending/" + name + "/server/update.sh\" --server-dir \"$here\" --at-start\n"
            + "  fi\n"
            + "  # run.sh starts the game with the first java on PATH: the one the updater checked goes first.\n"
            + "  java=$(cat \"$here/cosmiocraft/java.txt\" 2>/dev/null) && [ -x \"$java\" ] && PATH=\"${java%/*}:$PATH\" && export PATH\n"
            + "  cd \"$here\" && exec ./run.sh \"$@\"\n"
            + "  exit 1\n"
            + "}\n";
    }

    /**
     * start.bat, which starts the server in its own window and first puts in an update that waits for that start. One
     * block, which cmd.exe reads whole before it runs it: the update at start can rewrite the file while it runs.
     */
    static String startBat(String name) {
        return String.join("\r\n",
            "@echo off",
            "rem Starts this " + name + " server in this window; typing stop in it stops the server. An update that update.bat",
            "rem downloaded while the server was running goes in first. Settings: cosmiocraft\\settings.conf",
            "(",
            "  title " + name + " server",
            "  if exist \"%~dp0cosmiocraft\\pending\\ready\" (",
            "    title " + name + " server ^(updater^)",
            "    powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"%~dp0cosmiocraft\\pending\\" + name
                + "\\server\\update.ps1\" -ServerDir \"%~dp0.\" -AtStart",
            "    title " + name + " server",
            "  )",
            "  rem run.bat starts the game with the first java on PATH: java-path.bat puts the one the updater checked first.",
            "  if exist \"%~dp0cosmiocraft\\java-path.bat\" call \"%~dp0cosmiocraft\\java-path.bat\"",
            "  call \"%~dp0run.bat\" %*",
            "  exit /b",
            ")") + "\r\n";
    }

    /**
     * cosmiocraft\java-path.bat, which start.bat calls: it puts the Java in java.txt first on PATH. java.txt is UTF-8,
     * which cmd's for /f reads right only in code page 65001, and cmd takes up a new code page only between the lines
     * of a batch file, never inside start.bat's one block: so this is a file of its own, which switches to 65001 and
     * back. Where chcp's number can't be read, java.txt is read as it is.
     */
    static String javaPathBat() {
        return String.join("\r\n",
            "@echo off",
            "rem Puts the Java the updater checked (java.txt, UTF-8) first on PATH; start.bat calls this. Made by the updater.",
            "set \"COSMIOCRAFT_CP=0\"",
            "for /f \"tokens=2 delims=:.\" %%C in ('chcp') do set /a \"COSMIOCRAFT_CP=%%C\" >nul 2>nul",
            "if %COSMIOCRAFT_CP% GTR 0 chcp 65001 >nul",
            "if exist \"%~dp0java.txt\" for /f \"usebackq delims=\" %%J in (\"%~dp0java.txt\") do if exist \"%%~J\" set \"PATH=%%~dpJ;%PATH%\"",
            "if %COSMIOCRAFT_CP% GTR 0 chcp %COSMIOCRAFT_CP% >nul",
            "set \"COSMIOCRAFT_CP=\"") + "\r\n";
    }

    /** START_COMMAND as the installer writes it on Windows: start.bat in a window of its own. */
    static String windowsStartCommand(String name, Path server) {
        return "start \"" + name + " server\" /D \"" + server + "\" start.bat nogui";
    }

    /**
     * Writes start.sh or start.bat when it differs from this release's (on Windows, START_COMMAND moves to start.bat),
     * and cosmiocraft/java.txt: the Java this updater runs on, which update.sh and update.ps1 checked against the
     * server's minimum. Both start files put it first on PATH, since NeoForge's run.sh and run.bat start the first
     * java there, which may be an older one.
     */
    void write() throws IOException {
        String java = ProcessHandle.current().info().command().orElse(null);
        if (java != null) {
            Path file = tool.resolve("java.txt");
            byte[] text = (java + "\n").getBytes(StandardCharsets.UTF_8);
            if (!Files.isRegularFile(file) || !Arrays.equals(Files.readAllBytes(file), text)) FileReplace.write(file, text);
        }
        if (windows) {
            Path helper = tool.resolve("java-path.bat");
            String javaPath = javaPathBat();
            if (!Files.isRegularFile(helper) || !Files.readString(helper, StandardCharsets.UTF_8).equals(javaPath)) {
                FileReplace.write(helper, javaPath);
            }
            Path bat = server.resolve("start.bat");
            String text = startBat(release.name);
            boolean had = Files.isRegularFile(bat);
            if (!had || !Files.readString(bat, StandardCharsets.UTF_8).equals(text)) {
                FileReplace.write(bat, text);
                note(had ? "Updated start.bat." : "Made start.bat, which starts the server from now on (it puts a waiting update in first).");
            }
            // START_COMMAND as the installer of 1.2.1 and earlier wrote it (with run.bat) now runs start.bat.
            Path conf = tool.resolve("settings.conf");
            if (!Files.isRegularFile(conf)) return;
            String old = "start \"" + release.name + " server\" /D \"" + server + "\" run.bat nogui";
            ConfigEdit.Lines f = new ConfigEdit.Lines(Files.readString(conf, StandardCharsets.UTF_8));
            boolean changed = false;
            for (int i = 0; i < f.lines.size(); i++) {
                String l = f.lines.get(i).strip();
                if (l.startsWith("START_COMMAND=") && l.substring(14).strip().equals(old)) {
                    f.lines.set(i, "START_COMMAND=" + windowsStartCommand(release.name, server));
                    changed = true;
                }
            }
            if (changed) {
                FileReplace.write(conf, f.text());
                note("settings.conf: START_COMMAND now runs start.bat instead of run.bat.");
            }
            return;
        }
        if (control != null || !Files.isRegularFile(server.resolve("update.sh"))) return;
        Path sh = server.resolve("start.sh");
        String text = startScript(release.name);
        boolean had = Files.isRegularFile(sh);
        if (had && Files.readString(sh, StandardCharsets.UTF_8).equals(text)) return;
        Path next = server.resolve("start.sh.new");
        Files.writeString(next, text, StandardCharsets.UTF_8);
        try {
            Files.setPosixFilePermissions(next, PosixFilePermissions.fromString("rwxr-xr-x"));
        } catch (UnsupportedOperationException ignored) {
            // not a POSIX file system
        }
        Files.move(next, sh, StandardCopyOption.REPLACE_EXISTING);
        note(had ? "Updated start.sh." : "Made start.sh, which starts the server from now on (it puts a waiting update in first).");
    }
}
