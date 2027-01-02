package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.mojang.logging.LogUtils;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * Create's Ponder scenes: whether an item has some, and showing them. Ponder comes inside Create's file and has no place
 * of its own to build against, so it is asked by the names of its classes. Render thread only.
 */
final class Scenes {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String INDEX = "net.createmod.ponder.foundation.PonderIndex";
    private static final String ACCESS = "net.createmod.ponder.api.registration.SceneRegistryAccess";
    private static final String WINDOW = "net.createmod.ponder.foundation.ui.PonderUI";

    private Scenes() {
    }

    static boolean has(String item) {
        ResourceLocation id = ResourceLocation.tryParse(item);
        if (id == null || !ModList.get().isLoaded("ponder")) {
            return false;
        }
        try {
            Object scenes = Class.forName(INDEX).getMethod("getSceneAccess").invoke(null);
            return (boolean) Class.forName(ACCESS).getMethod("doScenesExistForId", ResourceLocation.class).invoke(scenes, id);
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            LOGGER.debug("CosmioCraft: Ponder's scenes can't be asked for", e);
            return false;
        }
    }

    static void show(String item) {
        try {
            Object window = Class.forName(WINDOW).getMethod("of", ResourceLocation.class)
                    .invoke(null, ResourceLocation.parse(item));
            Minecraft.getInstance().setScreen((Screen) window);
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            LOGGER.warn("CosmioCraft: the scenes of {} can't be shown: {}", item, e.toString());
        }
    }
}
