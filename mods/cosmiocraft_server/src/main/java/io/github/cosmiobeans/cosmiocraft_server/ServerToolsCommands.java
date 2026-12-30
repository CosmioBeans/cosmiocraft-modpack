package io.github.cosmiobeans.cosmiocraft_server;

import com.google.gson.JsonObject;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.control.CommandChoices;
import io.github.cosmiobeans.cosmiocraft_server.control.ControlFile;
import io.github.cosmiobeans.cosmiocraft_server.control.DashboardLink;
import io.github.cosmiobeans.cosmiocraft_server.control.ServerSettings;
import io.github.cosmiobeans.cosmiocraft_server.control.TimeArgs;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.health.Health;
import io.github.cosmiobeans.cosmiocraft_server.net.Holds;
import java.io.IOException;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import net.minecraft.ChatFormatting;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.dedicated.DedicatedServer;
import net.minecraft.server.level.ServerPlayer;
import org.slf4j.Logger;

/**
 * {@code /cosmiocraft}, for operators (permission level 3) but for {@code week}, this week's quests, which every player
 * can ask for: the server's state, stops and restarts, backups, the
 * maintenance flag, the pack version and the dashboard's logbook, plus {@code approve} for a held login and
 * {@code settings reload} for a changed server.properties, which the mod does itself, and {@code choices} for the
 * dashboard's console, which is the console's alone. Everything else that changes the server goes to the server
 * dashboard ({@link DashboardLink}), which does it as its pages do; the answer comes back within a second or two, in
 * the language of the operator who asked. Answers to the console and to RCON go to the server log, since an RCON
 * client only gets the lines its own command prints at once.
 */
public final class ServerToolsCommands {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int LEVEL = 3;
    /** The console and RCON have every permission; the dashboard's console asks as RCON. */
    private static final int CHOICES_LEVEL = 4;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.ROOT);
    /** Problem codes whose texts take values, and the values' names in order. */
    private static final Map<String, List<String>> PROBLEM_VALUES = Map.of("world.online", List.of("count"));
    private static final List<String> HELP = List.of("status", "restart", "stop", "backup", "keep", "restore",
            "maintenance", "settings", "update", "logbook", "approve");

    private ServerToolsCommands() {
    }

    static void register(CommandDispatcher<CommandSourceStack> dispatcher, ServerTools tools) {
        // The root has no requirement of its own, so that another mod's /cosmiocraft subcommands stay usable.
        dispatcher.register(Commands.literal("cosmiocraft")
                .executes(c -> help(c.getSource()))
                .then(op("help").executes(c -> help(c.getSource())))
                .then(Commands.literal("week")
                        .requires(CommandSourceStack::isPlayer)
                        .executes(c -> week(tools, c.getSource().getPlayerOrException())))
                .then(op("status").executes(c -> status(tools, c.getSource())))
                .then(op("restart")
                        .executes(c -> request(tools, c, "restart", when("now")))
                        .then(Commands.literal("cancel").executes(c -> request(tools, c, "restart", when("cancel"))))
                        .then(Commands.literal("in")
                                .then(Commands.argument("time", StringArgumentType.word())
                                        .executes(c -> restartIn(tools, c))))
                        .then(Commands.literal("at")
                                .then(Commands.argument("time", StringArgumentType.greedyString())
                                        .executes(c -> restartAt(tools, c)))))
                .then(op("stop")
                        .executes(c -> request(tools, c, "stop", when("now")))
                        .then(Commands.literal("cancel").executes(c -> request(tools, c, "stop", when("cancel")))))
                .then(op("backup").executes(c -> request(tools, c, "backup", new JsonObject())))
                .then(op("backups").executes(c -> request(tools, c, "backups", new JsonObject())))
                .then(op("keep").then(backupName(tools).executes(c -> keep(tools, c, "keep"))))
                .then(op("unkeep").then(backupName(tools).executes(c -> keep(tools, c, "unkeep"))))
                .then(op("restore").then(backupName(tools)
                        .executes(c -> restore(tools, c, false))
                        .then(Commands.literal("confirm").executes(c -> restore(tools, c, true)))))
                .then(op("maintenance")
                        .then(Commands.literal("on").executes(c -> maintenance(tools, c, true)))
                        .then(Commands.literal("off").executes(c -> maintenance(tools, c, false))))
                .then(op("settings")
                        .then(Commands.literal("reload").executes(c -> reloadSettings(c.getSource()))))
                .then(op("update").executes(c -> request(tools, c, "update", new JsonObject())))
                .then(op("logbook")
                        .executes(c -> logbook(tools, c, 10))
                        .then(Commands.argument("count", IntegerArgumentType.integer(1, 50))
                                .executes(c -> logbook(tools, c, IntegerArgumentType.getInteger(c, "count")))))
                .then(Commands.literal("choices")
                        // For the console alone: a player's chat has its own choices.
                        .requires(source -> source.hasPermission(CHOICES_LEVEL) && source.getEntity() == null)
                        .then(Commands.argument("typed", StringArgumentType.greedyString())
                                .executes(c -> choices(dispatcher, c))))
                .then(op("approve")
                        .then(Commands.argument("name", StringArgumentType.word())
                                .suggests((context, builder) -> SharedSuggestionProvider.suggest(
                                        tools.connections.holds().list(Instant.now()).stream()
                                                .map(Holds.Hold::name).distinct(), builder))
                                .executes(context -> approve(tools, context.getSource(),
                                        StringArgumentType.getString(context, "name"), null))
                                // The rest of the line: an IPv6 address has colons, which a word cannot.
                                .then(Commands.argument("address", StringArgumentType.greedyString())
                                        .suggests((context, builder) -> SharedSuggestionProvider.suggest(
                                                tools.connections.holds().list(
                                                        StringArgumentType.getString(context, "name"), Instant.now())
                                                        .stream().map(Holds.Hold::address), builder))
                                        .executes(context -> approve(tools, context.getSource(),
                                                StringArgumentType.getString(context, "name"),
                                                StringArgumentType.getString(context, "address").strip()))))));
    }

    private static LiteralArgumentBuilder<CommandSourceStack> op(String name) {
        return Commands.literal(name).requires(source -> source.hasPermission(LEVEL));
    }

    private static com.mojang.brigadier.builder.RequiredArgumentBuilder<CommandSourceStack, String> backupName(
            ServerTools tools) {
        return Commands.argument("backup", StringArgumentType.word())
                .suggests((context, builder) -> SharedSuggestionProvider.suggest(tools.dashboard.backups(), builder));
    }

    private static JsonObject when(String when) {
        JsonObject args = new JsonObject();
        args.addProperty("when", when);
        return args;
    }

    // ---- the commands ---------------------------------------------------------------------------------------------

    /**
     * {@code /cosmiocraft choices <text>|}: what the game offers for a command as far as it is typed, as one line of
     * JSON ({@link CommandChoices}), for the dashboard's console. The text is never carried out.
     */
    private static int choices(CommandDispatcher<CommandSourceStack> dispatcher,
            CommandContext<CommandSourceStack> context) {
        String typed = CommandChoices.typed(StringArgumentType.getString(context, "typed"));
        if (typed == null) {
            context.getSource().sendFailure(Component.literal("The text ends with " + CommandChoices.END + "."));
            return 0;
        }
        // The command that asks is not offered: it is the dashboard's to send.
        String answer = CommandChoices.answer(dispatcher, context.getSource(), typed,
                command -> command.strip().equals("cosmiocraft choices"));
        context.getSource().sendSuccess(() -> Component.literal(answer), false);
        return 1;
    }

    private static int help(CommandSourceStack source) {
        if (!source.hasPermission(LEVEL)) {
            source.sendFailure(Component.translatable("commands.help.failed"));
            return 0;
        }
        String language = language(source);
        source.sendSuccess(() -> Component.literal(Translations.text(language, "help.title")), false);
        for (String command : HELP) {
            source.sendSuccess(() -> Component.literal(Translations.text(language, "help." + command)), false);
        }
        return 1;
    }

    private static int week(ServerTools tools, ServerPlayer player) {
        player.sendSystemMessage(tools.week.answer(player));
        return 1;
    }

    /** What the mod knows at once, then the dashboard's part: the backups and the pack's versions. */
    private static int status(ServerTools tools, CommandSourceStack source) {
        String language = language(source);
        MinecraftServer server = source.getServer();
        String pack = tools.packVersion();
        List<String> lines = new ArrayList<>();
        lines.add(pack == null ? Translations.text(language, "status.pack_unknown")
                : Translations.text(language, "status.pack", pack));
        lines.add(Translations.text(language, "status.players", server.getPlayerCount(), server.getMaxPlayers()));
        lines.add(Translations.text(language, "status.tick",
                Health.round(server.getAverageTickTimeNanos() / 1_000_000.0)));
        ControlFile control = tools.control();
        if (control.warning() != null) {
            lines.add(Translations.text(language, "status.warning_" + control.warning().kind(),
                    Math.max(0, control.warning().at() - Instant.now().getEpochSecond())));
        }
        if (control.restartAt() != null) {
            lines.add(Translations.text(language, "status.planned", clock(control.restartAt() * 1000, tools)));
        }
        if (control.maintenance()) {
            lines.add(Translations.text(language, "status.maintenance"));
        }
        for (String line : lines) {
            source.sendSuccess(() -> Component.literal(line), false);
        }
        if (!tools.dashboard.running(System.currentTimeMillis())) {
            source.sendSuccess(() -> Component.literal(Translations.text(language, "status.no_dashboard"))
                    .withStyle(ChatFormatting.GRAY), false);
            return 1;
        }
        return request(tools, source, "status", new JsonObject());
    }

    private static int restartIn(ServerTools tools, CommandContext<CommandSourceStack> c) {
        Long seconds = TimeArgs.seconds(StringArgumentType.getString(c, "time"));
        if (seconds == null) {
            c.getSource().sendFailure(Component.literal(Translations.text(language(c.getSource()), "time.duration")));
            return 0;
        }
        JsonObject args = when("at");
        args.addProperty("at", System.currentTimeMillis() + seconds * 1000);
        return request(tools, c, "restart", args);
    }

    private static int restartAt(ServerTools tools, CommandContext<CommandSourceStack> c) {
        Long at = TimeArgs.next(StringArgumentType.getString(c, "time"), ZonedDateTime.now(tools.zone));
        if (at == null) {
            c.getSource().sendFailure(Component.literal(Translations.text(language(c.getSource()), "time.clock")));
            return 0;
        }
        JsonObject args = when("at");
        args.addProperty("at", at);
        return request(tools, c, "restart", args);
    }

    private static int keep(ServerTools tools, CommandContext<CommandSourceStack> c, String action) {
        JsonObject args = new JsonObject();
        args.addProperty("name", StringArgumentType.getString(c, "backup"));
        return request(tools, c, action, args);
    }

    private static int restore(ServerTools tools, CommandContext<CommandSourceStack> c, boolean confirm) {
        JsonObject args = new JsonObject();
        args.addProperty("name", StringArgumentType.getString(c, "backup"));
        args.addProperty("confirm", confirm);
        return request(tools, c, "restore", args);
    }

    private static int maintenance(ServerTools tools, CommandContext<CommandSourceStack> c, boolean on) {
        JsonObject args = new JsonObject();
        args.addProperty("on", on);
        return request(tools, c, "maintenance", args);
    }

    private static int logbook(ServerTools tools, CommandContext<CommandSourceStack> c, int count) {
        JsonObject args = new JsonObject();
        args.addProperty("count", count);
        return request(tools, c, "logbook", args);
    }

    /**
     * Lets a held login in. Without an address only when the name has one held login: with several, an approval of
     * the name alone could let in another attempt than the one the operator was told about.
     */
    private static int approve(ServerTools tools, CommandSourceStack source, String name, String address) {
        String language = language(source);
        Instant now = Instant.now();
        Holds.Pick pick = tools.connections.holds().take(name, address, now);
        Holds.Hold hold = pick.hold();
        if (hold == null) {
            String text;
            if (address != null) {
                text = Translations.text(language, "command.no_hold_address", name, address);
            } else if (pick.choices().isEmpty()) {
                text = Translations.text(language, "command.no_hold", name);
            } else {
                text = Translations.text(language, "command.choose_address", name, pick.choices().stream()
                        .map(Holds.Hold::address).collect(java.util.stream.Collectors.joining(", ")), name);
            }
            source.sendFailure(Component.literal(text));
            return 0;
        }
        tools.connections.history().approve(hold.name(), hold.address(), now);
        tools.event(Event.of("hold-approved", now)
                .put("name", hold.name())
                .put("address", hold.address())
                .put("by", source.getTextName()));
        source.sendSuccess(() -> Component.literal(Translations.text(language, "command.approved_address",
                hold.name(), hold.address())), false);
        return 1;
    }

    // ---- passing requests to the dashboard ------------------------------------------------------------------------

    private static int request(ServerTools tools, CommandContext<CommandSourceStack> c, String action,
                               JsonObject args) {
        return request(tools, c.getSource(), action, args);
    }

    private static int request(ServerTools tools, CommandSourceStack source, String action, JsonObject args) {
        String language = language(source);
        if (!tools.dashboard.running(System.currentTimeMillis())) {
            source.sendFailure(Component.literal(Translations.text(language, "link.not_running")));
            return 0;
        }
        ServerPlayer player = source.getPlayer();
        DashboardLink.Via via = player != null ? DashboardLink.Via.GAME
                : "Rcon".equals(source.getTextName()) ? DashboardLink.Via.RCON : DashboardLink.Via.CONSOLE;
        Reply reply = new Reply(source.getServer(), player == null ? null : player.getUUID(), language);
        tools.dashboard.send(action, args, via, player == null ? null : player.getGameProfile().getName(), reply);
        if (via == DashboardLink.Via.RCON) {
            source.sendSuccess(() -> Component.literal(Translations.text(language, "link.sent_rcon")), false);
        }
        return 1;
    }

    /** Where the answers go: the player who asked, while online, else the server log. Server thread. */
    private record Reply(MinecraftServer server, UUID player, String language) implements DashboardLink.Asker {
        @Override
        public void answer(DashboardLink.Answer answer) {
            for (DashboardLink.Line line : answer.lines()) {
                tell(Component.literal(lineText(line, language)), lineText(line, Translations.FALLBACK));
            }
            if (answer.problem() != null) {
                tell(Component.literal(problemText(answer.problem(), language)).withStyle(ChatFormatting.RED),
                        problemText(answer.problem(), Translations.FALLBACK));
            }
        }

        @Override
        public void lost(boolean taken) {
            String key = taken ? "link.lost" : "link.not_taken";
            tell(Component.literal(Translations.text(language, key)).withStyle(ChatFormatting.RED),
                    Translations.text(Translations.FALLBACK, key));
        }

        @Override
        public void unsent(String problem) {
            tell(Component.literal(Translations.text(language, "link.unsent", problem)).withStyle(ChatFormatting.RED),
                    Translations.text(Translations.FALLBACK, "link.unsent", problem));
        }

        private void tell(Component text, String english) {
            ServerPlayer online = player == null ? null : server.getPlayerList().getPlayer(player);
            if (online != null) {
                online.sendSystemMessage(text);
            } else {
                LOGGER.info("/cosmiocraft: {}", english);
            }
        }
    }

    /** An answer line in a language: its text when the language files have it, else its key and values. */
    static String lineText(DashboardLink.Line line, String language) {
        String key = "answer." + line.key();
        if (!Translations.has("cosmiocraft_server." + key)) {
            return line.key() + (line.values().isEmpty() ? "" : ": " + String.join(", ", line.values()));
        }
        return Translations.text(language, key, line.values().toArray());
    }

    /** A refusal in a language: worded here when the code is known, else the dashboard's English. */
    static String problemText(DashboardLink.Problem problem, String language) {
        String key = "problem." + problem.code();
        if (!Translations.has("cosmiocraft_server." + key)) {
            return problem.english();
        }
        List<Object> values = new ArrayList<>();
        for (String name : PROBLEM_VALUES.getOrDefault(problem.code(), List.of())) {
            values.add(problem.values().getOrDefault(name, ""));
        }
        return Translations.text(language, key, values.toArray());
    }

    /** Answers at once, to RCON too: the dashboard reads from the answer whether the running game took the change. */
    private static int reloadSettings(CommandSourceStack source) {
        String language = language(source);
        if (!(source.getServer() instanceof DedicatedServer server)) {
            source.sendFailure(Component.literal(Translations.text(language, "settings.failed", "not a server")));
            return 0;
        }
        try {
            List<String> changed = ServerSettings.reload(server);
            String text = changed.isEmpty() ? Translations.text(language, "settings.same")
                    : Translations.text(language, "settings.reloaded", String.join(", ", changed));
            source.sendSuccess(() -> Component.literal(text), true);
            return 1;
        } catch (IOException e) {
            LOGGER.warn("Reading server.properties again failed", e);
            source.sendFailure(Component.literal(Translations.text(language, "settings.failed", e.getMessage())));
            return 0;
        }
    }

    private static String language(CommandSourceStack source) {
        ServerPlayer player = source.getPlayer();
        return player == null ? Translations.FALLBACK : player.clientInformation().language();
    }

    private static String clock(long millis, ServerTools tools) {
        return TIME.format(Instant.ofEpochMilli(millis).atZone(tools.zone));
    }
}
