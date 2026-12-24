package io.github.cosmiobeans.cosmiocraft_server.net;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * The addresses a name has joined from: no alert for an unknown name, one alert for a known name from a new address or
 * IPv6 network within the quiet time, approvals, pruning, the file read back as written, and the kind of account from
 * the UUID's version.
 */
class AddressHistoryTest {
    private static final Instant T0 = Instant.parse("2026-12-01T12:00:00Z");
    private static final Duration QUIET = Duration.ofMinutes(10);
    private static final String HOME = "203.0.113.10";
    private static final String OTHER = "203.0.113.77";

    @Test
    void anUnknownNameRaisesNoAlert() {
        AddressHistory history = new AddressHistory();
        assertFalse(history.shouldAlert("Steve", HOME, T0, QUIET));
    }

    @Test
    void aKnownNameFromANewAddressAlertsOnceWithinTheQuietTime() {
        AddressHistory history = new AddressHistory();
        history.recordJoin("Steve", HOME, T0);
        assertFalse(history.shouldAlert("Steve", HOME, T0.plusSeconds(60), QUIET), "a known address");
        assertTrue(history.shouldAlert("steve", OTHER, T0.plusSeconds(60), QUIET), "names ignore case");
        assertFalse(history.shouldAlert("STEVE", OTHER, T0.plusSeconds(120), QUIET), "within the quiet time");
        assertTrue(history.shouldAlert("Steve", OTHER, T0.plusSeconds(60).plus(QUIET).plusSeconds(1), QUIET));
    }

    @Test
    void addressesInOneIpv6NetworkAlertOnce() {
        AddressHistory history = new AddressHistory();
        history.recordJoin("Steve", HOME, T0);
        assertTrue(history.shouldAlert("Steve", "2001:db8:1:2:0:0:0:1", T0.plusSeconds(1), QUIET));
        assertFalse(history.shouldAlert("Steve", "2001:db8:1:2:aaaa:0:0:2", T0.plusSeconds(2), QUIET),
                "another address in the same /64");
        assertTrue(history.shouldAlert("Steve", "2001:db8:1:3:0:0:0:1", T0.plusSeconds(3), QUIET),
                "another /64");
    }

    @Test
    void ipv6AddressesGroupByTheirSlash64() {
        assertEquals("2001:db8:1:2::/64", Accounts.group("2001:db8:1:2:aaaa:bbbb:cccc:dddd"));
        assertEquals(HOME, Accounts.group(HOME));
        assertEquals("local", Accounts.group("local"));
    }

    @Test
    void aDamagedApprovalReadsAsNotApproved() {
        JsonObject root = Json.parseObject("{\"v\":1,\"names\":{\"steve\":{\"name\":\"Steve\",\"addresses\":"
                + "{\"" + HOME + "\":{\"first\":\"2026-12-01T09:00:00.000-03:00\",\"last\":"
                + "\"2026-12-01T09:00:00.000-03:00\",\"joins\":1,\"approved\":null}}}}}");
        assertTrue(AddressHistory.fromJson(root).hasUsed("Steve", HOME));
    }

    @Test
    void aJoinOrAnApprovalMakesTheAddressKnown() {
        AddressHistory history = new AddressHistory();
        history.recordJoin("Steve", HOME, T0);
        history.approve("Steve", OTHER, T0.plusSeconds(5));
        assertTrue(history.hasUsed("Steve", OTHER));
        assertFalse(history.shouldAlert("Steve", OTHER, T0.plusSeconds(10), QUIET));
        assertEquals(2, history.addressCount("steve"));
    }

    @Test
    void pruningDropsOldAddressesAndEmptyNames() {
        AddressHistory history = new AddressHistory();
        history.recordJoin("Steve", HOME, T0);
        history.recordJoin("Steve", OTHER, T0.plus(Duration.ofDays(80)));
        history.recordJoin("Alex", HOME, T0);
        history.takeDirty();
        history.prune(T0.plus(Duration.ofDays(91)), Duration.ofDays(90));
        assertTrue(history.takeDirty());
        assertFalse(history.hasUsed("Steve", HOME));
        assertTrue(history.hasUsed("Steve", OTHER));
        assertFalse(history.knows("Alex"));
        history.prune(T0.plus(Duration.ofDays(91)), Duration.ofDays(90));
        assertFalse(history.takeDirty(), "nothing left to prune");
    }

    @Test
    void theFileReadsBackAsWritten() {
        AddressHistory history = new AddressHistory();
        history.recordJoin("Steve", HOME, T0);
        history.recordJoin("Steve", HOME, T0.plusSeconds(3600));
        history.approve("Steve", OTHER, T0.plusSeconds(7200));
        JsonObject json = history.toJson();
        assertEquals(1, json.get("v").getAsInt());
        JsonObject home = json.getAsJsonObject("names").getAsJsonObject("steve").getAsJsonObject("addresses")
                .getAsJsonObject(HOME);
        assertEquals(2, home.get("joins").getAsInt());
        assertFalse(home.get("approved").getAsBoolean());

        AddressHistory read = AddressHistory.fromJson(Json.parseObject(Json.COMPACT.toJson(json)));
        assertTrue(read.hasUsed("Steve", HOME));
        assertTrue(read.hasUsed("Steve", OTHER));
        assertEquals(json, read.toJson());
    }

    @Test
    void anUnknownFormatReadsAsEmpty() {
        assertFalse(AddressHistory.fromJson(Json.parseObject("{\"v\":2,\"names\":{\"steve\":{}}}")).knows("steve"));
        assertFalse(AddressHistory.fromJson(null).knows("steve"));
    }

    @Test
    void accountKindsComeFromTheUuidVersion() {
        assertEquals(Accounts.MICROSOFT, Accounts.kind(UUID.fromString("069a79f4-44e9-4726-a5be-fca90e38aaf5")));
        assertEquals(Accounts.OFFLINE, Accounts.kind(UUID.nameUUIDFromBytes("OfflinePlayer:Steve".getBytes())));
        assertEquals(Accounts.UNKNOWN, Accounts.kind(null));
        assertEquals(Accounts.UNKNOWN, Accounts.kind(new UUID(0, 0)));
    }
}
