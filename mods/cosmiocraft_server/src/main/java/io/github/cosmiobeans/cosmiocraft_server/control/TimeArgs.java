package io.github.cosmiobeans.cosmiocraft_server.control;

import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The times typed after {@code /cosmiocraft restart}: {@code in 30m}, {@code in 2h}, {@code in 1h30m} or a plain number
 * of minutes, and {@code at 04:00} (24-hour, in the server's time zone; the next time the clock shows it). The
 * dashboard checks the result like a time picked on its pages: at least a minute and at most seven days ahead.
 */
public final class TimeArgs {
    private static final Pattern DURATION = Pattern.compile("(?:(\\d{1,3})d)?(?:(\\d{1,4})h)?(?:(\\d{1,5})m?)?");
    private static final Pattern CLOCK = Pattern.compile("(\\d{1,2})[:.h]?(\\d{2})");

    private TimeArgs() {
    }

    /** A duration in seconds, or null when the text is not one. */
    public static Long seconds(String text) {
        if (text == null) {
            return null;
        }
        String t = text.trim().toLowerCase(java.util.Locale.ROOT);
        Matcher m = DURATION.matcher(t);
        if (t.isEmpty() || !m.matches() || (m.group(1) == null && m.group(2) == null && m.group(3) == null)) {
            return null;
        }
        long seconds = 0;
        if (m.group(1) != null) {
            seconds += Long.parseLong(m.group(1)) * 86_400;
        }
        if (m.group(2) != null) {
            seconds += Long.parseLong(m.group(2)) * 3_600;
        }
        if (m.group(3) != null) {
            seconds += Long.parseLong(m.group(3)) * 60;
        }
        return seconds;
    }

    /**
     * The next moment the clock shows the time typed (epoch milliseconds), or null when the text is not a time. A
     * time less than a minute ahead means the same time tomorrow.
     */
    public static Long next(String text, ZonedDateTime now) {
        if (text == null) {
            return null;
        }
        Matcher m = CLOCK.matcher(text.trim());
        if (!m.matches()) {
            return null;
        }
        int hour = Integer.parseInt(m.group(1));
        int minute = Integer.parseInt(m.group(2));
        if (hour > 23 || minute > 59) {
            return null;
        }
        ZonedDateTime at = now.with(LocalTime.of(hour, minute)).withSecond(0).withNano(0);
        if (!at.isAfter(now.plusMinutes(1))) {
            at = at.plusDays(1);
        }
        return at.toInstant().toEpochMilli();
    }
}
