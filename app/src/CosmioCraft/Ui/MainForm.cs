using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using CosmioCraft.Install;
using CosmioCraft.Logging;
using CosmioCraft.Migration;
using CosmioCraft.Pack;
using CosmioCraft.Platform;
using CosmioCraft.Service;

namespace CosmioCraft.Ui;

/// <summary>A line of news on the home page, maybe with a button.</summary>
internal sealed class Note
{
    public Note(string text, string? button = null, Action? click = null)
    {
        Text = text;
        Button = button;
        Click = click;
    }

    public string Text { get; }

    public string? Button { get; }

    public Action? Click { get; }
}

/// <summary>
/// The app's one window: pages on the left, the current page on the right, and a footer with the status, a
/// progress bar, Stop and Details. Long jobs run through <see cref="RunAsync"/>, which keeps one at a time.
/// </summary>
internal sealed class MainForm : Form
{
    private const int DetailsMaxChars = 400_000;
    private static readonly int ShowMessage = NativeMethods.RegisterWindowMessage("CosmioCraftApp.Show");

    private readonly Texts t = Texts.Current;
    private readonly Panel content;
    private readonly FlowLayoutPanel nav;
    private readonly List<(Button Button, Page Page)> pages = new();
    private readonly Label statusLabel;
    private readonly ProgressBar progressBar;
    private readonly Button stopButton;
    private readonly Button detailsButton;
    private readonly TextBox details;
    private readonly List<Note> notes = new();
    private CancellationTokenSource? cancel;
    private Page? shown;

    /// <param name="checkOnStart">False for tests that draw the window without the first-start check.</param>
    public MainForm(PackService service, bool checkOnStart = true)
    {
        Service = service;
        Text = AppInfo.Name;
        Font = Look.Base;
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(920, 620);
        MinimumSize = new Size(720, 500);
        try
        {
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        }
        catch (ArgumentException)
        {
        }

        content = new Panel { Dock = DockStyle.Fill, BackColor = SystemColors.Window };

        var navPanel = new Panel { Dock = DockStyle.Left, Width = 190, Padding = new Padding(8, 12, 8, 8), BackColor = SystemColors.Control };
        nav = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true };
        navPanel.Controls.Add(nav);

        details = new TextBox
        {
            Dock = DockStyle.Bottom,
            Height = 170,
            Multiline = true,
            ReadOnly = true,
            ScrollBars = ScrollBars.Both,
            WordWrap = false,
            Font = Look.Mono,
            Visible = false,
        };

        var footer = new TableLayoutPanel
        {
            Dock = DockStyle.Bottom,
            ColumnCount = 4,
            RowCount = 1,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            Padding = new Padding(8, 6, 8, 6),
        };
        footer.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        statusLabel = new Label { Dock = DockStyle.Fill, AutoEllipsis = true, TextAlign = ContentAlignment.MiddleLeft, UseMnemonic = false };
        progressBar = new ProgressBar { Width = 220, Maximum = 1000, Visible = false, Anchor = AnchorStyles.Left | AnchorStyles.Right, Margin = new Padding(8, 6, 8, 6) };
        stopButton = Look.Button(t.Stop, (_, _) => StopClicked());
        stopButton.Visible = false;
        stopButton.Margin = new Padding(0, 0, 8, 0);
        detailsButton = Look.Button(t.Details, (_, _) => ToggleDetails());
        detailsButton.Margin = Padding.Empty;
        footer.Controls.Add(statusLabel, 0, 0);
        footer.Controls.Add(progressBar, 1, 0);
        footer.Controls.Add(stopButton, 2, 0);
        footer.Controls.Add(detailsButton, 3, 0);

        // Docking order: the last added docks first, so the footer runs along the whole bottom.
        Controls.Add(content);
        Controls.Add(navPanel);
        Controls.Add(details);
        Controls.Add(footer);

        Home = AddPage(t.NavHome, new HomePage(this));
        Extras = AddPage(t.NavExtras, new ExtrasPage(this));
        AddPage(t.NavControls, new ControlsPage(this));
        Memory = AddPage(t.NavMemory, new MemoryPage(this));
        Repair = AddPage(t.NavRepair, new RepairPage(this));
        CleanUp = AddPage(t.NavCleanUp, new CleanUpPage(this));
        AddPage(t.NavUninstall, new UninstallPage(this));
        AddPage(t.NavSettings, new SettingsPage(this));
        AddPage(t.NavAbout, new AboutPage(this));
        Show(Home);

        Log.LineWritten += OnLogLine;
        if (checkOnStart) Shown += async (_, _) => await StartAsync();
    }

    public PackService Service { get; }

    /// <summary>The last check, or null before the first one finishes.</summary>
    public PackStatus? Status { get; private set; }

    public bool Busy { get; private set; }

    /// <summary>Set when the window closes only to open again (after a language change).</summary>
    public bool RestartRequested { get; private set; }

    public IReadOnlyList<Note> Notes => notes;

    /// <summary>Every page with its name in the list on the left, in order.</summary>
    internal IReadOnlyList<(string Name, Page Page)> AllPages => pages.Select(p => (p.Button.Text, p.Page)).ToList();

    public HomePage Home { get; }

    public ExtrasPage Extras { get; }

    public MemoryPage Memory { get; }

    public RepairPage Repair { get; }

    public CleanUpPage CleanUp { get; }

    public void Show(Page page)
    {
        if (shown == page) return;
        content.SuspendLayout();
        content.Controls.Clear();
        content.Controls.Add(page);
        content.ResumeLayout();
        shown = page;
        foreach (var (button, p) in pages)
        {
            var selected = p == page;
            button.Font = selected ? Look.Bold : Look.Base;
            button.BackColor = selected ? SystemColors.Window : SystemColors.Control;
            button.AccessibleDescription = selected ? "selected" : null;
        }
    }

    public void AddNote(Note note)
    {
        notes.Add(note);
        Home.ShowStatus(Status);
    }

    public void ClearNotes() => notes.Clear();

    /// <summary>Shows the pages again from the last check, without checking again.</summary>
    public void Rerender()
    {
        foreach (var (_, page) in pages) page.ShowStatus(Status);
    }

    public void RestartWindow()
    {
        RestartRequested = true;
        Close();
    }

    /// <summary>
    /// Runs one long job with the footer's progress and Stop button. Expected problems are shown as plain
    /// messages; false means it didn't finish. Unexpected ones go on to the app's error handler.
    /// </summary>
    public async Task<bool> RunAsync(string what, Func<IProgress<InstallStatus>, CancellationToken, Task> work, bool canStop = true)
    {
        if (Busy) return false;
        Busy = true;
        using var source = new CancellationTokenSource();
        cancel = source;
        SetBusy(true, canStop);
        statusLabel.Text = what;
        var progress = new Progress<InstallStatus>(OnProgress);
        try
        {
            await work(progress, source.Token);
            statusLabel.Text = string.Empty;
            return true;
        }
        catch (OperationCanceledException) when (source.IsCancellationRequested)
        {
            Log.Info("Stopped by the player.");
            statusLabel.Text = t.Stopped;
            return false;
        }
        catch (Exception e) when (Problems.IsExpected(e))
        {
            statusLabel.Text = string.Empty;
            Problems.Show(this, e);
            return false;
        }
        finally
        {
            cancel = null;
            Busy = false;
            SetBusy(false, false);
        }
    }

    /// <summary>Checks GitHub and the game folder again, then shows the result on every page.</summary>
    public async Task RefreshAsync()
    {
        PackStatus? status = null;
        var done = await RunAsync(t.CheckingForUpdates, async (p, c) => status = await Service.RefreshAsync(p, c));
        Present(done && status != null ? status : Status);
    }

    /// <summary>Shows a check's result on every page (tests use it to draw the pages without checking).</summary>
    internal void Present(PackStatus? status)
    {
        Status = status;
        Rerender();
    }

    /// <summary>Install, update or change extras: asks what it must (launcher, extras, foreign mods, Java), then installs.</summary>
    public async Task InstallAsync(IReadOnlyList<string>? extras = null)
    {
        var pack = Status?.Pack;
        if (pack is null || Busy) return;
        var launcher = Service.Settings.Launcher;
        var gameDir = Service.Settings.GameDir;
        if (launcher is null || gameDir is null)
        {
            var picked = Dialogs.ChooseLauncher(this, Service, pack, launcher, gameDir);
            if (picked is null) return;
            (launcher, gameDir) = picked.Value;
        }

        if (extras is null)
        {
            var state = Directory.Exists(gameDir) ? InstallerState.Load(gameDir) : null;
            var choices = Install.Extras.Plan(pack.Extras, state, chooseAgain: false);
            if (choices.Any(c => c.Ask))
            {
                extras = Dialogs.ChooseExtras(this, choices);
                if (extras is null) return;
            }
            else
            {
                extras = choices.Where(c => c.ChosenBefore).Select(c => c.Mod.Slug).ToList();
            }
        }

        await InstallWithAsync(pack, Service.Options(launcher.Value, gameDir, extras));
    }

    /// <summary>Repair: the same install with the extras the player has, which fetches only what's wrong.</summary>
    public async Task RepairAsync()
    {
        var status = Status;
        if (status?.Pack is null || !status.Installed || status.Launcher is null || Busy) return;
        await InstallWithAsync(status.Pack, Service.Options(status.Launcher.Value, status.GameDir!, status.CurrentExtras));
    }

    public async Task CleanReinstallAsync()
    {
        var status = Status;
        if (status?.Pack is null || !status.Installed || Busy) return;
        var pack = status.Pack;
        var name = Path.GetFileName(KeepList.FreePath(Path.GetDirectoryName(status.GameDir!)!, Path.GetFileName(status.GameDir!) + " (before reinstall " + DateTime.Now.ToString("yyyy-MM-dd HH-mm", CultureInfo.InvariantCulture) + ")"));
        if (Dialogs.Ask(this, t.CleanTitle, t.CleanAsk(name), t.CleanButton, t.Cancel) != DialogResult.Yes) return;

        ClearNotes();
        CleanReinstallResult? result = null;
        var allowJava = false;
        for (var attempt = 0; attempt < 2; attempt++)
        {
            var askJava = false;
            var done = await RunAsync(t.CleanTitle, async (p, c) =>
            {
                try
                {
                    result = await Service.CleanReinstallAsync(pack, allowJava, RecycleBin.Send, p, c);
                }
                catch (CleanReinstallFailedException e) when (!allowJava && e.PutBack && e.InnerException is InstallProblem { Kind: InstallProblemKind.NoJava })
                {
                    askJava = true;
                }
            });
            if (!done || !askJava) break;
            if (Dialogs.Ask(this, t.JavaTitle, t.JavaText, t.Download, t.Cancel) != DialogResult.Yes) break;
            allowJava = true;
        }

        if (result != null) AddNote(new Note(t.CleanDone(result.OldFolder)));
        await RefreshAsync();
    }

    /// <summary>Asks before showing anything that the old installs left behind; used once, after taking an install over.</summary>
    public async Task LookForLeftoversAsync()
    {
        IReadOnlyList<Leftover>? found = null;
        try
        {
            found = await Task.Run(() => Service.ScanLeftovers(LeftoverPlaces.ForThisPc(), Status?.Pack));
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Looking for leftovers failed: " + e.Message);
        }

        var ticked = found?.Count(l => l.TickedByDefault) ?? 0;
        if (found is null || ticked == 0) return;
        AddNote(new Note(t.LeftoversFound(ticked), t.Review, () =>
        {
            CleanUp.Fill(found);
            Show(CleanUp);
        }));
    }

    protected override void WndProc(ref Message m)
    {
        if (ShowMessage != 0 && m.Msg == ShowMessage)
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
            return;
        }

        base.WndProc(ref m);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (Busy && !RestartRequested)
        {
            // Closing mid-install could leave the game half-updated: stop at the next safe point first.
            cancel?.Cancel();
            e.Cancel = true;
            statusLabel.Text = t.Stopping;
            return;
        }

        base.OnFormClosing(e);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) Log.LineWritten -= OnLogLine;
        base.Dispose(disposing);
    }

    private async Task InstallWithAsync(PackData pack, InstallOptions options)
    {
        ClearNotes();
        InstallPlan? plan = null;
        if (!await RunAsync(t.Stage(InstallStage.Checking), async (p, c) => plan = await Service.PlanAsync(pack, options, p, c)) || plan is null) return;

        if (plan.Mods.Foreign.Count > 0)
        {
            var list = string.Join("\n", plan.Mods.Foreign.Take(12)) + (plan.Mods.Foreign.Count > 12 ? "\n..." : string.Empty);
            var answer = Dialogs.Ask(this, t.ForeignTitle, t.ForeignText(plan.Mods.Foreign.Count, list), t.MoveThem, t.LeaveThem, withCancel: true);
            if (answer == DialogResult.Cancel) return;
            plan.DecideForeign(answer == DialogResult.Yes);
        }

        var javaMissing = false;
        if (plan.NeedNeoForge && !await RunAsync(t.Stage(InstallStage.GettingJava), async (_, _) => javaMissing = await Service.JavaMissingAsync(plan))) return;
        if (javaMissing)
        {
            if (Dialogs.Ask(this, t.JavaTitle, t.JavaText, t.Download, t.Cancel) != DialogResult.Yes) return;
            plan.Options.AllowJavaDownload = true;
        }

        InstallResult? result = null;
        if (await RunAsync(t.Stage(InstallStage.Checking), async (p, c) => result = await Service.InstallAsync(plan, p, c)) && result != null)
        {
            var summary = t.InstalledSummary(pack.Version, result.Added, result.AlreadyRight);
            if (result.Moved.Count > 0 && result.MovedTo != null) summary += " " + t.MovedAside(result.Moved.Count, result.MovedTo);
            if (result.Theirs.Count > 0) summary += " " + t.TheirsKept(result.Theirs.Count);
            AddNote(new Note(summary));
        }

        await RefreshAsync();
    }

    private async Task StartAsync()
    {
        var tookOver = false;
        if (Service.Settings.GameDir is null)
        {
            var found = await Task.Run(Service.FindExisting);
            var dir = found.GameDir;
            if (dir is null && found.Choices.Count > 0) dir = Dialogs.ChooseFolder(this, found.Choices);
            if (dir != null)
            {
                Service.Adopt(dir, found.Launcher);
                AddNote(new Note(t.TookOver(dir)));
                tookOver = true;
            }
        }

        await RefreshAsync();
        if (tookOver) await LookForLeftoversAsync();
    }

    private T AddPage<T>(string name, T page)
        where T : Page
    {
        var button = new Button
        {
            Text = name,
            FlatStyle = FlatStyle.Flat,
            TextAlign = ContentAlignment.MiddleLeft,
            Width = 172,
            Height = 34,
            Margin = new Padding(0, 0, 0, 2),
            Padding = new Padding(6, 0, 0, 0),
            UseMnemonic = false,
            BackColor = SystemColors.Control,
        };
        button.FlatAppearance.BorderSize = 0;
        button.Click += (_, _) => Show(page);
        nav.Controls.Add(button);
        pages.Add((button, page));
        return page;
    }

    private void SetBusy(bool busy, bool canStop)
    {
        content.Enabled = !busy;
        foreach (var (button, _) in pages) button.Enabled = !busy;
        progressBar.Visible = busy;
        progressBar.Style = ProgressBarStyle.Marquee;
        stopButton.Visible = busy && canStop;
        stopButton.Enabled = true;
        stopButton.Text = t.Stop;
        UseWaitCursor = false;
    }

    private void OnProgress(InstallStatus s)
    {
        if (!Busy) return;
        var text = t.Stage(s.Stage);
        if (s.Total > 0)
        {
            var done = Math.Max(0, Math.Min(s.Done, s.Total));
            text += "   " + (s.Stage == InstallStage.Downloading
                ? t.Of(t.Size(done), t.Size(s.Total))
                : t.Of(done.ToString(t.Culture), s.Total.ToString(t.Culture)));
            progressBar.Style = ProgressBarStyle.Continuous;
            progressBar.Value = (int)(done * 1000 / s.Total);
        }
        else
        {
            progressBar.Style = ProgressBarStyle.Marquee;
        }

        statusLabel.Text = text;
        if (s.Stage >= InstallStage.InstallingNeoForge && s.Stage < InstallStage.Done)
        {
            // Past the point of no return: the install runs to the end.
            stopButton.Enabled = false;
        }
    }

    private void StopClicked()
    {
        if (cancel is null) return;
        cancel.Cancel();
        stopButton.Enabled = false;
        stopButton.Text = t.Stopping;
    }

    private void ToggleDetails()
    {
        details.Visible = !details.Visible;
        if (details.Visible)
        {
            details.SelectionStart = details.TextLength;
            details.ScrollToCaret();
        }
    }

    private void OnLogLine(LogLevel level, string line)
    {
        // Lines from before the window exists are only in the log file.
        if (IsDisposed || !IsHandleCreated) return;
        try
        {
            BeginInvoke(new Action(() =>
            {
                if (details.TextLength > DetailsMaxChars) details.Text = details.Text.Substring(details.TextLength - (DetailsMaxChars / 2));
                details.AppendText(line + "\r\n");
                if (level == LogLevel.Error && !details.Visible) ToggleDetails();
            }));
        }
        catch (InvalidOperationException)
        {
            // The window closed between the check and the call.
        }
    }
}
