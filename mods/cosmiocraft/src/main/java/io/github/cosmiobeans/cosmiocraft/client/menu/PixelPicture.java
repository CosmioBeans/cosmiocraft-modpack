package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.Map;
import net.minecraft.client.gui.GuiGraphics;

/**
 * A small picture of the menus and of the map, drawn pixel by pixel as the pack's block and letters are: rows of letters, one a
 * pixel, each letter a color and a dot nothing. A pixel is one of the menus' units ({@link MenuSpace}), so a picture
 * stays sharp at every size of the window.
 */
public final class PixelPicture {
    private final String[] rows;
    private final Map<Character, Integer> colors;

    /**
     * @param colors the color of each letter in the rows, with its opacity
     * @param rows the picture from its top row down, every row as long as the first
     */
    public PixelPicture(Map<Character, Integer> colors, String... rows) {
        if (rows.length == 0 || rows[0].isEmpty()) {
            throw new IllegalArgumentException("A picture has at least one pixel");
        }
        for (String row : rows) {
            if (row.length() != rows[0].length()) {
                throw new IllegalArgumentException("The row " + row + " is not as long as the first");
            }
            for (char letter : row.toCharArray()) {
                if (letter != '.' && !colors.containsKey(letter)) {
                    throw new IllegalArgumentException("The letter " + letter + " has no color");
                }
            }
        }
        this.rows = rows.clone();
        this.colors = Map.copyOf(colors);
    }

    public int width() {
        return rows[0].length();
    }

    public int height() {
        return rows.length;
    }

    /** Draws the picture with its top left corner at {@code x}, {@code y}, each run of one color as one bar. */
    public void draw(GuiGraphics graphics, int x, int y) {
        for (int row = 0; row < rows.length; row++) {
            String line = rows[row];
            int start = 0;
            while (start < line.length()) {
                char letter = line.charAt(start);
                int end = start + 1;
                while (end < line.length() && line.charAt(end) == letter) {
                    end++;
                }
                if (letter != '.') {
                    graphics.fill(x + start, y + row, x + end, y + row + 1, colors.get(letter));
                }
                start = end;
            }
        }
    }
}
