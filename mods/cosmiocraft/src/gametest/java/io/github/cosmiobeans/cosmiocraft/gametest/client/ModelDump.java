package io.github.cosmiobeans.cosmiocraft.gametest.client;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.TreeMap;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.block.model.BakedQuad;
import net.minecraft.client.resources.model.BakedModel;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.util.RandomSource;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import org.slf4j.Logger;

/**
 * Development only: what every item and block of the pack looks like, as text, for the dev steps' {@code models} step.
 * One line per model with its faces' number and a hash of their pictures, directions and tints, so two runs can be
 * compared: one with a mod or a setting that changes how models load, and one without.
 */
final class ModelDump {
    private static final Logger LOGGER = LogUtils.getLogger();

    private ModelDump() {
    }

    static void write(Minecraft minecraft, Path file) {
        BakedModel missing = minecraft.getModelManager().getMissingModel();
        TreeMap<String, String> lines = new TreeMap<>();
        int without = 0;
        for (Item item : BuiltInRegistries.ITEM) {
            BakedModel model = minecraft.getItemRenderer().getItemModelShaper().getItemModel(item);
            without += model == null || model == missing ? 1 : 0;
            lines.put("item " + BuiltInRegistries.ITEM.getKey(item), look(model, missing, null));
        }
        for (Block block : BuiltInRegistries.BLOCK) {
            for (BlockState state : block.getStateDefinition().getPossibleStates()) {
                BakedModel model = minecraft.getBlockRenderer().getBlockModelShaper().getBlockModel(state);
                without += model == missing ? 1 : 0;
                lines.put("block " + state, look(model, missing, state));
            }
        }
        try (Writer out = Files.newBufferedWriter(file)) {
            for (var line : lines.entrySet()) {
                out.write(line.getKey() + " = " + line.getValue() + "\n");
            }
        } catch (IOException e) {
            LOGGER.error("DevSteps: can't write {}", file, e);
            return;
        }
        LOGGER.info("DevSteps: models: {} written, {} without a model", lines.size(), without);
    }

    private static String look(BakedModel model, BakedModel missing, BlockState state) {
        if (model == null || model == missing) {
            return "missing";
        }
        List<String> faces = new ArrayList<>();
        try {
            for (int side = 0; side <= Direction.values().length; side++) {
                Direction direction = side == 0 ? null : Direction.values()[side - 1];
                for (BakedQuad quad : model.getQuads(state, direction, RandomSource.create(42))) {
                    faces.add(quad.getSprite().contents().name() + " " + quad.getDirection() + " " + quad.getTintIndex());
                }
            }
        } catch (RuntimeException e) {
            return "fails: " + e.getClass().getSimpleName();
        }
        // The order in which a model gives its faces can change from one start to the next; the picture doesn't.
        Collections.sort(faces);
        return String.format(Locale.ROOT, "%d faces %08x%s", faces.size(), faces.hashCode(),
                model.isCustomRenderer() ? " custom" : "");
    }
}
