package io.github.cosmiobeans.cosmiocraft.client.keys;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.mojang.blaze3d.platform.InputConstants;
import org.junit.jupiter.api.Test;
import org.lwjgl.glfw.GLFW;

/**
 * Which keys write text, and so stay silent for voice chat while a text field has the keyboard: letters, digits, signs
 * and the number pad. Other keys and mouse buttons still speak.
 */
class VoiceKeysTest {
    @Test
    void lettersDigitsSignsAndTheNumberPadWriteText() {
        for (int key : new int[] {GLFW.GLFW_KEY_Z, GLFW.GLFW_KEY_A, GLFW.GLFW_KEY_0, GLFW.GLFW_KEY_SPACE, GLFW.GLFW_KEY_COMMA,
                GLFW.GLFW_KEY_GRAVE_ACCENT, GLFW.GLFW_KEY_WORLD_2, GLFW.GLFW_KEY_KP_5, GLFW.GLFW_KEY_KP_ADD}) {
            assertTrue(VoiceKeys.writesText(key), "key " + key);
        }
    }

    @Test
    void otherKeysAndMouseButtonsStillSpeakWhileTyping() {
        for (int key : new int[] {GLFW.GLFW_KEY_CAPS_LOCK, GLFW.GLFW_KEY_RIGHT_CONTROL, GLFW.GLFW_KEY_F8, GLFW.GLFW_KEY_INSERT,
                GLFW.GLFW_KEY_KP_ENTER, GLFW.GLFW_KEY_UNKNOWN}) {
            assertFalse(VoiceKeys.writesText(key), "key " + key);
        }
        assertFalse(VoiceKeys.writesText(InputConstants.Type.MOUSE.getOrCreate(GLFW.GLFW_MOUSE_BUTTON_5)));
        assertTrue(VoiceKeys.writesText(InputConstants.Type.SCANCODE.getOrCreate(86)));
    }
}
