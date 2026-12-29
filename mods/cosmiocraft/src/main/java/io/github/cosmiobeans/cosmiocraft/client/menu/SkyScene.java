package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.Map;
import java.util.Optional;
import net.minecraft.Util;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/**
 * The Overworld's sky as a small picture in the pause menu: the sky in the color of the hour and the weather, the
 * square sun and the square moon in its phase on their way from one side of the land to the other, stars at night,
 * the game's flat clouds, rain, snow and lightning as they fall where the player stands, and under it all the land
 * with the grass of the pack's block. A night of Enhanced Celestials has the moon in the event's light and the
 * event's name in the sky. Clouds drift, stars go out and come back, and rain and snow fall, so the picture is alive
 * while the menu is open; the sun and the moon stand where the world's time has them.
 */
final class SkyScene {
    /** The least height of the picture. */
    static final int HEIGHT = 30;

    /** The light of an hour. */
    enum Light {
        DAY,
        DUSK,
        NIGHT,
        DAWN
    }

    /** When the sun and the moon come over the land and go under it, and when the light turns, in a day's ticks. */
    static final long SUNRISE = 22800;
    static final long SUNSET = 13200;
    static final long MOONRISE = 12800;
    static final long MOONSET = 23200;
    private static final long DAY_FROM = 300;
    private static final long DUSK_FROM = 11800;
    private static final long NIGHT_FROM = 13400;
    private static final long DAWN_FROM = 22600;

    /** The land's least height, and what its hills add to it along the picture. */
    private static final int LAND = 4;
    private static final int[] HILLS = {1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 3, 3, 2, 2, 1, 1, 1, 0, 0, 0, 1, 1, 2, 3, 4, 5, 5,
            5, 4, 3, 3, 2, 2, 2, 1, 1, 0, 0, 0, 0, 1, 2, 2, 3, 3, 2, 2, 1, 1, 1, 0, 0};
    /** A cloud's rows from its top: where each starts and how long it is. */
    private static final int[][] CLOUD = {{4, 7}, {2, 12}, {0, 16}, {1, 14}};
    private static final int[][] SMALL_CLOUD = {{2, 5}, {0, 9}, {1, 7}};
    private static final int CLOUD_ROOM = 16;
    private static final int BOLT_EVERY = 4200;
    private static final int BOLT_FOR = 170;

    private static final int LINE = MenuLook.LINE;
    private static final int DAY_CLEAR = 0xFF6FB7EA;
    private static final int DAY_WET = 0xFF8597A8;
    private static final int DAY_STORM = 0xFF566273;
    private static final int NIGHT_CLEAR = 0xFF142347;
    private static final int NIGHT_WET = 0xFF0F172C;
    private static final int EDGE_CLEAR = 0xFF3A4C86;
    private static final int EDGE_WET = 0xFF434B63;
    private static final int GLOW_HIGH = 0xFFB8607C;
    private static final int GLOW_LOW = 0xFFE08A4F;
    private static final int STAR = 0xFF8EA3CF;
    private static final int STAR_BRIGHT = 0xFFDCE6FF;
    private static final int CLOUD_DAY = 0xFFF2F6FA;
    private static final int CLOUD_EDGE = 0xFFE9B7A0;
    private static final int CLOUD_GRAY = 0xFFB4BEC9;
    private static final int CLOUD_STORM = 0xFF767F8C;
    private static final int CLOUD_NIGHT = 0xFF2C3A61;
    private static final int RAIN_DAY = 0xFFD7E6F7;
    private static final int RAIN_NIGHT = 0xFF6F8FC4;
    private static final int SNOW = 0xFFFFFFFF;
    private static final int LAND_DAY = 0xFF2A9A5C;
    private static final int GRASS_DAY = 0xFF3FCB7E;
    private static final int LAND_EDGE = 0xFF123A2C;
    private static final int GRASS_EDGE = 0xFF2A9A5C;
    private static final int LAND_NIGHT = 0xFF0A1226;
    private static final int GRASS_NIGHT = 0xFF1D3465;
    private static final int SNOW_DAY = 0xFFE8EEF5;
    private static final int SNOW_NIGHT = 0xFF8EA3CF;
    private static final PixelPicture BOLT = new PixelPicture(Map.of('b', 0xFFFFE9A8),
            "...bb",
            "..bb.",
            ".bbbb",
            "...bb",
            "..bb.",
            ".bb..",
            "b....");

    private final long dayTime;
    private final String kind;
    private final int phase;
    private final int moonlight;
    private final Optional<Component> event;

    /**
     * @param kind the weather's kind, the last word of its text ({@link SkyFacts#kind})
     * @param moonlight the color of the moon's light this night
     * @param event the name of the night's event, where there is one
     */
    SkyScene(long dayTime, String kind, int phase, int moonlight, Optional<Component> event) {
        this.dayTime = dayTime;
        this.kind = kind;
        this.phase = phase;
        this.moonlight = moonlight;
        this.event = event;
    }

    static Light light(long dayTime) {
        long ticks = Math.floorMod(dayTime, SkyFacts.DAY);
        return ticks >= DAWN_FROM || ticks < DAY_FROM ? Light.DAWN : ticks < DUSK_FROM ? Light.DAY
                : ticks < NIGHT_FROM ? Light.DUSK : Light.NIGHT;
    }

    /**
     * How far along its way over the land the sun or the moon is, from 0 as it rises to 1 as it sets; less than 0
     * while it is under the land.
     */
    static double course(long dayTime, long rise, long set) {
        long whole = Math.floorMod(set - rise, SkyFacts.DAY);
        long since = Math.floorMod(dayTime - rise, SkyFacts.DAY);
        return since <= whole ? since / (double) whole : -1;
    }

    /** How high over the land it stands there, of {@code most} at the middle of its way. */
    static int lift(double course, int most) {
        return (int) Math.round(Math.sin(Math.PI * course) * most);
    }

    /** Draws the picture with its top left corner at {@code x}, {@code y}. */
    void draw(GuiGraphics graphics, Font font, int x, int y, int width, int height) {
        long millis = Util.getMillis();
        Light light = light(dayTime);
        boolean wet = !kind.equals("clear");
        int left = x + 1;
        int top = y + 1;
        int right = x + width - 1;
        int bottom = y + height - 1;
        int horizon = bottom - LAND;
        graphics.fill(left, top, right, bottom, sky(light, wet));
        if ((light == Light.DUSK || light == Light.DAWN) && !wet) {
            graphics.fill(left, horizon - 7, right, horizon - 3, GLOW_HIGH);
            graphics.fill(left, horizon - 3, right, bottom, GLOW_LOW);
        }
        if (light != Light.DAY && !wet) {
            stars(graphics, left, top, right, horizon - 2, light == Light.NIGHT ? 1 : 3, millis);
        }
        int low = horizon - SkyPictures.SIDE / 2;
        int way = right - left - 4 - SkyPictures.SIDE;
        double sun = course(dayTime, SUNRISE, SUNSET);
        if (sun >= 0) {
            (wet ? SkyPictures.VEILED_SUN : SkyPictures.SUN).draw(graphics, left + 2 + (int) Math.round(sun * way),
                    low - lift(sun, low - top - 2));
        }
        double moon = course(dayTime, MOONRISE, MOONSET);
        if (moon >= 0) {
            SkyPictures.moon(graphics, left + 2 + (int) Math.round(moon * way), low - lift(moon, low - top - 2), phase,
                    wet && event.isEmpty() ? SkyPictures.VEILED_MOONLIGHT : moonlight);
        }
        clouds(graphics, left, top, right, cloud(light, wet), wet ? 5 : 2, millis);
        if (kind.equals("rain") || kind.equals("thunder")) {
            falls(graphics, left, top, right, horizon, (right - left) / 3, 2, 28, false,
                    light == Light.NIGHT ? RAIN_NIGHT : RAIN_DAY, millis);
        } else if (kind.equals("snow")) {
            falls(graphics, left, top, right, horizon, (right - left) / 4, 1, 120, true, SNOW, millis);
        }
        land(graphics, left, right, bottom, light);
        if (kind.equals("thunder") && millis % BOLT_EVERY < BOLT_FOR) {
            BOLT.draw(graphics, left + (right - left) * 5 / 8, top + 7);
        }
        if (light == Light.NIGHT && event.isPresent()) {
            graphics.drawString(font, event.get(), left + 3, top + 2, moonlight, true);
        }
        graphics.fill(x, y, x + width, top, LINE);
        graphics.fill(x, bottom, x + width, y + height, LINE);
        graphics.fill(x, top, left, bottom, LINE);
        graphics.fill(right, top, x + width, bottom, LINE);
    }

    private int sky(Light light, boolean wet) {
        return switch (light) {
            case DAY -> kind.equals("thunder") ? DAY_STORM : wet ? DAY_WET : DAY_CLEAR;
            case NIGHT -> wet ? NIGHT_WET : NIGHT_CLEAR;
            case DUSK, DAWN -> wet ? EDGE_WET : EDGE_CLEAR;
        };
    }

    private int cloud(Light light, boolean wet) {
        if (light == Light.NIGHT) {
            return CLOUD_NIGHT;
        }
        return kind.equals("thunder") ? CLOUD_STORM : wet ? CLOUD_GRAY : light == Light.DAY ? CLOUD_DAY : CLOUD_EDGE;
    }

    /** A number that is the same for a place every time, as the look's own scatter of stars is. */
    private static int scatter(int index, int salt) {
        int number = index * 374761393 + salt * 668265263;
        number = (number ^ (number >>> 13)) * 1274126177;
        return (number ^ (number >>> 16)) & 0x7FFFFFFF;
    }

    private static void stars(GuiGraphics graphics, int left, int top, int right, int bottom, int every, long millis) {
        int count = (right - left) * (bottom - top) / 110;
        for (int star = 0; star < count; star += every) {
            // One in nine is out at a time, and the next one a moment later.
            if ((millis / 650 + star * 7L) % 9 == 0) {
                continue;
            }
            int starX = left + scatter(star, 1) % (right - left);
            int starY = top + scatter(star, 2) % (bottom - top);
            graphics.fill(starX, starY, starX + 1, starY + 1, star % 5 == 0 ? STAR_BRIGHT : STAR);
        }
    }

    private static void clouds(GuiGraphics graphics, int left, int top, int right, int color, int count, long millis) {
        int travel = right - left + CLOUD_ROOM;
        for (int cloud = 0; cloud < count; cloud++) {
            int[][] rows = cloud % 2 == 0 ? CLOUD : SMALL_CLOUD;
            int drift = (int) (millis / (900 + 260L * cloud) % travel);
            int cloudX = left - CLOUD_ROOM + Math.floorMod(scatter(cloud, 5) % travel + drift, travel);
            int cloudY = top + 2 + cloud * 5 % 9;
            for (int row = 0; row < rows.length; row++) {
                int from = Math.max(left, cloudX + rows[row][0]);
                int to = Math.min(right, cloudX + rows[row][0] + rows[row][1]);
                if (from < to) {
                    graphics.fill(from, cloudY + row, to, cloudY + row + 1, color);
                }
            }
        }
    }

    /** Rain or snow: {@code count} pieces, each {@code length} high, that fall a unit every {@code pace} ms. */
    private static void falls(GuiGraphics graphics, int left, int top, int right, int bottom, int count, int length,
            int pace, boolean sways, int color, long millis) {
        int high = bottom - top;
        for (int piece = 0; piece < count; piece++) {
            int pieceX = left + scatter(piece, 3) % (right - left - 1) + (sways ? (int) ((millis / 600 + piece) % 2) : 0);
            int pieceY = top + (int) ((scatter(piece, 4) + millis / pace) % high);
            graphics.fill(pieceX, pieceY, pieceX + 1, Math.min(bottom, pieceY + length), color);
        }
    }

    private void land(GuiGraphics graphics, int left, int right, int bottom, Light light) {
        int body = light == Light.DAY ? LAND_DAY : light == Light.NIGHT ? LAND_NIGHT : LAND_EDGE;
        int grass = kind.equals("snow") ? light == Light.DAY ? SNOW_DAY : SNOW_NIGHT
                : light == Light.DAY ? GRASS_DAY : light == Light.NIGHT ? GRASS_NIGHT : GRASS_EDGE;
        int from = left;
        while (from < right) {
            int high = LAND + HILLS[(from - left) % HILLS.length];
            int to = from + 1;
            while (to < right && LAND + HILLS[(to - left) % HILLS.length] == high) {
                to++;
            }
            graphics.fill(from, bottom - high, to, bottom - high + 1, grass);
            graphics.fill(from, bottom - high + 1, to, bottom, body);
            from = to;
        }
    }
}
