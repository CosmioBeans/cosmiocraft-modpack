package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import java.util.List;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.util.Mth;

/**
 * The look of the game's own buttons and sliders, wherever a screen of the game or of a mod uses them: a cell with a
 * line around it that turns lighter under the pointer, by the one {@link Fade} all parts of the menus share. An option
 * has its name on the left and its value on the right, On in green and Off dim. A slider is such a cell whose ground is
 * dark green up to its value, where a bright edge stands behind the words. The one button a screen is there for
 * ({@link #MAIN}) is green, as on the main menu and the pause menu.
 *
 * <p>The game's code calls this from {@code AbstractButtonMixin} and {@code SliderMixin}. A button that draws itself is
 * left alone, and one that only writes its own words keeps them. The lists' bars, the tabs, the checkboxes and the text
 * fields get the same colors from pictures (assets/minecraft/textures/gui/sprites/widget), and a list's chosen row from
 * {@code SelectionMixin}. The setting {@link ClientSettings#CONTROLS} turns the drawing off.
 */
public final class Controls {
    /**
     * The labels of the buttons a screen is there for, the first of them in a screen being its one green button. The
     * list of worlds has "Create New World" too, which is green only on the screen that makes one.
     */
    private static final List<String> MAIN = List.of("selectWorld.select", "selectServer.select", "selectWorld.create",
            "deathScreen.respawn", "lanServer.start", "addServer.add", "selectWorld.edit.save", "gui.proceed",
            "gui.continue", "gui.done");
    private static final String NAME_AND_VALUE = "options.generic_value";
    private static final int SIDE = 6;
    private static final int LEAST_NAME = 30;
    /** How wide a slider's edge is. */
    private static final int EDGE = 2;
    /** How much of the green is in a slider's ground up to its value: dark enough for the words on it. */
    private static final float FILL = 0.22F;
    private static final float FILL_HOVER = 0.3F;

    /** A name and its value, as an option's label has them. */
    record Words(String name, Component value) {
    }

    private Controls() {
    }

    public static boolean on() {
        return ClientSettings.SPEC.isLoaded() && ClientSettings.CONTROLS.get();
    }

    /** A chosen row of a list: the line around it and its ground. */
    public static int rowLine(boolean focused) {
        return focused ? MenuLook.TEXT_DIM : MenuLook.STRONG;
    }

    public static int rowGround() {
        return MenuLook.CELL_HOVER;
    }

    /**
     * Draws a button's ground, and its words where it is an option or the screen's main button. Returns the color for
     * the words of any other button, which writes them itself, and 0 when they are drawn.
     */
    public static int button(GuiGraphics graphics, AbstractButton button, float light, float alpha) {
        int x = button.getX();
        int y = button.getY();
        int right = x + button.getWidth();
        int bottom = y + button.getHeight();
        Font font = Minecraft.getInstance().font;
        if (button.active && main(button)) {
            graphics.fill(x, y, right, bottom - 2, faded(Fade.mix(MenuLook.ACCENT, MenuLook.ACCENT_HOVER, light), alpha));
            graphics.fill(x, bottom - 2, right, bottom, faded(MenuLook.ACCENT_EDGE, alpha));
            Component label = button.getMessage();
            int width = font.width(label);
            int ink = faded(MenuLook.INK, alpha);
            Look.asAsked(() -> {
                if (width <= button.getWidth() - 4) {
                    // Without the shadow the game gives its labels: dark letters on green have none.
                    graphics.drawString(font, label, x + (button.getWidth() - width) / 2,
                            y + (button.getHeight() - 2 - 8) / 2 + 1, ink, false);
                } else {
                    Scrolling.write(graphics, font, label, x + 2, y, right - 2, bottom - 2, ink);
                }
            });
            return 0;
        }
        cell(graphics, x, y, right, bottom, button.active ? light : 0, alpha);
        Words words = button.getMessage().getContents() instanceof TranslatableContents label
                && label.getKey().equals(NAME_AND_VALUE) ? words(button.getMessage()) : null;
        if (words != null && write(graphics, font, words, x, y, button.getWidth(), button.getHeight(), button.active,
                light, alpha)) {
            return 0;
        }
        return color(button.active, light, alpha);
    }

    /** Draws a slider that stands at {@code value}, from 0 to 1; {@code held} is whether the keyboard moves it. */
    public static void slider(GuiGraphics graphics, AbstractWidget slider, double value, boolean held, float light,
            float alpha) {
        int x = slider.getX();
        int y = slider.getY();
        int right = x + slider.getWidth();
        int bottom = y + slider.getHeight();
        Font font = Minecraft.getInstance().font;
        cell(graphics, x, y, right, bottom, slider.active ? light : 0, alpha);
        int edge = x + 1 + edge(value, slider.getWidth() - 2);
        if (slider.active) {
            graphics.fill(x + 1, y + 1, edge, bottom - 1,
                    faded(Fade.mix(MenuLook.SIDE, MenuLook.ACCENT, Mth.lerp(light, FILL, FILL_HOVER)), alpha));
        }
        graphics.fill(edge, y + 1, edge + EDGE, bottom - 1, faded(!slider.active ? MenuLook.STRONG
                : held ? MenuLook.TEXT : Fade.mix(MenuLook.ACCENT, MenuLook.ACCENT_HOVER, light), alpha));
        Words words = words(slider.getMessage());
        if (slider.active && isBehind(words, font, edge - x, slider.getWidth())) {
            // Dark behind the letters, which a bright line would swallow.
            int top = y + (slider.getHeight() - 8) / 2;
            graphics.fill(edge, top - 1, edge + EDGE, top + 9, faded(MenuLook.ACCENT_EDGE, alpha));
        }
        if (words == null || !write(graphics, font, words, x, y, slider.getWidth(), slider.getHeight(), slider.active,
                light, alpha)) {
            Scrolling.write(graphics, font, slider.getMessage(), x + SIDE, y, right - SIDE, bottom,
                    color(slider.active, light, alpha));
        }
    }

    /**
     * Where a slider's edge begins in a field that is {@code width} wide: at its left end for 0, and for 1 so that the
     * edge ends with the field. The game takes 0 and 1 for a pointer 4 pixels in from the sides, so edge and pointer are
     * at most 3 pixels apart while a slider is pulled.
     */
    static int edge(double value, int width) {
        return (int) Math.round(Mth.clamp(value, 0, 1) * (width - EDGE));
    }

    /** Whether a slider's edge, counted from the slider's left side, stands behind its name or its value. */
    private static boolean isBehind(@Nullable Words words, Font font, int edge, int width) {
        if (words == null) {
            return true;
        }
        int value = width - SIDE - font.width(words.value());
        int nameEnd = Math.min(SIDE + font.width(words.name()), value - SIDE);
        return edge + EDGE >= SIDE && edge <= nameEnd || edge + EDGE >= value && edge <= width - SIDE;
    }

    private static void cell(GuiGraphics graphics, int x, int y, int right, int bottom, float light, float alpha) {
        graphics.fill(x, y, right, bottom, faded(Fade.mix(MenuLook.LINE, MenuLook.STRONG, light), alpha));
        graphics.fill(x + 1, y + 1, right - 1, bottom - 1, faded(Fade.mix(MenuLook.SIDE, MenuLook.CELL_HOVER, light), alpha));
    }

    /** Writes a name on the left and its value on the right. False, and nothing, where the value leaves no room. */
    private static boolean write(GuiGraphics graphics, Font font, Words words, int x, int y, int width, int height,
            boolean active, float light, float alpha) {
        int valueWidth = font.width(words.value());
        int room = width - 2 * SIDE - (valueWidth == 0 ? 0 : valueWidth + SIDE);
        int nameWidth = font.width(words.name());
        if (room < Math.min(nameWidth, LEAST_NAME)) {
            return false;
        }
        int top = y + (height - 8) / 2;
        int name = color(active, light, alpha);
        if (nameWidth <= room) {
            graphics.drawString(font, words.name(), x + SIDE, top, name, true);
        } else {
            Scrolling.write(graphics, font, Component.literal(words.name()), x + SIDE, y, x + SIDE + room, y + height, name);
        }
        String key = key(words.value());
        int value = !active ? name : faded(key.equals("options.on") ? MenuLook.ACCENT
                : key.equals("options.off") || key.equals("options.narrator.off") ? MenuLook.TEXT_DIM : MenuLook.TEXT, alpha);
        graphics.drawString(font, words.value(), x + width - SIDE - valueWidth, top, value, true);
        return true;
    }

    /**
     * The name and the value of a label. An option's label is made from both by a text of the game's, whose first part
     * is the name; whatever stands after the name without its colon is the value, with its sign for percent or pixels.
     * A label that is no such text is parted at its first colon. Null for one that has no value.
     */
    @Nullable
    static Words words(Component label) {
        String whole = label.getString();
        if (label.getContents() instanceof TranslatableContents text && text.getArgs().length > 1) {
            Object[] parts = text.getArgs();
            String name = parts[0] instanceof Component part ? part.getString() : String.valueOf(parts[0]);
            if (!name.isEmpty() && whole.startsWith(name)) {
                Component value = text.getKey().equals(NAME_AND_VALUE) && parts[1] instanceof Component part ? part
                        : Component.literal(afterColon(whole.substring(name.length())));
                return new Words(name, value);
            }
        }
        int colon = whole.indexOf(": ");
        return colon <= 0 ? null : new Words(whole.substring(0, colon).strip(),
                Component.literal(whole.substring(colon + 2).strip()));
    }

    private static String afterColon(String text) {
        String value = text.strip();
        return value.startsWith(":") || value.startsWith("\uFF1A") ? value.substring(1).strip() : value;
    }

    /** Whether this is the button its screen is there for. */
    private static boolean main(AbstractButton button) {
        int rank = MAIN.indexOf(key(button.getMessage()));
        Screen screen = Minecraft.getInstance().screen;
        if (rank < 0 || screen == null) {
            return false;
        }
        for (GuiEventListener other : screen.children()) {
            if (other != button && other instanceof AbstractButton rival && rival.visible) {
                int better = MAIN.indexOf(key(rival.getMessage()));
                if (better >= 0 && better < rank) {
                    return false;
                }
            }
        }
        return true;
    }

    private static String key(Component text) {
        return text.getContents() instanceof TranslatableContents translated ? translated.getKey() : "";
    }

    private static int color(boolean active, float light, float alpha) {
        return active ? faded(Fade.mix(MenuLook.TEXT_SOFT, MenuLook.TEXT, light), alpha) : faded(MenuLook.TEXT_DIM, alpha * 0.6F);
    }

    private static int faded(int color, float alpha) {
        // The game's font takes a color with next to no opacity for a solid one.
        return Math.max(8, Math.round((color >>> 24) * Mth.clamp(alpha, 0, 1))) << 24 | color & 0xFFFFFF;
    }

    /** The game's way to write a text that is too long for its place, which only its own parts can use. */
    private abstract static class Scrolling extends AbstractWidget {
        private Scrolling() {
            super(0, 0, 0, 0, Component.empty());
        }

        static void write(GuiGraphics graphics, Font font, Component text, int left, int top, int right, int bottom,
                int color) {
            renderScrollingString(graphics, font, text, left, top, right, bottom, color);
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            // Never made: it lends its class.
        }
    }
}
