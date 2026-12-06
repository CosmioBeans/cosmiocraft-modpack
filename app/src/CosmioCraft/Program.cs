using System;
using System.Windows.Forms;

namespace CosmioCraft;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using var form = new Form { Text = AppInfo.Name + " " + AppInfo.Version };
        Application.Run(form);
        return 0;
    }
}
