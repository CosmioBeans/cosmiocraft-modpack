using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using CosmioCraft.Defaults;
using CosmioCraft.Install;
using CosmioCraft.Launchers;
using CosmioCraft.Logging;
using CosmioCraft.Migration;
using CosmioCraft.Platform;
using CosmioCraft.Service;
using CosmioCraft.Text;
using CosmioCraft.Uninstall;

namespace CosmioCraft.Ui;

internal sealed class ControlsPage : Page
{
    private readonly Button reset;
    private readonly WrapLabel result;
    private readonly ListView clashes;
    private readonly WrapLabel noClashes;

    public ControlsPage(MainForm main)
        : base(main, Texts.Current.ControlsTitle)
    {
        Add(Look.Para(T.ControlsIntro, 12));
        reset = Add(Look.Button(T.ResetKeys, async (_, _) => await ResetAsync()));
        reset.Anchor = AnchorStyles.Left;
        result = Add(Look.Para(string.Empty));
        Add(Look.Section(T.ClashesTitle));
        noClashes = Add(Look.Para(T.NoClashes));
        clashes = Add(new ListView
        {
            View = View.Details,
            FullRowSelect = true,
            HeaderStyle = ColumnHeaderStyle.Nonclickable,
            Height = 200,
            Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top,
            Margin = new Padding(0, 0, 0, 8),
        });
        clashes.Columns.Add(T.KeyColumn, 140);
        clashes.Columns.Add(T.UsedByColumn, 480);
        var refresh = Add(Look.Button(T.Refresh, (_, _) => FillClashes()));
        refresh.Anchor = AnchorStyles.Left;
    }

    public override void ShowStatus(PackStatus? s)
    {
        reset.Enabled = s?.Installed == true && s.Pack != null;
        result.Visible = result.Text.Length > 0;
        FillClashes();
    }

    /// <summary>"key.keyboard.r" as "R", "key.mouse.left" as "mouse left".</summary>
    private static string KeyName(string key)
    {
        var name = key.StartsWith("key.keyboard.", StringComparison.Ordinal) ? key.Substring(13)
            : key.StartsWith("key.mouse.", StringComparison.Ordinal) ? "mouse " + key.Substring(10)
            : key;
        return name.Length == 1 ? name.ToUpperInvariant() : name.Replace('.', ' ');
    }

    private void FillClashes()
    {
        IReadOnlyList<KeyClash> list;
        try
        {
            list = Service.Clashes();
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Couldn't read options.txt: " + e.Message);
            list = Array.Empty<KeyClash>();
        }

        clashes.BeginUpdate();
        clashes.Items.Clear();
        foreach (var clash in list)
        {
            clashes.Items.Add(new ListViewItem(new[] { KeyName(clash.Key), string.Join(", ", clash.Names.Select(n => n.StartsWith("key.", StringComparison.Ordinal) ? n.Substring(4) : n)) }));
        }

        clashes.EndUpdate();
        clashes.Visible = list.Count > 0;
        noClashes.Visible = list.Count == 0 && Main.Status?.Installed == true;
    }

    private async Task ResetAsync()
    {
        var pack = Main.Status?.Pack;
        if (pack is null) return;
        if (Dialogs.Ask(Main, T.ControlsTitle, T.ResetKeysAsk, T.ResetKeys, T.Cancel) != DialogResult.Yes) return;
        DefaultsReport? report = null;
        if (await Main.RunAsync(T.ResetKeys, async (_, _) => report = await Task.Run(() => Service.ResetKeys(pack)), canStop: false) && report != null)
        {
            result.Text = T.KeysReset(report.KeysChanged);
            result.Visible = true;
        }

        FillClashes();
    }
}

internal sealed class MemoryPage : Page
{
    private readonly WrapLabel message;
    private readonly TableLayoutPanel controls;
    private readonly Label value;
    private readonly TrackBar slider;
    private readonly WrapLabel suggestion;
    private readonly WrapLabel result;
    private int total;

    public MemoryPage(MainForm main)
        : base(main, Texts.Current.MemoryTitle)
    {
        Add(Look.Para(T.MemoryIntro, 12));
        message = Add(Look.Para(string.Empty));
        controls = AddColumn();
        value = new Label { AutoSize = true, Font = Look.Big, UseMnemonic = false, Margin = new Padding(0, 0, 0, 4) };
        slider = new TrackBar { Minimum = Memory.Min, Maximum = Memory.Max, TickFrequency = 1, SmallChange = 1, LargeChange = 2, Width = 380, Margin = new Padding(0, 0, 0, 4) };
        slider.ValueChanged += (_, _) => value.Text = T.MemoryOf(slider.Value, total);
        suggestion = Look.Para(string.Empty);
        var save = Look.Button(T.Save, async (_, _) => await SaveAsync());
        save.Anchor = AnchorStyles.Left;
        controls.Controls.Add(value);
        controls.Controls.Add(slider);
        controls.Controls.Add(suggestion);
        controls.Controls.Add(save);
        result = Add(Look.Para(string.Empty));
    }

    public override void ShowStatus(PackStatus? s)
    {
        string text;
        if (s?.Installed != true) text = T.NotInstalledYet;
        else if (s.Launcher == LauncherKind.Other) text = T.MemoryOtherLauncher;
        else if (s.ProfileMissing) text = T.MemoryNoInstallation;
        else text = string.Empty;
        message.Text = text;
        message.Visible = text.Length > 0;
        controls.Visible = text.Length == 0;
        result.Visible = result.Text.Length > 0;
        if (!controls.Visible) return;

        total = Service.TotalMemoryGB;
        slider.Maximum = Math.Max(Memory.Min + 1, Memory.MaxGB(total));
        slider.Value = Math.Min(slider.Maximum, Memory.DefaultChoice(s!.MemoryGB, total));
        value.Text = T.MemoryOf(slider.Value, total);
        suggestion.Text = T.MemorySuggested(Memory.SuggestGB(total));
    }

    private async Task SaveAsync()
    {
        var gb = slider.Value;
        var saved = false;
        if (await Main.RunAsync(T.Save, async (_, _) => saved = await Task.Run(() => Service.SetMemory(gb)), canStop: false))
        {
            result.Text = saved ? T.MemorySaved(gb) : T.MemoryNoInstallation;
            result.Visible = true;
            if (saved && Main.Status != null) Main.Status.MemoryGB = gb;
            Main.Rerender();
        }
    }
}

internal sealed class RepairPage : Page
{
    private readonly Button check;
    private readonly Button repair;
    private readonly WrapLabel result;
    private readonly Button clean;
    private readonly TableLayoutPanel backup;
    private readonly WrapLabel backupText;

    public RepairPage(MainForm main)
        : base(main, Texts.Current.RepairTitle)
    {
        Add(Look.Para(T.RepairIntro, 12));
        check = Look.Button(T.CheckFiles, async (_, _) =>
        {
            Main.ClearNotes();
            await Main.RefreshAsync();
        });
        repair = Look.Button(T.Repair, async (_, _) => await Main.RepairAsync());
        Add(Look.Row(check, repair));
        result = Add(Look.Para(string.Empty));

        Add(Look.Section(T.CleanTitle));
        Add(Look.Para(T.CleanIntro, 12));
        clean = Add(Look.Button(T.CleanButton, async (_, _) => await Main.CleanReinstallAsync()));
        clean.Anchor = AnchorStyles.Left;

        backup = AddColumn();
        backup.Margin = new Padding(0, 16, 0, 0);
        backupText = Look.Para(string.Empty);
        backup.Controls.Add(backupText);
        backup.Controls.Add(Look.Row(
            Look.Button(T.RemoveOld, async (_, _) => await RemoveOldAsync()),
            Look.Button(T.OpenOld, (_, _) =>
            {
                if (Service.Settings.ReinstallBackup is string old) Look.Open(old);
            })));
    }

    public override void ShowStatus(PackStatus? s)
    {
        var installed = s?.Installed == true && s.Pack != null;
        check.Enabled = true;
        repair.Enabled = installed;
        clean.Enabled = installed;
        if (installed && s!.Check != null && s.Action != MainAction.Update)
        {
            var mods = s.Check.Mods;
            result.Text = T.FilesSummary(mods.Keep.Count, mods.ToGet.Count, mods.Theirs.Count) + (s.Action == MainAction.UpToDate ? " " + T.NothingToRepair : string.Empty);
        }
        else
        {
            result.Text = s?.Installed == true ? string.Empty : T.NotInstalledYet;
        }

        result.Visible = result.Text.Length > 0;
        var old = Service.Settings.ReinstallBackup;
        if (old != null && !Directory.Exists(old))
        {
            Service.Settings.ReinstallBackup = null;
            Service.Settings.Save();
            old = null;
        }

        backup.Visible = old != null;
        if (old != null) backupText.Text = T.ReinstallPending(old);
    }

    private async Task RemoveOldAsync()
    {
        var removed = false;
        if (await Main.RunAsync(T.RemoveOld, async (_, _) => removed = await Task.Run(() => Service.RemoveReinstallBackup(RecycleBin.Send)), canStop: false) && removed)
        {
            Main.AddNote(new Note(T.OldRemoved));
            Main.Rerender();
        }
    }
}

internal sealed class CleanUpPage : Page
{
    private readonly ListView list;
    private readonly Button remove;
    private readonly WrapLabel result;

    public CleanUpPage(MainForm main)
        : base(main, Texts.Current.CleanUpTitle)
    {
        Add(Look.Para(T.CleanUpIntro, 12));
        var scan = Add(Look.Button(T.Scan, async (_, _) => await ScanAsync()));
        scan.Anchor = AnchorStyles.Left;
        list = Add(new ListView
        {
            View = View.Details,
            CheckBoxes = true,
            FullRowSelect = true,
            HeaderStyle = ColumnHeaderStyle.Nonclickable,
            Height = 260,
            Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top,
            Margin = new Padding(0, 4, 0, 8),
            Visible = false,
        });
        list.Columns.Add(T.WhatColumn, 190);
        list.Columns.Add(T.WhereColumn, 360);
        list.Columns.Add(T.SizeColumn, 80, HorizontalAlignment.Right);
        list.ItemChecked += (_, _) => remove!.Enabled = list.CheckedItems.Count > 0;
        remove = Add(Look.Button(T.RemoveTicked, async (_, _) => await RemoveAsync()));
        remove.Anchor = AnchorStyles.Left;
        remove.Visible = false;
        result = Add(Look.Para(string.Empty));
        result.Visible = false;
    }

    public override void ShowStatus(PackStatus? s)
    {
    }

    /// <summary>Shows a scan's results, with the usual items ticked.</summary>
    public void Fill(IReadOnlyList<Leftover> found)
    {
        list.BeginUpdate();
        list.Items.Clear();
        foreach (var item in found)
        {
            var what = T.LeftoverKindName(item.Kind) + (item.Kind == LeftoverKind.OtherGameFolder ? " (" + T.FolderContents(item.Worlds, item.Screenshots) + ")" : string.Empty);
            var where = item.Kind == LeftoverKind.NeoForgeProfile ? item.ProfileName + "  (" + Path.GetFileName(item.Path) + ")" : item.Path;
            var size = item.Kind == LeftoverKind.NeoForgeProfile ? string.Empty : T.Size(item.Size);
            list.Items.Add(new ListViewItem(new[] { what, where, size }) { Checked = item.TickedByDefault, Tag = item, ToolTipText = item.Path });
        }

        list.EndUpdate();
        list.Visible = found.Count > 0;
        remove.Visible = found.Count > 0;
        remove.Enabled = list.CheckedItems.Count > 0;
        result.Text = found.Count == 0 ? T.NothingFound : string.Empty;
        result.Visible = result.Text.Length > 0;
    }

    private async Task ScanAsync()
    {
        IReadOnlyList<Leftover>? found = null;
        if (await Main.RunAsync(T.Scan, async (_, _) => found = await Task.Run(() => Service.ScanLeftovers(LeftoverPlaces.ForThisPc(), Main.Status?.Pack)), canStop: false) && found != null)
        {
            Fill(found);
        }
    }

    private async Task RemoveAsync()
    {
        var ticked = list.CheckedItems.Cast<ListViewItem>().Select(i => (Leftover)i.Tag).ToList();
        if (ticked.Count == 0) return;
        if (ticked.Any(l => l.Kind == LeftoverKind.OtherGameFolder)
            && Dialogs.Ask(Main, T.CleanUpTitle, T.GameFolderTickedAsk, T.RemoveTicked, T.Cancel) != DialogResult.Yes)
        {
            return;
        }

        (int Removed, int Failed) counts = default;
        if (await Main.RunAsync(T.RemoveTicked, async (_, _) => counts = await Task.Run(() => Service.RemoveLeftovers(ticked, RecycleBin.Send)), canStop: false))
        {
            await ScanAsync();
            result.Text = T.LeftoversRemoved(counts.Removed, counts.Failed);
            result.Visible = true;
        }
    }
}

internal sealed class UninstallPage : Page
{
    private readonly WrapLabel message;
    private readonly CheckBox removeInstallation;
    private readonly CheckBox removeFolder;
    private readonly CheckBox keepThings;
    private readonly CheckBox removeMods;
    private readonly Button uninstall;
    private readonly WrapLabel result;

    public UninstallPage(MainForm main)
        : base(main, Texts.Current.UninstallTitle)
    {
        Add(Look.Para(T.UninstallIntro, 12));
        message = Add(Look.Para(string.Empty));
        CheckBox Choice(string text, int indent = 0) => Add(new CheckBox
        {
            Text = text,
            AutoSize = true,
            Checked = true,
            UseMnemonic = false,
            Margin = new Padding(indent, 2, 0, 2),
        });
        removeInstallation = Choice(T.RemoveInstallation);
        removeFolder = Choice(T.RemoveGameFolder);
        keepThings = Choice(T.KeepThings, 20);
        removeMods = Choice(T.RemovePackMods);
        removeFolder.CheckedChanged += (_, _) => keepThings.Enabled = removeFolder.Checked;
        uninstall = Add(Look.Button(T.UninstallButton, async (_, _) => await UninstallAsync()));
        uninstall.Anchor = AnchorStyles.Left;
        uninstall.Margin = new Padding(0, 12, 0, 8);
        result = Add(Look.Para(string.Empty));

        Add(Look.Section(AppInfo.Name));
        Add(Look.Para(T.AppItself));
        var apps = Add(Look.Button(T.OpenAppsFeatures, (_, _) => Look.Open("ms-settings:appsfeatures")));
        apps.Anchor = AnchorStyles.Left;
    }

    public override void ShowStatus(PackStatus? s)
    {
        var dir = Service.Settings.GameDir;
        var exists = dir != null && Directory.Exists(dir);
        var own = exists && Uninstaller.IsOwnFolder(dir!, Service.MinecraftDir);
        bool hasProfile;
        try
        {
            hasProfile = new LauncherProfiles(Service.MinecraftDir).HasPackProfile;
        }
        catch (LauncherFileException)
        {
            hasProfile = false;
        }

        removeInstallation.Visible = hasProfile;
        removeFolder.Visible = own;
        keepThings.Visible = own;
        removeMods.Visible = exists && !own;
        var anything = hasProfile || exists;
        uninstall.Enabled = anything;
        message.Text = anything ? string.Empty : T.NothingToRemove;
        message.Visible = !anything;
        result.Visible = result.Text.Length > 0;
    }

    private async Task UninstallAsync()
    {
        if (Dialogs.Ask(Main, T.UninstallTitle, T.UninstallAsk, T.UninstallButton, T.Cancel) != DialogResult.Yes) return;
        var choices = new UninstallChoices
        {
            RemoveLauncherInstallation = removeInstallation.Visible && removeInstallation.Checked,
            RemoveGameFolder = removeFolder.Visible && removeFolder.Checked,
            KeepPlayersThings = keepThings.Checked,
            RemovePackMods = removeMods.Visible && removeMods.Checked,
        };
        var keptRoot = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), AppInfo.PackName + " (kept)");
        UninstallResult? done = null;
        if (await Main.RunAsync(T.UninstallButton, async (_, _) => done = await Task.Run(() => Service.Uninstall(choices, keptRoot, RecycleBin.Send)), canStop: false) && done != null)
        {
            var lines = new List<string>();
            if (done.RemovedInstallation) lines.Add(T.RemovedInstallation);
            if (done.KeptIn != null && done.Kept.Count > 0) lines.Add(T.KeptIn(done.KeptIn));
            if (done.GameFolderRemoved) lines.Add(T.FolderRemoved);
            if (done.GameFolderLeft != null) lines.Add(T.FolderLeft(done.GameFolderLeft));
            if (done.ModsRemoved > 0) lines.Add(T.ModsRemoved(done.ModsRemoved));
            if (done.ModsLeftIn != null) lines.Add(T.ModsLeft(done.ModsLeftIn));
            result.Text = string.Join("\n", lines);
            result.Visible = lines.Count > 0;
            Main.ClearNotes();
            await Main.RefreshAsync();
        }
    }
}

internal sealed class SettingsPage : Page
{
    private readonly ComboBox language;
    private readonly WrapLabel where;
    private readonly WrapLabel minecraft;

    public SettingsPage(MainForm main)
        : base(main, Texts.Current.SettingsTitle)
    {
        Add(Look.Section(T.LanguageLabel)).Margin = new Padding(0, 0, 0, 6);
        language = Add(new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = 220, Anchor = AnchorStyles.Left, Margin = new Padding(0, 0, 0, 8) });
        language.Items.Add(T.LanguageAuto);
        foreach (var texts in Texts.All) language.Items.Add(texts.Name);
        var chosen = Service.Settings.Language;
        language.SelectedIndex = chosen is null ? 0 : 1 + Texts.All.ToList().FindIndex(x => x.Code == chosen);
        language.SelectionChangeCommitted += (_, _) =>
        {
            var code = language.SelectedIndex <= 0 ? null : Texts.All[language.SelectedIndex - 1].Code;
            if (code == Service.Settings.Language) return;
            Service.Settings.Language = code;
            Service.Settings.Save();
            Texts.Use(code);
            Main.RestartWindow();
        };

        Add(Look.Section(T.WhereLabel));
        where = Add(Look.Para(string.Empty, 4));
        var change = Add(Look.Button(T.ChangeWhere, async (_, _) => await ChangeWhereAsync()));
        change.Anchor = AnchorStyles.Left;
        Add(Look.Para(T.ChangeWhereNote));

        Add(Look.Section(T.MinecraftFolderLabel));
        minecraft = Add(Look.Para(string.Empty, 4));
        Add(Look.Row(
            Look.Button(T.Change, async (_, _) => await ChangeMinecraftAsync()),
            Look.Button(T.UseDefault, async (_, _) => await SetMinecraftAsync(null))));

        Add(Look.Section(T.LogsLabel));
        var logs = Add(Look.Button(T.OpenLogs, (_, _) =>
        {
            Directory.CreateDirectory(AppPaths.Logs);
            Look.Open(AppPaths.Logs);
        }));
        logs.Anchor = AnchorStyles.Left;
    }

    public override void ShowStatus(PackStatus? s)
    {
        var settings = Service.Settings;
        where.Text = settings.Launcher is LauncherKind l && settings.GameDir is string dir ? T.LauncherName(l) + "\n" + dir : T.NotInstalled;
        minecraft.Text = Service.MinecraftDir;
    }

    private async Task ChangeWhereAsync()
    {
        var picked = Dialogs.ChooseLauncher(Main, Service, Main.Status?.Pack, Service.Settings.Launcher, Service.Settings.GameDir);
        if (picked is null) return;
        Service.Settings.Launcher = picked.Value.Launcher;
        Service.Settings.GameDir = picked.Value.GameDir;
        Service.Settings.Save();
        Log.Info($"The pack's place changed to {picked.Value.GameDir} ({picked.Value.Launcher.ToId()}).");
        Main.ClearNotes();
        await Main.RefreshAsync();
    }

    private async Task ChangeMinecraftAsync()
    {
        var picked = Dialogs.PickFolder(Main, T.MinecraftFolderLabel, Service.MinecraftDir);
        if (picked != null) await SetMinecraftAsync(picked);
    }

    private async Task SetMinecraftAsync(string? folder)
    {
        if (folder != null && string.Equals(Path.GetFullPath(folder).TrimEnd('\\'), Game.GameFolders.MinecraftDir.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) folder = null;
        if (folder == Service.Settings.MinecraftDir) return;
        Service.Settings.MinecraftDir = folder;
        Service.Settings.Save();
        Log.Info("Minecraft folder: " + Service.MinecraftDir);
        Main.ClearNotes();
        await Main.RefreshAsync();
    }
}

internal sealed class AboutPage : Page
{
    private readonly Label whatsNew;
    private readonly TextBox notes;

    public AboutPage(MainForm main)
        : base(main, Texts.Current.AboutTitle)
    {
        Add(Look.Para(T.AppVersion(AppInfo.Version), 4));
        var link = Add(new LinkLabel { Text = T.ProjectPage, AutoSize = true, UseMnemonic = false, Margin = new Padding(0, 0, 0, 12) });
        link.LinkClicked += (_, _) => Look.Open("https://github.com/" + AppInfo.Repository);
        Add(Look.Para(T.Privacy, 4));
        whatsNew = Add(Look.Section(string.Empty));
        notes = Add(new TextBox
        {
            Multiline = true,
            ReadOnly = true,
            ScrollBars = ScrollBars.Vertical,
            Height = 240,
            Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top,
            BackColor = System.Drawing.SystemColors.Window,
        });
    }

    public override void ShowStatus(PackStatus? s)
    {
        var version = s?.Latest?.Version ?? s?.Pack?.Version;
        whatsNew.Visible = version != null;
        notes.Visible = version != null;
        if (version is null) return;
        whatsNew.Text = T.WhatsNew(version);
        var text = s?.Latest?.Notes;
        notes.Text = string.IsNullOrWhiteSpace(text) ? T.NoNotes : PlainNotes.FromMarkdown(text!);
    }
}
