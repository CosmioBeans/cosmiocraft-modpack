package io.github.cosmiobeans.cosmiocraft_server.world;

import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import io.github.cosmiobeans.cosmiocraft_server.files.StoredFile;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

/**
 * This week's quests: every Monday the server picks a boss rematch, a hunt and a delivery out of the repeatable quests
 * that some party can already do. The first time a party finishes one, its players online get extra levels. A player is
 * told what is left at the first join of a day, and by {@code /cosmiocraft week}. Server thread only.
 */
public final class WeekQuests {
    private static final Duration LOOK_AGAIN = Duration.ofMinutes(1);

    /** What the quest book answers; {@link #NONE} without FTB Quests. */
    public interface Book {
        Book NONE = new Book() {
            @Override
            public List<String> open(List<String> chapterIds) {
                return List.of();
            }

            @Override
            public String title(String quest, String language) {
                return null;
            }

            @Override
            public String party(ServerPlayer player) {
                return player.getUUID().toString();
            }
        };

        /** The repeatable quests of the chapters that at least one party can do. */
        List<String> open(List<String> chapterIds);

        /** A quest's title in a language, or null when the book has no such quest. */
        String title(String quest, String language);

        /** The id of the player's party. */
        String party(ServerPlayer player);
    }

    private final ServerTools tools;
    private WeekPicks picks = new WeekPicks();
    private Book book = Book.NONE;
    private Path folder;
    private boolean keepFile;
    private Instant looked = Instant.EPOCH;

    public WeekQuests(ServerTools tools) {
        this.tools = tools;
    }

    public void setBook(Book questBook) {
        this.book = questBook;
    }

    /** Reads week.json; startup only. */
    public void load(Path worldFolder) {
        folder = worldFolder;
        picks = new WeekPicks();
        looked = Instant.EPOCH;
        keepFile = !StoredFile.read(folder.resolve("week.json"), WeekPicks.FORMAT, picks::read);
    }

    public void flush() {
        if (folder != null && picks.takeDirty() && !keepFile) {
            tools.writeFile(folder.resolve("week.json"), picks.json(), picks::markDirty);
        }
    }

    /** Once a minute: a new week, and a quest for each kind that has none yet. */
    public void poll(Instant now) {
        if (!enabled() || Duration.between(looked, now).compareTo(LOOK_AGAIN) < 0) {
            return;
        }
        looked = now;
        picks.turn(today(now));
        for (WeekPicks.Kind kind : picks.missing()) {
            picks.pick(kind, book.open(kind.chapters.stream().map(WeekPicks::chapterId).toList()));
        }
    }

    public void onJoin(ServerPlayer player, Instant now) {
        poll(now);
        Component line = enabled() ? line(player) : null;
        if (line != null && picks.tell(player.getUUID().toString(), today(now))) {
            player.sendSystemMessage(line);
        }
    }

    /** The answer to {@code /cosmiocraft week}. */
    public Component answer(ServerPlayer player) {
        Component line = enabled() ? line(player) : null;
        return line != null ? line
                : Component.literal(Translations.text(player.clientInformation().language(), "week.none"));
    }

    /** A party finished a quest; the players online are the party's. */
    public void onQuest(String quest, String party, Collection<ServerPlayer> online) {
        if (!enabled() || !picks.finish(quest, party)) {
            return;
        }
        int levels = ServerToolsConfig.WEEK_LEVELS.get();
        for (ServerPlayer player : online) {
            String language = player.clientInformation().language();
            player.giveExperienceLevels(levels);
            player.sendSystemMessage(Component.literal(
                    Translations.text(language, "week.done", title(quest, language), levels)));
        }
    }

    private Component line(ServerPlayer player) {
        String language = player.clientInformation().language();
        String quests = picks.left(book.party(player)).stream()
                .filter(quest -> book.title(quest, language) != null)
                .map(quest -> title(quest, language))
                .collect(Collectors.joining(Translations.text(language, "since.separator")));
        return quests.isEmpty() ? null : Component.literal(
                Translations.text(language, "week.line", quests, ServerToolsConfig.WEEK_LEVELS.get()));
    }

    private String title(String quest, String language) {
        String title = book.title(quest, language);
        return title == null ? quest : title;
    }

    private LocalDate today(Instant now) {
        return LocalDate.ofInstant(now, tools.zone);
    }

    private static boolean enabled() {
        return ServerToolsConfig.WEEK.get();
    }
}
