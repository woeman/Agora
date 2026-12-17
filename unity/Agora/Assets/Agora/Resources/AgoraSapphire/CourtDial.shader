// The astrolabe chased into the floor, with torchlight on its polish. Lies over the 7 x 8.5 tiles.
Shader "Agora/CourtDial"
{
    Properties { _Strength ("Strength", Range(0, 1)) = 1 }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Transparent" "Queue" = "Transparent-50" }
        Pass
        {
            Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Offset -1, -1
            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "CourtCommon.hlsl"
            CBUFFER_START(UnityPerMaterial) float _Strength; CBUFFER_END
            struct V { float4 positionCS : SV_POSITION; float3 web : TEXCOORD0; };
            V Vert(CourtIn i) { V o; o.web = Flip(i.positionOS.xyz); o.positionCS = ClipFromWeb(o.web); return o; }
            static const float Pi = 3.14159265;
            float Rule(float d, float w, float aa) { return 1 - smoothstep(max(0, w - aa * .52), w + aa * .52, abs(d)); }
            float2 Fold(float a, float r, float n) { float b = (frac(a * n / (2 * Pi) + .5) - .5) * 2 * Pi / n; return float2(cos(b), abs(sin(b))) * r; }
            float Lozenge(float2 v, float2 size) { return (dot(abs(v) / size, float2(1, 1)) - 1) * min(size.x, size.y); }
            float4 Frag(V i) : SV_Target
            {
                float2 p = i.web.xz, pos = abs(p), tile = abs(frac(float2(p.x + .5, pos.y - .25)) - .5); float aa = max(fwidth(p.x), fwidth(p.y)), r = length(p), a = atan2(p.y, p.x + .00001), edge = max(tile.x, tile.y);
                #define R(d, w) Rule(d, w, aa)
                float seam = R(edge - .473, .005) * .23, stud = (1 - smoothstep(.023, .023 + aa, dot(abs(tile - .449), float2(1, 1)))) * .5; float2 v = Fold(a, r, 8), w = Fold(a + Pi / 8, r, 8), dial = Fold(a, r, 16);
                float ray = min(Lozenge(v - float2(1.02, 0), float2(.98, .165)), Lozenge(w - float2(.8, 0), float2(.69, .105)));
                float sun = R(ray, .010) * .82 + .12 * (1 - smoothstep(-aa, aa, ray)) + .21 * step(ray, 0) * step(0, sin(16 * a)) + .55 * R(dial.y, .006) * step(ray, 0); sun *= smoothstep(.32, .5, r);
                float inside = R(r - .374, .013) + .66 * R(r - .445, .006) + R(r - .27, .008) + .23 * R(r - .19, .06) + R(Fold(a, r, 32).y, .006) * R(r - .405, .026);
                float petals = (R(length(w - float2(.88, 0)) - .59, .008) + R(length(v - float2(.92, 0)) - .81, .006)) * smoothstep(.49, .63, r) * smoothstep(.01, .065, ray);
                float ticks = R(Fold(a, r, 96).y, .009) * R(r - 1.86, .052) + R(Fold(a, r, 24).y, .014) * R(r - 1.86, .084), rings = R(r - 1.762, .008) + R(r - 1.796, .007) + R(r - 1.94, .012) + R(r - 1.998, .005);
                float pearls = R(length(dial - float2(2.07, 0)) - .049, .009) + .55 * R(length(Fold(a + .098175, r, 16) - float2(2.07, 0)), .023), knot = R(abs(r - 2.20) - .059 * abs(cos(a * 16)), .009);
                float mark = .37 * sun + .40 * inside + .16 * petals + .25 * ticks + .31 * rings + .38 * pearls + .18 * knot + .16 * R(r - 2.30, .008);
                float2 corner = float2(3.42, 4.17) - pos; float cr = length(corner), ca = atan2(corner.y, corner.x + 1e-5), cf = Lozenge(Fold(ca - Pi * .25, cr, 20) - float2(.38, 0), float2(.34, .052));
                float corners = .4 * R(cf, .008) + .27 * R(cr - .77, .012) + .18 * R(cr - .83, .006) + .29 * R(Fold(ca, cr, 52).y, .009) * R(cr - .912, .044) + .29 * R(cr - .998, .006) + .12 * R(cr - 1.075, .006);
                if (min(corner.x, corner.y) > 0) mark += corners; float rim = .52 * R(min(corner.x, corner.y), .01);
                float river = 1 - smoothstep(.223, .239, pos.y); float2 fil = float2(Mod(pos.x + .24, .48) - .24, pos.y);
                float middle = (.42 * R(Lozenge(fil, float2(.24, .077)), .008) + .57 * (R(pos.y - .157, .009) + .4 * R(pos.y - .187, .006)) + .62 * (R(length(fil), .021) + .25 * R(length(fil) - .046, .008))) * river * smoothstep(2.27, 2.39, r);
                float2 local = frac(float2(p.x + .5, pos.y - .25)) - .5; float grain = Crag(p * .243), mineral = Crag(p * .106 + float2(.7, .32)), steel = .26 * sin(p.x * 9 + p.y * 8) + .31 * (grain - .23);
                float3 eye = normalize(EyeWeb() - i.web), viewRay = reflect(-eye, normalize(float3(.036 * (grain - .21), 1, .036 * (mineral - .2)))); float gleam = pow(max(0, cos(a * 2 - _CourtTime * .14 + eye.x * 1.5)), 9);
                float3 colour = lerp(float3(.93, .54, .226), float3(.50, .69, .96), clamp(.24 + .51 * gleam + steel, .02, .98)) * (.72 + .54 * steel + .54 * gleam);
                float alpha = mark + rim + middle + max(seam, stud), bevel = R(edge - .483, .006) * (.08 + .14 * step(0, local.y + sign(p.y) * local.x)), wear = .56 + .38 * smoothstep(.03, .34, grain), m = min(tile.x, tile.y);
                alpha = clamp((1.2 * alpha + bevel + .21 * R(Lozenge(abs(local) - .421, float2(.048, .048)), .006) + .16 * R(abs(local.x) + abs(local.y) - .822, .005) * smoothstep(.31, .39, m) + .21 * R(edge - .439, .004) * smoothstep(.29, .43, m)) * wear, 0, .82);
                float amber = 0; for (int k = 0; k < 6; k++) { float3 d = _CourtFires[k].xyz - i.web; amber += _CourtFires[k].w * (.072 + pow(max(dot(viewRay, normalize(d)), 0), 48) * 1.37) / (.42 + dot(d, d)); }
                float gate = pow(max(0, dot(viewRay, normalize(float3(0, 2.82, -7.66) - i.web))), 26), blue = exp(-.74 * abs(p.y + 4)) * (.42 + .58 * cos(p.x * 2.45)), spill = exp(-abs(3.62 - pos.x) * 2.23) * (.54 + .43 * cos(2.285 * p.y));
                float3 lamp = float3(1.58, .46, .099) * amber + float3(.041, .153, .39) * spill + float3(.072, .16, .48) * (gate * .81 + max(blue, 0) * .32) + _CourtEcho.rgb * (exp(-abs(pos.x - 3.39) * 5) * .44 + gate * .7 + max(blue, 0) * .37);
                float etch = .06 * (1 - smoothstep(.06, .23, grain)) + .19 * smoothstep(.405, .484, edge);
                if (river > .01) { alpha = clamp(mark + middle + .13 * river, 0, .86); colour = lerp(float3(.012, .034, .083), colour, smoothstep(.1, .32, alpha)); etch = .13; }
                else clip(.493 - edge);
                float film = clamp(.19 + etch + min(.22, length(lamp) * 1.8), .15, .65); float3 glaze = float3(.009, .019, .045) * (.13 + 1.32 * grain) + lamp * (.57 + .98 * grain + mineral) * (.96 - .34 * _CourtCover);
                float opacity = alpha + (1 - alpha) * film; return float4((colour * alpha + glaze * film * (1 - alpha)) / opacity, opacity * _Strength);
            }
            ENDHLSL
        }
    }
}
