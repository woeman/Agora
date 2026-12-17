// Fixes the Game view to a size, so layouts can be checked as a desktop window or a phone: GameViewSize.Set(1600, 900) or (540, 1170).
using System;
using System.Reflection;
using UnityEditor;

namespace Agora.ViewEditor
{
    public static class GameViewSize
    {
        [MenuItem("Agora/Game view/Desktop 1600x900")] static void Desktop() => Set(1600, 900);
        [MenuItem("Agora/Game view/Phone 540x1170")] static void Phone() => Set(540, 1170);

        public static string Set(int w, int h)
        {
            const BindingFlags any = BindingFlags.Instance | BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic; var asm = typeof(Editor).Assembly;
            var sizes = asm.GetType("UnityEditor.GameViewSizes"); var all = typeof(ScriptableSingleton<>).MakeGenericType(sizes).GetProperty("instance").GetValue(null);
            var group = sizes.GetMethod("GetGroup").Invoke(all, new object[] { (int)sizes.GetProperty("currentGroupType", any).GetValue(all) }); var g = group.GetType();
            var texts = (string[])g.GetMethod("GetDisplayTexts").Invoke(group, null); string name = $"Agora {w}x{h}"; int at = Array.FindIndex(texts, t => t.StartsWith(name));
            if (at < 0)
            {
                var kind = asm.GetType("UnityEditor.GameViewSizeType"); var size = asm.GetType("UnityEditor.GameViewSize").GetConstructor(new[] { kind, typeof(int), typeof(int), typeof(string) }).Invoke(new[] { Enum.ToObject(kind, 1), w, h, name });
                g.GetMethod("AddCustomSize").Invoke(group, new[] { size }); at = texts.Length;
            }
            var view = EditorWindow.GetWindow(asm.GetType("UnityEditor.GameView"), false, null, false); view.GetType().GetProperty("selectedSizeIndex", any).SetValue(view, at); view.Repaint(); return name;
        }
    }
}
