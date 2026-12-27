package io.github.cosmiobeans.cosmiocraft.spawn;

import com.mojang.logging.LogUtils;
import java.util.List;
import java.util.Optional;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobCategory;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.common.world.BiomeModifier;
import net.neoforged.neoforge.event.entity.EntityTravelToDimensionEvent;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import net.neoforged.neoforge.registries.NeoForgeRegistries;
import org.slf4j.Logger;

/**
 * Keeps wild monsters from walking into a dimension that {@link OwnSpawns} leaves to its own mobs. A portal takes
 * any mob that steps into it, so a creeper that follows a player into the Aether's portal arrives there without ever
 * spawning there, and no rule on spawns stops it. A monster from a mod outside a rule's {@code mobs_of} stays behind
 * when it would travel to a dimension of a mod in that rule's {@code biomes_of}; the two lists serve for both. A
 * monster that never despawns (one with a name tag, or one holding an item it picked up) travels as before, so a
 * player can still bring one along. Animals, villagers and other mobs that are not monsters are not held back, and
 * a rule with {@code monsters_enter} holds no monster back.
 */
public final class OwnDimensions {
    private static final Logger LOGGER = LogUtils.getLogger();

    private OwnDimensions() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(EntityTravelToDimensionEvent.class, OwnDimensions::onTravel);
        // One line a start, so a log shows that the rules on spawns found something to take out.
        NeoForge.EVENT_BUS.addListener(ServerStartedEvent.class, event -> {
            int takenOut = OwnSpawns.takenOut();
            if (takenOut > 0) {
                LOGGER.info("CosmioCraft: {} spawns of other mods' mobs taken out of dimensions that keep their own",
                        takenOut);
            }
        });
    }

    private static void onTravel(EntityTravelToDimensionEvent event) {
        if (!(event.getEntity() instanceof Mob mob) || mob.level().isClientSide()
                || mob.getType().getCategory() != MobCategory.MONSTER || mob.isPersistenceRequired()) {
            return;
        }
        Optional<Registry<BiomeModifier>> modifiers =
                mob.level().registryAccess().registry(NeoForgeRegistries.Keys.BIOME_MODIFIERS);
        if (modifiers.isEmpty()) {
            return;
        }
        List<OwnSpawns> rules = modifiers.get().stream()
                .filter(OwnSpawns.class::isInstance).map(OwnSpawns.class::cast).toList();
        String mobMod = BuiltInRegistries.ENTITY_TYPE.getKey(mob.getType()).getNamespace();
        if (!mayEnter(mobMod, event.getDimension().location().getNamespace(), rules)) {
            event.setCanceled(true);
        }
    }

    /** Whether a wild monster of {@code mobMod} may travel to a dimension of {@code dimensionMod} under the rules. */
    public static boolean mayEnter(String mobMod, String dimensionMod, List<OwnSpawns> rules) {
        for (OwnSpawns rule : rules) {
            if (!rule.monstersEnter() && rule.biomesOf().contains(dimensionMod)
                    && !OwnSpawns.stays(mobMod, rule.mobsOf())) {
                return false;
            }
        }
        return true;
    }
}
