package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import javax.annotation.Nullable;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.SpawnEggItem;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import org.slf4j.Logger;

/**
 * What a page shows beside its name: an item, a mob that turns on its feet, an effect's sign or a key. Some mobs of
 * other mods can't be made or drawn outside of their world; such a one is tried once and then left out for the rest of
 * the game.
 */
final class GuidePicture {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** A mob turns once around in this time. */
    private static final float TURN_MILLIS = 14_000;
    /** A little from above, as the game's pictures of blocks are. */
    private static final float FROM_ABOVE = 0.22F;
    private static final Set<EntityType<?>> FAILED = new HashSet<>();

    private final GuidePage page;
    private final ItemStack item;
    @Nullable
    private LivingEntity mob;
    private final long since = Util.getMillis();

    GuidePicture(GuidePage page) {
        this.page = page;
        item = item(page.picture());
        mob = page.picture().startsWith(GuidePage.MOB) ? mob(page.picture().substring(GuidePage.MOB.length())) : null;
    }

    boolean isEmpty() {
        return page.kind() != GuidePage.Kind.KEY && mob == null && item.isEmpty() && effect(page.picture()).isEmpty();
    }

    static ItemStack item(String id) {
        ResourceLocation name = id.startsWith(GuidePage.MOB) || id.startsWith(GuidePage.EFFECT) ? null : ResourceLocation.tryParse(id);
        return id.isEmpty() || name == null ? ItemStack.EMPTY
                : BuiltInRegistries.ITEM.getOptional(name).map(ItemStack::new).orElse(ItemStack.EMPTY);
    }

    /** The item that stands for a page in a list: its own, a mob's egg, or a book. */
    static ItemStack sign(GuidePage page, GuideBook book) {
        ItemStack own = item(page.picture());
        if (!own.isEmpty()) {
            return own;
        }
        if (page.picture().startsWith(GuidePage.MOB)) {
            String id = page.picture().substring(GuidePage.MOB.length());
            SpawnEggItem egg = BuiltInRegistries.ENTITY_TYPE.getOptional(ResourceLocation.parse(id)).map(SpawnEggItem::byId).orElse(null);
            if (egg != null) {
                return new ItemStack(egg);
            }
            return book.facts(id).drops().stream().findFirst().map(GuidePicture::item).orElse(ItemStack.EMPTY);
        }
        return switch (page.kind()) {
            case NOTE, MOD, MANUAL, QUEST, SCENE -> new ItemStack(Items.BOOK);
            default -> ItemStack.EMPTY;
        };
    }

    static Optional<TextureAtlasSprite> effect(String picture) {
        if (!picture.startsWith(GuidePage.EFFECT)) {
            return Optional.empty();
        }
        return BuiltInRegistries.MOB_EFFECT.getHolder(ResourceLocation.parse(picture.substring(GuidePage.EFFECT.length())))
                .map(effect -> Minecraft.getInstance().getMobEffectTextures().get(effect));
    }

    @Nullable
    private static LivingEntity mob(String id) {
        Minecraft minecraft = Minecraft.getInstance();
        EntityType<?> type = BuiltInRegistries.ENTITY_TYPE.getOptional(ResourceLocation.parse(id)).orElse(null);
        if (type == null || minecraft.level == null || FAILED.contains(type)) {
            return null;
        }
        try {
            if (!(type.create(minecraft.level) instanceof LivingEntity living)) {
                return null;
            }
            living.setYRot(0);
            living.setXRot(0);
            living.yBodyRot = living.yBodyRotO = living.yHeadRot = living.yHeadRotO = 0;
            return living;
        } catch (RuntimeException | LinkageError e) {
            failed(type, e);
            return null;
        }
    }

    private static void failed(EntityType<?> type, Throwable why) {
        FAILED.add(type);
        LOGGER.info("CosmioCraft: the Guide has no picture of {}: {}", EntityType.getKey(type), why.toString());
    }

    /** Draws it in the middle of a place. */
    void draw(GuiGraphics graphics, Font font, GuideBook book, int x, int y, int width, int height) {
        if (page.kind() == GuidePage.Kind.KEY) {
            key(graphics, font, book.keyName(page.id()), x, y, width, height);
        } else if (mob != null) {
            mob(graphics, x, y, width, height);
        } else if (!item.isEmpty()) {
            int times = Math.max(1, height * 7 / 8 / 16);
            PoseStack pose = graphics.pose();
            pose.pushPose();
            pose.translate(x + (width - 16 * times) / 2F, y + (height - 16 * times) / 2F, 0);
            pose.scale(times, times, times);
            // The game draws an item well above its ground; so much larger, it would come before the descriptions.
            pose.translate(0, 0, -134);
            graphics.renderItem(item, 0, 0);
            pose.popPose();
        } else {
            effect(page.picture()).ifPresent(sign -> {
                int size = 18 * Math.max(1, height * 2 / 3 / 18);
                graphics.blit(x + (width - size) / 2, y + (height - size) / 2, 0, size, size, sign);
            });
        }
    }

    private void mob(GuiGraphics graphics, int x, int y, int width, int height) {
        LivingEntity entity = mob;
        long age = Util.getMillis() - since;
        entity.tickCount = (int) (age / 50);
        float wide = Math.max(0.35F, entity.getBbWidth());
        float high = Math.max(0.35F, entity.getBbHeight());
        // The box that the game knows of a mob leaves out wings, tails and long legs.
        float scale = Math.min(height * 0.78F / high, width * 0.52F / wide);
        Quaternionf pose = new Quaternionf().rotateZ((float) Math.PI).rotateX(FROM_ABOVE)
                .rotateY((float) Math.PI + 0.6F + age / TURN_MILLIS * 2 * (float) Math.PI);
        PoseStack stack = graphics.pose();
        stack.pushPose();
        try {
            // A little below the middle: wings and ears stand out above the box more often than anything below it.
            InventoryScreen.renderEntityInInventory(graphics, x + width / 2F, y + height * 0.57F, scale,
                    new Vector3f(0, high / 2, 0), pose, null, entity);
        } catch (RuntimeException | LinkageError e) {
            failed(entity.getType(), e);
            mob = null;
        } finally {
            stack.popPose();
        }
    }

    private static void key(GuiGraphics graphics, Font font, String name, int x, int y, int width, int height) {
        int times = font.width(name) * 3 + 36 <= width ? 3 : font.width(name) * 2 + 28 <= width ? 2 : 1;
        int wide = Math.clamp(font.width(name) * times + 12 * times, 18 * times, width);
        int high = 17 * times + 6;
        int left = x + (width - wide) / 2;
        int top = y + (height - high) / 2;
        GuideLook.key(graphics, left, top, wide, high, 7);
        PoseStack pose = graphics.pose();
        pose.pushPose();
        pose.translate(left + (wide - font.width(name) * times + times) / 2F, top + (high - 6 - 7 * times) / 2F, 0);
        pose.scale(times, times, 1);
        graphics.drawString(font, name, 0, 0, GuideLook.TITLE, false);
        pose.popPose();
    }
}
