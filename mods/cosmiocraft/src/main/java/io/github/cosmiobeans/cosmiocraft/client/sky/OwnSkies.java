package io.github.cosmiobeans.cosmiocraft.client.sky;

import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.Level;

/**
 * Says which worlds have a sky of their own. ATMOSPHERICS (2.6.5) draws its sky, fog colors and fog distances in every
 * world whose sky is of the normal type, over the one the world's own mod draws: without this, the planets of Northstar
 * have no stars and no Earth, and the Aether and the Twilight Forest lose their skies. It keeps the game's own
 * worlds, except while a rocket leaves the Overworld. None of this has a switch: it gives each world its own mod's
 * sky back, where {@link Skies} has the skies the pack draws.
 */
public final class OwnSkies {
    private OwnSkies() {
    }

    /** True while the player is in a world that another mod draws the sky of. */
    public static boolean here() {
        ClientLevel level = Minecraft.getInstance().level;
        return level != null && has(level);
    }

    public static boolean has(ClientLevel level) {
        return !ResourceLocation.DEFAULT_NAMESPACE.equals(level.dimension().location().getNamespace())
                || NorthstarSky.inFlight();
    }

    /** True for the Moon, Mercury and the orbits ({@link SpaceSky}), where no weather can be seen. */
    public static boolean airless(Level level) {
        return Skies.SPACE.worlds().contains(level.dimension().location());
    }
}
