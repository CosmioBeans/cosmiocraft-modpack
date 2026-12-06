using System;
using System.IO;
using System.Threading;
using CosmioCraft.Logging;
using Microsoft.VisualBasic.FileIO;

namespace CosmioCraft.Platform;

/// <summary>
/// Sends files and folders to the Recycle Bin, never deleting them outright. Windows' own dialogs are allowed, so
/// something too big for the Recycle Bin is asked about instead of being deleted without a word.
/// </summary>
internal static class RecycleBin
{
    /// <summary>True if <paramref name="path"/> is gone afterwards.</summary>
    public static bool Send(string path)
    {
        Exception? failure = null;
        var thread = new Thread(() =>
        {
            try
            {
                if (Directory.Exists(path))
                {
                    FileSystem.DeleteDirectory(path, UIOption.AllDialogs, RecycleOption.SendToRecycleBin, UICancelOption.ThrowException);
                }
                else if (File.Exists(path))
                {
                    FileSystem.DeleteFile(path, UIOption.AllDialogs, RecycleOption.SendToRecycleBin, UICancelOption.ThrowException);
                }
            }
            catch (OperationCanceledException)
            {
                // The player said no in Windows' dialog.
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is System.Security.SecurityException)
            {
                failure = e;
            }
        });

        // The shell's file dialogs need a single-threaded apartment.
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join();
        if (failure != null) Log.Warn("Couldn't move " + path + " to the Recycle Bin: " + failure.Message);
        return !Directory.Exists(path) && !File.Exists(path);
    }

    /// <summary>Moves a folder or file, also to another drive (Directory.Move can't).</summary>
    public static void Move(string from, string to)
    {
        if (Directory.Exists(from)) FileSystem.MoveDirectory(from, to, overwrite: false);
        else FileSystem.MoveFile(from, to, overwrite: false);
    }
}
