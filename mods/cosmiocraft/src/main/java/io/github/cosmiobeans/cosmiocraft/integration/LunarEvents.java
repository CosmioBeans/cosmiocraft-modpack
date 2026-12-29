package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.Optional;
import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.stats.Stats;
import net.minecraft.world.level.Level;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.StatAwardEvent;
import org.slf4j.Logger;

/**
 * Enhanced Celestials' lunar events as the advancement triggers {@code cosmiocraft:lunar_event_ended} and
 * {@code cosmiocraft:enchanted_during_lunar_event}. Its change listener reports each change of a dimension's lunar
 * event; when one other than the ordinary moon ends, every living player in that dimension who is not a spectator
 * gets the first trigger. Enchanting at a table (the statistic {@code minecraft:enchant_item}) while an event is up
 * fires the second. Both go through reflection, so Enhanced Celestials stays off the build and the mod works without
 * it.
 */
public final class LunarEvents {
    public static final String MOD_ID = "enhancedcelestials2core";
    /** The ordinary moon: Enhanced Celestials' event for nights without one. */
    public static final ResourceLocation NO_EVENT = ResourceLocation.fromNamespaceAndPath(MOD_ID, "default");
    static final String EVENTS = "dev.corgitaco.enhancedcelestials2core.api.EnhancedCelestialsEvents";
    static final String LISTENER = "dev.corgitaco.enhancedcelestials2core.api.lunarevent.LunarEventChangeListener";
    static final String MAIN = "dev.corgitaco.enhancedcelestials2core.EnhancedCelestials";
    static final String FORECAST = "dev.corgitaco.enhancedcelestials2core.api.lunarevent.LunarForecast";
    private static final Logger LOGGER = LogUtils.getLogger();
    private static volatile Method forecastOf;
    private static volatile Method currentEvent;

    private LunarEvents() {
    }

    public static void register(IEventBus modBus) {
        if (ModList.get().isLoaded(MOD_ID)) {
            modBus.addListener(FMLCommonSetupEvent.class, event -> event.enqueueWork(LunarEvents::listen));
            NeoForge.EVENT_BUS.addListener(StatAwardEvent.class, LunarEvents::statAwarded);
        }
    }

    private static void listen() {
        try {
            Class<?> listenerType = Class.forName(LISTENER);
            Object listener = Proxy.newProxyInstance(listenerType.getClassLoader(), new Class<?>[] {listenerType},
                    (proxy, method, args) -> switch (method.getName()) {
                        case "onLunarEventChanged" -> {
                            if (args != null && args.length == 3 && args[0] instanceof ServerLevel level) {
                                changed(level, id(args[1]));
                            }
                            yield null;
                        }
                        case "equals" -> proxy == args[0];
                        case "hashCode" -> System.identityHashCode(proxy);
                        case "toString" -> "CosmioCraft lunar event listener";
                        default -> null;
                    });
            Class.forName(EVENTS).getMethod("registerLunarEventChanged", listenerType).invoke(null, listener);
            forecastOf = Class.forName(MAIN).getMethod("lunarForecastWorldData", Level.class);
            currentEvent = Class.forName(FORECAST).getMethod("currentLunarEventHolder");
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            LOGGER.warn("CosmioCraft: Enhanced Celestials' lunar events were not found; they grant no advancements", e);
        }
    }

    /** A dimension's lunar event changed; {@code ended} is the one that was up before (null when unknown). */
    static void changed(ServerLevel level, ResourceLocation ended) {
        if (ended == null || ended.equals(NO_EVENT)) {
            return;
        }
        for (ServerPlayer player : level.players()) {
            if (player.isAlive() && !player.isSpectator()) {
                Triggers.LUNAR_EVENT_ENDED.get().trigger(player, ended);
            }
        }
    }

    private static void statAwarded(StatAwardEvent event) {
        if (event.getEntity() instanceof ServerPlayer player && event.getStat().getType() == Stats.CUSTOM
                && Stats.ENCHANT_ITEM.equals(event.getStat().getValue())) {
            ResourceLocation now = current(player.serverLevel());
            if (now != null && !now.equals(NO_EVENT)) {
                Triggers.ENCHANTED_DURING_LUNAR_EVENT.get().trigger(player, now);
            }
        }
    }

    /**
     * The dimension's current lunar event, or null when Enhanced Celestials has none for it. A player's game knows it
     * too: Enhanced Celestials sends each world's events to the games in it.
     */
    public static ResourceLocation current(Level level) {
        Method forecast = forecastOf;
        Method event = currentEvent;
        if (forecast == null || event == null) {
            return null;
        }
        try {
            if (forecast.invoke(null, level) instanceof Optional<?> found && found.isPresent()) {
                return id(event.invoke(found.get()));
            }
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.debug("CosmioCraft: the current lunar event could not be read", e);
        }
        return null;
    }

    /** A registry holder's id, or null. */
    private static ResourceLocation id(Object holder) {
        return holder instanceof Holder<?> h ? h.unwrapKey().map(ResourceKey::location).orElse(null) : null;
    }
}
