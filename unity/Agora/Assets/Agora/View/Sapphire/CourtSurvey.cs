// The exported sapphire.glb holds the stonework. This file keeps only the two surveys the living
// parts still need: ridge heights (where firs take root) and the citadel's lit windows.
// Ported from bestiary/js/arena-sapphire.js.
using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;
using static Agora.View.CourtMath;

namespace Agora.View
{
    /// <summary>One mountain range: a solid heightfield that footings can be measured against.</summary>
    public sealed class CourtRange
    {
        readonly double width, depth, z; readonly int columns, rows; readonly double[] heights;
        readonly double[][] peaks; readonly double seed;
        double Analytic(double x, double wz)
        {
            double crest = z + Sin(x * .13 + seed) * 1.7 + (Noise(x * .18, 0, seed) - .5) * 2.2;
            double shoulder = Exp(-Pow(Abs((wz - crest) / (depth * .31)), 1.42)), summit = 1.2;
            foreach (var p in peaks) summit = Max(summit, p[1] * Exp(-Pow((x - p[0]) / p[2], 2)));
            double erosion = .65 + Noise(x * .27, wz * .19, seed) * .42 + Noise(x * .69, wz * .47, seed + 9) * .17;
            double fault = Pow(Abs(Noise(x * .43, wz * .35, seed + 22) - .5) * 2, 1.3);
            double channel = Max(0, Noise(x * .72, wz * .56, seed + 31) - .49) * 3.4;
            double massif = Max(0, summit * erosion - fault * 1.5 - channel) * shoulder;
            double strata = Floor((massif + Sin(x * .23) * .10) / .48) * .48;
            return -1.15 + massif * .76 + Max(0, strata) * .24;
        }
        public CourtRange(double width, double depth, double z, double seed, double[][] peaks, bool lite)
        {
            this.width = width; this.depth = depth; this.z = z; this.seed = seed; this.peaks = peaks;
            columns = lite ? 66 : 104; rows = lite ? 18 : 28;
            heights = new double[(columns + 1) * (rows + 1)];
            for (int j = 0; j <= rows; j++) for (int i = 0; i <= columns; i++)
                heights[j * (columns + 1) + i] = Analytic((i / (double)columns - .5) * width, (j / (double)rows - .5) * depth + z);
        }
        /// <summary>Height of the rendered triangles, so nothing floats over a coarse ridge.</summary>
        public double Height(double x, double wz)
        {
            double u = (x + width / 2) / width * columns, v = (wz - z + depth / 2) / depth * rows;
            if (u < 0 || v < 0 || u > columns || v > rows) return Analytic(x, wz);
            int ix = Math.Min(columns - 1, (int)u), iz = Math.Min(rows - 1, (int)v); double fu = u - ix, fv = v - iz;
            int a = iz * (columns + 1) + ix; double ha = heights[a], hb = heights[a + columns + 1], hc = heights[a + columns + 2], hd = heights[a + 1];
            return fu + fv <= 1 ? ha + (hd - ha) * fu + (hb - ha) * fv : hb * (1 - fu) + hc * (fu + fv - 1) + hd * (1 - fv);
        }
    }

    /// <summary>Builds the court's meshes. Split over several files, one per part of the scenery.</summary>
    public sealed partial class CourtBuilder
    {
        public readonly bool Lite;
        public readonly CourtBatcher Night = new CourtBatcher();
        public CourtRange[] Ranges;
        readonly List<double[]> Windows = new List<double[]>();
        public static readonly double[][] Braziers =
        {
            new[] { -4.65, .85, -3.65 }, new[] { -4.65, .85, 3.65 }, new[] { -3.0, 1.90, -6.2 },
            new[] { 4.65, .85, -3.65 }, new[] { 4.65, .85, 3.65 }, new[] { 3.0, 1.90, -6.2 },
        };
        static readonly int[] Sides = { -1, 1 };

        public CourtBuilder(bool lite, bool nocturne)
        {
            Lite = lite; Survey();
            if (!nocturne) return;
            SurveyRidges(); BuildNocturne(); BuildVale(); BuildGuardians();
        }

        void SurveyRidges()
        {
            double[] K(double x, double h, double w) => new[] { x, h, w };
            Ranges = new[]
            {
                null, // the farthest ridge carries nothing
                new CourtRange(68, 18, -29, 8, new[] { K(-29, 9, 8), K(-17, 12, 6), K(-4, 5, 7), K(10, 8.3, 9), K(25, 9, 10) }, Lite),
                new CourtRange(60, 15, -19.5, 15, new[] { K(-27, 5.8, 8), K(-15, 4.2, 7), K(0, 1.8, 10), K(18, 3.8, 7), K(28, 6.5, 6) }, Lite),
            };
            const double kx = 9.3, kz = -30.2; double kb = Ranges[1].Height(kx, kz) - .06;
            foreach (int s in Sides) for (int j = 0; j < 4; j++) Windows.Add(new[] { kx + s * 1.45, kb + .8 + j * .88, kz + .52, .42 });
            for (int i = 0; i < 5; i++) Windows.Add(new[] { kx - .94 + i * .47, kb + 2.40, kz + 1.03, 1.06 });
        }
    }
}
