// Cut-out wisteria and spruce boughs, and the silk standards. They sway in the vertex stage.
Shader "Agora/CourtPlant"
{
    Properties { _Leaf ("Painting", 2D) = "white" {} _Kind ("0 wisteria, 1 spruce, 2 silk", Float) = 0 }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "TransparentCutout" "Queue" = "AlphaTest" }
        Cull Off
        HLSLINCLUDE
        #pragma target 4.5
        #include "CourtCommon.hlsl"
        TEXTURE2D(_Leaf); SAMPLER(sampler_Leaf);
        CBUFFER_START(UnityPerMaterial) float4 _Leaf_ST; float _Kind; CBUFFER_END
        struct V { float4 positionCS : SV_POSITION; float4 a : TEXCOORD0; float3 web : TEXCOORD1; };
        V Vert(CourtIn i)
        {
            V o; float3 p = Flip(i.positionOS.xyz); float t = _CourtTime; float2 uv = i.a.xy;
            if (_Kind < .5)
            {
                float hang = (1 - uv.y) * (1 - uv.y) * i.b.x; p.x += .097 * hang * sin(t * 1.43 + i.a.z + uv.y); p.z += .026 * hang * cos(t * 1.97 + i.a.z * 1.2);
            }
            else if (_Kind < 1.5) p.y += .055 * uv.x * uv.x * i.b.x * sin(t * .98 + i.a.z);
            else
            {
                // Waves gain strength toward the hem; the rod edge never moves.
                float fall = 1 - uv.y, beat = t * 1.52 + p.x * .4 - fall * 3.4, gust = sin(beat) + .51 * sin(1.66 * beat - .68 + uv.x); float3 c = float3(uv.x - .5, -fall, 0);
                c.z += .047 * sin(uv.x * 16 + .23 + gust * fall) * (1 - .53 * fall) + .136 * fall * gust; c.x += fall * fall * (.12 + .12 * gust); c.y += fall * (.009 * gust * gust + .017 * cos(c.x * 7 + beat));
                c *= i.a.zwz; float yaw = i.b.x; p += float3(c.x * cos(yaw) + c.z * sin(yaw), c.y, c.z * cos(yaw) - c.x * sin(yaw));
            }
            o.web = p; o.a = i.a; o.positionCS = ClipFromWeb(p); return o;
        }
        void Cut(V i) { if (_Kind < 1.5) clip(SAMPLE_TEXTURE2D(_Leaf, sampler_Leaf, i.a.xy).a - .4); else clip(i.a.y - .28 * abs(i.a.x - .5)); }
        float Rule(float d, float r) { float aa = max(fwidth(d) * .65, 1e-5); return 1 - smoothstep(r - aa, r + aa, abs(d)); }
        ENDHLSL
        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            float4 Frag(V i) : SV_Target
            {
                Cut(i); float2 v = i.a.xy; float3 col;
                if (_Kind < .5)
                {
                    float fire = exp(-length(float3(abs(i.web.x) - 4.65, i.web.y - 1, abs(i.web.z) - 3.65)) * 1.69);
                    col = SAMPLE_TEXTURE2D(_Leaf, sampler_Leaf, v).rgb * (float3(.64, .77, 1.26) * i.a.w + float3(2.75, .98, .14) * fire * (1 + .18 * sin(_CourtTime * 7))) * (.6 + .51 * v.y);
                }
                else if (_Kind < 1.5)
                {
                    col = SAMPLE_TEXTURE2D(_Leaf, sampler_Leaf, v).rgb * float3(.29, .53, .85) * (i.a.w + .35 * v.x) * (.58 + .45 * v.y);
                    col = lerp(col, float3(.053, .09, .173), .53 * smoothstep(15, 45, distance(EyeWeb(), i.web)));
                }
                else
                {
                    float3 n = normalize(cross(ddx(i.web), ddy(i.web))); float lustre = pow(abs(dot(n, normalize(float3(.45, .66, .84)))), 3), x = abs(v.x - .5), hem = v.y - .28 * x;
                    float trim = Rule(x - .433, .017) + Rule(x - .37, .005) + Rule(hem - .048, .009) + Rule(hem - .076, .004); float2 p = float2(v.x - .5, (v.y - .64) * 2.84);
                    float a = atan2(p.y, p.x + .0001), r = length(p); trim += Rule(r - .245, .013) + 1 - smoothstep(.111, .162, r - .207 * pow(max(0, cos(8 * a)), 3));
                    trim += Rule(x - .035, .011) * (1 - smoothstep(.27, .33, abs(v.y - .48))) + Rule(x + abs(v.y - .278) * 1.65 - .124, .012);
                    col = lerp(lerp(float3(.008, .018, .065), float3(.036, .104, .365), lustre), float3(.53, .26, .067) * (.38 + 1.81 * lustre), saturate(trim)) * (.57 + v.y * .6);
                }
                return float4(CourtFog(col, i.web, .4), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Tags { "LightMode" = "DepthOnly" } ColorMask R
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            float4 Frag(V i) : SV_Target { Cut(i); return i.positionCS.z; }
            ENDHLSL
        }
        Pass
        {
            Tags { "LightMode" = "DepthNormals" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            float4 Frag(V i) : SV_Target { Cut(i); return float4(0, 1, 0, 0); }
            ENDHLSL
        }
    }
}
