using System;
using System.Globalization;
using System.Text;

namespace CosmioCraft.Json;

/// <summary>A strict JSON parser (RFC 8259): no comments, no trailing commas. A leading BOM is skipped.</summary>
internal sealed class JsonParser
{
    private const int MaxDepth = 256;

    private readonly string s;
    private int i;
    private int depth;

    private JsonParser(string text)
    {
        s = text;
    }

    public static JsonNode Parse(string text)
    {
        if (text is null) throw new ArgumentNullException(nameof(text));
        var p = new JsonParser(text);
        if (text.Length > 0 && text[0] == (char)0xFEFF) p.i = 1;
        p.SkipWhitespace();
        var value = p.ReadValue();
        p.SkipWhitespace();
        if (p.i != text.Length) throw p.Error("there is more text after the end");
        return value;
    }

    private int Peek() => i < s.Length ? s[i] : -1;

    private void SkipWhitespace()
    {
        while (i < s.Length)
        {
            var c = s[i];
            if (c != ' ' && c != '\t' && c != '\n' && c != '\r') return;
            i++;
        }
    }

    private JsonNode ReadValue()
    {
        switch (Peek())
        {
            case '{':
                return ReadObject();
            case '[':
                return ReadArray();
            case '"':
                return new JsonString(ReadString());
            case 't':
                Expect("true");
                return JsonBool.True;
            case 'f':
                Expect("false");
                return JsonBool.False;
            case 'n':
                Expect("null");
                return JsonNull.Instance;
            case -1:
                throw Error("the text ends too early");
            default:
                var c = s[i];
                if (c == '-' || (c >= '0' && c <= '9')) return ReadNumber();
                throw Error("unexpected character '" + c + "'");
        }
    }

    private void Enter()
    {
        if (++depth > MaxDepth) throw Error("it is nested too deeply");
    }

    private JsonObject ReadObject()
    {
        Enter();
        i++;
        var obj = new JsonObject();
        SkipWhitespace();
        if (Peek() == '}')
        {
            i++;
            depth--;
            return obj;
        }

        while (true)
        {
            SkipWhitespace();
            if (Peek() != '"') throw Error("a property name was expected");
            var key = ReadString();
            SkipWhitespace();
            if (Peek() != ':') throw Error("':' was expected");
            i++;
            SkipWhitespace();
            obj.Set(key, ReadValue());
            SkipWhitespace();
            var c = Peek();
            if (c == ',')
            {
                i++;
                continue;
            }

            if (c == '}')
            {
                i++;
                break;
            }

            throw Error("',' or '}' was expected");
        }

        depth--;
        return obj;
    }

    private JsonArray ReadArray()
    {
        Enter();
        i++;
        var array = new JsonArray();
        SkipWhitespace();
        if (Peek() == ']')
        {
            i++;
            depth--;
            return array;
        }

        while (true)
        {
            SkipWhitespace();
            array.Add(ReadValue());
            SkipWhitespace();
            var c = Peek();
            if (c == ',')
            {
                i++;
                continue;
            }

            if (c == ']')
            {
                i++;
                break;
            }

            throw Error("',' or ']' was expected");
        }

        depth--;
        return array;
    }

    private string ReadString()
    {
        i++;
        StringBuilder? sb = null;
        var start = i;
        while (true)
        {
            if (i >= s.Length) throw Error("a string is not closed");
            var c = s[i];
            if (c == '"')
            {
                var result = sb is null ? s.Substring(start, i - start) : sb.Append(s, start, i - start).ToString();
                i++;
                return result;
            }

            if (c == '\\')
            {
                sb ??= new StringBuilder();
                sb.Append(s, start, i - start);
                i++;
                if (i >= s.Length) throw Error("a string is not closed");
                var e = s[i++];
                switch (e)
                {
                    case '"': sb.Append('"'); break;
                    case '\\': sb.Append('\\'); break;
                    case '/': sb.Append('/'); break;
                    case 'b': sb.Append('\b'); break;
                    case 'f': sb.Append('\f'); break;
                    case 'n': sb.Append('\n'); break;
                    case 'r': sb.Append('\r'); break;
                    case 't': sb.Append('\t'); break;
                    case 'u':
                        if (i + 4 > s.Length) throw Error("a \\u escape is cut short");
                        var code = 0;
                        for (var k = 0; k < 4; k++)
                        {
                            var h = HexValue(s[i + k]);
                            if (h < 0) throw Error("a \\u escape has a character that isn't hex");
                            code = (code * 16) + h;
                        }

                        sb.Append((char)code);
                        i += 4;
                        break;
                    default:
                        throw Error("unknown escape '\\" + e + "'");
                }

                start = i;
                continue;
            }

            if (c < 0x20) throw Error("a string has a control character in it");
            i++;
        }
    }

    private JsonNumber ReadNumber()
    {
        var start = i;
        if (s[i] == '-') i++;
        if (i >= s.Length) throw Error("a number is cut short");
        if (s[i] == '0')
        {
            i++;
        }
        else if (IsDigit(s[i]))
        {
            while (i < s.Length && IsDigit(s[i])) i++;
        }
        else
        {
            throw Error("a number is malformed");
        }

        if (i < s.Length && s[i] == '.')
        {
            i++;
            if (i >= s.Length || !IsDigit(s[i])) throw Error("a number is malformed");
            while (i < s.Length && IsDigit(s[i])) i++;
        }

        if (i < s.Length && (s[i] == 'e' || s[i] == 'E'))
        {
            i++;
            if (i < s.Length && (s[i] == '+' || s[i] == '-')) i++;
            if (i >= s.Length || !IsDigit(s[i])) throw Error("a number is malformed");
            while (i < s.Length && IsDigit(s[i])) i++;
        }

        return new JsonNumber(s.Substring(start, i - start));
    }

    private void Expect(string word)
    {
        if (string.CompareOrdinal(s, i, word, 0, word.Length) != 0) throw Error("unexpected text");
        i += word.Length;
    }

    private static bool IsDigit(char c) => c >= '0' && c <= '9';

    private static int HexValue(char c)
    {
        if (c >= '0' && c <= '9') return c - '0';
        if (c >= 'a' && c <= 'f') return c - 'a' + 10;
        if (c >= 'A' && c <= 'F') return c - 'A' + 10;
        return -1;
    }

    private JsonException Error(string what)
    {
        int line = 1, column = 1;
        for (var k = 0; k < i && k < s.Length; k++)
        {
            if (s[k] == '\n')
            {
                line++;
                column = 1;
            }
            else
            {
                column++;
            }
        }

        return new JsonException(string.Format(CultureInfo.InvariantCulture, "Not valid JSON at line {0}, column {1}: {2}.", line, column, what));
    }
}
