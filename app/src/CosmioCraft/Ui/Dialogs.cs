using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using CosmioCraft.Game;
using CosmioCraft.Install;
using CosmioCraft.Launchers;
using CosmioCraft.Pack;
using CosmioCraft.Service;

namespace CosmioCraft.Ui;

/// <summary>
/// The app's small windows. They use the app's own button texts (a MessageBox would show Windows' language, not
/// the one the player picked), and size themselves to their contents.
/// </summary>
internal static class Dialogs
{
    private const int TextWidth = 460;

    /// <summary>Tests set this to draw a dialog and answer it instead of showing it modally.</summary>
    internal static Func<Form, DialogResult>? Presenter { get; set; }

    /// <summary>A question with two answers (and Cancel, if asked). Returns Yes, No or Cancel.</summary>
    public static DialogResult Ask(IWin32Window owner, string title, string text, string yes, string no, bool withCancel = false)
    {
        using var form = new DialogForm(title);
        form.Add(new WrapLabel { Text = text, FixedWidth = TextWidth, Margin = new Padding(0, 0, 0, 12) });
        if (withCancel) form.AddButton(Texts.Current.Cancel, DialogResult.Cancel, cancel: true);
        form.AddButton(no, DialogResult.No, cancel: !withCancel);
        form.AddButton(yes, DialogResult.Yes, accept: true);
        return Present(form, owner);
    }

    public static void Tell(IWin32Window owner, string title, string text)
    {
        using var form = new DialogForm(title);
        form.Add(new WrapLabel { Text = text, FixedWidth = TextWidth, Margin = new Padding(0, 0, 0, 12) });
        form.AddButton(Texts.Current.Ok, DialogResult.OK, accept: true, cancel: true);
        Present(form, owner);
    }

    /// <summary>A problem: the plain message, the technical details folded away with a Copy button, and maybe one more button.</summary>
    public static void Error(IWin32Window? owner, string message, string? details, (string Text, Action Run)? extra)
    {
        var t = Texts.Current;
        using var form = new DialogForm(t.ProblemTitle);
        form.Add(new WrapLabel { Text = message, FixedWidth = TextWidth, Margin = new Padding(0, 0, 0, 12) });
        if (!string.IsNullOrEmpty(details))
        {
            var box = new TextBox
            {
                Text = details!.Replace("\r\n", "\n").Replace("\n", "\r\n"),
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Both,
                WordWrap = false,
                Font = Look.Mono,
                Size = new Size(TextWidth, 110),
                Visible = false,
                Margin = new Padding(0, 0, 0, 12),
            };
            var copy = Look.Button(t.CopyDetails, (s, _) =>
            {
                try
                {
                    Clipboard.SetText(details);
                    ((Button)s!).Text = t.Copied;
                }
                catch (System.Runtime.InteropServices.ExternalException)
                {
                    // The clipboard is busy; the text box can still be selected and copied.
                }
            });
            var show = Look.Button(t.Details, (_, _) => box.Visible = !box.Visible);
            form.Add(Look.Row(show, copy));
            form.Add(box);
        }

        form.AddButton(t.Close, DialogResult.OK, accept: true, cancel: true);
        if (extra is (string text, Action run))
        {
            var button = Look.Button(text, (_, _) => run());
            button.Margin = new Padding(8, 0, 0, 0);
            form.AddButton(button);
        }
        Present(form, owner);
    }

    /// <summary>The pack was played from several folders: which one is the player's? Null for none of them.</summary>
    public static string? ChooseFolder(IWin32Window owner, IReadOnlyList<string> choices)
    {
        var t = Texts.Current;
        using var form = new DialogForm(t.WhichFolderTitle);
        form.Add(new WrapLabel { Text = t.WhichFolderText, FixedWidth = TextWidth, Margin = new Padding(0, 0, 0, 8) });
        var radios = choices.Select((c, i) => new RadioButton { Text = c, AutoSize = true, Checked = i == 0, UseMnemonic = false }).ToList();
        foreach (var radio in radios) form.Add(radio);
        form.AddButton(t.NoneOfThese, DialogResult.No, cancel: true);
        form.AddButton(t.Ok, DialogResult.OK, accept: true);
        if (Present(form, owner) != DialogResult.OK) return null;
        return radios.FirstOrDefault(r => r.Checked)?.Text;
    }

    /// <summary>Which launcher, and for another launcher which instance folder. Null if the player cancels.</summary>
    public static (LauncherKind Launcher, string GameDir)? ChooseLauncher(IWin32Window owner, PackService service, PackData? pack, LauncherKind? current, string? currentDir)
    {
        var t = Texts.Current;
        using var form = new DialogForm(t.LauncherDialogTitle);
        form.Add(new WrapLabel { Text = t.LauncherDialogIntro, FixedWidth = TextWidth, Margin = new Padding(0, 0, 0, 8) });

        var hasOfficial = new LauncherProfiles(service.MinecraftDir).AnyExists;
        var hasSk = Directory.Exists(Path.Combine(GameFolders.AppData, "sklauncher"));
        RadioButton Option(string text, bool found) => new()
        {
            Text = found ? text + "  " + t.FoundOnPc : text,
            AutoSize = true,
            UseMnemonic = false,
            Margin = new Padding(0, 2, 0, 2),
        };
        var official = Option(t.OptionOfficial, hasOfficial);
        var sk = Option(t.OptionSKlauncher, hasSk);
        var other = Option(t.OptionOther, false);
        form.Add(official);
        form.Add(sk);
        form.Add(other);

        var otherPanel = new TableLayoutPanel { ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Margin = new Padding(20, 4, 0, 0), Visible = false };
        var mc = pack?.Release.Minecraft ?? "1.21.1";
        var nf = pack?.Release.NeoForge.Version ?? "21.1";
        otherPanel.Controls.Add(new WrapLabel { Text = t.OtherInstanceNote(mc, nf), FixedWidth = TextWidth - 20, Margin = new Padding(0, 0, 0, 6) });
        var instances = GameFolders.FindOtherInstances();
        var list = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = TextWidth - 20, Visible = instances.Count > 0 };
        if (instances.Count > 0)
        {
            otherPanel.Controls.Add(new Label { Text = t.InstancesFound, AutoSize = true, UseMnemonic = false });
            list.Items.Add(string.Empty);
            foreach (var instance in instances) list.Items.Add(instance.Launcher + ": " + instance.Name);
            otherPanel.Controls.Add(list);
        }

        otherPanel.Controls.Add(new Label { Text = t.InstanceFolder, AutoSize = true, UseMnemonic = false, Margin = new Padding(0, 6, 0, 0) });
        var folder = new TextBox { Width = TextWidth - 120 };
        var browse = Look.Button(t.Browse, (_, _) =>
        {
            var picked = PickFolder(form, t.PickInstanceFolder, folder.Text);
            if (picked != null) folder.Text = picked;
        });
        otherPanel.Controls.Add(Look.Row(folder, browse));
        var warning = new WrapLabel { FixedWidth = TextWidth - 20, Visible = false };
        otherPanel.Controls.Add(warning);
        form.Add(otherPanel);

        list.SelectedIndexChanged += (_, _) =>
        {
            if (list.SelectedIndex > 0) folder.Text = instances[list.SelectedIndex - 1].GameDir;
        };
        folder.TextChanged += (_, _) =>
        {
            var has = folder.Text.Length > 0 && Directory.Exists(folder.Text) ? GameFolders.NeoForgeOfMmcInstance(folder.Text) : null;
            warning.Visible = has != null && pack != null && has != pack.Release.NeoForge.Version;
            if (warning.Visible) warning.Text = t.InstanceNeoForge(pack!.Release.NeoForge.Version, has!);
        };
        other.CheckedChanged += (_, _) => otherPanel.Visible = other.Checked;

        var start = current ?? (hasSk && !hasOfficial ? LauncherKind.SKlauncher : LauncherKind.Official);
        (start switch { LauncherKind.SKlauncher => sk, LauncherKind.Other => other, _ => official }).Checked = true;
        if (start == LauncherKind.Other && currentDir != null) folder.Text = currentDir;

        form.AddButton(t.Cancel, DialogResult.Cancel, cancel: true);
        var ok = form.AddButton(t.Ok, DialogResult.None, accept: true);
        ok.Click += (_, _) =>
        {
            if (other.Checked && (folder.Text.Trim().Length == 0 || !Directory.Exists(folder.Text.Trim())))
            {
                Tell(form, t.LauncherDialogTitle, t.NoFolderPicked);
                return;
            }

            form.DialogResult = DialogResult.OK;
        };

        if (Present(form, owner) != DialogResult.OK) return null;
        var kind = official.Checked ? LauncherKind.Official : sk.Checked ? LauncherKind.SKlauncher : LauncherKind.Other;
        return (kind, service.GameDirFor(kind, folder.Text.Trim()));
    }

    /// <summary>Which extras the player wants. Null if they cancel.</summary>
    public static IReadOnlyList<string>? ChooseExtras(IWin32Window owner, IReadOnlyList<ExtraChoice> choices)
    {
        var t = Texts.Current;
        using var form = new DialogForm(t.ExtrasDialogTitle);
        form.Add(new WrapLabel { Text = t.ExtrasDialogIntro, FixedWidth = TextWidth, Margin = new Padding(0, 0, 0, 8) });
        var boxes = new List<(CheckBox Box, string Slug)>();
        foreach (var choice in choices)
        {
            var box = new CheckBox
            {
                Text = choice.Mod.Name + (choice.Ask ? "  (" + t.ExtrasNew + ")" : string.Empty),
                Checked = choice.ChosenBefore,
                AutoSize = true,
                UseMnemonic = false,
                Margin = new Padding(0, 4, 0, 0),
            };
            form.Add(box);
            if (choice.Mod.Notes.Length > 0) form.Add(new WrapLabel { Text = choice.Mod.Notes, FixedWidth = TextWidth - 20, Margin = new Padding(20, 0, 0, 4) });
            boxes.Add((box, choice.Mod.Slug));
        }

        form.AddButton(t.Cancel, DialogResult.Cancel, cancel: true);
        form.AddButton(t.Ok, DialogResult.OK, accept: true);
        if (Present(form, owner) != DialogResult.OK) return null;
        return boxes.Where(b => b.Box.Checked).Select(b => b.Slug).ToList();
    }

    public static string? PickFolder(IWin32Window owner, string description, string? start)
    {
        using var dialog = new FolderBrowserDialog { Description = description, ShowNewFolderButton = true };
        if (!string.IsNullOrEmpty(start) && Directory.Exists(start)) dialog.SelectedPath = start;
        return dialog.ShowDialog(owner) == DialogResult.OK ? dialog.SelectedPath : null;
    }

    private static DialogResult Present(Form form, IWin32Window? owner) => Presenter?.Invoke(form) ?? form.ShowDialog(owner);

    /// <summary>A small window that sizes itself: text and controls in a column, buttons on the right below them.</summary>
    private sealed class DialogForm : Form
    {
        private readonly TableLayoutPanel body;
        private readonly FlowLayoutPanel buttons;

        public DialogForm(string title)
        {
            Text = title;
            Font = Look.Base;
            AutoScaleDimensions = new SizeF(96F, 96F);
            AutoScaleMode = AutoScaleMode.Dpi;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            ShowInTaskbar = false;
            ShowIcon = false;
            StartPosition = FormStartPosition.CenterParent;
            AutoSize = true;
            AutoSizeMode = AutoSizeMode.GrowAndShrink;
            Padding = new Padding(16, 16, 16, 12);

            var root = new TableLayoutPanel { ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Location = new Point(16, 16) };
            body = new TableLayoutPanel { ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Margin = Padding.Empty };
            buttons = new FlowLayoutPanel
            {
                FlowDirection = FlowDirection.RightToLeft,
                AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink,
                Anchor = AnchorStyles.Right,
                Margin = new Padding(0, 8, 0, 0),
            };
            root.Controls.Add(body);
            root.Controls.Add(buttons);
            Controls.Add(root);
        }

        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);

            // Fixed wrap widths are in 96-DPI pixels; set them for this monitor once the window knows its DPI.
            void Fit(Control parent)
            {
                foreach (Control child in parent.Controls)
                {
                    if (child is WrapLabel { FixedWidth: > 0 } label) label.MaximumSize = new Size(label.LogicalToDeviceUnits(label.FixedWidth), 0);
                    Fit(child);
                }
            }

            Fit(this);
        }

        public void Add(Control control) => body.Controls.Add(control);

        /// <summary>Buttons are added right to left: the first added sits furthest right.</summary>
        public Button AddButton(string text, DialogResult result, bool accept = false, bool cancel = false)
        {
            var button = new Button
            {
                Text = text,
                DialogResult = result,
                AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink,
                MinimumSize = new Size(88, 0),
                Padding = new Padding(6, 1, 6, 1),
                Margin = new Padding(8, 0, 0, 0),
                UseVisualStyleBackColor = true,
                UseMnemonic = false,
            };
            AddButton(button);
            if (accept) AcceptButton = button;
            if (cancel) CancelButton = button;
            return button;
        }

        public void AddButton(Button button) => buttons.Controls.Add(button);
    }
}
