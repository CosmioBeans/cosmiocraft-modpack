using System;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using CosmioCraft.Logging;

namespace CosmioCraft.Ui;

/// <summary>
/// The few building blocks every page uses. Sizes are in 96-DPI units; forms scale them on load, and anything
/// added later sizes itself to its text. Colours come from the system, so high-contrast themes work.
/// </summary>
internal static class Look
{
    public static readonly Font Base = SystemFonts.MessageBoxFont ?? Control.DefaultFont;
    public static readonly Font Heading = new(Base.FontFamily, Base.SizeInPoints * 1.6f, FontStyle.Regular);
    public static readonly Font Subheading = new(Base.FontFamily, Base.SizeInPoints * 1.2f, FontStyle.Bold);
    public static readonly Font Bold = new(Base, FontStyle.Bold);
    public static readonly Font Big = new(Base.FontFamily, Base.SizeInPoints * 1.25f, FontStyle.Bold);
    public static readonly Font Mono = new("Consolas", Base.SizeInPoints);

    public static Label Title(string text) => new()
    {
        Text = text,
        Font = Heading,
        AutoSize = true,
        Margin = new Padding(0, 0, 0, 12),
        UseMnemonic = false,
    };

    public static Label Section(string text) => new()
    {
        Text = text,
        Font = Subheading,
        AutoSize = true,
        Margin = new Padding(0, 16, 0, 6),
        UseMnemonic = false,
    };

    public static WrapLabel Para(string text, int bottom = 8) => new()
    {
        Text = text,
        Margin = new Padding(0, 0, 0, bottom),
    };

    public static Button Button(string text, EventHandler click, bool big = false)
    {
        var button = new Button
        {
            Text = text,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            Padding = big ? new Padding(16, 6, 16, 6) : new Padding(6, 1, 6, 1),
            Margin = new Padding(0, 0, 8, 8),
            UseVisualStyleBackColor = true,
            UseMnemonic = false,
        };
        if (big) button.Font = Big;
        button.Click += click;
        return button;
    }

    /// <summary>Controls side by side, wrapping when the window is narrow.</summary>
    public static FlowLayoutPanel Row(params Control[] items)
    {
        var row = new FlowLayoutPanel
        {
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            FlowDirection = FlowDirection.LeftToRight,
            WrapContents = true,
            Margin = new Padding(0, 4, 0, 4),
            Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top,
        };
        row.Controls.AddRange(items);
        return row;
    }

    /// <summary>A one-column table whose rows size to their contents.</summary>
    public static TableLayoutPanel Column()
    {
        var column = new TableLayoutPanel
        {
            ColumnCount = 1,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            GrowStyle = TableLayoutPanelGrowStyle.AddRows,
            Dock = DockStyle.Top,
            Margin = Padding.Empty,
            Padding = Padding.Empty,
        };
        column.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        return column;
    }

    /// <summary>Opens a folder in Explorer, or a web page or settings page in its usual program.</summary>
    public static void Open(string target)
    {
        try
        {
            Process.Start(new ProcessStartInfo(target) { UseShellExecute = true })?.Dispose();
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception || e is InvalidOperationException || e is System.IO.FileNotFoundException)
        {
            Log.Warn("Couldn't open " + target + ": " + e.Message);
        }
    }
}

/// <summary>
/// A label that wraps. In a table column (every page is one) stretching it left to right makes the table measure
/// it at the column's width, so it wraps there. Dialogs size to their contents, so they give a fixed width instead.
/// </summary>
internal sealed class WrapLabel : Label
{
    private int fixedWidth;

    public WrapLabel()
    {
        AutoSize = true;
        UseMnemonic = false;
        Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Top;
    }

    /// <summary>For dialogs: wrap at this many 96-DPI pixels.</summary>
    public int FixedWidth
    {
        get => fixedWidth;
        set
        {
            fixedWidth = value;
            Anchor = AnchorStyles.Left | AnchorStyles.Top;
            MaximumSize = new Size(value, 0);
        }
    }
}
