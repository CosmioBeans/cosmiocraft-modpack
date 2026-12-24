package io.github.cosmiobeans.cosmiocraft_server.net;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * The joins that wait for a sign-in: a join counts once its player has signed in and only once, in the order of the
 * joins; a player who leaves first counts for nothing, and a second join takes the first one's place.
 */
class SignInsTest {
    private static final UUID STEVE = UUID.fromString("00000000-0000-3000-8000-000000000001");
    private static final UUID ALEX = UUID.fromString("00000000-0000-3000-8000-000000000002");

    @Test
    void aJoinCountsOnceItsPlayerHasSignedIn() {
        SignIns signIns = new SignIns();
        signIns.joined(STEVE, "Steve", "203.0.113.5");
        signIns.joined(ALEX, "Alex", "203.0.113.6");
        assertTrue(signIns.signedIn(id -> false).isEmpty());
        assertEquals(List.of(new SignIns.Join("Alex", "203.0.113.6")), signIns.signedIn(Set.of(ALEX)::contains));
        assertTrue(signIns.signedIn(Set.of(ALEX)::contains).isEmpty(), "counted once");
        assertEquals(List.of(new SignIns.Join("Steve", "203.0.113.5")), signIns.signedIn(id -> true));
        assertTrue(signIns.isEmpty());
    }

    @Test
    void aPlayerWhoLeavesBeforeSigningInCountsForNothing() {
        SignIns signIns = new SignIns();
        signIns.joined(STEVE, "Steve", "198.51.100.7");
        signIns.left(STEVE);
        assertTrue(signIns.isEmpty());
        assertTrue(signIns.signedIn(id -> true).isEmpty());
    }

    @Test
    void aSecondJoinTakesTheFirstOnesPlace() {
        SignIns signIns = new SignIns();
        signIns.joined(STEVE, "Steve", "198.51.100.7");
        signIns.joined(STEVE, "Steve", "203.0.113.5");
        assertEquals(List.of(new SignIns.Join("Steve", "203.0.113.5")), signIns.signedIn(id -> true));
    }

    @Test
    void joinsComeBackInTheirOrder() {
        SignIns signIns = new SignIns();
        signIns.joined(ALEX, "Alex", "203.0.113.6");
        signIns.joined(STEVE, "Steve", "203.0.113.5");
        assertEquals(List.of("Alex", "Steve"), signIns.signedIn(id -> true).stream().map(SignIns.Join::name).toList());
    }
}
