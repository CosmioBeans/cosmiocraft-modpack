using System;
using System.IO;
using CosmioCraft.Install;
using CosmioCraft.Json;
using CosmioCraft.Logging;
using CosmioCraft.Platform;

namespace CosmioCraft.Settings;

/// <summary>The app's own settings, in %LOCALAPPDATA%\CosmioCraft\settings.json. Unknown fields are kept.</summary>
internal sealed class AppSettings
{
    private readonly string path;
    private readonly JsonObject root;

    private AppSettings(string path, JsonObject root)
    {
        this.path = path;
        this.root = root;
    }

    /// <summary>The launcher the player plays the pack with, or null before the first install or take-over.</summary>
    public LauncherKind? Launcher
    {
        get => LauncherKinds.FromId(root.GetString("launcher"));
        set => SetOrRemove("launcher", value?.ToId());
    }

    /// <summary>The game folder the pack is installed in.</summary>
    public string? GameDir
    {
        get => root.GetString("gameDir");
        set => SetOrRemove("gameDir", value);
    }

    /// <summary>A Minecraft folder other than %APPDATA%\.minecraft, or null for that one.</summary>
    public string? MinecraftDir
    {
        get => root.GetString("minecraftDir");
        set => SetOrRemove("minecraftDir", value);
    }

    /// <summary>After a clean reinstall: the old game folder, kept until the player says the new one works.</summary>
    public string? ReinstallBackup
    {
        get => root.GetString("reinstallBackup");
        set => SetOrRemove("reinstallBackup", value);
    }

    /// <summary>"en" or "es", or null to follow Windows.</summary>
    public string? Language
    {
        get => root.GetString("language");
        set => SetOrRemove("language", value);
    }

    public static AppSettings Load(string path)
    {
        try
        {
            if (File.Exists(path) && JsonNode.Parse(AtomicFile.ReadAllText(path)) is JsonObject obj) return new AppSettings(path, obj);
        }
        catch (Exception e) when (e is JsonException || e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("The app's settings can't be read (" + e.Message + "); starting with new ones.");
        }

        return new AppSettings(path, new JsonObject());
    }

    public void Save() => AtomicFile.WriteAllText(path, root.ToJson() + "\n");

    /// <summary>
    /// Takes over the PowerShell menu's state.json (its launcher and game folder), then removes it.
    /// Returns true if there was one.
    /// </summary>
    public bool ImportOldMenuState(string stateFile)
    {
        if (!File.Exists(stateFile)) return false;
        try
        {
            if (JsonNode.Parse(AtomicFile.ReadAllText(stateFile)) is JsonObject old)
            {
                if (Launcher is null && LauncherKinds.FromId(old.GetString("launcher")) is LauncherKind kind) Launcher = kind;
                var dir = old.GetString("gameDir");
                if (GameDir is null && !string.IsNullOrWhiteSpace(dir)) GameDir = dir;
                var minecraft = old.GetString("minecraftDir");
                if (MinecraftDir is null && !string.IsNullOrWhiteSpace(minecraft) && !SameFolder(minecraft!, Game.GameFolders.MinecraftDir))
                {
                    MinecraftDir = minecraft;
                }
            }
        }
        catch (JsonException e)
        {
            Log.Warn("The old menu's state.json can't be read: " + e.Message);
        }

        Save();
        File.Delete(stateFile);
        Log.Info("Imported and removed the old menu's state.json.");
        return true;
    }

    private static bool SameFolder(string a, string b)
    {
        try
        {
            return string.Equals(Path.GetFullPath(a).TrimEnd('\\'), Path.GetFullPath(b).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
        }
        catch (Exception e) when (e is ArgumentException || e is NotSupportedException || e is PathTooLongException)
        {
            return false;
        }
    }

    private void SetOrRemove(string key, string? value)
    {
        if (value is null) root.Remove(key);
        else root.Set(key, value);
    }
}
