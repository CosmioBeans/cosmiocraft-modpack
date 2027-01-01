package io.github.cosmiobeans.cosmiocraft.client.map;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Place;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * The other players on Xaero's Minimap (26.6) and Xaero's World Map (1.47), however far away they are: a face in a frame
 * of the player's color. Both maps show a player who is near by themselves, and take the places of others from any mod
 * that registers as a source. This one tells them what the server told ({@link OtherPlayers}). The sources are made by
 * reflection, so the mod builds and runs without the maps.
 */
public final class MapPlayers {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String SOURCE = "cosmiocraft";
    private static boolean registered;

    /**
     * A player as a map holds on to one: the same object for as long as the place is known, and with the last place for
     * the moment a map still draws someone who has left.
     */
    private static final class Marker {
        private final UUID id;
        private volatile Place place;

        Marker(UUID id) {
            this.id = id;
        }
    }

    private MapPlayers() {
    }

    public static void register() {
        // The maps have set themselves up by the first join.
        NeoForge.EVENT_BUS.addListener(ClientPlayerNetworkEvent.LoggingIn.class, event -> {
            if (!registered) {
                registered = true;
                tell("xaerominimap", () -> {
                            Class<?> minimap = Class.forName("xaero.common.HudMod");
                            return minimap.getMethod("getPlayerTrackerSystemManager").invoke(minimap.getField("INSTANCE").get(null));
                        },
                        "xaero.hud.minimap.player.tracker.system.IRenderedPlayerTracker",
                        "xaero.hud.minimap.player.tracker.system.ITrackedPlayerReader");
                tell(WorldMapAt.MOD_ID, () -> Class.forName("xaero.map.WorldMap").getField("playerTrackerSystemManager").get(null),
                        "xaero.map.radar.tracker.system.IPlayerTrackerSystem",
                        "xaero.map.radar.tracker.system.ITrackedPlayerReader");
            }
        });
    }

    private interface Manager {
        Object get() throws ReflectiveOperationException;
    }

    private static void tell(String mod, Manager manager, String source, String reader) {
        if (!ModList.get().isLoaded(mod)) {
            return;
        }
        try {
            Class<?> type = Class.forName(source);
            Object to = manager.get();
            to.getClass().getMethod("register", String.class, type)
                    .invoke(to, SOURCE, source(type, Class.forName(reader), OtherPlayers::places));
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: {} doesn't show players who are far away: {}", mod, e.toString());
        }
    }

    /** A map's source of players: one of its {@code type}, with a reader of its {@code readerType}. */
    static Object source(Class<?> type, Class<?> readerType, Supplier<Map<UUID, Place>> places) {
        Map<UUID, Marker> markers = new ConcurrentHashMap<>();
        Object reader = proxy(readerType, (self, method, arguments) -> {
            Marker marker = (Marker) arguments[0];
            return switch (method.getName()) {
                case "getId" -> marker.id;
                case "getX" -> marker.place.position().x;
                case "getY" -> marker.place.position().y;
                case "getZ" -> marker.place.position().z;
                case "getDimension" -> marker.place.dimension();
                default -> throw new UnsupportedOperationException(method.toString());
            };
        });
        return proxy(type, (self, method, arguments) -> switch (method.getName()) {
            case "getReader" -> reader;
            case "getTrackedPlayerIterator" -> {
                Map<UUID, Place> now = places.get();
                markers.keySet().retainAll(now.keySet());
                now.forEach((id, place) -> markers.computeIfAbsent(id, Marker::new).place = place);
                yield markers.values().iterator();
            }
            default -> throw new UnsupportedOperationException(method.toString());
        });
    }

    private static Object proxy(Class<?> type, InvocationHandler handler) {
        return Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[] {type}, (self, method, arguments) -> {
            if (method.getDeclaringClass() == Object.class) {
                return switch (method.getName()) {
                    case "equals" -> self == arguments[0];
                    case "hashCode" -> System.identityHashCode(self);
                    default -> SOURCE;
                };
            }
            return handler.invoke(self, method, arguments);
        });
    }
}
