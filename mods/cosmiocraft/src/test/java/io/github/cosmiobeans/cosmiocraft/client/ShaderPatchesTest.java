package io.github.cosmiobeans.cosmiocraft.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.sky.ShaderPatches;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * The changes the mod makes to shader packs' programs for Northstar's worlds: only the listed worlds and packs, a
 * world's own options before the shared ones, a function's new start and a missing declaration in the right place, and
 * an own program in place of the pack's. A change that fits none of a pack's programs is named. The Overworld, a
 * pack's home, gets only what names it.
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

    private static final String HOME_FILE = """
            {"worlds": {"a:earth": "home", "a:moon": "space"},
             "uniforms": [{"type": "float", "name": "dusk", "value": "sunAngle"}],
             "packs": [{
               "name": "Test", "has": ["ONE"],
               "options": {"both": {"CLOUDS": "0"}, "space": {"SUN": "2"}},
               "programs": {"stars.fsh": ["void main() { stars(); }"], "moon.fsh": ["void main() { moon(); }"]},
               "home": ["stars.fsh"],
               "code": [
                 {"world": "space home", "replace": "stars\\\\(\\\\)", "with": "map()"},
                 {"world": "home", "function": "ownStars", "start": "return;"},
                 {"world": "home", "function": "ownGalaxy", "start": "return;", "optional": true},
                 {"replace": "moon\\\\(\\\\)", "with": "cube()"}
               ]}]}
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

    @Test
    void aWorldsProgramsComeFromTheFolderThePackNamesForIt() {
        // MakeUp: the Overworld in world0, no folder for every world, and its root for worlds it doesn't know.
        Map<String, String> makeUp = Map.of("minecraft:overworld", "world0", "minecraft:the_nether", "world-1");
        Set<String> folders = Set.of("world0", "world-1");
        String every = makeUp.get("*");
        assertEquals("world0", ShaderPatches.folder(makeUp.get("minecraft:overworld"), folders::contains, every));
        assertEquals("", ShaderPatches.folder(makeUp.get("aether:the_aether"), folders::contains, every));
        // A pack with a folder for every world: a world it names keeps its own, the others get that one.
        assertEquals("world0", ShaderPatches.folder("world0", folders::contains, "world1"));
        assertEquals("world1", ShaderPatches.folder(null, folders::contains, "world1"));
        // A folder the pack names and doesn't have is not read.
        assertEquals("", ShaderPatches.folder("world7", folders::contains, null));
        assertEquals("world1", ShaderPatches.folder("world7", folders::contains, "world1"));
    }

    @Test
    void theOverworldGetsOnlyWhatNamesIt() {
        ShaderPatches patches = ShaderPatches.read(new StringReader(HOME_FILE));
        ShaderPatches.Pack pack = patches.pack(Set.of("ONE")).orElseThrow();
        assertEquals(Optional.of(ShaderPatches.HOME), patches.world("a:earth"));
        // None of the planets' options, so the pack is not read a second time, and none of their values.
        assertEquals(Map.of(), pack.options("home"));
        assertEquals(List.of(), patches.uniforms("home"));
        // The own program that the file gives it, with the change for both kinds; the pack's own program elsewhere.
        assertEquals("void main() { map(); }\n", pack.change("/world0/stars.fsh", null, "home"));
        assertEquals("void main() { moon(); }", pack.change("/world0/moon.fsh", "void main() { moon(); }", "home"));
        assertEquals("void ownStars() { return;\n}", pack.change("/world0/sky.fsh", "void ownStars() {}", "home"));
    }

    @Test
    void aPlanetGetsNothingOfTheOverworlds() {
        ShaderPatches patches = ShaderPatches.read(new StringReader(HOME_FILE));
        ShaderPatches.Pack pack = patches.pack(Set.of("ONE")).orElseThrow();
        assertEquals(Map.of("CLOUDS", "0", "SUN", "2"), pack.options("space"));
        assertEquals(1, patches.uniforms("space").size());
        assertEquals("void main() { map(); }\n", pack.change("/world0/stars.fsh", null, "space"));
        assertEquals("void main() { cube(); }\n", pack.change("/world0/moon.fsh", null, "space"));
        assertEquals("void ownStars() {}", pack.change("/world0/sky.fsh", "void ownStars() {}", "space"));
        // Of the Overworld's two unused changes, the one that depends on an option of the pack is not named.
        assertEquals(List.of("the start of ownStars"), pack.unused("home"));
    }

    /**
     * Every planet of the file has a kind the code knows, and every pack a name, options that mark it and changes.
     * In the Overworld every pack draws the star map as the stars, and has no option set. Every part of the sky the
     * file names is one Iris has: a name it lacks stays in the code as it is, and the program fails.
     */
    @Test
    void theShippedFileIsComplete() throws IOException {
        try (InputStream file = ShaderPatchesTest.class.getResourceAsStream("/assets/cosmiocraft/planet_shaders.json")) {
            Matcher stage = ShaderPatches.STAGE.matcher(new String(file.readAllBytes(), StandardCharsets.UTF_8));
            int stages = 0;
            while (stage.find()) {
                assertTrue(ShaderPatches.STAGES.contains(stage.group(1)), stage.group());
                stages++;
            }
            assertTrue(stages > 5);
        }
        try (Reader reader = new InputStreamReader(
                ShaderPatchesTest.class.getResourceAsStream("/assets/cosmiocraft/planet_shaders.json"), StandardCharsets.UTF_8)) {
            ShaderPatches patches = ShaderPatches.read(reader);
            assertEquals(Optional.of(ShaderPatches.SPACE), patches.world("northstar:moon"));
            assertEquals(Optional.of(ShaderPatches.AIR + " " + ShaderPatches.THIN), patches.world("northstar:mars"));
            assertEquals(Optional.of(ShaderPatches.AIR + " " + ShaderPatches.THIN), patches.world("northstar:venus"));
            assertEquals(Optional.of("air glow"), patches.world("noctilume:noctilume"));
            assertEquals(Optional.of(ShaderPatches.HOME), patches.world("minecraft:overworld"));
            assertEquals(Optional.of(ShaderPatches.HOME), patches.world("aether:the_aether"));
            assertEquals(Optional.of(ShaderPatches.END), patches.world("minecraft:the_end"));
            assertEquals(5, patches.packs().size());
            for (ShaderPatches.Pack pack : patches.packs()) {
                assertFalse(pack.name().isEmpty());
                assertFalse(pack.options(ShaderPatches.SPACE).isEmpty(), pack.name());
                assertTrue(pack.options(ShaderPatches.HOME).isEmpty(), pack.name());
                assertTrue(pack.options(ShaderPatches.END).isEmpty(), pack.name());
                String end = pack.change("/world1/gbuffers_skybasic.fsh", "void main() {\n}\n", ShaderPatches.END);
                assertEquals(pack.end(), end.contains("COSMIOCRAFT_STARS"), pack.name() + " in the End");
                String stars = pack.change("/world0/gbuffers_skybasic.fsh", "void main() {\n}\n", ShaderPatches.HOME);
                assertTrue(stars.contains("COSMIOCRAFT_STARS"), pack.name());
            }
        }
    }

    /**
     * Through the thin air of Mars the stars keep the colors they are drawn with, and so does the glow of its low
     * sun, which is drawn as a part of them; on a planet with other air a pack's stars are white. A later change to
     * the start of a function comes before an earlier one, so the line for thin air is after the one for air.
     */
    @Test
    void thinAirLetsTheStarsColorsThrough() throws IOException {
        try (Reader reader = new InputStreamReader(
                ShaderPatchesTest.class.getResourceAsStream("/assets/cosmiocraft/planet_shaders.json"), StandardCharsets.UTF_8)) {
            ShaderPatches patches = ShaderPatches.read(reader);
            String mars = patches.world("northstar:mars").orElseThrow();
            for (ShaderPatches.Pack pack : patches.packs()) {
                String source = "#version 130\nvoid main() {\n}\n";
                String thin = pack.change("/world0/gbuffers_skybasic.fsh", source, mars);
                String air = pack.change("/world0/gbuffers_skybasic.fsh", source, ShaderPatches.AIR);
                assertTrue(thin.contains("COSMIOCRAFT_STARS"), pack.name() + ": " + thin);
                Matcher colored = Pattern.compile("(?:starLight|light)\\.rgb").matcher(thin);
                assertTrue(colored.find(), pack.name() + ": " + thin);
                Matcher white = Pattern.compile("vec3\\(0\\.[79]\\)").matcher(thin);
                assertTrue(!white.find() || colored.start() < white.start(),
                        pack.name() + ": the white line comes first");
                assertFalse(air.contains("starLight.rgb") || air.contains("light.rgb"), pack.name() + ": " + air);
            }
        }
    }

    /**
     * Complementary's sky program gives a triangle the color of one of its corners. A square of the Aether's haze or
     * aurora fades from one side to the other, so the two triangles of it would show as two: what the mod draws as the
     * stars gets a color of its own, passed from corner to corner, and a planet's sky keeps the pack's.
     */
    @Test
    void complementaryPassesTheStarsColorFromCornerToCorner() throws IOException {
        try (Reader reader = new InputStreamReader(
                ShaderPatchesTest.class.getResourceAsStream("/assets/cosmiocraft/planet_shaders.json"), StandardCharsets.UTF_8)) {
            ShaderPatches.Pack pack = ShaderPatches.read(reader).packs().stream()
                    .filter(one -> one.name().equals("Complementary")).findFirst().orElseThrow();
            String corners = "#version 130\nflat out vec4 glColor;\nvoid main() {\n    glColor = gl_Color;\n}\n";
            String pixels = "#version 130\nflat in vec4 glColor;\nvoid main() {\n}\n";
            String sent = pack.change("/world0/gbuffers_skybasic.vsh", corners, ShaderPatches.HOME);
            assertTrue(sent.contains("\nout vec4 starLight;\n"), sent);
            assertTrue(sent.contains("starLight = gl_Color;"), sent);
            String drawn = pack.change("/world0/gbuffers_skybasic.fsh", pixels, ShaderPatches.HOME);
            assertTrue(drawn.contains("\nin vec4 starLight;\n"), drawn);
            assertTrue(drawn.contains("vec4(starLight.rgb,"), drawn);
            assertFalse(pack.change("/world0/gbuffers_skybasic.vsh", corners, ShaderPatches.SPACE).contains("starLight"));
            assertFalse(pack.change("/world0/gbuffers_skybasic.fsh", pixels, ShaderPatches.AIR).contains("starLight"));
        }
    }
}
