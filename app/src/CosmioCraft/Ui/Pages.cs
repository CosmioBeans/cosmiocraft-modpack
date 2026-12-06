using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using CosmioCraft.Install;
using CosmioCraft.Service;

namespace CosmioCraft.Ui;

/// <summary>One page of the window: a title and a column of controls that scrolls when the window is small.</summary>
internal abstract class Page : UserControl
{
    protected Page(MainForm main, string title)
    {
        Main = main;
        Dock = DockStyle.Fill;
        AutoScroll = true;
        Padding = new Padding(24, 16, 24, 16);
        BackColor = SystemColors.Window;
        Body = Look.Column();
        Controls.Add(Body);
        Body.Controls.Add(Look.Title(title));
    }

    protected Texts T { get; } = Texts.Current;

    protected MainForm Main { get; }

    protected PackService Service => Main.Service;

    protected TableLayoutPanel Body { get; }

    /// <summary>Shows the result of the last check (null before the first one).</summary>
    public abstract void ShowStatus(PackStatus? status);

    protected TControl Add<TControl>(TControl control)
        where TControl : Control
    {
        Body.Controls.Add(control);
        return control;
    }

    /// <summary>A column inside the page, for parts that are filled again on every check.</summary>
    protected TableLayoutPanel AddColumn()
    {
        var column = Look.Column();
        column.Dock = DockStyle.None;
        column.Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top;
        return Add(column);
    }

    protected static void Clear(Control parent)
    {
        var old = parent.Controls.Cast<Control>().ToList();
        parent.Controls.Clear();
        foreach (var control in old) control.Dispose();
    }
}

internal sealed class HomePage : Page
{
    private readonly TableLayoutPanel notes;
    private readonly Label installed;
    private readonly Label newest;
    private readonly Label folder;
    private readonly Label launcher;
    private readonly Label memory;
    private readonly Label extras;
    private readonly WrapLabel summary;
    private readonly Button action;
    private readonly Button openFolder;
    private readonly WrapLabel hint;

    public HomePage(MainForm main)
        : base(main, AppInfo.PackName)
    {
        notes = AddColumn();

        var grid = new TableLayoutPanel
        {
            ColumnCount = 2,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top,
            Margin = new Padding(0, 4, 0, 12),
        };
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        Label Row(string name)
        {
            grid.Controls.Add(new Label { Text = name, AutoSize = true, Font = Look.Bold, Margin = new Padding(0, 3, 24, 3), UseMnemonic = false });
            var value = new WrapLabel { Margin = new Padding(0, 3, 0, 3) };
            grid.Controls.Add(value);
            return value;
        }

        installed = Row(T.InstalledVersion);
        newest = Row(T.NewestVersion);
        folder = Row(T.GameFolder);
        launcher = Row(T.Launcher);
        memory = Row(T.MemoryLabel);
        extras = Row(T.ExtrasLabel);
        Add(grid);

        summary = Add(Look.Para(string.Empty, 12));
        action = Look.Button(T.ActionCheckAgain, async (_, _) => await OnAction(), big: true);
        action.Margin = new Padding(0, 0, 12, 8);
        openFolder = Look.Button(T.OpenGameFolder, (_, _) =>
        {
            if (Main.Status?.GameDir is string dir && Directory.Exists(dir)) Look.Open(dir);
        });
        openFolder.Anchor = AnchorStyles.Left;
        Add(Look.Row(action, openFolder));
        hint = Add(Look.Para(string.Empty));
        ShowStatus(null);
    }

    public override void ShowStatus(PackStatus? s)
    {
        SuspendLayout();
        Clear(notes);
        foreach (var note in Main.Notes.Concat(StatusNotes(s))) AddNote(note);

        var t = T;
        installed.Text = s?.InstalledVersion ?? (s is null ? "-" : t.NotInstalled);
        newest.Text = s?.Pack?.Version ?? (s is null ? "-" : t.NotKnown);
        folder.Text = s?.GameDir ?? "-";
        launcher.Text = s?.Launcher is LauncherKind l ? t.LauncherName(l) : "-";
        memory.Text = s?.Launcher is LauncherKind k && k != LauncherKind.Other && s.MemoryGB is int gb ? t.Gb(gb) : "-";
        if (s?.Installed == true && s.Pack != null)
        {
            var chosen = new HashSet<string>(s.CurrentExtras, StringComparer.OrdinalIgnoreCase);
            var names = s.Pack.Extras.Where(e => chosen.Contains(e.Slug)).Select(e => e.Name).ToList();
            extras.Text = names.Count > 0 ? string.Join(", ", names) : t.NoExtras;
        }
        else
        {
            extras.Text = "-";
        }

        // Without pack data nothing can be installed: the button checks again instead.
        var action = s?.Pack is null ? MainAction.UpToDate : s.Action;
        summary.Text = s?.Installed == true && s.Check != null && action != MainAction.Update
            ? t.FilesSummary(s.Check.Mods.Keep.Count, s.Check.Mods.ToGet.Count, s.Check.Mods.Theirs.Count) + (action == MainAction.UpToDate ? " " + t.UpToDate : string.Empty)
            : string.Empty;
        summary.Visible = summary.Text.Length > 0;

        this.action.Text = action switch
        {
            MainAction.Install => t.ActionInstall,
            MainAction.Update => t.ActionUpdate(s!.Pack!.Version),
            MainAction.Repair => t.ActionRepair,
            _ => t.ActionCheckAgain,
        };
        this.action.Enabled = action == MainAction.UpToDate || s?.Pack != null;
        openFolder.Visible = s?.GameDir is string dir && Directory.Exists(dir);
        hint.Text = s is null ? string.Empty
            : s.Installed && s.Launcher is LauncherKind kind ? t.PlayHint(kind)
            : s.Pack != null ? t.FirstInstallHint
            : string.Empty;
        hint.Visible = hint.Text.Length > 0;
        ResumeLayout();
    }

    private IEnumerable<Note> StatusNotes(PackStatus? s)
    {
        if (s is null) yield break;
        var t = T;
        if (s.NeedsNewerApp is { } newer)
        {
            yield return new Note(t.NeedsNewerApp(newer.PackVersion), t.OpenDownloadPage, () => Look.Open($"https://github.com/{AppInfo.Repository}/releases"));
        }

        if (s.Pack is null) yield return new Note(t.NoPackData);
        else if (s.Offline is { } offline) yield return new Note(t.Offline(Problems.Short(offline)));
        if (s.AheadOfPack) yield return new Note(t.AheadOfPack);
        if (Service.Settings.ReinstallBackup is string old && Directory.Exists(old))
        {
            yield return new Note(t.ReinstallPending(old), t.NavRepair, () => Main.Show(Main.Repair));
        }

        if (s.Action == MainAction.Update) yield return new Note(t.UpdateReady(s.Pack!.Version));
        if (s.Action == MainAction.Repair && s.ProfileMissing) yield return new Note(t.ProfileMissing);
        if (s.Action == MainAction.Repair && s.Check?.NeedNeoForge == true) yield return new Note(t.NeoForgeMissing);
    }

    private void AddNote(Note note)
    {
        var box = new TableLayoutPanel
        {
            ColumnCount = 1,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top,
            BackColor = SystemColors.Info,
            ForeColor = SystemColors.InfoText,
            Padding = new Padding(10, 8, 10, 4),
            Margin = new Padding(0, 0, 0, 8),
        };
        box.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        box.Controls.Add(Look.Para(note.Text, 4));
        if (note.Button != null && note.Click != null)
        {
            var button = Look.Button(note.Button, (_, _) => note.Click());
            button.BackColor = SystemColors.Control;
            box.Controls.Add(button);
        }

        notes.Controls.Add(box);
    }

    private async System.Threading.Tasks.Task OnAction()
    {
        switch (Main.Status?.Pack is null ? MainAction.UpToDate : Main.Status.Action)
        {
            case MainAction.Install:
            case MainAction.Update:
                await Main.InstallAsync();
                break;
            case MainAction.Repair:
                await Main.RepairAsync();
                break;
            default:
                Main.ClearNotes();
                await Main.RefreshAsync();
                break;
        }
    }
}

internal sealed class ExtrasPage : Page
{
    private readonly WrapLabel message;
    private readonly TableLayoutPanel list;
    private readonly Button apply;
    private readonly List<(CheckBox Box, string Slug)> boxes = new();
    private HashSet<string> current = new(StringComparer.OrdinalIgnoreCase);

    public ExtrasPage(MainForm main)
        : base(main, Texts.Current.ExtrasTitle)
    {
        Add(Look.Para(T.ExtrasIntro, 12));
        message = Add(Look.Para(string.Empty));
        list = AddColumn();
        apply = Add(Look.Button(T.Apply, async (_, _) => await Main.InstallAsync(boxes.Where(b => b.Box.Checked).Select(b => b.Slug).ToList())));
        apply.Anchor = AnchorStyles.Left;
        apply.Margin = new Padding(0, 12, 0, 0);
    }

    public override void ShowStatus(PackStatus? s)
    {
        SuspendLayout();
        Clear(list);
        boxes.Clear();
        var extras = s?.Pack?.Extras.ToList() ?? new List<Pack.ModEntry>();
        message.Text = s?.Installed != true ? T.NotInstalledYet : extras.Count == 0 ? T.ExtrasNone : string.Empty;
        message.Visible = message.Text.Length > 0;
        apply.Visible = s?.Installed == true && extras.Count > 0;
        apply.Enabled = false;
        if (s?.Installed == true)
        {
            current = new HashSet<string>(s.CurrentExtras, StringComparer.OrdinalIgnoreCase);
            foreach (var extra in extras)
            {
                var box = new CheckBox { Text = extra.Name, Checked = current.Contains(extra.Slug), AutoSize = true, UseMnemonic = false, Margin = new Padding(0, 6, 0, 0) };
                box.CheckedChanged += (_, _) => apply.Enabled = boxes.Any(b => b.Box.Checked != current.Contains(b.Slug));
                list.Controls.Add(box);
                if (extra.Notes.Length > 0)
                {
                    var note = Look.Para(extra.Notes, 2);
                    note.Margin = new Padding(20, 0, 0, 2);
                    list.Controls.Add(note);
                }
                boxes.Add((box, extra.Slug));
            }
        }

        ResumeLayout();
    }
}
