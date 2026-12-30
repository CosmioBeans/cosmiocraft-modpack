package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import org.joml.Matrix4f;

/**
 * Squares of a sky that move, such as the curtains of {@link Aurora}: they are worked out anew for every frame and
 * drawn from a buffer of their own. Their light is added to the sky behind them, as the stars' is.
 */
final class MovingLight {
    private VertexBuffer buffer;

    /** Draws the squares; {@code light} is the share of their light that they have. */
    void draw(float[] quads, Matrix4f pose, Matrix4f projection, float light) {
        if (buffer == null) {
            buffer = new VertexBuffer(VertexBuffer.Usage.DYNAMIC);
        }
        BufferBuilder builder = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.POSITION_COLOR);
        for (int at = 0; at < quads.length; at += StarMap.CORNER) {
            builder.addVertex(quads[at], quads[at + 1], quads[at + 2])
                    .setColor(quads[at + 3], quads[at + 4], quads[at + 5], quads[at + 6]);
        }
        MeshData mesh = builder.buildOrThrow();
        RenderSystem.setShaderColor(1, 1, 1, light);
        buffer.bind();
        buffer.upload(mesh);
        buffer.drawWithShader(pose, projection, GameRenderer.getPositionColorShader());
    }

    /** The time of such squares in seconds. It runs through a day of the clock, so its steps stay fine. */
    static double seconds(ClientLevel level, float partialTick) {
        return (level.getGameTime() % 1_728_000 + partialTick) / 20.0;
    }
}
