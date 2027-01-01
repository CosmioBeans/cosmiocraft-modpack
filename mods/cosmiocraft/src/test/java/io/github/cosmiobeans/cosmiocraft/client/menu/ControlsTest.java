package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import net.minecraft.network.chat.Component;
import org.junit.jupiter.api.Test;

/** The parting of an option's label into its name and its value, and the fade the menus' parts share. */
class ControlsTest {
    private static String[] parted(Component label) {
        Controls.Words words = Controls.words(label);
        return words == null ? null : new String[] {words.name(), words.value().getString()};
    }

    private static void assertParted(String name, String value, Component label) {
        String[] parted = parted(label);
        assertEquals(name, parted[0]);
        assertEquals(value, parted[1]);
    }

    @Test
    void aLabelsNameAndValueArePartedInAnyLanguage() {
        Component name = Component.literal("FOV: Wide");
        assertParted("FOV: Wide", "90%", Component.translatableWithFallback("test.percent", "%s: %s%%", name, 90));
        assertParted("FOV: Wide", "+5%", Component.translatableWithFallback("test.add", "%s: +%s%%", name, 5));
        assertParted("FOV: Wide", "90", Component.translatableWithFallback("test.french", "%s : %s", name, 90));
        assertParted("FOV: Wide", "90", Component.translatableWithFallback("test.chinese", "%s\uFF1A%s", name, 90));
    }

    @Test
    void aPlainLabelIsPartedAtItsFirstColon() {
        assertParted("Volume", "50%", Component.literal("Volume: 50%"));
        assertParted("Time", "Day: 3", Component.literal("Time: Day: 3"));
        assertNull(parted(Component.literal("Done")));
        assertNull(parted(Component.literal(": 5")));
    }

    @Test
    void aSlidersEdgeReachesBothEndsAndStaysAtThePointer() {
        int width = 148;
        assertEquals(0, Controls.edge(0, width));
        assertEquals(width, Controls.edge(1, width) + 2, "full at 100%");
        assertEquals(0, Controls.edge(-3, width));
        for (int pixel = 3; pixel <= width - 3; pixel++) {
            // The game's own reckoning, in a button that is one pixel wider on each side.
            double value = (pixel + 1 - 4) / (double) (width + 2 - 8);
            assertEquals(pixel, Controls.edge(value, width) + 1, 3);
        }
    }

    @Test
    void theFadeTakesItsTimeBothWays() {
        Fade fade = new Fade();
        long start = 1_000_000_000L;
        assertEquals(0, fade.step(false, start));
        assertEquals(0.5F, fade.step(true, start + Fade.NANOS / 2), 0.01F);
        assertEquals(1, fade.step(true, start + Fade.NANOS * 2));
        assertEquals(0.5F, fade.step(false, start + Fade.NANOS * 5 / 2), 0.01F);
        assertEquals(1, fade.step(true, start + Fade.NANOS * 20), "a part that comes back is as it is at once");
    }

    @Test
    void aMixStaysBetweenItsColors() {
        assertEquals(0xFF102030, Fade.mix(0xFF102030, 0x00FFFFFF, 0));
        assertEquals(0x00FFFFFF, Fade.mix(0xFF102030, 0x00FFFFFF, 1));
        assertEquals(0x80808080, Fade.mix(0, 0xFFFFFFFF, 0.5F));
    }
}
