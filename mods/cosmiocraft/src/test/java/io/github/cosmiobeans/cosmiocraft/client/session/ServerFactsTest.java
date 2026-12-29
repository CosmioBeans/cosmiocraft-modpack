package io.github.cosmiobeans.cosmiocraft.client.session;

import static org.junit.jupiter.api.Assertions.assertEquals;

import io.github.cosmiobeans.cosmiocraft.client.session.SessionNumbers.Totals;
import java.util.OptionalLong;
import org.junit.jupiter.api.Test;

/** What a server tells of itself, and what a session added to a player's statistics. */
class ServerFactsTest {
    private static final long SECOND = 1_000_000_000L;

    @Test
    void theLoadIsTheShareOfATicksTime() {
        assertEquals(0, ServerFacts.load(0));
        assertEquals(25, ServerFacts.load(12.5));
        assertEquals(100, ServerFacts.load(50));
        assertEquals(130, ServerFacts.load(65));
        assertEquals(0, ServerFacts.load(-1));
    }

    @Test
    void aTimeAheadShrinksUntilTheNextNewsAndEndsWhenItHasCome() {
        assertEquals(OptionalLong.of(600), ServerFacts.left(OptionalLong.of(600), 0));
        assertEquals(OptionalLong.of(596), ServerFacts.left(OptionalLong.of(600), 4 * SECOND + SECOND / 2));
        assertEquals(OptionalLong.empty(), ServerFacts.left(OptionalLong.of(3), 3 * SECOND));
        assertEquals(OptionalLong.empty(), ServerFacts.left(OptionalLong.empty(), 0));
    }

    @Test
    void aSessionsNumbersAreWhatWasAddedSinceTheJoin() {
        Totals start = new Totals(1_000_000, 500, 40, 3);
        assertEquals(new Totals(0, 0, 0, 0), start.since(start));
        Totals later = new Totals(1_085_050, 512, 41, 4);
        assertEquals(new Totals(85_050, 12, 1, 1), later.since(start));
        assertEquals(850, later.since(start).meters());
        // Statistics that were reset on the server count from nothing, not below it.
        assertEquals(new Totals(0, 0, 0, 0), new Totals(0, 0, 0, 0).since(start));
    }
}
