using System;
using System.Collections.Generic;
using System.Globalization;
using CosmioCraft.Install;
using CosmioCraft.Migration;

namespace CosmioCraft.Ui;

/// <summary>
/// Every text the player sees, one instance per language (Texts.English.cs, Texts.Spanish.cs). Each member is
/// required, so a text missing in one language doesn't compile. Texts with numbers or names are functions.
/// </summary>
internal sealed partial class Texts
{
    private static Texts? current;

    /// <summary>The language in use; set once at start and when the player changes it.</summary>
    public static Texts Current => current ??= For(null);

    public static IReadOnlyList<Texts> All => new[] { English, Spanish };

    /// <summary>"en" or "es"; anything else follows Windows' display language.</summary>
    public static Texts For(string? language) => language switch
    {
        "en" => English,
        "es" => Spanish,
        _ => CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "es" ? Spanish : English,
    };

    public static void Use(string? language) => current = For(language);

    public required string Code { get; init; }

    /// <summary>The language's own name, for the language list.</summary>
    public required string Name { get; init; }

    public required CultureInfo Culture { get; init; }

    // Common
    public required string Ok { get; init; }

    public required string Cancel { get; init; }

    public required string Close { get; init; }

    public required string Browse { get; init; }

    public required string Change { get; init; }

    public required string CopyDetails { get; init; }

    public required string Copied { get; init; }

    public required string Details { get; init; }

    public required string Stop { get; init; }

    public required string Stopping { get; init; }

    public required string Refresh { get; init; }

    public required string Save { get; init; }

    public required string Apply { get; init; }

    public required Func<long, string> Size { get; init; }

    public required Func<int, string> Gb { get; init; }

    // Navigation
    public required string NavHome { get; init; }

    public required string NavExtras { get; init; }

    public required string NavControls { get; init; }

    public required string NavMemory { get; init; }

    public required string NavRepair { get; init; }

    public required string NavCleanUp { get; init; }

    public required string NavUninstall { get; init; }

    public required string NavSettings { get; init; }

    public required string NavAbout { get; init; }

    // Home
    public required string InstalledVersion { get; init; }

    public required string NewestVersion { get; init; }

    public required string GameFolder { get; init; }

    public required string Launcher { get; init; }

    public required string MemoryLabel { get; init; }

    public required string ExtrasLabel { get; init; }

    public required string NotInstalled { get; init; }

    public required string NotKnown { get; init; }

    public required string NoExtras { get; init; }

    public required Func<LauncherKind, string> LauncherName { get; init; }

    public required string ActionInstall { get; init; }

    public required Func<string, string> ActionUpdate { get; init; }

    public required string ActionRepair { get; init; }

    public required string ActionCheckAgain { get; init; }

    public required string UpToDate { get; init; }

    /// <summary>(pack files OK, missing or damaged, the player's own).</summary>
    public required Func<int, int, int, string> FilesSummary { get; init; }

    public required Func<string, string> UpdateReady { get; init; }

    public required string ProfileMissing { get; init; }

    public required string NeoForgeMissing { get; init; }

    public required Func<string, string> Offline { get; init; }

    public required string NoPackData { get; init; }

    public required Func<string, string> NeedsNewerApp { get; init; }

    public required string OpenDownloadPage { get; init; }

    public required string AheadOfPack { get; init; }

    public required string OpenGameFolder { get; init; }

    public required Func<string, string> TookOver { get; init; }

    public required Func<int, string> LeftoversFound { get; init; }

    public required string Review { get; init; }

    public required Func<string, string> ReinstallPending { get; init; }

    public required Func<LauncherKind, string> PlayHint { get; init; }

    public required string FirstInstallHint { get; init; }

    // Progress
    public required string CheckingForUpdates { get; init; }

    public required Func<InstallStage, string> Stage { get; init; }

    /// <summary>"12 of 300".</summary>
    public required Func<string, string, string> Of { get; init; }

    public required string CantStopNow { get; init; }

    public required string Stopped { get; init; }

    // Install results and questions
    /// <summary>(version, files downloaded, files already right).</summary>
    public required Func<string, int, int, string> InstalledSummary { get; init; }

    public required Func<int, string, string> MovedAside { get; init; }

    public required Func<int, string> TheirsKept { get; init; }

    public required string ForeignTitle { get; init; }

    /// <summary>(how many, the file names).</summary>
    public required Func<int, string, string> ForeignText { get; init; }

    public required string MoveThem { get; init; }

    public required string LeaveThem { get; init; }

    public required string JavaTitle { get; init; }

    public required string JavaText { get; init; }

    public required string Download { get; init; }

    public required string WhichFolderTitle { get; init; }

    public required string WhichFolderText { get; init; }

    public required string NoneOfThese { get; init; }

    // Problems
    public required string ProblemTitle { get; init; }

    /// <summary>(the game, not a launcher; what is open).</summary>
    public required Func<bool, IReadOnlyList<string>, string> GameOpen { get; init; }

    public required Func<string, string> NoMinecraftFolder { get; init; }

    public required string LauncherNotSetUp { get; init; }

    /// <summary>(bytes needed, bytes free).</summary>
    public required Func<long, long, string> NotEnoughSpace { get; init; }

    public required string NoJava { get; init; }

    public required string NeoForgeFailed { get; init; }

    public required string OpenLog { get; init; }

    public required Func<string, string> MissingRequirement { get; init; }

    public required Func<string, string> DownloadFailed { get; init; }

    public required Func<DateTimeOffset, string> RateLimited { get; init; }

    public required Func<string, string> PackDataBroken { get; init; }

    public required Func<string, string> LauncherFileBroken { get; init; }

    public required Func<string, string> FileProblem { get; init; }

    public required string Unexpected { get; init; }

    public required string CleanFailedPutBack { get; init; }

    public required Func<string, string> CleanFailedLeft { get; init; }

    public required string NotInstalledYet { get; init; }

    // Extras
    public required string ExtrasTitle { get; init; }

    public required string ExtrasIntro { get; init; }

    public required string ExtrasNone { get; init; }

    public required string ExtrasNew { get; init; }

    public required string ExtrasDialogTitle { get; init; }

    public required string ExtrasDialogIntro { get; init; }

    // Controls
    public required string ControlsTitle { get; init; }

    public required string ControlsIntro { get; init; }

    public required string ResetKeys { get; init; }

    public required string ResetKeysAsk { get; init; }

    public required Func<int, string> KeysReset { get; init; }

    public required string ClashesTitle { get; init; }

    public required string NoClashes { get; init; }

    public required string KeyColumn { get; init; }

    public required string UsedByColumn { get; init; }

    public required string NextStart { get; init; }

    // Memory
    public required string MemoryTitle { get; init; }

    public required string MemoryIntro { get; init; }

    /// <summary>(chosen GB, the PC's GB).</summary>
    public required Func<int, int, string> MemoryOf { get; init; }

    public required Func<int, string> MemorySuggested { get; init; }

    public required Func<int, string> MemorySaved { get; init; }

    public required string MemoryOtherLauncher { get; init; }

    public required string MemoryNoInstallation { get; init; }

    // Check and repair
    public required string RepairTitle { get; init; }

    public required string RepairIntro { get; init; }

    public required string CheckFiles { get; init; }

    public required string Repair { get; init; }

    public required string NothingToRepair { get; init; }

    public required string CleanTitle { get; init; }

    public required string CleanIntro { get; init; }

    public required string CleanButton { get; init; }

    /// <summary>(the name the old folder gets).</summary>
    public required Func<string, string> CleanAsk { get; init; }

    public required Func<string, string> CleanDone { get; init; }

    public required string RemoveOld { get; init; }

    public required string OpenOld { get; init; }

    public required string OldRemoved { get; init; }

    // Clean up
    public required string CleanUpTitle { get; init; }

    public required string CleanUpIntro { get; init; }

    public required string Scan { get; init; }

    public required string NothingFound { get; init; }

    public required string RemoveTicked { get; init; }

    public required Func<LeftoverKind, string> LeftoverKindName { get; init; }

    public required string WhatColumn { get; init; }

    public required string WhereColumn { get; init; }

    public required string SizeColumn { get; init; }

    /// <summary>(worlds, screenshots).</summary>
    public required Func<int, int, string> FolderContents { get; init; }

    /// <summary>(removed, failed).</summary>
    public required Func<int, int, string> LeftoversRemoved { get; init; }

    public required string GameFolderTickedAsk { get; init; }

    // Uninstall
    public required string UninstallTitle { get; init; }

    public required string UninstallIntro { get; init; }

    public required string RemoveInstallation { get; init; }

    public required string RemoveGameFolder { get; init; }

    public required string KeepThings { get; init; }

    public required string RemovePackMods { get; init; }

    public required string UninstallButton { get; init; }

    public required string UninstallAsk { get; init; }

    public required string RemovedInstallation { get; init; }

    public required Func<string, string> KeptIn { get; init; }

    public required string FolderRemoved { get; init; }

    public required Func<string, string> FolderLeft { get; init; }

    public required Func<int, string> ModsRemoved { get; init; }

    public required Func<string, string> ModsLeft { get; init; }

    public required string NothingToRemove { get; init; }

    public required string AppItself { get; init; }

    public required string OpenAppsFeatures { get; init; }

    // Settings
    public required string SettingsTitle { get; init; }

    public required string LanguageLabel { get; init; }

    public required string LanguageAuto { get; init; }

    public required string WhereLabel { get; init; }

    public required string ChangeWhere { get; init; }

    public required string ChangeWhereNote { get; init; }

    public required string MinecraftFolderLabel { get; init; }

    public required string UseDefault { get; init; }

    public required string LogsLabel { get; init; }

    public required string OpenLogs { get; init; }

    // Launcher dialog
    public required string LauncherDialogTitle { get; init; }

    public required string LauncherDialogIntro { get; init; }

    public required string OptionOfficial { get; init; }

    public required string OptionSKlauncher { get; init; }

    public required string OptionOther { get; init; }

    public required string FoundOnPc { get; init; }

    /// <summary>(Minecraft version, NeoForge version).</summary>
    public required Func<string, string, string> OtherInstanceNote { get; init; }

    public required string InstanceFolder { get; init; }

    public required string InstancesFound { get; init; }

    public required string PickInstanceFolder { get; init; }

    public required string NoFolderPicked { get; init; }

    /// <summary>(the NeoForge version the pack needs, the one the instance has or "" for none).</summary>
    public required Func<string, string, string> InstanceNeoForge { get; init; }

    // About
    public required string AboutTitle { get; init; }

    public required Func<string, string> AppVersion { get; init; }

    public required string ProjectPage { get; init; }

    public required Func<string, string> WhatsNew { get; init; }

    public required string NoNotes { get; init; }

    public required string Privacy { get; init; }

    /// <summary>"1.5 MB" in this language's number format.</summary>
    private static string FormatSize(long bytes, CultureInfo culture)
    {
        if (bytes <= 0) return "0 KB";
        if (bytes >= 1L << 30) return (bytes / 1073741824.0).ToString("0.0", culture) + " GB";
        if (bytes >= 1L << 20) return (bytes / 1048576.0).ToString("0.0", culture) + " MB";
        return Math.Max(1, (bytes + 1023) / 1024).ToString("0", culture) + " KB";
    }
}
