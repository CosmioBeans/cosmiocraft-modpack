package io.github.cosmiobeans.cosmiocraft.client.keys;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.InputEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;

/**
 * When Simple Voice Chat's two held keys count. It asks the keyboard itself whether each key is down, which leaves out
 * two things the game's own keys respect; PushToTalkMixin adds them:
 * <ul>
 * <li>The modifier. With push to talk on Z and whisper on Alt+Z, a plain Z counts as both for the voice chat, and
 * whispering wins: everything said reaches half as far.</li>
 * <li>Typing. A key that writes text does not also speak while text is being written. A mouse button or a key such as
 * Caps Lock still does, and so does every key while an inventory or another screen without a text field in use is
 * open.</li>
 * </ul>
 * Worked out on the render thread; the microphone's thread reads the two answers.
 */
public final class VoiceKeys {
    private static final String TALK = "key.push_to_talk";
    private static final String WHISPER = "key.whisper";
    private static KeyMapping talk;
    private static KeyMapping whisper;
    private static volatile boolean talkCounts = true;
    private static volatile boolean whisperCounts = true;

    private VoiceKeys() {
    }

    public static void register() {
        if (!ModList.get().isLoaded("voicechat")) {
            return;
        }
        NeoForge.EVENT_BUS.addListener(ClientTickEvent.Pre.class, event -> update());
        NeoForge.EVENT_BUS.addListener(InputEvent.Key.class, event -> update());
    }

    /** Whether push to talk counts while its key is held. Any thread. */
    public static boolean talkCounts() {
        return talkCounts;
    }

    /** Whether whisper counts while its key is held. Any thread. */
    public static boolean whisperCounts() {
        return whisperCounts;
    }

    private static void update() {
        if (talk == null || whisper == null) {
            for (KeyMapping mapping : Minecraft.getInstance().options.keyMappings) {
                if (mapping.getName().equals(TALK)) {
                    talk = mapping;
                } else if (mapping.getName().equals(WHISPER)) {
                    whisper = mapping;
                }
            }
        }
        boolean typing = Typing.now();
        talkCounts = talk == null || counts(talk, typing);
        whisperCounts = whisper == null || counts(whisper, typing);
    }

    private static boolean counts(KeyMapping mapping, boolean typing) {
        return Modifiers.held(mapping) && !(typing && writesText(mapping.getKey()));
    }

    static boolean writesText(InputConstants.Key key) {
        return switch (key.getType()) {
            case KEYSYM -> writesText(key.getValue());
            // Keys without a name of their own: letters of keyboards other than the US one.
            case SCANCODE -> true;
            case MOUSE -> false;
        };
    }

    /** Whether a key, by its GLFW number, writes a character: letters, digits, signs, space and the number pad. */
    static boolean writesText(int key) {
        return key >= GLFW.GLFW_KEY_SPACE && key <= GLFW.GLFW_KEY_WORLD_2
                || key >= GLFW.GLFW_KEY_KP_0 && key <= GLFW.GLFW_KEY_KP_EQUAL && key != GLFW.GLFW_KEY_KP_ENTER;
    }
}
