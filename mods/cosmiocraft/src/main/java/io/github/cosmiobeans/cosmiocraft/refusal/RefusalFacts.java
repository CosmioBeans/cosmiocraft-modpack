package io.github.cosmiobeans.cosmiocraft.refusal;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.resources.ResourceLocation;

/**
 * What a refused join says about the two packs, read from NeoForge's list of failed channels and from the server's
 * refusal text. Shared code: the server writes its part ({@link #withServerPack}), a player's game reads it.
 *
 * @param serverVersion     the server's pack version, when known
 * @param serverFingerprint the server's {@code cosmiocraft:pack} fingerprint, when known
 * @param packDiffers       the {@code cosmiocraft:pack} channel failed: the mods both sides need differ
 * @param otherChannels     how many other channels failed
 */
public record RefusalFacts(Optional<String> serverVersion, Optional<String> serverFingerprint, boolean packDiffers,
        int otherChannels) {
    /** The key of the server's entry: "Server: CosmioCraft %s. Fingerprint of the mods both sides need: %s." */
    public static final String KEY_SERVER = "cosmiocraft.refusal.detail.server";
    /** The same without a version: "Server: CosmioCraft, version unknown. Fingerprint ...: %s." */
    public static final String KEY_SERVER_UNKNOWN = "cosmiocraft.refusal.detail.server_unknown";
    private static final Pattern VERSION_IN_TEXT = Pattern.compile("CosmioCraft\\s+(\\d{1,6}\\.\\d{1,6}\\.\\d{1,6})");

    /** The failed-channel list with the server's own entry added; a game without this mod shows the English text. */
    public static Map<ResourceLocation, Component> withServerPack(Map<ResourceLocation, Component> failures) {
        PackIdentity identity = CosmioCraft.identity();
        Map<ResourceLocation, Component> result = new HashMap<>(failures);
        result.put(Networking.SERVER_PACK_INFO, identity.version()
                .map(v -> Component.translatableWithFallback(KEY_SERVER,
                        "Server: CosmioCraft %s. Fingerprint of the mods both sides need: %s.", v, identity.fingerprint()))
                .orElseGet(() -> Component.translatableWithFallback(KEY_SERVER_UNKNOWN,
                        "Server: CosmioCraft, version unknown. Fingerprint of the mods both sides need: %s.", identity.fingerprint())));
        return result;
    }

    /** Reads NeoForge's failed-channel list, as the server sent it or after NeoForge's screen added mod names. */
    public static RefusalFacts read(Map<ResourceLocation, Component> failures) {
        Optional<String> version = Optional.empty();
        Optional<String> fingerprint = Optional.empty();
        int others = 0;
        for (Map.Entry<ResourceLocation, Component> entry : failures.entrySet()) {
            if (entry.getKey().equals(Networking.SERVER_PACK_INFO)) {
                List<Object> server = arguments(entry.getValue(), KEY_SERVER);
                if (server.size() >= 2) {
                    version = Optional.of(text(server.get(0)));
                    fingerprint = Optional.of(text(server.get(1)));
                } else {
                    List<Object> unknown = arguments(entry.getValue(), KEY_SERVER_UNKNOWN);
                    if (!unknown.isEmpty()) {
                        fingerprint = Optional.of(text(unknown.get(0)));
                    }
                }
            } else if (!entry.getKey().equals(PackPayload.TYPE.id())) {
                others++;
            }
        }
        return new RefusalFacts(version.filter(v -> !v.isBlank()), fingerprint.filter(f -> !f.isBlank()),
                failures.containsKey(PackPayload.TYPE.id()), others);
    }

    /** The pack version a server's refusal text names, as the CosmioCraft server tools write it ("CosmioCraft 1.2.2"). */
    public static Optional<String> versionInText(String text) {
        Matcher matcher = VERSION_IN_TEXT.matcher(text);
        return matcher.find() ? Optional.of(matcher.group(1)) : Optional.empty();
    }

    /** The arguments of the first translatable part with {@code key}, searched through arguments and siblings. */
    static List<Object> arguments(Component component, String key) {
        List<Object> found = new ArrayList<>();
        find(component, key, found, 0);
        return found;
    }

    private static boolean find(Object part, String key, List<Object> found, int depth) {
        if (!(part instanceof Component component) || depth > 8) {
            return false;
        }
        if (component.getContents() instanceof TranslatableContents translatable) {
            if (translatable.getKey().equals(key)) {
                found.addAll(List.of(translatable.getArgs()));
                return true;
            }
            for (Object argument : translatable.getArgs()) {
                if (find(argument, key, found, depth + 1)) {
                    return true;
                }
            }
        }
        for (Component sibling : component.getSiblings()) {
            if (find(sibling, key, found, depth + 1)) {
                return true;
            }
        }
        return false;
    }

    private static String text(Object argument) {
        return argument instanceof Component component ? component.getString() : String.valueOf(argument);
    }
}
