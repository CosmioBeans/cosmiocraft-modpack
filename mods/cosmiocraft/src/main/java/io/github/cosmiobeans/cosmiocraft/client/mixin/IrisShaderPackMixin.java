package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.google.common.collect.ImmutableList;
import io.github.cosmiobeans.cosmiocraft.client.sky.PlanetShaders;
import java.nio.file.Path;
import java.util.Map;
import java.util.function.Function;
import net.irisshaders.iris.shaderpack.ShaderPack;
import net.irisshaders.iris.shaderpack.include.AbsolutePackPath;
import net.irisshaders.iris.shaderpack.properties.ShaderProperties;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Notes how Iris (1.8) read a shader pack, so {@link PlanetShaders} can read it again for a planet. */
@Pseudo
@Mixin(targets = "net.irisshaders.iris.shaderpack.ShaderPack", remap = false)
abstract class IrisShaderPackMixin implements PlanetShaders.Opened {
    @Shadow
    @Final
    private Function<AbsolutePackPath, String> sourceProvider;
    @Shadow
    @Final
    private ShaderProperties shaderProperties;

    @Inject(method = "<init>(Ljava/nio/file/Path;Ljava/util/Map;Lcom/google/common/collect/ImmutableList;Z)V",
            at = @At("TAIL"), require = 0)
    private void cosmiocraft$read(Path root, Map<String, String> settings, ImmutableList<?> defines, boolean zip,
            CallbackInfo info) {
        PlanetShaders.read((ShaderPack) (Object) this, root, settings, zip);
    }

    @Override
    public Function<AbsolutePackPath, String> cosmiocraft$sources() {
        return sourceProvider;
    }

    @Override
    public ShaderProperties cosmiocraft$properties() {
        return shaderProperties;
    }
}
