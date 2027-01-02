package io.github.cosmiobeans.cosmiocraft.guide;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.BitSet;
import java.util.List;
import java.util.Map;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

class MobHomesTest {
    private static ResourceLocation id(String id) {
        return ResourceLocation.parse(id);
    }

    private static BitSet bits(int... numbers) {
        BitSet bits = new BitSet();
        for (int number : numbers) {
            bits.set(number);
        }
        return bits;
    }

    @Test
    void whatTheServerWritesTheGameReads() {
        MobHomes homes = new MobHomes(List.of(id("overworld"), id("the_nether")),
                List.of(new MobHomes.Home(id("plains"), 0), new MobHomes.Home(id("somemod:marsh"), 0), new MobHomes.Home(id("basalt_deltas"), 1)),
                List.of(id("swamp_hut")), Map.of(id("witch"), bits(0, 1), id("magma_cube"), bits(2)), Map.of(id("witch"), bits(0)));
        assertEquals(homes, MobHomes.read(homes.write()));
    }

    @Test
    void aMessageThatIsCutShortOrWrongStillReads() {
        MobHomes empty = MobHomes.read(new CompoundTag());
        assertTrue(empty.biomes().isEmpty() && empty.inBiomes().isEmpty() && empty.inStructures().isEmpty());
        CompoundTag data = new MobHomes(List.of(), List.of(new MobHomes.Home(id("plains"), 7)), List.of(),
                Map.of(id("witch"), bits(0, 90)), Map.of()).write();
        MobHomes read = MobHomes.read(data);
        assertEquals(-1, read.biomes().get(0).dimension());
        assertEquals(bits(0), read.inBiomes().get(id("witch")));
    }
}
