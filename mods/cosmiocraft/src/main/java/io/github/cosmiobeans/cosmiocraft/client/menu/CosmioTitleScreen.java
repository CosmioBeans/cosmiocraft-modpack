package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import net.minecraft.SharedConstants;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.CreditsAndAttributionScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.multiplayer.SafetyScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.network.chat.Component;
import net.neoforged.neoforge.client.gui.ModListScreen;

/**
 * The pack's main menu: the Moon base, and a band across the bottom with the pack's name and five buttons
 * (Singleplayer, Multiplayer, Mods, Options, Quit Game). The pack and game versions sit above the band on the left,
 * with the track of the pack's music that plays over them, and the copyright line on the right. It is the game's title screen with its own parts, so whatever looks for the title screen
 * still finds it; Realms, the language and accessibility buttons, the logo and the splash text are left out.
 */
public final class CosmioTitleScreen extends TitleScreen implements MenuScreen {
    private static final Component COPYRIGHT = Component.translatable("title.credits");
    /** Room on each side of a button's label. */
    private static final int PADDING = 9;
    private static final int BRAND_GAP = 18;
    /** Room left free at each end of the row. */
    private static final int MARGIN = 8;

    private final MenuSpace space = new MenuSpace();
    private final List<AbstractWidget> own = new ArrayList<>();
    private Component version = Component.empty();
    private int brandX;

    public CosmioTitleScreen() {
        super(false);
    }

    @Override
    protected void init() {
        own.clear();
        String game = SharedConstants.getCurrentVersion().getName();
        version = CosmioCraft.identity().version()
                .map(pack -> Component.translatable("cosmiocraft.menu.version", pack, game))
                .orElseGet(() -> Component.translatable("cosmiocraft.menu.version_unknown", game));
        List<MenuButton> row = new ArrayList<>();
        row.add(button("menu.singleplayer", b -> minecraft.setScreen(new SelectWorldScreen(this))));
        MenuButton multiplayer = button("menu.multiplayer", b -> minecraft.setScreen(
                minecraft.options.skipMultiplayerWarning ? new JoinMultiplayerScreen(this) : new SafetyScreen(this)));
        multiplayer.active = minecraft.allowsMultiplayer();
        row.add(multiplayer);
        row.add(button("fml.menu.mods", b -> minecraft.setScreen(new ModListScreen(this))));
        row.add(button("menu.options", b -> minecraft.setScreen(new OptionsScreen(this, minecraft.options))));
        row.add(button("menu.quit", b -> minecraft.stop()));

        int rowWidth = MenuLook.BRAND_WIDTH + BRAND_GAP;
        for (MenuButton button : row) {
            button.setWidth(font.width(button.getMessage()) + 2 * PADDING);
            rowWidth += button.getWidth();
        }
        space.fit(minecraft, rowWidth + 2 * MARGIN);
        int x = (space.width() - rowWidth) / 2;
        int y = space.height() - MenuLook.ROW_TOP;
        brandX = x;
        x += MenuLook.BRAND_WIDTH + BRAND_GAP;
        for (MenuButton button : row) {
            button.setRectangle(button.getWidth(), MenuLook.ROW_HEIGHT, x, y);
            x += button.getWidth();
            add(button);
        }
        MenuButton credits = new MenuButton(COPYRIGHT, MenuButton.Style.TEXT,
                b -> minecraft.setScreen(new CreditsAndAttributionScreen(this)));
        int creditsWidth = font.width(COPYRIGHT);
        credits.setRectangle(creditsWidth, font.lineHeight + 1, space.width() - MenuLook.TEXT_SIDE - creditsWidth, textY());
        add(credits);
    }

    private MenuButton button(String key, Consumer<MenuButton> action) {
        return new MenuButton(Component.translatable(key), MenuButton.Style.PLAIN, action);
    }

    private void add(MenuButton button) {
        own.add(addRenderableWidget(button));
    }

    private int textY() {
        return space.height() - MenuLook.BAND - MenuLook.TEXT_ABOVE_BAND;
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
        MenuLook.moon(graphics);
        space.begin(graphics);
        int height = space.height();
        MenuLook.band(graphics, space.width(), height);
        MenuLook.picture(graphics, MenuLook.BRAND, brandX, height - MenuLook.ROW_TOP, MenuLook.BRAND_WIDTH,
                MenuLook.BRAND_HEIGHT, MenuLook.BRAND_PIXELS_WIDE, MenuLook.BRAND_PIXELS_HIGH);
        graphics.drawString(font, version, MenuLook.TEXT_SIDE, textY(), MenuLook.TEXT, true);
        MenuLook.music(graphics, font, height, 1);
        int x = space.toUnits(mouseX);
        int y = space.toUnits(mouseY);
        for (AbstractWidget widget : own) {
            widget.render(graphics, x, y, partialTick);
        }
        space.end(graphics);
    }

    @Override
    public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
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
