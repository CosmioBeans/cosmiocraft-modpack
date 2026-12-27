package cosmiocraft.dashboard;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * One page's part of the dashboard: what the page shows and what it does. The parts work on the same things, which
 * {@link Dashboard} makes before it makes its parts; none of them changes after that.
 */
abstract class DashboardPart {
    final Dashboard dashboard;
    final Config config;
    final ServerProperties properties;
    final Rcon rcon;
    final LogBook log;
    final ActionNotes notes;
    final Players players;
    final Quests quests;
    final Backups backups;
    final World world;
    final Machine machine;
    final Metrics metrics;
    final DiskHistory disk;
    final Control control;
    final Pack pack;
    final Auth auth;
    final UpdateLock update;
    final PackUpdate packUpdate;
    final CrashReports crashes;
    final ServerState state;
    final Attention attention;
    final Dismissed dismissed;
    final HistoryStart history;
    final Dimensions dimensions;
    final Tracking tracking;
    final ServerList serverList;
    final GameSettings settings;
    final Tls tls;
    final ServerFiles files;
    final ModLog modLog;
    final RestartPlan plan;

    DashboardPart(Dashboard dashboard) {
        this.dashboard = dashboard;
        config = dashboard.config;
        properties = dashboard.properties;
        rcon = dashboard.rcon;
        log = dashboard.log;
        notes = dashboard.notes;
        players = dashboard.players;
        quests = dashboard.quests;
        backups = dashboard.backups;
        world = dashboard.world;
        machine = dashboard.machine;
        metrics = dashboard.metrics;
        disk = dashboard.disk;
        control = dashboard.control;
        pack = dashboard.pack;
        auth = dashboard.auth;
        update = dashboard.update;
        packUpdate = dashboard.packUpdate;
        crashes = dashboard.crashes;
        state = dashboard.state;
        attention = dashboard.attention;
        dismissed = dashboard.dismissed;
        history = dashboard.history;
        dimensions = dashboard.dimensions;
        tracking = dashboard.tracking;
        serverList = dashboard.serverList;
        settings = dashboard.settings;
        tls = dashboard.tls;
        files = dashboard.files;
        modLog = dashboard.modLog;
        plan = dashboard.plan;
    }

    boolean running() {
        return dashboard.running();
    }

    /**
     * The detail of an action's note: the address it came from. Each thing a page does is recorded in actions.tsv with
     * it, so the logbook shows who did what.
     */
    static Map<String, Object> from(String address) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (address != null) m.put("from", address);
        return m;
    }
}
