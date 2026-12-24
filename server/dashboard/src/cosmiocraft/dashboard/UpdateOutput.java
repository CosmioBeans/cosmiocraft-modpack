package cosmiocraft.dashboard;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

/**
 * What the updater says and asks: steps, notes and warnings in the form update.sh and update.ps1 use, a meter for a
 * download or the world's backup, and questions answered with y or n.
 */
final class UpdateOutput {
    private final InputStream in;
    private final PrintStream out;
    private final PrintStream err;
    /** The terminal's width when the output goes to one (update.sh and update.ps1 say so), else 0. */
    private final int terminal;
    /** Whether the terminal shows colors: update.sh and update.ps1 say so, and never with NO_COLOR set. */
    private final boolean color;
    private BufferedReader answers;

    UpdateOutput(InputStream in, PrintStream out, PrintStream err, Map<String, String> env) {
        this.in = in;
        this.out = out;
        this.err = err;
        int width = 0;
        try {
            width = Integer.parseInt(env.getOrDefault("COSMIOCRAFT_TERMINAL", "0").strip());
        } catch (NumberFormatException e) {
            width = 0;
        }
        this.terminal = width <= 0 ? 0 : Math.max(40, width);
        this.color = terminal > 0 && "1".equals(env.get("COSMIOCRAFT_COLOR"));
    }

    // The same colors as the scripts: a step bold cyan, a warning yellow, a stop bold red.
    private static final String STEP = "1;36";
    private static final String WARN = "33";
    private static final String STOPPED = "1;31";

    private String paint(String code, String text) {
        return color ? "\033[" + code + "m" + text + "\033[0m" : text;
    }

    void step(String text) {
        out.println();
        out.println(paint(STEP, "== " + text));
    }

    void note(String text) {
        out.println("   " + text);
    }

    void warn(String text) {
        err.println(paint(WARN, "   ! " + text));
    }

    void stopped(String text) {
        err.println();
        err.println(paint(STOPPED, "STOPPED: " + text));
    }

    /**
     * How far a download or the world's backup is. On a terminal, one line rewritten in place at most five times a
     * second (with spaces over what a longer line left; no escape codes, which an older Windows console shows as they
     * are); elsewhere the label alone, once, like a note.
     */
    final class Meter {
        private final String label;
        private long total;
        private long done;
        private long shownAt;
        private int shown;

        Meter(String label) {
            this.label = label;
            if (terminal == 0 && !label.isEmpty()) note(label);
        }

        void start(long total) {
            this.total = Math.max(0, total);
            done = 0;
            show();
        }

        void add(long n) {
            done += n;
            if (System.nanoTime() - shownAt >= 200_000_000L) show();
        }

        /** Ends the line with how it went. */
        void end(String result) {
            if (terminal == 0) return;
            line(result);
            out.println();
            shown = 0;
        }

        private void show() {
            if (terminal == 0) return;
            shownAt = System.nanoTime();
            line(Commands.size(done) + (total > 0 ? " of " + Commands.size(total) : ""));
        }

        private void line(String amount) {
            String text = label.isEmpty() ? amount : label + "  " + amount;
            int room = terminal - 4;
            if (text.length() > room) {
                // The label gives way: a line longer than the terminal wraps, and a carriage return can't go back up.
                int keep = Math.max(0, label.length() - (text.length() - room) - 3);
                text = label.substring(0, keep) + "...  " + amount;
                if (text.length() > room) text = amount;
            }
            String s = "   " + text;
            out.print("\r" + s + " ".repeat(Math.max(0, shown - s.length())));
            out.flush();
            shown = s.length();
        }
    }

    Meter meter(String label) {
        return new Meter(label);
    }

    boolean ask(String question, boolean yesByDefault) throws Update.Stop, IOException {
        if (answers == null) answers = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
        while (true) {
            err.print(question + (yesByDefault ? " [Y/n] " : " [y/N] "));
            err.flush();
            String a = answers.readLine();
            if (a == null) throw new Update.Stop("no answer (input closed).");
            switch (a.strip().toLowerCase(Locale.ROOT)) {
                case "" -> {
                    return yesByDefault;
                }
                case "y", "yes" -> {
                    return true;
                }
                case "n", "no" -> {
                    return false;
                }
                default -> warn("Answer y or n (Enter: " + (yesByDefault ? "y" : "n") + ").");
            }
        }
    }
}
