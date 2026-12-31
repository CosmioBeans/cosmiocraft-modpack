package io.github.cosmiobeans.cosmiocraft.integration;

import java.util.List;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.InterModComms;
import net.neoforged.fml.ModList;
import net.neoforged.fml.event.lifecycle.InterModEnqueueEvent;

/**
 * Keeps Carry On from lifting the blocks of Create's add-ons. Carry On lifts any block with data of its own and sets
 * it down elsewhere with that data, which for a machine of Create still names its old place: the shaft that drives
 * it, the tank it is a part of, the track it watches. Carry On leaves Create's own blocks alone for that reason, and
 * those of every add-on whose id begins with "create". The add-ons in {@link #ADD_ONS} have ids of another kind, so
 * this mod names them to Carry On with the message Carry On reads for it. A wrench takes such a block along instead.
 *
 * <p>{@code tools/check-mods.py} fails for an add-on of Create with blocks of this kind that is missing here.
 */
public final class CarriedBlocks {
    private static final String CARRY_ON = "carryon";
    private static final String MESSAGE = "blacklistBlock";
    /** The ids of the add-ons, which are also the names their blocks begin with. */
    static final List<String> ADD_ONS = List.of("northstar", "railways", "sliceanddice", "trading_floor");

    private CarriedBlocks() {
    }

    public static void register(IEventBus modBus) {
        if (ModList.get().isLoaded(CARRY_ON)) {
            modBus.addListener((InterModEnqueueEvent event) -> ADD_ONS.stream().filter(ModList.get()::isLoaded)
                    .forEach(mod -> InterModComms.sendTo(CARRY_ON, MESSAGE, () -> mod + ":*")));
        }
    }
}
