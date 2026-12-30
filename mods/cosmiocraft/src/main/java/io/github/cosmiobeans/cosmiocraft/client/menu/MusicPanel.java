package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Now;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicPlayer;
import io.github.cosmiobeans.cosmiocraft.music.MusicDiscs;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.function.Consumer;
import net.minecraft.Util;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/**
 * The pause menu's music player: the cover of what plays, which is the disc of one of the pack's tracks and a
 * jukebox for any other music; beside it the song's title and under that its artist; a row of bars that rise and
 * fall while music plays ({@link SoundLevels}); and under the cover the buttons of {@link MusicPlayer}, drawn as a
 * player has them, to the next song and stop while a song of the game's music player plays, and play while no music
 * does. Music that a mod plays by itself is shown without them. In the Overworld a button on the right names the mix
 * of the pack's tracks and the game's songs and turns it to the next choice. With the Music slider or the Master
 * Volume at nothing there is no player, and with the buttons switched off none of the buttons.
 *
 * <p>The menu reads what plays once a frame ({@link #measure}) and then places the section; the buttons are the
 * screen's own parts and are drawn with its others.
 */
final class MusicPanel implements Instrument {
    private static final int LEAST_WIDTH = 160;
    private static final int MOST_WIDTH = 220;
    /** The cover's side, the item on it twice as large as in a slot. */
    private static final int COVER = 36;
    private static final int COVER_IN = 2;
    private static final int COVER_SCALE = 2;
    private static final int AFTER_COVER = 6;
    private static final int LEVELS_HIGH = 10;
    private static final int UNDER_COVER = 7;
    private static final int BUTTON_WIDTH = 17;
    private static final int BUTTON_HEIGHT = 13;
    private static final int BETWEEN = 2;
    private static final int BEFORE_MIX = 6;
    private static final int PADDING = 5;
    private static final String CUT = "...";
    private static final Component NONE = Component.translatable("cosmiocraft.music.none");

    private final MenuButton skip;
    private final MenuButton stop;
    private final MenuButton play;
    private final MenuButton mix;
    private final List<MenuButton> all;
    private Optional<MusicPlayer.Song> song = Optional.empty();
    private List<MenuButton> shown = List.of();
    private boolean mixed;
    private boolean any;
    private String coverOf = "";
    private ItemStack cover = ItemStack.EMPTY;

    MusicPanel(Consumer<MenuButton> add) {
        skip = button("cosmiocraft.music.skip", MenuPictures.SKIP, MusicPlayer::skip);
        stop = button("cosmiocraft.music.stop", MenuPictures.STOP, MusicPlayer::stop);
        play = button("cosmiocraft.music.play", MenuPictures.PLAY, MusicPlayer::play);
        mix = new MenuButton(Component.translatable("cosmiocraft.music.mix.both"), MenuButton.Style.SMALL,
                pressed -> MusicPlayer.nextBlend());
        mix.setHeight(BUTTON_HEIGHT);
        all = List.of(skip, stop, play, mix);
        for (MenuButton button : all) {
            button.visible = false;
            add.accept(button);
        }
    }

    private static MenuButton button(String label, PixelPicture sign, Runnable action) {
        MenuButton button = new MenuButton(Component.translatable(label), sign, pressed -> action.run());
        button.setWidth(BUTTON_WIDTH);
        button.setHeight(BUTTON_HEIGHT);
        return button;
    }

    /**
     * Reads what plays and hides the buttons, which {@link #draw} shows again. Returns whether there is a player to
     * draw.
     */
    boolean measure(Font font) {
        MusicPlayer.Playing playing = MusicPlayer.playing();
        boolean buttons = MusicPlayer.buttons();
        for (MenuButton button : all) {
            button.visible = false;
        }
        // A song that was just asked for has no name until the game has started it: until then the last one stays.
        if (playing.now() != Now.SONG || playing.song().isPresent()) {
            song = playing.song();
        }
        any = song.isPresent() || buttons && (playing.now() == Now.NONE || playing.now() == Now.SONG);
        shown = !buttons || !any ? List.of() : switch (playing.now()) {
            case SONG -> List.of(skip, stop);
            case NONE -> List.of(play);
            case OTHER, OFF -> List.of();
        };
        mixed = any && buttons && playing.now() != Now.OFF && MusicPlayer.mixed();
        if (mixed) {
            mix.setMessage(Component.translatable(
                    "cosmiocraft.music.mix." + MusicPlayer.blend().name().toLowerCase(Locale.ROOT)));
            mix.setWidth(font.width(mix.getMessage()) + 2 * PADDING);
        }
        return any;
    }

    /** The width of the row of buttons. */
    private int row() {
        int width = shown.isEmpty() ? 0 : shown.size() * (BUTTON_WIDTH + BETWEEN) - BETWEEN;
        return width + (mixed ? (shown.isEmpty() ? 0 : BEFORE_MIX) + mix.getWidth() : 0);
    }

    @Override
    public int width(Font font) {
        int words = song.map(named -> Math.max(font.width(named.title()), font.width(named.artist())))
                .orElse(font.width(NONE));
        return Math.max(Math.min(MOST_WIDTH, Math.max(LEAST_WIDTH, COVER + AFTER_COVER + words)), row());
    }

    @Override
    public int height(Font font) {
        return COVER + (row() == 0 ? 0 : UNDER_COVER + BUTTON_HEIGHT);
    }

    @Override
    public List<Component> draw(GuiGraphics graphics, Font font, int x, int y, int width, int height, int mouseX,
            int mouseY) {
        int left = x;
        int top = y;
        graphics.fill(left, top, left + COVER, top + COVER, MenuLook.LINE);
        graphics.fill(left + 1, top + 1, left + COVER - 1, top + COVER - 1, MenuLook.FIELD);
        graphics.pose().pushPose();
        graphics.pose().translate(left + COVER_IN, top + COVER_IN, 0);
        graphics.pose().scale(COVER_SCALE, COVER_SCALE, 1);
        graphics.renderItem(cover(), 0, 0);
        graphics.pose().popPose();
        int wordsX = left + COVER + AFTER_COVER;
        int room = x + width - wordsX;
        int line = font.lineHeight + 2;
        if (song.isPresent()) {
            // The title's capitals begin at the section's top, as the cover does and the first rows beside it.
            graphics.drawString(font, cut(font, song.get().title(), room), wordsX, top, MenuLook.TEXT, true);
            graphics.drawString(font, cut(font, song.get().artist(), room), wordsX, top + line, MenuLook.TEXT_SOFT, true);
        } else {
            graphics.drawString(font, NONE, wordsX, top, MenuLook.TEXT_SOFT, true);
        }
        SoundLevels.draw(graphics, wordsX, top + COVER, room, LEVELS_HIGH, song.isPresent(), Util.getMillis());
        List<Component> name = List.of();
        int rowTop = y + height - BUTTON_HEIGHT;
        int buttonX = left;
        for (MenuButton button : shown) {
            button.setPosition(buttonX, rowTop);
            button.visible = true;
            if (button.isMouseOver(mouseX, mouseY)) {
                name = List.of(button.getMessage());
            }
            buttonX += BUTTON_WIDTH + BETWEEN;
        }
        // In a section too narrow for the row, the buttons of the song stay.
        if (mixed && row() <= width) {
            mix.setPosition(x + width - mix.getWidth(), rowTop);
            mix.visible = true;
        }
        return name;
    }

    /** The disc of the pack's track with that title, and a jukebox for any other music and for none. */
    private ItemStack cover() {
        String title = song.map(MusicPlayer.Song::title).orElse("");
        if (cover.isEmpty() || !title.equals(coverOf)) {
            coverOf = title;
            String key = disc(title);
            Item disc = MusicDiscs.KEYS.contains(key) ? BuiltInRegistries.ITEM.get(MusicDiscs.item(key)) : Items.AIR;
            cover = new ItemStack(disc == Items.AIR ? Items.JUKEBOX : disc);
        }
        return cover;
    }

    /** A track's key as {@code pack/music.json} makes it from its title: "Rendezvous with Rama" is rendezvous_with_rama. */
    static String disc(String title) {
        return title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_").replaceAll("^_|_$", "");
    }

    /** The text, or as much of it as {@code room} holds before three dots. */
    private static String cut(Font font, String text, int room) {
        return font.width(text) <= room ? text : font.plainSubstrByWidth(text, room - font.width(CUT)) + CUT;
    }
}
