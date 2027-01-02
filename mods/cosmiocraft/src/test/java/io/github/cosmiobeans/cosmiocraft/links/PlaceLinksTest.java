package io.github.cosmiobeans.cosmiocraft.links;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

/** Which dimension a place in a chat message names. */
class PlaceLinksTest {
    private static final ResourceLocation NETHER = ResourceLocation.parse("minecraft:the_nether");
    private static final ResourceLocation AETHER = ResourceLocation.parse("aether:the_aether");
    private static final List<ResourceLocation> DIMENSIONS = List.of(NETHER, AETHER,
            ResourceLocation.parse("one:moon"), ResourceLocation.parse("other:moon"));

    @Test
    void aDimensionIsFoundByItsIdOrItsPath() {
        assertEquals(NETHER, PlaceLinks.find("the_nether", DIMENSIONS));
        assertEquals(NETHER, PlaceLinks.find("minecraft:the_nether", DIMENSIONS));
        assertEquals(AETHER, PlaceLinks.find("the_aether", DIMENSIONS));
        assertEquals(AETHER, PlaceLinks.find("aether:the_aether", DIMENSIONS));
    }

    @Test
    void aNameOfNoneOrOfTwoIsNotFound() {
        assertNull(PlaceLinks.find("nowhere", DIMENSIONS));
        assertNull(PlaceLinks.find("moon", DIMENSIONS));
        assertNull(PlaceLinks.find("minecraft:the_aether", DIMENSIONS));
    }

    @Test
    void theNameWrittenIsFoundAgain() {
        for (ResourceLocation dimension : DIMENSIONS) {
            assertEquals(dimension, PlaceLinks.find(PlaceLinks.name(dimension), DIMENSIONS));
        }
        assertEquals("the_nether", PlaceLinks.name(NETHER));
    }
}
