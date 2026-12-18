// Plays with a real pointer, for testing: moves and presses the mouse (or a finger) through the Input System, so a click here
// takes the same road as a click by hand. Places are in panel points from the top left.
using System.Collections.Generic;
using System.Linq;
using Agora.View;
using UnityEditor;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.UIElements;

namespace Agora.ViewEditor
{
    public static class Fingers
    {
        static readonly Queue<(Vector2 at, bool down, bool start, bool end)> steps = new Queue<(Vector2, bool, bool, bool)>(); static bool touch; static int wait;
        public static VisualElement Root => Object.FindAnyObjectByType<AgoraGame>().GetComponent<UIDocument>().rootVisualElement;
        public static Vector2 Of(VisualElement e) => e.worldBound.center;
        public static Vector2 Of(string className, int index = 0) => Of(Root.Query(className: className).ToList()[index]);
        public static int Count(string className) => Root.Query(className: className).ToList().Count;
        public static string Text(string className) => string.Join(" | ", Root.Query<Label>(className: className).ToList().Select(l => l.text));
        public static Vector2 Button(string text) => Of(Root.Query<Label>().Where(l => l.text == text).First());
        /// <summary>Where a floor cell is on the panel.</summary>
        public static Vector2 Tile(int c, int r) { var p = RuntimePanelUtils.CameraTransformWorldToPanel(Root.panel, Cells.At(c, r), Camera.main); return p; }

        public static string Click(Vector2 at) => Drag(at, at);
        public static string Drag(Vector2 from, Vector2 to)
        {
            steps.Enqueue((from, false, false, false)); steps.Enqueue((from, true, true, false)); int n = (to - from).magnitude < 1 ? 1 : 10;
            for (int i = 1; i <= n; i++) steps.Enqueue((Vector2.Lerp(from, to, i / (float)n), true, false, false));
            steps.Enqueue((to, false, false, true)); EditorApplication.update -= Tick; EditorApplication.update += Tick; return from + " to " + to;
        }
        public static bool Busy => steps.Count > 0;
        public static void Touch(bool on) { touch = on; if (on && Touchscreen.current == null) InputSystem.AddDevice<Touchscreen>(); }
        static void Tick()
        {
            if (!Application.isPlaying || steps.Count == 0) { steps.Clear(); EditorApplication.update -= Tick; return; }
            if (Time.frameCount < wait) return; wait = Time.frameCount + 2; var s = steps.Dequeue();
            InputSystem.settings.editorInputBehaviorInPlayMode = InputSettings.EditorInputBehaviorInPlayMode.AllDeviceInputAlwaysGoesToGameView; InputSystem.settings.backgroundBehavior = InputSettings.BackgroundBehavior.IgnoreFocus;
            var b = Root.panel.visualTree.worldBound; var at = new Vector2(s.at.x / b.width * Camera.main.pixelWidth, (1 - s.at.y / b.height) * Camera.main.pixelHeight);
            if (!touch) { var m = new MouseState { position = at }; if (s.down) m = m.WithButton(UnityEngine.InputSystem.LowLevel.MouseButton.Left); InputSystem.QueueStateEvent(Mouse.current ?? InputSystem.AddDevice<Mouse>(), m); return; }
            if (!s.down && !s.end) return;
            InputSystem.QueueStateEvent(Touchscreen.current, new TouchState { touchId = 1, position = at, phase = s.start ? UnityEngine.InputSystem.TouchPhase.Began : s.end ? UnityEngine.InputSystem.TouchPhase.Ended : UnityEngine.InputSystem.TouchPhase.Moved });
        }
    }
}
