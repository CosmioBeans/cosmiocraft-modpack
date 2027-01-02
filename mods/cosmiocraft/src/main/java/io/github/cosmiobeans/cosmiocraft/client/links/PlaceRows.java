package io.github.cosmiobeans.cosmiocraft.client.links;

import io.github.cosmiobeans.cosmiocraft.PlaceNames;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import io.github.cosmiobeans.cosmiocraft.links.PlaceLinks;
import io.github.cosmiobeans.cosmiocraft.links.PlaceText.Place;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.PlayerFaceRenderer;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;

/**
 * The places that the list of the chat line offers after a curly bracket: where the player is, where the player last
 * died, and where the others are whose places the server tells. Render thread only.
 */
final class PlaceRows {
    private static final int PICTURE = 16;

    /** A place with its name; {@code info} is the player whose face stands in front, or null for the place of death. */
    private record PlaceRow(String name, int color, String side, String written, PlayerInfo info) implements ChatLinkList.Row {
        @Override
        public void draw(GuiGraphics graphics, int x, int y) {
            if (info == null) {
                graphics.renderItem(new ItemStack(Items.RECOVERY_COMPASS), x, y);
            } else {
                PlayerFaceRenderer.draw(graphics, info.getSkin(), x, y, PICTURE);
            }
        }
    }

    private PlaceRows() {
    }

    /** The places whose names fit what is typed, best first; none for a number, which the player writes out. */
    static List<ChatLinkList.Row> find(String typed) {
        String folded = LinkSearch.fold(typed.strip());
        if (!folded.isEmpty() && !Character.isLetter(folded.charAt(0))) {
            return List.of();
        }
        List<ChatLinkList.Row> rows = new ArrayList<>(all());
        rows.removeIf(row -> rank(row, folded) < 0);
        rows.sort(Comparator.comparingInt(row -> rank(row, folded)));
        return rows;
    }

    private static int rank(ChatLinkList.Row row, String folded) {
        return LinkSearch.rank(LinkSearch.fold(row.name()), folded);
    }

    private static List<ChatLinkList.Row> all() {
        LocalPlayer player = Minecraft.getInstance().player;
        ClientPacketListener connection = Minecraft.getInstance().getConnection();
        if (player == null || connection == null) {
            return List.of();
        }
        List<ChatLinkList.Row> rows = new ArrayList<>();
        PlayerInfo self = connection.getPlayerInfo(player.getUUID());
        if (self != null) {
            rows.add(row(Component.translatable("cosmiocraft.links.here").getString(), 0,
                    GlobalPos.of(player.level().dimension(), player.blockPosition()), self));
        }
        player.getLastDeathLocation().ifPresent(place ->
                rows.add(row(Component.translatable("cosmiocraft.links.death").getString(), 0, place, null)));
        List<ChatLinkList.Row> others = new ArrayList<>();
        OtherPlayers.places().forEach((id, place) -> {
            PlayerInfo info = connection.getPlayerInfo(id);
            if (info != null) {
                others.add(row(info.getProfile().getName(), 0xFF000000 | OtherPlayers.color(id).orElse(0xFFFFFF),
                        GlobalPos.of(place.dimension(), BlockPos.containing(place.position())), info));
            }
        });
        others.sort(Comparator.comparing(ChatLinkList.Row::name, String.CASE_INSENSITIVE_ORDER));
        rows.addAll(others);
        return rows;
    }

    /** A place is written with its dimension where that isn't the one the player is in. */
    private static PlaceRow row(String name, int color, GlobalPos at, PlayerInfo info) {
        ResourceKey<Level> here = Minecraft.getInstance().player.level().dimension();
        ResourceLocation other = at.dimension() == here ? null : at.dimension().location();
        BlockPos pos = at.pos();
        Place place = new Place(pos.getX(), pos.getY(), pos.getZ(), other == null ? null : PlaceLinks.name(other));
        String side = place.numbers(", ");
        return new PlaceRow(name, color, other == null ? side : PlaceNames.dimension(other).getString() + " " + side,
                place.written(), info);
    }
}
