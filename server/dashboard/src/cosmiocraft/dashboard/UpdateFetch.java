package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gets the release to apply: the newest one, or the one --version names, from the pack's GitHub releases, checked
 * against that release's SHA256SUMS, and SHA256SUMS against the keys this release pins ({@link ReleaseKeys}); or the
 * archive --from names, which is the owner's own file and is taken as it is. It is unpacked into
 * cosmiocraft/incoming, and that release's own updater applies it.
 */
final class UpdateFetch extends UpdatePart {
    UpdateFetch(Update run) {
        super(run);
    }

    /** Downloads (or takes --from) another release and runs its updater; null when this release is the one to apply. */
    Integer fetch() throws Update.Stop, IOException {
        Path file = from;
        if (file == null) {
            String want = version;
            if (want == null) {
                String tag;
                try {
                    tag = outside.latestTag(release.repository);
                } catch (IOException e) {
                    tag = null;
                }
                if (tag == null || tag.isBlank()) {
                    throw new Update.Stop("couldn't ask GitHub for the newest release. Check the internet connection. (GitHub also\n"
                        + "   turns away a machine that has asked too often in the last hour; to skip asking, name the release: "
                        + versionOption("X.Y.Z") + ".)");
                }
                want = tag.startsWith("v") ? tag.substring(1) : tag;
                if (!want.matches("[0-9A-Za-z.+-]{1,40}")) throw new Update.Stop("GitHub named a release that isn't a version: " + tag);
            }
            if (want.equals(release.version)) return null;   // already this release: check that the server matches it
            // A new major version can need a new world, so it's never installed without asking.
            if (version == null && !check && !major(want).equals(major(release.version))) {
                String notes = "https://github.com/" + release.repository + "/releases/tag/v" + want;
                if (yes) {
                    throw new Update.Stop(release.name + " " + want + " is a new major version, which may need a new world, so it isn't\n"
                        + "   installed without asking. Read its release notes (" + notes + "), then update with "
                        + versionOption(want) + ".");
                }
                warn(release.name + " " + want + " is a new major version, which may need a new world. Its release notes: " + notes);
                if (!ask("Update to it?", false)) throw new Update.Stop("nothing was changed.");
            }
            step("Downloading " + release.name + " " + want);
            String base = "https://github.com/" + release.repository + "/releases/download/v" + want;
            String sums;
            try {
                sums = outside.text(base + "/SHA256SUMS");
            } catch (IOException e) {
                throw new Update.Stop("there is no release " + want + " (or GitHub can't be reached).");
            }
            signed(want, base, sums);
            String archive = release.name + "-" + want + (windows ? ".zip" : ".tar.gz");
            String hash = sha256From(sums, archive);
            if (hash == null) throw new Update.Stop("release " + want + " has no " + archive + ".");
            file = work.resolve(archive);
            String url = base + "/" + archive;
            if (!release.allowed(url)) throw new Update.Stop("refusing to download from " + url + " (not an allowed site).");
            fetchFile(url, file, "SHA-256", hash, 0, archive);
        }
        Path incoming = tool.resolve("incoming");
        UpdateBackup.deleteTree(incoming);
        Files.createDirectories(incoming);
        try {
            unpack(file, incoming);
        } catch (IOException e) {
            throw new Update.Stop("couldn't unpack " + file + " (" + e.getMessage() + ").");
        }
        Path folder = incoming.resolve(release.name);
        Path next = folder.resolve("server").resolve(windows ? "update.ps1" : "update.sh");
        if (!Files.isRegularFile(next)) throw new Update.Stop(file + " isn't a " + release.name + " release.");
        // The release's own updater applies it: an older release has only its scripts.
        List<String> cmd = new ArrayList<>();
        if (windows) {
            cmd.addAll(List.of(powershell(), "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", next.toString(),
                "-ServerDir", server.toString(), "-Apply", "-HaveLock"));
            if (check) cmd.add("-Check");
            if (yes) cmd.add("-Yes");
        } else {
            cmd.addAll(List.of("bash", next.toString(), "--server-dir", server.toString(), "--apply", "--have-lock"));
            if (check) cmd.add("--check");
            if (yes) cmd.add("--yes");
        }
        Map<String, String> childEnv = new LinkedHashMap<>();
        // The next release's script looks for Java again; this one was found already.
        ProcessHandle.current().info().command().ifPresent(java -> childEnv.put("JAVA", java));
        return outside.run(cmd, tool, childEnv, null);
    }

    /**
     * Stops unless the release's SHA256SUMS is signed by one of the pack's keys, or is that of a release from before
     * signing. Everything else of the release is checked against SHA256SUMS, so this covers the release.
     */
    private void signed(String want, String base, String sums) throws Update.Stop {
        if (keys.open() || keys.listed(want, sums)) return;
        String signature;
        try {
            signature = outside.text(base + "/" + ReleaseKeys.SIGNATURE_FILE);
        } catch (IOException e) {
            throw new Update.Stop("release " + want + " has no signature (" + ReleaseKeys.SIGNATURE_FILE + "), or GitHub can't be reached.\n"
                + "   " + release.name + " releases are signed with a key that GitHub doesn't hold, so this one isn't installed.\n"
                + "   Nothing was changed.");
        }
        if (!keys.signed(sums, signature)) {
            throw new Update.Stop("the signature of release " + want + " isn't by one of the pack's keys, so it isn't installed.\n"
                + "   Nothing was changed.");
        }
        note("Signature: checked.");
    }

    private String powershell() {
        String root = env.getOrDefault("SystemRoot", "C:\\Windows");
        return Path.of(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe").toString();
    }

    private static String major(String v) {
        int dot = v.indexOf('.');
        return dot < 0 ? v : v.substring(0, dot);
    }

    private static final Pattern SUM_LINE = Pattern.compile("([0-9a-fA-F]{64})\\s+\\*?(.+?)\\s*");

    /** The SHA-256 a SHA256SUMS file gives for one file name, in lower case; null when it has none. */
    static String sha256From(String sums, String name) {
        for (String l : new ConfigEdit.Lines(sums).lines) {
            Matcher m = SUM_LINE.matcher(l);
            if (m.matches() && m.group(2).equals(name)) return m.group(1).toLowerCase(Locale.ROOT);
        }
        return null;
    }

    /** Unpacks a release archive (.zip, or .tar.gz) into a folder; an entry that would land outside it stops it. */
    static void unpack(Path archive, Path into) throws IOException {
        Path root = into.toAbsolutePath().normalize();
        WorldArchive.read(archive, (e, data) -> {
            Path target = root.resolve(e.path()).normalize();
            if (!target.startsWith(root) || target.equals(root)) throw new IOException("an entry would leave its folder: " + e.path());
            if (e.folder()) {
                Files.createDirectories(target);
            } else {
                Files.createDirectories(target.getParent());
                try (OutputStream o = Files.newOutputStream(target)) {
                    data.transferTo(o);
                }
            }
            return false;
        });
    }
}
