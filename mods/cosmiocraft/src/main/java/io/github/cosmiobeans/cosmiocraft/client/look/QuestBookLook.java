package io.github.cosmiobeans.cosmiocraft.client.look;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import net.minecraft.resources.ResourceLocation;

/**
 * The quest book in the dark look. FTB Quests draws its book from a theme file and from white shapes that it colors
 * itself, so the look reaches it in three ways:
 *
 * <ul>
 * <li>the mod's own theme file, {@code assets/ftbquests/ftb_quests_theme.txt}, which FTB Quests reads after its own
 * from whatever pack holds one: the sky behind the quests, the panels, and every color of text, rims and lines;
 * <li>three pictures that file names, in {@code assets/cosmiocraft/textures/gui/quest_book}, drawn by
 * {@code tools/draw-brand.py}: the sky with its stars, a panel's sky without them, and a panel's frame with the
 * grass on its top edge;
 * <li>the shapes of the quests, which take the night's blues as the game reads them
 * ({@link LookSettings#OWN_COLORS}).
 * </ul>
 *
 * <p>The theme file is a resource like any other, and a resource pack's own theme file still comes after it. With
 * the dark look off the mod's file is served empty, and the book keeps the colors FTB Quests gives it.
 */
final class QuestBookLook {
    /** The theme file, in the place where FTB Quests looks for one in every pack. */
    static final ResourceLocation THEME = ResourceLocation.fromNamespaceAndPath("ftbquests", "ftb_quests_theme.txt");
    /** The name the game gives the pack of this mod's own files. */
    static final String OWN_PACK = "mod/" + CosmioCraft.MOD_ID;

    private QuestBookLook() {
    }

    /** Whether a file of a pack is this mod's theme file for the quest book. */
    static boolean isOwnTheme(String pack, ResourceLocation location) {
        return OWN_PACK.equals(pack) && THEME.equals(location);
    }

    /** A theme file without a line, which changes nothing in the book. */
    static InputStream noTheme() {
        return new ByteArrayInputStream(new byte[0]);
    }
}
