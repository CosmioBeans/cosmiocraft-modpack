package io.github.cosmiobeans.cosmiocraft.client.guide;

import guideme.Guide;
import guideme.Guides;
import guideme.GuidesCommon;
import guideme.PageAnchor;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.resources.ResourceLocation;

/**
 * The manuals that mods write for GuideME, as Applied Energistics 2 does: which there are, and opening one at a page.
 * Nothing may name this class unless GuideME is in the game.
 */
final class ManualPages {
    private ManualPages() {
    }

    /** The manuals in the game: each one's id, its mod and the folder its pages are in. */
    static List<GuideReader.Manual> manuals() {
        List<GuideReader.Manual> manuals = new ArrayList<>();
        for (Guide guide : Guides.getAll()) {
            manuals.add(new GuideReader.Manual(guide.getId().toString(), guide.getDefaultNamespace(),
                    guide.getContentRootFolder()));
        }
        return manuals;
    }

    static void open(ResourceLocation manual, ResourceLocation page) {
        LocalPlayer player = Minecraft.getInstance().player;
        if (player != null) {
            GuidesCommon.openGuide(player, manual, PageAnchor.page(page));
        }
    }
}
