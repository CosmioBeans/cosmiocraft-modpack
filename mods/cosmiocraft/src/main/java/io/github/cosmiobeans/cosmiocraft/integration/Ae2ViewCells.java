package io.github.cosmiobeans.cosmiocraft.integration;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import com.mojang.logging.LogUtils;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.annotation.Nullable;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.AbstractPackResources;
import net.minecraft.server.packs.PackLocationInfo;
import net.minecraft.server.packs.PackResources;
import net.minecraft.server.packs.PackSelectionConfig;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.Pack;
import net.minecraft.server.packs.repository.PackCompatibility;
import net.minecraft.server.packs.repository.PackSource;
import net.minecraft.server.packs.resources.IoSupplier;
import net.minecraft.world.flag.FeatureFlagSet;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.event.AddPackFindersEvent;
import net.neoforged.neoforgespi.language.IModFileInfo;
import org.slf4j.Logger;

/**
 * Sets the view cell slots of Applied Energistics 2's terminals beside the terminal. The mod's layout file for every
 * terminal, {@code assets/ae2/screens/terminals/base_terminal.json}, places the strip of five slots 800 units from
 * the terminal's right edge, which is 605 units left of a terminal 195 units wide: off the screen in most windows,
 * and alone in the middle of nowhere in a very wide one. Until its new textures the mod had the strip at the
 * terminal's right edge.
 *
 * <p>This adds a resource pack that holds no file of its own: asked for that layout file, it answers with the one
 * from the mod's own jar, read as it is and with the strip's place changed to where the mod puts its upgrade slots,
 * a strip of the same kind. Nothing of the mod is copied, and what an update changes elsewhere in the file carries
 * through. The pack is always on, sits above every other pack, since the mod's own file would win otherwise, and is
 * hidden from the resource pack screen, since turning it off has no use.
 *
 * <p>Nothing is added when the mod is not installed, or when its file places the strip within {@link #FAR} units
 * of the terminal: an update of the mod that sets the strip back ends this by itself. The pack's list of such parts,
 * {@code pack/window-parts.toml}, names this class, and {@code tools/check-mods.py} reads every mod's layout files
 * against it.
 */
public final class Ae2ViewCells {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String MOD = "ae2";
    /** The layout file every terminal of the mod builds on, below {@code assets/ae2}. */
    static final String FILE = "screens/terminals/base_terminal.json";
    /** The strip's name among the file's widgets. */
    static final String PART = "viewCells";
    /**
     * The game's interface is never narrower than this many units, so a part that stands farther from an edge of
     * its window is off the smallest screen whatever the window's size.
     */
    static final int FAR = 320;
    /** Where the mod places its upgrade slots: at the window's right edge, from its top. */
    static final int RIGHT = 2;
    static final int TOP = 0;
    private static final String[] EDGES = {"left", "right", "top", "bottom"};
    private static final String PACK_ID = "cosmiocraft/ae2_view_cells";
    private static final AtomicBoolean LOGGED = new AtomicBoolean();

    private Ae2ViewCells() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener(AddPackFindersEvent.class, Ae2ViewCells::onAddPackFinders);
    }

    private static void onAddPackFinders(AddPackFindersEvent event) {
        if (event.getPackType() != PackType.CLIENT_RESOURCES) {
            return;
        }
        byte[] layout = layout();
        if (layout == null) {
            return;
        }
        // The title is never shown: the pack is hidden. It names the pack in a crash report's list of packs.
        PackLocationInfo location = new PackLocationInfo(PACK_ID,
                Component.literal("CosmioCraft: Applied Energistics 2's view cell slots"), PackSource.BUILT_IN,
                Optional.empty());
        Pack.ResourcesSupplier resources = new Pack.ResourcesSupplier() {
            @Override
            public PackResources openPrimary(PackLocationInfo info) {
                return new Layout(info, layout);
            }

            @Override
            public PackResources openFull(PackLocationInfo info, Pack.Metadata metadata) {
                return new Layout(info, layout);
            }
        };
        Pack pack = new Pack(location, resources,
                new Pack.Metadata(location.title(), PackCompatibility.COMPATIBLE, FeatureFlagSet.of(), List.of(), true),
                new PackSelectionConfig(true, Pack.Position.TOP, false));
        event.addRepositorySource(packs -> packs.accept(pack));
        // The game asks for packs more than once in a session; the log says it once.
        if (LOGGED.compareAndSet(false, true)) {
            LOGGER.info("Applied Energistics 2's view cell slots are set beside its terminals: assets/{}/{} is served "
                    + "with {} at right {}, top {}", MOD, FILE, PART, RIGHT, TOP);
        }
    }

    /** The mod's layout file with the strip beside the terminal, or null when there is nothing to serve. */
    @Nullable
    private static byte[] layout() {
        IModFileInfo file = ModList.get().getModFileById(MOD);
        if (file == null) {
            return null;
        }
        String[] below = FILE.split("/");
        String[] path = new String[below.length + 2];
        path[0] = "assets";
        path[1] = MOD;
        System.arraycopy(below, 0, path, 2, below.length);
        Path own = file.getFile().findResource(path);
        if (!Files.isRegularFile(own)) {
            return null;
        }
        try {
            String corrected = corrected(Files.readString(own, StandardCharsets.UTF_8));
            return corrected == null ? null : corrected.getBytes(StandardCharsets.UTF_8);
        } catch (IOException e) {
            LOGGER.warn("Applied Energistics 2's layout file {} can't be read: {}", FILE, e.toString());
            return null;
        }
    }

    /**
     * The layout file's text with the strip beside the terminal, or null when the text is no layout file, has no
     * such strip, or places it within {@link #FAR} units of the terminal already. What else the strip's entry
     * holds is kept.
     */
    @Nullable
    static String corrected(String json) {
        JsonObject document;
        try {
            JsonElement parsed = JsonParser.parseString(json);
            if (!parsed.isJsonObject()) {
                return null;
            }
            document = parsed.getAsJsonObject();
        } catch (JsonParseException e) {
            return null;
        }
        JsonObject widgets = object(document, "widgets");
        JsonObject place = widgets == null ? null : object(widgets, PART);
        if (place == null || !far(place)) {
            return null;
        }
        for (String edge : EDGES) {
            place.remove(edge);
        }
        place.addProperty("right", RIGHT);
        place.addProperty("top", TOP);
        return document.toString();
    }

    /** Whether a part's place has a distance from an edge of its window that no screen of the game can show. */
    static boolean far(JsonObject place) {
        for (String edge : EDGES) {
            JsonElement distance = place.get(edge);
            if (distance != null && distance.isJsonPrimitive() && distance.getAsJsonPrimitive().isNumber()
                    && Math.abs(distance.getAsDouble()) > FAR) {
                return true;
            }
        }
        return false;
    }

    @Nullable
    private static JsonObject object(JsonObject parent, String name) {
        JsonElement value = parent.get(name);
        return value != null && value.isJsonObject() ? value.getAsJsonObject() : null;
    }

    /** The pack: the one layout file, and nothing else. */
    static final class Layout extends AbstractPackResources {
        private final byte[] layout;

        Layout(PackLocationInfo location, byte[] layout) {
            super(location);
            this.layout = layout;
        }

        /** No pack.mcmeta: the pack's description and format are given in code. */
        @Nullable
        @Override
        public IoSupplier<InputStream> getRootResource(String... elements) {
            return null;
        }

        @Nullable
        @Override
        public IoSupplier<InputStream> getResource(PackType type, ResourceLocation location) {
            boolean asked = type == PackType.CLIENT_RESOURCES && MOD.equals(location.getNamespace())
                    && FILE.equals(location.getPath());
            return asked ? () -> new ByteArrayInputStream(layout) : null;
        }

        @Override
        public void listResources(PackType type, String namespace, String path, ResourceOutput output) {
            if (type == PackType.CLIENT_RESOURCES && MOD.equals(namespace) && FILE.startsWith(path + "/")) {
                output.accept(ResourceLocation.fromNamespaceAndPath(MOD, FILE), () -> new ByteArrayInputStream(layout));
            }
        }

        @Override
        public Set<String> getNamespaces(PackType type) {
            return type == PackType.CLIENT_RESOURCES ? Set.of(MOD) : Set.of();
        }

        @Override
        public boolean isHidden() {
            return true;
        }

        @Override
        public void close() {
        }
    }
}
