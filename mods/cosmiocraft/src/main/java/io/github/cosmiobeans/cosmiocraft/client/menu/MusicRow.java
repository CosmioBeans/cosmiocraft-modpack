package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Now;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicPlayer;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/**
 * The music's row of the pause menu, over the facts on the left: the line that names the song that plays, and after
 * it the buttons of {@link MusicPlayer}, Skip and Stop while a song of the game's music player plays and Play while
 * no music does. Music that a mod plays by itself is named without buttons. With the Music slider or the Master
 * Volume at nothing there is no row, and with the buttons switched off only the line.
 *
 * <p>The screen asks for the row's width once a frame, which reads what plays, and then places the row; the buttons
 * are the screen's own parts and are drawn with its others.
 */
final class MusicRow {
    /** Between the line and its first button, and between two buttons. */
    private static final int AFTER_LINE = 6;
    private static final int BETWEEN = 2;
    private static final int PADDING = 5;
    /** A button's height, the line's text sitting in its middle. */
    private static final int HEIGHT = 13;
    private static final int TEXT_TOP = 3;
    private static final Component NONE = Component.translatable("cosmiocraft.music.none");

    private final MenuButton skip;
    private final MenuButton stop;
    private final MenuButton play;
    private Optional<Component> line = Optional.empty();
    private List<MenuButton> shown = List.of();

    MusicRow(Font font, Consumer<MenuButton> add) {
        skip = button(font, "cosmiocraft.music.skip", MusicPlayer::skip);
        stop = button(font, "cosmiocraft.music.stop", MusicPlayer::stop);
        play = button(font, "cosmiocraft.music.play", MusicPlayer::play);
        for (MenuButton button : List.of(skip, stop, play)) {
            button.visible = false;
            add.accept(button);
        }
    }

    private static MenuButton button(Font font, String label, Runnable action) {
        MenuButton button = new MenuButton(Component.translatable(label), MenuButton.Style.SMALL, pressed -> action.run());
        button.setWidth(font.width(button.getMessage()) + 2 * PADDING);
        button.setHeight(HEIGHT);
        return button;
    }

    /** Reads what plays. Returns the row's width, which is 0 for no row. */
    int measure(Font font) {
        MusicPlayer.Playing playing = MusicPlayer.playing();
        boolean buttons = MusicPlayer.buttons();
        shown = !buttons ? List.of() : switch (playing.now()) {
            case SONG -> List.of(skip, stop);
            case NONE -> List.of(play);
            case OTHER, OFF -> List.of();
        };
        line = playing.now() == Now.NONE && buttons ? Optional.of(NONE) : playing.line();
        if (line.isEmpty()) {
            shown = List.of();
            return 0;
        }
        int width = font.width(line.get());
        for (int index = 0; index < shown.size(); index++) {
            width += (index == 0 ? AFTER_LINE : BETWEEN) + shown.get(index).getWidth();
        }
        return width;
    }

    /** Draws the line with its left end at {@code x} and its top at {@code y}, and puts the buttons after it. */
    void draw(GuiGraphics graphics, Font font, int x, int y) {
        for (MenuButton button : List.of(skip, stop, play)) {
            button.visible = shown.contains(button);
        }
        if (line.isEmpty()) {
            return;
        }
        graphics.drawString(font, line.get(), x, y, MenuLook.TEXT_SOFT, true);
        int left = x + font.width(line.get());
        for (int index = 0; index < shown.size(); index++) {
            MenuButton button = shown.get(index);
            left += index == 0 ? AFTER_LINE : BETWEEN;
            button.setPosition(left, y - TEXT_TOP);
            left += button.getWidth();
        }
    }
}
