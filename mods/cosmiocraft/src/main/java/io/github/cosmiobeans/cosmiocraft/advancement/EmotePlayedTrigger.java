package io.github.cosmiobeans.cosmiocraft.advancement;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.Optional;
import net.minecraft.advancements.critereon.ContextAwarePredicate;
import net.minecraft.advancements.critereon.EntityPredicate;
import net.minecraft.advancements.critereon.MinMaxBounds;
import net.minecraft.advancements.critereon.SimpleCriterionTrigger;
import net.minecraft.server.level.ServerPlayer;

/**
 * The criterion trigger {@code cosmiocraft:emote_played}: a player played an emote. Its {@code players_nearby}
 * condition bounds how many other players (spectators excepted) were within {@link #RADIUS} blocks in the same
 * dimension at that moment. Emotecraft reports the emotes, through {@link
 * io.github.cosmiobeans.cosmiocraft.integration.Emotes}; without it the trigger never fires.
 */
public final class EmotePlayedTrigger extends SimpleCriterionTrigger<EmotePlayedTrigger.TriggerInstance> {
    public static final double RADIUS = 16.0;

    @Override
    public Codec<TriggerInstance> codec() {
        return TriggerInstance.CODEC;
    }

    public void trigger(ServerPlayer player, int playersNearby) {
        trigger(player, instance -> instance.matches(playersNearby));
    }

    public record TriggerInstance(Optional<ContextAwarePredicate> player, MinMaxBounds.Ints playersNearby)
            implements SimpleCriterionTrigger.SimpleInstance {
        public static final Codec<TriggerInstance> CODEC = RecordCodecBuilder.create(instance -> instance.group(
                EntityPredicate.ADVANCEMENT_CODEC.optionalFieldOf("player").forGetter(TriggerInstance::player),
                MinMaxBounds.Ints.CODEC.optionalFieldOf("players_nearby", MinMaxBounds.Ints.ANY)
                        .forGetter(TriggerInstance::playersNearby))
                .apply(instance, TriggerInstance::new));

        public boolean matches(int nearby) {
            return playersNearby.matches(nearby);
        }
    }
}
