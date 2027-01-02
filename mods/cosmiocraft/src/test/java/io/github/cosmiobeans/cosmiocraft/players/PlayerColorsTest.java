package io.github.cosmiobeans.cosmiocraft.players;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.IntStream;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.phys.Vec3;
import org.junit.jupiter.api.Test;

/** The colors of the players and the message that carries them. */
class PlayerColorsTest {
    private static UUID player(int number) {
        return new UUID(7, number);
    }

    @Test
    void everyPlayerHasAnOwnColorAsLongAsTheListLasts() {
        PlayerColors colors = new PlayerColors();
        int count = PlayerColors.colors().length;
        Set<Integer> given = new HashSet<>();
        for (int number = 0; number < count; number++) {
            given.add(colors.color(player(number)));
        }
        assertEquals(count, given.size());
        assertEquals(colors.color(player(0)), colors.color(player(count)), "the list starts over");
    }

    @Test
    void aColorStaysAndIsSaved() {
        PlayerColors colors = new PlayerColors();
        int first = colors.color(player(1));
        int second = colors.color(player(2));
        assertEquals(first, colors.color(player(1)));
        PlayerColors loaded = PlayerColors.load(colors.save(new CompoundTag(), null), null);
        assertEquals(second, loaded.color(player(2)));
        assertEquals(first, loaded.color(player(1)));
    }

    @Test
    void theNextColorIsAnotherThatNobodyHas() {
        PlayerColors colors = new PlayerColors();
        int other = colors.color(player(2));
        Set<Integer> seen = new HashSet<>();
        int free = PlayerColors.colors().length - 1;
        for (int press = 0; press < free; press++) {
            int before = colors.color(player(1));
            int now = colors.next(player(1), List.of(player(1), player(2)));
            assertNotEquals(before, now);
            assertNotEquals(other, now);
            seen.add(now);
        }
        assertEquals(free, seen.size(), "pressing on goes through every free color");
    }

    @Test
    void withEveryColorTakenTheNextIsStillAnother() {
        PlayerColors colors = new PlayerColors();
        for (int number = 0; number < PlayerColors.colors().length; number++) {
            colors.color(player(number));
        }
        List<UUID> everyone = IntStream.range(0, PlayerColors.colors().length).mapToObj(PlayerColorsTest::player).toList();
        int before = colors.color(player(3));
        assertNotEquals(before, colors.next(player(3), everyone));
    }

    @Test
    void amongFewPlayersTheColorOfAFriendWhoIsAwayIsNotTaken() {
        PlayerColors colors = new PlayerColors();
        colors.color(player(1));
        int friend = colors.color(player(2));
        for (int press = 0; press < 2 * PlayerColors.colors().length; press++) {
            assertNotEquals(friend, colors.next(player(1), List.of(player(1))));
        }
    }

    @Test
    void amongManyPlayersTheColorOfSomeoneWhoIsGoneIsFree() {
        PlayerColors colors = new PlayerColors();
        int length = PlayerColors.colors().length;
        for (int number = 0; number < length; number++) {
            colors.color(player(number));
        }
        // Player 1 is online with the next color; 2 is not, so theirs is the one to take.
        int now = colors.next(player(0), List.of(player(0), player(1)));
        assertNotEquals(colors.color(player(1)), now);
        assertEquals(colors.color(player(2)), now);
    }

    @Test
    void theColorsAreToldApart() {
        int[] colors = PlayerColors.colors();
        for (int one = 0; one < colors.length; one++) {
            for (int other = one + 1; other < colors.length; other++) {
                int first = colors[one];
                int second = colors[other];
                assertTrue(apart(first, second) > 70,
                        () -> Integer.toHexString(first) + " is close to " + Integer.toHexString(second));
            }
        }
    }

    private static int apart(int one, int other) {
        return Math.abs((one >> 16) - (other >> 16)) + Math.abs((one >> 8 & 0xFF) - (other >> 8 & 0xFF))
                + Math.abs((one & 0xFF) - (other & 0xFF));
    }

    @Test
    void noColorIsOneTheMapUsesForAnotherKind() {
        // Xaero's colors are the game's sixteen: red, green, light purple, aqua, dark gray and white are taken.
        List<Integer> kinds = List.of(0xFF5555, 0x55FF55, 0xFF55FF, 0x55FFFF, 0x555555, 0xFFFFFF);
        for (int color : PlayerColors.colors()) {
            for (int kind : kinds) {
                assertTrue(apart(color, kind) > 75, () -> Integer.toHexString(color) + " is close to " + Integer.toHexString(kind));
            }
        }
    }

    @Test
    void theMessageCarriesEveryone() {
        PlayersPayload.Place place = new PlayersPayload.Place(
                ResourceKey.create(Registries.DIMENSION, ResourceLocation.parse("minecraft:the_nether")), new Vec3(1.5, 64, -3));
        Map<UUID, PlayersPayload.Told> everyone = Map.of(
                player(1), new PlayersPayload.Told(0x4FA8FF, 18, 20, Optional.of(place)),
                player(2), new PlayersPayload.Told(0xFF9F2E, 30, 40, Optional.empty()));
        assertEquals(everyone, PlayersPayload.of(everyone).players());

        ByteBuf sent = Unpooled.buffer();
        PlayersPayload.CODEC.encode(sent, PlayersPayload.of(everyone));
        assertEquals(everyone, PlayersPayload.CODEC.decode(sent).players());
        assertEquals(0, sent.readableBytes());
    }

    @Test
    void anActionNamesItsPlayer() {
        ByteBuf sent = Unpooled.buffer();
        PlayerActionPayload color = new PlayerActionPayload(PlayerActionPayload.COLOR, player(3));
        PlayerActionPayload.CODEC.encode(sent, color);
        assertEquals(color, PlayerActionPayload.CODEC.decode(sent));
        assertEquals(0, sent.readableBytes());
    }
}
