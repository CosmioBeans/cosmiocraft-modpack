package io.github.cosmiobeans.cosmiocraft.client.map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

/** The key a face's picture is kept under: two players with the same skin have a frame each. */
class MapFramesTest {
    private static final ResourceLocation SKIN = ResourceLocation.parse("minecraft:skins/0a1b");

    @Test
    void aColorHasAPictureOfItsOwn() {
        assertEquals(ResourceLocation.parse("minecraft:skins/0a1b.ff4fa8ff"), MapFrames.key(SKIN, 0xFF4FA8FF));
        assertNotEquals(MapFrames.key(SKIN, 0xFFFF9F2E), MapFrames.key(SKIN, 0xFF4FA8FF));
    }

    @Test
    void withoutAColorTheMapsOwnKeyStays() {
        assertEquals(SKIN, MapFrames.key(SKIN, 0xFFFFFFFF));
        assertEquals("other", MapFrames.key("other", 0xFF4FA8FF));
    }
}
