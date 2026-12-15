package io.github.cosmiobeans.cosmiocraft.client.keys;

import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.neoforged.neoforge.client.settings.KeyModifier;

/**
 * The Alt, Ctrl or Shift a key binding asks for. The game's own key bindings wait for it, but a mod that only compares
 * the key pressed with the binding's key acts without it.
 */
public final class Modifiers {
    private Modifiers() {
    }

    /** Whether the modifier of the binding with this name is held, or it has none, or there is no such binding. */
    public static boolean held(String name) {
        for (KeyMapping mapping : Minecraft.getInstance().options.keyMappings) {
            if (mapping.getName().equals(name)) {
                return held(mapping);
            }
        }
        return true;
    }

    static boolean held(KeyMapping mapping) {
        KeyModifier modifier = mapping.getKeyModifier();
        return modifier == KeyModifier.NONE || modifier.isActive(mapping.getKeyConflictContext());
    }
}
