package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;

import io.github.cosmiobeans.cosmiocraft.client.menu.LoadingParts.Name;
import io.github.cosmiobeans.cosmiocraft.client.menu.LoadingParts.Part;
import io.github.cosmiobeans.cosmiocraft.client.menu.LoadingParts.Row;
import java.util.List;
import org.junit.jupiter.api.Test;

class LoadingPartsTest {
    private static final Name TEXTURES = new Name(null, "Textures");
    private static final Name MODELS = new Name(null, "Models");
    private static final Name SOUNDS = new Name(null, "Sounds");
    private static final Name CREATE = new Name(null, "Create");

    private static Part part(boolean reading, boolean done) {
        return new Part(Object.class, reading, done);
    }

    @Test
    void whileFilesAreReadTheListHasThePartsStillReading() {
        List<Row> rows = LoadingParts.working(List.of(TEXTURES, MODELS, SOUNDS),
                List.of(part(true, false), part(false, false), part(true, false)));
        assertEquals(List.of(new Row(TEXTURES, "", true), new Row(SOUNDS, "", true)), rows);
    }

    @Test
    void afterThatTheFirstUnfinishedPartIsBuiltAndTheOthersWait() {
        List<Row> rows = LoadingParts.working(List.of(TEXTURES, MODELS, SOUNDS),
                List.of(part(false, true), part(false, false), part(false, false)));
        assertEquals(List.of(new Row(MODELS, "", true), new Row(SOUNDS, "", false)), rows);
    }

    @Test
    void aReloadThatIsDoneListsNothing() {
        assertEquals(List.of(), LoadingParts.working(List.of(TEXTURES, MODELS),
                List.of(part(false, true), part(false, true))));
        assertEquals(List.of(), LoadingParts.working(List.of(), List.of()));
    }

    @Test
    void partsWithOneNameAreOneRow() {
        List<Row> rows = LoadingParts.working(List.of(CREATE, MODELS, CREATE),
                List.of(part(false, true), part(false, false), part(false, false)));
        assertEquals(List.of(new Row(MODELS, "", true), new Row(CREATE, "", false)), rows);
        List<Row> merged = LoadingParts.merged(List.of(new Row(CREATE, "", false), new Row(MODELS, "", false),
                new Row(CREATE, "3 / 9", true)));
        assertEquals(List.of(new Row(CREATE, "3 / 9", true), new Row(MODELS, "", false)), merged);
    }

    @Test
    void stepsThePackKnowsHaveATextOfItsOwn() {
        assertEquals(new Name("cosmiocraft.loading.step.setup", "Common setup"), LoadingParts.step("Common setup"));
        assertEquals(new Name("cosmiocraft.loading.step.messages", "Process IMC"), LoadingParts.step("Process IMC"));
        assertEquals(new Name("cosmiocraft.loading.step.finishing", "Complete loading of 154 mods"),
                LoadingParts.step("Complete loading of 154 mods"));
        assertEquals(new Name(null, "Baking the cake"), LoadingParts.step("Baking the cake"));
    }

    @Test
    void aStepOfSeveralPiecesHasACount() {
        assertEquals("87 / 154", LoadingParts.count(87, 154));
        assertEquals("154 / 154", LoadingParts.count(160, 154));
        assertEquals("", LoadingParts.count(0, 1));
        assertEquals("", LoadingParts.count(0, 0));
    }

    @Test
    void aPartIsNamedByTheClassAroundItsCode() {
        assertEquals("ModelManager", LoadingParts.outerClass("net.minecraft.client.resources.model.ModelManager"));
        assertEquals("GameRenderer", LoadingParts.outerClass("net.minecraft.client.renderer.GameRenderer$1"));
        assertEquals("ClientModLoader",
                LoadingParts.outerClass("net.neoforged.neoforge.client.loading.ClientModLoader$$Lambda/0x000001"));
        assertEquals("Loose", LoadingParts.outerClass("Loose"));
    }

    @Test
    void aClassNameIsWrittenInWords() {
        assertEquals("Jei Reload Listener", LoadingParts.words("JeiReloadListener"));
        assertEquals("JEI Plugin", LoadingParts.words("JEIPlugin"));
        assertEquals("Gpu Warnlist Manager", LoadingParts.words("GpuWarnlistManager"));
        assertEquals("Create", LoadingParts.words("Create"));
    }
}
