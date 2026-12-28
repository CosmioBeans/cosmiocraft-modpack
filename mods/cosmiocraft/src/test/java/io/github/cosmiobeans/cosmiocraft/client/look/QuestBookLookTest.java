package io.github.cosmiobeans.cosmiocraft.client.look;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

/** The mod's theme file for the quest book: which file it is, and that it holds what FTB Quests can read. */
class QuestBookLookTest {
    /** The dark look's colors (NightLook, Look), and the warm star of the pack's icon for the pin. */
    private static final Set<String> COLORS = Set.of("04070E", "070C1A", "0A1226", "0C1630", "142347", "1D3465",
            "2A477F", "28447C", "182B55", "101D3C", "4A69A6", "5873AB", "8EA3CF", "C9D4F2", "D9A85A", "FFC15E",
            "E6DFD0", "1F7A49", "2A9A5C", "3FCB7E", "56D690", "FFFFFF");
    /** The settings of FTB Quests' theme that this file gives. A name it doesn't know is a line without effect. */
    private static final Set<String> SETTINGS = Set.of("background", "chapter_panel_background",
            "key_reference_background", "context_menu", "selected_chapter_highlight_1",
            "selected_chapter_highlight_2", "text_color", "hover_text_color", "disabled_text_color", "widget_border",
            "widget_background", "symbol_in", "symbol_out", "pin_icon_on", "guide_icon", "shop_icon",
            "collect_rewards_icon", "tasks_text_color", "rewards_text_color", "quest_view_border", "quest_view_title",
            "quest_completed_color", "quest_started_color", "quest_not_started_color", "quest_locked_color",
            "dependency_line_completed_color", "dependency_line_uncompleted_color",
            "dependency_line_unavailable_color", "dependency_line_requires_color",
            "dependency_line_required_for_color");
    private static final Pattern COLOR = Pattern.compile("#(?:[0-9A-Fa-f]{2})?([0-9A-Fa-f]{6})\\b");
    private static final Pattern PICTURE = Pattern.compile("\\b([a-z_]+):(textures/[a-z0-9_/]+\\.png)");
    private static final Pattern VARIABLE = Pattern.compile("\\{\\{(\\w+)}}");

    private static Map<String, String> theme() throws IOException {
        Map<String, String> lines = new LinkedHashMap<>();
        String selector = null;
        try (InputStream in = QuestBookLookTest.class.getResourceAsStream("/assets/ftbquests/ftb_quests_theme.txt")) {
            assertNotNull(in, "the mod has no theme file for the quest book");
            for (String line : new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\n")) {
                line = line.strip();
                if (line.isEmpty() || line.startsWith("//")) {
                    continue;
                }
                if (line.startsWith("[")) {
                    selector = line;
                    continue;
                }
                int colon = line.indexOf(':');
                assertTrue(colon > 0, "not a setting: " + line);
                assertEquals("[*]", selector, "a setting outside the part for the whole book: " + line);
                assertEquals(null, lines.put(line.substring(0, colon), line.substring(colon + 1).strip()),
                        "given twice: " + line);
            }
        }
        return lines;
    }

    @Test
    void onlyTheModsOwnThemeFileIsTheOneToServeEmpty() {
        ResourceLocation theme = ResourceLocation.fromNamespaceAndPath("ftbquests", "ftb_quests_theme.txt");
        assertTrue(QuestBookLook.isOwnTheme("mod/cosmiocraft", theme));
        assertFalse(QuestBookLook.isOwnTheme("mod/ftbquests", theme));
        assertFalse(QuestBookLook.isOwnTheme("file/a_players_pack.zip", theme));
        assertFalse(QuestBookLook.isOwnTheme("mod/cosmiocraft",
                ResourceLocation.fromNamespaceAndPath("cosmiocraft", "ftb_quests_theme.txt")));
    }

    @Test
    void anEmptyThemeFileHasNoLine() throws IOException {
        try (InputStream in = QuestBookLook.noTheme()) {
            assertEquals(0, in.readAllBytes().length);
        }
    }

    @Test
    void theFileGivesOnlySettingsFtbQuestsKnows() throws IOException {
        Map<String, String> theme = theme();
        assertEquals(SETTINGS, theme.keySet());
        for (String value : theme.values()) {
            Matcher variable = VARIABLE.matcher(value);
            while (variable.find()) {
                assertTrue(theme.containsKey(variable.group(1)), "stands for a setting the file lacks: " + value);
            }
        }
    }

    @Test
    void everyColorIsOneOfTheDarkLooks() throws IOException {
        for (Map.Entry<String, String> line : theme().entrySet()) {
            Matcher color = COLOR.matcher(line.getValue());
            while (color.find()) {
                assertTrue(COLORS.contains(color.group(1).toUpperCase()),
                        line.getKey() + " has a color that is not the dark look's: " + color.group());
            }
        }
    }

    @Test
    void everyPictureOfThePackThatTheFileNamesIsInTheMod() throws IOException {
        int own = 0;
        for (String value : theme().values()) {
            Matcher picture = PICTURE.matcher(value);
            while (picture.find()) {
                if (!picture.group(1).equals("cosmiocraft")) {
                    continue;
                }
                own++;
                String path = "/assets/cosmiocraft/" + picture.group(2);
                assertNotNull(QuestBookLookTest.class.getResource(path), "missing: " + path);
            }
        }
        assertEquals(3, own, "the sky, the panel and its frame");
    }
}
