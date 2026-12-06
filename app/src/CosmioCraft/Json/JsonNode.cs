using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;

namespace CosmioCraft.Json;

/// <summary>
/// A small JSON document model that keeps everything it reads: property order, unknown fields and the exact
/// text of numbers. Launcher files are edited through it so that nothing the app doesn't know about is lost.
/// </summary>
internal abstract class JsonNode
{
    public static JsonNode Parse(string text) => JsonParser.Parse(text);

    public string ToJson(bool indented = true, string newline = "\n") => JsonWriter.Write(this, indented, newline);

    public abstract JsonNode DeepClone();

    public override string ToString() => ToJson(indented: false);
}

internal sealed class JsonObject : JsonNode, IEnumerable<KeyValuePair<string, JsonNode>>
{
    private readonly List<string> order = new();
    private readonly Dictionary<string, JsonNode> values = new(StringComparer.Ordinal);

    public int Count => order.Count;

    public IReadOnlyList<string> Keys => order;

    /// <summary>The value of a property, or null if it isn't there.</summary>
    public JsonNode? this[string key] => values.TryGetValue(key, out var value) ? value : null;

    public bool Contains(string key) => values.ContainsKey(key);

    /// <summary>Sets a property. A new property goes at the end; an existing one keeps its place.</summary>
    public JsonObject Set(string key, JsonNode value)
    {
        if (key is null) throw new ArgumentNullException(nameof(key));
        if (value is null) throw new ArgumentNullException(nameof(value));
        if (!values.ContainsKey(key)) order.Add(key);
        values[key] = value;
        return this;
    }

    public JsonObject Set(string key, string value) => Set(key, new JsonString(value));

    public bool Remove(string key)
    {
        if (!values.Remove(key)) return false;
        order.Remove(key);
        return true;
    }

    /// <summary>The first key that matches, ignoring case (PowerShell looked keys up that way).</summary>
    public string? FindKeyIgnoreCase(string key)
    {
        if (values.ContainsKey(key)) return key;
        foreach (var k in order)
        {
            if (string.Equals(k, key, StringComparison.OrdinalIgnoreCase)) return k;
        }

        return null;
    }

    public string? GetString(string key) => this[key] is JsonString s ? s.Value : null;

    public JsonObject? GetObject(string key) => this[key] as JsonObject;

    public JsonArray? GetArray(string key) => this[key] as JsonArray;

    public bool? GetBool(string key) => this[key] is JsonBool b ? b.Value : null;

    public long? GetLong(string key) => this[key] is JsonNumber n && n.TryGetLong(out var v) ? v : null;

    /// <summary>The object under <paramref name="key"/>, created (or replaced, if it isn't an object) when needed.</summary>
    public JsonObject GetOrAddObject(string key)
    {
        if (this[key] is JsonObject existing) return existing;
        var created = new JsonObject();
        Set(key, created);
        return created;
    }

    public override JsonNode DeepClone()
    {
        var copy = new JsonObject();
        foreach (var key in order) copy.Set(key, values[key].DeepClone());
        return copy;
    }

    public IEnumerator<KeyValuePair<string, JsonNode>> GetEnumerator()
    {
        foreach (var key in order) yield return new KeyValuePair<string, JsonNode>(key, values[key]);
    }

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

internal sealed class JsonArray : JsonNode, IEnumerable<JsonNode>
{
    private readonly List<JsonNode> items = new();

    public JsonArray()
    {
    }

    public JsonArray(IEnumerable<JsonNode> items)
    {
        foreach (var item in items) Add(item);
    }

    public int Count => items.Count;

    public JsonNode this[int index] => items[index];

    public void Add(JsonNode item) => items.Add(item ?? throw new ArgumentNullException(nameof(item)));

    public void Add(string item) => items.Add(new JsonString(item));

    public override JsonNode DeepClone()
    {
        var copy = new JsonArray();
        foreach (var item in items) copy.Add(item.DeepClone());
        return copy;
    }

    public IEnumerator<JsonNode> GetEnumerator() => items.GetEnumerator();

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

internal sealed class JsonString : JsonNode
{
    public JsonString(string value)
    {
        Value = value ?? throw new ArgumentNullException(nameof(value));
    }

    public string Value { get; }

    public override JsonNode DeepClone() => this;
}

/// <summary>A number, kept as the exact text it was read from so that writing it back changes nothing.</summary>
internal sealed class JsonNumber : JsonNode
{
    internal JsonNumber(string raw)
    {
        Raw = raw;
    }

    public string Raw { get; }

    public static JsonNumber From(long value) => new(value.ToString(CultureInfo.InvariantCulture));

    public static JsonNumber From(double value)
    {
        if (double.IsNaN(value) || double.IsInfinity(value)) throw new ArgumentOutOfRangeException(nameof(value), "JSON has no NaN or infinity.");
        return new JsonNumber(value.ToString("R", CultureInfo.InvariantCulture));
    }

    public bool TryGetLong(out long value) => long.TryParse(Raw, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out value);

    public bool TryGetDouble(out double value) => double.TryParse(Raw, NumberStyles.Float, CultureInfo.InvariantCulture, out value);

    public override JsonNode DeepClone() => this;
}

internal sealed class JsonBool : JsonNode
{
    public static readonly JsonBool True = new(true);
    public static readonly JsonBool False = new(false);

    private JsonBool(bool value)
    {
        Value = value;
    }

    public bool Value { get; }

    public static JsonBool From(bool value) => value ? True : False;

    public override JsonNode DeepClone() => this;
}

internal sealed class JsonNull : JsonNode
{
    public static readonly JsonNull Instance = new();

    private JsonNull()
    {
    }

    public override JsonNode DeepClone() => this;
}

internal sealed class JsonException : Exception
{
    public JsonException(string message)
        : base(message)
    {
    }
}
