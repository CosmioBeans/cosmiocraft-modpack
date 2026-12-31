package io.github.cosmiobeans.cosmiocraft.advancement;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import net.minecraft.advancements.CriterionTrigger;
import net.minecraft.core.registries.Registries;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

/**
 * The mod's own advancement criterion triggers. Each stands for something no vanilla trigger sees, for the hidden
 * advancements that quests use as tasks.
 */
public final class Triggers {
    private static final DeferredRegister<CriterionTrigger<?>> TRIGGERS =
            DeferredRegister.create(Registries.TRIGGER_TYPE, CosmioCraft.MOD_ID);

    public static final DeferredHolder<CriterionTrigger<?>, EmotePlayedTrigger> EMOTE_PLAYED =
            TRIGGERS.register("emote_played", EmotePlayedTrigger::new);
    /** A chat message or speech over voice chat. */
    public static final DeferredHolder<CriterionTrigger<?>, SpokeTrigger> SPOKE =
            TRIGGERS.register("spoke", SpokeTrigger::new);
    /** A Simple Voice Chat group joined or created. */
    public static final DeferredHolder<CriterionTrigger<?>, PlainTrigger> VOICE_GROUP_JOINED =
            TRIGGERS.register("voice_group_joined", PlainTrigger::new);
    /** An Open Parties and Claims chunk claimed by the player. */
    public static final DeferredHolder<CriterionTrigger<?>, PlainTrigger> CHUNK_CLAIMED =
            TRIGGERS.register("chunk_claimed", PlainTrigger::new);
    /** An item's enchantments moved into a book at a grindstone. */
    public static final DeferredHolder<CriterionTrigger<?>, PlainTrigger> ENCHANTMENTS_MOVED =
            TRIGGERS.register("enchantments_moved", PlainTrigger::new);
    public static final DeferredHolder<CriterionTrigger<?>, LunarEventTrigger> LUNAR_EVENT_ENDED =
            TRIGGERS.register("lunar_event_ended", LunarEventTrigger::new);
    public static final DeferredHolder<CriterionTrigger<?>, LunarEventTrigger> ENCHANTED_DURING_LUNAR_EVENT =
            TRIGGERS.register("enchanted_during_lunar_event", LunarEventTrigger::new);

    private Triggers() {
    }

    public static void register(IEventBus modBus) {
        TRIGGERS.register(modBus);
    }
}
