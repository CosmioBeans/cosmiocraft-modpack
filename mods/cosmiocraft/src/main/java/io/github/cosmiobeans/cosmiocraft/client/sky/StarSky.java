package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.logging.LogUtils;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * Draws the pack's star map ({@link StarMap}) where Northstar (0.6.6) draws its stars: on its worlds without air,
 * which are the Moon, Mercury and the orbits. Northstar keeps the rest of the work, so the map turns with the time
 * of day, has the brightness that Northstar gives its stars, and is drawn in the step of the frame that a shader pack
 * knows as the stars.
 */
public final class StarSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static VertexBuffer map;
    private static int drawn;

    private StarSky() {
    }

    /** Before Northstar draws its three layers of stars. */
    public static void begin() {
        drawn = 0;
    }

    /**
     * In place of each of Northstar's three layers: the first draws the map, the others nothing. False where
     * Northstar's own stars stay.
     */
    public static boolean draw(Matrix4f pose, Matrix4f projection) {
        ClientLevel level = Minecraft.getInstance().level;
        if (level == null || !OwnSkies.airless(level)) {
            return false;
        }
        if (drawn++ == 0) {
            VertexBuffer stars = map();
            stars.bind();
            stars.drawWithShader(pose, projection, GameRenderer.getPositionColorShader());
        }
        return true;
    }

    private static VertexBuffer map() {
        if (map == null) {
            float[] quads = StarMap.quads();
            BufferBuilder builder = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS,
                    DefaultVertexFormat.POSITION_COLOR);
            for (int at = 0; at < quads.length; at += StarMap.CORNER) {
                builder.addVertex(quads[at], quads[at + 1], quads[at + 2])
                        .setColor(quads[at + 3], quads[at + 4], quads[at + 5], quads[at + 6]);
            }
            map = new VertexBuffer(VertexBuffer.Usage.STATIC);
            map.bind();
            map.upload(builder.buildOrThrow());
            LOGGER.info("The star map is drawn in place of Northstar's stars: {} squares",
                    quads.length / (4 * StarMap.CORNER));
        }
        return map;
    }
}
