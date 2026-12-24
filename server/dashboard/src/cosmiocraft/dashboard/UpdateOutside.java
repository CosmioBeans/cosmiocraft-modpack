package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** What the update needs from the machine and the network; the tests give it their own. */
interface UpdateOutside {
    /** The most a download whose size the release doesn't list may be: the NeoForge installer, a release's archive. */
    long MAX_UNLISTED = 256L << 20;

        /**
         * Downloads to the file (through a .part file beside it) and checks it: three tries, then an IOException. Each
         * try starts the meter again with the file's size (0 when unknown) and adds what arrives. {@code size} is what
         * the release lists, or 0 when it lists none: a download that grows past it (or past {@link #MAX_UNLISTED})
         * stops at once, before it can fill the disk.
         */
        void download(String url, Path file, String algorithm, String hex, long size, UpdateOutput.Meter meter) throws IOException;

        /** The free space on the disk that holds the folder, for this program. */
        long freeSpace(Path folder) throws IOException;

        /** The pack's newest release on GitHub: its tag. */
        String latestTag(String repository) throws IOException;

        /** A small text file, such as a release's SHA256SUMS. */
        String text(String url) throws IOException;

        /** Whether the game runs in this server folder. */
        boolean serverRunning(Path server);

        /** Runs a program in a folder, with output to a file (null: to this console), and returns its exit status. */
        int run(List<String> command, Path folder, Map<String, String> env, Path output) throws IOException;

    /** A download larger than the release lists, or than {@link #MAX_UNLISTED} when it lists no size. */
    final class TooLarge extends IOException {
        TooLarge(long limit, boolean listed) {
            super("the file is larger than " + (listed ? "the " + Commands.size(limit) + " the release lists" : Commands.size(limit)));
        }
    }
}
