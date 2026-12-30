package io.github.cosmiobeans.cosmiocraft.client;

import java.util.Locale;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;

/**
 * Names for places. A dimension is named by the text {@code cosmiocraft.dimension.<namespace>.<path>}, which the mod has
 * for the dimensions of the pack, and otherwise by its id's words.
 */
public final class PlaceNames {
    private PlaceNames() {
    }

    public static Component dimension(ResourceLocation dimension) {
        String key = "cosmiocraft.dimension." + dimension.getNamespace() + "." + dimension.getPath();
        return I18n.exists(key) ? Component.translatable(key) : Component.literal(plain(dimension.getPath()));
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
