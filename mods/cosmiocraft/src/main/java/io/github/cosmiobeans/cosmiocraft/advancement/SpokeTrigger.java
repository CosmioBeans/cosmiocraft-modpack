package io.github.cosmiobeans.cosmiocraft.advancement;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.Optional;
import net.minecraft.advancements.critereon.ContextAwarePredicate;
import net.minecraft.advancements.critereon.EntityPredicate;
import net.minecraft.advancements.critereon.SimpleCriterionTrigger;
import net.minecraft.server.level.ServerPlayer;

/**
 * The criterion trigger {@code cosmiocraft:spoke}: a player sent a chat message or spoke over Simple Voice Chat (see
 * {@link io.github.cosmiobeans.cosmiocraft.integration.Speaking}). Its {@code shares_waypoint} condition, when given,
 * requires that the message did or did not share a Xaero's Minimap waypoint; voice never does.
 */
public final class SpokeTrigger extends SimpleCriterionTrigger<SpokeTrigger.TriggerInstance> {
    @Override
    public Codec<TriggerInstance> codec() {
        return TriggerInstance.CODEC;
    }

    public void trigger(ServerPlayer player, boolean sharesWaypoint) {
        trigger(player, instance -> instance.matches(sharesWaypoint));
    }

    public record TriggerInstance(Optional<ContextAwarePredicate> player, Optional<Boolean> sharesWaypoint)
            implements SimpleCriterionTrigger.SimpleInstance {
        public static final Codec<TriggerInstance> CODEC = RecordCodecBuilder.create(instance -> instance.group(
                EntityPredicate.ADVANCEMENT_CODEC.optionalFieldOf("player").forGetter(TriggerInstance::player),
                Codec.BOOL.optionalFieldOf("shares_waypoint").forGetter(TriggerInstance::sharesWaypoint))
                .apply(instance, TriggerInstance::new));

        public boolean matches(boolean shared) {
            return sharesWaypoint.map(wanted -> wanted == shared).orElse(true);
        }
    }
}
