package io.github.cosmiobeans.cosmiocraft.client.links;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** How an item's name is compared with what is typed for a link. */
class LinkSearchTest {
    @Test
    void comparingLeavesOutCaseAndAccents() {
        assertEquals("cafe creme", LinkSearch.fold("Café Crème"));
        assertEquals("pico de diamante", LinkSearch.fold("Pico de Diamante"));
        assertEquals("canon", LinkSearch.fold("Cañón"));
    }

    @Test
    void theBetterTheFitTheLowerThePlace() {
        assertEquals(0, LinkSearch.rank("diamond", "diamond"));
        assertEquals(1, LinkSearch.rank("diamond pickaxe", "diamond"));
        assertEquals(2, LinkSearch.rank("block of diamond", "diamond"));
        assertEquals(2, LinkSearch.rank("deepslate-diamond ore", "diamond"));
        assertEquals(3, LinkSearch.rank("undiamonded thing", "diamond"));
        assertEquals(4, LinkSearch.rank("pickaxe of pure diamond", "diamond pick"));
        assertEquals(-1, LinkSearch.rank("iron pickaxe", "diamond"));
        assertEquals(-1, LinkSearch.rank("iron pickaxe", "diamond pick"));
    }

    @Test
    void aWordStartCountsAnywhereInTheName() {
        // The first place the letters stand is inside a word, a later one starts a word.
        assertEquals(2, LinkSearch.rank("spore ore", "ore"));
        assertEquals(3, LinkSearch.rank("spores", "ore"));
        assertTrue(LinkSearch.rank("anything", "") == 0);
    }
}
