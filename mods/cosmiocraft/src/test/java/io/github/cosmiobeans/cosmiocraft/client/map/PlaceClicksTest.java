package io.github.cosmiobeans.cosmiocraft.client.map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import io.github.cosmiobeans.cosmiocraft.links.PlaceLinks;
import io.github.cosmiobeans.cosmiocraft.links.PlaceText.Place;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.Level;
import org.junit.jupiter.api.Test;

/** Where a click on a piece of chat opens the map. */
class PlaceClicksTest {
    @Test
    void aLinkOpensTheMapAtItsPlace() {
        Style link = PlaceLinks.link(new Place(120, 64, -340, null), Level.NETHER.location(), Component.empty()).getStyle();
        assertEquals(GlobalPos.of(Level.NETHER, new BlockPos(120, 64, -340)), PlaceClicks.place(link));
        link = PlaceLinks.link(new Place(7, null, 8, null), ResourceLocation.parse("aether:the_aether"), Component.empty()).getStyle();
        GlobalPos place = PlaceClicks.place(link);
        assertEquals("aether:the_aether", place.dimension().location().toString());
        assertEquals(7, place.pos().getX());
        assertEquals(8, place.pos().getZ());
    }

    @Test
    void otherPiecesOfChatDoNot() {
        assertNull(PlaceClicks.place(null));
        assertNull(PlaceClicks.place(Style.EMPTY));
        assertNull(PlaceClicks.place(Style.EMPTY.withInsertion("{1 2 3 overworld}")));
        assertNull(PlaceClicks.place(WebLinks.link("www.example.com", "https://www.example.com").getStyle()));
    }
}
