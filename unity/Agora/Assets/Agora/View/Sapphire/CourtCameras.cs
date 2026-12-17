// Where the camera stands for each view of the court. Ported from camera-views.js and framing.js:
// each view is solved to fit the whole board at the given aspect, not just rotated.
using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;

namespace Agora.View
{
    public enum CourtView { Planning, Board, Left, Right, Arena, Overhead }

    /// <summary>A camera pose in court space. Orthographic is true only for planning on an upright phone.</summary>
    public struct CourtPose
    {
        public Vector3 Position, LookAt; public float FieldOfView, OrthographicSize; public bool Orthographic;
        public Quaternion Rotation => Quaternion.LookRotation(LookAt - Position, Vector3.up);
        public void Apply(Camera c, Transform court = null)
        {
            Vector3 p = court ? court.TransformPoint(Position) : Position; Quaternion r = court ? court.rotation * Rotation : Rotation;
            c.transform.SetPositionAndRotation(p, r); c.orthographic = Orthographic; if (Orthographic) c.orthographicSize = OrthographicSize; else c.fieldOfView = FieldOfView;
            c.nearClipPlane = .1f; c.farClipPlane = 90;
        }
        public static CourtPose Lerp(CourtPose a, CourtPose b, float t)
        {
            t = Mathf.Clamp01(t); t = t * t * (3 - 2 * t); CourtPose p = t < .5f ? a : b;
            p.Position = Vector3.Lerp(a.Position, b.Position, t); p.LookAt = Vector3.Lerp(a.LookAt, b.LookAt, t); p.FieldOfView = Mathf.Lerp(a.FieldOfView, b.FieldOfView, t); return p;
        }
    }

    public static class CourtCameras
    {
        public const float Fov = 38;
        /// <summary>The pose for a view. sway is a small extra yaw in radians, for a slow drift.</summary>
        public static CourtPose Pose(CourtView view, float aspect, float sway = 0, float fov = Fov)
        {
            switch (view)
            {
                case CourtView.Planning: return aspect < 1 ? Portrait(aspect) : Planning(aspect, fov);
                case CourtView.Left: return Fit(aspect, fov, -.35 + sway, 1.04, 1);
                case CourtView.Right: return Fit(aspect, fov, .35 + sway, 1.04, 1);
                case CourtView.Overhead: return Fit(aspect, fov, sway, 1.533, 1.01);
                case CourtView.Arena:
                {
                    double d = CourtMath.Clamp(17.1 / aspect, 14.31, 35), yaw = sway - .147 * CourtMath.Clamp((aspect - .51) * 1.55);
                    return Make(d * Sin(yaw), 1.05 + d * .318, d * Cos(yaw) - 1.75, 0, 1.05, -1.75, fov);
                }
                default: return Fit(aspect, fov, sway, 1.04, 1);
            }
        }
        static CourtPose Make(double x, double y, double z, double lx, double ly, double lz, float fov) =>
            new CourtPose { Position = new Vector3((float)x, (float)y, (float)-z), LookAt = new Vector3((float)lx, (float)ly, (float)-lz), FieldOfView = fov };

        // Both frustum planes are solved at every corner of the board, at floor and head height.
        static CourtPose Fit(float aspect, float fov, double yaw, double pitch, double space)
        {
            double sy = Sin(yaw), cy = Cos(yaw), sp = Sin(pitch), cp = Cos(pitch); double[] look = { 0, .55, .1 }, dir = { sy * cp, sp, cy * cp }, right = { cy, 0, -sy }, up = { -sy * sp, cp, -cy * sp };
            double half = Tan(fov * PI / 360), distance = 0;
            foreach (double x in new[] { -3.6, 3.6 }) foreach (double z in new[] { -4.3, 4.3 }) foreach (double y in new[] { 0, 2.3 })
            {
                double[] p = { x - look[0], y - look[1], z - look[2] }; double Dot(double[] a) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2];
                distance = Max(distance, Dot(dir) + Max(Abs(Dot(right)) / (half * Max(.1, aspect) * .9), Abs(Dot(up)) / (half * .9)));
            }
            distance *= space; return Make(look[0] + dir[0] * distance, look[1] + dir[1] * distance, look[2] + dir[2] * distance, look[0], look[1], look[2], fov);
        }
        static CourtPose Planning(float aspect, float fov)
        {
            const double angle = .84, y = .36, z = .54; double sin = Sin(angle), cos = Cos(angle), half = Tan(fov * PI / 360), distance = 0;
            void Corner(double px, double py, double pz)
            { double dy = py - y, dz = pz - z; distance = Max(distance, dy * sin + dz * cos + Max(Abs(px) / (aspect * .937), Abs(dy * cos - dz * sin) / .875) / half); }
            foreach (double pz in new[] { -4.25, 4.25 }) Corner(3.57, 0, pz); foreach (double pz in new[] { -3.75, 3.75 }) Corner(3.49, 1.66, pz);
            return Make(0, y + distance * sin, z + distance * cos, 0, y, z, fov);
        }
        // Upright phones plan in an orthographic view, so every friendly row has the same width.
        static CourtPose Portrait(float aspect)
        {
            const double angle = 1.2, distance = 12, y = .55, z = 2.25; var p = Make(0, y + distance * Sin(angle), z + distance * Cos(angle), 0, y, z, Fov);
            p.Orthographic = true; p.OrthographicSize = (float)(Max(4.8, 7.42 / aspect) / 2); return p;
        }
    }
}
