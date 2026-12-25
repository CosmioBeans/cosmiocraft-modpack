package io.github.cosmiobeans.cosmiocraft.client.mixin;

import java.util.function.BiFunction;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.util.FormattedCharSequence;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * A player's game only: what colors a text field's text, which the game lets a screen set and not read. The chat
 * line's is the game's coloring of commands; the list of item links adds the color of a link to it.
 */
@Mixin(EditBox.class)
public interface EditBoxAccessor {
    @Accessor("formatter")
    BiFunction<String, Integer, FormattedCharSequence> cosmiocraft$formatter();
}
