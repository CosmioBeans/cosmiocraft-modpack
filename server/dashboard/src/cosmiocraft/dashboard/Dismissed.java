package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * The attention items dismissed on the logbook (cosmiocraft/dashboard/dismissed.json): each item's key, and the time
 * of the last thing it told when it was dismissed. The item stays away until something newer happens. Only items about
 * something that has happened can be dismissed ({@link #key}): the others go when what they tell of is over.
 */
final class Dismissed {
    /** Longer than any item looks back ({@link Attention}): an older mark hides nothing. */
    private static final long KEEP_MS = 7L * 24 * 3_600_000;

    private final Path file;
    private Map<String, Long> marks;

    Dismissed(Path data) {
        this.file = data.resolve("dismissed.json");
    }

    /** What an item is told apart by; null for one that can't be dismissed. */
    static String key(Map<String, Object> item) {
        String kind = Json.string(item.get("kind"));
        if (kind == null) return null;
        return switch (kind) {
            case "new-address" -> kind + "/" + item.get("player");
            case "refused" -> kind + "/" + item.get("player") + "/" + item.get("why");
            case "crash" -> kind + "/" + item.get("file");
            default -> null;
        };
    }

    /** The items not dismissed; those that can be get their key, as "dismiss". */
    synchronized List<Map<String, Object>> filter(List<Map<String, Object>> items) {
        Map<String, Long> marks = marks();
        items.removeIf(item -> {
            String key = key(item);
            if (key == null || !(item.get("time") instanceof Long time)) return false;
            item.put("dismiss", key);
            return marks.getOrDefault(key, Long.MIN_VALUE) >= time;
        });
        return items;
    }

    /** Dismisses the item with this key as it is now, given all items shown. */
    synchronized void dismiss(String key, List<Map<String, Object>> shown) throws IOException, RequestError {
        for (Map<String, Object> item : shown) {
            if (key == null || !key.equals(item.get("dismiss"))) continue;
            Map<String, Long> next = new TreeMap<>(marks());
            next.put(key, (Long) item.get("time"));
            long oldest = System.currentTimeMillis() - KEEP_MS;
            next.values().removeIf(time -> time < oldest);
            Files.createDirectories(file.getParent());
            Path part = file.resolveSibling("dismissed.json.part");
            Files.writeString(part, Json.pretty(next), StandardCharsets.UTF_8);
            FileReplace.move(part, file);
            marks = next;
            return;
        }
        throw new RequestError("attention.gone", "This item is no longer listed.");
    }

    private Map<String, Long> marks() {
        if (marks != null) return marks;
        Map<String, Long> read = new TreeMap<>();
        try {
            for (Map.Entry<String, Object> e : Json.object(Json.parse(Files.readString(file, StandardCharsets.UTF_8))).entrySet()) {
                if (e.getValue() instanceof Number n) read.put(e.getKey(), n.longValue());
            }
        } catch (IOException | RuntimeException ignored) {
            // none dismissed
        }
        marks = read;
        return marks;
    }
}
