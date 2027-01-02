package io.github.cosmiobeans.cosmiocraft.guide;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class ManualTextTest {
    private static ManualText read(String... lines) {
        return ManualText.read(String.join("\r\n", lines), id -> id.equals("drive") ? "ME Drive" : id);
    }

    @Test
    void readsTheFrontAndThePartsUnderTheirHeadings() {
        ManualText page = read("---", "navigation:", "  title: \"Storage Cells\"", "  icon: item_cell_1k", "---", "",
                "# Storage Cells", "", "<BlockImage id=\"drive\" scale=\"8\" />", "",
                "Cells go into an <ItemLink id=\"drive\" />. They hold", "**many** items of up to 63 kinds.", "",
                "## Recipe", "<RecipeFor id=\"drive\" />", "", "## Upgrades", "", "* A card that [voids](void.md) items", "* A card that sorts them");
        assertEquals("Storage Cells", page.title());
        assertEquals("item_cell_1k", page.icon());
        assertEquals(List.of(
                new ManualText.Section("", "Cells go into an ME Drive. They hold many items of up to 63 kinds."),
                new ManualText.Section("Upgrades", "\u2022 A card that voids items\n\u2022 A card that sorts them")), page.sections());
    }

    @Test
    void aPageWithoutAFrontTakesItsNameFromItsHeading() {
        ManualText page = read("# Runics", "Runic powers are found on swords of the better kinds.");
        assertEquals("Runics", page.title());
        assertEquals("", page.icon());
        assertEquals(1, page.sections().size());
    }

    @Test
    void picturesCodeAndTablesLeaveNoSigns() {
        ManualText page = read("# Page", "![a picture](x.png)", "```", "code here", "```", "<!-- a", "note -->",
                "| Cell | Bytes |", "|---|---|", "| 1k | 1024 |", "", "A cell of this kind holds `1024` bytes of items.");
        assertEquals("Cell, Bytes\n1k, 1024\nA cell of this kind holds 1024 bytes of items.", page.sections().get(0).text());
    }

    @Test
    void anEmptyFileHasNoParts() {
        assertTrue(read("").sections().isEmpty());
    }

    @Test
    void plainTextLosesCodesAndKeepsNames() {
        assertEquals("Holds 5 items.", PlainText.of("\u00a77Holds 5 \u00a7lit\u00a7rems."));
        assertEquals("Turns when Redstone is on", PlainText.of("_Turns_ when _Redstone_ is %s on"));
        assertEquals("a snake_case_name", PlainText.of("a snake_case_name"));
        assertEquals("One\nTwo", PlainText.of("One \n\n\n  Two  "));
    }
}
