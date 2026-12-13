package io.github.cosmiobeans.cosmiocraft_server;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;

/**
 * Texts in the player's own language, read from this jar's language files. A server-only mod must translate on the
 * server: the player's game does not have this mod's language files, and a client without NeoForge cannot translate
 * keys at all, so these texts go out as plain text.
 */
public final class Translations {
    public static final String FALLBACK = "en_us";
    private static final String PREFIX = CosmioCraftServer.MOD_ID + ".";

    /** Every language file the jar ships; must match mod_languages and mod_spanish_copies in gradle.properties. */
    public static final Set<String> SHIPPED = Set.of(
            "en_us", "es_es", "es_mx", "es_ar", "es_cl", "es_uy", "es_ve", "es_ec", "pt_br", "fr_fr", "de_de",
            "it_it", "pl_pl", "ru_ru", "tr_tr", "ja_jp", "ko_kr", "zh_cn");

    private static final Gson GSON = new Gson();
    private static final Map<String, Map<String, String>> TABLES = new ConcurrentHashMap<>();

    private Translations() {
    }

    /** The shipped language closest to a game language code such as {@code es_AR}; English when none fits. */
    public static String pickLanguage(String gameLanguage) {
        if (gameLanguage == null) {
            return FALLBACK;
        }
        String code = gameLanguage.trim().toLowerCase(Locale.ROOT);
        return SHIPPED.contains(code) ? code : FALLBACK;
    }

    /** The text for {@code key} in the given game language, then in English, then the key itself. */
    public static String get(String gameLanguage, String key) {
        String text = table(pickLanguage(gameLanguage)).get(key);
        if (text == null) {
            text = table(FALLBACK).get(key);
        }
        return text == null ? key : text;
    }

    /** Whether English has the key. */
    public static boolean has(String key) {
        return table(FALLBACK).containsKey(key);
    }

    /** One of this mod's texts ({@code cosmiocraft_server.<key>}) with each {@code %s} replaced by an argument. */
    public static String text(String gameLanguage, String key, Object... args) {
        String template = get(gameLanguage, PREFIX + key);
        StringBuilder out = new StringBuilder();
        int argument = 0;
        int from = 0;
        int at;
        while ((at = template.indexOf("%s", from)) >= 0) {
            out.append(template, from, at);
            out.append(argument < args.length ? String.valueOf(args[argument++]) : "");
            from = at + 2;
        }
        return out.append(template.substring(from)).toString();
    }

    /**
     * The same text as a chat component, so an argument can itself be a component the player's game translates
     * (an advancement title from the CosmioCraft mod, for example). Other arguments become plain text.
     */
    public static MutableComponent component(String gameLanguage, String key, Object... args) {
        String template = get(gameLanguage, PREFIX + key);
        MutableComponent out = Component.empty();
        int argument = 0;
        int from = 0;
        int at;
        while ((at = template.indexOf("%s", from)) >= 0) {
            if (at > from) {
                out.append(Component.literal(template.substring(from, at)));
            }
            Object value = argument < args.length ? args[argument++] : "";
            out.append(value instanceof Component component ? component.copy()
                    : Component.literal(String.valueOf(value)));
            from = at + 2;
        }
        if (from < template.length()) {
            out.append(Component.literal(template.substring(from)));
        }
        return out;
    }

    private static Map<String, String> table(String language) {
        return TABLES.computeIfAbsent(language, Translations::load);
    }

    private static Map<String, String> load(String language) {
        String path = "/assets/" + CosmioCraftServer.MOD_ID + "/lang/" + language + ".json";
        try (InputStream in = Translations.class.getResourceAsStream(path)) {
            if (in == null) {
                return Map.of();
            }
            try (Reader reader = new InputStreamReader(in, StandardCharsets.UTF_8)) {
                Map<String, String> table = GSON.fromJson(reader, new TypeToken<Map<String, String>>() { }.getType());
                return table == null ? Map.of() : Map.copyOf(table);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read " + path, e);
        }
    }
}
