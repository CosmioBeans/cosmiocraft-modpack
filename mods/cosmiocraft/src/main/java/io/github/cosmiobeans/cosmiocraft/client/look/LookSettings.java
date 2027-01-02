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
 * {@code pictures} adds entries to the list of pictures that take it ({@link PictureList}); they are read after the
 * pack's own, so they have the last word. {@code own_text} adds screens whose text keeps its colors, each by the key
 * of its title or by the name of its class or of a class it extends: screens that stay light, such as a book's page.
 * {@code dark} is from before the look had a setting on the mod's settings screen: a file that says {@code false}
 * still turns the look off, whatever the setting says, and a file the mod writes no longer has the line.
 *
 * <p>The game reads the file once, as it starts. A missing file is written with both lists empty.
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
            // Chipped draws its workbench, the window of its seven tables, in tan, with its buttons and slots.
            "~chipped:textures/gui/container/workbench.png",
            "~chipped:textures/gui/sprites/*",
            // Windows that the pack's check of the windows found light (tools/check-windows.py): the Bumblezone's
            // two in the orange of honey, Better Archeology's table on a sheet of parchment, the tan note in the
            // window of Supplementaries' cannon, and Create's toolbox and requester in browns (OWN_COLORS).
            "~the_bumblezone:textures/gui/container/*",
            "~betterarcheology:textures/gui/archeology_table_gui.png",
            "~supplementaries:textures/gui/cannon_gui.png",
            "~create:textures/gui/toolbox.png",
            "~create:textures/gui/requester.png",
            // Applied Energistics 2 keeps its windows in a folder of its own, in blue-grays of its own (OWN_COLORS).
            "ae2:textures/guis/*",
            // Pages that stay paper, and mods that draw a dark look of their own or their display over the world.
            "!minecraft:textures/gui/book.png",
            "!aether:textures/gui/menu/lore_book.png",
            "!cosmiocraft:*",
            // The mod's own windows with slots are drawn in the game's grays, to be repainted as the game's are.
            "cosmiocraft:textures/gui/container/*",
            "cosmiocraft:textures/gui/sprites/container/*",
            "!realms:*",
            "!ftblibrary:*",
            "!ftbquests:*",
            "!ftbteams:*",
            "!ftbchunks:*",
            "!xaerominimap:*",
            "!xaeroworldmap:*",
            "!tacz:*",
            "!lrtactical:*",
            // FTB Quests draws a quest from white shapes that it colors itself, the same dark gray for every quest.
            // Two of them take the night's blues (OWN_COLORS); the third, a quest's rim, takes its color from the
            // mod's theme file for the quest book (QuestBookLook).
            "ftbquests:textures/shapes/*/shape.png",
            "ftbquests:textures/shapes/*/background.png",
            // Timeless and Classics Zero draws its display over the world and the screen that fits a gun dark by
            // itself. The two sheets of its table's menu are light panels: they take the look, and with them the
            // menus of every table that mods and gun packs add, which are drawn from the same sheets.
            "tacz:textures/gui/gun_smith_table.png",
            "tacz:textures/gui/gun_smith_table_side.png");

    /**
     * Mods that draw their windows in grays of their own, such as the blue-grays of Applied Energistics 2, which
     * are lighter than the game's. Before anything else, each color of such a picture that is named here becomes
     * another. In a window it becomes the game's gray for the same part (the panel, a slot, a light edge, a dark
     * edge), and the look then repaints the window as one of the game's own. In a part drawn over a window (a
     * button, a scroller, a sheet of signs) it becomes one of the look's blues, and that is all: the look leaves a
     * part as it is, and a white sign stays white. The same goes for a note drawn over the world in a color of its
     * own, such as an advancement's plaque. The first entry that fits a picture counts.
     *
     * <p>A window in a color of its own (the mark {@code ~} in the list above) can have a part in a second color,
     * which that look would leave: a title bar in gold on a brown panel. Named here, the second color becomes a
     * shade of the first, as light as it was, and the look takes both.
     */
    static final List<OwnColors> OWN_COLORS = List.of(
            own("ae2:textures/guis/states.png", true, 0xADB0C4, 0x0C1630, 0xCBCCD4, 0x142347, 0x9A9FB4, 0x1D3465,
                    0x878FA5, 0x4A6496, 0x696D88, 0x0A1226, 0x4D4D67, 0x04070E, 0x413F54, 0x04070E, 0x9CD3FF,
                    0x2A477F),
            own("ae2:textures/guis/*", false, 0xCBCCD4, 0xC6C6C6, 0xADB0C4, 0x8B8B8B, 0x9A9FB4, 0x8B8B8B, 0xF2F2F2,
                    0xFFFFFF, 0x878FA5, 0x555555, 0x696D88, 0x373737, 0x4D4D67, 0x373737, 0x413F54, 0x000000),
            own("ae2:textures/gui/sprites/*", true, 0x9A9FB4, 0x1D3465, 0xADB0C4, 0x2A477F, 0x696D88, 0x0C1630,
                    0x878FA5, 0x142347, 0x413F54, 0x04070E, 0xCBCCD4, 0x142347, 0xF2F2F2, 0x28447C, 0x9CD3FF,
                    0x2A477F, 0xDAFFFF, 0x6C8FCB, 0x708CBA, 0x1D3465),
            // Advancement Plaques: the plaque's cream becomes the sky, the dark box of its sign the look's darkest
            // blue. Its copper, silver and gold rims stay: they tell a task, a goal and a challenge apart.
            own("advancementplaques:textures/gui/plaques.png", true, 0xD8C28A, 0x182B55, 0xB59865, 0x101D3C,
                    0x8A734D, 0x0C1630, 0x2A1D0D, 0x0A1226),
            // Create's toolbox: the gold of its title bar and that bar's light edge become shades of the panel's
            // brown, light enough to be the window's panel, so the title is read on the sky as in other windows.
            own("create:textures/gui/toolbox.png", false, 0xE4B763, 0xE49F63, 0xFFEB8C, 0xFFC18C),
            // Create's requester: the tan of its row of slots and the dark frame around it become shades of the
            // panel's red-brown, the tan a little darker than a panel is, so the slots stay plain.
            own("create:textures/gui/requester.png", false, 0xB59370, 0xA87A68, 0xA27C60, 0xA27260, 0x603D39,
                    0x604439, 0x4A2D31, 0x4A352D),
            // FTB Quests' shapes of a quest are white. It draws the first at an eighth of its color, so the white
            // becomes the sky's hue at its brightest, which that eighth turns into the night. The second lies over
            // it as a sheen, and its white becomes the sky's lightest blue.
            own("ftbquests:textures/shapes/*/shape.png", true, 0xFFFFFF, 0x4673FF),
            own("ftbquests:textures/shapes/*/background.png", true, 0xFFFFFF, 0x2A477F));

    /**
     * Screens that stay light or write in dark colors on a color of their own: signs, books, and the pack's menus,
     * whose green button has a dark label. The chat is here because the lines above it belong to the world.
     */
    static final List<String> OWN_TEXT = List.of("sign.edit", "hanging_sign.edit", "AbstractSignEditScreen",
            "BookViewScreen", "BookEditScreen", "LoreBookScreen", "chat_screen.title", "narrator.screen.title",
            "menu.game", "GuideScreen");

    private static final String FIRST_FILE = """
            {
              "pictures": [],
              "own_text": []
            }
            """;

    /**
     * The colors a mod's pictures have in place of the game's.
     *
     * @param pictures the pictures they are for
     * @param parts whether the pictures are parts drawn over a window, which only get these colors
     * @param pairs each color and, after it, the one it becomes
     */
    public record OwnColors(PictureList pictures, boolean parts, int[] pairs) {
    }

    private static OwnColors own(String pictures, boolean parts, int... pairs) {
        return new OwnColors(new PictureList(List.of(pictures)), parts, pairs);
    }

    /** The colors to set in the picture at {@code namespace:path} before the look, or null where it has none. */
    public static OwnColors ownColors(String namespace, String path) {
        for (OwnColors own : OWN_COLORS) {
            if (own.pictures().answer(namespace, path) != PictureList.Answer.NO) {
                return own;
            }
        }
        return null;
    }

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
