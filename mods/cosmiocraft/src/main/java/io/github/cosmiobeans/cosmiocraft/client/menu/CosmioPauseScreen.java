package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.realmsclient.RealmsMainScreen;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.guide.Guide;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionNumbers;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import javax.annotation.Nullable;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.GenericMessageScreen;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.ShareToLanScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.achievement.StatsScreen;
import net.minecraft.client.gui.screens.advancements.AdvancementsScreen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.neoforged.neoforge.client.gui.ModListScreen;

/**
 * The pack's pause menu: the world blurred behind a band across the bottom with the green Back to Game button and the
 * others in a row (Advancements, Statistics, Options, Mods, Open to LAN in a world of one's own, and Save and Quit to
 * Title or Disconnect), and on the band the deck of {@link PauseFacts}, a strip of the band's look with three
 * sections side by side: the place with a picture of the sky on the left, the music player in the middle
 * ({@link MusicPanel}: the cover and the name of what plays with the buttons to the next song and stop, or play, and
 * in the Overworld the button for the mix), and the visit and the server on the right. In the middle at the top is
 * the pack's name in its own letters, and under it a tip that changes, {@link PauseTip}; at the top right is the list of
 * the players online, {@link PlayersPanel}. It is the game's pause
 * screen with its own parts, so whatever looks for the pause screen still finds it;
 * the feedback, bug report, server links and player reporting buttons are left out. The pause without a menu (F3 and
 * Esc) stays the game's own.
 */
public final class CosmioPauseScreen extends PauseScreen implements MenuScreen {
    /** The room on each side of a button's label where the window has it. */
    private static final int PADDING = 8;
    /** Where the pack's name starts below the window's top, and how far under the name the tip starts. */
    private static final int BRAND_TOP = 10;
    private static final int TIP_GAP = 5;

    private final MenuSpace space = new MenuSpace();
    private final List<AbstractWidget> own = new ArrayList<>();
    private final PauseTip tip = new PauseTip();
    private MusicPanel music;
    @Nullable
    private PlayersPanel players;
    private int rowWidth;

    public CosmioPauseScreen() {
        super(true);
        // The numbers of the session are the server's to tell: they come a moment after the menu is up.
        SessionNumbers.ask();
    }

    @Override
    protected void init() {
        own.clear();
        MenuButton back = new MenuButton(Component.translatable("menu.returnToGame"), MenuButton.Style.GO, b -> {
            minecraft.setScreen(null);
            minecraft.mouseHandler.grabMouse();
        });
        List<MenuButton> row = new ArrayList<>();
        row.add(button(Guide.title(), b -> Guide.open(this)));
        row.add(button(Component.translatable("gui.advancements"),
                b -> minecraft.setScreen(new AdvancementsScreen(minecraft.player.connection.getAdvancements(), this))));
        row.add(button(Component.translatable("gui.stats"),
                b -> minecraft.setScreen(new StatsScreen(this, minecraft.player.getStats()))));
        row.add(button(Component.translatable("menu.options"),
                b -> minecraft.setScreen(new OptionsScreen(this, minecraft.options))));
        row.add(button(Component.translatable("fml.menu.mods"), b -> minecraft.setScreen(new ModListScreen(this))));
        if (minecraft.hasSingleplayerServer() && !minecraft.getSingleplayerServer().isPublished()) {
            row.add(button(Component.translatable("menu.shareToLan"), b -> minecraft.setScreen(new ShareToLanScreen(this))));
        }
        Component leave = minecraft.isLocalServer() ? Component.translatable("menu.returnToMenu")
                : CommonComponents.GUI_DISCONNECT;
        row.add(button(leave, b -> {
            b.active = false;
            minecraft.getReportingContext().draftReportHandled(minecraft, this, this::leave, true);
        }));

        int words = font.width(back.getMessage());
        for (MenuButton button : row) {
            words += font.width(button.getMessage());
        }
        space.fit(minecraft, MenuRow.narrowest(PADDING, words, row.size(), true));
        MenuRow room = MenuRow.fitting(PADDING, words, row.size(), true, space.width());
        rowWidth = room.width(words, row.size(), true);
        back.setWidth(font.width(back.getMessage()) + 2 * room.go());
        for (MenuButton button : row) {
            button.setWidth(font.width(button.getMessage()) + 2 * room.label());
        }
        int x = (space.width() - rowWidth) / 2;
        int y = space.height() - MenuLook.ROW_TOP;
        back.setRectangle(back.getWidth(), MenuLook.GO_HEIGHT, x, y - 1);
        add(back);
        x += back.getWidth() + room.gap();
        for (MenuButton button : row) {
            button.setRectangle(button.getWidth(), MenuLook.ROW_HEIGHT, x, y);
            x += button.getWidth();
            add(button);
        }
        music = new MusicPanel(this::add);
        players = ClientSettings.SPEC.isLoaded() && ClientSettings.PAUSE_PLAYERS.get() && PlayersPanel.there(minecraft)
                ? new PlayersPanel() : null;
        if (players != null) {
            own.add(addRenderableWidget(players));
        }
    }

    private MenuButton button(Component label, Consumer<MenuButton> action) {
        return new MenuButton(label, MenuButton.Style.PLAIN, action);
    }

    private void add(MenuButton button) {
        own.add(addRenderableWidget(button));
    }

    /** What the game's own pause menu does on Save and Quit to Title and on Disconnect. */
    private void leave() {
        boolean local = minecraft.isLocalServer();
        ServerData server = minecraft.getCurrentServer();
        minecraft.level.disconnect();
        if (local) {
            minecraft.disconnect(new GenericMessageScreen(Component.translatable("menu.savingLevel")));
        } else {
            minecraft.disconnect();
        }
        TitleScreen title = new TitleScreen();
        if (local) {
            minecraft.setScreen(title);
        } else if (server != null && server.isRealm()) {
            minecraft.setScreen(new RealmsMainScreen(title));
        } else {
            minecraft.setScreen(new JoinMultiplayerScreen(title));
        }
    }

    @Override
    public void dropForeign() {
        for (GuiEventListener child : List.copyOf(children())) {
            if (!own.contains(child)) {
                removeWidget(child);
            }
        }
    }

    @Override
    public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        dropForeign();
        renderBackground(graphics, mouseX, mouseY, partialTick);
        space.begin(graphics);
        int height = space.height();
        int playersWidth = PlayersPanel.width(space.width(), MenuLook.BRAND_WIDTH);
        MenuLook.band(graphics, space.width(), height);
        int x = space.toUnits(mouseX);
        int y = space.toUnits(mouseY);
        PauseFacts.Deck deck = PauseFacts.draw(graphics, font, minecraft, space.width(), height,
                ClientSettings.SPEC.isLoaded() && ClientSettings.PAUSE_FACTS.get(), music, rowWidth, x, y);
        MenuLook.picture(graphics, MenuLook.BRAND, (space.width() - MenuLook.BRAND_WIDTH) / 2, BRAND_TOP,
                MenuLook.BRAND_WIDTH, MenuLook.BRAND_HEIGHT, MenuLook.BRAND_PIXELS_WIDE, MenuLook.BRAND_PIXELS_HIGH);
        if (ClientSettings.SPEC.isLoaded() && ClientSettings.PAUSE_TIPS.get()) {
            // The same on both sides, whether the list is open or not, so that the tip doesn't move with it.
            tip.draw(graphics, font, space.width(), BRAND_TOP + MenuLook.BRAND_HEIGHT + TIP_GAP,
                    players == null ? PauseTip.SIDE : playersWidth + 2 * PlayersPanel.SIDE);
        }
        for (AbstractWidget widget : own) {
            widget.render(graphics, x, y, partialTick);
        }
        if (players != null) {
            players.draw(graphics, font, space, playersWidth, deck.top(), x, y, partialTick);
        }
        PauseFacts.name(graphics, font, deck.name(), space.width(), x, y);
        space.end(graphics);
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        return super.mouseClicked(space.toUnits(mouseX), space.toUnits(mouseY), button);
    }

    @Override
    public boolean mouseReleased(double mouseX, double mouseY, int button) {
        return super.mouseReleased(space.toUnits(mouseX), space.toUnits(mouseY), button);
    }

    @Override
    public boolean mouseDragged(double mouseX, double mouseY, int button, double dragX, double dragY) {
        return super.mouseDragged(space.toUnits(mouseX), space.toUnits(mouseY), button, space.toUnits(dragX),
                space.toUnits(dragY));
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
        return super.mouseScrolled(space.toUnits(mouseX), space.toUnits(mouseY), scrollX, scrollY);
    }

    @Override
    public void mouseMoved(double mouseX, double mouseY) {
        super.mouseMoved(space.toUnits(mouseX), space.toUnits(mouseY));
    }
}
