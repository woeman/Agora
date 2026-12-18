// The dome behind everything: the painted glacial horizon (Nocturne) or a plain night with stars.
Shader "Agora/CourtSky"
{
    Properties { _Peaks ("Horizon painting", 2D) = "black" {} }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Background" "Queue" = "Background" }
        Pass
        {
            ZWrite Off Cull Off
            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "CourtCommon.hlsl"
            TEXTURE2D(_Peaks); SAMPLER(sampler_Peaks);
            CBUFFER_START(UnityPerMaterial) float4 _Peaks_ST; CBUFFER_END
            struct V { float4 positionCS : SV_POSITION; float3 web : TEXCOORD0; };
            V Vert(CourtIn i) { V o; o.web = Flip(i.positionOS.xyz); o.positionCS = ClipFromWeb(o.web); return o; }
            float4 Frag(V i) : SV_Target
            {
                float3 dir = normalize(i.web);
                if (_CourtNight < .5)
                {
                    float3 c = lerp(float3(.1441, .1620, .3185), float3(.0052, .0086, .0356), pow(saturate(dir.y), .45));
                    float2 cell = float2(atan2(dir.x, -dir.z) * 26, dir.y * 34), id = floor(cell), s = frac(cell) - .5 - (float2(Hash2(id), Hash2(id + 9)) - .5) * .7;
                    return float4(c + float3(.71, .78, .97) * step(.93, Hash2(id + 3)) * exp(-dot(s, s) * 240) * (.5 + .3 * sin(_CourtTime * .7 + id.x)) * smoothstep(.1, .3, dir.y), 1);
                }
                float u = atan2(dir.x, -dir.z) * .47746483 + .588, h = dir.y * 1.27 + .145, s = frac(u), v = clamp(h, .006, .993);
                float2 dx = float2(ddx(u) * .88, ddx(h)), dy = float2(ddy(u) * .88, ddy(h));
                // atan2 jumps by a full turn behind the player; that one seam must not blur.
                dx.x -= .88 * 3 * round(dx.x / (.88 * 3)); dy.x -= .88 * 3 * round(dy.x / (.88 * 3));
                float3 col = SAMPLE_TEXTURE2D_GRAD(_Peaks, sampler_Peaks, float2(s * .88, v), dx, dy).rgb;
                if (s < .13636) col = lerp(SAMPLE_TEXTURE2D_GRAD(_Peaks, sampler_Peaks, float2(.88 + s * .88, v), dx, dy).rgb, col, smoothstep(0, .13636, s));
                float vapour = Field(dir.xz * .7 + dir.y * float2(0, 2.3) + float2(_CourtTime * .0027, 0));
                col = col * float3(.54, .60, .79) * (1 - .26 * _CourtCover) + float3(.022, .048, .107) * (.32 + vapour);
                col = lerp(col, float3(.004, .012, .044), smoothstep(.87, 1.23, h));
                return float4(lerp(float3(.009, .018, .045), col, smoothstep(-.23, .22, h)), 1);
            }
            ENDHLSL
        }
    }
}
