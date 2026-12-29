package io.github.cosmiobeans.cosmiocraft.gametest;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.network.ServerTickPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackFingerprint;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.pack.VeinminerDownloads;
import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import java.io.IOException;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.Queue;
import java.util.function.BooleanSupplier;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.protocol.PacketFlow;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ChunkMap;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;
import net.neoforged.neoforge.network.negotiation.NegotiableNetworkComponent;
import net.neoforged.neoforge.network.negotiation.NegotiationResult;
import net.neoforged.neoforge.network.negotiation.NetworkComponentNegotiator;

/**
 * GameTests run on a real server by {@code gradlew runGameTestServer}. They live in the gametest source set, so they
 * never ship in the jar. "empty" is the 1x1x1 structure in src/gametest/resources/data/cosmiocraft/structure.
 */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class CosmioCraftGameTests {
    private static final String RELEASE_A = PackFingerprint.ofRelease(List.of(new PackFingerprint.Entry("alpha", "a".repeat(128))));
    private static final String RELEASE_B = PackFingerprint.ofRelease(List.of(new PackFingerprint.Entry("alpha", "b".repeat(128))));
    private static final String CORE = PackFingerprint.ofCore("1.21.1", "21.1.267", "0.1.0");

    private CosmioCraftGameTests() {
    }

    @GameTest(template = "empty")
    public static void modLoadsOnTheServer(GameTestHelper helper) {
        helper.assertTrue(ModList.get().isLoaded(CosmioCraft.MOD_ID), "the mod is not loaded");
        helper.succeed();
    }

    private static NegotiationResult negotiate(String server, String client) {
        return NetworkComponentNegotiator.negotiate(List.of(pack(server)), List.of(pack(client)));
    }

    private static NegotiableNetworkComponent pack(String version) {
        return new NegotiableNetworkComponent(PackPayload.TYPE.id(), version, Optional.of(PacketFlow.CLIENTBOUND), false);
    }

    /** NeoForge's own negotiation, with this mod's injection: the rules docs/session-files.md describes. */
    @GameTest(template = "empty")
    public static void packChannelRules(GameTestHelper helper) {
        helper.assertTrue(negotiate(RELEASE_A, RELEASE_A).success(), "the same release fingerprint is refused");
        helper.assertFalse(negotiate(RELEASE_A, RELEASE_B).success(), "different release fingerprints are accepted");
        helper.assertTrue(negotiate(RELEASE_A, CORE).success(), "a release and a core fingerprint are refused");
        helper.assertTrue(negotiate(CORE, RELEASE_A).success(), "a core and a release fingerprint are refused");
        helper.assertFalse(negotiate(CORE, PackFingerprint.ofCore("1.21.1", "21.1.268", "0.1.0")).success(),
                "different core fingerprints are accepted");
        helper.assertFalse(negotiate(RELEASE_A, "r2-0123456789abcdef").success(), "an unknown format is accepted");
        NegotiationResult missing = NetworkComponentNegotiator.negotiate(List.of(pack(RELEASE_A)), List.of());
        helper.assertFalse(missing.success(), "a game without the mod is accepted");
        helper.succeed();
    }

    /** Other channels keep NeoForge's rules: the injection only looks at cosmiocraft:pack. */
    @GameTest(template = "empty")
    public static void otherChannelsUnchanged(GameTestHelper helper) {
        ResourceLocation id = ResourceLocation.fromNamespaceAndPath("other", "channel");
        NegotiationResult result = NetworkComponentNegotiator.negotiate(
                List.of(new NegotiableNetworkComponent(id, RELEASE_A, Optional.empty(), false)),
                List.of(new NegotiableNetworkComponent(id, CORE, Optional.empty(), false)));
        helper.assertFalse(result.success(), "another channel's versions were not compared");
        helper.succeed();
    }

    /** Both payloads carry a compound tag, so fields can be added later without a new channel version. */
    @GameTest(template = "empty")
    public static void payloadsSurviveTheWire(GameTestHelper helper) {
        ByteBuf buffer = Unpooled.buffer();
        try {
            PackPayload.CODEC.encode(buffer, PackPayload.of(Optional.of("1.2.2"), RELEASE_A, 24460));
            PackPayload pack = PackPayload.CODEC.decode(buffer);
            helper.assertTrue(pack.pack().equals(Optional.of("1.2.2")), "pack version " + pack.pack());
            helper.assertTrue(pack.fingerprint().equals(RELEASE_A), "fingerprint " + pack.fingerprint());
            helper.assertTrue(pack.voicePort() == 24460, "voice port " + pack.voicePort());
            buffer.clear();
            PackPayload.CODEC.encode(buffer, PackPayload.of(Optional.empty(), CORE, -1));
            PackPayload empty = PackPayload.CODEC.decode(buffer);
            helper.assertTrue(empty.pack().isEmpty() && empty.voicePort() == -1, "empty pack payload");
            buffer.clear();
            ServerTickPayload.CODEC.encode(buffer, ServerTickPayload.of(12.5, 48.25));
            ServerTickPayload tick = ServerTickPayload.CODEC.decode(buffer);
            helper.assertTrue(Math.abs(tick.averageMs() - 12.5) < 1e-6 && Math.abs(tick.worstMs() - 48.25) < 1e-6,
                    "tick " + tick.averageMs() + " " + tick.worstMs());
            helper.assertTrue(tick.restartInSeconds().isEmpty() && tick.backupInSeconds().isEmpty(),
                    "a tick message without a schedule names one");
            buffer.clear();
            ServerTickPayload.CODEC.encode(buffer,
                    ServerTickPayload.of(12.5, 48.25, OptionalLong.of(7200), OptionalLong.empty()));
            ServerTickPayload planned = ServerTickPayload.CODEC.decode(buffer);
            helper.assertTrue(planned.restartInSeconds().equals(OptionalLong.of(7200)) && planned.backupInSeconds().isEmpty()
                    && Math.abs(planned.averageMs() - 12.5) < 1e-6, "tick with a restart " + planned.data());
        } finally {
            buffer.release();
        }
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void serverTickReport(GameTestHelper helper) {
        helper.runAfterDelay(20, () -> {
            ServerTickPayload payload = Networking.tickPayload(helper.getLevel().getServer());
            helper.assertTrue(payload.averageMs() > 0, "no average tick time");
            helper.assertTrue(payload.worstMs() >= payload.averageMs(), "worst tick below the average");
            // The GameTest server has no server tools: nobody tells of a restart or a backup.
            helper.assertTrue(payload.restartInSeconds().isEmpty() && payload.backupInSeconds().isEmpty(),
                    "a schedule nobody told of");
            helper.succeed();
        });
    }

    /** The GameTest server has no release data, so its fingerprint is the core one. */
    @GameTest(template = "empty")
    public static void identityWithoutReleaseData(GameTestHelper helper) {
        PackIdentity identity = CosmioCraft.identity();
        helper.assertTrue(identity.fingerprintKind() == PackFingerprint.Kind.CORE, "fingerprint " + identity.fingerprint());
        helper.assertTrue(identity.version().isEmpty(), "a pack version without release data");
        helper.succeed();
    }

    /**
     * Veinminer's downloaded update jars are removed with their folder; a folder that holds anything else stays, with
     * that file, and so does a folder named like a jar (VeinminerDownloads).
     */
    @GameTest(template = "empty")
    public static void veinminerDownloadsRemoved(GameTestHelper helper) {
        try {
            Path config = Files.createTempDirectory("cosmiocraft-veinminer");
            helper.assertTrue(VeinminerDownloads.remove(config) == 0, "nothing to remove without the folder");

            Path update = Files.createDirectories(config.resolve("Veinminer").resolve("update"));
            Files.writeString(config.resolve("Veinminer").resolve("settings.json"), "{}");
            Files.writeString(update.resolve("veinminer-neoforge-2.15.0.jar"), "jar");
            Files.writeString(update.resolve("veinminer-client-2.15.0.JAR"), "jar");
            helper.assertTrue(VeinminerDownloads.remove(config) == 2, "both jars removed");
            helper.assertTrue(!Files.exists(update), "the empty folder is removed");
            helper.assertTrue(Files.exists(config.resolve("Veinminer").resolve("settings.json")), "Veinminer's settings stay");

            Files.createDirectories(update.resolve("kept.jar"));
            Files.writeString(update.resolve("notes.txt"), "kept");
            Files.writeString(update.resolve("veinminer-neoforge-2.15.0.jar"), "jar");
            helper.assertTrue(VeinminerDownloads.remove(config) == 1, "the jar removed");
            helper.assertTrue(Files.exists(update.resolve("notes.txt")), "another file stays");
            helper.assertTrue(Files.isDirectory(update.resolve("kept.jar")), "a folder stays, whatever its name");

            Files.delete(update.resolve("notes.txt"));
            Files.delete(update.resolve("kept.jar"));
            Files.delete(update);
            Files.delete(config.resolve("Veinminer").resolve("settings.json"));
            Files.delete(config.resolve("Veinminer"));
            Files.delete(config);
        } catch (IOException e) {
            helper.fail("the test's folder: " + e);
            return;
        }
        helper.succeed();
    }

    /**
     * An unfinished chunk that goes back into the queue of chunks to unload waits for the next tick, also when the tick
     * has no time limit, as while a world closes (ChunkMapUnloadMixin). Without that, this tick would never end; the
     * stand-in here gives up after 1000 rounds, so the test fails instead.
     */
    @GameTest(template = "empty")
    public static void unfinishedChunkWaitsForTheNextTick(GameTestHelper helper) throws ReflectiveOperationException {
        ChunkMap chunks = helper.getLevel().getChunkSource().chunkMap;
        Field field = ChunkMap.class.getDeclaredField("unloadQueue");
        field.setAccessible(true);
        @SuppressWarnings("unchecked")
        Queue<Runnable> queue = (Queue<Runnable>) field.get(chunks);
        Method tick = ChunkMap.class.getDeclaredMethod("tick", BooleanSupplier.class);
        tick.setAccessible(true);
        int[] rounds = {0};
        Runnable unfinished = new Runnable() {
            @Override
            public void run() {
                if (++rounds[0] < 1000) {
                    queue.add(this);
                }
            }
        };
        queue.add(unfinished);
        try {
            BooleanSupplier noLimit = () -> true;
            tick.invoke(chunks, noLimit);
            helper.assertTrue(rounds[0] == 1, "an unfinished chunk was taken " + rounds[0] + " times in one tick");
            tick.invoke(chunks, noLimit);
            helper.assertTrue(rounds[0] == 2, "an unfinished chunk was not taken up in the next tick");
        } finally {
            queue.remove(unfinished);
        }
        helper.succeed();
    }
}
