// The eclipse in the gate, its broken reflection in the star pool, and the lower falls.
Shader "Agora/CourtGate"
{
    Properties { _Kind ("0 eclipse, 1 star pool, 2 falls", Float) = 0 _Size ("Panel size", Vector) = (4.34, 4.51, 0, 0) }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Opaque" "Queue" = "Geometry+10" }
        Pass
        {
            Cull Off
            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "CourtCommon.hlsl"
            CBUFFER_START(UnityPerMaterial) float4 _Size; float _Kind; CBUFFER_END
            struct V { float4 positionCS : SV_POSITION; float2 v : TEXCOORD0; float3 web : TEXCOORD1; };
            V Vert(CourtIn i) { V o; o.web = Flip(i.positionOS.xyz); o.v = (i.a.xy - .5) * _Size.xy; o.positionCS = ClipFromWeb(o.web); return o; }
            float Mist(float2 p)
            {
                float2x2 m = float2x2(1.66, -1.27, 1.27, 1.66); float2 q = mul(m, p); return .53 * Noise2(p) + .27 * Noise2(q) + .14 * Noise2(mul(m, q)) + .06 * Noise2(8 * p);
            }
            float3 Heaven(float2 p)
            {
                float r = length(p), a = atan2(p.y, p.x + .0001), t = _CourtTime * .066; float2 ray = float2(cos(a), sin(a));
                float f = Mist(p * 2.6 + float2(-t, .2 * t) + ray * .6), n = Mist(p * 4 + f * 1.25 + float2(0, t)), plasma = Mist(ray * 7 + p * 2 - t), d = abs(r - .61);
                float3 low = float3(.007, .01, .048), gas = lerp(float3(.19, .035, .62), float3(.032, .40, .94), n); float fog = pow(saturate(f * n * 2.42), 2);
                float3 col = low + gas * fog * lerp(.59, 1.4, plasma); float2 cell = p * 14, id = floor(cell), star = frac(cell) - float2(Hash2(id), Hash2(-id));
                col += float3(.81, .95, 1) * exp(-dot(star, star) * 97) * pow(Hash2(id + 7), 5) * (1 + .57 * sin(_CourtTime + id.x)) + gas * pow(plasma, 1.6) * 3.2 * exp(-d * 3.5);
                float flare = max(0, cos(a - .68));
                col += float3(.12, .63, 1) * exp(-d * 18) * (.54 + plasma * 1.28) + float3(1.8, 1.42, 1) * exp(-d * 88) * (.32 + flare) + float3(1.2, 1, .62) * pow(flare, 41) * exp(-d * 7);
                float3 echo = _CourtEcho.rgb; col = lerp(col, echo * (.33 + fog * 2.4 + 1.75 * exp(-d * 8)), min(.74, length(echo))) + echo * (2.1 + plasma) * exp(-d * 14);
                return lerp(low * .54, col, smoothstep(.573, .612, r));
            }
            float4 Frag(V i) : SV_Target
            {
                float2 v = i.v; float t = _CourtTime; float3 col;
                if (_Kind < .5)
                {
                    float2 uv = float2(v.x, v.y + .165); clip(1 - length(float2(v.x / 2.129, max(0, uv.y - .57) / 1.73)));
                    col = Heaven(uv) + float3(.04, .18, .63) * smoothstep(1.9, 2.21, abs(uv.x));
                }
                else if (_Kind < 1.5)
                {
                    float3 eye = normalize(EyeWeb() - i.web); float2 p = float2(v.x, v.y - 1.05);
                    float rip = Noise2(float2(p.x * 6 + t * .27, p.y * 31 - t * .68)), chop = Noise2(float2(p.x * 17 + rip, p.y * 58 + t * .76)), trail = sin(p.y * 71 + rip * 6 + t * 1.4);
                    float2 ripple = float2(.026 * trail + .055 * rip, .16 * rip + .041 * trail); float3 N = normalize(float3(.026 * (rip - .5), 1, .058 * (chop - .5) + .006 * trail)), refl = reflect(-eye, N);
                    float fresnel = pow(1 - max(0, dot(eye, N)), 3), hit = (-7.66 - i.web.z) / min(-.15, refl.z); float2 gate = i.web.xy + hit * refl.xy - float2(0, 2.82);
                    float mirror = smoothstep(.02, .25, -refl.z) * (1 - smoothstep(1.63, 2.46, length(gate))); float2 reflection = lerp((p + ripple) * float2(1, .89), gate, mirror);
                    float fade = 1 - smoothstep(.25, 2.45, length(reflection)), gleam = pow(max(0, trail), 5) * rip, sparkle = smoothstep(.51, .86, .29 * rip + .46 * chop + .25 * (.5 + .5 * trail));
                    col = float3(.002, .012, .036) + float3(.018, .064, .15) * rip * chop + Heaven(reflection) * fade * (.26 + .25 * rip + .52 * mirror);
                    col += float3(.092, .19, .33) * (.35 + chop) * fresnel * (1 - _CourtCover * .57) + float3(.19, .39, .67) * sparkle * sparkle * (.42 + fresnel);
                    float dist = length(float2(4.7 - abs(v.x), Mod(v.y + 2.565, 1.71) - .855));
                    col += float3(.19, .49, .96) * pow(.5 + .5 * cos(38 * dist - 2.8 * t + trail * .38), 7) * exp(-3.85 * dist) + float3(.04, .22, .73) * exp(-dist * 3.3) * (.8 + gleam);
                    for (int k = 0; k < 4; k++)
                    { float3 d = float3((k < 2 ? -.83 : .83) * ((k == 0 || k == 3) ? 3.53 : 1), .32, 5.65) - i.web; col += float3(.23, .53, 1) * (pow(max(dot(normalize(d), refl), 0), 55) + .41 * exp(-length(d) * 1.67)) * (.28 + 2.1 * sparkle); }
                    float lane = abs(v.x) + .09 * trail; col += float3(.38, .57, 1) * (exp(-abs(lane - .83) * 6) + exp(-abs(lane - 2.93) * 6)) * gleam * smoothstep(-2.5, 2.6, v.y) + float3(.69, .23, .036) * sparkle * exp(-abs(lane - 2.37) * 3);
                    float ring = length(p); col += float3(.10, .19, .38) * pow(.5 + .5 * cos(32 * ring - 2.1 * t + .7 * trail), 8) * exp(-abs(ring - 1.13) * 3) * (.3 + rip);
                }
                else
                {
                    float q = .5 - v.y, f = t * 1.1 - q * 2, strands = Noise2(float2(v.x * 41, f)), sweep = Noise2(float2(v.x * 9, f * 2));
                    col = lerp(float3(.01, .065, .26), float3(.12, .69, 1), strands * sweep) + float3(.41, .9, 1) * smoothstep(.61, .86, strands) + float3(.48, .88, 1) * smoothstep(.85, 1.17, q + .22 * sweep);
                }
                return float4(col, 1);
            }
            ENDHLSL
        }
    }
}
