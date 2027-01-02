package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.guide.AskHomesPayload;
import io.github.cosmiobeans.cosmiocraft.guide.GuideIndex;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage.Kind;
import io.github.cosmiobeans.cosmiocraft.guide.HomesPayload;
import io.github.cosmiobeans.cosmiocraft.guide.MobHomes;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import javax.annotation.Nullable;
import net.minecraft.Util;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.locale.Language;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.network.PacketDistributor;
import org.slf4j.Logger;

/**
 * All the pages of the Guide for the world the player is in, and the search over them. It is made when the Guide is
 * first opened there and kept until the player leaves, so a game whose player never opens it pays nothing.
 *
 * <p>The notes, the quests, the keys and the mods can be searched at once. Items, mobs, scenes and manuals are read
 * while the game goes on ({@link GuideReader}) and join them a moment later; the window asks for {@link #version} to see
 * that they have. The same happens to the quests whenever the party can see others than before. Render thread only.
 */
final class GuideBook {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** How much of a frame the reading may take. */
    private static final long STEP_NANOS = 4_000_000L;
    /** The mob on the first page. */
    /** The note whose picture the first page has. */
    private static final String START_NOTE = "dragonfly";
    @Nullable
    private static GuideBook current;
    /** What the server told of the mobs' homes; null until it has, and where it can't. */
    @Nullable
    private static MobHomes homes;

    private final ClientPacketListener connection;
    private final Language language;
    private final GuideTexts texts;
    private final Map<String, GuideTexts.Note> notes = new HashMap<>();
    private final Map<String, GuideTexts.Mod> mods = new HashMap<>();
    private final Map<String, String> keyLabels = new HashMap<>();
    private final List<GuidePage> own = new ArrayList<>();
    private List<GuidePage> quests = List.of();
    private List<GuidePage> read = List.of();
    private final GuideReader reader;
    private boolean named;
    private boolean complete;
    private GuideIndex index;
    private final Map<String, GuidePage> byId = new HashMap<>();
    @Nullable
    private CompletableFuture<?> work;
    private int version;

    private GuideBook(Minecraft minecraft, ClientPacketListener connection) {
        this.connection = connection;
        language = Language.getInstance();
        texts = GuideTexts.load(minecraft.getLanguageManager().getSelected());
        ownPages(minecraft);
        quests = ModList.get().isLoaded("ftbquests") ? QuestPages.read() : List.of();
        reader = new GuideReader(minecraft, connection, texts);
        use(new GuideIndex(all(), texts.words()));
        if (homes == null && connection.hasChannel(AskHomesPayload.TYPE)) {
            PacketDistributor.sendToServer(new AskHomesPayload());
        }
    }

    /** The Guide of this world, made now if it is the first time; null outside of a world. */
    @Nullable
    static GuideBook get() {
        Minecraft minecraft = Minecraft.getInstance();
        ClientPacketListener connection = minecraft.getConnection();
        if (connection == null || minecraft.player == null) {
            return null;
        }
        if (current == null || current.connection != connection || current.language != Language.getInstance()) {
            // The pages looked at before were another world's or in another language.
            GuideScreen.forget();
            current = new GuideBook(minecraft, connection);
        } else {
            current.readQuests();
        }
        return current;
    }

    /** The player left the world. */
    static void forget() {
        current = null;
        homes = null;
        GuideScreen.forget();
    }

    static void onHomes(HomesPayload payload) {
        homes = MobHomes.read(payload.data());
    }

    @Nullable
    static MobHomes homes() {
        return homes;
    }

    /** Once a frame, while there is something to read. */
    static void onFrame() {
        if (current != null && !current.complete) {
            current.goOn();
        }
    }

    private void goOn() {
        if (!named && reader.step(STEP_NANOS)) {
            named = true;
            long started = System.nanoTime();
            work = CompletableFuture.supplyAsync(reader::pages, Util.backgroundExecutor()).thenApply(pages -> {
                List<GuidePage> everything = new ArrayList<>(all());
                everything.addAll(pages);
                return Map.entry(pages, new GuideIndex(everything, texts.words()));
            }).whenCompleteAsync((done, error) -> {
                complete = true;
                if (done != null) {
                    read = done.getKey();
                    use(done.getValue());
                    LOGGER.info("CosmioCraft: the Guide has {} pages; {} ms on the game's own thread, {} ms on another",
                            index.size(), reader.millis(), (System.nanoTime() - started) / 1_000_000);
                } else {
                    LOGGER.warn("CosmioCraft: the Guide has no items and mobs, they could not be read", error);
                }
            }, Minecraft.getInstance());
        }
    }

    /** Quests the party has opened up since, or a quest book the operator has changed. */
    private void readQuests() {
        if (!complete || work != null && !work.isDone() || !ModList.get().isLoaded("ftbquests")) {
            return;
        }
        List<GuidePage> now = QuestPages.read();
        if (!now.equals(quests)) {
            quests = now;
            List<GuidePage> everything = new ArrayList<>(all());
            everything.addAll(read);
            work = CompletableFuture.supplyAsync(() -> new GuideIndex(everything, texts.words()), Util.backgroundExecutor())
                    .thenAcceptAsync(this::use, Minecraft.getInstance());
        }
    }

    private List<GuidePage> all() {
        List<GuidePage> pages = new ArrayList<>(own);
        pages.addAll(quests);
        return pages;
    }

    private void use(GuideIndex made) {
        index = made;
        byId.clear();
        made.pages().forEach(page -> byId.putIfAbsent(page.kind() + " " + page.id(), page));
        version++;
    }

    private void ownPages(Minecraft minecraft) {
        for (GuideTexts.Note note : texts.notes()) {
            notes.put(note.id(), note);
            own.add(new GuidePage(Kind.NOTE, note.id(), note.title(),
                    Component.translatable("cosmiocraft.guide.source.note").getString(), note.text(), "", note.words(),
                    !note.mob().isEmpty() ? GuidePage.MOB + note.mob() : note.items().isEmpty() ? "" : note.items().get(0)));
        }
        Set<String> there = new HashSet<>();
        for (KeyMapping key : minecraft.options.keyMappings) {
            there.add(key.getName());
        }
        for (GuideTexts.Key key : texts.keys()) {
            keyLabels.put(key.id(), key.label());
            if (there.contains(key.id())) {
                own.add(new GuidePage(Kind.KEY, key.id(), key.label(),
                        Component.translatable("cosmiocraft.guide.source.key").getString(), key.about(), "", List.of(), ""));
            }
        }
        Map<String, String> signs = modSigns();
        for (GuideTexts.Mod mod : texts.mods()) {
            mods.put(mod.slug(), mod);
            own.add(new GuidePage(Kind.MOD, mod.slug(), mod.name(),
                    Component.translatable("cosmiocraft.guide.source.mod").getString(), mod.about(), "", List.of(),
                    signs.getOrDefault(plain(mod.slug()), signs.getOrDefault(plain(mod.name()), ""))));
        }
    }

    /** The item on each mod's tab of the creative inventory, by the mod's id and by its name without signs and spaces. */
    private static Map<String, String> modSigns() {
        Map<String, String> byMod = new HashMap<>();
        BuiltInRegistries.CREATIVE_MODE_TAB.entrySet().forEach(tab -> {
            try {
                ItemStack sign = tab.getValue().getIconItem();
                // A sign with data of its own, such as a gun, is more than its item.
                if (!sign.isEmpty() && sign.getComponentsPatch().isEmpty()) {
                    byMod.putIfAbsent(tab.getKey().location().getNamespace(), BuiltInRegistries.ITEM.getKey(sign.getItem()).toString());
                }
            } catch (RuntimeException | LinkageError e) {
                LOGGER.debug("CosmioCraft: no sign on the tab {}", tab.getKey().location(), e);
            }
        });
        Map<String, String> signs = new HashMap<>();
        ModList.get().getMods().forEach(mod -> {
            String sign = byMod.get(mod.getModId());
            if (sign != null) {
                signs.putIfAbsent(plain(mod.getModId()), sign);
                signs.putIfAbsent(plain(mod.getDisplayName()), sign);
            }
        });
        return signs;
    }

    private static String plain(String name) {
        return name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    /** Goes up by one whenever there are other pages to find than before. */
    int version() {
        return version;
    }

    /** Whether the items, the mobs, the scenes and the manuals are still being read. */
    boolean reading() {
        return !complete;
    }

    int size() {
        return index.size();
    }

    List<GuidePage> search(String question, int most) {
        return index.search(question, most).stream().map(GuideIndex.Found::page).toList();
    }

    GuideIndex index() {
        return index;
    }

    /** The notes, in the order of their files: what the list shows before anything is asked. */
    List<GuidePage> noteList() {
        return own.stream().filter(page -> page.kind() == Kind.NOTE).toList();
    }

    /** What the window shows before anything was asked. */
    GuidePage start() {
        Component source = complete ? Component.translatable("cosmiocraft.guide.pages", String.format("%,d", size()))
                : Component.translatable("cosmiocraft.guide.reading");
        GuidePage note = page(Kind.NOTE, START_NOTE);
        return new GuidePage(Kind.NOTE, GuidePageView.START, Component.translatable("cosmiocraft.guide.start.title").getString(),
                source.getString(), Component.translatable("cosmiocraft.guide.start").getString(), "", List.of(),
                note == null ? "" : note.picture());
    }

    @Nullable
    GuidePage page(Kind kind, String id) {
        return byId.get(kind + " " + id);
    }

    /** An item's page, also while the items are still being read. */
    @Nullable
    GuidePage page(Item item) {
        GuidePage page = page(Kind.ITEM, BuiltInRegistries.ITEM.getKey(item).toString());
        return page != null ? page : reader.page(item);
    }

    @Nullable
    GuideTexts.Note note(String id) {
        return notes.get(id);
    }

    @Nullable
    GuideTexts.Mod mod(String slug) {
        return mods.get(slug);
    }

    GuideReader.MobFacts facts(String mob) {
        return complete ? reader.facts.getOrDefault(mob, GuideReader.MobFacts.NONE) : GuideReader.MobFacts.NONE;
    }

    /** A key's name as short as its sign in a list: "-" for one that is not set, "..." for one too long. */
    String shortKeyName(String id, Font font, int room) {
        KeyMapping key = key(id);
        if (key == null || key.isUnbound()) {
            return "-";
        }
        String name = keyName(id);
        return font.width(name) <= room ? name : "...";
    }

    /** The key a player has something on, in the game's words, or what the key is for where the game doesn't have it. */
    String keyName(String id) {
        KeyMapping key = key(id);
        return key == null ? keyLabels.getOrDefault(id, id) : key.getTranslatedKeyMessage().getString();
    }

    @Nullable
    static KeyMapping key(String id) {
        for (KeyMapping key : Minecraft.getInstance().options.keyMappings) {
            if (key.getName().equals(id)) {
                return key;
            }
        }
        return null;
    }
}
