package io.github.cosmiobeans.cosmiocraft.client.sky;

import net.irisshaders.iris.Iris;
import net.irisshaders.iris.pipeline.WorldRenderingPhase;
import net.irisshaders.iris.pipeline.WorldRenderingPipeline;

/**
 * Tells Iris (1.8) which part of the sky is being drawn. Iris names the parts as the game's own sky code reaches
 * them; a sky that another mod draws in the game's place never reaches them, so a shader pack can't tell its stars
 * from its sky. Only used where Iris is loaded, so a game without Iris never loads this class.
 */
final class ShaderStage {
    private ShaderStage() {
    }

    /** Draws this as the stars. */
    static void stars(Runnable draw) {
        WorldRenderingPipeline pipeline = Iris.getPipelineManager().getPipelineNullable();
        if (pipeline == null) {
            draw.run();
            return;
        }
        WorldRenderingPhase before = pipeline.getPhase();
        pipeline.setPhase(WorldRenderingPhase.STARS);
        try {
            draw.run();
        } finally {
            pipeline.setPhase(before);
        }
    }
}
