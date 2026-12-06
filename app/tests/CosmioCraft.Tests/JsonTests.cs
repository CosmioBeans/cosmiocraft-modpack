using CosmioCraft.Json;
using Xunit;

namespace CosmioCraft.Tests;

public class JsonTests
{
    [Theory]
    [InlineData("{\"b\":1,\"a\":{\"z\":[1,2.50,-0,1e5,12345678901234567890],\"y\":null},\"c\":true,\"d\":false,\"e\":\"x\"}")]
    [InlineData("[]")]
    [InlineData("{}")]
    [InlineData("\"just text\"")]
    [InlineData("[{},[],\"\",0]")]
    public void CompactRoundTripIsExact(string json)
    {
        Assert.Equal(json, JsonNode.Parse(json).ToJson(indented: false));
    }

    [Fact]
    public void IndentedOutputUsesTwoSpaces()
    {
        var node = JsonNode.Parse("{\"a\":[1,{\"b\":\"c\"}],\"e\":{}}");
        Assert.Equal("{\n  \"a\": [\n    1,\n    {\n      \"b\": \"c\"\n    }\n  ],\n  \"e\": {}\n}", node.ToJson());
        Assert.Equal("{\r\n  \"e\": []\r\n}", JsonNode.Parse("{\"e\":[]}").ToJson(newline: "\r\n"));
    }

    [Fact]
    public void EscapesRoundTrip()
    {
        var node = (JsonString)JsonNode.Parse("\"a\\\"b\\\\c\\/d\\n\\t\\u00e9\\ud83d\\ude00\\ud800\"");
        Assert.Equal("a\"b\\c/d\n\t\u00e9\U0001F600\ud800", node.Value);

        // A lone surrogate stays escaped; everything else that is printable is written as it is.
        Assert.Equal("\"a\\\"b\\\\c/d\\n\\t\u00e9\U0001F600\\ud800\"", node.ToJson());
    }

    [Fact]
    public void ByteOrderMarkIsSkipped()
    {
        Assert.Equal("{\"a\":1}", JsonNode.Parse("\uFEFF{\"a\":1}").ToJson(indented: false));
    }

    [Theory]
    [InlineData("")]
    [InlineData("{\"a\":1,}")]
    [InlineData("[1,]")]
    [InlineData("{a:1}")]
    [InlineData("// note\n{}")]
    [InlineData("01")]
    [InlineData("1.")]
    [InlineData("-")]
    [InlineData("\"open")]
    [InlineData("\"tab\there\"")]
    [InlineData("{\"a\":1} x")]
    [InlineData("tru")]
    [InlineData("\"\\x\"")]
    [InlineData("\"\\u12\"")]
    public void InvalidJsonIsRefused(string json)
    {
        Assert.Throws<JsonException>(() => JsonNode.Parse(json));
    }

    [Fact]
    public void DeepNestingIsRefused()
    {
        Assert.Throws<JsonException>(() => JsonNode.Parse(new string('[', 300) + new string(']', 300)));
        JsonNode.Parse(new string('[', 200) + new string(']', 200));
    }

    [Fact]
    public void ErrorsSayWhere()
    {
        var e = Assert.Throws<JsonException>(() => JsonNode.Parse("{\n  \"a\": 1,\n  }"));
        Assert.Contains("line 3", e.Message);
    }

    [Fact]
    public void ObjectsKeepOrderWhenChanged()
    {
        var obj = (JsonObject)JsonNode.Parse("{\"one\":1,\"two\":2,\"three\":3}");
        obj.Set("two", "changed");
        obj.Set("four", JsonNumber.From(4));
        Assert.True(obj.Remove("one"));
        Assert.False(obj.Remove("missing"));
        Assert.Equal("{\"two\":\"changed\",\"three\":3,\"four\":4}", obj.ToJson(indented: false));
    }

    [Fact]
    public void DuplicateKeysKeepTheLastValueInTheFirstPlace()
    {
        Assert.Equal("{\"a\":3,\"b\":2}", JsonNode.Parse("{\"a\":1,\"b\":2,\"a\":3}").ToJson(indented: false));
    }

    [Fact]
    public void LookupsAndHelpers()
    {
        var obj = (JsonObject)JsonNode.Parse("{\"Profiles\":{\"CosmioCraft\":{\"javaArgs\":\"-Xmx4G\"}},\"n\":42,\"f\":1.5,\"t\":true}");
        Assert.Equal("Profiles", obj.FindKeyIgnoreCase("profiles"));
        Assert.Null(obj.FindKeyIgnoreCase("missing"));
        Assert.Equal(42, obj.GetLong("n"));
        Assert.Null(obj.GetLong("f"));
        Assert.True(obj.GetBool("t"));
        Assert.Null(obj.GetString("n"));
        var profiles = obj.GetObject("Profiles")!;
        Assert.Equal("-Xmx4G", profiles.GetObject("CosmioCraft")!.GetString("javaArgs"));

        var created = obj.GetOrAddObject("settings");
        created.Set("x", "y");
        Assert.Equal("y", obj.GetObject("settings")!.GetString("x"));
    }

    [Fact]
    public void DeepCloneIsIndependent()
    {
        var original = (JsonObject)JsonNode.Parse("{\"a\":{\"b\":[1]}}");
        var copy = (JsonObject)original.DeepClone();
        copy.GetObject("a")!.Set("c", "new");
        Assert.Equal("{\"a\":{\"b\":[1]}}", original.ToJson(indented: false));
    }

    [Fact]
    public void NumbersFromValues()
    {
        Assert.Equal("1.5", JsonNumber.From(1.5).Raw);
        Assert.Equal("-7", JsonNumber.From(-7).Raw);
    }
}
