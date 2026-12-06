using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace CosmioCraft.Platform;

/// <summary>
/// Asks Windows which programs have some files open. This is how the app sees that Minecraft is running from a
/// game folder without looking at other programs' command lines.
/// </summary>
internal static class RestartManager
{
    /// <summary>The processes holding any of <paramref name="files"/> open, or null if Windows couldn't tell.</summary>
    public static IReadOnlyList<(int Id, string Name)>? WhoHasOpen(IReadOnlyCollection<string> files)
    {
        if (files.Count == 0) return Array.Empty<(int, string)>();
        var key = new StringBuilder(NativeMethods.RmSessionKeyLength + 1);
        if (NativeMethods.RmStartSession(out var session, 0, key) != 0) return null;
        try
        {
            var names = files.ToArray();
            if (NativeMethods.RmRegisterResources(session, (uint)names.Length, names, 0, null, 0, null) != 0) return null;

            for (var tries = 0; tries < 3; tries++)
            {
                uint count = 0;
                uint reasons = 0;
                var result = NativeMethods.RmGetList(session, out var needed, ref count, null, ref reasons);
                if (result == 0) return Array.Empty<(int, string)>();
                if (result != NativeMethods.ErrorMoreData) return null;

                var infos = new NativeMethods.RmProcessInfo[needed];
                count = needed;
                result = NativeMethods.RmGetList(session, out needed, ref count, infos, ref reasons);
                if (result == 0)
                {
                    return infos.Take((int)count).Select(i => (i.Process.ProcessId, i.AppName ?? string.Empty)).ToList();
                }

                // ERROR_MORE_DATA again: a process opened a file in between; ask again.
                if (result != NativeMethods.ErrorMoreData) return null;
            }

            return null;
        }
        finally
        {
            NativeMethods.RmEndSession(session);
        }
    }
}
