using System;
using System.Globalization;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace CosmioCraft.Net;

internal enum HashKind
{
    Sha256,
    Sha512,
}

/// <summary>A checksum a file must match, in lower-case hex.</summary>
internal sealed class ExpectedHash
{
    public ExpectedHash(HashKind kind, string hex)
    {
        var length = kind == HashKind.Sha256 ? 64 : 128;
        if (hex is null || hex.Length != length || !Hashing.IsHex(hex))
        {
            throw new ArgumentException($"A {kind} checksum must be {length} hex characters.", nameof(hex));
        }

        Kind = kind;
        Hex = hex.ToLowerInvariant();
    }

    public HashKind Kind { get; }

    public string Hex { get; }

    public static ExpectedHash Sha256(string hex) => new(HashKind.Sha256, hex);

    public static ExpectedHash Sha512(string hex) => new(HashKind.Sha512, hex);

    public string Name => Kind == HashKind.Sha256 ? "SHA-256" : "SHA-512";

    public bool Matches(byte[] digest) => string.Equals(Hashing.ToHex(digest), Hex, StringComparison.Ordinal);

    public override string ToString() => Name + " " + Hex;
}

internal static class Hashing
{
    /// <summary>The Windows (CNG-backed) implementations: they also work when FIPS mode is turned on.</summary>
    public static HashAlgorithm Create(HashKind kind) =>
        kind == HashKind.Sha256 ? new SHA256CryptoServiceProvider() : new SHA512CryptoServiceProvider();

    public static string ComputeFile(string path, HashKind kind)
    {
        using var algorithm = Create(kind);
        using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16, FileOptions.SequentialScan);
        return ToHex(algorithm.ComputeHash(stream));
    }

    public static bool FileMatches(string path, ExpectedHash expected)
    {
        if (!File.Exists(path)) return false;
        return string.Equals(ComputeFile(path, expected.Kind), expected.Hex, StringComparison.Ordinal);
    }

    public static string ToHex(byte[] bytes)
    {
        var sb = new StringBuilder(bytes.Length * 2);
        foreach (var b in bytes) sb.Append(b.ToString("x2", CultureInfo.InvariantCulture));
        return sb.ToString();
    }

    public static bool IsHex(string text)
    {
        foreach (var c in text)
        {
            var ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
            if (!ok) return false;
        }

        return text.Length > 0;
    }
}
