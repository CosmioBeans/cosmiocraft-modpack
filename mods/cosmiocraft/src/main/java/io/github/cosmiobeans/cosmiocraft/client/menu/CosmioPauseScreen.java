package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.realmsclient.RealmsMainScreen;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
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
 * The pack's pause menu: the world blurred behind a band across the bottom with the block, the green Back to Game button
 * and the others in a row (Advancements, Statistics, Options, Mods, Open to LAN in a world of one's own, and Save and
 * Quit to Title or Disconnect), and above the band the facts of {@link PauseFacts}: the place and the world's time on
 * the left, the local time and the session on the right. Over the left ones is the music's row, {@link MusicRow}: the
 * song that plays with the buttons Skip and Stop, or Play. It is the game's pause screen with its own parts, so whatever
 * looks for the pause screen still finds it; the feedback, bug report, server links and player reporting buttons are
 * left out. The pause without a menu (F3 and Esc) stays the game's own.
 */
public final class CosmioPauseScreen extends PauseScreen implements MenuScreen {
    private static final int PADDING = 8;
    private static final int CUBE = 22;
    private static final int CUBE_GAP = 16;
    private static final int MARGIN = 8;

    private final MenuSpace space = new MenuSpace();
    private final List<AbstractWidget> own = new ArrayList<>();
    private MusicRow music;
    private int cubeX;

    public CosmioPauseScreen() {
        super(true);
    }

    @Override
    protected void init() {
        own.clear();
        MenuButton back = new MenuButton(Component.translatable("menu.returnToGame"), MenuButton.Style.GO, b -> {
            minecraft.setScreen(null);
            minecraft.mouseHandler.grabMouse();
        });
        back.setWidth(font.width(back.getMessage()) + 2 * MenuLook.GO_PADDING);
        List<MenuButton> row = new ArrayList<>();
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

        int rowWidth = CUBE + CUBE_GAP + back.getWidth() + MenuLook.GO_GAP;
        for (MenuButton button : row) {
            button.setWidth(font.width(button.getMessage()) + 2 * PADDING);
            rowWidth += button.getWidth();
        }
        space.fit(minecraft, rowWidth + 2 * MARGIN);
        int x = (space.width() - rowWidth) / 2;
        int y = space.height() - MenuLook.ROW_TOP;
        cubeX = x;
        x += CUBE + CUBE_GAP;
        back.setRectangle(back.getWidth(), MenuLook.GO_HEIGHT, x, y - 1);
        add(back);
        x += back.getWidth() + MenuLook.GO_GAP;
        for (MenuButton button : row) {
            button.setRectangle(button.getWidth(), MenuLook.ROW_HEIGHT, x, y);
            x += button.getWidth();
            add(button);
        }
        music = new MusicRow(font, this::add);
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
        MenuLook.band(graphics, space.width(), height);
        int musicWidth = music.measure(font);
        int rows = ClientSettings.SPEC.isLoaded() && ClientSettings.PAUSE_FACTS.get()
                ? PauseFacts.draw(graphics, font, minecraft, space.width(), height, musicWidth) : 0;
        music.draw(graphics, font, MenuLook.TEXT_SIDE, MenuLook.lineTop(font, height, rows));
        MenuLook.picture(graphics, MenuLook.CUBE, cubeX, height - MenuLook.ROW_TOP, CUBE, CUBE, MenuLook.CUBE_PIXELS,
                MenuLook.CUBE_PIXELS);
        int x = space.toUnits(mouseX);
        int y = space.toUnits(mouseY);
        for (AbstractWidget widget : own) {
            widget.render(graphics, x, y, partialTick);
        }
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
