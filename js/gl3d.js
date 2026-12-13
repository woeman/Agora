'use strict';
// =====================================================================
// GL3D — each philosopher as a lit 3D relief cut from their painting.
// Depth comes from a monocular depth model run over the artwork; the figure
// is a displaced mesh on a marble pedestal, drawn in WebGL between the floor
// (2D canvas below) and the effects (2D canvas above), with the same camera.
// =====================================================================
const G = {ok: false, figs: {}, lights: [], debris: [], impact: 0, efx: []};
const FIG_DET = {board: .78, view: 1.5}; // mesh density for board figures and for the close-up viewer
const PED_H = .12, FACE_LIM = 1.55; // figures turn to face their target, but not fully away from the camera
const SK_MAXJ = 40; // bones a skinned (Meshy) champion may have; 160 vertex uniform vectors, well inside every phone GPU
const VS = `attribute vec3 aPos;attribute vec3 aNor;attribute vec2 aUv;attribute vec4 aCol;attribute vec2 aM;attribute vec4 aJ;attribute vec4 aWt;
uniform mat4 uP,uV,uM;uniform mat3 uN;uniform vec4 uSw;uniform float uSk;uniform mat4 uB[${SK_MAXJ}];varying vec3 vW;varying vec3 vN;varying vec2 vUv;varying float vY;varying vec4 vCol;varying vec3 vO;varying vec2 vM;
void main(){vec3 p=aPos;vec3 nn=aNor;
 if(uSk>.5){mat4 S=uB[int(aJ.x)]*aWt.x+uB[int(aJ.y)]*aWt.y+uB[int(aJ.z)]*aWt.z+uB[int(aJ.w)]*aWt.w;p=(S*vec4(p,1.)).xyz;nn=mat3(S)*nn;} // skinned champions: four bones per vertex
 if(uSw.y>0.){float hk=uSw.y*smoothstep(.62,0.,p.y);p.x+=hk*sin(uSw.x*1.3+p.y*7.+p.z*5.);p.z+=hk*.7*sin(uSw.x*1.05+p.y*6.+p.x*6.+1.);} // hems and cloaks stir
 if(uSw.z!=0.){float ch=smoothstep(.5,.66,p.y)*smoothstep(.8,.7,p.y);p.xz*=1.+uSw.z*ch;p.y+=uSw.z*.25*smoothstep(.55,.75,p.y);} // breathing
 vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=uN*nn;vUv=aUv;vY=p.y;vCol=aCol;vO=aPos;vM=aM;gl_Position=uP*uV*w;}`;
const FS = `precision highp float;
uniform sampler2D uTex;uniform sampler2D uDet;uniform float uDetK;uniform float uMode;uniform vec3 uCol;uniform vec3 uAmb;uniform vec3 uKeyDir;uniform vec3 uKeyCol;uniform vec3 uRimCol;uniform vec3 uCam;
uniform vec4 uLP[12];uniform vec4 uLC[12];uniform int uNL;uniform float uFlash,uDis,uGhost,uImpact,uGlow,uSpec;uniform vec3 uEdge,uTint,uGlowCol;uniform float uTintK;uniform vec4 uBack;uniform vec4 uFX;uniform vec4 uE;
varying vec3 vW;varying vec3 vN;varying vec2 vUv;varying float vY;varying vec4 vCol;varying vec3 vO;varying vec2 vM;
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 if(uMode>2.5){ // additive energy: mode in uFX.x (0 column, 1 helix ribbon, 2 shell, 3 ground wave), reveal uFX.y, time uFX.z, alpha uFX.w
  vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);float fr=1.-abs(dot(N,V));float m=uFX.x,pr=uFX.y;
  float sc=nz(vec2(vUv.x*uE.w*7.,vUv.y*4.-uFX.z*uE.z))*.65+nz(vec2(vUv.x*uE.w*19.,vUv.y*11.-uFX.z*uE.z*1.8))*.35;
  float a=1.;
  if(m<1.5){ if(vUv.y>pr)discard; a=sin(3.14159*clamp(vUv.y/max(pr,.001),0.,1.)); if(m>.5)a*=1.-pow(abs(vUv.x*2.-1.),2.); }
  else if(m>2.5){ a=smoothstep(pr-.22,pr,vUv.x)*(1.-smoothstep(pr,pr+.035,vUv.x)); }
  float I=uFX.w*a*(uE.y+uE.x*pow(fr,1.6))*(.4+sc*1.2);
  gl_FragColor=vec4(uCol*I,0.);return;}
 vec4 base;vec3 emis=vec3(0.);bool fig=uMode>1.5;bool ped=uMode>2.1;bool sculpt=fig&&!ped;float w=0.;
 // materials, baked per vertex: 0 cloth, 1 skin, 2 hair, 3 gilt, 4 leather and wood, 5 paper, 6 glass, 7 steel, 8 silk
 float mt=sculpt?floor(vM.y+.5):-1.;float ao=sculpt?vM.x:1.;
 bool SK=mt==1.,HR=mt==2.,GD=mt==3.,LE=mt==4.,PA=mt==5.,GL=mt==6.,ST=mt==7.,SI=mt==8.,CL=mt==0.;float metal=(GD||ST)?1.:0.;
 if(uMode<.5)base=texture2D(uTex,vUv);else if(!fig)base=vec4(uCol,1.);
 else{vec4 t=ped?vec4(0.):texture2D(uTex,vUv);w=max(vCol.a,0.)*smoothstep(.5,.95,t.a);vec3 vc=vCol.rgb;emis=vc*max(-vCol.a,0.);
  // surface grain: a fine weave on wool, a soft twill on silk, strands in hair, a hammered sheen on metal, marble on a plinth
  float br;
  if(ped)br=.93+.1*nz(vec2(vO.x*9.+vO.z*4.,vO.y*30.+vO.z*9.))*nz(vO.xz*23.);
  else if(HR)br=.8+.32*nz(vec2((vO.x+vO.z)*260.,vO.y*22.))+.08*nz(vO.xy*40.);
  else if(metal>.5)br=.95+.1*nz(vO.xy*vec2(90.,110.)+vO.z*40.);
  else if(SK)br=.98+.04*nz(vO.xy*300.+vO.z*170.);
  else if(SI)br=.97+.04*nz(vec2(vO.x*60.+vO.y*60.,vO.z*200.));
  else if(PA||LE)br=.94+.08*nz(vO.xy*vec2(70.,80.)+vO.z*30.);
  else br=.955+.06*nz(vO.xy*vec2(150.,170.)+vO.z*61.)+.035*nz(vO.xy*vec2(23.,9.));
  // in close-up, the brushwork of the champion's own painting runs through the cloth
  if(uDetK>0.&&(CL||SI||LE)){float dt=texture2D(uDet,vec2(atan(vO.x,vO.z)*.3183+.5,vO.y*2.1)).r;br*=1.+(dt-.5)*uDetK;}
  base=vec4(mix(vc*br,t.rgb*1.08,w),1.);
  if(!gl_FrontFacing&&uBack.a>.5)base.rgb=uBack.rgb*br;}
 if(base.a<.5)discard;
 float n=fig?nz(vO.xy*vec2(11.,9.)+vO.z*7.)*.62+nz(vO.zy*3.)*.38:nz(vUv*vec2(14.,18.))*.62+nz(vUv*4.)*.38;
 float dz=uDis*1.15-.08; if(uDis>0.&&n<dz)discard;
 float edge=uDis>0.?1.-smoothstep(dz,dz+.07,n):0.;
 if(uGhost>0.&&h21(floor(gl_FragCoord.xy))>uGhost)discard;
 vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N;
 vec3 V=normalize(uCam-vW);
 float ndl=dot(N,-uKeyDir);
 float wr=SK?.5:CL||SI?.18:HR?.25:0.; float kd=max((ndl+wr)/(1.+wr),0.); // skin and wool wrap the light, like flesh and felt
 float hemi=fig?mix(.42,1.15,N.y*.5+.5):1.;
 if(ped){float r=length(vO.xz);if(vO.y>.118)ao=mix(.52,1.,smoothstep(.13,.235,r));} // the figure's soft shadow on its plinth
 float sh=mix(1.,ao,.65); // occlusion also shades the key light: creases stay dark under direct light
 vec3 L=uAmb*hemi*ao+uKeyCol*kd*sh*(1.-metal*.75);
 if(SK)L+=uKeyCol*vec3(.42,.12,.06)*max(0.,1.-abs(ndl+.05)*3.2)*sh; // light bleeding red through the skin at the terminator
 float rim=pow(1.-max(dot(N,V),0.),2.2);
 L+=uRimCol*rim*(fig?.7:1.)*(sculpt?ao:1.);
 // specular lobe by material: exponent and strength
 float sp=CL?8.:SK?22.:HR?40.:GD?64.:LE?18.:PA?6.:GL?50.:ST?96.:SI?16.:30.;
 float ss=CL?.12:SK?.32:HR?.32:GD?3.2:LE?.45:PA?.08:GL?1.2:ST?3.:SI?.75:1.;
 vec3 spT=metal>.5?(GD?base.rgb*1.6+.06:mix(base.rgb,vec3(1.),.5)):vec3(1.);
 vec3 spec=vec3(0.);
 for(int i=0;i<12;i++){if(i>=uNL)break;vec3 d=uLP[i].xyz-vW;float r=length(d);float at=max(0.,1.-r/max(uLP[i].w,.001));at*=at;vec3 ld=d/max(r,.001);
  L+=uLC[i].rgb*uLC[i].a*at*(max(dot(N,ld),0.)*.85+.15)*(sculpt?sh:1.)*(1.-metal*.6);
  spec+=uLC[i].rgb*uLC[i].a*at*pow(max(dot(N,normalize(ld+V)),0.),sculpt?sp:24.)*uSpec*(sculpt?ss:1.)*spT;}
 spec+=uKeyCol*pow(max(dot(N,normalize(-uKeyDir+V)),0.),ped?60.:sculpt?sp:30.)*uSpec*(ped?1.4:sculpt?ss*2.4*sh:.6)*spT;
 if(sculpt&&metal>.5){vec3 Rf=reflect(-V,N);float sky=smoothstep(-.25,.85,Rf.y);vec3 env=mix(vec3(.05,.045,.04),mix(uAmb*1.4,uKeyCol*1.2,sky),sky)+uRimCol*pow(1.-max(dot(N,V),0.),3.)*.8; // gilt and steel mirror a dim hall and a bright window
  spec+=env*spT*.55*ao;}
 if(sculpt&&(CL||SI))spec+=(uKeyCol*.5+uRimCol)*pow(rim,SI?2.:3.)*(SI?.3:.16)*(1.-w)*ao; // a soft sheen at the silhouette of wool and silk
 if(HR){vec3 T=normalize(cross(N,vec3(1.,0.,0.)));float th=dot(T,normalize(-uKeyDir+V));spec+=uKeyCol*.18*pow(sqrt(max(0.,1.-th*th)),70.)*ao*(.4+.6*nz(vec2((vO.x+vO.z)*200.,vO.y*14.)));} // a sheen across the strands
 vec3 c=base.rgb*L*(1.-min(1.,length(emis)))+spec+emis*1.5;
 c=mix(c,uTint,uTintK);
 c+=uGlowCol*uGlow*(.35+rim*1.4);
 // filmic tone curve (ACES fit) and a little saturation: a lit statuette rather than plastic
 if(sculpt||ped){c*=.86;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);float lu=dot(c,vec3(.299,.587,.114));c=mix(vec3(lu),c,1.08);}
 else{c=c*(1.+c*.1)/(1.+c*.78)*1.3; float lu=dot(c,vec3(.299,.587,.114)); c=mix(vec3(lu),c,1.1);}
 c+=vec3(1.,.96,.88)*uFlash;
 c+=uEdge*edge*2.6;
 if(!gl_FrontFacing)c*=(fig&&uBack.a>.5)?.72:.3;
 c=mix(c,vec3(1.),uImpact);
 gl_FragColor=vec4(c,1.);}`;

// a GL context with the figure program; the board and the close-up viewer each have one
function ctxMake(cv) {
  let gl = null; try { gl = cv.getContext('webgl', {alpha: true, premultipliedAlpha: true, antialias: true, depth: true}) || cv.getContext('experimental-webgl'); } catch (e) {}
  if (!gl) return null;
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const C = {gl, prog, cv, figs: {}, elemU32: !!gl.getExtension('OES_element_index_uint'),
    a: {pos: gl.getAttribLocation(prog, 'aPos'), nor: gl.getAttribLocation(prog, 'aNor'), uv: gl.getAttribLocation(prog, 'aUv'), col: gl.getAttribLocation(prog, 'aCol'), m: gl.getAttribLocation(prog, 'aM'), j: gl.getAttribLocation(prog, 'aJ'), w: gl.getAttribLocation(prog, 'aWt')}, u: {}};
  for (const k of ['uP', 'uV', 'uM', 'uN', 'uSw', 'uTex', 'uMode', 'uCol', 'uAmb', 'uKeyDir', 'uKeyCol', 'uRimCol', 'uCam', 'uLP', 'uLC', 'uFlash', 'uDis', 'uGhost', 'uImpact', 'uGlow', 'uSpec', 'uEdge', 'uTint', 'uTintK', 'uGlowCol', 'uBack', 'uFX', 'uE', 'uNL', 'uDet', 'uDetK', 'uSk', 'uB']) C.u[k] = gl.getUniformLocation(prog, k);
  const prev = G.cur; useCtx(C); C.cyl = meshCylinder(1, 1, 40); C.cube = meshCube(); C.efm = efxMeshes(C); if (prev) useCtx(prev);
  for (const k of ['j', 'w']) if (C.a[k] >= 0) { gl.disableVertexAttribArray(C.a[k]); gl.vertexAttrib4f(C.a[k], 0, 0, 0, 0); } gl.uniform1f(C.u.uSk, 0);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); return C; }
function useCtx(C) { G.cur = C; G.efm = C.efm; G.gl = C.gl; G.prog = C.prog; G.u = C.u; G.a = C.a; G.elemU32 = C.elemU32; G.cyl = C.cyl; G.cube = C.cube; G.figs = C.figs; G.cv = C.cv; }
function glInit() {
  const cv = $('gl'); let C = null;
  try { C = ctxMake(cv); } catch (e) { console.warn('3D figures unavailable:', e); }
  if (!C) { cv.style.display = 'none'; return false; }
  G.main = C; useCtx(C); G.ok = true; glResize(); return true;
}
function glResize() { if (!G.ok) return; const C = G.main; C.cv.width = R.cv.width; C.cv.height = R.cv.height; C.gl.viewport(0, 0, C.cv.width, C.cv.height); }
function buffers(pos, nor, uv, idx) { const gl = G.gl; const mk = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  return {pos: mk(new Float32Array(pos)), nor: mk(new Float32Array(nor)), uv: mk(new Float32Array(uv)), idx: mk(idx.length > 65535 && G.elemU32 ? new Uint32Array(idx) : new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER), n: idx.length, u32: idx.length > 65535 && G.elemU32}; }
function meshCylinder(r, h, seg) { const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, 0, z, x, h, z); nor.push(x / r, 0, z / r, x / r, 0, z / r); uv.push(0, 0, 0, 0); }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const c = pos.length / 3; pos.push(0, h, 0); nor.push(0, 1, 0); uv.push(0, 0); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; pos.push(Math.cos(a) * r, h, Math.sin(a) * r); nor.push(0, 1, 0); uv.push(0, 0); } for (let i = 0; i < seg; i++) idx.push(c, c + 1 + i, c + 2 + i);
  return buffers(pos, nor, uv, idx); }
function meshCube() { const pos = [], nor = [], uv = [], idx = []; const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [nx, ny, nz] of F) { const b = pos.length / 3; const u = ny ? [1, 0, 0] : [0, 1, 0], v = [ny * u[2] - nz * u[1], nz * u[0] - nx * u[2], nx * u[1] - ny * u[0]];
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push((nx + u[0] * s + v[0] * t) * .5, (ny + u[1] * s + v[1] * t) * .5, (nz + u[2] * s + v[2] * t) * .5); nor.push(nx, ny, nz); uv.push(0, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return buffers(pos, nor, uv, idx); }

// ---------------------------------------------------------------- energy effects (additive, depth-tested with the figures)
function efxMeshes(C) {
  const mk = (fn) => { const m = new MB(); fn(m); m.normals(); return upMesh(m, C); };
  const tubeM = mk(m => m.grid(32, 16, (u, v) => ({p: [Math.cos(u * TAU), v, Math.sin(u * TAU)], c: [1, 1, 1], uv: [u, v]}), {wrap: false}));
  const sph = mk(m => m.grid(28, 18, (u, v) => { const th = u * TAU, ph = v * Math.PI; return {p: [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], c: [1, 1, 1], uv: [u, v]}; }));
  const ring = mk(m => m.grid(64, 8, (u, v) => ({p: [Math.cos(u * TAU) * v, 0, Math.sin(u * TAU) * v], c: [1, 1, 1], uv: [v, u]})));
  const helix = mk(m => { for (let s = 0; s < 3; s++) m.grid(4, 72, (u, v) => { const a = v * 2.3 * TAU + s * TAU / 3, r = 1 - .45 * v, w = (u - .5) * .16; return {p: [Math.cos(a) * r, v + w, Math.sin(a) * r], c: [1, 1, 1], uv: [u, v]}; }); });
  // uv for the helix is (across, along); the grid's own uv comes from the builder
  return {tube: tubeM, sph, ring, helix}; }
function gfx(o) { if (!G.ok || RM && o.k !== 'wave') return; G.efx.push(Object.assign({t: 0, life: .6, col: '#ffffff', a: 1}, o)); if (G.efx.length > 60) G.efx.shift(); }
function stepEfx(dt) { for (let i = G.efx.length - 1; i >= 0; i--) { const e = G.efx[i]; e.t += dt; if (e.follow && !e.follow.dead) { e.x = e.follow.x; e.z = e.follow.z; } if (e.t >= e.life) G.efx.splice(i, 1); } }
function drawEfx() {
  if (!G.efx.length) return; const gl = G.gl, U = G.u, E = G.efm; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.uniform1f(U.uMode, 3);
  for (const e of G.efx) { const k = clamp(e.t / e.life, 0, 1), fade = k < .1 ? k / .1 : 1 - sst(.45, 1, k), c0 = hx(e.col), mx = Math.max(...c0, .01), col = c0.map(v => Math.min(1, v / mx * .95));
    let mesh, M, mode, pr = 1, ep = [1.4, .25, 2, 1];
    if (e.k === 'helix' || e.k === 'soul') { mesh = E.helix; mode = 1; pr = easeOut(Math.min(1, k * (e.k === 'soul' ? 1.3 : 1.7))); const r = e.r || .42, h = e.h || 1.9, rise = e.k === 'soul' ? k * 1.3 : 0;
      M = M4.trs(e.x, (e.y || 0) + rise, e.z, (e.spin || 4) * e.t * (e.rev ? -1 : 1), 0, 0, r * (1 + (e.k === 'soul' ? -k * .4 : k * .25)), h, r * (1 + (e.k === 'soul' ? -k * .4 : k * .25))); ep = [1.1, .32, 1.5, 1]; }
    else if (e.k === 'column') { mesh = E.tube; mode = 0; const w = (e.w || .4) * (k < .15 ? easeOut(k / .15) : 1 - .4 * (k - .15)); M = M4.trs(e.x, (e.y || 0) - .05, e.z, e.t * 2, 0, 0, w, e.h || 6, w); ep = [1.6, .35, 5, .6]; }
    else if (e.k === 'shell') { mesh = E.sph; mode = 2; const r = (e.r || .5) * easeOut(Math.min(1, k * 1.6)) + .05; M = M4.trs(e.x, e.y, e.z, e.t * 3, 0, 0, r, r * (e.sq || 1), r); ep = [1.3, .05, 3, 1.4]; }
    else if (e.k === 'wave') { mesh = E.ring; mode = 3; pr = .15 + .85 * easeOut(k); const R0 = e.r || 1.4; M = M4.trs(e.x, (e.y || 0) + .03, e.z, 0, 0, 0, R0, 1, R0); ep = [0, 1.2, 1, 1.5]; }
    else continue;
    gl.uniform3fv(U.uCol, col); gl.uniform4f(U.uFX, mode, pr, R.t + (e.seed || 0), (e.a ?? 1) * fade * (G.cur === G.main ? 1 : 0)); gl.uniform4f(U.uE, ep[0], ep[1], ep[2], ep[3]);
    gl.uniformMatrix4fv(U.uM, false, M); gl.uniformMatrix3fv(U.uN, false, M4.nrm(M)); bindMesh(mesh); gl.drawElements(gl.TRIANGLES, mesh.n, mesh.u32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); }
  gl.depthMask(true); gl.disable(gl.BLEND); }

// ---------------------------------------------------------------- figurines
function fig(id) { if (!G.ok) return null; let f = G.figs[id]; if (f) return f.ready ? f : null;
  if (!FG.heads) { figHeadsLoad(); return null; }
  f = G.figs[id] = {ready: false}; buildFig(id, f, G.cur); return null; }
function upMesh(m, C) { const gl = C.gl, mk = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; }; const big = m.nv > 65535 && C.elemU32;
  return {pos: mk(new Float32Array(m.p)), nor: mk(m.n), col: mk(new Float32Array(m.c)), uv: mk(new Float32Array(m.uv)), mat: m.m && m.m.length ? mk(new Float32Array(m.m)) : null, idx: mk(big ? new Uint32Array(m.i) : new Uint16Array(m.i), gl.ELEMENT_ARRAY_BUFFER), n: m.i.length, u32: big}; }
FG.built = {}; FG.wait = []; FG.low = [];
const figSlot = () => new Promise(r => FG.wait.push(r));
// on-demand figures build one per frame; background prefetch waits for quiet planning frames (never during a debate)
function figPump() { const r = FG.wait.shift(); if (r) { r(); return; } if (FG.low.length && FG.heads && G.ok && !FG.wait.length && S.mode !== 'battle' && !IN.drag && (FG.tick = (FG.tick || 0) + 1) % 8 === 0) { const id = FG.low.shift(); if (!G.main.figs[id]) { const c = G.cur; useCtx(G.main); fig(id); useCtx(c); } } }
function figPrebuild(ids) { FG.low.push(...ids.filter(id => !FG.low.includes(id))); }
async function buildFig(id, f, C) {
  // two levels of detail: the board's figures are a few hundred pixels tall, the close-up viewer's fill a card
  const det = C.det || (C === G.main ? FIG_DET.board : FIG_DET.view), key = id + '@' + det;
  if (FG.heads && !FG.heads[id]) { f.fail = true; return; } // no sculpted head yet (The Spectacle): a painted token instead
  const im = await loadImg(`art/h/${id}.webp`); let F = FG.built[key];
  if (!F) await figSlot();
  if (!F && im) { try { const [pc, pg] = mkc(im.naturalWidth || im.width, im.naturalHeight || im.height); pg.drawImage(im, 0, 0); FG.det = det; F = FG.built[key] = figBuild(id, pg.getImageData(0, 0, pc.width, pc.height)); } catch (e) { console.warn('figurine failed', id, e); } finally { FG.det = 1; } }
  if (!F || !im) { f.fail = true; return; }
  const TS = C === G.main ? 256 : 512, gl = C.gl, [tc, tg] = mkc(TS, TS);
  // the painting's cut-out edge is feathered, so the painted hair and face fade into the sculpted head instead of ending in a seam
  if ('filter' in tg) { tg.filter = `blur(${TS / 80}px)`; tg.drawImage(im, 0, 0, TS, TS); tg.filter = 'none'; tg.globalCompositeOperation = 'source-atop'; } tg.drawImage(im, 0, 0, TS, TS); tg.globalCompositeOperation = 'source-over';
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let top = 0; for (let i = 1; i < F.head.p.length; i += 3) top = Math.max(top, F.head.p[i]);
  Object.assign(f, {tex, body: upMesh(F.body, C), head: upMesh(F.head, C), shells: F.shells.map(s => ({m: upMesh(s.mb, C), back: s.back})), arms: F.arms.map(a => ({m: upMesh(a.mb, C), pivot: a.pivot, hp: a.hp})),
    neck: F.neck, hairCol: F.hairCol, base: F.base, scale: F.scale, top: top - F.base, pose: FIGSPEC[id], hyaw: F.hyaw, hpitch: F.hpitch, ready: true});
}
function preloadFigs(ids) { for (const id of ids) fig(id); }
function figReady(id) { return G.ok && (!!skModel(id, G.main) || !!fig(id)); }

// ---------------------------------------------------------------- matrices
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  trs(x, y, z, yaw, pitch, roll, sx, sy, sz) { // T * Ry * Rx * Rz * S (column-major)
    const cy = Math.cos(yaw), sy_ = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const Ry = [cy, 0, -sy_, 0, 0, 1, 0, 0, sy_, 0, cy, 0, 0, 0, 0, 1], Rx = [1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1], Rz = [cr, sr, 0, 0, -sr, cr, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    let m = M4.mul(Ry, M4.mul(Rx, Rz)); m = M4.mul(m, [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, 0, 0, 0, 1]); m[12] = x; m[13] = y; m[14] = z; return m; },
  nrm(m) { // inverse-transpose of the upper 3×3 (rotation with non-uniform scale)
    const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10]; const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g; const det = a * A + b * B + c * C || 1;
    return new Float32Array([A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det, (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det]); },
};
function camMatrices(s, ox, oy) {
  const W = R.W, H = R.H, n = .5, f = 60; const k = 2 * s * CAM.F;
  const P = new Float32Array([k / W, 0, 0, 0, 0, k / H, 0, 0, -(2 * (s * CAM.cx + ox) / W - 1), -(1 - 2 * (s * CAM.cy + oy) / H), -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
  const c = CAM.c, si = CAM.s, C = CAM.C; // rows: right (1,0,0), up (0,c,-s), back (0,s,c)
  const V = new Float32Array([1, 0, 0, 0, 0, c, si, 0, 0, -si, c, 0, -C[0], -(c * C[1] - si * C[2]), -(si * C[1] + c * C[2]), 1]);
  return {P, V};
}

// ---------------------------------------------------------------- lights & debris
function light(x, y, z, col, int = 1, rad = 2.5, life = .4, o = {}) { G.lights.push(Object.assign({x, y, z, col: hex2rgb(col).map(v => v / 255), int, rad, life, t: 0}, o)); if (G.lights.length > 40) G.lights.shift(); }
function debris(x, y, z, col, n = 8, sp = 3, o = {}) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = sp * rr(.3, 1); G.debris.push(Object.assign({x, y, z, vx: Math.cos(a) * v, vy: rr(2, 5), vz: Math.sin(a) * v, rx: rnd() * 6, ry: rnd() * 6, vr: rr(-9, 9), s: rr(.05, .13), col: hex2rgb(col).map(c => c / 255), t: 0, life: rr(1.2, 2)}, o)); } if (G.debris.length > 160) G.debris.splice(0, G.debris.length - 160); }
function stepGL(dt) {
  for (let i = G.lights.length - 1; i >= 0; i--) { const l = G.lights[i]; l.t += dt; if (l.t >= l.life) G.lights.splice(i, 1); }
  for (let i = G.debris.length - 1; i >= 0; i--) { const p = G.debris[i]; p.t += dt; if (p.t >= p.life) { G.debris.splice(i, 1); continue; } p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.vr * dt; p.ry += p.vr * .7 * dt;
    const fl = p.floor ?? 0; if (p.y < fl + p.s / 2) { p.y = fl + p.s / 2; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.vr *= .6; } }
  G.impact = Math.max(0, G.impact - dt); stepEfx(dt);
}
function impactFrame(t = .07) { if (!RM) G.impact = Math.max(G.impact, t); }

// ---------------------------------------------------------------- per-frame draw
function glRender(view) {
  if (!G.ok) return; useCtx(G.main); const gl = G.gl, U = G.u; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const A = R.arena; if (!A) return; const {P, V} = camMatrices(view.s, view.ox, view.oy);
  gl.useProgram(G.prog); gl.uniformMatrix4fv(U.uP, false, P); gl.uniformMatrix4fv(U.uV, false, V); gl.uniform3fv(U.uCam, CAM.C);
  const lc = hex2rgb(A.m.light).map(v => v / 255);
  gl.uniform3fv(U.uAmb, lc.map(v => .3 + v * .1)); const kd = [-.45, -.55, -.7], kl = Math.hypot(...kd); gl.uniform3fv(U.uKeyDir, kd.map(v => v / kl)); gl.uniform3fv(U.uKeyCol, [.78, .7, .6]); gl.uniform3fv(U.uRimCol, lc.map(v => v * .5));
  // lights: braziers + the brightest live effect lights
  const LP = new Float32Array(48), LC = new Float32Array(48); let n = 0;
  for (const [x, z] of BRAZ) { const fl = .85 + .15 * Math.sin(R.t * 11 + x * 3) * Math.sin(R.t * 7.3 + z); LP.set([x, 1, z, 3.6], n * 4); LC.set([1, .62, .3, .32 * fl], n * 4); n++; }
  const live = G.lights.map(l => ({l, k: l.int * (1 - l.t / l.life)})).sort((a, b) => b.k - a.k).slice(0, Q().lights - BRAZ.length);
  for (const {l, k} of live) { const p = l.follow && !l.follow.dead ? [l.follow.x, (l.follow.fy || 0) + .8, l.follow.z] : l.obj ? [l.obj.x, l.obj.y, l.obj.z] : [l.x, l.y, l.z]; const fl = l.flicker ? .7 + .3 * Math.sin(R.t * 30 + n) : 1; LP.set([p[0], p[1], p[2], l.rad], n * 4); LC.set([...l.col, k * 1.6 * fl], n * 4); n++; }
  gl.uniform4fv(U.uLP, LP); gl.uniform4fv(U.uLC, LC); gl.uniform1i(U.uNL, n);
  gl.uniform1f(U.uImpact, G.impact > 0 ? 1 : 0); gl.uniform1i(U.uTex, 0); gl.activeTexture(gl.TEXTURE0);
  const list = B.units.filter(u => (!u.dead || u.slump || (u.dieT ?? 1) < 1) && (skModel(u.id) || fig(u.id)));
  for (const u of list) if (!(parlOn() && !u.bench && S.mode !== 'shop' && S.mode !== 'intro')) drawPedestal(u); // in the chamber the members stand on the benches
  for (const u of list) if (!drawSkinned(u)) drawFigure(u);
  for (const p of G.debris) drawPiece(p);
  drawEfx();
}
function bindMesh(m) { const gl = G.gl, a = G.a; gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(a.pos); gl.vertexAttribPointer(a.pos, 3, gl.FLOAT, false, 0, 0);
  if (a.col >= 0) { if (m.col) { gl.bindBuffer(gl.ARRAY_BUFFER, m.col); gl.enableVertexAttribArray(a.col); gl.vertexAttribPointer(a.col, 4, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(a.col); gl.vertexAttrib4f(a.col, 1, 1, 1, 0); } }
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nor); gl.enableVertexAttribArray(a.nor); gl.vertexAttribPointer(a.nor, 3, gl.FLOAT, false, 0, 0);
  if (a.m >= 0) { if (m.mat) { gl.bindBuffer(gl.ARRAY_BUFFER, m.mat); gl.enableVertexAttribArray(a.m); gl.vertexAttribPointer(a.m, 2, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(a.m); gl.vertexAttrib2f(a.m, 1, -1); } }
  if (a.uv >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, m.uv); gl.enableVertexAttribArray(a.uv); gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx); }
const SW0 = new Float32Array(4);
function setCommon(o) { const gl = G.gl, U = G.u; gl.uniform4fv(U.uSw, o.sw || SW0); gl.uniform1f(U.uFlash, o.flash || 0); gl.uniform1f(U.uDis, o.dis || 0); gl.uniform1f(U.uGhost, o.ghost || 0); gl.uniform1f(U.uGlow, o.glow || 0); gl.uniform1f(U.uSpec, o.spec ?? .25);
  gl.uniform3fv(U.uEdge, o.edge || [0, 0, 0]); gl.uniform3fv(U.uTint, o.tint || [0, 0, 0]); gl.uniform1f(U.uTintK, o.tintK || 0); gl.uniform3fv(U.uGlowCol, o.glowCol || [1, 1, 1]); }
function drawMesh(m, M, o) { const gl = G.gl, U = G.u; gl.uniformMatrix4fv(U.uM, false, M); gl.uniformMatrix3fv(U.uN, false, M4.nrm(M)); setCommon(o); bindMesh(m); gl.drawElements(gl.TRIANGLES, m.n, m.u32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); }
const STARCOL = [[.55, .36, .2], [.75, .78, .84], [.95, .76, .3]];
const STAGE_SCALE = [1, 1.05, 1.1]; // Enlightened and Ascendant figures stand a little taller
// 0..1..0 over the 1.8 s ascension sequence that follows a combine
function ascK(u) { if (!u.ascAt) return 0; const k = (R.t - u.ascAt) / 1.8; if (k >= 1 || k < 0) { if (k >= 1) u.ascAt = 0; return 0; } return Math.sin(Math.PI * k); }
// a turned marble plinth: base step, a coloured inlay, the drum, a cove and a rolled lip. Cached by stone, side and stage.
const PEDM = {};
function pedMesh(stone, team, st) {
  const key = (G.cur === G.main ? 'm' : 'v') + stone.join() + team + st; if (G.cur.ped && G.cur.ped[key]) return G.cur.ped[key];
  const mb = new MB(), gild = STARCOL[st - 1], inl = team == null ? glow([.85, .7, .4], .25) : glow(team === 0 ? [.3, .66, .95] : [.92, .32, .36], .55);
  const prof = [[.122, .25], [.12, .262], [.113, .272], [.106, .265], [.1, .252], [.094, .246], [.036, .246], [.03, .258], [.024, .262], [.016, .262], [.01, .278], [0, .284]].map(([y, r]) => [y, r, r, 2]);
  sweep(mb, prof, {nu: 48, per: 2, capTop: true, capBot: true, capCol: stone, col: (th, y) => y > .119 ? stone : y > .1 ? cmul(gild, 1.02) : y > .015 && y < .03 ? inl : y < .015 ? cmul(stone, .82) : stone});
  mb.normals(); (G.cur.ped = G.cur.ped || {})[key] = upMesh(mb, G.cur); return G.cur.ped[key]; }
function drawPedestal(u) {
  const gl = G.gl; gl.uniform1f(G.u.uMode, 1); const fy = (u.fy ?? (u.bench ? BENCHY : 0)) + (u.float3 || 0), dis = u.dead ? clamp(skModel(u.id) ? (u.dieT - .7) / .3 : u.dieT * 1.4, 0, 1) : 0; if (dis >= 1) return;
  const pp = figPose(u), x = pp.x, z = pp.z, fc = hex2rgb(FACTIONS[u.d.f].col).map(v => v / 255);
  const base = (A_MARBLE[R.arena.m.floor] || [.8, .78, .74]).map(v => v * .55 + .3);
  const o = {dis, edge: fc, spec: .35};
  // stage plinths: Mortal stands on a plain drum; Enlightened gains a faction-lit step; Ascendant a second, gilded step
  const st = u.star || 1, asc = ascK(u);
  if (st >= 2) { gl.uniform3fv(G.u.uCol, base.map(v => v * .8)); drawMesh(G.cyl, M4.trs(x, fy - .005, z, 0, 0, 0, .33, .035, .33), o);
    gl.uniform3fv(G.u.uCol, fc); drawMesh(G.cyl, M4.trs(x, fy + .028, z, 0, 0, 0, .336, .008, .336), Object.assign({}, o, {glow: .55 + .25 * Math.sin(R.t * 2 + u.ph), glowCol: fc})); }
  if (st >= 3) { gl.uniform3fv(G.u.uCol, STARCOL[2]); drawMesh(G.cyl, M4.trs(x, fy - .03, z, 0, 0, 0, .38, .03, .38), Object.assign({}, o, {spec: .9, glow: .25, glowCol: [1, .82, .4]})); }
  gl.uniform1f(G.u.uMode, 2.5); drawMesh(pedMesh(base, teamOf(u), st), M4.trs(x, fy, z, 0, 0, 0, 1, PED_H / .122, 1), Object.assign({}, o, {spec: .55, glow: (st === 3 ? .12 : 0) + asc * .6, glowCol: STARCOL[st - 1]}));
}
const A_MARBLE = {marble: [.86, .83, .78], obsidian: [.2, .19, .23], porphyry: [.48, .16, .18], jade: [.3, .58, .48], lapis: [.2, .27, .55]};
// In a disputation the figures carry themselves like orators, not brawlers: a lean, a turn of the shoulders,
// a measured gesture. DIG scales every bodily reaction down (lunges, recoils, hops, squash, flinches, wobble).
const DIG = () => !!(B.duelMode && DUEL.on);
function figPose(u) { // world position and orientation of the figure
  const dg = DIG();
  const fy = (u.fy ?? (u.bench ? BENCHY : 0)) + PED_H; let x = u.x, z = u.z, y = fy + (u.float3 || 0);
  let yaw = (u.yaw || 0) + Math.sin(R.t * .6 + u.ph) * .04, pitch = 0, roll = u.dead ? 0 : Math.sin(R.t * .42 + u.ph * 2) * .012; // weight shifts from foot to foot
  if (u.lunge > 0) { const k = Math.sin(Math.PI * (1 - u.lunge)); const m = dg ? .035 : u.rng <= 1 ? .34 : .1; x += u.lx * k * m; z += u.lz * k * m; pitch += k * (dg ? .06 : u.rng <= 1 ? .22 : .08); }
  if (u.rec > 0) { const m = dg ? .2 : 1; x += u.rx * u.rec * .14 * m; z += u.rz * u.rec * .14 * m; pitch -= u.rec * .2 * m; roll += (u.rx > 0 ? -1 : 1) * u.rec * .1 * (dg ? 0 : 1); }
  if (u.stun > 0 && !u.dead) { roll += dg ? .03 : Math.sin(R.t * 9 + u.ph) * .06; } // in a duel a stunned thinker simply falters
  if (u.castT > 0) { const k = Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)); y += k * (dg ? .03 : parlOn() ? .06 : .2); pitch -= k * (dg ? .05 : .08); }
  if (u.slump) { const k = parlSlump(u); y -= k * .2; pitch += k * .32; roll += k * (u.ph % 1 > .5 ? .08 : -.08); } // persuaded: sits down on the bench, head bowed
  const bob = S.mode === 'battle' && !u.bench && !u.dead ? Math.sin(R.t * 2 + u.ph) * .012 : 0;
  const ak = u.ascAt ? ascK(u) : 0; if (ak) { y += ak * .45; yaw += ak * ak * 2.4; }
  return {x, y: y + bob, z, yaw, pitch, roll};
}
const M4T = (x, y, z) => M4.trs(x, y, z, 0, 0, 0, 1, 1, 1);
const pivotM = (M, p, yaw, pitch, roll) => M4.mul(M, M4.mul(M4.trs(p[0], p[1], p[2], yaw, pitch, roll, 1, 1, 1), M4T(-p[0], -p[1], -p[2])));
function figAnim(u, f) { // head [yaw, pitch, roll] and per-arm [pitch, roll] for the current action
  const t = R.t + u.ph, dg = DIG(), sp = f.pose || {};
  // a thinker at rest: slow glances that settle and hold, a breath every four seconds or so, a hand that turns over a point
  const gl = (vn(t * .28, u.ph * 3 || 0, 0) - .5) * 2, glance = Math.sign(gl) * Math.pow(Math.abs(gl), .6) * .3, br = Math.sin(t * 1.5) * .5 + .5;
  const rh = k => ['gesture', 'point', 'orb', 'quill', 'mudra'].includes(sp[k]) ? Math.sin(t * .9 + (k === 'L' ? 2 : 0)) * .06 : 0;
  const out = {h: [glance + Math.sin(t * .7) * .04, Math.sin(t * .5) * .04 - br * .02, Math.sin(t * .33) * .03], a: [[Math.sin(t * 1.6) * .02 + rh('R'), br * .02], [Math.sin(t * 1.6 + 1) * .02 + rh('L'), -br * .02]],
    sw: RM || Q() === QUALITY.low ? null : [t, .0035 + (u.lunge > 0 || u.rec > 0 ? .004 : 0), .009 * br, 0]};
  if (u.dead) { out.sw = null; if (u.slump) { const k = parlSlump(u); out.h[1] += k * .45; out.a[0][0] += k * .25; out.a[1][0] += k * .25; out.a[0][1] += k * .12; out.a[1][1] -= k * .12; } return out; }
  const act = ['gesture', 'point', 'raise', 'fist', 'orb', 'staff', 'sword', 'lantern'], strike = act.includes(sp.R) ? 0 : act.includes(sp.L) ? 1 : 0;
  if (u.lunge > 0) { const k = Math.sin(Math.PI * (1 - u.lunge)); out.a[strike][0] -= k * (dg ? .55 : 1.15); out.a[strike][1] += (strike ? 1 : -1) * k * (dg ? .1 : .25); out.h[1] += k * (dg ? .05 : .12); } // a duellist makes a point with an open hand
  if (u.castT > 0) { const k = Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)) * (dg ? .55 : 1); out.a[0][0] -= k * .95; out.a[0][1] -= k * .7; out.a[1][0] -= k * .95; out.a[1][1] += k * .7; out.h[1] -= k * .3; }
  if (u.rec > 0) { const m = dg ? .3 : 1; out.h[1] -= u.rec * .35 * m; out.a[0][0] += u.rec * .3 * m; out.a[1][0] += u.rec * .3 * m; }
  if (u.stun > 0) out.h[2] += dg ? -.08 : Math.sin(t * 8) * .2;
  if (u.lev > 0) { const k = Math.min(1, u.lev); out.a[0][1] -= k * .5; out.a[1][1] += k * .5; out.h[1] -= k * .15; }
  if (parlOn() && !u.bench) parlAnim(u, f, out);
  return out; }
function drawFigure(u) {
  const f = fig(u.id); if (!f) return; const gl = G.gl, U = G.u; gl.uniform1f(U.uMode, 2); gl.bindTexture(gl.TEXTURE_2D, f.tex);
  const p = figPose(u), sc = (u.bench ? .86 : 1) * FIG_SCALE * f.scale * STAGE_SCALE[(u.star || 1) - 1], q = DIG() ? 0 : u.sq || 0, ak = ascK(u);
  const M = M4.mul(M4.trs(p.x, p.y, p.z, p.yaw, p.pitch, p.roll, sc * (1 + q * .14), sc * (1 - q * .26), sc * (1 + q * .1)), M4T(0, -f.base, 0));
  const fc = hex2rgb(FACTIONS[u.d.f].col).map(v => v / 255);
  const sel = S.sel === u || IN.hover === u;
  const o = {flash: Math.min(1, u.flash || 0) * (DIG() ? .22 : .85), dis: u.dead && !u.slump ? clamp(u.dieT, 0, 1) : 0, edge: fc, spec: .2,
    ghost: u.banish > 0 ? .25 : (u.alpha ?? 1) < 1 ? .15 : 0,
    tint: u.charm > 0 ? [1, .3, .55] : (u.empty > 0 || u.mananull > 0) ? [.05, .03, .08] : [0, 0, 0], tintK: u.charm > 0 ? .25 : (u.empty > 0 || u.mananull > 0) ? .3 : 0,
    glow: (sel ? .3 : 0) + (u.castT > 0 ? .5 * Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)) : 0) + (u.conv && S.mode === 'battle' ? .06 : 0) + (u.star === 3 ? .07 + .05 * Math.sin(R.t * 3) : 0) + ak * .9, glowCol: sel ? [1, 1, 1] : u.castT > 0 ? fc : ak > 0 || u.star === 3 ? [1, .85, .4] : u.side ? (u.side === 'A' ? [1, .8, .4] : [.85, .9, 1]) : fc};
  if (u.slump) { const k = parlSlump(u); o.tint = [.05, .05, .07]; o.tintK = .4 * k; o.glow = 0; }
  const A = figAnim(u, f);
  drawFigParts(f, M, A, o);
  // afterimages while leaping or dashing
  if (u.trail && u.trail.length) for (const t of u.trail) { const Mt = M4.mul(M4.trs(t.x, t.y, t.z, p.yaw, p.pitch, p.roll, sc, sc, sc), M4T(0, -f.base, 0)); drawFigParts(f, Mt, A, {ghost: .35 * (1 - t.a), tint: fc, tintK: .7, glow: .8, glowCol: fc, spec: 0}, true); }
}
function drawFigParts(f, M, A, o, lite) {
  const gl = G.gl, U = G.u;
  // idle life: the chest rises with each breath, carrying head and shoulders; hems and cloaks stir
  const ob = A.sw && !lite ? Object.assign({}, o, {sw: A.sw}) : o, lift = A.sw ? A.sw[2] * .2 : 0, Mu = lift ? M4.mul(M, M4T(0, lift, 0)) : M;
  drawMesh(f.body, M, ob);
  if (!lite) { for (const s of f.shells) { gl.uniform4f(U.uBack, s.back[0], s.back[1], s.back[2], 1); drawMesh(s.m, M, ob); } gl.uniform4f(U.uBack, 0, 0, 0, 0); }
  const hb = f.hairCol; if (hb) gl.uniform4f(U.uBack, hb[0], hb[1], hb[2], 1); // the inside of a thick head of hair reads as hair in shadow, not as a hole
  drawMesh(f.head, pivotM(Mu, f.neck, A.h[0] + (f.hyaw || 0), A.h[1] + (f.hpitch || 0), A.h[2]), o);
  if (hb) gl.uniform4f(U.uBack, 0, 0, 0, 0);
  for (let i = 0; i < 2; i++) drawMesh(f.arms[i].m, pivotM(Mu, f.arms[i].pivot, 0, A.a[i][0], A.a[i][1]), o);
}
function drawPiece(p) { const gl = G.gl; gl.uniform1f(G.u.uMode, 1); gl.uniform3fv(G.u.uCol, p.col); const k = 1 - Math.max(0, (p.t - p.life + .4) / .4); drawMesh(G.cube, M4.trs(p.x, p.y, p.z, p.ry, p.rx, 0, p.s * k, p.s * k, p.s * k), {spec: .5, glow: p.glow || 0, glowCol: p.col}); }
// screen-space top of a figure (for bars and labels) and its hit box
function figH(u) { const f = G.figs[u.id], sk = skModel(u.id, G.main); return (sk ? SK_H : f && f.ready ? f.top * f.scale : 1) * FIG_SCALE * (u.bench ? .86 : 1) * STAGE_SCALE[(u.star || 1) - 1]; }
function figTop(u) { const p = figPose(u); return proj(p.x, p.y + figH(u) * .97, p.z); }
function figBox(u) { const p = figPose(u), h = figH(u), w = .5 * (u.bench ? .86 : 1); const pts = [[-w / 2, 0], [w / 2, 0], [-w / 2, h], [w / 2, h]].map(([x, y]) => proj(p.x + x, p.y + y, p.z));
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); const b = proj(u.x, u.bench ? BENCHY : 0, u.z); return {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(b[1], ...ys) - Math.min(...ys)}; }

// ---------------------------------------------------------------- close-up viewer (unit card, Codex)
const FV = {C: null, cv: null, id: null, yaw: .5, drag: null, host: null};
function fvAttach(host, id, o = {}) {
  if (!G.ok || !host) return false;
  if (!FV.cv) { FV.cv = document.createElement('canvas'); FV.cv.className = 'fv'; let C = null; try { C = ctxMake(FV.cv); } catch (e) {} if (!C) { FV.cv = null; return false; } FV.C = C;
    FV.cv.addEventListener('pointerdown', e => { FV.drag = {x: e.clientX, yaw: FV.yaw}; FV.cv.setPointerCapture(e.pointerId); e.stopPropagation(); });
    FV.cv.addEventListener('pointermove', e => { if (FV.drag) FV.yaw = FV.drag.yaw + (e.clientX - FV.drag.x) * .012; });
    FV.cv.addEventListener('pointerup', () => { FV.drag = null; }); FV.cv.addEventListener('pointercancel', () => { FV.drag = null; }); }
  if (FV.id !== id) FV.yaw = .45; FV.id = id; FV.star = o.star || 1; FV.host = host; host.appendChild(FV.cv); FV.size = null; return true; }
function fvRender(dt) {
  const cv = FV.cv; if (!FV.id || !cv || !cv.isConnected || !cv.offsetParent) return;
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  useCtx(FV.C); const gl = G.gl, U = G.u; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const sk = skModel(FV.id), f = sk ? null : fig(FV.id); if (!f && !sk) { useCtx(G.main); return; }
  if (!FV.drag) FV.yaw += dt * .55;
  const ht = (sk ? SK_H : f.top * f.scale * FIG_SCALE) + .15, asp = w / h, fov = .52, tgt = [0, ht * .5, 0];
  const D = Math.max(ht * .54 / Math.tan(fov / 2), .62 / (Math.tan(fov / 2) * asp)), el = .16, eye = [0, tgt[1] + Math.sin(el) * D, Math.cos(el) * D];
  const t = 1 / Math.tan(fov / 2), n = .2, fa = 40, P = new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
  const z = vnorm(vsub(eye, tgt)), x = vnorm(vcross([0, 1, 0], z)), y = vcross(z, x), V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vdot(x, eye), -vdot(y, eye), -vdot(z, eye), 1]);
  gl.uniformMatrix4fv(U.uP, false, P); gl.uniformMatrix4fv(U.uV, false, V); gl.uniform3fv(U.uCam, eye);
  gl.uniform3fv(U.uAmb, [.33, .31, .31]); gl.uniform3fv(U.uKeyDir, vnorm([-.55, -.62, -.56])); gl.uniform3fv(U.uKeyCol, [.95, .84, .7]); gl.uniform3fv(U.uRimCol, [.36, .38, .5]);
  const LP = new Float32Array(48), LC = new Float32Array(48); LP.set([-2.5, 2.4, 2.2, 7], 0); LC.set([1, .66, .38, .45], 0); LP.set([2.4, 1.6, -1.6, 6], 4); LC.set([.5, .6, 1, .5], 4); gl.uniform4fv(U.uLP, LP); gl.uniform4fv(U.uLC, LC); gl.uniform1i(U.uNL, 2);
  gl.uniform1f(U.uImpact, 0); gl.uniform1i(U.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(U.uBack, 0, 0, 0, 0);
  gl.uniform1f(U.uMode, 1);
  const fst = FV.star || 1, ffc = hex2rgb(FACTIONS[CHM[FV.id].f].col).map(v => v / 255);
  if (fst >= 2) { gl.uniform3fv(U.uCol, ffc); drawMesh(G.cyl, M4.trs(0, -.02, 0, 0, 0, 0, .5, .02, .5), {spec: .4, glow: .6, glowCol: ffc}); }
  if (fst >= 3) { gl.uniform3fv(U.uCol, STARCOL[2]); drawMesh(G.cyl, M4.trs(0, -.06, 0, 0, 0, 0, .56, .04, .56), {spec: .9, glow: .3, glowCol: [1, .82, .4]}); }
  gl.uniform1f(U.uMode, 2.5); drawMesh(pedMesh([.8, .77, .72], null, fst), M4.trs(0, 0, 0, 0, 0, 0, 1.55, .15 / .122, 1.55), {spec: .55, glow: fst === 3 ? .1 : 0, glowCol: STARCOL[2]});
  const detT = fvDetail(FV.id); if (detT) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, detT); gl.uniform1i(U.uDet, 1); gl.activeTexture(gl.TEXTURE0); } gl.uniform1f(U.uDetK, detT ? .5 : 0);
  if (sk) { gl.uniform1f(U.uDetK, 0); skViewer(FV.id, FV.yaw, {spec: .22, glow: fst === 3 ? .1 + .05 * Math.sin(R.t * 3) : 0, glowCol: [1, .85, .4]}); useCtx(G.main); return; }
  gl.uniform1f(U.uMode, 2); gl.bindTexture(gl.TEXTURE_2D, f.tex);
  const sc = FIG_SCALE * f.scale, M = M4.mul(M4.trs(0, .15, 0, FV.yaw, 0, 0, sc, sc, sc), M4T(0, -f.base, 0));
  drawFigParts(f, M, figAnim({ph: 0, dead: false}, f), {spec: .22, glow: fst === 3 ? .1 + .05 * Math.sin(R.t * 3) : 0, glowCol: [1, .85, .4]});
  gl.uniform1f(U.uDetK, 0); useCtx(G.main);
}
// Brushwork for the close-up: a high-passed patch of the champion's splash painting (robes and hands sit in its lower
// middle), kept as a small grey texture. Only the viewer uses it; the board's figures are too small to show it.
FV.det = {};
function fvDetail(id) { const C = FV.C; if (!C) return null; const e = FV.det[id]; if (e) return e.tex || null; FV.det[id] = {};
  imgAsync('splash:' + id, `art/s/${id}.webp`).then(im => { if (!im) return; try { const N = 256, [c, g] = mkc(N, N), W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    g.drawImage(im, W * .25, H * .58, W * .5, H * .36, 0, 0, N, N); const d = g.getImageData(0, 0, N, N), P = d.data, L = new Float32Array(N * N), B = new Float32Array(N * N), T = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) L[i] = P[i * 4] * .3 + P[i * 4 + 1] * .59 + P[i * 4 + 2] * .11;
    const r = 10; for (let y = 0; y < N; y++) { let a = 0; for (let x = -r; x <= r; x++) a += L[y * N + clamp(x, 0, N - 1)]; for (let x = 0; x < N; x++) { T[y * N + x] = a / (2 * r + 1); a += L[y * N + Math.min(N - 1, x + r + 1)] - L[y * N + Math.max(0, x - r)]; } }
    for (let x = 0; x < N; x++) { let a = 0; for (let y = -r; y <= r; y++) a += T[clamp(y, 0, N - 1) * N + x]; for (let y = 0; y < N; y++) { B[y * N + x] = a / (2 * r + 1); a += T[Math.min(N - 1, y + r + 1) * N + x] - T[Math.max(0, y - r) * N + x]; } }
    let v = 0; for (let i = 0; i < N * N; i++) { const q = L[i] - B[i]; v += q * q; } const sd = Math.sqrt(v / (N * N)) || 1;
    for (let i = 0; i < N * N; i++) { const q = clamp(128 + (L[i] - B[i]) / sd * 40, 0, 255); P[i * 4] = P[i * 4 + 1] = P[i * 4 + 2] = q; P[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
    const gl = C.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); FV.det[id].tex = t; } catch (e) { console.warn('brushwork unavailable', id, e); } });
  return null; }
