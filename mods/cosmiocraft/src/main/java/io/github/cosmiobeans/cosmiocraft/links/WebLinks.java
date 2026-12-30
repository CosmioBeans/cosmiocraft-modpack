package io.github.cosmiobeans.cosmiocraft.links;

import java.util.List;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.GameRules;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;

/**
 * Web links in chat, the server's side. A web address in a player's chat message ({@link WebText}) becomes a link
 * for every player: the address as it was written, underlined in the pack's link color. A click opens it the way the
 * game opens any link, so the game asks first and its two chat settings for links count in each player's game; the
 * mouse over it shows the whole address, and a click with Shift writes it into the chat line.
 *
 * <p>A link's text is always its address: a message can't name one site and open another. The game rule
 * {@code chatWebLinks} switches the links off for a world; an address is text then, as in the game itself.
 * {@link ItemLinks} puts the links into a message together with its item links.
 */
public final class WebLinks {
    /** The pack's link color, which every link the mod writes in chat has. */
    public static final int COLOR = 0x56D690;
    /** Set as the mod is set up; until then the rule counts as on. */
    private static volatile GameRules.Key<GameRules.BooleanValue> rule;

    private WebLinks() {
    }

    public static void register(IEventBus modBus) {
        // The game's list of rules is not made for mods that load side by side: the rule joins it on the main thread.
        modBus.addListener(FMLCommonSetupEvent.class, event -> event.enqueueWork(() -> rule = GameRules
                .register("chatWebLinks", GameRules.Category.CHAT, GameRules.BooleanValue.create(true))));
    }

    /** The game rule, or null before the mod is set up. */
    public static GameRules.Key<GameRules.BooleanValue> rule() {
        return rule;
    }

    /** Whether the game rule lets a server make links of the addresses in its chat. */
    public static boolean on(MinecraftServer server) {
        GameRules.BooleanValue value = rule == null ? null : server.getGameRules().getRule(rule);
        return value == null || value.get();
    }

    /** Adds a text to a message, its web addresses as links. True when it had one. */
    public static boolean append(MutableComponent message, String text) {
        List<WebText.Address> addresses = WebText.addresses(text);
        int from = 0;
        for (WebText.Address address : addresses) {
            if (address.start() > from) {
                message.append(Component.literal(text.substring(from, address.start())));
            }
            message.append(link(text.substring(address.start(), address.end()), address.page()));
            from = address.end();
        }
        if (from < text.length()) {
            message.append(Component.literal(text.substring(from)));
        }
        return !addresses.isEmpty();
    }

    /** A link: the address as it was written, which opens its page. */
    public static MutableComponent link(String written, String page) {
        return Component.literal(written).withStyle(style -> style.withColor(COLOR).withUnderlined(true)
                .withClickEvent(new ClickEvent(ClickEvent.Action.OPEN_URL, page))
                .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, Component.literal(page)))
                .withInsertion(written));
    }
}
