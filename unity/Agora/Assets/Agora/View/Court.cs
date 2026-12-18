// The scenery and light round the floor: the Sapphire court, or the Sundering. (The old Bestiary arena is never used.)
using UnityEngine;

namespace Agora.View
{
    public sealed class Court : MonoBehaviour
    {
        ModelCatalog cat; Light sun; Camera cam; GameObject place, host; BoardView board;
        bool? sundering;

        public void Build(AgoraGame game, ModelCatalog c, CourtCamera view, Light s) { cat = c; sun = s; cam = view.GetComponent<Camera>(); board = game.Board; Use(false); }

        public SapphireCourt Living { get; private set; }
        public SunderingCourt Drowned { get; private set; }
        public bool Cinema => Drowned && Drowned.Playing;

        void LateUpdate() { if (board) board.Ride(Drowned ? Drowned.RiderLift : 0); }

        public void Use(bool sunder)
        {
            if (sundering == sunder) return; sundering = sunder;
            if (Living) { Living.Dispose(); Living = null; } if (Drowned) { Drowned.Dispose(); Drowned = null; }
            if (host) Destroy(host); host = new GameObject("Court"); // the courts tidy up after themselves thoroughly, so they never sit on the game's own object
            if (place) { place.SetActive(false); Destroy(place); }
            place = new GameObject(sunder ? "Sundering" : "Sapphire"); place.transform.SetParent(board.transform, false); sun.enabled = false;
            if (sunder)
            {
                // the Sundering draws its own slate; our tiles only light up for placing
                Model("sundering-gate"); Model("sundering-shrine"); board.OwnFloor(false); cam.backgroundColor = Kit.Hex("#153a40"); cam.farClipPlane = 260;
                Drowned = host.AddComponent<SunderingCourt>(); Drowned.View = cam; Drowned.Build(place.transform, AgoraGame.Lite); Drowned.SetLevel(false);
            }
            else
            {
                Model("sapphire"); board.OwnFloor(true); board.Colours(new[] { "#c1cddd", "#9baec7", "#c8c4cf", "#a6a5bb" }); cam.backgroundColor = Kit.Hex("#2b355a"); cam.farClipPlane = 160;
                Living = host.AddComponent<SapphireCourt>(); Living.Build(place.transform, AgoraGame.Lite);
            }
            cat.Release();
        }
        // the arenas are in the web game's frame, so they turn half round to stand in ours
        void Model(string name)
        {
            var model = cat.Arena(name); if (!model) { Debug.LogError("No arena " + name); return; }
            var m = Instantiate(model, place.transform, false); m.name = name; m.transform.localRotation = Quaternion.Euler(0, 180, 0) * m.transform.localRotation;
        }
        /// <summary>Put the Sundering at the right depth for a match just opened, without the fall.</summary>
        public void Depth(bool shrine) { if (Drowned && Drowned.Shrine != shrine) Drowned.SetLevel(shrine); }
        /// <summary>The fall to the shrine, or the hand that takes the court at the end. Calls back at once on the Sapphire court.</summary>
        public void Play(string kind, System.Action done) { if (Drowned && !Drowned.Playing) Drowned.Play(kind, done); else done?.Invoke(); }
        public void Phase(bool fighting) { if (Living) Living.SetPhase(fighting); }
        public void Result(bool won, bool lost) { if (Living) Living.Respond(won ? CourtEvent.Win : lost ? CourtEvent.Loss : CourtEvent.Draw); }
    }
}
