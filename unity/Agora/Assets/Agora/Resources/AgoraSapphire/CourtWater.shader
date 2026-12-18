// Channels, pools, rivers, spillways and fountain jets in one draw. Ported from arena-sapphire-fx.js.
// a: uv, travel, flow (0 still, 1 falling sheet, 2 jet, 3 river). b: direction, speed, depth. colour: r round, g formal.
Shader "Agora/CourtWater"
{
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Transparent" "Queue" = "Transparent-40" }
        Pass
        {
            Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off
            HLSLPROGRAM
            #pragma target 4.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "CourtCommon.hlsl"
            struct V { float4 positionCS : SV_POSITION; float3 web : TEXCOORD0; float4 a : TEXCOORD1; float4 b : TEXCOORD2; float2 c : TEXCOORD3; };
            V Vert(CourtIn i)
            {
                V o; float3 p = Flip(i.positionOS.xyz); float t = _CourtTime, flow = i.a.w, travel = i.a.z, speed = i.b.z;
                if (flow < .5) p.y += (.009 * sin(p.z * 8.1 - t * 1.75) + .006 * sin(p.x * 15 + p.z * 3.1 + t * .91)) * (.4 + .6 * speed);
                else if (flow > 2.5) p.y += .010 * sin(travel * 6.4 - t * 2.4 * speed) + .006 * sin(i.a.x * 11 + travel * 3.2 - t * speed);
                else { float wave = sin(i.a.y * 28 - t * 6.1 + p.z) * .008; p.z += wave; p.x += wave * .45; }
                o.positionCS = ClipFromWeb(p); o.web = p; o.a = i.a; o.b = i.b; o.c = i.colour.rg; return o;
            }
            float4 Frag(V i) : SV_Target
            {
                float2 uv = i.a.xy, dir = i.b.xy; float travel = i.a.z, flowKind = i.a.w, speed = i.b.z, deep = i.b.w, rounded = i.c.x, formal = i.c.y, t = _CourtTime;
                float falling = step(.5, flowKind) * (1 - step(2.5, flowKind)), river = step(2.5, flowKind); float2 q = i.web.xz;
                float flow = lerp(sin(q.y * 11 - t * 2.4 + sin(q.x * 13 + t) * 1.8), sin(travel * 9 - t * 4.8 * speed + sin(uv.x * 8 + t * .6) * 1.3), river);
                float2 drift = lerp(float2(t * .19, -t * .31), -dir * t * .40 * speed, river);
                float broad = Field(q * .16 + drift * .045), fine = Field(q * .83 + drift * .11 + float2(.31, .57)), facets = broad * .63 + fine * .37;
                float along = .075 * cos(travel * 6.4 - t * 2.4 * speed);
                float2 ripple = lerp(float2(.11 * cos(q.x * 15 + q.y * 3.1 + t * .91), .10 * cos(q.y * 8.1 - t * 1.75)), dir * along + float2(-dir.y, dir.x) * .065 * cos(uv.x * 11 + travel * 3.2 - t * speed), river);
                ripple *= lerp(.40 + speed * .50, 1, river); ripple += (float2(broad, fine) - .5) * .045;
                float3 N = normalize(float3(ripple.x, 1, ripple.y)), E = normalize(EyeWeb() - i.web), moon = normalize(float3(-3, 14, -32));
                float fresnel = pow(1 - max(0, dot(N, E)), 3), glance = max(0, dot(reflect(-moon, N), E));
                float edge = saturate(rounded > .5 ? 1 - length((uv - .5) * 2) : min(uv.x, 1 - uv.x) * 2), depth = deep * (.24 + .76 * smoothstep(.02, .72, edge));
                float shallow = 1 - smoothstep(.12, .72, depth);
                float3 col = lerp(float3(.027, .105, .112), float3(.008, .029, .053), depth) + float3(.055, .105, .14) * facets * .37;
                col = lerp(col, float3(.18, .31, .40), fresnel * .55) + pow(glance, 92) * (.3 + .7 * facets) * (1 - .65 * _CourtCover) * float3(.38, .58, .75);
                float lacing = smoothstep(.43, .61, fine + .12 * flow), foam = (1 - smoothstep(.012, lerp(.14, .065, formal), edge)) * (.035 + .16 * lacing);
                col += (foam + pow(max(0, flow), 15) * smoothstep(.47, .63, fine) * river * .055) * float3(.32, .46, .48);
                float2 bent = q * 7.4 + float2(sin(q.y * 2.8 + t * .28), cos(q.x * 3.2 - t * .21)) * .84;
                col += pow(1 - smoothstep(.025, .14, abs(sin(bent.x) * cos(bent.y))), 2) * shallow * (.012 + .018 * formal) * float3(.45, .79, .68);
                float poolR = length((uv - .5) * 2), rings = pow(max(0, sin(poolR * 43 - t * 2.6)), 18) * (1 - smoothstep(.15, 1, poolR)) * rounded;
                col += rings * (1 - deep) * float3(.024, .045, .055);
                float3 copper = 0;
                for (int k = 0; k < 6; k++)
                {
                    float3 d = _CourtFires[k].xyz - i.web, L = normalize(d); float d2 = dot(d, d), s = max(0, dot(reflect(-L, N), E)), heat = _CourtFires[k].w;
                    copper += float3(1.49, .38, .057) * heat * (pow(s, 19) * .62 + .39 * exp(-1.65 * length(d.xz))) * (.21 + facets * facets * 2) / (1 + d2 * .10);
                    col += float3(.86, .31, .055) * pow(s, 48) * heat * (.45 + .55 * facets) / (1 + d2 * .16);
                }
                float tube = step(1.5, flowKind) * (1 - river), stream = lerp(travel * .84, uv.x, tube), across = lerp(uv.x, uv.y, tube);
                float strands = .5 + .5 * sin(across * 39 + sin(stream * 14 - t * 3.8) * 1.6), rushing = .5 + .5 * sin(stream * 47 - t * 9.2 + across * 13), beads = .65 + .35 * sin(stream * 87 - t * 14.3 + across * 23);
                float3 sheet = float3(.014, .046, .066) + float3(.13, .24, .29) * pow(strands, 7) + float3(.026, .052, .063) * rushing + pow(max(0, rushing * beads), 9) * float3(.12, .19, .20);
                col = lerp(col, sheet, falling); float feather = smoothstep(0, .08, across) * (1 - smoothstep(.92, 1, across));
                float alpha = lerp(.52 + .34 * depth + .08 * fresnel, (.28 + .43 * strands * strands) * beads * feather, falling);
                if (_CourtNight > .5)
                {
                    float d = length(float2(abs(q.x) - 4.20, Mod(q.y + 1.375, 2.75) - 1.375)), glint = pow(.5 + .5 * sin(d * 42 - t * 5 + broad * 3), 5) * exp(-d * 3), bath = length(float2(abs(q.x) - 2.45, q.y + 5.30));
                    float2 cuv = float2(q.x + .085 * sin(q.y * 9.4 + t * 1.78 + fine * 4), q.y + .044 * cos(q.x * 9 + t * .82));
                    float chop = Field(cuv * float2(.71, 3.7) + float2(t * .026, -.12 * t)), shimmer = Field(cuv * float2(1.56, 6.3) + float2(-.06 * t, .19 * t));
                    float fleck = smoothstep(.58, .86, .58 * shimmer + .36 * chop + .17 * fine), wake = exp(-2.8 * d), fringe = smoothstep(.05, .71, edge), gilt = pow(glance, 31) * (1 - .63 * _CourtCover);
                    float riffle = smoothstep(.32, .77, .5 * shimmer + .5 * chop), lip = 1 - smoothstep(0, .119, edge), glass = (.12 + 1.47 * riffle) * (.49 + .61 * fine);
                    float3 water = lerp(float3(.001, .004, .018), float3(.002, .024, .058), fringe) + float3(.009, .045, .099) * glass * (1.44 * chop + fine + .22 * flow);
                    water += float3(.25, .59, .97) * fleck * (.09 + .45 * glint + gilt + .35 * wake) + float3(.065, .31, .57) * (glint * .79 + wake * (.32 + chop) * .78);
                    water += float3(.11, .44, .77) * max(0, 1 - bath) * (.32 + .67 * fleck + .24 * rings) + copper * (.09 + 1.94 * riffle * riffle) + float3(.18, .32, .52) * gilt * facets * glass;
                    water *= .31 + .69 * fringe;
                    water += float3(.19, .38, .46) * (lip * fleck + glint * chop + wake * wake * riffle) + float3(.24, .47, .72) * pow(riffle, 4) * (.11 + .83 * glint + .53 * fresnel);
                    float2 threadUV = float2(across * 2.4, stream * .49 - t * .52); float thread = Field(threadUV + sin(stream * 6 - t * 3.2) * .061), froth = Field(threadUV * float2(1.91, 3.7));
                    float plume = smoothstep(.19, .84, thread * .61 + froth * .43);
                    float3 spray = float3(.049, .21, .37) + float3(.28, .51, .73) * plume + float3(.7, .85, .91) * (pow(froth, 4) + .40 * pow(strands, 12) * plume);
                    col = lerp(col * .17 + water, spray, falling); alpha = lerp(.94, feather * (.40 + .53 * plume), falling);
                }
                return float4(CourtFog(col, i.web, .6), saturate(alpha));
            }
            ENDHLSL
        }
    }
}
