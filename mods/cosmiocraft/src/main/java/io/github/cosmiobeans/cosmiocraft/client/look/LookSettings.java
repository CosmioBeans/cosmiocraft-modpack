package io.github.cosmiobeans.cosmiocraft.client.look;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * The dark look's settings, from {@code config/cosmiocraft-look.json}:
 * <pre>
 * {
 *   "dark": true,
 *   "pictures": ["somemod:textures/screens/*", "!othermod:textures/gui/page.png"],
 *   "own_text": ["SomeBookScreen"]
 * }
 * </pre>
 * {@code dark} turns the look on or off. {@code pictures} adds entries to the list of pictures that take it
 * ({@link PictureList}); they are read after the pack's own, so they have the last word. {@code own_text} adds
 * screens whose text keeps its colors, each by the key of its title or by the name of its class or of a class it
 * extends: screens that stay light, such as a book's page.
 *
 * <p>The game reads the file once, as it starts. A missing file is written with the look on and both lists empty.
 */
public record LookSettings(boolean dark, List<String> pictures, List<String> ownText) {
    public static final String FILE = "cosmiocraft-look.json";

    /**
     * The pack's list. Windows of the game's kind are found by themselves in the folder nearly every mod keeps them
     * in; the entries after that name what such a search can't find (parts of windows, windows in a mod's own
     * colors) and what must stay as it is (the display over the world, titles, pages of books, mods with a dark
     * look of their own).
     */
    static final List<String> PICTURES = List.of(
            // Every mod: windows by themselves, their inventories and the pictures made for recipe viewers always.
            "?textures/gui/*",
            "textures/gui/container/*",
            "textures/gui/jei/*",
            // The signs mods draw in an empty slot (Moonlight's folder: a banner or a flag in a loom's slot).
            "textures/item/gui_slots/*",
            "!textures/gui/title/*",
            "!textures/gui/sprites/hud/*",
            "!textures/gui/hud/*",
            // The game: its windows and their parts by name, since its folder holds everything else as well.
            "!minecraft:*",
            "minecraft:textures/gui/container/*",
            "minecraft:textures/gui/recipe_book.png",
            "minecraft:textures/gui/demo_background.png",
            "minecraft:textures/gui/advancements/window.png",
            "minecraft:textures/gui/sprites/container/*",
            "minecraft:textures/gui/sprites/recipe_book/*",
            "minecraft:textures/gui/sprites/advancements/*",
            "minecraft:textures/gui/sprites/toast/*",
            "minecraft:textures/gui/sprites/popup/*",
            "minecraft:textures/gui/sprites/dialog/*",
            "minecraft:textures/gui/sprites/gamemode_switcher/*",
            "minecraft:textures/gui/sprites/social_interactions/*",
            "minecraft:textures/gui/sprites/statistics/*",
            "minecraft:textures/gui/sprites/transferable_list/*",
            "minecraft:textures/gui/sprites/world_list/*",
            // The hotbar, the slot of the other hand beside it, and the frame around the slot in use.
            "=minecraft:textures/gui/sprites/hud/hotbar.png",
            "=minecraft:textures/gui/sprites/hud/hotbar_offhand_left.png",
            "=minecraft:textures/gui/sprites/hud/hotbar_offhand_right.png",
            "=minecraft:textures/gui/sprites/hud/hotbar_selection.png",
            // Mods whose windows have parts of their own or colors of their own.
            "jei:textures/gui/sprites/*",
            "curios:textures/gui/*",
            "polymorph:textures/gui/sprites/*",
            // Amendments draws a villager's trades as rows in the tan of an enchanting table's.
            "amendments:textures/gui/sprites/widget/*",
            "aether:textures/gui/menu/*",
            "aether:textures/gui/inventory/*",
            "aether:textures/gui/perks/skins/*",
            "waystones:textures/gui/*",
            "create:textures/gui/*",
            "sophisticatedcore:textures/gui/*",
            "sophisticatedbackpacks:textures/gui/*",
            "sophisticatedstorage:textures/gui/*",
            "quark:textures/misc/backpack_gui.png",
            "quark:textures/misc/matrix_enchanting.png",
            "quark:textures/misc/shulker_widget.png",
            // Pages that stay paper, and mods that draw a dark look of their own or their display over the world.
            "!minecraft:textures/gui/book.png",
            "!aether:textures/gui/menu/lore_book.png",
            "!cosmiocraft:*",
            "!realms:*",
            "!ftblibrary:*",
            "!ftbquests:*",
            "!ftbteams:*",
            "!ftbchunks:*",
            "!xaerominimap:*",
            "!xaeroworldmap:*",
            "!tacz:*",
            "!lrtactical:*",
            // Timeless and Classics Zero draws its display over the world and the screen that fits a gun dark by
            // itself. The two sheets of its table's menu are light panels: they take the look, and with them the
            // menus of every table that mods and gun packs add, which are drawn from the same sheets.
            "tacz:textures/gui/gun_smith_table.png",
            "tacz:textures/gui/gun_smith_table_side.png");

    /**
     * Screens that stay light or write in dark colors on a color of their own: signs, books, and the pack's menus,
     * whose green button has a dark label. The chat is here because the lines above it belong to the world.
     */
    static final List<String> OWN_TEXT = List.of("sign.edit", "hanging_sign.edit", "AbstractSignEditScreen",
            "BookViewScreen", "BookEditScreen", "LoreBookScreen", "chat_screen.title", "narrator.screen.title",
            "menu.game");

    private static final String FIRST_FILE = """
            {
              "dark": true,
              "pictures": [],
              "own_text": []
            }
            """;

    /** The settings without a file: the look on, with the pack's lists. */
    public static LookSettings defaults() {
        return new LookSettings(true, PICTURES, OWN_TEXT);
    }

    /** Reads the file in the game's config folder, and writes it first if it is not there. */
    public static LookSettings read(Path configFolder) throws IOException {
        Path file = configFolder.resolve(FILE);
        if (!Files.exists(file)) {
            Files.createDirectories(configFolder);
            Files.writeString(file, FIRST_FILE, StandardCharsets.UTF_8);
            return defaults();
        }
        try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            JsonElement root = JsonParser.parseReader(reader);
            if (!root.isJsonObject()) {
                throw new IOException(FILE + " is not a JSON object");
            }
            JsonObject object = root.getAsJsonObject();
            JsonElement dark = object.get("dark");
            boolean on = dark == null || !dark.isJsonPrimitive() || !dark.getAsJsonPrimitive().isBoolean()
                    || dark.getAsBoolean();
            return new LookSettings(on, with(PICTURES, object.get("pictures")), with(OWN_TEXT, object.get("own_text")));
        } catch (JsonParseException e) {
            throw new IOException(FILE + " is not valid JSON: " + e.getMessage(), e);
        }
    }

    /** The pack's entries followed by the file's: the texts of {@code member}, if it is a list. */
    private static List<String> with(List<String> own, JsonElement member) {
        List<String> all = new ArrayList<>(own);
        if (member != null && member.isJsonArray()) {
            JsonArray array = member.getAsJsonArray();
            for (JsonElement element : array) {
                if (element.isJsonPrimitive() && element.getAsJsonPrimitive().isString()) {
                    all.add(element.getAsString());
                }
            }
        }
        return List.copyOf(all);
    }
}
