// A small, dependency-free JSON reader for Agora.Core. It turns text into plain trees:
// Dictionary<string, object> for objects, List<object> for arrays, double, string, bool and null.
// Unity's JsonUtility could read the data files too, but this keeps Agora.Core free of UnityEngine,
// so the same code runs in the Unity editor, on phones and in the plain .NET tests (unity/CoreTests).
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Agora.Core
{
    public static class Json
    {
        public static object Parse(string text)
        {
            var p = new Reader(text);
            p.Space();
            var v = p.Value();
            p.Space();
            if (!p.End) throw p.Fail("unexpected text after the value");
            return v;
        }

        sealed class Reader
        {
            readonly string s; int i;
            public Reader(string text) { s = text ?? throw new ArgumentNullException(nameof(text)); }
            public bool End => i >= s.Length;
            public FormatException Fail(string why) => new FormatException($"JSON: {why} at character {i}");

            public void Space() { while (i < s.Length && char.IsWhiteSpace(s[i])) i++; }

            public object Value()
            {
                if (End) throw Fail("unexpected end");
                char c = s[i];
                switch (c)
                {
                    case '{': return Obj();
                    case '[': return Arr();
                    case '"': return Str();
                    case 't': Word("true"); return true;
                    case 'f': Word("false"); return false;
                    case 'n': Word("null"); return null;
                    default: return Num();
                }
            }

            void Word(string w)
            {
                if (string.CompareOrdinal(s, i, w, 0, w.Length) != 0) throw Fail("expected " + w);
                i += w.Length;
            }

            Dictionary<string, object> Obj()
            {
                var d = new Dictionary<string, object>();
                i++; Space();
                if (s[i] == '}') { i++; return d; }
                for (;;)
                {
                    Space(); if (s[i] != '"') throw Fail("expected a key");
                    var k = Str(); Space();
                    if (s[i] != ':') throw Fail("expected ':'");
                    i++; Space();
                    d[k] = Value(); Space();
                    if (s[i] == ',') { i++; continue; }
                    if (s[i] == '}') { i++; return d; }
                    throw Fail("expected ',' or '}'");
                }
            }

            List<object> Arr()
            {
                var l = new List<object>();
                i++; Space();
                if (s[i] == ']') { i++; return l; }
                for (;;)
                {
                    Space(); l.Add(Value()); Space();
                    if (s[i] == ',') { i++; continue; }
                    if (s[i] == ']') { i++; return l; }
                    throw Fail("expected ',' or ']'");
                }
            }

            string Str()
            {
                var b = new StringBuilder();
                i++;
                while (i < s.Length)
                {
                    char c = s[i++];
                    if (c == '"') return b.ToString();
                    if (c != '\\') { b.Append(c); continue; }
                    char e = s[i++];
                    switch (e)
                    {
                        case '"': b.Append('"'); break;
                        case '\\': b.Append('\\'); break;
                        case '/': b.Append('/'); break;
                        case 'b': b.Append('\b'); break;
                        case 'f': b.Append('\f'); break;
                        case 'n': b.Append('\n'); break;
                        case 'r': b.Append('\r'); break;
                        case 't': b.Append('\t'); break;
                        case 'u': b.Append((char)int.Parse(s.Substring(i, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture)); i += 4; break;
                        default: throw Fail("bad escape");
                    }
                }
                throw Fail("unterminated string");
            }

            double Num()
            {
                int start = i;
                while (i < s.Length && "+-0123456789.eE".IndexOf(s[i]) >= 0) i++;
                if (start == i) throw Fail("unexpected character '" + s[i] + "'");
                return double.Parse(s.Substring(start, i - start), NumberStyles.Float, CultureInfo.InvariantCulture);
            }
        }
    }

    /// <summary>Typed reads over a parsed JSON object, with defaults for missing fields.</summary>
    public static class J
    {
        public static Dictionary<string, object> O(object o, string k) => (o as Dictionary<string, object>)?.TryGetValue(k, out var v) == true ? v as Dictionary<string, object> : null;
        public static List<object> A(object o, string k) => (o as Dictionary<string, object>)?.TryGetValue(k, out var v) == true && v is List<object> l ? l : new List<object>();
        public static string S(object o, string k, string def = "") => (o as Dictionary<string, object>)?.TryGetValue(k, out var v) == true && v is string s ? s : def;
        public static double D(object o, string k, double def = 0) => (o as Dictionary<string, object>)?.TryGetValue(k, out var v) == true && v is double d ? d : def;
        public static int I(object o, string k, int def = 0) => (int)D(o, k, def);
        public static bool B(object o, string k, bool def = false) => (o as Dictionary<string, object>)?.TryGetValue(k, out var v) == true && v is bool b ? b : def;
        public static double[] Ds(object o, string k) { var l = A(o, k); var r = new double[l.Count]; for (int n = 0; n < l.Count; n++) r[n] = l[n] is double d ? d : 0; return r; }
        public static int[] Is(object o, string k) { var l = A(o, k); var r = new int[l.Count]; for (int n = 0; n < l.Count; n++) r[n] = l[n] is double d ? (int)d : 0; return r; }
        public static string[] Ss(object o, string k) { var l = A(o, k); var r = new string[l.Count]; for (int n = 0; n < l.Count; n++) r[n] = l[n] as string ?? ""; return r; }
    }
}
