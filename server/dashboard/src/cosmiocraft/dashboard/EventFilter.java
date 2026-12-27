package cosmiocraft.dashboard;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

/**
 * What the logbook's search keeps: the events of one view, and of those the ones that hold a text. The page words
 * most events itself, in its language, so the text is looked for in two places. Here, in what an event carries: its
 * player, its own text (chat, a death, an advancement, a command) and the values of its detail, such as an address,
 * a file or a reason. And on the page, in the words it writes for each kind of event and each dashboard action
 * ("joined", "World backup created"): the page names the kinds and the actions whose wording holds the text, and
 * every event of those is kept.
 */
final class EventFilter {
    private EventFilter() {}

    /** The actions that are about signing in to the dashboard; every other action is the server's. */
    static final Set<String> SIGN_INS = Set.of("signIn", "signInFailed", "lockout", "sessionEnded", "sessionsEnded",
        "passwordChanged", "passwordCleared");

    /** The views and the kinds of events in each; dashboard actions are divided by {@link #SIGN_INS}. */
    static final Map<String, Set<String>> VIEWS = Map.of(
        "players", Set.of(LogBook.JOINED, LogBook.LEFT, LogBook.REFUSED, LogBook.APPROVED, LogBook.ADDRESS_ALERT,
            LogBook.THROTTLE, LogBook.SCANNER, LogBook.FIRST, LogBook.HAPPENING),
        "deaths", Set.of(LogBook.DEATH),
        "quests", Set.of(LogBook.ADVANCEMENT, LogBook.CHAPTER, LogBook.WORKS),
        "server", Set.of(LogBook.STARTED, LogBook.STOPPED, LogBook.CRASH, LogBook.LAG, LogBook.LAGGING,
            LogBook.COUNTDOWN, LogBook.PREGEN, LogBook.WORLD, LogBook.COMMAND),
        "signins", Set.of());

    /** The longest text looked for; a longer one is cut. */
    static final int MOST_TEXT = 100;

    /**
     * The filter for a view (null or unknown: every event), a text (null or blank: any) and the names of the kinds
     * of events and of the dashboard actions whose wording on the page holds that text. chat: whether chat lines
     * count, which no view but the whole list holds. Null when it keeps everything.
     */
    static Predicate<LogBook.Event> of(String view, String text, Collection<String> kindsNamed,
                                       Collection<String> actions, boolean chat) {
        Set<String> kinds = view == null ? null : VIEWS.get(view);
        String find = text == null || text.isBlank() ? null
            : text.strip().toLowerCase(Locale.ROOT).substring(0, Math.min(text.strip().length(), MOST_TEXT));
        if (kinds == null && find == null) return null;
        Set<String> named = actions == null ? Set.of() : Set.copyOf(actions);
        Set<String> worded = kindsNamed == null ? Set.of() : Set.copyOf(kindsNamed);
        return e -> inView(e, view, kinds) && (chat || !e.kind().equals(LogBook.CHAT))
            && (find == null || holds(e, find, worded, named));
    }

    private static boolean inView(LogBook.Event e, String view, Set<String> kinds) {
        if (kinds == null) return true;
        if (e.kind().equals(LogBook.DASHBOARD)) {
            boolean signIn = SIGN_INS.contains(String.valueOf(e.detail().get("what")));
            return view.equals("signins") ? signIn : view.equals("server") && !signIn;
        }
        return kinds.contains(e.kind());
    }

    private static boolean holds(LogBook.Event e, String find, Set<String> worded, Set<String> named) {
        if (has(e.player(), find)) return true;
        boolean action = e.kind().equals(LogBook.DASHBOARD);
        // An action's text is the dashboard's English note, which the page does not show: its wording there counts.
        if (action ? named.contains(String.valueOf(e.detail().get("what"))) : worded.contains(e.kind())) return true;
        if (!action && has(e.text(), find)) return true;
        return inValues(e.detail(), find);
    }

    private static boolean inValues(Object value, String find) {
        if (value instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> entry : m.entrySet()) {
                // The action's name is the page's code for it, which no page shows.
                if ("what".equals(entry.getKey())) continue;
                if (inValues(entry.getValue(), find)) return true;
            }
            return false;
        }
        if (value instanceof List<?> list) {
            for (Object o : list) if (inValues(o, find)) return true;
            return false;
        }
        return value instanceof String s && has(s, find);
    }

    private static boolean has(String s, String find) {
        return s != null && s.toLowerCase(Locale.ROOT).contains(find);
    }
}
