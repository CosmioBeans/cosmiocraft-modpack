package io.github.cosmiobeans.cosmiocraft.client.refusal;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionRecorder;
import io.github.cosmiobeans.cosmiocraft.client.title.TitleServerLine;
import io.github.cosmiobeans.cosmiocraft.refusal.RefusalFacts;
import java.lang.reflect.Field;
import java.util.Collections;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.WeakHashMap;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.DisconnectedScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.client.gui.ModMismatchDisconnectedScreen;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * Puts a {@link RefusalScreen} in front of a refused join. Two screens count as a refusal:
 * <ul>
 * <li>NeoForge's {@link ModMismatchDisconnectedScreen}, which a refused game gets with the list of failed channels.
 * Its fields are private, so they are read by name, and the screen works with less when that fails.</li>
 * <li>The game's plain {@link DisconnectedScreen} while joining, when its text is the CosmioCraft server tools'
 * refusal ("... CosmioCraft 1.2.2 ...").</li>
 * </ul>
 */
public final class RefusalScreens {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Screens the Details button opened: shown as they are. */
    private static final Set<Screen> SHOWN_AS_THEY_ARE = Collections.newSetFromMap(new WeakHashMap<>());

    private RefusalScreens() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(RefusalScreens::onOpening);
    }

    static void openDetails(Minecraft minecraft, Screen details) {
        SHOWN_AS_THEY_ARE.add(details);
        minecraft.setScreen(details);
    }

    private static void onOpening(ScreenEvent.Opening event) {
        Screen next = event.getNewScreen();
        if (next == null || next instanceof RefusalScreen || SHOWN_AS_THEY_ARE.contains(next)) {
            return;
        }
        if (next instanceof ModMismatchDisconnectedScreen mismatch) {
            @SuppressWarnings("unchecked")
            Map<net.minecraft.resources.ResourceLocation, net.minecraft.network.chat.Component> failures =
                    field(mismatch, ModMismatchDisconnectedScreen.class, "mismatchedChannelData", Map.class).orElse(Map.of());
            Optional<Screen> parent = field(mismatch, ModMismatchDisconnectedScreen.class, "parent", Screen.class);
            RefusalFacts facts = RefusalFacts.read(failures);
            Optional<String> serverVersion = facts.serverVersion()
                    .or(() -> parent.flatMap(RefusalScreens::versionInScreen))
                    .or(RefusalScreens::versionFromLastPing);
            Screen back = parent.flatMap(RefusalScreens::backOf).orElseGet(RefusalScreens::serverList);
            event.setNewScreen(new RefusalScreen(mismatch, back, serverVersion, CosmioCraft.identity().version(), facts.packDiffers()));
            LOGGER.info("CosmioCraft: refused join; server pack {}, this game {}, fingerprints {} and {}",
                    serverVersion.orElse("unknown"), CosmioCraft.identity().version().orElse("unknown"),
                    facts.serverFingerprint().orElse("unknown"), CosmioCraft.identity().fingerprint());
        } else if (next.getClass() == DisconnectedScreen.class && isJoining()) {
            Optional<String> serverVersion = versionInScreen(next);
            if (serverVersion.isPresent()) {
                Screen back = backOf(next).orElseGet(RefusalScreens::serverList);
                event.setNewScreen(new RefusalScreen(next, back, serverVersion, CosmioCraft.identity().version(), false));
            }
        }
    }

    private static boolean isJoining() {
        SessionRecorder recorder = SessionRecorder.get();
        return recorder != null && recorder.isJoining();
    }

    /** The CosmioCraft version a disconnect screen's text names, as the CosmioCraft server tools write it. */
    private static Optional<String> versionInScreen(Screen screen) {
        return screen instanceof DisconnectedScreen ? RefusalFacts.versionInText(screen.getNarrationMessage().getString()) : Optional.empty();
    }

    private static Optional<String> versionFromLastPing() {
        SessionRecorder recorder = SessionRecorder.get();
        return recorder == null ? Optional.empty() : TitleServerLine.lastKnownPack(recorder.lastServerAddress());
    }

    /** Where a disconnect screen's own button goes: the screen the join started from. */
    private static Optional<Screen> backOf(Screen screen) {
        return screen instanceof DisconnectedScreen ? field(screen, DisconnectedScreen.class, "parent", Screen.class) : Optional.empty();
    }

    private static Screen serverList() {
        return new JoinMultiplayerScreen(new TitleScreen());
    }

    private static <T> Optional<T> field(Object owner, Class<?> declaringClass, String name, Class<T> type) {
        try {
            Field field = declaringClass.getDeclaredField(name);
            field.setAccessible(true);
            Object value = field.get(owner);
            return type.isInstance(value) ? Optional.of(type.cast(value)) : Optional.empty();
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.debug("CosmioCraft: can't read {}.{}", declaringClass.getSimpleName(), name, e);
            return Optional.empty();
        }
    }
}
