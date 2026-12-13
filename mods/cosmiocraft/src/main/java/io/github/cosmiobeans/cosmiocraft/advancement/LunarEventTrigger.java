package io.github.cosmiobeans.cosmiocraft.advancement;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.Optional;
import net.minecraft.advancements.critereon.ContextAwarePredicate;
import net.minecraft.advancements.critereon.EntityPredicate;
import net.minecraft.advancements.critereon.SimpleCriterionTrigger;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;

/**
 * A criterion trigger about an Enhanced Celestials lunar event, such as a Blood Moon; its {@code lunar_event}
 * condition names the event's id. {@link Triggers} registers it twice: {@code cosmiocraft:lunar_event_ended} (the
 * event ended while the player was in its dimension, alive) and {@code cosmiocraft:enchanted_during_lunar_event} (the
 * player enchanted an item at an enchanting table while the event was up). Without Enhanced Celestials neither fires
 * (see {@link io.github.cosmiobeans.cosmiocraft.integration.LunarEvents}).
 */
public final class LunarEventTrigger extends SimpleCriterionTrigger<LunarEventTrigger.TriggerInstance> {
    @Override
    public Codec<TriggerInstance> codec() {
        return TriggerInstance.CODEC;
    }

    public void trigger(ServerPlayer player, ResourceLocation lunarEvent) {
        trigger(player, instance -> instance.matches(lunarEvent));
    }

    public record TriggerInstance(Optional<ContextAwarePredicate> player, Optional<ResourceLocation> lunarEvent)
            implements SimpleCriterionTrigger.SimpleInstance {
        public static final Codec<TriggerInstance> CODEC = RecordCodecBuilder.create(instance -> instance.group(
                EntityPredicate.ADVANCEMENT_CODEC.optionalFieldOf("player").forGetter(TriggerInstance::player),
                ResourceLocation.CODEC.optionalFieldOf("lunar_event").forGetter(TriggerInstance::lunarEvent))
                .apply(instance, TriggerInstance::new));

        public boolean matches(ResourceLocation event) {
            return lunarEvent.map(event::equals).orElse(true);
        }
    }
}
