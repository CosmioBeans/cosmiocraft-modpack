package io.github.cosmiobeans.cosmiocraft;

import java.util.Locale;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceLocation;

/**
 * Names for places. A dimension is named by the text {@code cosmiocraft.dimension.<namespace>.<path>}, which the mod has
 * for the dimensions of the pack, and otherwise by its id's words. A name that a server sends is in the language of
 * the game that shows it.
 */
public final class PlaceNames {
    private PlaceNames() {
    }

    public static MutableComponent dimension(ResourceLocation dimension) {
        return Component.translatableWithFallback("cosmiocraft.dimension." + dimension.getNamespace() + "."
                + dimension.getPath(), plain(dimension.getPath()));
    }

    /** A name from an id's path: {@code the_deep_end} is "The Deep End". */
    public static String plain(String path) {
        StringBuilder name = new StringBuilder();
        for (String word : path.replace('/', '_').split("_")) {
            if (!word.isEmpty()) {
                name.append(name.isEmpty() ? "" : " ").append(word.substring(0, 1).toUpperCase(Locale.ROOT))
                        .append(word.substring(1));
            }
        }
        return name.toString();
    }
}
