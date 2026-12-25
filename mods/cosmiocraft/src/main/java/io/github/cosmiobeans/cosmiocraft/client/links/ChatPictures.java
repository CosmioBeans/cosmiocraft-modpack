package io.github.cosmiobeans.cosmiocraft.client.links;

import io.github.cosmiobeans.cosmiocraft.links.ItemLinks;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.WeakHashMap;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Style;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.item.ItemStack;

/**
 * The small picture of an item in front of its name in a link in chat. The server leaves room for it after the
 * link's opening bracket ({@link ItemLinks#PICTURE}); {@code ChatComponentMixin} calls {@link #draw} for every line
 * of chat the game draws, and a line with such a room gets the item drawn in it, half its size, as tall as the
 * letters. Render thread only.
 */
public final class ChatPictures {
    private static final Place[] NONE = {};
    /** The rooms of the lines seen, so that a line is read once and not for every frame. A line the chat drops goes. */
    private static final Map<FormattedCharSequence, Place[]> SEEN = new WeakHashMap<>();

    /** A room in a line: how many characters stand before it, and the item that belongs in it. */
    private record Place(int before, ItemStack stack) {
    }

    private ChatPictures() {
    }

    /** Draws the items of a line's links; the line is drawn at {@code x}, {@code y} in {@code color}, whose alpha fades. */
    public static void draw(GuiGraphics graphics, Font font, FormattedCharSequence line, int x, int y, int color) {
        Place[] places = SEEN.computeIfAbsent(line, ChatPictures::places);
        int alpha = color >>> 24;
        if (places.length == 0 || alpha <= 3) {
            return;
        }
        for (Place place : places) {
            // The room is twelve wide and the picture eight.
            int left = x + font.width(first(line, place.before())) + 2;
            graphics.pose().pushPose();
            graphics.pose().translate(left, y, 0.0F);
            graphics.pose().scale(0.5F, 0.5F, 0.5F);
            graphics.setColor(1.0F, 1.0F, 1.0F, alpha / 255.0F);
            graphics.renderItem(place.stack(), 0, 0);
            graphics.setColor(1.0F, 1.0F, 1.0F, 1.0F);
            graphics.pose().popPose();
        }
    }

    /** The rooms in a line: a space right after an opening bracket, both of a piece that shows an item. */
    private static Place[] places(FormattedCharSequence line) {
        List<Place> places = new ArrayList<>();
        int[] state = {0, 0};
        Style[] last = {Style.EMPTY};
        line.accept((index, style, codePoint) -> {
            if (codePoint == ' ' && state[1] == '[' && !ClientLinks.item(style).isEmpty()
                    && !ClientLinks.item(last[0]).isEmpty()) {
                places.add(new Place(state[0], ClientLinks.item(style)));
            }
            state[0]++;
            state[1] = codePoint;
            last[0] = style;
            return true;
        });
        return places.isEmpty() ? NONE : places.toArray(new Place[0]);
    }

    /** The first characters of a line, for measuring how wide they are. */
    private static FormattedCharSequence first(FormattedCharSequence line, int count) {
        return sink -> {
            int[] left = {count};
            return line.accept((index, style, codePoint) -> left[0]-- > 0 && sink.accept(index, style, codePoint));
        };
    }
}
