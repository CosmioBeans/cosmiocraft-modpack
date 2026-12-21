package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.MacosUtil;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.logging.LogUtils;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;
import org.lwjgl.glfw.GLFW;
import org.lwjgl.glfw.GLFWImage;
import org.lwjgl.system.MemoryStack;
import org.lwjgl.system.MemoryUtil;
import org.slf4j.Logger;

/**
 * The game window's icon is the pack's, the grass block whose sides are the night sky, in place of the game's grass
 * block: in the taskbar and the window's corner on Windows and Linux, and in the dock on a Mac. tools/draw-brand.py
 * draws the pictures. Where the system takes no icon from the game (Wayland), nothing changes.
 */
public final class WindowIcon {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String FOLDER = "/assets/cosmiocraft/icons/";
    private static final int[] SIZES = {16, 32, 48, 128, 256};

    private WindowIcon() {
    }

    /** Gives the window the pack's icon. False when that fails, and the game then sets its own. */
    public static boolean apply(long window) {
        try {
            int platform = GLFW.glfwGetPlatform();
            if (platform == GLFW.GLFW_PLATFORM_WIN32 || platform == GLFW.GLFW_PLATFORM_X11) {
                setPictures(window);
                return true;
            }
            if (platform == GLFW.GLFW_PLATFORM_COCOA) {
                MacosUtil.loadIcon(() -> open("icon_mac.png"));
                return true;
            }
        } catch (IOException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: the window's icon didn't load, so the game's own stays", e);
        }
        return false;
    }

    private static void setPictures(long window) throws IOException {
        List<ByteBuffer> pixels = new ArrayList<>(SIZES.length);
        try (MemoryStack stack = MemoryStack.stackPush()) {
            GLFWImage.Buffer images = GLFWImage.malloc(SIZES.length, stack);
            for (int i = 0; i < SIZES.length; i++) {
                try (InputStream in = open("icon_" + SIZES[i] + "x" + SIZES[i] + ".png");
                        NativeImage image = NativeImage.read(in)) {
                    ByteBuffer buffer = MemoryUtil.memAlloc(image.getWidth() * image.getHeight() * 4);
                    pixels.add(buffer);
                    buffer.asIntBuffer().put(image.getPixelsRGBA());
                    images.position(i);
                    images.width(image.getWidth());
                    images.height(image.getHeight());
                    images.pixels(buffer);
                }
            }
            GLFW.glfwSetWindowIcon(window, images.position(0));
        } finally {
            pixels.forEach(MemoryUtil::memFree);
        }
    }

    private static InputStream open(String name) throws IOException {
        InputStream in = WindowIcon.class.getResourceAsStream(FOLDER + name);
        if (in == null) {
            throw new FileNotFoundException(FOLDER + name);
        }
        return in;
    }
}
