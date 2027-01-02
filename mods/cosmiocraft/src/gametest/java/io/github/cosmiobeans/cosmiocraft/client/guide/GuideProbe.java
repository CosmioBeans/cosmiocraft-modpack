package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.MobHomes;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.minecraft.client.Minecraft;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * Development only: what the step "guide" of a test game does with the Guide. In the Guide's own package, since nothing
 * outside of it needs to see its pages.
 */
public final class GuideProbe {
    /** By the name of the window: the time of every frame behind it, and of the window itself. */
    private static final Map<String, List<long[]>> DRAWN = new TreeMap<>();
    private static boolean measuring;
    private static long started;
    private static long behind;

    private GuideProbe() {
    }

    /**
     * Logs the time each window took to draw in the frames since the last call, as the processor sees it, apart from the
     * blurred world behind it; the first call starts it.
     */
    public static void time(Logger logger) {
        if (!measuring) {
            measuring = true;
            NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, ScreenEvent.Render.Pre.class, event -> {
                started = System.nanoTime();
                behind = 0;
            });
            NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, ScreenEvent.BackgroundRendered.class,
                    event -> behind = System.nanoTime() - started);
            NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, ScreenEvent.Render.Post.class, event -> {
                DRAWN.computeIfAbsent(event.getScreen().getClass().getSimpleName(), name -> new ArrayList<>())
                        .add(new long[] {behind, System.nanoTime() - started - behind});
            });
        }
        DRAWN.forEach((name, frames) -> {
            long[] back = frames.stream().mapToLong(frame -> frame[0]).sorted().toArray();
            long[] window = frames.stream().mapToLong(frame -> frame[1]).sorted().toArray();
            logger.info("Guide: {} drawn {} times; behind it {} us; itself {} us in the middle, {} us at the 95th of 100, {} us at most",
                    name, window.length, back[back.length / 2] / 1000, window[window.length / 2] / 1000,
                    window[window.length * 95 / 100] / 1000, window[window.length - 1] / 1000);
        });
        DRAWN.clear();
    }

    /** Whether the Guide of this world has read everything; starts it if nothing has. */
    public static boolean ready() {
        GuideBook book = GuideBook.get();
        return book != null && !book.reading() && GuideBook.homes() != null;
    }

    public static void open() {
        Guide.open(Minecraft.getInstance().screen);
    }

    /** Opens the Guide at a page by its kind and id, as "MOB minecraft:cow"; false if it has no such page. */
    public static boolean open(String kind, String id) {
        GuideBook book = GuideBook.get();
        GuidePage page = GuidePage.Kind.valueOf(kind) == GuidePage.Kind.ITEM
                ? book.page(BuiltInRegistries.ITEM.get(ResourceLocation.parse(id)))
                : book.page(GuidePage.Kind.valueOf(kind), id);
        if (page == null) {
            return false;
        }
        Minecraft.getInstance().setScreen(new GuideScreen(book, null, page));
        return true;
    }

    /** Writes every page, and where the mobs live, for the questions that are tried outside of the game. */
    public static void dump(Path file, Logger logger) {
        GuideBook book = GuideBook.get();
        JsonArray pages = new JsonArray();
        Map<GuidePage.Kind, Integer> counts = new TreeMap<>();
        long letters = 0;
        for (GuidePage page : book.index().pages()) {
            JsonObject row = new JsonObject();
            row.addProperty("kind", page.kind().name());
            row.addProperty("id", page.id());
            row.addProperty("title", page.title());
            row.addProperty("source", page.source());
            row.addProperty("text", page.text());
            row.addProperty("more", page.more());
            row.add("words", new Gson().toJsonTree(page.words()));
            row.addProperty("picture", page.picture());
            pages.add(row);
            counts.merge(page.kind(), 1, Integer::sum);
            letters += page.text().length() + page.more().length() + page.title().length();
        }
        try {
            Files.writeString(file, new GsonBuilder().disableHtmlEscaping().create().toJson(pages), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        MobHomes homes = GuideBook.homes();
        logger.info("Guide: {} pages {}, {} words, {} letters; homes of {} mobs in {} biomes, {} in {} structures",
                book.size(), counts, book.index().wordCount(), letters, homes == null ? -1 : homes.inBiomes().size(),
                homes == null ? -1 : homes.biomes().size(), homes == null ? -1 : homes.inStructures().size(),
                homes == null ? -1 : homes.structures().size());
    }

    /** Asks every line of a file and logs how long the search took and its first pages. */
    public static void ask(Path file, Logger logger) {
        GuideBook book = GuideBook.get();
        long longest = 0;
        List<String> questions;
        try {
            questions = Files.readAllLines(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        for (String question : questions) {
            long start = System.nanoTime();
            List<GuidePage> found = book.search(question, 40);
            long took = System.nanoTime() - start;
            longest = Math.max(longest, took);
            logger.info("Guide: {} us: {} -> {}", took / 1000, question,
                    found.stream().limit(3).map(page -> page.kind() + " " + page.title()).toList());
        }
        logger.info("Guide: the slowest question took {} us", longest / 1000);
    }

    /** Opens the page of every mob once, so that the log names those without a picture. */
    public static List<String> mobs() {
        return GuideBook.get().index().pages().stream().filter(page -> page.kind() == GuidePage.Kind.MOB)
                .map(GuidePage::id).toList();
    }
}
