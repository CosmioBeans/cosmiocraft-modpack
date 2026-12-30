package io.github.cosmiobeans.cosmiocraft.integration;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.PackLocationInfo;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.PackSource;
import org.junit.jupiter.api.Test;

/**
 * The place of the view cell slots in the layout file of Applied Energistics 2's terminals.
 */
class Ae2ViewCellsTest {
    /** A layout file of the mod's kind, with the strip at the given place. */
    private static String layout(String place) {
        return "{\"$schema\": \"../schema.json\", \"includes\": [\"../common/common.json\"],"
                + " \"terminalStyle\": {\"slotsPerRow\": 9},"
                + " \"widgets\": {\"scrollbar\": {\"left\": 175, \"top\": 18}, \"viewCells\": " + place + ","
                + " \"search\": {\"left\": 80, \"top\": 4, \"width\": 89, \"height\": 12}}}";
    }

    private static JsonObject widgets(String json) {
        return JsonParser.parseString(json).getAsJsonObject().getAsJsonObject("widgets");
    }

    @Test
    void aStripFarFromTheTerminalIsSetAtItsRightEdge() {
        String corrected = Ae2ViewCells.corrected(layout("{\"right\": 800, \"top\": 0}"));
        assertNotNull(corrected);
        JsonObject strip = widgets(corrected).getAsJsonObject(Ae2ViewCells.PART);
        assertEquals(Ae2ViewCells.RIGHT, strip.get("right").getAsInt());
        assertEquals(Ae2ViewCells.TOP, strip.get("top").getAsInt());
        assertEquals(2, strip.size());
    }

    @Test
    void theRestOfTheFileIsKept() {
        JsonObject before = JsonParser.parseString(layout("{\"right\": 800, \"top\": 0}")).getAsJsonObject();
        JsonObject after = JsonParser.parseString(Ae2ViewCells.corrected(layout("{\"right\": 800, \"top\": 0}")))
                .getAsJsonObject();
        before.getAsJsonObject("widgets").remove(Ae2ViewCells.PART);
        after.getAsJsonObject("widgets").remove(Ae2ViewCells.PART);
        assertEquals(before, after);
    }

    @Test
    void whatElseTheStripsEntryHoldsIsKept() {
        String corrected = Ae2ViewCells.corrected(layout("{\"left\": -700, \"bottom\": 40, \"width\": 28}"));
        assertNotNull(corrected);
        JsonObject strip = widgets(corrected).getAsJsonObject(Ae2ViewCells.PART);
        assertEquals(28, strip.get("width").getAsInt());
        assertFalse(strip.has("left"));
        assertFalse(strip.has("bottom"));
        assertEquals(Ae2ViewCells.RIGHT, strip.get("right").getAsInt());
    }

    @Test
    void aStripBesideTheTerminalIsLeftAlone() {
        assertNull(Ae2ViewCells.corrected(layout("{\"right\": -2, \"top\": 0}")));
        assertNull(Ae2ViewCells.corrected(layout("{\"right\": 2, \"top\": 0}")));
        assertNull(Ae2ViewCells.corrected(layout("{\"left\": " + Ae2ViewCells.FAR + ", \"top\": 0}")));
    }

    @Test
    void aTextThatIsNoLayoutFileGivesNothing() {
        assertNull(Ae2ViewCells.corrected(""));
        assertNull(Ae2ViewCells.corrected("not json {"));
        assertNull(Ae2ViewCells.corrected("[1, 2]"));
        assertNull(Ae2ViewCells.corrected("{\"widgets\": {\"scrollbar\": {\"left\": 900}}}"));
        assertNull(Ae2ViewCells.corrected("{\"widgets\": {\"viewCells\": \"right\"}}"));
    }

    @Test
    void thePackAnswersForTheLayoutFileAndNothingElse() throws IOException {
        byte[] layout = "{\"widgets\": {}}".getBytes(StandardCharsets.UTF_8);
        PackLocationInfo info = new PackLocationInfo("cosmiocraft/test", Component.literal("Test"),
                PackSource.BUILT_IN, Optional.empty());
        ResourceLocation file = ResourceLocation.fromNamespaceAndPath("ae2", Ae2ViewCells.FILE);
        try (Ae2ViewCells.Layout pack = new Ae2ViewCells.Layout(info, layout)) {
            assertArrayEquals(layout, pack.getResource(PackType.CLIENT_RESOURCES, file).get().readAllBytes());
            assertNull(pack.getResource(PackType.SERVER_DATA, file));
            assertNull(pack.getResource(PackType.CLIENT_RESOURCES,
                    ResourceLocation.fromNamespaceAndPath("ae2", "screens/terminals/terminal.json")));
            assertNull(pack.getResource(PackType.CLIENT_RESOURCES,
                    ResourceLocation.fromNamespaceAndPath("minecraft", Ae2ViewCells.FILE)));
            assertNull(pack.getRootResource("pack.mcmeta"));
            assertEquals(Set.of("ae2"), pack.getNamespaces(PackType.CLIENT_RESOURCES));
            assertEquals(Set.of(), pack.getNamespaces(PackType.SERVER_DATA));
            List<ResourceLocation> listed = new ArrayList<>();
            pack.listResources(PackType.CLIENT_RESOURCES, "ae2", "screens", (id, supplier) -> listed.add(id));
            pack.listResources(PackType.CLIENT_RESOURCES, "ae2", "screens/terminals", (id, supplier) -> listed.add(id));
            assertEquals(List.of(file, file), listed);
            pack.listResources(PackType.CLIENT_RESOURCES, "ae2", "textures", (id, supplier) -> listed.add(id));
            pack.listResources(PackType.CLIENT_RESOURCES, "minecraft", "screens", (id, supplier) -> listed.add(id));
            pack.listResources(PackType.SERVER_DATA, "ae2", "screens", (id, supplier) -> listed.add(id));
            assertEquals(2, listed.size());
            assertTrue(pack.isHidden());
        }
    }

    @Test
    void farIsBeyondTheNarrowestScreen() {
        assertEquals(320, Ae2ViewCells.FAR);
        assertTrue(Ae2ViewCells.far(JsonParser.parseString("{\"right\": 800}").getAsJsonObject()));
        assertTrue(Ae2ViewCells.far(JsonParser.parseString("{\"top\": -321}").getAsJsonObject()));
        assertFalse(Ae2ViewCells.far(JsonParser.parseString("{\"left\": 218, \"top\": \"800\"}").getAsJsonObject()));
        assertFalse(Ae2ViewCells.far(new JsonObject()));
    }
}
