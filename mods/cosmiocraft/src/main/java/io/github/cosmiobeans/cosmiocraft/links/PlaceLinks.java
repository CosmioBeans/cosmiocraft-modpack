package io.github.cosmiobeans.cosmiocraft.links;

import io.github.cosmiobeans.cosmiocraft.PlaceNames;
import io.github.cosmiobeans.cosmiocraft.links.PlaceText.Place;
import java.util.Collection;
import java.util.List;
import javax.annotation.Nullable;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;

/**
 * Place links in chat, the server's side. Coordinates in curly brackets in a player's chat message ({@link PlaceText})
 * become a link for every player: the numbers in the pack's link color, after the dimension's name where that isn't the
 * Overworld. A click opens the map of the player who clicks at that place ({@code client/map/PlaceClicks}); in a game
 * without the pack's mod it copies the numbers, which is all the game itself can do. A click with Shift writes the
 * place into the chat line, to send it on. {@link ItemLinks} puts the links into a message together with its others.
 */
public final class PlaceLinks {
    /** What a place without a dimension of its own, or with a dimension's name, is in; null for a name that is none. */
    @FunctionalInterface
    public interface Dimensions {
        @Nullable
        ResourceLocation find(@Nullable String name);
    }

    private PlaceLinks() {
    }

    /**
     * The dimensions of a player's message: without a name the player's own, and otherwise one of the server's, by its
     * id, by the game's own {@code the_nether}, or by its path alone where no other dimension has the same.
     */
    public static Dimensions of(ServerPlayer player) {
        return name -> name == null ? player.level().dimension().location()
                : find(name, player.server.levelKeys().stream().map(ResourceKey::location).toList());
    }

    @Nullable
    public static ResourceLocation find(String name, Collection<ResourceLocation> dimensions) {
        ResourceLocation id = ResourceLocation.tryParse(name);
        if (id != null && dimensions.contains(id)) {
            return id;
        }
        List<ResourceLocation> same = name.indexOf(':') >= 0 ? List.of()
                : dimensions.stream().filter(dimension -> dimension.getPath().equals(name)).toList();
        return same.size() == 1 ? same.get(0) : null;
    }

    /** Adds a text to a message, its places as links, and its web addresses too where {@code web} says so. True when it had one. */
    static boolean append(MutableComponent message, String text, boolean web, Dimensions dimensions) {
        boolean linked = false;
        int from = 0;
        for (PlaceText.Token token : PlaceText.tokens(text)) {
            ResourceLocation dimension = dimensions.find(token.place().dimension());
            if (dimension == null) {
                continue;
            }
            linked |= plain(message, text.substring(from, token.start()), web);
            message.append(link(token.place(), dimension));
            linked = true;
            from = token.end();
        }
        return linked | plain(message, text.substring(from), web);
    }

    private static boolean plain(MutableComponent message, String text, boolean web) {
        if (text.isEmpty()) {
            return false;
        }
        if (web) {
            return WebLinks.append(message, text);
        }
        message.append(Component.literal(text));
        return false;
    }

    /** A link to a place of a chat message, with the dimension's name in front of it where that isn't the Overworld. */
    static MutableComponent link(Place place, ResourceLocation dimension) {
        MutableComponent name = PlaceNames.dimension(dimension);
        MutableComponent text = dimension.equals(Level.OVERWORLD.location()) ? Component.empty()
                : name.copy().append(" ");
        Component hover = name.append("\n")
                .append(Component.translatableWithFallback("cosmiocraft.links.map", "Opens the map there."));
        return text.append(link(place, dimension, hover));
    }

    /** The numbers of a place as a link, with that text when the mouse is over them. */
    public static MutableComponent link(Place place, ResourceLocation dimension, Component hover) {
        return Component.literal("[" + place.numbers(", ") + "]").withStyle(style -> style.withColor(WebLinks.COLOR)
                .withClickEvent(new ClickEvent(ClickEvent.Action.COPY_TO_CLIPBOARD, place.numbers(" ")))
                .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, hover))
                .withInsertion(new Place(place.x(), place.y(), place.z(), name(dimension)).written()));
    }

    /** A dimension's id as a place is written with it: the game's own without their {@code minecraft:}. */
    public static String name(ResourceLocation dimension) {
        return dimension.getNamespace().equals(ResourceLocation.DEFAULT_NAMESPACE) ? dimension.getPath()
                : dimension.toString();
    }
}
