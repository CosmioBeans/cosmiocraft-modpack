package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import org.slf4j.Logger;

/**
 * Makes cubes of the suns, planets and moons that Northstar (0.6.6) draws in a sky as flat squares. Northstar hands
 * each body's square to the buffer it draws from; here the square is taken instead, and the faces of a cube
 * ({@link SkyCubes}) go to the buffer in its place. A body too small to show a shape, which is every far planet, and
 * anything that is not one square, goes on as Northstar made it.
 */
public final class CubeBodies {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final Taken TAKEN = new Taken();
    private static boolean told;
    private static boolean glow = true;
    private static long glowAskedAt;
    /** A sun stands still, turned so that three faces show. */
    private static final double SUN_TURN = Math.toRadians(35);
    /** Game ticks in which a planet or a moon turns once: two of the game's days. */
    private static final double TURN_TICKS = 48000;

    private CubeBodies() {
    }

    /** Takes the square of the sun that Northstar is about to draw. */
    public static VertexConsumer sun(VertexConsumer buffer) {
        return TAKEN.start(buffer, true);
    }

    /** Takes the square of a planet or a moon that Northstar is about to draw. */
    public static VertexConsumer body(VertexConsumer buffer) {
        return TAKEN.start(buffer, false);
    }

    /** After Northstar has drawn a body: its cube goes to the buffer. */
    public static void end() {
        TAKEN.finish();
    }

    /** True while a body's square is being taken: the Moon then shows its whole face, and the sun makes its phase. */
    public static boolean making() {
        return TAKEN.buffer != null;
    }

    /**
     * Whether the sun has its light drawn around it: not with a shader pack, which makes a bright thing glow by
     * itself. Iris is asked once a second.
     */
    private static boolean glow() {
        long now = Util.getMillis();
        if (now - glowAskedAt > 1000) {
            glowAskedAt = now;
            glow = !Boolean.TRUE.equals(Extras.shadersOn());
        }
        return glow;
    }

    /** Where the sun stands as the camera sees it: the game's and Northstar's suns follow the time of day alike. */
    private static double[] sun(ClientLevel level, float partialTick) {
        Minecraft game = Minecraft.getInstance();
        Vector3f sun = new Vector3f(0, 1, 0).rotateX((float) (level.getTimeOfDay(partialTick) * Math.PI * 2))
                .rotateY((float) Math.toRadians(-90));
        game.gameRenderer.getMainCamera().rotation().conjugate(new Quaternionf()).transform(sun);
        return new double[] {sun.x, sun.y, sun.z};
    }

    private static final class Taken implements VertexConsumer {
        private final float[] square = new float[4 * SkyCubes.SQUARE_CORNER];
        private final int[] color = new int[4];
        private VertexConsumer buffer;
        private boolean shines;
        private boolean passing;
        private int corners;

        VertexConsumer start(VertexConsumer to, boolean sun) {
            buffer = to;
            shines = sun;
            passing = false;
            corners = 0;
            return this;
        }

        void finish() {
            VertexConsumer to = buffer;
            buffer = null;
            ClientLevel level = Minecraft.getInstance().level;
            if (to == null || passing || corners == 0) {
                return;
            }
            if (corners < 4 || level == null || SkyCubes.half(square) < SkyCubes.SMALLEST) {
                asTaken(to);
                return;
            }
            float partialTick = Minecraft.getInstance().getTimer().getGameTimeDeltaPartialTick(true);
            double turn = shines ? SUN_TURN
                    : (level.getDayTime() % (long) TURN_TICKS + partialTick) / TURN_TICKS * Math.PI * 2;
            float[] faces = SkyCubes.faces(square, shines ? null : sun(level, partialTick), turn, glow());
            if (!told) {
                told = true;
                LOGGER.info("The sky's bodies are cubes in place of Northstar's squares");
            }
            for (int at = 0; at < faces.length; at += SkyCubes.FACE_CORNER) {
                float light = faces[at + 5];
                to.addVertex(faces[at], faces[at + 1], faces[at + 2]).setUv(faces[at + 3], faces[at + 4]).setColor(
                        Math.round(color[0] * light), Math.round(color[1] * light), Math.round(color[2] * light),
                        Math.round(color[3] * faces[at + 6]));
            }
        }

        /** Hands on what was taken, unchanged. */
        private void asTaken(VertexConsumer to) {
            for (int corner = 0; corner < corners; corner++) {
                int at = corner * SkyCubes.SQUARE_CORNER;
                to.addVertex(square[at], square[at + 1], square[at + 2]).setUv(square[at + 3], square[at + 4])
                        .setColor(color[0], color[1], color[2], color[3]);
            }
        }

        @Override
        public VertexConsumer addVertex(float x, float y, float z) {
            if (!passing && corners == 4) {
                // More than one square: not a body as Northstar's own are drawn. Everything goes on unchanged.
                asTaken(buffer);
                passing = true;
            }
            if (passing) {
                buffer.addVertex(x, y, z);
                return this;
            }
            int at = corners++ * SkyCubes.SQUARE_CORNER;
            square[at] = x;
            square[at + 1] = y;
            square[at + 2] = z;
            return this;
        }

        @Override
        public VertexConsumer setColor(int red, int green, int blue, int alpha) {
            if (passing) {
                buffer.setColor(red, green, blue, alpha);
                return this;
            }
            color[0] = red;
            color[1] = green;
            color[2] = blue;
            color[3] = alpha;
            return this;
        }

        @Override
        public VertexConsumer setUv(float u, float v) {
            if (passing) {
                buffer.setUv(u, v);
            } else if (corners > 0) {
                int at = (corners - 1) * SkyCubes.SQUARE_CORNER;
                square[at + 3] = u;
                square[at + 4] = v;
            }
            return this;
        }

        @Override
        public VertexConsumer setUv1(int u, int v) {
            if (passing) {
                buffer.setUv1(u, v);
            }
            return this;
        }

        @Override
        public VertexConsumer setUv2(int u, int v) {
            if (passing) {
                buffer.setUv2(u, v);
            }
            return this;
        }

        @Override
        public VertexConsumer setNormal(float x, float y, float z) {
            if (passing) {
                buffer.setNormal(x, y, z);
            }
            return this;
        }
    }
}
