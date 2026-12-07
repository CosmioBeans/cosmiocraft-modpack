package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * An error reported to the page. The page words it in the reader's language from the code and its values; the
 * English message is for the dashboard's own output and for a code the page doesn't know.
 */
public class Problem extends IOException {
    private final String code;
    private final Map<String, Object> args;

    /** values: name, value, name, value, ... for the page's text. */
    public Problem(String code, String english, Object... values) {
        super(english);
        this.code = code;
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < values.length; i += 2) m.put(String.valueOf(values[i]), values[i + 1]);
        this.args = m;
    }

    public String code() {
        return code;
    }

    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("error", getMessage());
        m.put("code", code);
        m.put("args", args);
        return m;
    }

    /** Any IOException as a problem: a Problem as it is, any other as "io" with the system's message. */
    public static Problem of(IOException e) {
        if (e instanceof Problem p) return p;
        String detail = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        return new Problem("io", detail, "detail", detail);
    }
}
