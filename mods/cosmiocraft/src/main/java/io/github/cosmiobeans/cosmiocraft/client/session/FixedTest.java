package io.github.cosmiobeans.cosmiocraft.client.session;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import io.github.cosmiobeans.cosmiocraft.session.FrameHistogram;
import io.github.cosmiobeans.cosmiocraft.session.SessionData;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.concurrent.TimeUnit;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import org.slf4j.Logger;

/**
 * The app's fixed test: the same minute on every computer. The view turns around the player three times at the height
 * of the horizon, with no limit on the frame rate and without vertical sync, so two results from the same place can be
 * compared. It waits until the game has the focus and no screen is open, stops as soon as the player moves, attacks,
 * uses something or is hurt, and puts the two settings back in every case. Render thread only.
 */
final class FixedTest {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int SECONDS = 60;
    /** The game loads much of what the view shows in its first seconds, so these aren't counted. */
    private static final int WARM_UP_SECONDS = 5;
    private static final double SECONDS_PER_TURN = 20;
    private static final int WAIT_SECONDS = 120;
    /** The frame rate setting's highest value: no limit. */
    private static final int NO_LIMIT = 260;

    enum State { WAITING, RUNNING, DONE, STOPPED }

    private final Minecraft minecraft;
    private final SessionData data;
    private final FrameHistogram frames = new FrameHistogram();
    private final long askedNanos = System.nanoTime();
    private State state = State.WAITING;
    private long startNanos;
    private float startYaw;
    private int oldLimit;
    private boolean oldVsync;
    private SessionData.TestResult result;

    FixedTest(Minecraft minecraft, SessionData data) {
        this.minecraft = minecraft;
        this.data = data;
    }

    State state() {
        return state;
    }

    /** Seconds run so far. */
    int seconds() {
        return state == State.RUNNING ? (int) ((System.nanoTime() - startNanos) / 1_000_000_000L) : 0;
    }

    /** null until it is done. */
    SessionData.TestResult result() {
        return result;
    }

    boolean over() {
        return state == State.DONE || state == State.STOPPED;
    }

    /** A frame starts. {@code ready}: a world shows, the window has the focus and no screen is open. */
    void frame(long now, long lastFrameNanos, boolean ready) {
        LocalPlayer player = minecraft.player;
        if (state == State.WAITING) {
            if (ready && player != null) {
                start(now, player);
            } else if (now - askedNanos > TimeUnit.SECONDS.toNanos(WAIT_SECONDS)) {
                state = State.STOPPED;
            }
            return;
        }
        if (state != State.RUNNING) {
            return;
        }
        if (!ready || player == null || player.hurtTime > 0 || playerActs()) {
            stop();
            return;
        }
        double seconds = (now - startNanos) / 1e9;
        if (seconds > WARM_UP_SECONDS) {
            frames.record(now - lastFrameNanos);
        }
        if (seconds >= SECONDS) {
            finish(player);
            return;
        }
        float yaw = startYaw + (float) (seconds / SECONDS_PER_TURN * 360);
        player.setYRot(yaw);
        player.yRotO = yaw;
        player.setXRot(0);
        player.xRotO = 0;
        minecraft.gui.setOverlayMessage(
                Component.translatable("cosmiocraft.test.running", SECONDS - (int) seconds), false);
    }

    /** The test ends without a result: the player acted or left the world, the app stopped asking, or the game closes. */
    void stop() {
        if (state == State.RUNNING) {
            restore();
            minecraft.gui.setOverlayMessage(Component.translatable("cosmiocraft.test.stopped"), false);
        }
        if (!over()) {
            state = State.STOPPED;
        }
    }

    private void start(long now, LocalPlayer player) {
        Options options = minecraft.options;
        oldLimit = options.framerateLimit().get();
        oldVsync = options.enableVsync().get();
        options.framerateLimit().set(NO_LIMIT);
        options.enableVsync().set(false);
        startNanos = now;
        startYaw = player.getYRot();
        state = State.RUNNING;
        LOGGER.info("CosmioCraft: fixed test started");
    }

    private void finish(LocalPlayer player) {
        restore();
        result = new SessionData.TestResult(ZonedDateTime.now(), SECONDS - WARM_UP_SECONDS, frames,
                player.level().dimension().location().toString(), player.getBlockX(), player.getBlockY(), player.getBlockZ(),
                minecraft.options.renderDistance().get(), minecraft.getWindow().getWidth(), minecraft.getWindow().getHeight(),
                Extras.shadersOn());
        data.tests.add(result);
        state = State.DONE;
        minecraft.gui.setOverlayMessage(Component.translatable("cosmiocraft.test.done", Math.round(frames.averageFps())), false);
        LOGGER.info("CosmioCraft: fixed test done, {} FPS on average", Math.round(frames.averageFps()));
    }

    private void restore() {
        minecraft.options.framerateLimit().set(oldLimit);
        minecraft.options.enableVsync().set(oldVsync);
    }

    private boolean playerActs() {
        Options options = minecraft.options;
        for (KeyMapping key : List.of(options.keyUp, options.keyDown, options.keyLeft, options.keyRight, options.keyJump,
                options.keyShift, options.keyAttack, options.keyUse)) {
            if (key.isDown()) {
                return true;
            }
        }
        return false;
    }
}
