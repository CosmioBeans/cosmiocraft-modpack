package io.github.cosmiobeans.cosmiocraft.advancement;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import net.minecraft.advancements.CriterionTrigger;
import net.minecraft.core.registries.Registries;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

/** The mod's own advancement criterion triggers. */
public final class Triggers {
    private static final DeferredRegister<CriterionTrigger<?>> TRIGGERS =
            DeferredRegister.create(Registries.TRIGGER_TYPE, CosmioCraft.MOD_ID);

    public static final DeferredHolder<CriterionTrigger<?>, EmotePlayedTrigger> EMOTE_PLAYED =
            TRIGGERS.register("emote_played", EmotePlayedTrigger::new);

    private Triggers() {
    }

    public static void register(IEventBus modBus) {
        TRIGGERS.register(modBus);
    }
}
