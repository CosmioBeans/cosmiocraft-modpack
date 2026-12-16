package io.github.cosmiobeans.cosmiocraft.client.mixin;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import net.minecraft.client.renderer.block.model.BakedQuad;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * Sophisticated Storage (1.6.27) turns the pictures of a barrel's items to the side the barrel faces after making
 * them, and Sodium (0.8.13) notes how a picture lies only while it is made. On barrels facing east, west, up or down
 * the note is wrong, and with smooth lighting off Sodium then takes the light from inside the barrel: the pictures are
 * black. Making each finished picture once more has Sodium note how it really lies. Applies only with Sophisticated
 * Storage, and leaves a later one without this method as it is.
 */
@Pseudo
@Mixin(targets = "net.p3pp3rf1y.sophisticatedstorage.client.render.BarrelBakedModelBase")
abstract class BarrelPicturesMixin {
    @ModifyArg(method = "addRenderedItemSide",
            at = @At(value = "INVOKE", target = "Ljava/util/List;addAll(Ljava/util/Collection;)Z"), require = 0)
    private Collection<BakedQuad> cosmiocraft$madeAsTheyLie(Collection<BakedQuad> pictures) {
        List<BakedQuad> made = new ArrayList<>(pictures.size());
        for (BakedQuad picture : pictures) {
            made.add(new BakedQuad(picture.getVertices(), picture.getTintIndex(), picture.getDirection(),
                    picture.getSprite(), picture.isShade(), picture.hasAmbientOcclusion()));
        }
        return made;
    }
}
