package io.github.cosmiobeans.cosmiocraft.gametest.client;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.List;
import java.util.function.Consumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.RenderFrameEvent;
import net.neoforged.neoforge.client.event.RenderGuiEvent;
import net.neoforged.neoforge.client.event.RenderGuiLayerEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.BufferUtils;
import org.lwjgl.opengl.GL11;
import org.slf4j.Logger;

/**
 * What each part of the HUD draws in one frame, for the step "hudmap": the game finds two parts in one place, where
 * a player with a small screen found them before.
 *
 * <p>NeoForge draws the HUD layer by layer and tells before and after each (GuiLayerManager). The meter reads the
 * picture at each of those moments; the pixels that changed between two readings are what was drawn between them.
 * A part is a layer by its name; what mods draw when they are told of a layer, by that name with "/before" or
 * "/after" (Simple Voice Chat's icons, a layer a mod cancels and draws itself); and three names for what is drawn
 * elsewhere: {@link #OUTSIDE} between the layers (a mixin), {@link #EVENT} in the event after the layers (Jade,
 * FTB Quests' pinned quests, the notes of picked-up items), and {@link #AFTER} from there to the frame's end (toasts,
 * an advancement's plaque). Several mods draw under each of those three names, so what is drawn there is told apart
 * by where it stands: the name is followed by the ninth of the screen its middle lies in, as
 * "after-the-layers/top" for Jade and "after-the-layers/bottom-right" for the notes.
 *
 * <p>A part drawn later can lie behind an earlier one, and would change no pixel where it does: the layers are
 * drawn at rising depths, and what mods draw in an event lies at the depth of the first. So the meter forgets the
 * depths after each reading, and every part is drawn whole in the measured frame, also where a player sees it cut
 * (a note of a picked-up item behind the chat's background).
 *
 * <p>Two parts share a place where their shapes meet, and a part's shape is more than the pixels it changed: one
 * text between the letters of another changes none of them. So each connected piece of a part is filled along
 * every row, from its first pixel to its last, before two parts are compared.
 *
 * <p>The log gets, in interface pixels with the right and lower edge left out:
 * <pre>
 * DevSteps: hud NAME screen 426 240 scale 3
 * DevSteps: hud NAME part minecraft:hotbar box 93 217 304 240 pixels 3920
 * DevSteps: hud NAME over minecraft:effects after-the-layers/top box 277 18 325 25 pixels 384
 * DevSteps: hud NAME done 14 parts 1 overlaps
 * </pre>
 * "over A B" names two parts whose shapes meet, A drawn first. A part that changes half the screen or more (the
 * vignette, a pumpkin on the head) is marked "whole" and takes no part in overlaps. {@code tools/check-hud.py} in
 * the pack reads these lines.
 */
final class HudMeter {
    static final String OUTSIDE = "outside-the-layers";
    static final String EVENT = "after-the-layers";
    static final String AFTER = "after-the-hud";
    private static final Logger LOGGER = LogUtils.getLogger();

    private final String name;
    private final List<Part> parts = new ArrayList<>();
    private final List<Consumer<?>> listeners = new ArrayList<>();
    private int width;
    private int height;
    private ByteBuffer last;
    private ByteBuffer now;
    /** The layer that has begun and not ended. A cancelled layer never ends. */
    private String open;
    private boolean started;
    private boolean done;

    /** One part's pixels, by row from the top. */
    /** The ninths of the screen, row by row. */
    private static final String[] NINTHS = {"top-left", "top", "top-right", "left", "middle", "right", "bottom-left",
            "bottom", "bottom-right"};
    /** Pieces of a part closer than this many interface pixels are one piece. */
    private static final int GAP = 4;

    /** A part as it is reported: the pixels it changed and its shape. */
    private record Shape(String label, BitSet pixels, BitSet solid) {
    }

    private record Part(String label, BitSet pixels) {
    }

    HudMeter(String name) {
        this.name = name;
        listen(EventPriority.HIGHEST, false, RenderGuiEvent.Pre.class, event -> begin(event.getGuiGraphics()));
        // The first and the last to hear of a layer's start and of its end: what the other listeners draw lies
        // between the two readings.
        listen(EventPriority.HIGHEST, true, RenderGuiLayerEvent.Pre.class, event -> {
            mark(event.getGuiGraphics(), open != null ? open : OUTSIDE);
            open = event.getName().toString();
        });
        listen(EventPriority.LOWEST, true, RenderGuiLayerEvent.Pre.class,
                event -> mark(event.getGuiGraphics(), event.getName() + "/before"));
        listen(EventPriority.HIGHEST, false, RenderGuiLayerEvent.Post.class,
                event -> mark(event.getGuiGraphics(), event.getName().toString()));
        listen(EventPriority.LOWEST, false, RenderGuiLayerEvent.Post.class, event -> {
            mark(event.getGuiGraphics(), event.getName() + "/after");
            open = null;
        });
        listen(EventPriority.HIGHEST, false, RenderGuiEvent.Post.class, event -> {
            mark(event.getGuiGraphics(), open != null ? open : OUTSIDE);
            open = null;
        });
        listen(EventPriority.LOWEST, false, RenderGuiEvent.Post.class, event -> mark(event.getGuiGraphics(), EVENT));
        listen(EventPriority.LOWEST, false, RenderFrameEvent.Post.class, event -> end());
    }

    boolean done() {
        return done;
    }

    private <T extends net.neoforged.bus.api.Event> void listen(EventPriority priority, boolean cancelled, Class<T> type,
            Consumer<T> listener) {
        NeoForge.EVENT_BUS.addListener(priority, cancelled, type, listener);
        listeners.add(listener);
    }

    private void begin(GuiGraphics graphics) {
        if (started) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        width = minecraft.getWindow().getWidth();
        height = minecraft.getWindow().getHeight();
        last = BufferUtils.createByteBuffer(width * height * 4);
        now = BufferUtils.createByteBuffer(width * height * 4);
        graphics.flush();
        read(last);
        forgetDepths();
        started = true;
    }

    /** From here on nothing drawn before hides what is drawn next. */
    private static void forgetDepths() {
        RenderSystem.clear(GL11.GL_DEPTH_BUFFER_BIT, Minecraft.ON_OSX);
    }

    /** Notes what changed since the last reading as the part of this name. */
    private void mark(GuiGraphics graphics, String label) {
        if (!started || done) {
            return;
        }
        if (graphics != null) {
            graphics.flush();
        }
        read(now);
        BitSet pixels = null;
        for (int y = 0; y < height; y++) {
            // The picture is read from the bottom row up.
            int row = (height - 1 - y) * width * 4;
            for (int x = 0; x < width; x++) {
                int at = row + x * 4;
                if (last.get(at) != now.get(at) || last.get(at + 1) != now.get(at + 1)
                        || last.get(at + 2) != now.get(at + 2)) {
                    if (pixels == null) {
                        pixels = pixelsOf(label);
                    }
                    pixels.set(y * width + x);
                }
            }
        }
        ByteBuffer swap = last;
        last = now;
        now = swap;
        forgetDepths();
    }

    private BitSet pixelsOf(String label) {
        for (Part part : parts) {
            if (part.label.equals(label)) {
                return part.pixels;
            }
        }
        Part part = new Part(label, new BitSet(width * height));
        parts.add(part);
        return part.pixels;
    }

    private void read(ByteBuffer into) {
        into.clear();
        RenderSystem.pixelStore(GL11.GL_PACK_ALIGNMENT, 1);
        RenderSystem.readPixels(0, 0, width, height, GL11.GL_RGBA, GL11.GL_UNSIGNED_BYTE, into);
    }

    private void end() {
        if (!started || done) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        minecraft.getMainRenderTarget().bindWrite(false);
        mark(null, AFTER);
        done = true;
        for (Consumer<?> listener : listeners) {
            NeoForge.EVENT_BUS.unregister(listener);
        }
        int scale = (int) minecraft.getWindow().getGuiScale();
        LOGGER.info("DevSteps: hud {} screen {} {} scale {}", name, minecraft.getWindow().getGuiScaledWidth(),
                minecraft.getWindow().getGuiScaledHeight(), scale);
        List<Shape> shapes = shapes(scale);
        boolean[] whole = new boolean[shapes.size()];
        for (int i = 0; i < shapes.size(); i++) {
            Shape shape = shapes.get(i);
            int count = shape.pixels.cardinality();
            whole[i] = count * 2L >= (long) width * height;
            LOGGER.info("DevSteps: hud {} part {} {} pixels {}{}", name, shape.label, box(shape.pixels, scale),
                    interfacePixels(count, scale), whole[i] ? " whole" : "");
        }
        int overlaps = 0;
        for (int a = 0; a < shapes.size(); a++) {
            for (int b = a + 1; b < shapes.size(); b++) {
                if (whole[a] || whole[b]) {
                    continue;
                }
                BitSet both = (BitSet) shapes.get(a).solid.clone();
                both.and(shapes.get(b).solid);
                int count = both.cardinality();
                // Less than one interface pixel is the edge of a scaled picture, not a place two parts share.
                if (count >= scale * scale) {
                    overlaps++;
                    LOGGER.info("DevSteps: hud {} over {} {} {} pixels {}", name, shapes.get(a).label,
                            shapes.get(b).label, box(both, scale), interfacePixels(count, scale));
                }
            }
        }
        LOGGER.info("DevSteps: hud {} done {} parts {} overlaps", name, shapes.size(), overlaps);
    }

    /** The parts as they are reported, in the order they were drawn. */
    private List<Shape> shapes(int scale) {
        List<Shape> shapes = new ArrayList<>();
        for (Part part : parts) {
            boolean byPlace = part.label.equals(OUTSIDE) || part.label.equals(EVENT) || part.label.equals(AFTER);
            for (BitSet piece : pieces(part.pixels, scale * GAP)) {
                String label = byPlace ? part.label + "/" + ninth(piece) : part.label;
                Shape shape = null;
                for (Shape known : shapes) {
                    if (known.label.equals(label)) {
                        shape = known;
                    }
                }
                if (shape == null) {
                    shape = new Shape(label, new BitSet(width * height), new BitSet(width * height));
                    shapes.add(shape);
                }
                shape.pixels.or(piece);
                fillRows(piece, shape.solid);
            }
        }
        return shapes;
    }

    /** The connected pieces of some pixels: two pixels are of one piece where no empty cell of the grid parts them. */
    private List<BitSet> pieces(BitSet pixels, int cell) {
        int columns = (width + cell - 1) / cell;
        int rows = (height + cell - 1) / cell;
        // 0 for an empty cell, -1 for one with pixels and no piece yet, or the piece's number from 1.
        int[] pieceOf = new int[columns * rows];
        for (int at = pixels.nextSetBit(0); at >= 0; at = pixels.nextSetBit(at + 1)) {
            pieceOf[at / width / cell * columns + at % width / cell] = -1;
        }
        int count = 0;
        int[] stack = new int[columns * rows];
        for (int start = 0; start < pieceOf.length; start++) {
            if (pieceOf[start] != -1) {
                continue;
            }
            count++;
            int size = 0;
            stack[size++] = start;
            pieceOf[start] = count;
            while (size > 0) {
                int at = stack[--size];
                int column = at % columns;
                int row = at / columns;
                for (int y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
                    for (int x = Math.max(0, column - 1); x <= Math.min(columns - 1, column + 1); x++) {
                        if (pieceOf[y * columns + x] == -1) {
                            pieceOf[y * columns + x] = count;
                            stack[size++] = y * columns + x;
                        }
                    }
                }
            }
        }
        List<BitSet> pieces = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            pieces.add(new BitSet(width * height));
        }
        for (int at = pixels.nextSetBit(0); at >= 0; at = pixels.nextSetBit(at + 1)) {
            pieces.get(pieceOf[at / width / cell * columns + at % width / cell] - 1).set(at);
        }
        return pieces;
    }

    /** The ninth of the screen in which the middle of the pixels' box lies. */
    private String ninth(BitSet pixels) {
        int left = width;
        int right = -1;
        for (int at = pixels.nextSetBit(0); at >= 0; at = pixels.nextSetBit(at + 1)) {
            left = Math.min(left, at % width);
            right = Math.max(right, at % width);
        }
        int top = pixels.nextSetBit(0) / width;
        int bottom = (pixels.length() - 1) / width;
        return NINTHS[(top + bottom) / 2 * 3 / height * 3 + (left + right) / 2 * 3 / width];
    }

    /** Adds a piece to a shape, each of its rows filled from the row's first pixel to its last. */
    private void fillRows(BitSet piece, BitSet shape) {
        int first = piece.nextSetBit(0);
        while (first >= 0) {
            int rowEnd = (first / width + 1) * width;
            int last = piece.previousSetBit(rowEnd - 1);
            shape.set(first, last + 1);
            first = piece.nextSetBit(rowEnd);
        }
    }

    private static int interfacePixels(int count, int scale) {
        return (count + scale * scale - 1) / (scale * scale);
    }

    /** The smallest box around the pixels, in interface pixels: "box left top right bottom". */
    private String box(BitSet pixels, int scale) {
        int left = width;
        int top = height;
        int right = -1;
        int bottom = -1;
        for (int at = pixels.nextSetBit(0); at >= 0; at = pixels.nextSetBit(at + 1)) {
            int x = at % width;
            int y = at / width;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
        return "box " + left / scale + " " + top / scale + " " + (right + scale) / scale + " " + (bottom + scale) / scale;
    }
}
