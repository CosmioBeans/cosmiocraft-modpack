package io.github.cosmiobeans.cosmiocraft.client.refusal;

import io.github.cosmiobeans.cosmiocraft.PackVersion;
import java.util.Optional;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.MultiLineTextWidget;
import net.minecraft.client.gui.components.StringWidget;
import net.minecraft.client.gui.layouts.FrameLayout;
import net.minecraft.client.gui.layouts.LinearLayout;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;

/**
 * Shown instead of NeoForge's table of failed channels when a server refuses a join: both pack versions on one line,
 * one sentence on what fixes it, and a Details button that opens NeoForge's own screen, so nothing is hidden. It looks
 * like the game's own disconnect screen.
 */
public final class RefusalScreen extends Screen {
    private final Screen details;
    private final Screen back;
    private final Optional<String> serverVersion;
    private final Optional<String> gameVersion;
    private final boolean packDiffers;
    private LinearLayout layout = LinearLayout.vertical();

    /**
     * @param details       NeoForge's or the game's own screen for this refusal
     * @param back          where the back button goes: the screen the join started from
     * @param serverVersion the server's pack version, when known
     * @param gameVersion   this game's pack version, when known
     * @param packDiffers   the mods both sides need differ
     */
    public RefusalScreen(Screen details, Screen back, Optional<String> serverVersion, Optional<String> gameVersion,
            boolean packDiffers) {
        super(Component.translatable("cosmiocraft.refusal.title"));
        this.details = details;
        this.back = back;
        this.serverVersion = serverVersion;
        this.gameVersion = gameVersion;
        this.packDiffers = packDiffers;
    }

    /** "Server: CosmioCraft 1.2.2. This game: CosmioCraft 1.2.1." */
    public Component versionsLine() {
        Component server = serverVersion
                .map(v -> Component.translatable("cosmiocraft.refusal.server", v))
                .orElseGet(() -> Component.translatable("cosmiocraft.refusal.server_unknown"));
        Component game = gameVersion
                .map(v -> Component.translatable("cosmiocraft.refusal.game", v))
                .orElseGet(() -> Component.translatable("cosmiocraft.refusal.game_unknown"));
        return Component.empty().append(server).append(CommonComponents.SPACE).append(game);
    }

    /** What fixes it, depending on which side is newer. */
    public Component fixLine() {
        Optional<PackVersion> server = serverVersion.flatMap(PackVersion::parse);
        Optional<PackVersion> game = gameVersion.flatMap(PackVersion::parse);
        if (server.isPresent() && game.isPresent()) {
            if (server.get().isNewerThan(game.get())) {
                return Component.translatable("cosmiocraft.refusal.fix.update", serverVersion.get());
            }
            if (game.get().isNewerThan(server.get())) {
                return Component.translatable("cosmiocraft.refusal.fix.server_behind");
            }
            return Component.translatable(packDiffers ? "cosmiocraft.refusal.fix.repair" : "cosmiocraft.refusal.fix.other_mods");
        }
        if (serverVersion.isPresent()) {
            return Component.translatable("cosmiocraft.refusal.fix.update", serverVersion.get());
        }
        return Component.translatable("cosmiocraft.refusal.fix.match");
    }

    public Screen detailsScreen() {
        return details;
    }

    @Override
    protected void init() {
        layout = LinearLayout.vertical();
        layout.defaultCellSetting().alignHorizontallyCenter().padding(10);
        layout.addChild(new StringWidget(title, font));
        layout.addChild(new MultiLineTextWidget(versionsLine(), font).setMaxWidth(width - 50).setCentered(true));
        layout.addChild(new MultiLineTextWidget(fixLine(), font).setMaxWidth(width - 50).setCentered(true));
        layout.defaultCellSetting().padding(2);
        layout.addChild(Button.builder(Component.translatable("cosmiocraft.refusal.details"),
                button -> RefusalScreens.openDetails(minecraft, details)).width(200).build());
        layout.addChild(Button.builder(Component.translatable("gui.toMenu"), button -> minecraft.setScreen(back)).width(200).build());
        layout.arrangeElements();
        layout.visitWidgets(this::addRenderableWidget);
        repositionElements();
    }

    @Override
    protected void repositionElements() {
        FrameLayout.centerInRectangle(layout, getRectangle());
    }

    @Override
    public Component getNarrationMessage() {
        return CommonComponents.joinForNarration(title, versionsLine(), fixLine());
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }
}
