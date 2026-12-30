package io.github.cosmiobeans.cosmiocraft.tips;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class TipsTest {
    /** The game writes a key itself by its name and a binding by the key it is on: a mixed-up one shows as its id. */
    @Test
    void keysAndBindingsAreToldApart() {
        assertTrue(Tips.isKey("key.keyboard.r"));
        assertTrue(Tips.isKey("key.mouse.middle"));
        assertFalse(Tips.isKey("key.playerlist"));
        assertFalse(Tips.isKey("key.ftbquests.quests"));
        List<String> keys = Tips.ALL.stream().flatMap(t -> t.keys().stream()).filter(Tips::isKey).toList();
        assertEquals(List.of("key.keyboard.r", "key.keyboard.u"), keys);
    }

    @Test
    void everyTipHasAnIdOfItsOwn() {
        Set<String> ids = new HashSet<>();
        Tips.ALL.forEach(t -> assertTrue(ids.add(t.id()), t.id()));
    }
}
