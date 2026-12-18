// Everything soft and see-through, one pass per material, chosen by _Kind.
Shader "Agora/CourtAir"
{
    Properties
    {
        _Kind ("0 wake, 1 flame, 2 cloud, 3 climbing mist, 4 ravine mist, 5 glow, 6 mote, 7 moon halo", Float) = 0
        _Gain ("Brightness", Float) = 1
        [Enum(UnityEngine.Rendering.BlendMode)] _Dst ("Destination blend", Float) = 10
    }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Transparent" "Queue" = "Transparent" "IgnoreProjector" = "True" }
        Pass
        {
            Blend SrcAlpha [_Dst] ZWrite Off Cull Off
            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "CourtCommon.hlsl"
            CBUFFER_START(UnityPerMaterial) float _Kind, _Gain, _Dst; CBUFFER_END
            struct V { float4 positionCS : SV_POSITION; float4 a : TEXCOORD0; float4 b : TEXCOORD1; float3 web : TEXCOORD2; float4 tint : TEXCOORD3; };
            V Vert(CourtIn i)
            {
                V o; int kind = (int)(_Kind + .5); float t = _CourtTime; float3 p = Flip(i.positionOS.xyz); o.a = i.a; o.b = i.b; o.tint = float4(i.colour.rgb * i.colour.rgb, 1);
                if (kind == 1)
                {
                    float4 burn = _CourtFlame[(int)(i.b.x + .5)]; float y = i.a.y, x = (i.a.x - .5) * .48;
                    x += pow(y, 1.6) * (.19 * burn.z + .025 * sin(t * 9 + y * 8 + i.b.y));
                    p += float3(x * cos(i.b.z), y * .77 * burn.y * (.88 + .12 * sin(i.b.y)), -x * sin(i.b.z)); o.b.w = burn.x;
                }
                else if (kind == 3)
                {
                    p.y += sin(p.z * .9 + p.x * .7 + t * .28 + i.a.z) * .10 * i.a.y; p.x += sin(p.z * .4 + t * .17 + i.a.z) * .12 * i.a.y;
                }
                o.web = p;
                if (kind == 5)
                {
                    float n = t * (i.b.x > .14 ? 8 : 1.55) + p.x + p.z;
                    o.tint.rgb *= i.a.w * (1 + i.b.x * sin(n) * cos(n * .61)); o.positionCS = Billboard(p, i.a.xy, i.a.z); return o;
                }
                if (kind == 6)
                {
                    float4 s = i.b; bool spray = s.w > .5 && s.w < 1.5, fire = s.w > 1.5; float age = frac(s.x + t * (spray ? 1.64 : fire ? .46 : .13) * (.74 + .56 * s.z)), h = 6.2831853 * s.y; float3 dir = float3(cos(h), 0, sin(h));
                    if (spray) { p += dir * (.07 + age * .31); p.y += 4 * age * (1 - age) * (.06 + .18 * s.z); }
                    else { p += dir * (.10 + age * .16); p.x += .058 * sin(h + t * 1.7 + age * 3); p.y += age * (.46 + .74 * s.z); }
                    o.tint = float4(fire ? float3(1, .44, .085) : spray ? float3(.34, .77, 1) : float3(.64, .53, 1), sin(age * 3.14159) * (.7 + .3 * cos(h + t * 3)));
                    o.positionCS = Billboard(p, i.a.xy, (spray ? .014 : .022) * (.62 + .69 * s.z)); return o;
                }
                if (kind == 7) { o.positionCS = Billboard(p, i.a.xy, 7); return o; }
                o.positionCS = ClipFromWeb(p); return o;
            }
            float4 Frag(V i) : SV_Target
            {
                int kind = (int)(_Kind + .5); float t = _CourtTime; float2 uv = i.a.xy; float3 col = 0; float alpha = 0;
                if (kind == 0)
                {
                    float2 p = (uv - .5) * 2; float r = length(p), seed = i.a.z, broken = .35 + .65 * Noise2(float2(atan2(p.y, p.x + 1e-5) * 2.4 + seed, r * 8 - t * .5));
                    if (i.a.w < .5) alpha = pow(max(0, sin(r * 33 - t * 3.3 + seed)), 13) * broken * (1 - smoothstep(.08, .96, r)) * smoothstep(0, .07, r) * .29;
                    else
                    {
                        float2 e = p - float2(sign(p.x) * .23, .13); float er = length(e), ea = atan2(e.y, e.x + 1e-5);
                        alpha = (pow(max(0, sin(er * 30 - ea * sign(p.x) * 2 - t * 1.5 + seed)), 16) * .18 + pow(max(0, sin(p.y * 28 - t * 2.3 + seed)), 18) * .035) * broken * (1 - smoothstep(.15, .98, r)) * smoothstep(-.85, -.1, p.y);
                    }
                    col = float3(.27, .43, .46);
                }
                else if (kind == 1)
                {
                    float y = uv.y, seed = i.b.y, billow = Noise2(float2(uv.x * 7 + seed, y * 6 - t * 2.7)), centre = .5 + .16 * y * sin(y * 5 - t * 3.3 + seed);
                    float width = (.40 * (1 - pow(y, .85)) + .018) * (.58 + .64 * billow);
                    alpha = (1 - smoothstep(width * .45, width, abs(uv.x - centre))) * smoothstep(0, .04, y) * (1 - smoothstep(.72, 1, y)) * (.68 + .32 * billow) * .91;
                    float core = pow(1 - y, 5) * (1 - smoothstep(.012, .075, abs(uv.x - centre)));
                    col = lerp(lerp(float3(.73, .035, .002), float3(1, .25, .016), 1 - y), float3(1, .62, .16), core) * (.78 + .12 * i.b.w);
                }
                else if (kind == 2)
                {
                    float seed = i.a.z; float2 p = float2(uv.x * 5.2 + t * .014 + seed, uv.y * 3.4 + seed * .31); float n = Field(p * .17);
                    float edge = smoothstep(0, .17, uv.y) * (1 - smoothstep(.72, 1, uv.y)) * smoothstep(0, .08, uv.x) * (1 - smoothstep(.92, 1, uv.x));
                    alpha = smoothstep(.36, .68, n) * edge * i.a.w; float2 m = (i.web.xy - float2(-3, 14)) / 17;
                    col = lerp(float3(.039, .052, .095), float3(.19, .23, .34), smoothstep(.42, .8, n));
                    col += float3(.15, .19, .25) * smoothstep(.36, .46, n) * (1 - smoothstep(.52, .69, n)) * exp(-dot(m, m)) + float3(.024, .021, .04) * Field(p * .51 + float2(.13, .4));
                }
                else if (kind == 3)
                {
                    float2 p = float2(uv.x * 4.4 + t * .038 + i.a.z, uv.y * 3.2 - t * .075); float curl = CloudNoise(p + float2(.6 * sin(p.y * 2 + t * .17), .3 * sin(p.x * 2)));
                    float edge = smoothstep(0, .08, uv.x) * (1 - smoothstep(.87, 1, uv.x)) * smoothstep(0, .09, uv.y) * pow(saturate(1 - uv.y), 1.4);
                    // The floor stays clear from every angle.
                    float clear = max(smoothstep(3.68, 4.12, abs(i.web.x)), 1 - smoothstep(-4.85, -4.4, i.web.z));
                    alpha = smoothstep(.33, .73, curl + .1 * Noise2(p * 4.1 + float2(t * .1, -t * .14))) * edge * clear * (.14 + .15 * _CourtPhase);
                    col = lerp(float3(.26, .31, .43), float3(.58, .64, .76), curl) * (_CourtNight > .5 ? float3(.42, .52, .74) : 1);
                }
                else if (kind == 4)
                {
                    float3 w = i.web; float2 a = float2(w.x * .045 + w.z * .073 - t * .004, w.y * .092 + .023 * w.x); float n = Field(a), billow = Field(a * 2.9 + float2(.15 * n, t * .009));
                    alpha = sin(uv.x * 3.14159) * sin(uv.y * 3.14159) * smoothstep(3, 9, distance(w, EyeWeb())) * smoothstep(.23, .8, .69 * n + .31 * billow) * .51;
                    col = float3(.078, .14, .32) * (.56 + .70 * n - .18 * _CourtCover);
                }
                else if (kind == 5)
                {
                    float d = dot(uv, uv); alpha = (exp(-d * 6.5) * .46 + exp(-d * 32) * .53) * (1 - smoothstep(.55, 1, d)); col = i.tint.rgb;
                }
                else if (kind == 6) { col = i.tint.rgb; alpha = i.tint.a * exp(-3.2 * dot(uv, uv)) * (1 - smoothstep(.7, 1, length(uv))); }
                else { float r = length(uv); alpha = exp(-r * r * 7) * (1 - smoothstep(.66, 1, r)) * .16 * (1 - .5 * _CourtCover); col = float3(.32, .42, .68); }
                return float4(col * _Gain, saturate(alpha));
            }
            ENDHLSL
        }
    }
}
