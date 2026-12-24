package io.github.cosmiobeans.cosmiocraft;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;
import org.junit.jupiter.api.Test;

/**
 * Reading and comparing pack versions: three numbers, no other format, compared as numbers and not as text.
 */
class PackVersionTest {
    private static PackVersion version(String text) {
        return PackVersion.parse(text).orElseThrow();
    }

    @Test
    void readsThreeNumbers() {
        assertEquals(new PackVersion(1, 2, 1), version("1.2.1"));
        assertEquals("1.2.1", version(" 1.2.1 ").toString());
    }

    @Test
    void refusesOtherFormats() {
        for (String text : new String[] {null, "", "1.2", "v1.2.1", "1.2.1-dev", "1.2.x", "-1.2.1"}) {
            assertEquals(Optional.empty(), PackVersion.parse(text), String.valueOf(text));
        }
    }

    @Test
    void comparesNumbersNotText() {
        assertTrue(version("1.10.0").isNewerThan(version("1.9.9")));
        assertTrue(version("2.0.0").isNewerThan(version("1.99.99")));
        assertFalse(version("1.2.1").isNewerThan(version("1.2.1")));
        assertEquals(0, version("1.2.1").compareTo(version("1.2.1")));
    }
}
