using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Install;
using CosmioCraft.Migration;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using CosmioCraft.Service;
using CosmioCraft.Ui;
using Xunit;

namespace CosmioCraft.Tests;

public class TextsTests
{
    public static IEnumerable<object[]> Languages => new[] { new object[] { "en" }, new object[] { "es" } };

    private static Texts Get(string code) => Texts.All.Single(t => t.Code == code);

    /// <summary>Sample values for every kind of argument a text takes.</summary>
    private static IEnumerable<object?[]> Samples(Type[] types)
    {
        static IEnumerable<object?> For(Type type) => type switch
        {
            _ when type == typeof(int) => new object[] { 0, 1, 2, 31 },
            _ when type == typeof(long) => new object[] { 0L, 1L, 5_000_000L, 3_000_000_000L },
            _ when type == typeof(string) => new object[] { "1.2.3", string.Empty },
            _ when type == typeof(bool) => new object[] { true, false },
            _ when type == typeof(DateTimeOffset) => new object[] { new DateTimeOffset(2026, 12, 5, 18, 30, 0, TimeSpan.Zero) },
            _ when type == typeof(IReadOnlyList<string>) => new object[] { new[] { "SKlauncher" } },
            _ when type.IsEnum => Enum.GetValues(type).Cast<object>(),
            _ => throw new InvalidOperationException("No samples for " + type),
        };

        IEnumerable<object?[]> combos = new[] { Array.Empty<object?>() };
        foreach (var type in types) combos = combos.SelectMany(c => For(type).Select(v => c.Append(v).ToArray()));
        return combos;
    }

    [Theory]
    [MemberData(nameof(Languages))]
    public void EveryTextIsThereAndReadsWell(string code)
    {
        var texts = Get(code);
        foreach (var property in typeof(Texts).GetProperties().Where(p => p.DeclaringType == typeof(Texts) && p.GetIndexParameters().Length == 0 && !p.GetMethod!.IsStatic))
        {
            var value = property.GetValue(texts);
            if (value is string text)
            {
                Assert.False(string.IsNullOrWhiteSpace(text), property.Name + " is empty in " + code);
                Assert.DoesNotContain((char)0xC3, text);
                Assert.Equal(text.Trim(), text);
            }
            else if (value is Delegate function)
            {
                var types = function.GetType().GetGenericArguments().Reverse().Skip(1).Reverse().ToArray();
                foreach (var args in Samples(types))
                {
                    var result = (string)function.DynamicInvoke(args)!;
                    Assert.False(string.IsNullOrWhiteSpace(result), $"{property.Name}({string.Join(", ", args)}) is empty in {code}");
                    Assert.DoesNotContain((char)0xC3, result);
                }
            }
        }
    }

    [Fact]
    public void SpanishIsReallySpanish()
    {
        var same = typeof(Texts).GetProperties()
            .Where(p => p.PropertyType == typeof(string) && !p.GetMethod!.IsStatic)
            .Where(p => Equals(p.GetValue(Texts.English), p.GetValue(Texts.Spanish)))
            .Select(p => p.Name)
            .ToList();

        // Names that are the same in both languages.
        Assert.Equal(new[] { "NavExtras", "ExtrasLabel", "OptionSKlauncher", "Launcher" }.OrderBy(n => n), same.OrderBy(n => n));
        Assert.Contains(((char)0xE1).ToString(), Texts.Spanish.NavSettings + Texts.Spanish.InstalledVersion + Texts.Spanish.UpToDate + Texts.Spanish.Cancel + Texts.Spanish.NewestVersion + Texts.Spanish.GameFolder + Texts.Spanish.MoveThem + Texts.Spanish.JavaText);
        Assert.Equal("12,5 MB", Texts.Spanish.Size(13_107_200));
        Assert.Equal("12.5 MB", Texts.English.Size(13_107_200));
    }

    [Fact]
    public void TheLanguageFollowsTheSettingOrWindows()
    {
        Assert.Same(Texts.English, Texts.For("en"));
        Assert.Same(Texts.Spanish, Texts.For("es"));
        Assert.Contains(Texts.For(null), Texts.All);
    }

    [Theory]
    [MemberData(nameof(Languages))]
    public void ProblemsGetPlainMessages(string code)
    {
        var t = Get(code);
        var problems = new Exception[]
        {
            new GameOpenException(new[] { "SKlauncher" }, game: false),
            new InstallProblem(InstallProblemKind.NotEnoughSpace, "x", (5_000_000_000L, 1_000_000L)),
            new InstallProblem(InstallProblemKind.NoMinecraftFolder, "x", @"C:\mc"),
            new InstallProblem(InstallProblemKind.NeoForgeFailed, "x", new NeoForgeRun(false, 1, "log", Array.Empty<string>())),
            new DownloadException("https://cdn.modrinth.com/x", "the site answered 503") ,
            new DownloadException("https://api.github.com/x", "limit", permanent: true) { RateLimitResets = DateTimeOffset.UtcNow },
            new HttpRequestException("no route"),
            new PackDataException("mods.json", "is broken"),
            new NeedsNewerAppException("2.0.0", "1.5.0"),
            new IOException("in use"),
            new CleanReinstallFailedException(new IOException("in use"), putBack: false, @"C:\old"),
        };
        foreach (var e in problems)
        {
            Assert.True(Problems.IsExpected(e), e.GetType().Name);
            var text = Problems.Describe(e, t);
            Assert.False(string.IsNullOrWhiteSpace(text));
            Assert.NotEqual(t.Unexpected, text);
        }

        Assert.Contains("SKlauncher", Problems.Describe(problems[0], t));
        Assert.Contains(@"C:\mc", Problems.Describe(problems[2], t));
        Assert.Contains(@"C:\old", Problems.Describe(problems[10], t));
        Assert.False(Problems.IsExpected(new NullReferenceException()));
        Assert.Equal(t.Unexpected, Problems.Describe(new NullReferenceException(), t));
    }
}

public class UiTests
{
    /// <summary>
    /// Builds the window for a few situations in both languages and draws every page. Set COSMIOCRAFT_SCREENSHOTS
    /// to a folder to keep the pictures.
    /// </summary>
    [Fact]
    public async Task EveryPageDrawsInBothLanguages()
    {
        using var fresh = new ServiceRig();
        var freshStatus = await fresh.RefreshAsync();
        using var installed = new ServiceRig();
        installed.SetUpMinecraftLauncher();
        await installed.InstallAsync(LauncherKind.Official, "gamma");
        File.Delete(Path.Combine(installed.Settings.GameDir!, "mods", "beta.jar"));
        var installedStatus = await installed.RefreshAsync();
        using var offline = new ServiceRig();
        offline.GitHubDown = true;
        var offlineStatus = await offline.RefreshAsync();
        Assert.Equal(MainAction.Install, freshStatus.Action);
        Assert.Equal(MainAction.Repair, installedStatus.Action);

        var folder = Environment.GetEnvironmentVariable("COSMIOCRAFT_SCREENSHOTS");
        if (folder != null) Directory.CreateDirectory(folder);
        var drawn = 0;
        RunOnUiThread(() =>
        {
            try
            {
                foreach (var code in new[] { "en", "es" })
                {
                    Texts.Use(code);
                    drawn += Draw(fresh.Service, freshStatus, code + "-fresh", folder, null);
                    drawn += Draw(installed.Service, installedStatus, code + "-installed", folder, form => form.AddNote(new Note("Found the pack in C:\\Games.", "Review", () => { })));
                    drawn += Draw(offline.Service, offlineStatus, code + "-offline", folder, null);
                }
            }
            finally
            {
                Texts.Use(null);
            }
        });
        Assert.Equal(2 * 3 * 9, drawn);
    }

    [Fact]
    public void TheCleanUpListShowsWhatWasFound()
    {
        using var rig = new ServiceRig();
        var folder = Environment.GetEnvironmentVariable("COSMIOCRAFT_SCREENSHOTS");
        RunOnUiThread(() =>
        {
            using var form = Open(rig.Service);
            form.CleanUp.Fill(new[]
            {
                new Leftover { Kind = LeftoverKind.ReleaseDownload, Path = @"C:\Users\Player\Downloads\CosmioCraft-1.0.2.zip", Size = 41_000, TickedByDefault = true },
                new Leftover { Kind = LeftoverKind.NeoForgeProfile, Path = @"C:\Users\Player\AppData\Roaming\.minecraft\launcher_profiles.json", ProfileKey = "NeoForge", ProfileName = "NeoForge", TickedByDefault = true },
                new Leftover { Kind = LeftoverKind.OtherGameFolder, Path = @"C:\Users\Player\AppData\Roaming\.minecraft\instances\Old copy", Size = 900_000_000, Worlds = 2, Screenshots = 14 },
            });
            form.Show(form.CleanUp);
            Save(form, folder, "en-cleanup");
        });
    }

    [Fact]
    public async Task TheDialogsDrawInBothLanguages()
    {
        using var rig = new ServiceRig();
        var pack = (await rig.RefreshAsync()).Pack!;
        var folder = Environment.GetEnvironmentVariable("COSMIOCRAFT_SCREENSHOTS");
        var shown = new List<string>();
        RunOnUiThread(() =>
        {
            try
            {
                foreach (var code in new[] { "en", "es" })
                {
                    Texts.Use(code);
                    var t = Texts.Current;
                    var n = 0;
                    Dialogs.Presenter = form =>
                    {
                        form.StartPosition = System.Windows.Forms.FormStartPosition.Manual;
                        form.Location = new Point(-20000, -20000);
                        form.Show();
                        System.Windows.Forms.Application.DoEvents();
                        Save(form, folder, $"{code}-dialog-{++n}");
                        shown.Add(form.Text);
                        form.Hide();
                        return System.Windows.Forms.DialogResult.Cancel;
                    };
                    Dialogs.Ask(null!, t.ForeignTitle, t.ForeignText(2, "other.jar\nmore.jar"), t.MoveThem, t.LeaveThem, withCancel: true);
                    Dialogs.Error(null, t.NeoForgeFailed, "System.IO.IOException: in use\n   at Somewhere()", (t.OpenLog, () => { }));
                    Dialogs.ChooseFolder(null!, new[] { @"C:\Users\Player\AppData\Roaming\.minecraft\instances\CosmioCraft", @"D:\Games\CosmioCraft" });
                    Dialogs.ChooseLauncher(null!, rig.Service, pack, LauncherKind.Other, rig.Temp.Path);
                    Dialogs.ChooseExtras(null!, Install.Extras.Plan(pack.Extras, null, chooseAgain: false));
                }
            }
            finally
            {
                Dialogs.Presenter = null;
                Texts.Use(null);
            }
        });
        Assert.Equal(10, shown.Count);
    }

    private static int Draw(PackService service, PackStatus status, string name, string? folder, Action<MainForm>? extra)
    {
        using var form = Open(service);
        form.Present(status);
        extra?.Invoke(form);
        var count = 0;
        foreach (var (pageName, page) in form.AllPages)
        {
            form.Show(page);
            Save(form, folder, $"{name}-{++count}-{pageName.Replace(' ', '-')}");
        }

        return count;
    }

    /// <summary>The window, shown far off-screen: controls only paint once their window is shown.</summary>
    private static MainForm Open(PackService service)
    {
        var form = new MainForm(service, checkOnStart: false)
        {
            StartPosition = System.Windows.Forms.FormStartPosition.Manual,
            Location = new Point(-20000, -20000),
            ShowInTaskbar = false,
        };
        form.Show();
        System.Windows.Forms.Application.DoEvents();
        return form;
    }

    private static void Save(System.Windows.Forms.Form form, string? folder, string name)
    {
        form.PerformLayout();
        System.Windows.Forms.Application.DoEvents();
        using var bitmap = new Bitmap(form.Width, form.Height);
        form.DrawToBitmap(bitmap, new Rectangle(Point.Empty, form.Size));
        if (folder != null) bitmap.Save(Path.Combine(folder, name + ".png"), ImageFormat.Png);
    }

    private static void RunOnUiThread(Action action)
    {
        Exception? failure = null;
        var thread = new Thread(() =>
        {
            try
            {
                action();
            }
            catch (Exception e)
            {
                failure = e;
            }
        });
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join();
        if (failure != null) throw new Xunit.Sdk.XunitException(failure.ToString());
    }
}
