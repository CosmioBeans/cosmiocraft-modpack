package io.github.cosmiobeans.cosmiocraft_server;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.net.Holds;
import java.time.Instant;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

/**
 * {@code /cosmiocraft approve <name>}: lets a login the hold refused join from its address. Operators only
 * (permission level 3). The CosmioCraft mod may add its own {@code /cosmiocraft} subcommands; Brigadier merges
 * them.
 */
public final class ServerToolsCommands {
    private ServerToolsCommands() {
    }

    static void register(CommandDispatcher<CommandSourceStack> dispatcher, ServerTools tools) {
        dispatcher.register(Commands.literal("cosmiocraft")
                .then(Commands.literal("approve")
                        .requires(source -> source.hasPermission(3))
                        .then(Commands.argument("name", StringArgumentType.word())
                                .suggests((context, builder) -> SharedSuggestionProvider.suggest(
                                        tools.connections.holds().list(Instant.now()).stream()
                                                .map(Holds.Hold::name), builder))
                                .executes(context -> approve(tools, context.getSource(),
                                        StringArgumentType.getString(context, "name"))))));
    }

    private static int approve(ServerTools tools, CommandSourceStack source, String name) {
        ServerPlayer player = source.getPlayer();
        String language = player == null ? Translations.FALLBACK : player.clientInformation().language();
        Instant now = Instant.now();
        Holds.Hold hold = tools.connections.holds().take(name, now);
        if (hold == null) {
            source.sendFailure(Component.literal(Translations.text(language, "command.no_hold", name)));
            return 0;
        }
        tools.connections.history().approve(hold.name(), hold.address(), now);
        tools.event(Event.of("hold-approved", now)
                .put("name", hold.name())
                .put("address", hold.address())
                .put("by", source.getTextName()));
        source.sendSuccess(() -> Component.literal(Translations.text(language, "command.approved", hold.name())),
                false);
        return 1;
    }
}
