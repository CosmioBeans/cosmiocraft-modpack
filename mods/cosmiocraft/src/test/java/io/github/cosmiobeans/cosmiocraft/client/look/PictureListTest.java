package io.github.cosmiobeans.cosmiocraft.client.look;

import static org.junit.jupiter.api.Assertions.assertEquals;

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
                "+d:rows*.png", "=e:bar.png"));
        assertEquals(Answer.BAR, list.answer("e", "bar.png"));
        assertEquals(Answer.WHOLE, list.answer("d", "rows_1.png"));
        assertEquals(Answer.YES, list.answer("a", "textures/gui/deep/window.png"));
        assertEquals(Answer.NO, list.answer("a", "textures/gui/page.png"));
        assertEquals(Answer.WINDOWS, list.answer("b", "textures/gui/window.png"));
        assertEquals(Answer.YES, list.answer("c", "x.png"));
        assertEquals(Answer.NO, list.answer("c", "y.png"));
        assertEquals(6, list.size());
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
}
