// The pool and the Euphrates share a light source, but have different
// projected scales and currents. Co-ordinates here are in the 1672 × 941 scene.
export const poolEdge='M 430 782 L 649 742 L 649 717 L 790 701 L 962 700 L 1134 705 L 1297 710 L 1304 737 L 1254 741 L 1254 769 L 1516 795 L 1507 855 L 1244 915 L 1244 941 L 658 941 L 643 910 L 595 870 L 530 860 L 490 819 Z';
export const riverEdge='M 243 582 Q 379 573 514 587 L 669 599 L 611 626 L 531 667 L 438 685 L 350 692 L 321 642 L 468 623 L 450 606 L 304 601 Z';

const vertex = `
attribute vec2 point;
uniform vec4 frame;
varying highp vec2 pos;
void main(){
  pos=point;
  gl_Position=vec4(point*frame.xy+frame.zw,0.,1.);
}`;
const fragment = `
precision highp float;
uniform sampler2D extent;
uniform sampler2D pigment;
uniform float clock;
uniform float light;
varying highp vec2 pos;
float sq(float x){return x*x;}
// Distance across an elliptical wavefront in perspective.
float wake(vec2 p,vec2 foot,float spread){
  vec2 d=(p-foot)*vec2(.32,1.);
  float r=length(d);
  float w=cos(.83*r-clock*5.7+spread);
  return exp(-r*.042)*smoothstep(.36,.99,w);
}
void main(){
  vec2 uv=pos/vec2(1672.,941.);
  float mask=texture2D(extent,uv).a;
  if(mask<.005)discard;

  // Read the local pigment once, always at its original UV. Illumination
  // comes from the normal of four travelling waves and the spillway wakes.
  vec3 paint=texture2D(pigment,uv).rgb;
  bool farBank=pos.y<696.;
  float z=farBank?(pos.y-580.)*.5:pos.y-702.;
  vec2 p=vec2(pos.x,215.*log(1.+z/235.));
  if(farBank)p*=vec2(1.6,3.1);
  float t=clock*(farBank?.66:1.);
  float a=.044*p.x+.45*p.y-2.6*t;
  float b=.097*p.x-.94*p.y+3.3*t;
  float c=.134*p.x+.32*p.y-1.7*t+.68*sin(a);
  float d=.018*p.x+1.15*p.y-4.3*t+.53*cos(b);
  vec2 slope=vec2(.34*cos(a)+.25*cos(b)+.49*cos(c)+.12*cos(d),
                  .58*cos(a)-.39*cos(b)+.22*cos(c)+.27*cos(d));
  vec3 n=normalize(vec3(slope.x*.24,1.,slope.y*.34));
  float ridge=.5+.5*dot(n,normalize(vec3(.31,.04,.95)));
  float facet=smoothstep(.51,.68,ridge);
  float shine=pow(max(0.,dot(n,normalize(vec3(.06,.96,.27)))),74.);
  float ripple=0.;
  if(!farBank){
    vec2 q=pos+vec2(2.*sin(c),.85*sin(b));
    ripple=wake(q,vec2(1002.,702.),.4)+wake(q,vec2(1097.,704.),2.)
          +wake(q,vec2(1175.,708.),1.)+wake(q,vec2(1280.,712.),4.);
  }

  // Sun path widens towards the camera. Each moving facet picks up either
  // cold sky, warm masonry, or a direct glint of the solar disc.
  float x=pos.x+26.*slope.x+9.*sin(a);
  float sun=exp(-sq((x-(farBank?587.:751.))/(farBank?24.:38.+.21*z)));
  float gold=exp(-sq((x-899.)/14.))+exp(-sq((x-1149.)/18.))+
             exp(-sq((x-1263.)/13.))+exp(-sq((x-1376.)/16.));
  vec3 sky=mix(vec3(.09,.36,.42),vec3(.25,.83,.83),facet);
  if(farBank)sky=mix(vec3(.19,.19,.33),vec3(.61,.43,.52),facet);
  vec3 base=paint*(.74+.38*facet+.12*sin(d))+.11*sky;
  vec3 warm=vec3(1.,.64,.21);
  float direct=light*(sun+.63*gold);
  vec3 col=base+shine*(.13*sky+direct*warm*.91)+.29*direct*facet*warm;
  col+=vec3(.52,.88,.93)*(.26+.28*shine)*ripple;
  col-=paint*vec3(.57,.54,.42)*sun*(1.-light);
  float alpha=mask*(farBank?.68:.91);
  gl_FragColor=vec4(col*alpha,alpha);
}`;

function shores() {
  const image=document.createElement('canvas');
  image.width=1672;image.height=941;
  const brush=image.getContext('2d');
  brush.fillStyle='#fff';
  brush.fill(new Path2D(poolEdge));
  brush.fill(new Path2D(riverEdge));
  // Islands, hanging fronds, and floating lotus rafts break up the reflection.
  brush.globalCompositeOperation='destination-out';
  for(const [x,y,w,h] of [
    [321,666,39,37],[425,687,53,27],[472,684,37,38],[539,659,42,29],
    [606,641,42,22],[627,696,23,17],[580,786,54,11],[643,781,57,12],
    [989,882,79,19],[1211,863,81,17],[1320,889,76,14],[1441,854,62,16],
    [1477,822,40,10],[1381,807,39,8],[1236,733,45,7]
  ]) {
    brush.beginPath();brush.ellipse(x,y,w,h,0,0,2*Math.PI);brush.fill();
  }
  return image;
}

// Optional, independent of the Three.js board. The Canvas2D tide continues
// on machines with no available WebGL context or after a lost context.
export function waterSurface(art,host) {
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl',{antialias:false,alpha:true,depth:false,powerPreference:'low-power'});
  if(!gl || typeof gl.createShader!=='function')return null;
  const program=gl.createProgram();
  function link(kind,source) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      console.warn('Using canvas water',gl.getShaderInfoLog(shader));
      return false;
    }
    gl.attachShader(program,shader);gl.deleteShader(shader);return true;
  }
  if(!link(gl.VERTEX_SHADER,vertex)||!link(gl.FRAGMENT_SHADER,fragment))return null;
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  const uniform=name=>gl.getUniformLocation(program,name);
  const frame=uniform('frame'), clock=uniform('clock'), light=uniform('light');
  const loc=gl.getAttribLocation(program,'point');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([225,568,1530,568,225,941,1530,941]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  function upload(name,unit,image) {
    gl.activeTexture(gl.TEXTURE0+unit);
    const target=gl.TEXTURE_2D;
    gl.bindTexture(target,gl.createTexture());
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.uniform1i(uniform(name),unit);
  }
  upload('extent',0,shores());upload('pigment',1,art);
  host.append(canvas);
  canvas.addEventListener('webglcontextlost',()=>canvas.remove());
  return {
    resize(width,height,scale,left,top){
      canvas.width=width;canvas.height=height;
      gl.viewport(0,0,width,height);
      gl.uniform4f(frame,2*scale/width,-2*scale/height,2*left/width-1,1-2*top/height);
    },
    draw(t,sun){
      if(gl.isContextLost())return;
      gl.uniform1f(clock,t);gl.uniform1f(light,sun);
      gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },
    show(active){canvas.hidden=!active}
  };
}
