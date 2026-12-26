package io.github.cosmiobeans.cosmiocraft.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.sky.ShaderPatches;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * The changes the mod makes to shader packs' programs for Northstar's worlds: only the listed worlds and packs, a
 * world's own options before the shared ones, a function's new start and a missing declaration in the right place, and
 * an own program in place of the pack's. A change that fits none of a pack's programs is named.
 */
class ShaderPatchesTest {
    private static final String FILE = """
            {"worlds": {"a:moon": "space", "a:mars": "air", "b:meadow": "air glow"},
             "uniforms": [{"type": "float", "name": "dusk", "value": "sunAngle"},
                          {"world": "glow", "type": "vec3", "name": "glowColor", "value": "vec3(dusk, 1.0, 1.0)"}],
             "packs": [{
               "name": "Test", "has": ["ONE", "TWO"],
               "options": {"both": {"CLOUDS": "0", "SUN": "1"}, "space": {"SUN": "2"}, "glow": {"SUN": "3"}},
               "programs": {"stars.fsh": ["#version 130", "void main() {}"]},
               "code": [
                 {"world": "space", "function": "sky", "start": "return vec3(0.0);"},
                 {"world": "air", "function": "sky", "start": "return fogColor;", "needs": ["uniform vec3 fogColor"]},
                 {"world": "glow", "replace": "lamp = warm;", "with": "lamp = teal;"},
                 {"world": "glow", "file": ".*stars\\\\.fsh", "replace": "\\\\{\\\\}", "with": "{ dim(); }"},
                 {"file": ".*ground\\\\.fsh", "replace": "fog = (\\\\w+);", "with": "fog = 0.5 * $1;"}
               ]}]}
            """;
    private static final String SOURCE = """
            #version 130
            #extension GL_ARB_shader_texture_lod : enable
            vec3 sky(vec3 dir,
                     float light) {
                return dir;
            }
            vec3 skyLight() { return sky(vec3(1.0), 1.0); }
            """;

    private static ShaderPatches.Pack pack() {
        return ShaderPatches.read(new StringReader(FILE)).pack(Set.of("ONE", "TWO", "THREE")).orElseThrow();
    }

    @Test
    void onlyTheListedWorldsAndPacksAreChanged() {
        ShaderPatches patches = ShaderPatches.read(new StringReader(FILE));
        assertEquals(Optional.of("space"), patches.world("a:moon"));
        assertEquals(Optional.empty(), patches.world("minecraft:overworld"));
        assertEquals(Optional.empty(), patches.pack(Set.of("ONE")).map(ShaderPatches.Pack::name));
    }

    @Test
    void aWorldGetsTheValuesOfItsKinds() {
        ShaderPatches patches = ShaderPatches.read(new StringReader(FILE));
        assertEquals(List.of("dusk", "glowColor"), patches.uniforms("air glow").stream().map(ShaderPatches.Uniform::name).toList());
        assertEquals(List.of("dusk"), patches.uniforms("space").stream().map(ShaderPatches.Uniform::name).toList());
    }

    @Test
    void aWorldsOwnOptionsWinOverTheSharedOnes() {
        assertEquals(Map.of("CLOUDS", "0", "SUN", "2"), pack().options("space"));
        assertEquals(Map.of("CLOUDS", "0", "SUN", "1"), pack().options("air"));
    }

    @Test
    void aWorldOfTwoKindsGetsWhatBothNeed() {
        String meadow = ShaderPatches.read(new StringReader(FILE)).world("b:meadow").orElseThrow();
        assertEquals(Map.of("CLOUDS", "0", "SUN", "3"), pack().options(meadow));
        String changed = pack().change("/any.fsh", SOURCE + "lamp = warm;", meadow);
        assertTrue(changed.contains("return fogColor;") && changed.contains("lamp = teal;"));
        assertTrue(pack().change("/any.fsh", "lamp = warm;", "air").contains("lamp = warm;"));
    }

    @Test
    void aFunctionGetsItsNewStartWhereItIsWrittenAndNotWhereItIsCalled() {
        String changed = pack().change("/world0/any.fsh", SOURCE, "space");
        assertTrue(changed.contains("float light) { return vec3(0.0);"));
        assertTrue(changed.contains("vec3 skyLight() { return sky(vec3(1.0), 1.0); }"));
    }

    @Test
    void aMissingDeclarationComesAfterTheVersionAndTheExtensions() {
        String changed = pack().change("/any.fsh", SOURCE, "air");
        assertTrue(changed.startsWith("#version 130\n#extension GL_ARB_shader_texture_lod : enable\nuniform vec3 fogColor;\n"));
        String declared = SOURCE.replace("vec3 sky(", "uniform vec3 skyColor, fogColor;\nvec3 sky(");
        assertFalse(pack().change("/any.fsh", declared, "air").contains("uniform vec3 fogColor;"));
    }

    @Test
    void aProgramWithNothingToChangeStaysAsItIs() {
        String other = "#version 130\nvoid main() {}\n";
        assertEquals(other, pack().change("/any.fsh", other, "air"));
        assertNull(pack().change("/any.fsh", null, "air"));
    }

    @Test
    void aPatternChangesOnlyTheFilesItNames() {
        assertEquals("fog = 0.5 * far;", pack().change("/ground.fsh", "fog = far;", "space"));
        assertEquals("fog = far;", pack().change("/water.fsh", "fog = far;", "space"));
    }

    @Test
    void anOwnProgramTakesThePlaceOfThePacksOrOfNone() {
        assertEquals("#version 130\nvoid main() {}\n", pack().change("/world0/stars.fsh", null, "space"));
    }

    @Test
    void anOwnProgramIsChangedForAWorldLikeAnyOther() {
        assertEquals("#version 130\nvoid main() { dim(); }\n", pack().change("/world0/stars.fsh", null, "air glow"));
    }

    @Test
    void aChangeThatFitsNoProgramIsNamed() {
        ShaderPatches.Pack pack = pack();
        assertEquals(List.of("the start of sky", "fog = (\\w+); in .*ground\\.fsh"), pack.unused("space"));
        pack.change("/world0/any.fsh", SOURCE, "space");
        pack.change("/ground.fsh", "mist = far;", "space");
        assertEquals(List.of("fog = (\\w+); in .*ground\\.fsh"), pack.unused("space"));
        pack.change("/ground.fsh", "fog = far;", "space");
        assertEquals(List.of(), pack.unused("space"));
        // The changes of another kind of world are not asked for.
        assertEquals(3, pack.unused("air glow").size());
    }

    /** Every planet of the file has a kind the code knows, and every pack a name, options that mark it and changes. */
    @Test
    void theShippedFileIsComplete() throws IOException {
        try (Reader reader = new InputStreamReader(
                ShaderPatchesTest.class.getResourceAsStream("/assets/cosmiocraft/planet_shaders.json"), StandardCharsets.UTF_8)) {
            ShaderPatches patches = ShaderPatches.read(reader);
            assertEquals(Optional.of(ShaderPatches.SPACE), patches.world("northstar:moon"));
            assertEquals(Optional.of(ShaderPatches.AIR), patches.world("northstar:mars"));
            assertEquals(Optional.of("air glow"), patches.world("noctilume:noctilume"));
            assertEquals(5, patches.packs().size());
            for (ShaderPatches.Pack pack : patches.packs()) {
                assertFalse(pack.name().isEmpty());
                assertFalse(pack.options(ShaderPatches.SPACE).isEmpty(), pack.name());
            }
        }
    }
}
