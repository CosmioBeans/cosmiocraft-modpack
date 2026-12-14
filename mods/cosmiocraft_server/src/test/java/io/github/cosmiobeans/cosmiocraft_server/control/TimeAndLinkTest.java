package io.github.cosmiobeans.cosmiocraft_server.control;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** The times after /cosmiocraft restart, and the request, answer and running.json files the dashboard shares. */
class TimeAndLinkTest {
    private static final ZoneId ZONE = ZoneId.of("America/Argentina/Buenos_Aires");

    @Test
    void durations() {
        assertEquals(1800L, TimeArgs.seconds("30m"));
        assertEquals(1800L, TimeArgs.seconds("30"), "a plain number is minutes");
        assertEquals(7200L, TimeArgs.seconds("2h"));
        assertEquals(5400L, TimeArgs.seconds("1h30m"));
        assertEquals(5400L, TimeArgs.seconds("1H30"));
        assertEquals(86_400L + 3600L, TimeArgs.seconds("1d1h"));
        assertNull(TimeArgs.seconds(""));
        assertNull(TimeArgs.seconds("soon"));
        assertNull(TimeArgs.seconds("30s"), "seconds are below the dashboard's one-minute least anyway");
        assertNull(TimeArgs.seconds("-5m"));
        assertNull(TimeArgs.seconds(null));
    }

    @Test
    void clockTimesAreTheNextTimeTheClockShowsThem() {
        ZonedDateTime now = ZonedDateTime.of(2026, 12, 14, 22, 30, 15, 0, ZONE);
        long tonight = ZonedDateTime.of(2026, 12, 14, 23, 15, 0, 0, ZONE).toInstant().toEpochMilli();
        long tomorrow = ZonedDateTime.of(2026, 12, 15, 4, 0, 0, 0, ZONE).toInstant().toEpochMilli();
        assertEquals(tonight, TimeArgs.next("23:15", now));
        assertEquals(tomorrow, TimeArgs.next("04:00", now));
        assertEquals(tomorrow, TimeArgs.next("4:00", now));
        assertEquals(tomorrow, TimeArgs.next("0400", now));
        assertEquals(ZonedDateTime.of(2026, 12, 15, 22, 31, 0, 0, ZONE).toInstant().toEpochMilli(),
                TimeArgs.next("22:31", now), "less than a minute ahead: tomorrow");
        assertNull(TimeArgs.next("24:00", now));
        assertNull(TimeArgs.next("7pm", now));
        assertNull(TimeArgs.next("12:60", now));
    }

    @Test
    void aRequestSaysWhatAndWhoAsked() {
        JsonObject args = new JsonObject();
        args.addProperty("when", "now");
        JsonObject r = DashboardLink.request("0f8e5a2c-1111-4222-8333-944445555666", 1_765_400_000_000L, "restart",
                args, DashboardLink.Via.GAME, "CosmioBeans");
        assertEquals(1, r.get("v").getAsInt());
        assertEquals("restart", r.get("action").getAsString());
        assertEquals("now", r.getAsJsonObject("args").get("when").getAsString());
        assertEquals("game", r.getAsJsonObject("source").get("via").getAsString());
        assertEquals("CosmioBeans", r.getAsJsonObject("source").get("name").getAsString());
        JsonObject console = DashboardLink.request("0f8e5a2c-1111-4222-8333-944445555666", 1L, "status", null,
                DashboardLink.Via.CONSOLE, null);
        assertFalse(console.getAsJsonObject("source").has("name"));
        assertTrue(console.getAsJsonObject("args").entrySet().isEmpty());
    }

    @Test
    void answersAreReadInOrderAndForTheirRequestOnly() {
        String id = "0f8e5a2c-1111-4222-8333-944445555666";
        DashboardLink.Answer a = DashboardLink.answer("{\"v\":1,\"id\":\"" + id + "\",\"n\":1,\"final\":false,"
                + "\"ok\":true,\"lines\":[{\"key\":\"backup.begins\",\"values\":[]},{\"key\":\"backup.done\","
                + "\"values\":[\"world-x.tar.gz\",\"1.2 GB\"]}]}", id, 1);
        assertFalse(a.last());
        assertEquals(List.of(new DashboardLink.Line("backup.begins", List.of()),
                new DashboardLink.Line("backup.done", List.of("world-x.tar.gz", "1.2 GB"))), a.lines());
        assertNull(a.problem());
        DashboardLink.Answer refused = DashboardLink.answer("{\"v\":1,\"id\":\"" + id + "\",\"n\":2,\"final\":true,"
                + "\"ok\":false,\"problem\":{\"error\":\"Players are online: 2.\",\"code\":\"world.online\","
                + "\"args\":{\"count\":2}}}", id, 2);
        assertTrue(refused.last());
        assertEquals(new DashboardLink.Problem("world.online", "Players are online: 2.", Map.of("count", "2")),
                refused.problem());
        assertNull(DashboardLink.answer("{\"v\":1,\"id\":\"other\",\"n\":1}", id, 1), "another request's");
        assertNull(DashboardLink.answer("{\"v\":1,\"id\":\"" + id + "\",\"n\":3}", id, 2), "out of order");
        assertNull(DashboardLink.answer("{\"v\":2,\"id\":\"" + id + "\",\"n\":1}", id, 1), "another version");
        assertNull(DashboardLink.answer("half a fi", id, 1));
    }

    @Test
    void runningJsonListsTheBackups() {
        DashboardLink.Running r = DashboardLink.parseRunning(
                "{\"v\":1,\"time\":1765400000000,\"pid\":4242,\"backups\":[\"world-a.tar.gz\",\"world-b.tar.gz\"]}");
        assertEquals(1_765_400_000_000L, r.time());
        assertEquals(List.of("world-a.tar.gz", "world-b.tar.gz"), r.backups());
        assertEquals(DashboardLink.Running.NONE, DashboardLink.parseRunning(null));
        assertEquals(DashboardLink.Running.NONE, DashboardLink.parseRunning("{\"v\":2,\"time\":1}"));
        assertEquals(DashboardLink.Running.NONE, DashboardLink.parseRunning("{\"v\":1}"));
    }
}
