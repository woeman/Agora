// Stone, metal, cliff, jewel and leaf. Lit by the court's lights with no reflection probe, then
// finished the way nocturne-vale.js finishes each family.
Shader "Agora/CourtLit"
{
    Properties
    {
        [HDR] _Base ("Colour (linear)", Vector) = (1,1,1,1)
        [HDR] _Glow ("Emission (linear)", Vector) = (0,0,0,0)
        _Metal ("Metalness", Float) = 0
        _Rough ("Roughness", Float) = .8
        _Family ("0 plain, 1 stone, 2 metal, 3 cliff, 4 moon, 5 leaf", Float) = 0
        _Bump ("Relief", Float) = 0
        _Map ("Slate in the colour", Float) = 0
        _Packed ("Vertex colours are square roots", Float) = 0
        _Wind ("Uses wind channel", Float) = 0
        [Enum(UnityEngine.Rendering.CullMode)] _Cull ("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Opaque" "Queue" = "Geometry" }
        Cull [_Cull]
        HLSLINCLUDE
        #pragma target 4.5
        #include "CourtCommon.hlsl"
        CBUFFER_START(UnityPerMaterial)
            float4 _Base, _Glow; float _Metal, _Rough, _Family, _Bump, _Map, _Packed, _Wind, _Cull;
        CBUFFER_END
        struct V { float4 positionCS : SV_POSITION; float3 ws : TEXCOORD0; float3 web : TEXCOORD1; float3 n : TEXCOORD2; float3 tint : TEXCOORD3; };
        float3 Sway(CourtIn i)
        {
            float3 ws = TransformObjectToWorld(i.positionOS.xyz);
            if (_Wind > .5)
            {
                float3 w = ToWeb(ws);
                ws.x -= sin(_CourtTime * .84 + w.x * .7 + w.z * .31) * i.a.x;
                ws.z += sin(_CourtTime * .68 + w.x + w.z) * i.a.x * .35;
            }
            return ws;
        }
        ENDHLSL

        Pass
        {
            Name "CourtForward"
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _ADDITIONAL_LIGHTS
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile_fragment _ _CLUSTER_LIGHT_LOOP
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            V Vert(CourtIn i)
            {
                V o; o.ws = Sway(i); o.positionCS = TransformWorldToHClip(o.ws); o.web = ToWeb(o.ws);
                o.n = TransformObjectToWorldNormal(i.normalOS); o.tint = _Packed > .5 ? i.colour.rgb * i.colour.rgb : i.colour.rgb; return o;
            }
            float3 Lamp(BRDFData brdf, Light l, float3 n, float3 v)
            {
                float d = dot(n, l.direction), through = _Family > 4.5 ? saturate((d + .4) / 1.4) : saturate(d); // light passes through leaves
                float3 radiance = l.color * (l.distanceAttenuation * l.shadowAttenuation * through);
                return (brdf.diffuse + brdf.specular * DirectBRDFSpecular(brdf, n, l.direction, v)) * radiance;
            }
            float4 Frag(V i, bool front : SV_IsFrontFace) : SV_Target
            {
                float3 nw = normalize(i.n) * (front || _Cull > .5 ? 1 : -1), v = normalize(_WorldSpaceCameraPos - i.ws), p = i.web;
                if (_Family > 3.5 && _Family < 4.5)
                {
                    // The moon: worn seas and craters, bright enough to read through cloud.
                    float seas = CloudNoise(i.n.xy * 2.3 + 4), pits = CloudNoise(i.n.xy * 7.1);
                    return float4(float3(.86, .84, .77) * (.55 + .5 * seas + .22 * pits) * (.72 + .35 * saturate(dot(nw, v))), 1);
                }
                float3 blend = pow(abs(nw), 3); blend /= max(.001, blend.x + blend.y + blend.z);
                float scale = _Family > 2.5 ? .143 : .52; float3 q = p * scale;
                float grit = dot(blend, float3(Crag(q.zy), Crag(q.xz), Crag(q.xy)));
                // Relief from the same slate, as three.js derives a bump from its height map.
                float3 dpx = ddx(i.ws), dpy = ddy(i.ws), r1 = cross(dpy, nw), r2 = cross(nw, dpx); float det = dot(dpx, r1);
                float3 grad = sign(det) * (ddx(grit) * r1 + ddy(grit) * r2);
                nw = normalize(abs(det) * nw - grad * _Bump + 1e-9 * nw);
                float3 albedo = _Base.rgb * i.tint * lerp(1, .25 + 2.2 * grit, _Map); float alpha = 1, leaf = step(4.5, _Family);
                // The web's darkest greens fall below the toe of the tone curve and read as black shards. Petals are too bright to change.
                albedo += leaf * float3(.026, .058, .06) * (1 - smoothstep(.02, .16, dot(albedo, float3(.21, .72, .07))));
                BRDFData brdf; InitializeBRDFData(albedo, _Metal, 0, 1 - _Rough, alpha, brdf);
                InputData inputData = (InputData)0; inputData.positionWS = i.ws; inputData.normalWS = nw; inputData.viewDirectionWS = v;
                inputData.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(i.positionCS);
                float occlusion = 1;
                #if defined(_SCREEN_SPACE_OCCLUSION)
                    occlusion = SampleAmbientOcclusion(inputData.normalizedScreenSpaceUV);
                #endif
                #if defined(_MAIN_LIGHT_SHADOWS_SCREEN)
                    float4 shadowCoord = ComputeScreenPos(TransformWorldToHClip(i.ws));
                #else
                    float4 shadowCoord = TransformWorldToShadowCoord(i.ws);
                #endif
                float3 c = brdf.diffuse * lerp(_CourtGroundLight.rgb, _CourtSkyLight.rgb, max(nw.y * .5 + .5, .5 * leaf)) * lerp(occlusion, 1, .5 * leaf);
                c += Lamp(brdf, GetMainLight(shadowCoord), nw, v);
                #if defined(_ADDITIONAL_LIGHTS) || defined(_CLUSTER_LIGHT_LOOP)
                    uint count = GetAdditionalLightsCount();
                    #if USE_CLUSTER_LIGHT_LOOP
                    for (uint k = 0; k < min(URP_FP_DIRECTIONAL_LIGHTS_COUNT, MAX_VISIBLE_LIGHTS); k++) c += Lamp(brdf, GetAdditionalLight(k, i.ws), nw, v);
                    #endif
                    LIGHT_LOOP_BEGIN(count)
                        c += Lamp(brdf, GetAdditionalLight(lightIndex, i.ws), nw, v);
                    LIGHT_LOOP_END
                #endif
                float3 n = normalize(mul((float3x3)_CourtToWeb, nw)); float haze = 1;
                if (_CourtNight > .5 && _Family > .5 && _Family < 1.5)
                {
                    float wet = smoothstep(.82, 1.85, 1.9 - p.y), patina = clamp(.42 + grit * 1.48, .33, 1.12), groove = abs(frac(p.y * 3.42 + grit * .049) - .5);
                    float cut = 1 - smoothstep(.004, .023 + fwidth(groove) * .64, groove), chips = 1 - smoothstep(.03, .135, grit), low = .70 + .30 * smoothstep(0, .6, p.y);
                    c *= patina * low * (1 - .24 * wet) * (1 - .32 * cut * (1 - abs(n.y)));
                    c *= lerp(float3(.79, .83, .95), float3(.25, .38, .42), wet * chips * .74);
                    c += float3(.012, .023, .058) * max(n.y, 0) * patina;
                }
                else if (_CourtNight > .5 && _Family > 1.5 && _Family < 2.5)
                {
                    float rim = pow(1 - abs(dot(nw, v)), 3); c *= .39 + min(.79, grit * 1.65); c += float3(.065, .087, .123) * rim;
                }
                else if (_CourtNight > .5 && _Family > 2.5 && _Family < 3.5)
                {
                    float stratum = Crag(p.xy * .042 + p.z * .021), face = clamp(dot(n, normalize(float3(-.82, .52, .14))) * .94 + .16, .06, 1);
                    float ridge = smoothstep(0, 10, p.y + stratum * 3), frost = smoothstep(.55, .91, grit * .83 + stratum * .17 + n.y * .22 + ridge * .42);
                    float3 shale = lerp(float3(.006, .013, .028), float3(.075, .106, .209), ridge * .74 + .12);
                    float3 stone = shale * (.13 + grit * 2.7) * (.19 + face * 1.57) + float3(.18, .28, .45) * frost * (.19 + face * .72);
                    float veil = Crag(p.xy * float2(.018, .064) + float2(_CourtTime * .002, 0)), away = smoothstep(16, 51, length(p.xz));
                    c = lerp(c * .57, stone, .89) + float3(.015, .031, .075) * away + float3(.012, .031, .079) * (.45 + .52 * veil) * (1 - smoothstep(-1, 5.2, p.y + veil * 1.6));
                    haze = .32;
                }
                c += _Glow.rgb;
                return float4(CourtFog(c, p, haze), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode" = "ShadowCaster" }
            ZWrite On ZTest LEqual ColorMask 0
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            float3 _LightDirection;
            float4 Vert(CourtIn i) : SV_POSITION
            {
                float4 p = TransformWorldToHClip(ApplyShadowBias(Sway(i), TransformObjectToWorldNormal(i.normalOS), _LightDirection));
                #if UNITY_REVERSED_Z
                    p.z = min(p.z, UNITY_NEAR_CLIP_VALUE);
                #else
                    p.z = max(p.z, UNITY_NEAR_CLIP_VALUE);
                #endif
                return p;
            }
            float4 Frag() : SV_Target { return 0; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode" = "DepthOnly" }
            ZWrite On ColorMask R
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            float4 Vert(CourtIn i) : SV_POSITION { return TransformWorldToHClip(Sway(i)); }
            float4 Frag(float4 p : SV_POSITION) : SV_Target { return p.z; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode" = "DepthNormals" }
            ZWrite On
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            struct D { float4 p : SV_POSITION; float3 n : TEXCOORD0; };
            D Vert(CourtIn i) { D o; o.p = TransformWorldToHClip(Sway(i)); o.n = TransformObjectToWorldNormal(i.normalOS); return o; }
            float4 Frag(D i) : SV_Target { return float4(NormalizeNormalPerPixel(i.n), 0); }
            ENDHLSL
        }
    }
}
