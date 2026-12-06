using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;

namespace CosmioCraft.Tests;

/// <summary>Fixture files and a throwaway folder per test.</summary>
internal sealed class TempFolder : IDisposable
{
    public TempFolder()
    {
        Path = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "cosmiocraft-tests", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(Path);
    }

    public string Path { get; }

    public string File(string relative) => System.IO.Path.Combine(Path, relative);

    public string Write(string relative, string text)
    {
        var full = File(relative);
        Directory.CreateDirectory(System.IO.Path.GetDirectoryName(full)!);
        System.IO.File.WriteAllText(full, text, new UTF8Encoding(false));
        return full;
    }

    public void Dispose()
    {
        try
        {
            Directory.Delete(Path, recursive: true);
        }
        catch (IOException)
        {
        }
        catch (UnauthorizedAccessException)
        {
        }
    }
}

internal static class Fixtures
{
    public static string Folder => Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Fixtures");

    public static string PackFile(string name) => File.ReadAllText(Path.Combine(Folder, "pack", name), Encoding.UTF8);

    public static string ReleaseJson(string version = "1.0.2", string extra = "") =>
        "{\n" +
        "  \"name\": \"CosmioCraft\",\n" +
        $"  \"version\": \"{version}\",\n" +
        "  \"repository\": \"CosmioBeans/cosmiocraft-modpack\",\n" +
        "  \"minecraft\": \"1.21.1\",\n" +
        "  \"neoforge\": {\n" +
        "    \"version\": \"21.1.267\",\n" +
        "    \"installer_url\": \"https://maven.neoforged.net/releases/net/neoforged/neoforge/21.1.267/neoforge-21.1.267-installer.jar\",\n" +
        "    \"installer_sha256\": \"25bbe66e0000000000000000000000000000000000000000000000000000abcd\"\n" +
        "  },\n" +
        "  \"client_java\": \"21\",\n" +
        "  \"server_java\": \"25\"" + extra + "\n" +
        "}\n";

    public static Dictionary<string, string> PackTexts(string? release = null) => new()
    {
        ["release.json"] = release ?? ReleaseJson(),
        ["mods.json"] = PackFile("mods.json"),
        ["keybinds.json"] = PackFile("keybinds.json"),
        ["settings.json"] = PackFile("settings.json"),
    };

    /// <summary>A release zip laid out like build-release.py makes it.</summary>
    public static void WriteReleaseZip(string zipPath, IDictionary<string, string> texts, string packName = "CosmioCraft")
    {
        using var zip = ZipFile.Open(zipPath, ZipArchiveMode.Create);
        zip.CreateEntry(packName + "/CosmioCraft.cmd");
        foreach (var pair in texts)
        {
            var entry = zip.CreateEntry(packName + "/pack/" + pair.Key);
            using var writer = new StreamWriter(entry.Open(), new UTF8Encoding(false));
            writer.Write(pair.Value);
        }
    }
}
