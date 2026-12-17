using UnityEngine;

namespace Agora.View
{
    /// <summary>One creature's model. Each is its own Resources file, so a match only loads the creatures that turn up in it.</summary>
    public sealed class ChampionModel : ScriptableObject
    {
        public string Id;
        public GameObject Model;
        public AnimationClip[] Clips = new AnimationClip[0];
        [Tooltip("Scales the model so it fills one cell")] public float Scale = 1;
        [Tooltip("Puts the model's feet at 0 and its middle over the cell, before scaling")] public Vector3 Offset;
        [Tooltip("Turns the head this far after every frame of animation, in degrees, so it looks ahead")] public float HeadTurn;
        [Tooltip("Turns the whole model, in degrees")] public float Yaw;
        [Tooltip("Height after scaling, for the health bar")] public float Height = 1;

        public AnimationClip Clip(string name)
        {
            foreach (var c in Clips) if (c != null && c.name == name) return c;
            return null;
        }
    }
}
