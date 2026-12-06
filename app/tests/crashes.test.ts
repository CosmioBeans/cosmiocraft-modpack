// Samples follow what NeoForge 21.1 (FML 4), Minecraft 1.21.1 and HotSpot 21 write: latest.log's
// "[ddMMMyyyy HH:mm:ss.SSS] [thread/LEVEL] [logger/MARKER]: message" lines, crash-reports/crash-*.txt, NeoForge's
// -fml.txt reports, FML's dependency lines and hs_err_pid*.log files.
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { explainCrash, lastGame, readHeadAndTail } from '../src/core/help/crashes.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** NeoForge's time stamp, in local time: [05Dec2026 21:28:40.123]. */
function stamp(date: Date, months = MONTHS): string {
  const month = months[date.getMonth()] ?? '';
  const time = `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
  return `[${two(date.getDate())}${month}${date.getFullYear()} ${time}.123]`;
}

/** A crash report's mod list line, padded as FML pads it. */
function modLine(file: string, name: string, id: string, version: string): string {
  return `\t\t${file.padEnd(50)}|${name.padEnd(30)}|${id.padEnd(30)}|${version.padEnd(20)}|Manifest: NOSIGNATURE`;
}

const HOME = 'C:\\Users\\Tester';

function systemDetails(options: { java?: string; xmx?: string; mods?: string[] } = {}): string {
  return [
    '-- System Details --',
    'Details:',
    '\tMinecraft Version: 1.21.1',
    '\tMinecraft Version ID: 1.21.1',
    '\tOperating System: Windows 11 (amd64) version 10.0',
    `\tJava Version: ${options.java ?? '21.0.5'}, Microsoft`,
    '\tJava VM Version: OpenJDK 64-Bit Server VM (mixed mode), Microsoft',
    '\tMemory: 31415926 bytes (29 MiB) / 4294967296 bytes (4096 MiB) up to 4294967296 bytes (4096 MiB)',
    '\tCPUs: 12',
    '\tProcessor Vendor: AuthenticAMD',
    '\tGraphics card #0 name: AMD Radeon RX 6600',
    `\tJVM Flags: 9 total; -XX:HeapDumpPath=MojangTricksIntelDriversForPerformance_javaw.exe_minecraft.exe.heapdump -Xss1M ${options.xmx ?? '-Xmx4G'} -XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M`,
    '\tLaunched Version: neoforge-21.1.77',
    '\tBackend library: LWJGL version 3.3.3+5',
    '\tType: Client (map_client.txt)',
    '\tModLauncher: 11.0.4+main.d2e20e43',
    '\tModLauncher launch target: forgeclient',
    '\tMod List: ',
    ...(options.mods ?? [
      modLine('create-1.21.1-6.0.4.jar', 'Create', 'create', '6.0.4'),
      modLine('sodium-neoforge-0.6.5+mc1.21.1.jar', 'Sodium', 'sodium', '0.6.5+mc1.21.1'),
      modLine(
        'sodium-extra-neoforge-0.6.0+mc1.21.1.jar',
        'Sodium Extra',
        'sodium_extra',
        '0.6.0+mc1.21.1',
      ),
      modLine('neoforge-21.1.77-universal.jar', 'NeoForge', 'neoforge', '21.1.77'),
      modLine('client-1.21.1-20240808.144430-srg.jar', 'Minecraft', 'minecraft', '1.21.1'),
    ]),
    '\tCrash Report UUID: 6a1d9e8c-1b2f-4a3e-9d7c-0e5f4b3a2c1d',
    '\tFML: 4.0.24',
    '\tNeoForge: 21.1.77',
    '',
  ].join('\n');
}

function crashReport(description: string, error: string[], details = systemDetails()): string {
  return [
    '---- Minecraft Crash Report ----',
    '// Who set us up the TNT?',
    '',
    'Time: 2026-12-05 21:41:07',
    `Description: ${description}`,
    '',
    ...error,
    '',
    '',
    'A detailed walkthrough of the error, its code path and all known details is as follows:',
    '-'.repeat(87),
    '',
    '-- Head --',
    'Thread: Render thread',
    'Stacktrace:',
    '\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.client.Minecraft.run(Minecraft.java:808) ~[client-1.21.1-20240808.144430-srg.jar%23339!/:?] {}',
    '',
    details,
  ].join('\n');
}

const MC = '~[client-1.21.1-20240808.144430-srg.jar%23339!/:?] {re:classloading}';

const OUT_OF_MEMORY_REPORT = crashReport('Unexpected error', [
  'java.lang.OutOfMemoryError: Java heap space',
  '\tat java.base/java.util.Arrays.copyOf(Arrays.java:3541) ~[?:?] {}',
  `\tat TRANSFORMER/minecraft@1.21.1/com.mojang.blaze3d.vertex.ByteBufferBuilder.ensureCapacity(ByteBufferBuilder.java:58) ${MC}`,
  `\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.client.renderer.LevelRenderer.renderLevel(LevelRenderer.java:1123) ${MC}`,
  `\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.client.Minecraft.run(Minecraft.java:808) ${MC}`,
]);

const MOD_ERROR_REPORT = crashReport('Ticking entity', [
  'net.minecraft.ReportedException: Ticking entity',
  `\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.client.multiplayer.ClientLevel.tickEntities(ClientLevel.java:274) ${MC}`,
  `\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.client.Minecraft.tick(Minecraft.java:1889) ${MC}`,
  'Caused by: java.lang.NullPointerException: Cannot invoke "net.minecraft.world.level.Level.getBlockState(net.minecraft.core.BlockPos)" because "level" is null',
  '\tat TRANSFORMER/create@6.0.4/com.simibubi.create.content.contraptions.AbstractContraptionEntity.tick(AbstractContraptionEntity.java:512) ~[create-1.21.1-6.0.4.jar%23245!/:6.0.4] {re:classloading}',
  `\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.world.level.Level.guardEntityTick(Level.java:533) ${MC}`,
  '\t... 12 more',
]);

const MIXIN_REPORT = crashReport('Initializing game', [
  'org.spongepowered.asm.mixin.transformer.throwables.MixinTransformerError: An unexpected critical error was encountered',
  '\tat MC-BOOTSTRAP/org.spongepowered.mixin/org.spongepowered.asm.mixin.transformer.MixinProcessor.applyMixins(MixinProcessor.java:392) ~[sponge-mixin-0.15.2+mixin.0.8.7.jar%23167!/:0.15.2+mixin.0.8.7] {}',
  'Caused by: org.spongepowered.asm.mixin.throwables.MixinApplyError: Mixin [sodium_extra.mixins.json:sky.MixinLevelRenderer from mod sodium_extra] from phase [DEFAULT] in config [sodium_extra.mixins.json] FAILED during APPLY',
  '\tat MC-BOOTSTRAP/org.spongepowered.mixin/org.spongepowered.asm.mixin.transformer.MixinProcessor.handleMixinError(MixinProcessor.java:636) ~[sponge-mixin-0.15.2+mixin.0.8.7.jar%23167!/:0.15.2+mixin.0.8.7] {}',
  "Caused by: org.spongepowered.asm.mixin.injection.throwables.InvalidInjectionException: Critical injection failure: @Inject annotation on renderSky could not find any targets matching 'renderSky' in net.minecraft.client.renderer.LevelRenderer. Using refmap sodium_extra.refmap.json [PREINJECT Applicator Phase -> sodium_extra.mixins.json:sky.MixinLevelRenderer from mod sodium_extra -> Prepare Injections -> handler$zfa000$sodium_extra$renderSky(Lorg/joml/Matrix4f;FLorg/spongepowered/asm/mixin/injection/callback/CallbackInfo;)V -> Parse]",
  '\tat MC-BOOTSTRAP/org.spongepowered.mixin/org.spongepowered.asm.mixin.injection.struct.InjectionInfo.validateTargets(InjectionInfo.java:656) ~[sponge-mixin-0.15.2+mixin.0.8.7.jar%23167!/:0.15.2+mixin.0.8.7] {}',
]);

const FML_REPORT = [
  '---- Minecraft Crash Report ----',
  "// Don't do that.",
  '',
  'Time: 2026-12-05 21:30:12',
  'Description: Mod loading failures have occurred; consult the issue messages for more details',
  '',
  'net.neoforged.neoforge.logging.CrashReportExtender$ModLoadingCrashException: Mod loading has failed',
  '',
  '',
  'A detailed walkthrough of the error, its code path and all known details is as follows:',
  '-'.repeat(87),
  '',
  '-- Mod loading issue for: mowziesmobs --',
  'Details:',
  `\tMod file: /${HOME.replace(/\\/g, '/')}/AppData/Roaming/.minecraft/mods/mowziesmobs-1.7.1.jar`,
  '\tFailure message: Mod mowziesmobs requires geckolib 4.7 or above',
  '\t\tCurrently, geckolib is not installed',
  '\t\t',
  '\tMod version: 1.7.1',
  '\tMod issues URL: https://github.com/BobMowzie/MowziesMobs/issues',
  '\tException message: <No associated exception found>',
  'Stacktrace:',
  '',
  '-- Mod loading issue for: create --',
  'Details:',
  `\tMod file: /${HOME.replace(/\\/g, '/')}/AppData/Roaming/.minecraft/mods/create-1.21.1-6.0.6.jar`,
  '\tFailure message: Mod create requires neoforge 21.1.219 or above',
  '\t\tCurrently, neoforge is 21.1.77',
  '\t\t',
  '\tMod version: 6.0.6',
  '\tMod issues URL: https://github.com/Creators-of-Create/Create/issues',
  '\tException message: <No associated exception found>',
  'Stacktrace:',
  '',
  systemDetails({ mods: [] }),
].join('\n');

function hsErr(options: { header: string[]; nativeFrames?: string[]; jre?: string }): string {
  return [
    '#',
    '# A fatal error has been detected by the Java Runtime Environment:',
    '#',
    ...options.header,
    '#',
    `# JRE version: OpenJDK Runtime Environment Microsoft-10377968 (${options.jre ?? '21.0.5+11'}) (build 21.0.5+11-LTS)`,
    '# Java VM: OpenJDK 64-Bit Server VM Microsoft-10377968 (21.0.5+11-LTS, mixed mode, tiered, compressed oops, compressed class ptrs, g1 gc, windows-amd64)',
    '# No core dump will be written. Minidumps are not enabled by default on client versions of Windows',
    '#',
    '# If you would like to submit a bug report, please visit:',
    '#   https://github.com/microsoft/openjdk/issues',
    '# The crash happened outside the Java Virtual Machine in native code.',
    '# See problematic frame for where to report the bug.',
    '#',
    '',
    '---------------  S U M M A R Y ------------',
    '',
    `Command Line: -Xss1M -Djava.library.path=${HOME}\\AppData\\Roaming\\.minecraft\\bin\\7d3b2c1a -Dminecraft.launcher.brand=minecraft-launcher -Xmx6G -XX:+UseG1GC cpw.mods.bootstraplauncher.BootstrapLauncher --username Tester --version neoforge-21.1.77 --gameDir ${HOME}\\AppData\\Roaming\\.minecraft --uuid 0f1e2d3c4b5a69788796a5b4c3d2e1f0 --accessToken eyJraWQiOiJhYzg0YSIsImFsZyI6IkhTMjU2In0.eyJ4dWlkIjoiMjUzNTQ3MTk5MjEyMzQ1NiJ9.c2lnbmF0dXJlLXNpZ25hdHVyZQ --userType msa`,
    '',
    'Host: AMD Ryzen 5 5600X 6-Core Processor             , 12 cores, 15G,  Windows 11 , 64 bit Build 22621 (10.0.22621.3958)',
    'Time: Sat Dec  5 21:41:07 2026 Argentina Standard Time elapsed time: 812.345 seconds (0d 0h 13m 32s)',
    '',
    '---------------  T H R E A D  ---------------',
    '',
    'Current thread (0x0000021f5a8e1230):  JavaThread "Render thread"       [_thread_in_native, id=9876, stack(0x000000c9a1e00000,0x000000c9a1f00000) (1024K)]',
    '',
    'Stack: [0x000000c9a1e00000,0x000000c9a1f00000],  sp=0x000000c9a1efe2a0,  free space=1016k',
    'Native frames: (J=compiled Java code, j=interpreted, Vv=VM code, C=native code)',
    ...(options.nativeFrames ?? []),
    '',
    'Java frames: (J=compiled Java code, j=interpreted, Vv=VM code)',
    'J 31337  org.lwjgl.opengl.GL11C.nglDrawElements(IIIJ)V (0 bytes) @ 0x0000021f6c2d19c3 [0x0000021f6c2d1960+0x0000000000000063]',
    '',
    '---------------  P R O C E S S  ---------------',
    '',
    'Heap address: 0x0000000680000000, size: 6144 MB, Compressed Oops mode: Zero based, Oop shift amount: 3',
    '',
    '---------------  S Y S T E M  ---------------',
    '',
    'Environment Variables:',
    `PATH=C:\\Windows\\system32;C:\\Windows;${HOME}\\AppData\\Local\\Microsoft\\WindowsApps;`,
    'USERNAME=Tester',
    'OS=Windows_NT',
    '',
  ].join('\n');
}

const AMD_DRIVER_CRASH = hsErr({
  header: [
    '#  EXCEPTION_ACCESS_VIOLATION (0xc0000005) at pc=0x00007ffc1a2b3c4d, pid=14820, tid=9876',
    '#',
    '# Problematic frame:',
    '# C  [atio6axx.dll+0x1b3c4d]',
  ],
  nativeFrames: [
    'C  [atio6axx.dll+0x1b3c4d]',
    'C  [atio6axx.dll+0x1a0f12]',
    'C  0x0000021f6c2d1a40',
  ],
});

const NVIDIA_LINUX_CRASH = hsErr({
  header: [
    '#  SIGSEGV (0xb) at pc=0x00007f3a2c1d4f20, pid=48213, tid=48250',
    '#',
    '# Problematic frame:',
    '# C  [libc.so.6+0x9e0f4]',
  ],
  nativeFrames: [
    'C  [libc.so.6+0x9e0f4]',
    'C  [libnvidia-glcore.so.550.54.14+0xe3a2b1]',
    'C  [liblwjgl_opengl.so+0x6c1a2]',
  ],
});

const COMPUTER_OUT_OF_MEMORY = [
  '#',
  '# There is insufficient memory for the Java Runtime Environment to continue.',
  '# Native memory allocation (mmap) failed to map 268435456 bytes. Error detail: G1 virtual space',
  '# Possible reasons:',
  '#   The system is out of physical RAM or swap space',
  '# Possible solutions:',
  '#   Reduce memory load on the system',
  '#   Decrease Java heap size (-Xmx/-Xms)',
  '# This output file may be truncated or incomplete.',
  '#',
  '#  Out of Memory Error (os_windows.cpp:3618), pid=1234, tid=5678',
  '#',
  '# JRE version: OpenJDK Runtime Environment Microsoft-10377968 (21.0.5+11) (build 21.0.5+11-LTS)',
  '#',
  '',
  '---------------  S U M M A R Y ------------',
  '',
  'Command Line: -Xss1M -Xmx12G cpw.mods.bootstraplauncher.BootstrapLauncher --username Tester',
  '',
].join('\n');

/** A latest.log as NeoForge writes it, from a start time, one line a second. */
function gameLog(start: Date, messages: string[], months = MONTHS): string {
  const lines = [
    `[main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: ModLauncher running: args [--username, Tester, --version, neoforge-21.1.77, --gameDir, ${HOME}\\AppData\\Roaming\\.minecraft, --uuid, 0f1e2d3c4b5a69788796a5b4c3d2e1f0, --accessToken, ❄❄❄❄❄❄❄❄, --userType, msa, --launchTarget, forgeclient, --fml.neoForgeVersion, 21.1.77, --fml.mcVersion, 1.21.1]`,
    '[main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: ModLauncher 11.0.4+main.d2e20e43 starting: java version 21.0.5 by Microsoft; OS Windows 11 arch amd64 version 10.0',
    ...messages,
  ];
  return `${lines
    .map((line, i) =>
      line.startsWith('[')
        ? `${stamp(new Date(start.getTime() + i * 1000), months)} ${line}`
        : line,
    )
    .join('\n')}\n`;
}

const STOPPING = '[Render thread/INFO] [net.minecraft.client.Minecraft/]: Stopping!';
const PLAYING = [
  '[Render thread/INFO] [net.minecraft.client.Minecraft/]: Setting user: Tester',
  '[Render thread/INFO] [net.minecraft.client.Minecraft/]: Connecting to play.example.com, 25565',
  '[Render thread/INFO] [net.minecraft.client.gui.components.ChatComponent/]: [CHAT] Tester joined the game',
];
const CRASHED = [
  '[Render thread/ERROR] [net.minecraft.client.Minecraft/FATAL]: Unreported exception thrown!',
  'java.lang.OutOfMemoryError: Java heap space',
  `\tat TRANSFORMER/minecraft@1.21.1/com.mojang.blaze3d.vertex.ByteBufferBuilder.ensureCapacity(ByteBufferBuilder.java:58) ${MC}`,
];

/** Writes a file with a modification time. */
async function put(path: string, text: string, modified: Date): Promise<string> {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path, text);
  await utimes(path, modified, modified);
  return path;
}

const at = (base: Date, minutes: number) => new Date(base.getTime() + minutes * 60 * 1000);
const START = new Date(2026, 11, 5, 21, 28, 40);

describe('explaining a crash', () => {
  it('finds out of memory, with the memory the game had', () => {
    const { cause, excerpt } = explainCrash({ report: OUT_OF_MEMORY_REPORT });
    expect(cause).toEqual({ code: 'out-of-memory', memoryMB: 4096 });
    expect(excerpt.slice(0, 3)).toEqual([
      'Description: Unexpected error',
      'java.lang.OutOfMemoryError: Java heap space',
      'at java.base/java.util.Arrays.copyOf(Arrays.java:3541)',
    ]);
  });

  it('reads the memory from -Xmx in any unit, or from the memory line without it', () => {
    const megabytes = OUT_OF_MEMORY_REPORT.replace('-Xmx4G', '-Xmx3072m');
    expect(explainCrash({ report: megabytes }).cause).toEqual({
      code: 'out-of-memory',
      memoryMB: 3072,
    });
    const none = OUT_OF_MEMORY_REPORT.replace('-Xmx4G ', '');
    expect(explainCrash({ report: none }).cause).toEqual({ code: 'out-of-memory', memoryMB: 4096 });
  });

  it('tells the computer running out of memory from the game running out of its share', () => {
    expect(explainCrash({ jvm: COMPUTER_OUT_OF_MEMORY })).toEqual({
      cause: { code: 'computer-out-of-memory', memoryMB: 12288 },
      excerpt: [
        'There is insufficient memory for the Java Runtime Environment to continue.',
        'Native memory allocation (mmap) failed to map 268435456 bytes. Error detail: G1 virtual space',
        'Out of Memory Error (os_windows.cpp:3618), pid=1234, tid=5678',
      ],
    });
  });

  it('names the mods that are missing or have a version another mod refuses, from the log', () => {
    const log = gameLog(START, [
      '[main/ERROR] [net.neoforged.fml.loading.ModSorter/LOADING]: Missing or unsupported mandatory dependencies:',
      "\tMod ID: 'geckolib', Requested by: 'mowziesmobs', Expected range: '[4.7,)', Actual version: '[MISSING]'",
      "\tMod ID: 'neoforge', Requested by: 'create', Expected range: '[21.1.219,)', Actual version: '21.1.77'",
    ]);
    const { cause, excerpt } = explainCrash({ report: FML_REPORT, log });
    expect(cause).toEqual({
      code: 'mod-missing',
      mods: [
        {
          mod: { id: 'geckolib', name: null },
          requiredBy: { id: 'mowziesmobs', name: null },
          wanted: '[4.7,)',
          found: null,
        },
        {
          mod: { id: 'neoforge', name: null },
          requiredBy: { id: 'create', name: null },
          wanted: '[21.1.219,)',
          found: '21.1.77',
        },
      ],
    });
    expect(excerpt).toEqual([
      'Description: Mod loading failures have occurred; consult the issue messages for more details',
      'Failure message: Mod mowziesmobs requires geckolib 4.7 or above',
      'Currently, geckolib is not installed',
      'Failure message: Mod create requires neoforge 21.1.219 or above',
      'Currently, neoforge is 21.1.77',
    ]);
  });

  it('reads the missing mods from the crash report when the log is gone', () => {
    const { cause } = explainCrash({ report: FML_REPORT });
    expect(cause).toMatchObject({
      code: 'mod-missing',
      mods: [
        {
          mod: { id: 'geckolib' },
          requiredBy: { id: 'mowziesmobs' },
          wanted: '4.7 or above',
          found: null,
        },
        { mod: { id: 'neoforge' }, requiredBy: { id: 'create' }, found: '21.1.77' },
      ],
    });
  });

  it('names the mods and files of other loading failures', () => {
    const duplicate = FML_REPORT.replace(
      'Mod mowziesmobs requires geckolib 4.7 or above\n\t\tCurrently, geckolib is not installed',
      'Mod mowziesmobs is present in multiple files: mowziesmobs-1.7.1.jar, mowziesmobs-1.7.0.jar',
    ).replace(
      'Mod create requires neoforge 21.1.219 or above\n\t\tCurrently, neoforge is 21.1.77',
      'Create (create) has failed to load correctly',
    );
    expect(explainCrash({ report: duplicate }).cause).toEqual({
      code: 'mod-loading-failed',
      mods: [
        { id: 'mowziesmobs', name: null },
        { id: 'create', name: null },
      ],
      files: ['mowziesmobs-1.7.1.jar', 'create-1.21.1-6.0.6.jar', 'mowziesmobs-1.7.0.jar'],
    });

    const clash = gameLog(START, [
      '[main/ERROR] [net.neoforged.fml.loading.ModSorter/LOADING]: Incompatibilities between mods:',
      "\tMod 'iris' is incompatible with 'oculus', versions: '*'; Version found: '1.8.0'",
    ]);
    expect(explainCrash({ log: clash })).toEqual({
      cause: {
        code: 'mod-loading-failed',
        mods: [
          { id: 'iris', name: null },
          { id: 'oculus', name: null },
        ],
        files: [],
      },
      excerpt: [
        'Incompatibilities between mods:',
        "Mod 'iris' is incompatible with 'oculus', versions: '*'; Version found: '1.8.0'",
      ],
    });

    const modules = gameLog(START, [
      '[main/ERROR] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: Failed to start the game',
      'java.lang.module.ResolutionException: Modules sodium and embeddium export package net.caffeinemc.mods.sodium.api.util to module create',
    ]);
    expect(explainCrash({ log: modules }).cause).toMatchObject({
      code: 'mod-loading-failed',
      mods: [{ id: 'sodium' }, { id: 'embeddium' }],
    });
  });

  it('finds a Java that is too old or too new', () => {
    const tooOld = gameLog(START, [
      '[main/ERROR] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: Failed to start the game',
      'java.lang.UnsupportedClassVersionError: net/minecraft/client/main/Main has been compiled by a more recent version of the Java Runtime (class file version 65.0), this version of the Java Runtime only recognizes class file versions up to 61.0',
    ]).replace('java version 21.0.5', 'java version 17.0.8');
    expect(explainCrash({ log: tooOld }).cause).toEqual({
      code: 'wrong-java',
      found: 17,
      needed: 21,
    });

    const report17 = OUT_OF_MEMORY_REPORT.replace('Java Version: 21.0.5', 'Java Version: 17.0.8');
    expect(explainCrash({ report: report17 }).cause).toEqual({
      code: 'wrong-java',
      found: 17,
      needed: 21,
    });

    const tooNew = gameLog(START, [
      '[main/ERROR] [mixin/]: Mixin config sodium.mixins.json does not specify "minVersion" property',
      'java.lang.IllegalArgumentException: Unsupported class file major version 69',
    ]).replace('java version 21.0.5', 'java version 25.0.1');
    expect(explainCrash({ log: tooNew }).cause).toEqual({
      code: 'wrong-java',
      found: 25,
      needed: 21,
    });
  });

  it('finds a crash in the graphics driver, with the driver file', () => {
    expect(explainCrash({ jvm: AMD_DRIVER_CRASH })).toEqual({
      cause: { code: 'graphics-driver', driver: 'atio6axx.dll', vendor: 'amd' },
      excerpt: [
        'EXCEPTION_ACCESS_VIOLATION (0xc0000005) at pc=0x00007ffc1a2b3c4d, pid=14820, tid=9876',
        'Problematic frame:',
        'C  [atio6axx.dll+0x1b3c4d]',
      ],
    });
    expect(explainCrash({ jvm: NVIDIA_LINUX_CRASH }).cause).toEqual({
      code: 'graphics-driver',
      driver: 'libnvidia-glcore.so.550.54.14',
      vendor: 'nvidia',
    });
    const window = crashReport('Initializing game', [
      'com.mojang.blaze3d.platform.Window$WindowInitFailed: GLFW error 65542: WGL: The driver does not appear to support OpenGL',
      `\tat TRANSFORMER/minecraft@1.21.1/com.mojang.blaze3d.platform.Window.<init>(Window.java:115) ${MC}`,
    ]);
    expect(explainCrash({ report: window }).cause).toEqual({
      code: 'graphics-driver',
      driver: null,
      vendor: null,
    });
  });

  it("doesn't blame the driver for a Java crash elsewhere", () => {
    const jvmCrash = hsErr({
      header: [
        '#  EXCEPTION_ACCESS_VIOLATION (0xc0000005) at pc=0x0, pid=1, tid=2',
        '#',
        '# Problematic frame:',
        '# V  [jvm.dll+0x3c4d2e]',
      ],
      nativeFrames: ['V  [jvm.dll+0x3c4d2e]', 'C  [ntdll.dll+0x1234]'],
    });
    expect(explainCrash({ jvm: jvmCrash }).cause).toEqual({ code: 'unknown' });
  });

  it('names the mod a crash happened in, with its name from the mod list', () => {
    const { cause, excerpt } = explainCrash({ report: MOD_ERROR_REPORT });
    expect(cause).toEqual({
      code: 'mod-error',
      mods: [{ id: 'create', name: 'Create' }],
      mixin: false,
    });
    expect(excerpt).toEqual([
      'Description: Ticking entity',
      'net.minecraft.ReportedException: Ticking entity',
      'at TRANSFORMER/minecraft@1.21.1/net.minecraft.client.multiplayer.ClientLevel.tickEntities(ClientLevel.java:274)',
      'at TRANSFORMER/minecraft@1.21.1/net.minecraft.client.Minecraft.tick(Minecraft.java:1889)',
      'Caused by: java.lang.NullPointerException: Cannot invoke "net.minecraft.world.level.Level.getBlockState(net.minecraft.core.BlockPos)" because "level" is null',
      'at TRANSFORMER/create@6.0.4/com.simibubi.create.content.contraptions.AbstractContraptionEntity.tick(AbstractContraptionEntity.java:512)',
      'at TRANSFORMER/minecraft@1.21.1/net.minecraft.world.level.Level.guardEntityTick(Level.java:533)',
    ]);
  });

  it('names the mod a mixin error comes from', () => {
    expect(explainCrash({ report: MIXIN_REPORT }).cause).toEqual({
      code: 'mod-error',
      mods: [{ id: 'sodium_extra', name: 'Sodium Extra' }],
      mixin: true,
    });
  });

  it('says unknown when nothing names a cause, and keeps excerpt lines short', () => {
    const plain = crashReport('Unexpected error', [
      `java.lang.IllegalStateException: ${'x'.repeat(400)}`,
    ]);
    const { cause, excerpt } = explainCrash({ report: plain });
    expect(cause).toEqual({ code: 'unknown' });
    expect(excerpt[1]?.length).toBe(200);
    expect(excerpt[1]?.endsWith('...')).toBe(true);
  });
});

describe('the last game', () => {
  it("can't be told when nothing was played", async () => {
    const dir = await tempFolder();
    expect(await lastGame(dir)).toEqual({ state: 'unknown', reason: 'never-played' });
    expect(await lastGame(join(dir, 'missing'))).toEqual({
      state: 'unknown',
      reason: 'never-played',
    });
  });

  it('closed normally, and an older crash no longer counts', async () => {
    const dir = await tempFolder();
    const end = at(START, 40);
    await put(
      join(dir, 'crash-reports', 'crash-2026-12-04_20.00.00-client.txt'),
      OUT_OF_MEMORY_REPORT,
      at(START, -1500),
    );
    await put(join(dir, 'logs', 'latest.log'), gameLog(START, [...PLAYING, STOPPING]), end);
    expect(await lastGame(dir)).toEqual({ state: 'normal', at: end.getTime() });
  });

  it('crashed, with the crash report written during the game', async () => {
    const dir = await tempFolder();
    await put(
      join(dir, 'crash-reports', 'crash-2026-12-04_20.00.00-client.txt'),
      MOD_ERROR_REPORT,
      at(START, -1500),
    );
    const report = await put(
      join(dir, 'crash-reports', 'crash-2026-12-05_21.41.07-client.txt'),
      OUT_OF_MEMORY_REPORT,
      at(START, 12),
    );
    await put(
      join(dir, 'logs', 'latest.log'),
      gameLog(START, [...PLAYING, ...CRASHED]),
      at(START, 12),
    );
    expect(await lastGame(dir)).toMatchObject({
      state: 'crashed',
      at: at(START, 12).getTime(),
      file: report,
      fileKind: 'crash-report',
      cause: { code: 'out-of-memory', memoryMB: 4096 },
    });
  });

  it('crashed in Java after the last log line, and after a normal close', async () => {
    const dir = await tempFolder();
    await put(join(dir, 'logs', 'latest.log'), gameLog(START, PLAYING), at(START, 12));
    const jvm = await put(join(dir, 'hs_err_pid14820.log'), AMD_DRIVER_CRASH, at(START, 12.1));
    expect(await lastGame(dir)).toMatchObject({
      state: 'crashed',
      file: jvm,
      fileKind: 'jvm-crash',
      cause: { code: 'graphics-driver', driver: 'atio6axx.dll', vendor: 'amd' },
    });

    // The game closed normally, then a new start crashed in Java before it could write a log.
    const other = await tempFolder();
    await put(
      join(other, 'logs', 'latest.log'),
      gameLog(START, [...PLAYING, STOPPING]),
      at(START, 30),
    );
    const later = await put(join(other, 'hs_err_pid2222.log'), AMD_DRIVER_CRASH, at(START, 90));
    expect(await lastGame(other)).toMatchObject({ state: 'crashed', file: later });
  });

  it('crashed when the log shows it, even without a crash file from that game', async () => {
    const dir = await tempFolder();
    await put(
      join(dir, 'crash-reports', 'crash-2026-12-04_20.00.00-client.txt'),
      MOD_ERROR_REPORT,
      at(START, -1500),
    );
    const log = await put(
      join(dir, 'logs', 'latest.log'),
      gameLog(START, [...PLAYING, ...CRASHED]),
      at(START, 9),
    );
    const result = await lastGame(dir);
    expect(result).toMatchObject({
      state: 'crashed',
      at: at(START, 9).getTime(),
      file: log,
      fileKind: 'log',
      cause: { code: 'out-of-memory', memoryMB: null },
    });
    expect(result.state === 'crashed' && result.excerpt).toEqual([
      'Unreported exception thrown!',
      'java.lang.OutOfMemoryError: Java heap space',
      'at TRANSFORMER/minecraft@1.21.1/com.mojang.blaze3d.vertex.ByteBufferBuilder.ensureCapacity(ByteBufferBuilder.java:58)',
    ]);
  });

  it('failed to load mods, though the player then closed the error screen normally', async () => {
    const dir = await tempFolder();
    const report = await put(
      join(dir, 'crash-reports', 'crash-2026-12-05_21.28.52-fml.txt'),
      FML_REPORT,
      at(START, 0.2),
    );
    const log = gameLog(START, [
      '[main/ERROR] [net.neoforged.fml.loading.ModSorter/LOADING]: Missing or unsupported mandatory dependencies:',
      "\tMod ID: 'geckolib', Requested by: 'mowziesmobs', Expected range: '[4.7,)', Actual version: '[MISSING]'",
      '[Render thread/FATAL] [net.neoforged.neoforge.client.loading.ClientModLoader/]: Crash report saved to .\\crash-reports\\crash-2026-12-05_21.28.52-fml.txt',
      STOPPING,
    ]);
    await put(join(dir, 'logs', 'latest.log'), log, at(START, 3));
    expect(await lastGame(dir)).toMatchObject({
      state: 'crashed',
      file: report,
      cause: { code: 'mod-missing', mods: [{ mod: { id: 'geckolib' } }] },
    });
  });

  it("ran out of memory, though the player then closed Minecraft's out-of-memory screen", async () => {
    const dir = await tempFolder();
    const log = gameLog(START, [
      ...PLAYING,
      '[Render thread/ERROR] [net.minecraft.client.Minecraft/FATAL]: Out of memory',
      'java.lang.OutOfMemoryError: Java heap space',
      STOPPING,
    ]);
    await put(join(dir, 'logs', 'latest.log'), log, at(START, 20));
    expect(await lastGame(dir)).toMatchObject({
      state: 'crashed',
      fileKind: 'log',
      cause: { code: 'out-of-memory' },
      excerpt: ['Out of memory', 'java.lang.OutOfMemoryError: Java heap space'],
    });
  });

  it("can't be told when the log just stops, and says the game may still be running", async () => {
    const dir = await tempFolder();
    await put(
      join(dir, 'crash-reports', 'crash-2026-12-04_20.00.00-client.txt'),
      MOD_ERROR_REPORT,
      at(START, -1500),
    );
    await put(join(dir, 'logs', 'latest.log'), gameLog(START, PLAYING), at(START, 30));
    expect(await lastGame(dir, at(START, 32).getTime())).toEqual({
      state: 'unknown',
      reason: 'unfinished',
      at: at(START, 30).getTime(),
      maybeRunning: true,
    });
    expect(await lastGame(dir, at(START, 600).getTime())).toMatchObject({ maybeRunning: false });
  });

  it('reads logs with Windows line ends, a Spanish month, and a game that ran past midnight', async () => {
    const dir = await tempFolder();
    const late = new Date(2026, 11, 5, 23, 50, 0);
    const spanish = [
      'ene',
      'feb',
      'mar',
      'abr',
      'may',
      'jun',
      'jul',
      'ago',
      'sept',
      'oct',
      'nov',
      'dic.',
    ];
    // A crash from earlier the same evening belongs to an older game.
    await put(
      join(dir, 'crash-reports', 'crash-2026-12-05_23.00.00-client.txt'),
      MOD_ERROR_REPORT,
      at(late, -50),
    );
    const log = gameLog(late, [...PLAYING, STOPPING], spanish).replace(/\n/g, '\r\n');
    expect(log).toContain('[05dic.2026 23:50:00.123]');
    await put(join(dir, 'logs', 'latest.log'), log, at(late, 30));
    expect(await lastGame(dir)).toEqual({ state: 'normal', at: at(late, 30).getTime() });

    const crashed = gameLog(late, [...PLAYING, ...CRASHED], spanish).replace(/\n/g, '\r\n');
    await put(join(dir, 'logs', 'latest.log'), crashed, at(late, 30));
    expect(await lastGame(dir)).toMatchObject({ state: 'crashed', fileKind: 'log' });
    const report = await put(
      join(dir, 'crash-reports', 'crash-2026-12-06_00.19.00-client.txt'),
      OUT_OF_MEMORY_REPORT,
      at(late, 29),
    );
    expect(await lastGame(dir)).toMatchObject({ state: 'crashed', file: report });
  });
});

describe('reading a long file', () => {
  it('keeps its start and end, cut at line ends, and says how much is left out', async () => {
    const dir = await tempFolder();
    const lines = Array.from({ length: 1000 }, (_, i) => `line ${i} ${'é'.repeat(20)}`);
    const path = join(dir, 'big.log');
    await writeFile(path, lines.join('\n') + '\n');
    const read = await readHeadAndTail(path, 1000, 1000);
    expect(read).not.toBeNull();
    const text = read?.text ?? '';
    expect(text.startsWith('line 0 ')).toBe(true);
    expect(text.endsWith('line 999 ' + 'é'.repeat(20) + '\n')).toBe(true);
    expect(text).toMatch(/\n\[\.\.\. \d+ bytes left out \.\.\.\]\nline \d+ /);
    expect(text).not.toContain('\uFFFD');
    expect(await readHeadAndTail(join(dir, 'missing.log'), 10, 10)).toBeNull();
  });

  it('reads a Java crash file written in the Windows code page', async () => {
    const dir = await tempFolder();
    const path = join(dir, 'hs_err_pid1.log');
    await writeFile(
      path,
      Buffer.from('Time: Sat Dec  5 21:41:07 2026 Hora est\xe1ndar de Argentina\n', 'latin1'),
    );
    expect((await readHeadAndTail(path, 1000, 0))?.text).toContain('Hora estándar de Argentina');
  });
});
