package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import io.github.cosmiobeans.cosmiocraft.client.sky.PlanetShaders;
import net.irisshaders.iris.pipeline.IrisRenderingPipeline;
import net.irisshaders.iris.shaderpack.ShaderPack;
import net.irisshaders.iris.shaderpack.materialmap.NamespacedId;
import net.irisshaders.iris.shaderpack.programs.ProgramSet;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/** Iris (1.8) asks the shader pack for the programs of a world here; {@link PlanetShaders} answers for the planets. */
@Pseudo
@Mixin(targets = "net.irisshaders.iris.Iris", remap = false)
abstract class IrisMixin {
    @WrapOperation(method = "createPipeline", require = 0, at = @At(value = "INVOKE",
            target = "Lnet/irisshaders/iris/shaderpack/ShaderPack;getProgramSet(Lnet/irisshaders/iris/shaderpack/materialmap/NamespacedId;)Lnet/irisshaders/iris/shaderpack/programs/ProgramSet;"))
    private static ProgramSet cosmiocraft$planetPrograms(ShaderPack pack, NamespacedId world,
            Operation<ProgramSet> original) {
        return PlanetShaders.programs(pack, world, original.call(pack, world));
    }

    @WrapOperation(method = "createPipeline", require = 0, at = @At(value = "NEW",
            target = "(Lnet/irisshaders/iris/shaderpack/programs/ProgramSet;)Lnet/irisshaders/iris/pipeline/IrisRenderingPipeline;"))
    private static IrisRenderingPipeline cosmiocraft$draw(ProgramSet programs,
            Operation<IrisRenderingPipeline> original) {
        return PlanetShaders.draw(programs, original::call);
    }
}
