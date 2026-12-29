package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.hud.HudPlace;
import io.github.cosmiobeans.cosmiocraft.client.hud.HudPlaces;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * A player's game only, with FTB Quests: the pinned quests on the HUD stand the HUD's margin from the window's edge.
 * FTB Quests sets them in from the edge by two settings of its own, 2 pixels each as it comes; here each counts as the
 * margin where it is less, so a player's larger one holds. The two are the last numbers FTB Quests hands to the
 * method that places the panel. With another FTB Quests nothing changes, and the pack's check of the HUD
 * ({@code tools/check-hud.py}) finds the pinned quests at the edge again.
 */
@Pseudo
@Mixin(targets = "dev.ftb.mods.ftbquests.client.PinnedQuestsTracker")
abstract class PinnedQuestsEdgeMixin {
    private static final String PLACED = "Ldev/ftb/mods/ftblibrary/util/PanelPositioning;getPanelPos(IIIIII)"
            + "Ldev/ftb/mods/ftblibrary/util/PanelPositioning$PanelPos;";

    @ModifyArg(method = "render", at = @At(value = "INVOKE", target = PLACED), index = 4, require = 0)
    private int cosmiocraft$fromTheSide(int inset) {
        return HudPlace.inset(inset, HudPlaces.margin());
    }

    @ModifyArg(method = "render", at = @At(value = "INVOKE", target = PLACED), index = 5, require = 0)
    private int cosmiocraft$fromTheTop(int inset) {
        return HudPlace.inset(inset, HudPlaces.margin());
    }
}
