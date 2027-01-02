package io.github.cosmiobeans.cosmiocraft.gametest.client;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.guide.GuideProbe;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import io.github.cosmiobeans.cosmiocraft.client.mixin.MusicManagerAccessor;
import io.github.cosmiobeans.cosmiocraft.client.mixin.SoundEngineAccessor;
import io.github.cosmiobeans.cosmiocraft.client.mixin.SoundManagerAccessor;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicPlayer;
import io.github.cosmiobeans.cosmiocraft.client.players.PlayerPings;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionRecorder;
import java.io.IOException;
import java.net.InetAddress;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;
import net.minecraft.client.server.IntegratedServer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload;
import io.github.cosmiobeans.cosmiocraft.refusal.RefusalFacts;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Consumer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.Level;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.Music;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobCategory;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.network.protocol.PacketFlow;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.Difficulty;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.LevelSettings;
import net.minecraft.world.level.WorldDataConfiguration;
import net.minecraft.world.level.levelgen.WorldOptions;
import net.minecraft.world.level.levelgen.presets.WorldPresets;
import net.neoforged.neoforge.client.ClientHooks;
import net.neoforged.neoforge.client.gui.IConfigScreenFactory;
import net.neoforged.neoforge.client.gui.ModMismatchDisconnectedScreen;
import net.neoforged.neoforge.network.negotiation.NegotiableNetworkComponent;
import net.neoforged.neoforge.network.negotiation.NegotiationResult;
import net.neoforged.neoforge.network.negotiation.NetworkComponentNegotiator;
import net.minecraft.Util;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.events.ContainerEventHandler;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.GenericMessageScreen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.inventory.ClickType;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.ServerList;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.InputEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;
import org.lwjgl.glfw.GLFWNativeWin32;
import org.lwjgl.system.windows.User32;
import org.slf4j.Logger;

/**
 * Development only (the gametest source set never ships): plays a list of steps in a development game, so a run can be
 * checked without anyone at the keyboard. It does nothing unless the game folder (run/client, run/pack-client) has
 * {@code cosmiocraft-dev-steps.txt}, one step per line:
 * <pre>
 * server CosmioCraft 127.0.0.1:25592   adds or updates that entry of the server list (done at start)
 * title 5                              waits for the title screen, then 5 s
 * world 25                             waits until a world shows, then 25 s
 * screen RefusalScreen 2               waits for a screen of that class name, then 2 s
 * wait 3                               waits 3 s
 * press menu.singleplayer             presses the button whose text has that translation key
 * shown                                only as the first step: the game's window shows, as any game's does, and
 *                                      takes the keyboard and the pointer when it has the focus. Without this
 *                                      step the window is hidden for as long as the game runs and the game never
 *                                      takes the pointer: the steps play in the background of whoever works at
 *                                      the computer, and the game closes when they are done
 * focus                                asks for the window to have the focus (only after "shown")
 * focused                              only after "shown": from here on, the game takes its window to have the
 *                                      focus, so frames are counted and the fixed test runs behind other windows.
 *                                      A hidden game's window never counts as active, so it counts no frames
 * screenshot title                     saves screenshots/title.png
 * loadshots load 4                     only as the first step: while the game's first loading screen shows, saves
 *                                      screenshots/load-1.png, load-2.png and so on, one every 4 s
 * language es_mx                       switches the game's language, and waits until it has read its files again
 * reload                               reloads the game's resources, as F3+T does
 * refusal 1.2.3 r1-0123456789abcdef    shows the screen a refused join shows: NeoForge's own negotiation of
 *                                      cosmiocraft:pack between that fingerprint and this game's, and the
 *                                      server's entry with that pack version ("-" for none)
 * singleplayer Test                    opens that world, made first if needed (creative, peaceful)
 * join 127.0.0.1:25590                 joins that server (the local test server, which runs in offline mode)
 * listen 25592                         lets the open singleplayer world take players on 127.0.0.1:25592, without
 *                                      sign-in checks and without announcing it on the network
 * disconnect                           leaves the world, as the pause menu does
 * window 1280 720                      sets the window's size (not fullscreen)
 * guiscale 3                           sets the GUI scale (0 is Auto)
 * hud off                              hides everything drawn over the world, as F1 does ("on" shows it), for pictures
 * hudmap name                          measures what each part of the HUD draws in one frame and logs the parts and
 *                                      every two that draw in one place, for tools/check-hud.py (HudMeter)
 * windowmap skip somemod:block         leaves that block (or somemod:* for all of a mod's) out of the run below
 * windowmap only somemod:block         keeps the run below to the blocks named so, in that order
 * windowmap blocks                     sets every kind of block that can have a window in front of the player, opens
 *                                      it and logs how light the window is, for tools/check-windows.py (WindowMeter)
 * windowmap screen inventory           logs the same for the screen that is open, under that name
 * fov 70                               sets the field of view, in degrees
 * shaders BSL_v10.1.9.zip              switches Iris to that shader pack ("off" for none); Iris has to be installed
 * command time set night               runs a command as the player (no slash)
 * chat hello :smile:                   sends a chat message
 * type :smile: hi                      opens the chat line with that text typed, unsent
 * text Team One                        types that text into the open screen's text field: the one that has the
 *                                      focus, or its first one
 * inventory                            opens the player's inventory
 * use                                  right-clicks, with the main hand, the block the crosshair points at (waits
 *                                      until it points at one)
 * use 0 0 2                            right-clicks, with the main hand, the top of the block at that offset from the
 *                                      player's block, wherever the crosshair points
 * slot 29                              shift-clicks that slot of the open container screen
 * button 0                             presses that button of the open container screen (an enchanting table's
 *                                      first offer, a stonecutter's first recipe)
 * close                                closes the open screen
 * key c down                           presses that key (a letter, a digit, one of ; , . [ \, "delete", "alt", "ctrl",
 *                                      "shift", "f5", "f6", "f7", "tab", "enter", "up", "down" or "escape") with Windows' own
 *                                      message to the game's window,
 *                                      so everything that reads the keyboard sees it, with or without the focus;
 *                                      "up" lets go.
 *                                      Windows only
 * mouse 12                             moves the mouse over that slot of the open container screen, the same way
 * mouse 0.5 0.95                       moves it to that part of the window's width and height
 * click                                presses and lets go the left mouse button where the mouse is
 * wheel -2                             turns the mouse wheel by that many notches where the mouse is, down when
 *                                      negative
 * player Alex 30 0 -20                 has a player of that name without a game join the open singleplayer world, that
 *                                      far from the real one; a dimension after the numbers puts them there
 * ping 0 1 8                           pings the place that far from the player as the pause menu's list of players
 *                                      does for one who is there, and logs whether the server takes pings
 * keystate                             logs whether text is being typed, the zoom key and voice chat's two keys
 * held                                 logs the key bindings that count as held down now, to see which of two
 *                                      bindings on one key a press reaches
 * binding key.use down                 sets that key binding as held, whatever key or button it is on ("up" lets
 *                                      go): a held right mouse button charges a trident
 * slots                                logs the items in the open container screen, by slot
 * quiver                               logs whether Supplementaries' quiver shows its choice
 * frames 30 still                      measures every frame for 30 s and logs the frame rate, frame times, garbage
 *                                      collection, memory and the built-in server's tick time as "still"
 * frames begin travel                  starts measuring frames as "travel" while the next steps play, until
 * frames end                           this logs them
 * music                                logs the sound file of the music that plays now
 * music next                           ends that song and starts the next one for this place at once, without the
 *                                      game's pause between songs, and logs the music chosen
 * modconfig cosmiocraft                opens that mod's settings screen, the one behind Config in the mod list
 * memory                               runs a full garbage collection and logs the memory still in use (what the
 *                                      game needs, as against what the collector has let it take)
 * freeze sleep 800                     holds the render thread for 800 ms: asleep (sleep), at work (busy), or in full
 *                                      garbage collections, one after another (gc)
 * freeze input 45000                   holds it for 45 s inside a key press, as a shader pack built from its screen
 *                                      does: the game then counts its window as stuck. Windows only
 * widgets                              logs the open screen's buttons and texts: place, size, class and text
 * keys                                 logs every key binding: its name, key, modifier and where it works
 * census 128                           logs how many mobs of each kind are within 128 blocks of the player, by
 *                                      category (open singleplayer world only)
 * guide                                opens the Guide over the screen that is open
 * guide time                           logs how long each window took to draw, as the processor sees it, in the
 *                                      frames since the last "guide time"; the first one starts it
 * guide ready                          waits until the Guide of this world has read every item and mob
 * guide MOB minecraft:cow              opens the Guide at that page, by its kind and id
 * guide dump                           writes all of the Guide's pages to guide-pages.json
 * guide ask questions.txt              asks every line of that file, and logs the first pages and the time
 * guide mobs                           opens the page of every mob for three frames; the log names those that have
 *                                      no picture
 * models base                          writes what every item and block looks like to models-base.txt, one line each,
 *                                      to compare two runs
 * more                                 waits for cosmiocraft-dev-more.txt in the game folder, plays its steps, deletes
 *                                      it and waits for the next one, so a running game takes new steps
 * quit                                 closes the game
 * </pre>
 * A title, world, screen, press or use step that hasn't happened after 3 minutes closes the game (windowmap has as
 * long as it needs). While steps play, the game doesn't pause when its window loses the focus, so a run goes on
 * behind other windows.
 */
@Mod(value = CosmioCraft.MOD_ID, dist = Dist.CLIENT)
public final class DevSteps {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String FILE = "cosmiocraft-dev-steps.txt";
    private static final String MORE = "cosmiocraft-dev-more.txt";
    private static final long GIVE_UP_NANOS = 180_000_000_000L;
    /** The master volume of a hidden game: its music still plays, for the steps that ask about it, and is not heard. */
    private static final double HIDDEN_VOLUME = 0.02;
    /** How long a hidden game waits for more steps before it closes: nobody sees it to close it. */
    private static final long HIDDEN_MORE_NANOS = 600_000_000_000L;
    /** Hides a window where it is, without a wait for the thread the window belongs to. */
    private static final int HIDE = User32.SWP_HIDEWINDOW | User32.SWP_NOMOVE | User32.SWP_NOSIZE | User32.SWP_NOZORDER
            | User32.SWP_NOACTIVATE | User32.SWP_ASYNCWINDOWPOS;
    private final List<String[]> steps = new ArrayList<>();
    private int next;
    private long stepStarted;
    private long readyAt;
    private FrameMeter frameMeter;
    private HudMeter hudMeter;
    private WindowMeter windowMeter;
    private final Set<String> windowSkip = new HashSet<>();
    private List<String> guideMobs;
    private final List<String> windowOnly = new ArrayList<>();
    private boolean focused;
    /** Whether the game's window shows (the first step "shown"); as it comes, the steps play in a hidden one. */
    private boolean shown;
    /** Whether this game is a hidden one, for the meters that would move the pointer. */
    private static volatile boolean hiddenGame;
    /** Set once a hidden game no longer hears from its window about the focus. */
    private boolean pointerGuarded;
    private boolean quieted;
    /** Where the last mouse step put the mouse, as Windows writes it: y in the high half, x in the low one. */
    private long mouseAt;

    public DevSteps() {
        Path file = FMLPaths.GAMEDIR.get().resolve(FILE);
        if (!Files.isRegularFile(file)) {
            return;
        }
        try {
            steps.addAll(read(file));
        } catch (IOException e) {
            LOGGER.error("DevSteps: can't read {}", file, e);
            return;
        }
        LOGGER.info("DevSteps: {} steps", steps.size());
        if (steps.isEmpty()) {
            return;
        }
        if (steps.get(0)[0].equals("shown")) {
            steps.remove(0);
            shown = true;
        } else {
            hiddenGame = true;
            keepHidden();
        }
        if (!steps.isEmpty() && steps.get(0)[0].equals("loadshots")) {
            String[] step = steps.remove(0);
            loadShots(step[1], (long) (Double.parseDouble(step[2]) * 1000));
        }
        frameMeter = new FrameMeter();
        NeoForge.EVENT_BUS.addListener(this::onTick);
    }

    /** True in a game whose window is hidden: it may not move the pointer or take it. */
    static boolean hidden() {
        return hiddenGame;
    }

    /**
     * A hidden game never has the pointer. The game takes the pointer ({@code MouseHandler.grabMouse}) only while it
     * holds its window to be active, and GLFW then confines the pointer to the window's place. Windows confines it
     * for every desktop of the session at once, so a game on a desktop nobody sees held the pointer of whoever
     * worked at the computer in a rectangle. So the game is told for good that its window is not active: what GLFW
     * says of the focus no longer reaches it, every tick says so again, and a pointer taken before the first tick
     * is given back. scripts/testclient.ps1 watches from outside that this holds.
     */
    private void guardPointer(Minecraft minecraft) {
        if (!pointerGuarded) {
            pointerGuarded = true;
            GLFW.glfwSetWindowFocusCallback(minecraft.getWindow().getWindow(), (window, has) -> {
            });
            LOGGER.info("DevSteps: a hidden game never takes the pointer: its window counts as not active");
        }
        minecraft.setWindowActive(false);
        if (minecraft.mouseHandler.isMouseGrabbed()) {
            minecraft.mouseHandler.releaseMouse();
        }
    }

    /**
     * Keeps the game's window hidden while it runs. A hidden window is not on the screen and gets no click, and
     * the game draws all the same: pictures and measurements read what the game drew, not the screen. The
     * mods load on other threads while the game's own thread is busy, so the window is asked to hide without a wait
     * for that thread, and again whenever something shows it. The window is on the screen from the game's start
     * until this runs; scripts/testclient.ps1 hides it from outside for that time.
     */
    private static void keepHidden() {
        if (Util.getPlatform() != Util.OS.WINDOWS) {
            return;
        }
        Thread thread = new Thread(() -> {
            try {
                while (true) {
                    Minecraft minecraft = Minecraft.getInstance();
                    if (minecraft != null && minecraft.getWindow() != null) {
                        long window = GLFWNativeWin32.glfwGetWin32Window(minecraft.getWindow().getWindow());
                        if (window != 0 && User32.IsWindowVisible(window)) {
                            User32.SetWindowPos(window, 0, 0, 0, 0, 0, HIDE);
                        }
                    }
                    Thread.sleep(40);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "DevSteps hidden window");
        thread.setDaemon(true);
        thread.start();
        LOGGER.info("DevSteps: the game's window stays hidden; the first step \"shown\" shows it");
    }

    /**
     * Pictures of the game's first loading screen. The game sends mods no ticks until its mods have loaded, so a
     * thread of its own asks the game for each picture; it ends with the loading screen, or after five minutes.
     */
    private static void loadShots(String name, long everyMillis) {
        Thread thread = new Thread(() -> {
            long end = System.nanoTime() + 300_000_000_000L;
            int shots = 0;
            try {
                while (System.nanoTime() < end) {
                    Thread.sleep(everyMillis);
                    Minecraft minecraft = Minecraft.getInstance();
                    if (minecraft == null) {
                        continue;
                    }
                    if (minecraft.getOverlay() == null) {
                        if (shots > 0) {
                            return;
                        }
                        continue;
                    }
                    String file = name + "-" + ++shots + ".png";
                    minecraft.execute(() -> Screenshot.grab(minecraft.gameDirectory, file,
                            minecraft.getMainRenderTarget(), message -> LOGGER.info("DevSteps: {}", message.getString())));
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "DevSteps load shots");
        thread.setDaemon(true);
        thread.start();
    }

    private static List<String[]> read(Path file) throws IOException {
        List<String[]> result = new ArrayList<>();
        for (String line : Files.readAllLines(file, StandardCharsets.UTF_8)) {
            String trimmed = line.strip();
            if (!trimmed.isEmpty() && !trimmed.startsWith("#")) {
                String[] step = trimmed.split("\\s+");
                if (step[0].equals("server") && step.length == 3) {
                    addServer(step[1], step[2]);
                } else {
                    result.add(step);
                }
            }
        }
        return result;
    }

    /** Puts the steps of {@link #MORE} before the one that waits for it; that one then waits for the next file. */
    private void more() {
        Path file = FMLPaths.GAMEDIR.get().resolve(MORE);
        if (!Files.isRegularFile(file)) {
            return;
        }
        try {
            steps.addAll(next, read(file));
            Files.delete(file);
            stepStarted = 0;
        } catch (IOException e) {
            LOGGER.error("DevSteps: can't read {}", file, e);
        }
    }

    /** The step "guide". */
    private boolean guide(String[] step) {
        String what = step.length > 1 ? step[1] : "";
        switch (what) {
            case "" -> GuideProbe.open();
            case "ready" -> {
                return GuideProbe.ready();
            }
            case "time" -> GuideProbe.time(LOGGER);
            case "dump" -> GuideProbe.dump(FMLPaths.GAMEDIR.get().resolve("guide-pages.json"), LOGGER);
            case "ask" -> GuideProbe.ask(FMLPaths.GAMEDIR.get().resolve(step[2]), LOGGER);
            case "mobs" -> {
                if (guideMobs == null) {
                    guideMobs = new ArrayList<>(GuideProbe.mobs());
                    guideMobs.replaceAll(id -> id + " 3");
                }
                if (guideMobs.isEmpty()) {
                    guideMobs = null;
                    return true;
                }
                // Each one stays for three ticks, so that it is drawn.
                String[] last = guideMobs.remove(guideMobs.size() - 1).split(" ");
                if (last[1].equals("3")) {
                    GuideProbe.open("MOB", last[0]);
                }
                if (!last[1].equals("1")) {
                    guideMobs.add(last[0] + " " + (Integer.parseInt(last[1]) - 1));
                }
                return false;
            }
            default -> {
                String id = rest(step).substring(what.length() + 1);
                if (!GuideProbe.open(what, id)) {
                    LOGGER.error("DevSteps: the Guide has no page {} {}", what, id);
                }
            }
        }
        return true;
    }

    private static void widgets(Minecraft minecraft) {
        if (minecraft.screen == null) {
            LOGGER.info("DevSteps: widgets: no screen is open");
            return;
        }
        for (GuiEventListener child : minecraft.screen.children()) {
            if (child instanceof AbstractWidget widget) {
                LOGGER.info("DevSteps: widgets: {},{} {}x{} {} \"{}\"{}", widget.getX(), widget.getY(), widget.getWidth(),
                        widget.getHeight(), widget.getClass().getName(), widget.getMessage().getString(),
                        widget.visible ? "" : " (not shown)");
            }
        }
    }

    private static void addServer(String name, String address) {
        ServerList list = new ServerList(Minecraft.getInstance());
        list.load();
        for (int i = 0; i < list.size(); i++) {
            if (list.get(i).name.equals(name)) {
                list.get(i).ip = address;
                list.save();
                return;
            }
        }
        list.add(new ServerData(name, address, ServerData.Type.OTHER), false);
        list.save();
    }

    /**
     * Works on the current step once a tick: waits for what the step waits for and for its seconds, does what it
     * does, and goes on to the next step.
     */
    private void onTick(ClientTickEvent.Post event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (!shown) {
            guardPointer(minecraft);
        }
        if (next >= steps.size()) {
            if (!shown && minecraft.isRunning()) {
                // Nobody sees a hidden game to close it.
                LOGGER.info("DevSteps: the steps are done; the hidden game closes");
                minecraft.stop();
            }
            return;
        }
        if (!shown && !quieted) {
            // Only for this run, like the pause below: a game nobody sees is not heard either.
            quieted = true;
            minecraft.options.getSoundSourceOptionInstance(SoundSource.MASTER).set(HIDDEN_VOLUME);
        }
        if (!shown && Util.getPlatform() != Util.OS.WINDOWS
                && GLFW.glfwGetWindowAttrib(minecraft.getWindow().getWindow(), GLFW.GLFW_VISIBLE) == GLFW.GLFW_TRUE) {
            GLFW.glfwHideWindow(minecraft.getWindow().getWindow());
        }
        // Only for this run: the options file keeps its own value.
        minecraft.options.pauseOnLostFocus = false;
        if (focused && shown) {
            minecraft.setWindowActive(true);
        }
        long now = System.nanoTime();
        if (stepStarted == 0) {
            stepStarted = now;
            readyAt = 0;
        }
        String[] step = steps.get(next);
        String name = step[0];
        boolean done = switch (name) {
            case "title" -> waitFor(minecraft.screen instanceof TitleScreen && minecraft.getOverlay() == null, seconds(step), now);
            case "world" -> {
                SessionRecorder recorder = SessionRecorder.get();
                yield waitFor(recorder != null && recorder.joined(), seconds(step), now);
            }
            case "screen" -> waitFor(minecraft.screen != null && minecraft.screen.getClass().getSimpleName().equals(step[1]),
                    step.length > 2 ? Double.parseDouble(step[2]) : 0, now);
            case "wait" -> waitFor(true, seconds(step), now);
            case "press" -> press(minecraft.screen, step[1]);
            case "focused" -> {
                if (shown) {
                    focused = true;
                } else {
                    LOGGER.info("DevSteps: a hidden game's window never counts as active; the first step \"shown\" shows it");
                }
                yield true;
            }
            case "focus" -> {
                if (shown) {
                    GLFW.glfwFocusWindow(minecraft.getWindow().getWindow());
                } else {
                    LOGGER.info("DevSteps: a hidden window takes no focus; the first step \"shown\" shows it");
                }
                yield true;
            }
            case "frames" -> switch (step[1]) {
                case "begin" -> {
                    frameMeter.begin(step[2]);
                    yield true;
                }
                case "end" -> {
                    frameMeter.end(minecraft);
                    yield true;
                }
                default -> frameMeter.measure(minecraft, step[2], Integer.parseInt(step[1]), now);
            };
            case "music" -> {
                // The music for this place as the game's music player asks for it, mods' answers included.
                if (step.length > 1 && step[1].equals("next")) {
                    minecraft.getMusicManager().stopPlaying();
                    Music next = ClientHooks.selectMusic(minecraft.getSituationalMusic(), null);
                    if (next != null) {
                        minecraft.getMusicManager().startPlaying(next);
                    }
                    LOGGER.info("DevSteps: music next: {}", next == null ? "none" : next.getEvent().value().getLocation());
                } else {
                    // The music player's own song: NeoForge's word on it is only as new as that player's last tick,
                    // and the player rests while the game is paused.
                    SoundInstance song = ((MusicManagerAccessor) minecraft.getMusicManager()).cosmiocraft$currentMusic();
                    MusicPlayer.Playing row = MusicPlayer.playing();
                    LOGGER.info("DevSteps: music plays {}; the pause menu's row is {} \"{}\"",
                            song == null || song.getSound() == null ? "nothing" : song.getSound().getLocation(), row.now(),
                            row.song().map(named -> named.title() + " / " + named.artist()).orElse(""));
                    // Each channel of music, asked beside the game: a paused one neither plays nor is stopped.
                    SoundManagerAccessor sounds = (SoundManagerAccessor) minecraft.getSoundManager();
                    Map<SoundInstance, ChannelAccess.ChannelHandle> channels =
                            ((SoundEngineAccessor) sounds.cosmiocraft$soundEngine()).cosmiocraft$channels();
                    LOGGER.info("DevSteps: music: {} sounds held; {}", channels.size(), minecraft.getSoundManager().getDebugString());
                    channels.forEach((sound, channel) -> {
                        Object file = sound.getSound() == null ? sound.getLocation() : sound.getSound().getLocation();
                        String kind = sound.getSource() == SoundSource.MUSIC ? "music" : "other";
                        if (channel.isStopped()) {
                            LOGGER.info("DevSteps: {} channel {}: given back", kind, file);
                        } else {
                            channel.execute(asked -> LOGGER.info("DevSteps: {} channel {}: {}", kind, file,
                                    asked.playing() ? "plays" : asked.stopped() ? "stopped" : "waits"));
                        }
                    });
                }
                yield true;
            }
            case "modconfig" -> {
                Screen parent = minecraft.screen;
                Optional<Screen> settings = ModList.get().getModContainerById(step[1]).flatMap(container -> container
                        .getCustomExtension(IConfigScreenFactory.class).map(factory -> factory.createScreen(container, parent)));
                LOGGER.info("DevSteps: modconfig {}: {}", step[1],
                        settings.map(screen -> screen.getClass().getSimpleName()).orElse("no settings screen"));
                settings.ifPresent(minecraft::setScreen);
                yield true;
            }
            case "memory" -> {
                System.gc();
                Runtime runtime = Runtime.getRuntime();
                LOGGER.info("DevSteps: memory after a full collection: {} of {} MB",
                        (runtime.totalMemory() - runtime.freeMemory()) >> 20, runtime.maxMemory() >> 20);
                yield true;
            }
            case "freeze" -> {
                if (step[1].equals("input")) {
                    freezeInput(minecraft, Long.parseLong(step[2]));
                } else {
                    freeze(step[1], Long.parseLong(step[2]));
                }
                yield true;
            }
            case "keys" -> {
                // One line a key, which the pack's tools/check-keys.py reads: what it is bound to now, where it
                // works, and what its mod binds it to.
                for (KeyMapping mapping : minecraft.options.keyMappings) {
                    LOGGER.info("DevSteps: key {} {} {} {} default {} {} category {}", mapping.getName(),
                            mapping.saveString(), mapping.getKeyModifier(), mapping.getKeyConflictContext(),
                            mapping.getDefaultKey().getName(), mapping.getDefaultKeyModifier(),
                            mapping.getCategory());
                }
                yield true;
            }
            case "more" -> {
                more();
                yield false;
            }
            case "language" -> {
                // As the game's own list of languages does it: chosen, then everything is read again.
                if (!step[1].equals(minecraft.options.languageCode)) {
                    minecraft.options.languageCode = step[1];
                    minecraft.getLanguageManager().setSelected(step[1]);
                    minecraft.reloadResourcePacks();
                    yield false;
                }
                yield minecraft.getOverlay() == null;
            }
            case "reload" -> {
                minecraft.reloadResourcePacks();
                yield true;
            }
            case "screenshot" -> {
                Screenshot.grab(minecraft.gameDirectory, step[1] + ".png", minecraft.getMainRenderTarget(),
                        message -> LOGGER.info("DevSteps: {}", message.getString()));
                yield true;
            }
            case "refusal" -> {
                refusal(minecraft, step[1], step[2]);
                yield true;
            }
            case "join" -> {
                ConnectScreen.startConnecting(new TitleScreen(), minecraft, ServerAddress.parseString(step[1]),
                        new ServerData("DevSteps", step[1], ServerData.Type.OTHER), false, null);
                yield true;
            }
            case "singleplayer" -> {
                singleplayer(minecraft, step[1]);
                yield true;
            }
            case "listen" -> {
                listen(minecraft, Integer.parseInt(step[1]));
                yield true;
            }
            case "disconnect" -> {
                disconnect(minecraft);
                yield true;
            }
            case "window" -> {
                if (minecraft.getWindow().isFullscreen()) {
                    minecraft.getWindow().toggleFullScreen();
                }
                GLFW.glfwSetWindowSize(minecraft.getWindow().getWindow(), Integer.parseInt(step[1]), Integer.parseInt(step[2]));
                yield true;
            }
            case "guiscale" -> {
                minecraft.options.guiScale().set(Integer.parseInt(step[1]));
                minecraft.resizeDisplay();
                yield true;
            }
            case "hud" -> {
                minecraft.options.hideGui = step[1].equals("off");
                yield true;
            }
            case "hudmap" -> {
                // One frame is measured; the step ends once it is.
                if (hudMeter == null) {
                    hudMeter = new HudMeter(step[1]);
                    yield false;
                }
                if (!hudMeter.done()) {
                    yield false;
                }
                hudMeter = null;
                yield true;
            }
            case "windowmap" -> {
                // "skip" and "only" note a block for the run; the other two measure, over many ticks.
                if (step[1].equals("skip")) {
                    windowSkip.add(step[2]);
                    yield true;
                }
                if (step[1].equals("only")) {
                    windowOnly.add(step[2]);
                    yield true;
                }
                if (windowMeter == null) {
                    windowMeter = step[1].equals("blocks")
                            ? WindowMeter.blocks(Set.copyOf(windowSkip), List.copyOf(windowOnly))
                            : WindowMeter.screen(step[2]);
                }
                if (!windowMeter.tick()) {
                    yield false;
                }
                windowMeter = null;
                yield true;
            }
            case "fov" -> {
                minecraft.options.fov().set(Integer.parseInt(step[1]));
                yield true;
            }
            case "shaders" -> {
                shaders(rest(step));
                yield true;
            }
            case "command", "chat" -> {
                if (minecraft.player == null) {
                    yield false;
                }
                String text = rest(step);
                if (name.equals("command")) {
                    minecraft.player.connection.sendCommand(text);
                } else {
                    minecraft.player.connection.sendChat(text);
                }
                yield true;
            }
            case "type" -> {
                if (minecraft.player == null) {
                    yield false;
                }
                minecraft.setScreen(new ChatScreen(rest(step)));
                yield true;
            }
            case "inventory" -> {
                if (minecraft.player == null) {
                    yield false;
                }
                minecraft.setScreen(new InventoryScreen(minecraft.player));
                yield true;
            }
            case "text" -> {
                // Into the open screen's text field that has the focus, or its first one, letter by letter as the
                // keyboard gives them.
                if (minecraft.screen == null) {
                    yield false;
                }
                if (!(minecraft.screen.getFocused() instanceof EditBox)) {
                    for (GuiEventListener child : minecraft.screen.children()) {
                        if (child instanceof EditBox field) {
                            minecraft.screen.setFocused(field);
                            break;
                        }
                    }
                }
                for (char letter : rest(step).toCharArray()) {
                    minecraft.screen.charTyped(letter, 0);
                }
                yield true;
            }
            case "close" -> {
                minecraft.setScreen(null);
                yield true;
            }
            case "message" -> {
                // The game's screen of one line, as it shows while it saves a world, with these words.
                minecraft.setScreen(new GenericMessageScreen(
                        Component.literal(String.join(" ", Arrays.copyOfRange(step, 1, step.length)))));
                yield true;
            }
            case "key" -> {
                key(minecraft, step[1], step[2].equals("down"));
                yield true;
            }
            case "mouse" -> {
                double x;
                double y;
                if (step.length > 2) {
                    x = Double.parseDouble(step[1]) * minecraft.getWindow().getScreenWidth();
                    y = Double.parseDouble(step[2]) * minecraft.getWindow().getScreenHeight();
                } else if (minecraft.screen instanceof AbstractContainerScreen<?> screen) {
                    Slot slot = screen.getMenu().getSlot(Integer.parseInt(step[1]));
                    double scale = minecraft.getWindow().getGuiScale();
                    x = (screen.getGuiLeft() + slot.x + 8) * scale;
                    y = (screen.getGuiTop() + slot.y + 8) * scale;
                } else {
                    yield false;
                }
                mouseAt = (long) y << 16 | (long) x;
                post(minecraft, User32.WM_MOUSEMOVE, 0, mouseAt);
                yield true;
            }
            case "click" -> {
                // "click right" is the other button and "click middle" the wheel's; the first number says which button
                // is held, as Windows does.
                String button = step.length > 1 ? step[1] : "left";
                int down = switch (button) {
                    case "right" -> User32.WM_RBUTTONDOWN;
                    case "middle" -> User32.WM_MBUTTONDOWN;
                    default -> User32.WM_LBUTTONDOWN;
                };
                int up = switch (button) {
                    case "right" -> User32.WM_RBUTTONUP;
                    case "middle" -> User32.WM_MBUTTONUP;
                    default -> User32.WM_LBUTTONUP;
                };
                post(minecraft, down, button.equals("right") ? 2 : button.equals("middle") ? 16 : 1, mouseAt);
                post(minecraft, up, 0, mouseAt);
                yield true;
            }
            case "wheel" -> {
                post(minecraft, User32.WM_MOUSEWHEEL, (long) Integer.parseInt(step[1]) * 120 << 16, mouseAt);
                yield true;
            }
            case "ping" -> {
                if (minecraft.player == null) {
                    yield false;
                }
                Vec3 at = minecraft.player.position().add(Double.parseDouble(step[1]), Double.parseDouble(step[2]),
                        Double.parseDouble(step[3]));
                boolean there = PlayerPings.there();
                boolean sent = there && PlayerPings.ping(UUID.randomUUID(),
                        new PlayersPayload.Place(minecraft.player.level().dimension(), at));
                LOGGER.info("DevSteps: ping: the server takes pings: {}, sent: {}", there, sent);
                yield true;
            }
            case "player" -> {
                player(minecraft, step);
                yield true;
            }
            case "keystate" -> {
                keyState(minecraft);
                yield true;
            }
            case "held" -> {
                List<String> held = new ArrayList<>();
                for (KeyMapping mapping : minecraft.options.keyMappings) {
                    if (mapping.isDown()) {
                        held.add(mapping.getName());
                    }
                }
                LOGGER.info("DevSteps: held {} {}", minecraft.screen == null ? "no screen"
                        : minecraft.screen.getClass().getSimpleName(), held);
                yield true;
            }
            case "binding" -> {
                for (KeyMapping mapping : minecraft.options.keyMappings) {
                    if (mapping.getName().equals(step[1])) {
                        mapping.setDown(step[2].equals("down"));
                    }
                }
                yield true;
            }
            case "quiver" -> {
                try {
                    Object hud = Class.forName("net.mehvahdjukaar.supplementaries.client.hud.SelectableContainerItemHud")
                            .getMethod("getInstance").invoke(null);
                    LOGGER.info("DevSteps: quiver shows {}", hud.getClass().getMethod("isActive").invoke(hud));
                } catch (ReflectiveOperationException e) {
                    LOGGER.error("DevSteps: can't ask for the quiver", e);
                }
                yield true;
            }
            case "slots" -> {
                if (!(minecraft.screen instanceof AbstractContainerScreen<?> screen)) {
                    yield false;
                }
                Map<Integer, String> items = new TreeMap<>();
                for (Slot slot : screen.getMenu().slots) {
                    if (slot.hasItem()) {
                        items.put(slot.index, slot.getItem().toString());
                    }
                }
                LOGGER.info("DevSteps: slots {} {}", screen.getClass().getSimpleName(), items);
                yield true;
            }
            case "use" -> {
                if (minecraft.player == null || minecraft.gameMode == null) {
                    yield false;
                }
                BlockHitResult hit;
                if (step.length == 4) {
                    BlockPos pos = minecraft.player.blockPosition().offset(Integer.parseInt(step[1]),
                            Integer.parseInt(step[2]), Integer.parseInt(step[3]));
                    hit = new BlockHitResult(Vec3.atCenterOf(pos), Direction.UP, pos, false);
                } else {
                    // The crosshair's target is worked out each tick only while the game runs; a teleport just
                    // before may not have reached it yet.
                    minecraft.gameRenderer.pick(1.0F);
                    if (!(minecraft.hitResult instanceof BlockHitResult picked)
                            || picked.getType() != HitResult.Type.BLOCK) {
                        yield false;
                    }
                    hit = picked;
                }
                minecraft.gameMode.useItemOn(minecraft.player, InteractionHand.MAIN_HAND, hit);
                yield true;
            }
            case "slot", "button" -> {
                if (minecraft.player == null || minecraft.gameMode == null
                        || !(minecraft.screen instanceof AbstractContainerScreen<?> screen)) {
                    yield false;
                }
                int containerId = screen.getMenu().containerId;
                int number = Integer.parseInt(step[1]);
                if (name.equals("slot")) {
                    minecraft.gameMode.handleInventoryMouseClick(containerId, number, 0, ClickType.QUICK_MOVE,
                            minecraft.player);
                } else {
                    minecraft.gameMode.handleInventoryButtonClick(containerId, number);
                }
                yield true;
            }
            case "widgets" -> {
                widgets(minecraft);
                yield true;
            }
            case "census" -> {
                census(minecraft, step.length > 1 ? Integer.parseInt(step[1]) : 128);
                yield true;
            }
            case "guide" -> {
                yield guide(step);
            }
            case "models" -> {
                ModelDump.write(minecraft, FMLPaths.GAMEDIR.get().resolve("models-" + step[1] + ".txt"));
                yield true;
            }
            case "quit" -> {
                minecraft.stop();
                yield true;
            }
            default -> {
                LOGGER.error("DevSteps: unknown step {}", name);
                yield true;
            }
        };
        if (done) {
            LOGGER.info("DevSteps: done: {}", String.join(" ", step));
            next++;
            stepStarted = 0;
        } else if (!name.equals("wait") && !name.equals("more") && !name.equals("windowmap")
                && now - stepStarted > GIVE_UP_NANOS) {
            LOGGER.error("DevSteps: gave up on: {}; closing the game", String.join(" ", step));
            next = steps.size();
            minecraft.stop();
        } else if (name.equals("more") && !shown && stepStarted != 0 && now - stepStarted > HIDDEN_MORE_NANOS) {
            // It is 0 when more steps have just come: the next tick starts the count for the first of them.
            LOGGER.info("DevSteps: no more steps came; the hidden game closes");
            next = steps.size();
            minecraft.stop();
        }
    }

    private static void key(Minecraft minecraft, String name, boolean down) {
        int glfwKey;
        int windowsKey;
        switch (name) {
            case "delete" -> {
                glfwKey = GLFW.GLFW_KEY_DELETE;
                windowsKey = User32.VK_DELETE;
            }
            case "alt" -> {
                glfwKey = GLFW.GLFW_KEY_LEFT_ALT;
                windowsKey = User32.VK_MENU;
            }
            case "escape" -> {
                glfwKey = GLFW.GLFW_KEY_ESCAPE;
                windowsKey = User32.VK_ESCAPE;
            }
            case "ctrl" -> {
                glfwKey = GLFW.GLFW_KEY_LEFT_CONTROL;
                windowsKey = User32.VK_CONTROL;
            }
            case "shift" -> {
                glfwKey = GLFW.GLFW_KEY_LEFT_SHIFT;
                windowsKey = User32.VK_SHIFT;
            }
            case "f5" -> {
                glfwKey = GLFW.GLFW_KEY_F5;
                windowsKey = User32.VK_F5;
            }
            case "f6" -> {
                glfwKey = GLFW.GLFW_KEY_F6;
                windowsKey = User32.VK_F6;
            }
            case "f7" -> {
                glfwKey = GLFW.GLFW_KEY_F7;
                windowsKey = User32.VK_F7;
            }
            case "tab" -> {
                glfwKey = GLFW.GLFW_KEY_TAB;
                windowsKey = User32.VK_TAB;
            }
            case "enter" -> {
                glfwKey = GLFW.GLFW_KEY_ENTER;
                windowsKey = User32.VK_RETURN;
            }
            case "up" -> {
                glfwKey = GLFW.GLFW_KEY_UP;
                windowsKey = User32.VK_UP;
            }
            case "down" -> {
                glfwKey = GLFW.GLFW_KEY_DOWN;
                windowsKey = User32.VK_DOWN;
            }
            case "kp0", "kp1", "kp2", "kp3", "kp4", "kp5", "kp6", "kp7", "kp8", "kp9" -> {
                // A key of the number pad, where Jade's keys are.
                glfwKey = GLFW.GLFW_KEY_KP_0 + name.charAt(2) - '0';
                windowsKey = User32.VK_NUMPAD0 + name.charAt(2) - '0';
            }
            default -> {
                // GLFW numbers the printed keys by their US character; Windows numbers the signs its own way.
                glfwKey = Character.toUpperCase(name.charAt(0));
                windowsKey = switch (name) {
                    case ";" -> User32.VK_OEM_1;
                    case "," -> User32.VK_OEM_COMMA;
                    case "." -> User32.VK_OEM_PERIOD;
                    case "[" -> User32.VK_OEM_4;
                    case "\\" -> User32.VK_OEM_5;
                    default -> glfwKey;
                };
            }
        }
        // One repeat, the key's place on the keyboard, and for a release the two bits that say so.
        long details = 1L | (long) GLFW.glfwGetKeyScancode(glfwKey) << 16 | (down ? 0 : 0xC0000000L);
        post(minecraft, down ? User32.WM_KEYDOWN : User32.WM_KEYUP, windowsKey, details);
    }

    private static void post(Minecraft minecraft, int message, long first, long second) {
        long window = GLFWNativeWin32.glfwGetWin32Window(minecraft.getWindow().getWindow());
        if (!User32.PostMessage(window, message, first, second)) {
            LOGGER.error("DevSteps: Windows didn't take message {}", message);
        }
    }

    private static void keyState(Minecraft minecraft) {
        Map<String, Boolean> state = new TreeMap<>();
        state.put("typing", Typing.now());
        for (KeyMapping mapping : minecraft.options.keyMappings) {
            if (mapping.getName().equals("key.ok_zoomer.zoom")) {
                state.put("zoom key", mapping.isDown());
            }
        }
        if (ModList.get().isLoaded("voicechat")) {
            try {
                Object keys = Class.forName("de.maxhenkel.voicechat.voice.client.ClientManager")
                        .getMethod("getPttKeyHandler").invoke(null);
                state.put("talk", (Boolean) keys.getClass().getMethod("isPTTDown").invoke(keys));
                state.put("whisper", (Boolean) keys.getClass().getMethod("isWhisperDown").invoke(keys));
            } catch (ReflectiveOperationException e) {
                LOGGER.error("DevSteps: can't ask voice chat for its keys", e);
            }
        }
        LOGGER.info("DevSteps: keystate {} {}", minecraft.screen == null ? "no screen"
                : minecraft.screen.getClass().getSimpleName(), state);
    }

    /** Holds the render thread, to see what the session recorder makes of it. */
    private static void freeze(String how, long ms) {
        long end = System.nanoTime() + ms * 1_000_000;
        switch (how) {
            case "sleep" -> {
                try {
                    Thread.sleep(ms);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            case "gc" -> {
                while (System.nanoTime() < end) {
                    System.gc();
                }
            }
            case "busy" -> {
                double sum = 0;
                while (System.nanoTime() < end) {
                    sum += Math.sqrt(sum + 1);
                }
                LOGGER.info("DevSteps: busy until {}", sum);
            }
            default -> LOGGER.error("DevSteps: unknown freeze {}", how);
        }
    }

    /** Holds the render thread at the next key the window reports, which this presses itself. */
    private static void freezeInput(Minecraft minecraft, long ms) {
        NeoForge.EVENT_BUS.addListener(new Consumer<InputEvent.Key>() {
            @Override
            public void accept(InputEvent.Key event) {
                NeoForge.EVENT_BUS.unregister(this);
                LOGGER.info("DevSteps: window stuck for {} ms", ms);
                freeze("sleep", ms);
                LOGGER.info("DevSteps: window free again");
            }
        });
        key(minecraft, "j", true);
        key(minecraft, "j", false);
    }

    /** Has a player without a game join the open singleplayer world, at a place counted from the real one. */
    private static void player(Minecraft minecraft, String[] step) {
        IntegratedServer server = minecraft.getSingleplayerServer();
        if (server == null || minecraft.player == null) {
            LOGGER.error("DevSteps: player needs an open singleplayer world");
            return;
        }
        Vec3 at = minecraft.player.position().add(Double.parseDouble(step[2]), Double.parseDouble(step[3]),
                Double.parseDouble(step[4]));
        ResourceKey<Level> dimension = step.length > 5
                ? ResourceKey.create(Registries.DIMENSION, ResourceLocation.parse(step[5])) : minecraft.player.level().dimension();
        UUID id = minecraft.player.getUUID();
        server.execute(() -> MockPlayers.join(server, server.getPlayerList().getPlayer(id), step[1],
                server.getLevel(dimension), at));
    }

    /** Logs the mobs within {@code radius} blocks of the player, counted by category and kind, on the server thread. */
    private static void census(Minecraft minecraft, int radius) {
        IntegratedServer server = minecraft.getSingleplayerServer();
        if (server == null || minecraft.player == null) {
            LOGGER.error("DevSteps: census needs an open singleplayer world");
            return;
        }
        UUID id = minecraft.player.getUUID();
        server.execute(() -> {
            ServerPlayer player = server.getPlayerList().getPlayer(id);
            if (player == null) {
                return;
            }
            Map<MobCategory, Map<String, Integer>> counts = new EnumMap<>(MobCategory.class);
            for (Entity entity : player.serverLevel().getEntities((Entity) null, player.getBoundingBox().inflate(radius),
                    entity -> entity instanceof Mob)) {
                counts.computeIfAbsent(entity.getType().getCategory(), category -> new TreeMap<>())
                        .merge(BuiltInRegistries.ENTITY_TYPE.getKey(entity.getType()).toString(), 1, Integer::sum);
            }
            counts.forEach((category, kinds) -> LOGGER.info("DevSteps: census {} {}: {}", category,
                    kinds.values().stream().mapToInt(Integer::intValue).sum(), kinds));
        });
    }

    /** The step's words after its name, joined by spaces. */
    private static String rest(String[] step) {
        return String.join(" ", java.util.Arrays.copyOfRange(step, 1, step.length));
    }

    private static double seconds(String[] step) {
        return step.length > 1 ? Double.parseDouble(step[1]) : 0;
    }

    /** True once {@code condition} has held and then {@code seconds} have passed. */
    private boolean waitFor(boolean condition, double seconds, long now) {
        if (readyAt == 0) {
            if (!condition) {
                return false;
            }
            readyAt = now;
        }
        return now - readyAt >= (long) (seconds * 1e9);
    }

    private static boolean press(Screen screen, String key) {
        return screen != null && pressIn(screen, key);
    }

    /** Presses the first button with that label in a screen, or in a list the screen holds. */
    private static boolean pressIn(ContainerEventHandler parent, String key) {
        for (GuiEventListener child : parent.children()) {
            if (child instanceof AbstractButton button && button.visible && button.active && hasKey(button.getMessage(), key)) {
                button.onPress();
                return true;
            }
            if (child instanceof ContainerEventHandler inner && pressIn(inner, key)) {
                return true;
            }
        }
        return false;
    }

    private static boolean hasKey(Component text, String key) {
        return text.getContents() instanceof TranslatableContents translatable && translatable.getKey().equals(key);
    }

    private static void refusal(Minecraft minecraft, String serverVersion, String serverFingerprint) {
        NegotiationResult result = NetworkComponentNegotiator.negotiate(
                List.of(new NegotiableNetworkComponent(PackPayload.TYPE.id(), serverFingerprint, Optional.of(PacketFlow.CLIENTBOUND), false)),
                List.of(new NegotiableNetworkComponent(PackPayload.TYPE.id(), CosmioCraft.identity().fingerprint(),
                        Optional.of(PacketFlow.CLIENTBOUND), false)));
        Map<ResourceLocation, Component> failures = new HashMap<>(result.failureReasons());
        failures.put(Networking.SERVER_PACK_INFO, serverVersion.equals("-")
                ? Component.translatableWithFallback(RefusalFacts.KEY_SERVER_UNKNOWN, "", serverFingerprint)
                : Component.translatableWithFallback(RefusalFacts.KEY_SERVER, "", serverVersion, serverFingerprint));
        LOGGER.info("DevSteps: negotiation {}, {} failures", result.success() ? "succeeded" : "failed", failures.size());
        TitleScreen title = new TitleScreen();
        minecraft.setScreen(new ModMismatchDisconnectedScreen(new JoinMultiplayerScreen(title),
                Component.translatable("multiplayer.disconnect.incompatible", "CosmioCraft"), failures));
    }

    private static void singleplayer(Minecraft minecraft, String name) {
        if (minecraft.getLevelSource().levelExists(name)) {
            minecraft.createWorldOpenFlows().openWorld(name, () -> minecraft.setScreen(new TitleScreen()));
            return;
        }
        LevelSettings settings = new LevelSettings(name, GameType.CREATIVE, false, Difficulty.PEACEFUL, true, new GameRules(),
                WorldDataConfiguration.DEFAULT);
        minecraft.createWorldOpenFlows().createFreshLevel(name, settings, new WorldOptions(20261210L, false, false),
                WorldPresets::createNormalWorldDimensions, new TitleScreen());
    }

    /** By name: Iris is an optional extra, so the development game is built without it. */
    private static void shaders(String pack) {
        try {
            Class<?> iris = Class.forName("net.irisshaders.iris.Iris");
            Object config = iris.getMethod("getIrisConfig").invoke(null);
            boolean on = !pack.equals("off");
            if (on) {
                config.getClass().getMethod("setShaderPackName", String.class).invoke(config, pack);
            }
            config.getClass().getMethod("setShadersEnabled", boolean.class).invoke(config, on);
            config.getClass().getMethod("save").invoke(config);
            iris.getMethod("reload").invoke(null);
            LOGGER.info("DevSteps: shaders {}", pack);
        } catch (ReflectiveOperationException e) {
            LOGGER.error("DevSteps: can't switch to the shader pack {}", pack, e);
        }
    }

    private static void listen(Minecraft minecraft, int port) {
        IntegratedServer server = minecraft.getSingleplayerServer();
        if (server == null) {
            LOGGER.error("DevSteps: no singleplayer world to listen with");
            return;
        }
        server.setUsesAuthentication(false);
        try {
            server.getConnection().startTcpServerListener(InetAddress.getByName("127.0.0.1"), port);
            LOGGER.info("DevSteps: the world takes players on 127.0.0.1:{}", port);
        } catch (IOException e) {
            LOGGER.error("DevSteps: can't listen on port {}", port, e);
        }
    }

    private static void disconnect(Minecraft minecraft) {
        if (minecraft.level == null) {
            return;
        }
        boolean local = minecraft.isLocalServer();
        minecraft.level.disconnect();
        if (local) {
            minecraft.disconnect(new GenericMessageScreen(Component.translatable("menu.savingLevel")));
        } else {
            minecraft.disconnect();
        }
        minecraft.setScreen(new TitleScreen());
    }
}
