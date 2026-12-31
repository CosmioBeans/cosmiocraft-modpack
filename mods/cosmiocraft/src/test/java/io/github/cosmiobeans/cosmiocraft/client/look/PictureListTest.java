package io.github.cosmiobeans.cosmiocraft.client.look;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.look.PictureList.Answer;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Which pictures the list names, in general and for the pack's own list. */
class PictureListTest {
    private static final PictureList PACK = new PictureList(LookSettings.PICTURES);

    private static Answer pack(String picture) {
        int colon = picture.indexOf(':');
        return PACK.answer(picture.substring(0, colon), picture.substring(colon + 1));
    }

    @Test
    void theLastEntryThatFitsDecides() {
        PictureList list = new PictureList(List.of("textures/gui/*", "!a:textures/gui/page.png", "?b:*", " c:x.png ",
                "+d:rows*.png", "=e:bar.png", "~f:tan/*"));
        assertEquals(Answer.OWN, list.answer("f", "tan/window.png"));
        assertEquals(Answer.BAR, list.answer("e", "bar.png"));
        assertEquals(Answer.WHOLE, list.answer("d", "rows_1.png"));
        assertEquals(Answer.YES, list.answer("a", "textures/gui/deep/window.png"));
        assertEquals(Answer.NO, list.answer("a", "textures/gui/page.png"));
        assertEquals(Answer.WINDOWS, list.answer("b", "textures/gui/window.png"));
        assertEquals(Answer.YES, list.answer("c", "x.png"));
        assertEquals(Answer.NO, list.answer("c", "y.png"));
        assertEquals(7, list.size());
    }

    @Test
    void aStarIsTheOnlySignWithAMeaning() {
        PictureList list = new PictureList(List.of("a:textures/gui/b.png", "a:t*/x*.png", "", "!", "b:"));
        assertEquals(Answer.NO, list.answer("a", "textures/gui/bxpng"));
        assertEquals(Answer.YES, list.answer("a", "textures/x/y.png"));
        assertEquals(Answer.NO, list.answer("a", "textures/y.png"));
        assertEquals(2, list.size());
    }

    @Test
    void theGamesWindowsTakeTheLook() {
        assertEquals(Answer.YES, pack("minecraft:textures/gui/container/furnace.png"));
        assertEquals(Answer.YES, pack("minecraft:textures/gui/sprites/container/slot.png"));
        assertEquals(Answer.YES, pack("minecraft:textures/gui/advancements/window.png"));
        assertEquals(Answer.BAR, pack("minecraft:textures/gui/sprites/hud/hotbar.png"));
        assertEquals(Answer.BAR, pack("minecraft:textures/gui/sprites/hud/hotbar_offhand_left.png"));
        assertEquals(Answer.BAR, pack("minecraft:textures/gui/sprites/hud/hotbar_selection.png"));
        assertEquals(Answer.YES, pack("minecraft:textures/gui/container/enchanting_table.png"));
        assertEquals(Answer.YES, pack("quark:textures/misc/matrix_enchanting.png"));
        assertEquals(Answer.YES, pack("supplementaries:textures/item/gui_slots/empty_slot_flag.png"));
        assertEquals(Answer.YES, pack("cosmiocraft:textures/gui/container/grindstone.png"));
        assertEquals(Answer.YES, pack("cosmiocraft:textures/gui/sprites/container/grindstone/box.png"));
    }

    @Test
    void theRestOfTheGameStays() {
        assertEquals(Answer.NO, pack("minecraft:textures/gui/sprites/hud/heart/full.png"));
        assertEquals(Answer.NO, pack("minecraft:textures/gui/sprites/hud/hotbar_attack_indicator_progress.png"));
        assertEquals(Answer.NO, pack("minecraft:textures/gui/sprites/widget/button.png"));
        assertEquals(Answer.NO, pack("minecraft:textures/gui/title/minecraft.png"));
        assertEquals(Answer.NO, pack("minecraft:textures/gui/book.png"));
        assertEquals(Answer.NO, pack("minecraft:textures/block/stone.png"));
        assertEquals(Answer.NO, pack("cosmiocraft:textures/menu/logo.png"));
        assertEquals(Answer.NO, pack("cosmiocraft:textures/gui/sprites/new_item.png"));
    }

    @Test
    void anyModsWindowsAreFoundByThemselves() {
        assertEquals(Answer.WINDOWS, pack("somemod:textures/gui/machine.png"));
        assertEquals(Answer.WINDOWS, pack("somemod:textures/gui/sprites/widget/tab.png"));
        assertEquals(Answer.YES, pack("somemod:textures/gui/container/box.png"));
        assertEquals(Answer.YES, pack("somemod:textures/gui/jei/recipe.png"));
        assertEquals(Answer.NO, pack("somemod:textures/gui/title/logo.png"));
        assertEquals(Answer.NO, pack("somemod:textures/gui/sprites/hud/meter.png"));
        assertEquals(Answer.NO, pack("somemod:textures/entity/golem.png"));
    }

    @Test
    void namedModsAreTakenWholeOrLeftWhole() {
        assertEquals(Answer.YES, pack("create:textures/gui/widgets.png"));
        assertEquals(Answer.YES, pack("jei:textures/gui/sprites/icons/arrow_next_v2.png"));
        assertEquals(Answer.YES, pack("amendments:textures/gui/sprites/widget/button.png"));
        assertEquals(Answer.YES, pack("amendments:textures/gui/sprites/widget/button_highlighted.png"));
        assertEquals(Answer.YES, pack("aether:textures/gui/menu/altar.png"));
        assertEquals(Answer.NO, pack("aether:textures/gui/menu/lore_book.png"));
        assertEquals(Answer.NO, pack("ftbquests:textures/gui/container/anything.png"));
        assertEquals(Answer.NO, pack("xaerominimap:textures/gui/guis.png"));
    }

    @Test
    void theGunTablesMenuTakesTheLookAndTheRestOfItsModStays() {
        assertEquals(Answer.YES, pack("tacz:textures/gui/gun_smith_table.png"));
        assertEquals(Answer.YES, pack("tacz:textures/gui/gun_smith_table_side.png"));
        assertEquals(Answer.NO, pack("tacz:textures/gui/refit_slot.png"));
        assertEquals(Answer.NO, pack("tacz:textures/gui/refit_slot_icons.png"));
        assertEquals(Answer.NO, pack("tacz:textures/hud/heat_bar.png"));
        assertEquals(Answer.NO, pack("lrtactical:textures/gui/arrow.png"));
    }

    @Test
    void aModsWindowInTanTakesTheLookWithItsParts() {
        assertEquals(Answer.OWN, pack("chipped:textures/gui/container/workbench.png"));
        assertEquals(Answer.OWN, pack("chipped:textures/gui/sprites/slot.png"));
        assertEquals(Answer.OWN, pack("chipped:textures/gui/sprites/two_by_two_button_highlighted.png"));
        assertEquals(Answer.NO, pack("chipped:textures/block/acacia_planks/boxed_acacia_planks.png"));
    }

    /**
     * The windows that the pack's check of the windows found light take the look as windows in a color of their own.
     * Create's two have a second color named as a shade of the first; its other windows are read as before.
     */
    @Test
    void theWindowsFoundLightTakeTheLookInTheirOwnColor() {
        assertEquals(Answer.OWN, pack("the_bumblezone:textures/gui/container/bee_themed_54.png"));
        assertEquals(Answer.OWN, pack("the_bumblezone:textures/gui/container/crystallized_flower.png"));
        assertEquals(Answer.OWN, pack("betterarcheology:textures/gui/archeology_table_gui.png"));
        assertEquals(Answer.OWN, pack("supplementaries:textures/gui/cannon_gui.png"));
        assertEquals(Answer.OWN, pack("create:textures/gui/toolbox.png"));
        assertEquals(Answer.OWN, pack("create:textures/gui/requester.png"));
        assertEquals(Answer.YES, pack("create:textures/gui/filters.png"));
        assertEquals(Answer.WINDOWS, pack("supplementaries:textures/gui/pulley_block_gui.png"));
        assertFalse(LookSettings.ownColors("create", "textures/gui/toolbox.png").parts());
        assertFalse(LookSettings.ownColors("create", "textures/gui/requester.png").parts());
        assertNull(LookSettings.ownColors("create", "textures/gui/filters.png"));
    }

    /**
     * FTB Quests draws its book itself and its pictures stay, but for the two white shapes it fills a quest with:
     * they get the night's blues and nothing else of them changes. A quest's rim stays white, for the color the
     * theme file gives it.
     */
    @Test
    void aQuestsShapesGetTheNightsBluesAndFtbQuestsOtherPicturesStay() {
        assertEquals(Answer.YES, pack("ftbquests:textures/shapes/circle/shape.png"));
        assertEquals(Answer.YES, pack("ftbquests:textures/shapes/gear/background.png"));
        assertEquals(Answer.NO, pack("ftbquests:textures/shapes/circle/outline.png"));
        assertEquals(Answer.NO, pack("ftbquests:textures/gui/pin.png"));
        assertEquals(Answer.NO, pack("ftblibrary:textures/gui/background_squares.png"));
        assertTrue(LookSettings.ownColors("ftbquests", "textures/shapes/circle/shape.png").parts());
        assertTrue(LookSettings.ownColors("ftbquests", "textures/shapes/rsquare/background.png").parts());
        assertNull(LookSettings.ownColors("ftbquests", "textures/shapes/circle/outline.png"));
    }

    /**
     * Applied Energistics 2 keeps its windows in a folder no other mod uses, in blue-grays of its own. They take the
     * look after their colors are set to the game's; its sheet of signs and its buttons get the look's colors only.
     */
    @Test
    void aModsWindowsInGraysOfItsOwnTakeTheLookAndItsPartsOnlyTheColors() {
        assertEquals(Answer.YES, pack("ae2:textures/guis/terminal.png"));
        assertFalse(LookSettings.ownColors("ae2", "textures/guis/terminal.png").parts());
        assertTrue(LookSettings.ownColors("ae2", "textures/guis/states.png").parts());
        assertTrue(LookSettings.ownColors("ae2", "textures/gui/sprites/button.png").parts());
        assertNotEquals(Answer.NO, pack("ae2:textures/gui/sprites/button.png"));
        assertNull(LookSettings.ownColors("ae2", "textures/block/controller.png"));
        assertNull(LookSettings.ownColors("minecraft", "textures/gui/container/furnace.png"));
        // A plaque is a part: it gets its colors, and its flash of light beside it is left alone.
        assertTrue(LookSettings.ownColors("advancementplaques", "textures/gui/plaques.png").parts());
        assertNotEquals(Answer.NO, pack("advancementplaques:textures/gui/plaques.png"));
        assertNull(LookSettings.ownColors("advancementplaques", "textures/gui/plaqueeffect.png"));
        for (LookSettings.OwnColors own : LookSettings.OWN_COLORS) {
            assertEquals(0, own.pairs().length % 2, "a color without the one it becomes");
        }
    }
}
