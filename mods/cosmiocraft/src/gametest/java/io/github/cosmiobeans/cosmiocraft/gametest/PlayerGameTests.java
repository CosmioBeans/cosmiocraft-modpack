package io.github.cosmiobeans.cosmiocraft.gametest;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.players.PlayerActionPayload;
import io.github.cosmiobeans.cosmiocraft.players.PlayerColors;
import io.github.cosmiobeans.cosmiocraft.players.Players;
import java.util.Optional;
import java.util.UUID;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.network.chat.TextColor;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.level.GameRules;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** The colors of the players on a server, what it tells of them, and the buttons that ask it for something. */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class PlayerGameTests {
    private PlayerGameTests() {
    }

    /** The color of the part of a name that has letters. */
    private static int color(Component name) {
        return name.visit((Style style, String text) -> text.isEmpty() ? Optional.<TextColor>empty()
                : Optional.ofNullable(style.getColor()), Style.EMPTY).map(TextColor::getValue).orElse(-1);
    }

    /** The name in the chat and over the head, and the one in the list, have the color, and a machine's has none. */
    @SuppressWarnings("removal")
    @GameTest(template = "empty")
    public static void namesHaveThePlayersColor(GameTestHelper helper) {
        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        MinecraftServer server = player.server;
        int given = PlayerColors.of(server).color(player.getUUID());
        helper.assertTrue(color(player.getDisplayName()) == given, "the name has the color " + color(player.getDisplayName()));
        helper.assertTrue(color(player.getTabListDisplayName()) == given, "the name in the list has another color");
        helper.assertTrue(color(FakePlayerFactory.getMinecraft(helper.getLevel()).getDisplayName()) == -1, "a machine has a color");

        helper.assertTrue(Players.act(player, new PlayerActionPayload(PlayerActionPayload.COLOR, player.getUUID())), "no next color");
        int next = PlayerColors.of(server).color(player.getUUID());
        helper.assertTrue(next != given, "the color stayed");
        helper.assertTrue(color(player.getDisplayName()) == next && color(player.getTabListDisplayName()) == next,
                "a name kept the old color");
        server.getPlayerList().remove(player);
        helper.succeed();
    }

    /** A place is told unless the player can't be seen or the rule says no. */
    @SuppressWarnings("removal")
    @GameTest(template = "empty", batch = "playerPlaces")
    public static void placesAreToldUnlessHidden(GameTestHelper helper) {
        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        MinecraftServer server = player.server;
        helper.assertTrue(told(server, player), "the place is not told");
        player.addEffect(new MobEffectInstance(MobEffects.INVISIBILITY, 200));
        player.setInvisible(true);
        helper.assertFalse(told(server, player), "an invisible player's place is told");
        player.removeAllEffects();
        player.setInvisible(false);
        rule(server, "false");
        boolean hidden = !told(server, player);
        rule(server, "true");
        helper.assertTrue(hidden, "the rule showPlayerPlaces does nothing");
        helper.assertTrue(told(server, player), "the place stays hidden");
        server.getPlayerList().remove(player);
        helper.succeed();
    }

    private static boolean told(MinecraftServer server, ServerPlayer player) {
        return Players.everyone(server).get(player.getUUID()).place().isPresent();
    }

    private static void rule(MinecraftServer server, String value) {
        boolean[] set = {false};
        GameRules.visitGameRuleTypes(new GameRules.GameRuleTypeVisitor() {
            @Override
            public void visitBoolean(GameRules.Key<GameRules.BooleanValue> key, GameRules.Type<GameRules.BooleanValue> type) {
                if (key.getId().equals(Players.PLACES)) {
                    server.getGameRules().getRule(key).set(Boolean.parseBoolean(value), server);
                    set[0] = true;
                }
            }
        });
        if (!set[0]) {
            throw new IllegalStateException("The game has no rule " + Players.PLACES);
        }
    }

    /** One ping, then none for a while, and none to oneself or to nobody. */
    @SuppressWarnings("removal")
    @GameTest(template = "empty")
    public static void aPingReachesAnotherAndWaits(GameTestHelper helper) {
        ServerPlayer one = helper.makeMockServerPlayerInLevel();
        ServerPlayer other = helper.makeMockServerPlayerInLevel();
        PlayerActionPayload ping = new PlayerActionPayload(PlayerActionPayload.PING, other.getUUID());
        helper.assertFalse(Players.act(one, new PlayerActionPayload(PlayerActionPayload.PING, one.getUUID())), "a ping to oneself");
        helper.assertFalse(Players.act(one, new PlayerActionPayload(PlayerActionPayload.PING, new UUID(1, 2))),
                "a ping to nobody");
        helper.assertTrue(Players.act(one, ping), "the ping did nothing");
        helper.assertFalse(Players.act(one, ping), "a second ping at once");
        helper.assertTrue(Players.act(other, new PlayerActionPayload(PlayerActionPayload.PING, one.getUUID())),
                "one player's wait holds the other");
        helper.assertFalse(Players.act(one, new PlayerActionPayload(99, other.getUUID())), "an unknown action did something");
        one.server.getPlayerList().remove(one);
        one.server.getPlayerList().remove(other);
        helper.succeed();
    }
}
