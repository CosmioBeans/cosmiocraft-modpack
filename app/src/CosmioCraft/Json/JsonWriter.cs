using System;
using System.Globalization;
using System.Text;

namespace CosmioCraft.Json;

internal static class JsonWriter
{
    public static string Write(JsonNode node, bool indented, string newline)
    {
        var sb = new StringBuilder();
        WriteNode(sb, node, indented, newline, 0);
        return sb.ToString();
    }

    private static void WriteNode(StringBuilder sb, JsonNode node, bool indented, string newline, int level)
    {
        switch (node)
        {
            case JsonObject obj:
                if (obj.Count == 0)
                {
                    sb.Append("{}");
                    return;
                }

                sb.Append('{');
                var firstKey = true;
                foreach (var pair in obj)
                {
                    if (!firstKey) sb.Append(',');
                    firstKey = false;
                    NewLine(sb, indented, newline, level + 1);
                    WriteString(sb, pair.Key);
                    sb.Append(indented ? ": " : ":");
                    WriteNode(sb, pair.Value, indented, newline, level + 1);
                }

                NewLine(sb, indented, newline, level);
                sb.Append('}');
                return;

            case JsonArray array:
                if (array.Count == 0)
                {
                    sb.Append("[]");
                    return;
                }

                sb.Append('[');
                var firstItem = true;
                foreach (var item in array)
                {
                    if (!firstItem) sb.Append(',');
                    firstItem = false;
                    NewLine(sb, indented, newline, level + 1);
                    WriteNode(sb, item, indented, newline, level + 1);
                }

                NewLine(sb, indented, newline, level);
                sb.Append(']');
                return;

            case JsonString str:
                WriteString(sb, str.Value);
                return;

            case JsonNumber number:
                sb.Append(number.Raw);
                return;

            case JsonBool b:
                sb.Append(b.Value ? "true" : "false");
                return;

            case JsonNull:
                sb.Append("null");
                return;

            default:
                throw new ArgumentException("Unknown JSON node.", nameof(node));
        }
    }

    private static void NewLine(StringBuilder sb, bool indented, string newline, int level)
    {
        if (!indented) return;
        sb.Append(newline);
        sb.Append(' ', level * 2);
    }

    private static void WriteString(StringBuilder sb, string value)
    {
        sb.Append('"');
        for (var i = 0; i < value.Length; i++)
        {
            var c = value[i];
            switch (c)
            {
                case '"': sb.Append("\\\""); break;
                case '\\': sb.Append("\\\\"); break;
                case '\n': sb.Append("\\n"); break;
                case '\r': sb.Append("\\r"); break;
                case '\t': sb.Append("\\t"); break;
                case '\b': sb.Append("\\b"); break;
                case '\f': sb.Append("\\f"); break;
                default:
                    if (char.IsHighSurrogate(c) && i + 1 < value.Length && char.IsLowSurrogate(value[i + 1]))
                    {
                        sb.Append(c).Append(value[i + 1]);
                        i++;
                    }
                    else if (c < 0x20 || char.IsSurrogate(c) || c == (char)0x2028 || c == (char)0x2029)
                    {
                        // A lone surrogate can't be written as UTF-8, so it is escaped to survive a round trip.
                        sb.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                    }
                    else
                    {
                        sb.Append(c);
                    }

                    break;
            }
        }

        sb.Append('"');
    }
}
