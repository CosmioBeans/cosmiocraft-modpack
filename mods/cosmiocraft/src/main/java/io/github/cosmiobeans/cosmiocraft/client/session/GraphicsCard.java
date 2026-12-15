package io.github.cosmiobeans.cosmiocraft.client.session;

import com.mojang.blaze3d.platform.GlUtil;
import org.lwjgl.opengl.ATIMeminfo;
import org.lwjgl.opengl.GL;
import org.lwjgl.opengl.GL11C;
import org.lwjgl.opengl.GL15C;
import org.lwjgl.opengl.GL32C;
import org.lwjgl.opengl.GL33C;
import org.lwjgl.opengl.GLCapabilities;
import org.lwjgl.opengl.NVXGPUMemoryInfo;

/**
 * The graphics card the game draws with: its name and driver, its memory where the driver says, and how far it trails
 * the game. Every computer's driver can be asked that last one, also where the system doesn't report the card's use:
 * the game notes the card's clock as it finishes a frame, and the card notes it again once it has drawn that frame. A
 * card that trails by a whole frame or more is what the game waits for. Render thread only.
 */
final class GraphicsCard {
    /** Asking for the card's clock makes some drivers catch up, so only some frames are measured. */
    private static final int EVERY_FRAMES = 8;
    private static final double MB_IN_KB = 1024.0;

    private final GLCapabilities driver = GL.getCapabilities();
    /** The game asks for OpenGL 3.2, where some drivers offer the card's clock only as an extension. */
    private final boolean clocks = (driver.OpenGL33 || driver.GL_ARB_timer_query)
            && GL15C.glGetQueryi(GL33C.GL_TIMESTAMP, GL15C.GL_QUERY_COUNTER_BITS) > 0;
    private int query;
    private boolean asked;
    private long askedAt;
    private int frame;
    private double lagMsSum;
    private int lags;

    static String name() {
        return GlUtil.getRenderer();
    }

    static String driver() {
        return GlUtil.getOpenGLVersion();
    }

    /** A frame's drawing has been handed to the driver. */
    void frameDrawn() {
        if (!clocks) {
            return;
        }
        if (asked) {
            if (GL15C.glGetQueryObjecti(query, GL15C.GL_QUERY_RESULT_AVAILABLE) == 0) {
                return;
            }
            asked = false;
            lagMsSum += Math.max(0, GL33C.glGetQueryObjectui64(query, GL15C.GL_QUERY_RESULT) - askedAt) / 1e6;
            lags++;
        }
        if (++frame < EVERY_FRAMES) {
            return;
        }
        frame = 0;
        if (query == 0) {
            query = GL15C.glGenQueries();
        }
        askedAt = GL32C.glGetInteger64(GL33C.GL_TIMESTAMP);
        GL33C.glQueryCounter(query, GL33C.GL_TIMESTAMP);
        asked = true;
    }

    /** How far the card trailed the game on average since the last call, in ms; -1 when nothing was measured. */
    double takeLagMs() {
        double lag = lags == 0 ? -1 : lagMsSum / lags;
        lagMsSum = 0;
        lags = 0;
        return lag;
    }

    /** The card's own memory in MB; -1 where the driver doesn't say (it does on NVIDIA cards). */
    double memoryMb() {
        return driver.GL_NVX_gpu_memory_info
                ? GL11C.glGetInteger(NVXGPUMemoryInfo.GL_GPU_MEMORY_INFO_DEDICATED_VIDMEM_NVX) / MB_IN_KB : -1;
    }

    /** What is free of it, in MB; -1 where the driver doesn't say (it does on NVIDIA and AMD cards). */
    double freeMemoryMb() {
        if (driver.GL_NVX_gpu_memory_info) {
            return GL11C.glGetInteger(NVXGPUMemoryInfo.GL_GPU_MEMORY_INFO_CURRENT_AVAILABLE_VIDMEM_NVX) / MB_IN_KB;
        }
        if (driver.GL_ATI_meminfo) {
            int[] free = new int[4];
            GL11C.glGetIntegerv(ATIMeminfo.GL_TEXTURE_FREE_MEMORY_ATI, free);
            return free[0] / MB_IN_KB;
        }
        return -1;
    }
}
