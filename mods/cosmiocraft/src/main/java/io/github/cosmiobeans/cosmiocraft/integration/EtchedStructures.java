package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Stream;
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
 * Gives the game the bard's houses that Etched adds to five kinds of village. Etched keeps their templates in
 * {@code data/etched/structures/}, the folder the game read before 1.21. The game reads {@code structure/} now, so
 * it finds none of them, the piece has nothing to attach with, and no village builds the house.
 *
 * <p>This adds a data pack that holds no file of its own: asked for {@code etched:structure/<path>.nbt}, it answers
 * with {@code data/etched/structures/<path>.nbt} from Etched's own jar. Etched is under the GPL, and nothing of it
 * is copied into this mod. The pack is always on, sits below every other pack, so a data pack with a template of
 * the same name wins, and is hidden from the data pack screen and from {@code /datapack list}, since turning it
 * off has no use.
 *
 * <p>Nothing is added when Etched is not installed, or when its jar has a {@code structure} folder or no
 * {@code structures} folder: an update of Etched that moves the files ends this by itself.
 * {@code tools/check-mods.py} says so then, since {@code pack/unread-data.toml} lists the five files.
 */
public final class EtchedStructures {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String MOD = "etched";
    /** The folder Etched has its templates in, and the one the game reads. */
    private static final String OLD_FOLDER = "structures";
    private static final String NEW_FOLDER = "structure";
    private static final String EXTENSION = ".nbt";
    private static final String PACK_ID = "cosmiocraft/etched_structures";
    private static final AtomicBoolean LOGGED = new AtomicBoolean();

    private EtchedStructures() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener(AddPackFindersEvent.class, EtchedStructures::onAddPackFinders);
    }

    private static void onAddPackFinders(AddPackFindersEvent event) {
        if (event.getPackType() != PackType.SERVER_DATA) {
            return;
        }
        Path templates = oldFolder();
        if (templates == null) {
            return;
        }
        // The title is never shown: the pack is hidden. It names the pack in a crash report's list of packs.
        PackLocationInfo location = new PackLocationInfo(PACK_ID,
                Component.literal("CosmioCraft: Etched's village houses"), PackSource.BUILT_IN, Optional.empty());
        Pack.ResourcesSupplier resources = new Pack.ResourcesSupplier() {
            @Override
            public PackResources openPrimary(PackLocationInfo info) {
                return new Templates(info, templates);
            }

            @Override
            public PackResources openFull(PackLocationInfo info, Pack.Metadata metadata) {
                return new Templates(info, templates);
            }
        };
        Pack pack = new Pack(location, resources,
                new Pack.Metadata(location.title(), PackCompatibility.COMPATIBLE, FeatureFlagSet.of(), List.of(), true),
                new PackSelectionConfig(true, Pack.Position.BOTTOM, false));
        event.addRepositorySource(packs -> packs.accept(pack));
        // The game asks for packs more than once in a session; the log says it once.
        if (LOGGED.compareAndSet(false, true)) {
            LOGGER.info("Etched's templates in data/{}/{} are served as {}:{}/, {} of them", MOD, OLD_FOLDER, MOD,
                    NEW_FOLDER, count(templates));
        }
    }

    /** Etched's folder of templates under the old name, or null when there is nothing to serve. */
    @Nullable
    private static Path oldFolder() {
        IModFileInfo file = ModList.get().getModFileById(MOD);
        if (file == null) {
            return null;
        }
        Path old = file.getFile().findResource("data", MOD, OLD_FOLDER);
        Path current = file.getFile().findResource("data", MOD, NEW_FOLDER);
        return Files.isDirectory(old) && !Files.isDirectory(current) ? old : null;
    }

    private static long count(Path templates) {
        try (Stream<Path> files = Files.walk(templates)) {
            return files.filter(EtchedStructures::isTemplate).count();
        } catch (IOException e) {
            return 0;
        }
    }

    private static boolean isTemplate(Path file) {
        return Files.isRegularFile(file) && file.getFileName().toString().endsWith(EXTENSION);
    }

    /** The pack: Etched's templates under the folder name the game reads, and nothing else. */
    private static final class Templates extends AbstractPackResources {
        private final Path root;

        Templates(PackLocationInfo location, Path root) {
            super(location);
            this.root = root;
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
            if (type != PackType.SERVER_DATA || !MOD.equals(location.getNamespace())) {
                return null;
            }
            Path file = inOldFolder(location.getPath());
            return file != null && isTemplate(file) ? IoSupplier.create(file) : null;
        }

        @Override
        public void listResources(PackType type, String namespace, String path, ResourceOutput output) {
            if (type != PackType.SERVER_DATA || !MOD.equals(namespace)) {
                return;
            }
            Path start = inOldFolder(path);
            if (start == null || !Files.isDirectory(start)) {
                return;
            }
            try (Stream<Path> files = Files.walk(start)) {
                files.filter(EtchedStructures::isTemplate).forEach(file -> {
                    String below = root.relativize(file).toString().replace(file.getFileSystem().getSeparator(), "/");
                    ResourceLocation id = ResourceLocation.tryBuild(MOD, NEW_FOLDER + "/" + below);
                    if (id != null) {
                        output.accept(id, IoSupplier.create(file));
                    }
                });
            } catch (IOException e) {
                LOGGER.warn("Etched's templates below {} can't be listed: {}", path, e.toString());
            }
        }

        /**
         * The file or folder in Etched's old folder for a path the game asks for, {@code structure} or
         * {@code structure/...}; null for any other path and for one that would leave the folder.
         */
        @Nullable
        private Path inOldFolder(String path) {
            if (path.equals(NEW_FOLDER)) {
                return root;
            }
            if (!path.startsWith(NEW_FOLDER + "/")) {
                return null;
            }
            Path target = root.resolve(path.substring(NEW_FOLDER.length() + 1)).normalize();
            return target.startsWith(root) ? target : null;
        }

        @Override
        public Set<String> getNamespaces(PackType type) {
            return type == PackType.SERVER_DATA ? Set.of(MOD) : Set.of();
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
