package io.github.cosmiobeans.cosmiocraft.client.sky;

import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.Level;

/**
 * Says which worlds have a sky of their own. ATMOSPHERICS (2.6.5) draws its sky, fog colors and fog distances in every
 * world whose sky is of the normal type, over the one the world's own mod draws: without this, the planets of Northstar
 * have no stars and no Earth, and the Aether and the Twilight Forest lose their skies. It keeps the game's own
 * worlds, except while a rocket leaves the Overworld.
 */
public final class OwnSkies {
    /** Northstar's worlds without air, where no weather can be seen. */
    private static final Set<ResourceLocation> AIRLESS = Stream.of("moon", "mercury", "earth_orbit", "mars_orbit",
                    "mercury_orbit", "venus_orbit")
            .map(path -> ResourceLocation.fromNamespaceAndPath("northstar", path)).collect(Collectors.toSet());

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

    /** True for the Moon, Mercury and the orbits. */
    public static boolean airless(Level level) {
        return AIRLESS.contains(level.dimension().location());
    }
}
