import * as T from 'three';
import {growthMap} from './lichen.js';
import {foldMap} from './age.js';
import {rindMap} from './salt.js';
// Limestone on the effigy. The orbital seam fades as the lids part.
// A local deformation has its own tangent gradient so the moving lump
// catches the grazing light even in the low-power renderer.
export function calcite(mesh,sockets,lids){
 const m=mesh.material, lens={value:0},sites=lids.flat().map(v=>new T.Vector3(...v));

 lens.tissue={value:0};lens.pressure={value:0};lens.travel={value:0};lens.vigil={value:0};
 lens.anger={value:0};lens.grief={value:0};
 // The watcher in the stone (Will, Dec 25: eerier). x: how far the lids have parted, yz: where it looks,
 // w: how strongly the eyes catch the light. weep is the clock of the black water below them.
 lens.watch={value:new T.Vector4(0,0,0,.6)};lens.weep={value:0};
 mesh.userData.grief=lens.grief;
 mesh.userData.anger=lens.anger;
 mesh.castShadow=mesh.receiveShadow=true;
 m.metalness=.012;m.roughness=.688;
 const salt=rindMap(),folds=foldMap(),lichen=growthMap();
 lens.effort={value:new T.Vector4()};
 m.addEventListener('dispose',()=>{salt.dispose();folds.dispose();lichen.dispose()});
 const hasCuts=()=>!!mesh.geometry.getAttribute('scarData');
 m.customProgramCacheKey=()=>hasCuts()?'sanctuary-burial-alabaster-13-cut':'sanctuary-burial-alabaster-13';
 m.onBeforeCompile=s=>{
  s.uniforms.reliefStone=m.userData.reliefStone;
  s.uniforms.calciteSkin={value:salt};
  s.uniforms.agePose=lens.effort;
  s.uniforms.lichenMap={value:lichen};
  s.uniforms.foldAtlas={value:folds};
  s.uniforms.sunkenLid={value:sites};
  s.uniforms.dormant=lens;s.uniforms.underTime=lens.tissue;
  s.uniforms.beatStrength=lens.pressure;s.uniforms.veinPath=lens.travel;
  s.uniforms.saintWake=lens.vigil;
  s.uniforms.watcher=lens.watch;s.uniforms.weep=lens.weep;
  s.uniforms.browTension=lens.anger;s.uniforms.grief=lens.grief;
  s.vertexShader=`
  ${hasCuts()?'attribute vec3 scarData;':'const vec3 scarData=vec3(0.);'}
  attribute vec3 restStone;
  varying vec3 localCarving,restCarving;
  uniform float beatStrength,veinPath,underTime;
  varying float wetSeam;
  varying vec3 cutAndPulse;
  `+s.vertexShader.replace('#include <beginnormal_vertex>',`
   #include <beginnormal_vertex>
   vec2 centre=vec2(.37+.068*sin(veinPath*6.2),-.37+.217*veinPath);
   vec2 bend=vec2(1.,.43);
   vec2 d=position.xy-centre;
   vec2 ellipse=vec2(dot(d,bend),dot(d,vec2(-.43,1.)));
   vec2 inverseRadius=vec2(103.,41.);
   float r2=dot(ellipse*inverseRadius,ellipse);
   vec2 cut=clamp(scarData.xy,0.,1.);
   float compression=beatStrength*exp(-r2)*smoothstep(.21,.48,position.z)*(1.-cut.x);
   cutAndPulse=vec3(cut,compression);
   vec2 grad=.124*compression*ellipse*inverseRadius;
   objectNormal.xy+=mat2(1.,.43,-.43,1.)*grad;
   objectNormal=normalize(objectNormal);
  `).replace('#include <begin_vertex>', `
   #include <begin_vertex>
   localCarving=position;
   restCarving=restStone;
   wetSeam=scarData.z;
   float flex=sin(3.4*underTime-25.*position.y+.48*sin(6.8*underTime));
   float second=sin(6.8*underTime-38.*position.x);
   transformed.z+=wetSeam*(.005*flex+.0019*second);
   transformed+=vec3(.012,.009,.062)*compression;`);
  s.fragmentShader=`
   uniform sampler2D reliefStone,calciteSkin,foldAtlas,lichenMap;
   uniform vec4 agePose,watcher;
   uniform float weep;
   uniform vec3 sunkenLid[34];
   uniform float dormant,saintWake,browTension,grief;
   #ifndef USE_NORMALMAP_OBJECTSPACE
    uniform mat3 normalMatrix;
   #endif
   varying float wetSeam;
  varying vec3 cutAndPulse;
   varying vec3 localCarving,restCarving;
   `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 stoneP=localCarving;
   // The soft light of the vault cannot reach inside the returned edges.
   // Use occlusion baked into the moving vertices so the shadows follow
   // the lip rolls, folds and alar rims, including during a silent breath.
   float shadow=1.-smoothstep(.006,.078,dot(diffuseColor.rgb,vec3(.29,.58,.13)));
   float hollows=1.-smoothstep(.22,.30,abs(stoneP.y+.525));
   hollows*=1.-smoothstep(.29,.365,abs(stoneP.x));
   float lids=(1.-smoothstep(.087,.162,abs(stoneP.y-.063)))*(1.-smoothstep(.175,.226,abs(abs(stoneP.x)-.34)));
   float sheltered=shadow*max(hollows,lids)*smoothstep(.41,.58,stoneP.z);
   float cavity=cutAndPulse.x;
   float chalkEdge=cutAndPulse.y*(1.-cavity);
   float compression=cutAndPulse.z;
   vec2 reliefUV=vec2(restCarving.x+.175*restCarving.z,restCarving.y-.217*restCarving.z);
   vec4 bed=texture2D(reliefStone,reliefUV*.202+vec2(.26,.482));
   vec4 detail=texture2D(reliefStone,mat2(.621,.43,-.43,.621)*reliefUV+.224*bed.r+.116);
   vec4 pores=texture2D(reliefStone,reliefUV*1.247+restCarving.z*.37);
   float oxidation=smoothstep(.54,.79,.56*bed.r+.28*detail.r+.16*pores.r);
   float blister=clamp(.12+detail.r*.55+pores.r*.32,0.,1.);
   float seams=clamp(bed.g*.35+detail.g*.13,0.,.46)*(1.-cavity);
   // Warm iron deposits follow the old fissures. Pale flecks mark the
   // places where the friable outer rind has fallen away.
   vec4 rind=texture2D(reliefStone,reliefUV*.438+vec2(.13,.24)*pores.r+restCarving.z*.09);
   float leach=clamp(1.9*(rind.r-.41)+.56*(detail.r-.52),0.,1.);
   float grains=smoothstep(.59,.77,pores.r+.21*(detail.r-.435));
   float ochre=smoothstep(.65,.96,leach+.15*blister);
   float margin=smoothstep(.36,.83,abs(stoneP.x)+.34*abs(stoneP.y));
   float spotSalt=grains*(.049+.18*margin);
   // Bedding runs obliquely through the head. Narrow bands of softer
   // material dissolve first, leaving pits and islands of pale calcite.
   // Gate the finest layer by pixel footprint to avoid resolving sparkle
   // on the battle board or in the reflected face.
   float closeView=1.-smoothstep(.004,.021,length(fwidth(reliefUV)));
   mat2 axis=mat2(.946,.324,-.324,.946);
   vec2 sediment=axis*reliefUV;
   sediment.y+=.022*(bed.r-.5)+.009*(rind.r-.5);
   vec4 band=texture2D(reliefStone,sediment*vec2(.79,3.17)+vec2(.751,.19));
   vec4 grit=texture2D(reliefStone,sediment*vec2(3.63,2.83)+vec2(.31,.62));
   float exposed=clamp(.15+.5*margin+.52*leach+.66*chalkEdge+.27*seams,0.,1.);
   float softBed=smoothstep(.46,.76,band.r+.12*(rind.r-.52));
   float decayed=exposed*(.2+.8*softBed)*closeView;
   float pitting=decayed*smoothstep(.59,.78,1.-grit.r+.10*grit.g);
   float crystals=decayed*smoothstep(.64,.82,grit.r+.12*grains);
   float brine=smoothstep(.32,.67,.54*rind.r+.46*bed.r-.16*softBed);
   brine*=clamp(1.-.72*exposed-.92*cavity-.33*chalkEdge,0.,1.);
   diffuseColor.rgb*=.91+.18*detail.r+.27*(pores.r-.5)+spotSalt;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.79,.625),ochre*(.28+.72*margin));
   diffuseColor.rgb*=mix(vec3(.85,.90,.88),vec3(1.18,1.13,1.03),blister);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.53,.45),oxidation)*(1.-seams);
   // The polished crust is translucent and slightly darker. Fractures
   // expose a pale, rough lip above a deep, iron-stained interior.
   diffuseColor.rgb*=mix(vec3(1.),vec3(.81,1.12,1.21),wetSeam);
   diffuseColor.rgb*=(1.-.065*brine-.46*pitting+.24*crystals)*(1.+closeView*(.19*(grit.r-.5)+.21*(band.r-.5)));
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.41,1.34,1.22),chalkEdge*(.52+.78*band.r));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.027,.019,.016),cavity*(1.18-.18*cavity));
   // Slightly different sculpted arcs under each orbit. The crease
   // broadens towards the temple and dissolves into the stone grain.
   float ox=abs(stoneP.x)-.342;
   float oy=stoneP.y-(stoneP.x<0.?.048:.062);
   float faceFront=smoothstep(.374,.658,stoneP.z)*(1.-cavity);
   float softOrbit=exp(-33.*ox*ox-54.*oy*oy)*faceFront;
   float foldA=oy+.095-.142*ox-2.30*ox*ox+.005*sin(33.*stoneP.x)+.009*(grit.r-.5);
   float foldB=foldA+.036+.008*sin(24.*ox+.81);
   float foldC=oy-.142+.049*ox+1.51*ox*ox+.005*sin(42.*ox)+.007*(grit.r-.5);
   vec3 folds=vec3(foldA,foldB,foldC)*vec3(104.,143.,98.);
   vec3 rolls=exp(-folds*folds)*vec3(.86,.57,1.);
   float fineMask=softOrbit*closeView*(.58+.69*pores.r);
   float furrow=dot(rolls,vec3(.46,.39,.51))*fineMask;
   float gather=dot(rolls,folds)*fineMask;
   // Tissue in the mouth is finer than the outer rind. Its boundary
   // curves with the bow, thins into each corner and moves with the jaw.
   float labX=restCarving.x;
   float labU=abs(labX+.003);
   float labW=max(0.,1.-labU*labU*9.31);
   float bow=.021*exp(-118.*labX*labX)-.013*exp(-492.*(labU-.078)*(labU-.078));
   float lipArc=restCarving.y+.632+.461*labX*labX-.018*labX
      +.006*exp(-189.*labX*labX)+.004*(band.r-.5);
   float lipTop=.073*labW+.004-bow;
   float lipBottom=.091*labW*(.45+.55*labW)+.008;
   float taper=(1.-smoothstep(.233,.325,labU))*faceFront;
   float upperLab=smoothstep(-.016,.017,lipTop-lipArc)*smoothstep(-.008,.017,lipArc)*taper;
   float lowerLab=smoothstep(-.015,.012,lipBottom+lipArc)*(1.-smoothstep(-.019,.009,lipArc))*taper;
   float lipTint=clamp(upperLab+lowerLab,0.,1.);
   float bloomCheek=exp(-18.*ox*ox-30.*(oy+.275)*(oy+.275))*faceFront;
   float flush=clamp((.07+.27*saintWake)*bloomCheek+(.19+.36*saintWake)*softOrbit+
     (.245+.231*saintWake)*lipTint,0.,1.)*(.8+.39*bed.r);
   float dew=clamp(.85*softOrbit+.65*lipTint+.42*bloomCheek,0.,1.)*closeView;
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.27,.848,.718),flush)*(1.-furrow);
   diffuseColor.rgb*=1.-saintWake*.21*seams;
   // Concentrate eroded patches in the temple and cheek. Iron settles
   // inside each pit, verdigris runs down from the gilded headdress.
   vec2 mineralXY=reliefUV+vec2(.095,.144)*restCarving.z;
   vec4 salt=texture2D(calciteSkin,mineralXY*.627+vec2(.381,.146),-.46);
   vec4 silt=texture2D(calciteSkin,axis*mineralXY*1.287+vec2(.711,.005),-.27);
   vec4 wash=texture2D(reliefStone,reliefUV*vec2(.932,.213)+.07*bed.r+.13);
   float rindMask=clamp((.614+.29*margin+.34*exposed+.82*chalkEdge-.37*softOrbit-.3*lipTint)
      *(.47+smoothstep(.32,.68,.45*wash.r+.55*detail.r)),.24,1.24)*closeView;
   float holes=clamp((salt.g+.55*silt.g)*rindMask*.64,0.,1.);
   float crumbs=clamp(((salt.r-.5)*1.32+(silt.r-.5)*1.12)*rindMask,-.5,.47);
   float copper=smoothstep(.545,.774,.29*bed.r+.23*pores.r+.48*wash.r+.085*margin);
   diffuseColor.rgb*=mix(vec3(1.086,1.023,.965),vec3(.49,.813,.739),copper*.89);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.427,.274),holes)*(1.+crumbs);
   diffuseColor.rgb*=1.+(.6*(grit.r-.5)+.36*(band.r-.5)+.42*(wash.r-.5))*rindMask;
   // A soft brown tide mark in the folds. Its edge dissolves well
   // before the eyebrow, avoiding a line around the socket.
   float hood=exp(-24.*ox*ox-51.*(oy-.026)*(oy-.026))*faceFront;
   float pad=exp(-36.*ox*ox-181.*(oy-.072)*(oy-.072))*faceFront;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.77,.67,.571),hood)*(1.-.29*pad);
   float folded=exp(-29.*ox*ox-71.*(oy+.07)*(oy+.07))*faceFront;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.846,.73),folded);
   float maskFace=smoothstep(.41,.657,stoneP.z)*(1.-cavity)*(1.-.83*sheltered);
   // The furrows fan out from the mouth and are compressed into
   // the seam itself. Two scales of mineral grain interrupt the rim.
   vec2 pleatCoord=vec2(labX*(1.-1.07*lipArc)+.012*restCarving.z+.008*band.r,
    lipArc+.028*labX);
   vec4 fibres=texture2D(reliefStone,pleatCoord*vec2(7.18,.81)+vec2(.41,.52));
   vec4 furrows=texture2D(calciteSkin,pleatCoord*vec2(1.08,.243)+vec2(.812,.423),-.42);
   float lipRoll=lipTint*smoothstep(.001,.034,abs(lipArc))*(1.-.45*sheltered);
   float lipLine=smoothstep(.43,.64,fibres.r+(.5-furrows.r)*.89+.06*pores.r);

   float lipShelf=exp(-941.*(lipArc+.131)*(lipArc+.131)-28.*labX*labX)*taper;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.495,.378,.329),upperLab);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.426,.372),lowerLab);
   diffuseColor.rgb*=(1.-.309*lipRoll*lipLine*closeView)*(1.-.21*lipShelf);
   // Faintly warm the lower, living rim. The edge of the orbit catches
   // cooler, scattered light from the chamber below.
   vec2 eyeBand=vec2(ox,oy+.045-.114*ox-1.54*ox*ox);
   float rimRoll=exp(-dot(eyeBand*vec2(5.,21.),eyeBand*vec2(5.,21.)))*faceFront;
   float browRoll=exp(-28.*ox*ox-173.*(oy-.079)*(oy-.079))*faceFront;
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.084,.949,.871),rimRoll);
   // Finer folds on the lower lid radiate toward the temple. Sample
   // across their curve so the grain changes direction below the eye.
   float reserve=restCarving.y-(restCarving.x<0.?.048:.063);
   float ageBand=reserve+.063-.17*ox-1.91*ox*ox;
   vec2 skinLocal=vec2(restCarving.x+.32*reserve*sign(restCarving.x)+.007*detail.r,
      ageBand+.004*band.r);
   vec4 stria=texture2D(calciteSkin,skinLocal*vec2(.847,.218)+.051,-.47);
   vec4 fineVeil=texture2D(calciteSkin,skinLocal*vec2(.248,1.17)+.193,-.63);
   float lowerSkin=exp(-27.*ox*ox-237.*ageBand*ageBand)*faceFront;
   float crepe=clamp(lowerSkin+.73*browRoll,0.,1.)*closeView;
   float micro=(.53*(stria.r-.5)+.41*(fineVeil.r-.5));
   float pleat=reserve-.079+.15*ox+1.72*ox*ox+.004*(pores.r-.5);
   float crown=exp(-6604.*pleat*pleat-44.*ox*ox)*faceFront;
   float rimCrest=exp(-6421.*(pleat+.01)*(pleat+.01)-39.*ox*ox)*faceFront;
   diffuseColor.rgb*=1.+.19*rimCrest-.338*crown;
   float lowerEdge=exp(-28.*ox*ox-1621.*(ageBand-.032)*(ageBand-.032))*faceFront;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.91,.814,.76),crepe)*(1.+2.6*micro*crepe);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.34,1.19,1.13),lowerEdge);
   diffuseColor.rgb*=1.-.17*lowerSkin*smoothstep(.32,.64,pores.r+.97*micro);
   // A salt wash collects in vertical streaks, with scattered scabs of
   // calcite between the darker furrows. Keep the eyes and lips cleaner.
   vec2 erosionUV=vec2(restCarving.x-.239*restCarving.y+.016*detail.r,restCarving.y+.03*rind.r);
   vec4 tidePool=texture2D(calciteSkin,erosionUV*vec2(.471,.263)+.285,-.409);
   float limeMask=clamp((.74+.73*exposed-.43*softOrbit-.61*lipTint),0.,1.)*closeView;
   float lye=smoothstep(.529,.69,tidePool.r+.183*(pores.r-.48)+.031*rind.r)*limeMask;
   float mineralVeil=smoothstep(.513,.741,wash.r-.29*(tidePool.r-.53)+.037*bed.r);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.927,.914,.882),mineralVeil*limeMask);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.52,1.43,1.29),lye);
   diffuseColor.rgb*=1.+(.68*(tidePool.r-.501)-.37*tidePool.g)*limeMask;
   // Local coordinates stay attached to the uncompressed surface.
   // Brow raise gathers the transverse folds. Drawing the two brows
   // together loads the vertical creases instead. The jaw follows.
   vec2 castUV=(restCarving.xy*512.+vec2(384.5,608.5))/vec2(768.,1152.);
   vec4 age=texture2D(foldAtlas,castUV,-.35);
   float ageX=abs(restCarving.x),ageY=restCarving.y;
   float liftSide=mix(agePose.x,agePose.y,smoothstep(-.074,.089,restCarving.x));
   float temple=smoothstep(.22,.474,ageX);
   float bridgeZone=1.-smoothstep(.105,.214,ageX);
   float bandLoad=1.+.56*liftSide-.17*browTension+.367*grief*(1.-temple);
   float rootLoad=1.+.375*bridgeZone*browTension+.19*temple*liftSide+.247*bridgeZone*grief;
   float upperLoad=mix(rootLoad,bandLoad,smoothstep(.295,.469,ageY));
   float squintLoad=1.137+.33*browTension+temple*.26*agePose.w;
   float mouthLoad=1.108+.276*agePose.z+.142*agePose.w;
   float loadFold=mix(mouthLoad,mix(squintLoad,upperLoad,smoothstep(.08,.215,ageY)),smoothstep(-.34,-.125,ageY));
   float unbroken=(1.-smoothstep(.14,.89,cavity))*(1.-.6*chalkEdge);
   float tissue=smoothstep(.288,.602,restCarving.z)*unbroken*(1.-.64*sheltered);
   float foldedSkin=tissue*loadFold*(.62+.48*closeView)*
      clamp(.72+.47*pores.r+.77*(salt.r-.477)+.346*(detail.r-.521),.47,1.26);
   float lipFold=clamp(age.g*foldedSkin,0.,1.);
   float gleamFold=max(0.,min(.751,age.r)-.503)*foldedSkin;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.433,.312,.209),lipFold);
   diffuseColor.rgb*=1.+.711*gleamFold;
   // The pale grain of the superciliary arch runs in short overlapping
   // whorls. A thin coat of old oxide lies between the raised fibres.
   float browGrain=max(0.,(age.r-.753)*4.)*tissue*closeView;
   float browBounds=ageY-.281+1.02*(ageX-.35)*(ageX-.35)-.017*sign(restCarving.x);
   float archSkin=exp(-548.*browBounds*browBounds-21.*(ageX-.318)*(ageX-.318))*tissue;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.883,.801,.676),archSkin);
   diffuseColor.rgb*=1.+.85*browGrain;
   // Thin mineral varnish tends to collect in adjacent sheltered
   // valleys. The plane exposed to the left stays warm and polished.
   float island=smoothstep(.34,.68,.58*detail.r+.25*pores.r+.17*grit.r);
   float oxide=clamp(.29+.49*island+.26*eyeBand.y+.21*lipFold,0.,1.);
   float nearSide=1.-smoothstep(-.27,.18,restCarving.x-.12*ageY);
   vec3 alabaster=mix(vec3(1.02,1.001,.938),vec3(1.259,1.111,.96),oxide);
   diffuseColor.rgb*=mix(vec3(1.),alabaster,tissue*(.44+.56*nearSide));
   // The colony atlas records projected cover and premultiplied pigment.
   // A slightly wider footprint under the leaves gives a line of contact
   // shade on the stone where the crust lifts towards the nave light.
   vec4 growth=texture2D(lichenMap,castUV,-.22);
   float liveRock=smoothstep(.20,.45,restCarving.z)*(1.-smoothstep(.09,.68,cavity))*(1.-wetSeam);
   float lichen=growth.r*liveRock;
   float grade=clamp(growth.g/max(.016,growth.r),0.,1.);
   float ground=texture2D(lichenMap,castUV+vec2(-.00164,.00151),.64).r*liveRock;
   float rim=smoothstep(.592,.898,grade);
   vec3 algae=mix(vec3(.064,.073,.049),vec3(.152,.258,.137),smoothstep(.099,.476,grade));
   algae=mix(algae,vec3(.629,.651,.383),smoothstep(.435,.715,grade));
   algae=mix(algae,vec3(1.195,1.091,.68),rim);
   vec3 bracken=mix(vec3(1.15,.98,.76),vec3(.744,1.084,1.16),smoothstep(.339,.632,rind.r+.21*(pores.r-.51)));
   vec3 raised=algae*bracken*(.92+.39*grit.r+.47*(stria.r-.49));
   diffuseColor.rgb*=mix(vec3(1.),raised,.982*lichen)*(1.-.52*max(0.,ground-lichen)*closeView);
   // Accretions gather at the edge of the damaged crown. The bridge
   // and the hung cheek have a much finer stipple than the temple.
   float field=(.46+.54*nearSide)*tissue*closeView*(1.-.6*lipTint)*(1.-lichen);
   float grainShade=clamp(.43+.8*(fineVeil.r-.48)+.97*(grit.r-.5)+.59*(salt.r-.49),.04,.93);
   float freckles=smoothstep(.6,.79,grainShade+.17*wash.r-.09);
   float scaleWear=field*(.24+.27*archSkin+.54*bloomCheek+.24*lowerSkin+.16*margin);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.446,.351),scaleWear*freckles);
   diffuseColor.rgb*=1.+.73*field*(grainShade-.44);
   // Shadow under the contracting inner brow and in the compressed
   // furrows of the glabella. No drawn eyebrows or tinted sclerae.
   float bridgeLine=abs(restCarving.x)-.086-.092*(restCarving.y-.258)
      -.009*sign(restCarving.x)-.009*sin(23.*restCarving.y+.69*sign(restCarving.x));
   float foldDepth=exp(-1270.*bridgeLine*bridgeLine-106.*(restCarving.y-.26)*(restCarving.y-.26));
   float shelf=stoneP.y-.117-.265*(abs(stoneP.x)-.17);
   float gathered=exp(-129.*shelf*shelf-18.*(ox+.106)*(ox+.106));
   diffuseColor.rgb*=1.-faceFront*browTension*(.23*foldDepth+.215*gathered);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float worn=.15*chalkEdge+.23*pitting+.09*crystals+.54*cavity;
    roughnessFactor=clamp(roughnessFactor-.17*blister+.105*oxidation+seams+.1*(bed.r-.5)+worn-.16*brine,.285,.93);
   roughnessFactor=mix(roughnessFactor,.235+.095*band.r,wetSeam);
   roughnessFactor=clamp(roughnessFactor+.167*holes-.126*crumbs-dew*(.026+.023*saintWake+.021*detail.r)-.082*lipRoll-.091*gleamFold+.122*lipFold,.335,.93);
   roughnessFactor=mix(roughnessFactor,.653+.154*rim+.078*(grit.r-.5),lichen);
   `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 portraitNormal=normal;
    // The blue and alpha channels are negative height derivatives. Undo
    // the bedding rotation and move the relief with the animated head.
    vec2 fineSlope=(band.ba-.5)*vec2(.038,.147)*exposed;
    fineSlope+=(grit.ba-.5)*vec2(.33,.285)*(.12*closeView+decayed+.58*pitting);
    vec2 slope=(pores.ba-.5)*.211+(bed.ba-.5)*.143+fineSlope*axis;
    slope+=((salt.ba-.5)*1.08+((silt.ba-.5)*axis)*.84)*max(.44*closeView,rindMask);
    slope+=(furrows.ba-.5)*vec2(1.44,.31)*lipRoll*closeView;
    slope+=(silt.ba-.5)*vec2(.41,.45)*(rimRoll+browRoll)*closeView;
    slope+=(fibres.ba-.5)*vec2(1.3,.16)*lipRoll*closeView;
    slope+=vec2((.142+4.60*ox)*sign(stoneP.x),-1.)*.141*gather;
    slope+=(grit.ba-.5)*.087*dew;
    slope+=(stria.ba-.5)*vec2(.86,.27)*crepe+(fineVeil.ba-.5)*vec2(.154,.83)*crepe;
    slope+=(tidePool.ba-.5)*vec2(.633,.577)*limeMask;
    slope+=vec2(3.44*ox*sign(stoneP.x),-1.)*.137*(crown-rimCrest);
    vec2 skinSlope=(age.ba-vec2(.50196))*1.53*foldedSkin;
    slope+=skinSlope;
    slope+=(fineVeil.ba-.5)*vec2(.27,.54)*archSkin*closeView;
    slope+=vec2((furrows.b-.5)*.68,(stria.a-.5)*.39)*lipRoll*closeView;
    slope+=(silt.ba-.5)*vec2(.81,.686)*field;
    slope*=1.-.61*lichen;
    slope+=(growth.ba-.50196)*2.37*sqrt(lichen);
    vec3 roughN=normalMatrix*vec3(slope,.175*slope.x-.217*slope.y);
    roughN*=inversesqrt(max(.0001,dot(normalMatrix[2],normalMatrix[2])));
    normal=normalize(normal+roughN-normal*dot(normal,roughN));
   `).replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    reflectedLight.indirectDiffuse*=(1.-.61*sheltered)*(1.-.296*lipFold);
    reflectedLight.directDiffuse*=1.-.48*sheltered;
    reflectedLight.directSpecular*=1.-.993*max(cavity,sheltered);
    reflectedLight.indirectSpecular*=1.-.993*max(cavity,sheltered);
    // Light penetrates the pale shell in a broad lobe. Remove the
    // saturated pin highlight of the backlight inside the nasal fold.
    float nose=exp(-32.*stoneP.x*stoneP.x-6.7*(stoneP.y+.102)*(stoneP.y+.102));
    float wetRock=clamp(1.-maskFace*(.25+.794*nose+.74*pad),.039,1.);
    reflectedLight.directSpecular*=wetRock;
    reflectedLight.indirectSpecular*=wetRock;
    vec3 nCarve=normalize(vec3(dot(normal,normalMatrix[0]),dot(normal,normalMatrix[1]),dot(normal,normalMatrix[2])));
    float horizon=clamp(.62+.46*nCarve.z+.12*nCarve.y-.139*nCarve.x,0.,1.);
    float veil=smoothstep(.12,.54,stoneP.x+.28*stoneP.y);
    vec3 diffuseRock=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
    float lowLight=1.-smoothstep(.014,.18,dot(diffuseRock,vec3(.25,.63,.12)));
    vec3 spill=vec3(.077,.096,.084)*horizon*maskFace*(.45+.55*lowLight)
     *(1.-.55*veil)*(.76+.7*nose)*(1.-.21*softOrbit);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*spill;
    reflectedLight.directDiffuse*=1.-.163*maskFace;
    // Narrow the shadow transition over the bridge. A diffuse, cooler
    // bounce from the far side preserves detail in the weathered cheek.
    float archShade=smoothstep(-.154,.168,stoneP.x-.057*stoneP.y+.044*(bed.r-.5));
    float plane=clamp(.49+.73*nCarve.y-.77*nCarve.x+.23*nCarve.z,0.,1.);
    float wetPlane=maskFace*(1.-sheltered);
    // Cool light from the flooded nave grazes the carved planes.
    // The deep hood occludes that broad source on the shadow side.
    float cover=smoothstep(-.40,.381,stoneP.x-.056*stoneP.y+.118*(bed.r-.5)+.072*(wash.r-.5));
    float across=clamp(.31-.71*nCarve.x+.42*nCarve.y+.28*nCarve.z,0.,1.);
    float rounded=faceFront*mix(.46,1.,maskFace);
    vec3 vault=mix(vec3(1.),mix(vec3(.977,1.011,1.034),vec3(.623,.707,.772),cover)
     *(.798+.358*across),rounded);
    // Local relief is a thickness proxy. Integrate a soft, transmitted
    // lobe using the actual lamps in view space. Use the smooth form,
    // not the grain normal, for the light diffusing below the surface.
    vec2 alar=vec2((ageX-.136)*16.2,(ageY+.351-.172*(ageX-.136))*24.7);
    vec2 sac=vec2((ageX-.196)*27.,(reserve+.009)*36.);
    float wing=exp(-dot(alar,alar));
    float canthus=exp(-dot(sac,sac));
    float upperRim=exp(-2158.*(pleat+.048)*(pleat+.048)-35.*ox*ox);
    float thinFold=clamp(.842*wing+.64*canthus+.50*upperRim+.713*lowerEdge+.64*lipRoll+
      .119*lowerSkin+.063*archSkin+.066*softOrbit,0.,1.);
    float intact=tissue*(1.-lichen)*(1.-.981*sheltered)*(1.-.86*lipFold);
    float pathLength=1.59-1.23*thinFold+.42*lipFold+.092*(grit.r-.5);
    vec3 transmittance=exp(-vec3(.61,1.073,1.545)*pathLength);
    vec3 flux=vec3(0.);
    #if NUM_POINT_LIGHTS > 0
     #pragma unroll_loop_start
     for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
      {
       vec3 pathToLight=pointLights[ i ].position+vViewPosition;
       float dLamp=length(pathToLight);
       vec3 incident=pathToLight/max(.001,dLamp);
       float u=dot(portraitNormal,incident);
       float reach=getDistanceAttenuation(dLamp,pointLights[ i ].distance,pointLights[ i ].decay);
       float gain=.24+.66*max(0.,(.57+u)/1.57)+.32*max(-u,0.);
       flux+=pointLights[ i ].color*reach*gain;
      }
     }
     #pragma unroll_loop_end
    #endif
    // Return only a small share through the shadowed side. Preserve
    // the black mouth, nostril interiors and fresh fracture walls.
    vec3 mantle=flux/(1.+flux*.74);
    vec3 chalk=mix(vec3(.79,.694,.641),vec3(1.06,.991,.873),nearSide);
    float diffusion=thinFold*intact;
    reflectedLight.directDiffuse*=1.-.139*diffusion;
    reflectedLight.indirectDiffuse+=mantle*transmittance*chalk*diffusion*.31;
    reflectedLight.indirectDiffuse+=diffuseRock*intact*.094*transmittance;
    // The thin crest of the cheek scatters a little warm light into
    // the neighbouring fold. Keep the cavity in the broken plate black.
    float rimScatter=.37*lowerSkin+.21*softOrbit+.15*lipRoll+.08*archSkin;
    vec3 wax=vec3(.024,.014,.008)*rimScatter*tissue*nearSide;
    reflectedLight.indirectDiffuse+=wax*(1.-.89*sheltered);
    float cheekShade=smoothstep(.13,.56,-ageY)*smoothstep(.304,.56,ageX);
    float faceMask=tissue*(.32+.68*nearSide);
    vault*=1.-.27*cheekShade*faceMask;
    float browCast=exp(-27.*ox*ox-178.*(oy-.084)*(oy-.084))*tissue;
    vault*=1.-.18*browCast;
    reflectedLight.directDiffuse*=vault;
    reflectedLight.indirectDiffuse*=vault;
    reflectedLight.directDiffuse*=mix(1.,1.297-.684*archShade,wetPlane);
    reflectedLight.indirectDiffuse*=mix(1.,1.04-.324*archShade,wetPlane);
    reflectedLight.directSpecular*=1.-faceFront*(.95*taper*exp(-47.*lipArc*lipArc)+.34*softOrbit);
    reflectedLight.indirectDiffuse+=vec3(.032,.037,.043)*diffuseColor.rgb*plane*wetPlane
       *(.33+.47*softOrbit+.26*lipRoll);
    reflectedLight.indirectDiffuse+=vec3(.0048,.0042,.0031)*lipRoll*(1.-sheltered);
    reflectedLight.indirectDiffuse+=vec3(.008,.0068,.0052)*lowerSkin*(1.-.49*sheltered);
    vec3 hoodShade=mix(vec3(1.),lightGrade,faceFront);
    reflectedLight.indirectDiffuse*=hoodShade;
    reflectedLight.directDiffuse*=hoodShade;
    totalEmissiveRadiance*=mix(vec3(1.),hoodShade,.52);
    // Everything below is laid over the finished stone, so no highlight can lift it.
    {
    float sinister=step(0.,restCarving.x);                       // 1 on her left, the slower, heavier lid
    float front=smoothstep(.40,.56,restCarving.z);
    vec2 orbit=vec2(ageX-.336,focus);
    // Sockets sunk to the bone, deepest at the inner corner.
    vec2 pit=vec2((orbit.x+.02)*5.6,(orbit.y-.012)*(orbit.y>.012?10.5:7.6));
    float hollow=exp(-dot(pit,pit))*front;
    // Cheeks and temples fallen in.
    vec2 gaunt=vec2((ageX-.47+.16*(ageY+.4))*7.2,(ageY+.40)*3.5);
    float famine=exp(-dot(gaunt,gaunt))*front;
    // Black water that has run from the eyes for centuries, and still does.
    float below=-.012-focus;
    float run=0.;
    for(int i=0;i<3;i++){
     float n=float(i);
     float lane=.262+.071*n+.012*sin(ageY*(13.+4.*n)+2.1*n+3.*sinister)+.016*(wash.r-.5);
     float reach=.30+.21*fract(n*.618+.37*sinister+.21)+.05*sin(weep*.11+n*2.+sinister);
     float w=.0085+.006*fract(n*.71+.3*sinister)+.010*smoothstep(0.,.07,.07-below);
     float dx=(ageX-lane)/w;
     run=max(run,exp(-dx*dx)*smoothstep(0.,.02,below)*(1.-smoothstep(reach*.55,reach,below+.07*(detail.r-.5))));
     // One slow bead at the head of each stream.
     float fall=fract(weep*.021+n*.37+.5*sinister);
     vec2 bead=vec2(dx*.7,(below-fall*reach)*55.);
     run=max(run,.9*exp(-dot(bead,bead)));
    }
    run*=front*(1.-lipTint);
    // The seam of the mouth carries on past its corners, a little too far and a little too high.
    float past=max(0.,labU-.235);
    float seam=(restCarving.y+.648-.62*past-1.1*past*past+.006*(pores.r-.5))*(125.+240.*past);
    float grin=exp(-seam*seam)*smoothstep(.02,.24,labU)*(1.-smoothstep(.33,.44,labU+.05*(detail.r-.5)))*front;
    float gloom=(1.-.90*hollow)*(1.-.58*famine)*(1.-.95*run)*(1.-.92*grin);
    // The lids part. Behind them there is no stone, only depth and something looking out.
    // Seen small, on a phone, the eyes open a little wider and burn a little brighter to stay legible.
    float small=smoothstep(.0035,.0095,fwidth(restCarving.x));
    float lidOpen=watcher.x*(1.-.24*sinister)*(1.+.40*small);
    float span=max(0.,1.-orbit.x*orbit.x*46.);
    float upper=.066*lidOpen*span,lower=.022*lidOpen*span;
    float slit=smoothstep(-.003,.004,upper-orbit.y)*smoothstep(-.003,.004,orbit.y+lower)*smoothstep(.02,.16,lidOpen)*step(.001,span)*front;
    vec2 iris=vec2(restCarving.x-(sinister*2.-1.)*.332-watcher.y*.062,orbit.y-.016-watcher.z*.018)/(1.+.40*small);
    float ring=length(iris);
    float cataract=(1.-smoothstep(.025,.034,ring))*(.30+.70*smoothstep(.009,.029,ring))*(.72+.5*fibres.r);
    float pupil=1.-smoothstep(.0075,.0110,ring);
    float spark=exp(-dot(iris-vec2(-.013,.014),iris-vec2(-.013,.014))*21000.);
    float lash=smoothstep(-.004,.026,upper-orbit.y);              // shade cast by the upper lid
    vec3 inner=vec3(.0015,.0025,.003)+(vec3(.22,.29,.29)*cataract*(1.-pupil)*lash+vec3(.75,.88,.86)*spark)*watcher.w*(1.+1.1*sinister)*(1.+.6*small);
    float rimLid=exp(-pow((orbit.y-upper-.006)*190.,2.))*span*smoothstep(.1,.5,lidOpen)*front;
    vec3 chill=mix(vec3(1.),vec3(.66,.80,.88),front);
    reflectedLight.directDiffuse*=chill*gloom*(1.-slit);reflectedLight.indirectDiffuse*=chill*gloom*(1.-slit);
    reflectedLight.directSpecular*=gloom*(1.-slit);reflectedLight.indirectSpecular*=gloom*(1.-slit);
    totalEmissiveRadiance*=chill*gloom*(1.-slit);
    totalEmissiveRadiance+=vec3(.035,.043,.043)*rimLid*(1.-slit)+inner*slit;
    }

   `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    // Light returning through the thin rim at the temple and cheek.
   float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.7);
   float thin=clamp(.89*margin+.68*leach+.23*pores.g+.39*chalkEdge-.18,0.,1.)*(1.-cavity);
   float edgeFall=1.-smoothstep(.3,.85,stoneP.y);
   totalEmissiveRadiance+=vec3(.052,.039,.022)*grazing*thin*edgeFall*(1.-.73*seams)*(.81+.4*band.r);
   totalEmissiveRadiance+=vec3(.091,.033,.012)*compression*(.6+2.6*seams);
   totalEmissiveRadiance+=vec3(.016,.008,.008)*wetSeam*(.23+1.18*band.r);
   // A glancing, broken reflection along the folds under the mineral rind.
   vec3 lensDir=normalize(vViewPosition);
   vec3 bounce=reflect(-lensDir,normal);
   float softGlint=pow(max(0.,dot(bounce,normalize(vec3(-.35,.68,.91)))),14.);
   float sharpGlint=pow(max(0.,dot(bounce,normalize(vec3(.48,.43,1.)))),54.);
   totalEmissiveRadiance+=wetSeam*vec3(.50,.66,.73)*(.172*softGlint+.285*sharpGlint);
   // A broad, cool reflection off the damp orbital rim. Preserve the
   // deep shade below the lashes and along the gap between the lips.
   totalEmissiveRadiance+=vec3(.04,.053,.056)*dew*(.021+.11*softGlint+.19*sharpGlint)
      *(.48+.61*pores.r)*(1.-furrow);
   // A broad source above the left side of the vault is reflected in
   // the water film. Wide and narrow lobes share one perturbed normal.
   // Let the brittle, chalky surface break through in sheltered patches.
   float ledge=pow(max(0.,dot(bounce,normalize(vec3(-.517,.768,.775)))),5.7);
   float glimmer=pow(max(0.,dot(bounce,normalize(vec3(-.611,.673,.526)))),32.);
   float filmCoat=maskFace*(1.-.93*holes)*(1.-.63*chalkEdge)
     *max(.07,.47+1.73*(silt.r-.47)+.91*(salt.r-.5)+.68*(pores.r-.46));
   float canopy=1.-smoothstep(-.31,.357,stoneP.x-.076*stoneP.y);
   float mineral=filmCoat*(.387+1.017*canopy)*(.7+.42*brine);
   float filmSoft=.04*ledge+.017*softGlint+.053*glimmer;
   float filmCrisp=.016*ledge+.124*glimmer+.021*sharpGlint;
   totalEmissiveRadiance+=vec3(.818,.92,.941)*mineral*(filmSoft+
       (1.31*lipRoll+1.35*rimRoll+1.13*browRoll)*filmCrisp)*(1.-.68*furrow);
   totalEmissiveRadiance+=vec3(.53,.65,.69)*(1.-sheltered)*(.028+.063*ledge)*lowerEdge
      *(.33+.84*pores.r+2.9*micro);
   // The wet ledge rolls just into the lower opening. Its reflection
   // breaks up in the salt at both ends and dies off in the deep socket.
   float waterLip=exp(-5907.*(ageBand-.042)*(ageBand-.042)-49.*ox*ox)*faceFront;
   float hoodShine=exp(-812.*(reserve-.056+.141*ox+1.46*ox*ox)*(reserve-.056+.141*ox+1.46*ox*ox)-36.*ox*ox);
   float sideLit=.53+.47*canopy;
   totalEmissiveRadiance+=vec3(.68,.758,.742)*sideLit*(.021*waterLip+.014*hoodShine*faceFront)
    *(1.-.63*sheltered)*(.63+.74*pores.r+2.43*micro);
   float glisten=pow(max(0.,dot(bounce,normalize(vec3(-.242,.36,.942)))),11.);
   totalEmissiveRadiance+=vec3(.67,.763,.77)*(.007+.042*glisten)*lipRoll
     *sideLit*(1.-.56*lipLine)*(.45+furrows.r*1.11);
   // Broken grazing light at the grain boundaries connects the smooth
   // central planes to the worn perimeter without screen-space noise.
   float burnish=pow(max(0.,dot(bounce,normalize(vec3(-.56,.851,.397)))),17.);
   float stratum=clamp(.453+2.67*(salt.r-.5)+1.56*(tidePool.r-.48)+.36*(detail.r-.48),0.,1.);
   totalEmissiveRadiance+=vec3(.069,.081,.077)*burnish*stratum*maskFace*canopy*closeView
      *(1.-.88*lipTint-.51*softOrbit)*(1.-.76*holes);
   float lineLustre=clamp(.28+.78*nearSide-.25*lipFold,0.,1.);
   totalEmissiveRadiance+=vec3(.134,.136,.109)*browGrain*(.68+ledge+softGlint)*lineLustre;
   float edgeGrain=clamp(.17+.81*(tidePool.r-.34)+1.03*(salt.r-.37)+1.09*(silt.r-.46),.054,1.23);
   float filmLift=clamp(archSkin+.49*lowerSkin+.68*browRoll+.3*lipRoll,0.,1.);
   totalEmissiveRadiance+=vec3(.105,.117,.11)*edgeGrain*(.47+filmLift)
      *nearSide*tissue*closeView*(.42*softGlint+.38*ledge+.59*glimmer);
   float hoodPlane=exp(-153.*(reserve-.046+1.61*ox*ox)*(reserve-.046+1.61*ox*ox)-34.*ox*ox);
   float polished=tissue*lineLustre*closeView*max(.16,.76+2.91*micro+1.53*(tidePool.r-.5));
   float sheet=pow(max(0.,dot(bounce,normalize(vec3(-.325,.61,.865)))),6.5);
   totalEmissiveRadiance+=vec3(.039,.04,.034)*polished*
      ((.59*lowerSkin+hoodPlane)*(.209+.44*sheet+.52*softGlint)+.18*lipRoll*ledge);
   totalEmissiveRadiance*=1.-.79*lipFold;
    // The oculus is high on the port side. Its broad penumbra passes
   // diagonally over the cheek and recedes under the opening of the hood.
   float halfShadow=smoothstep(-.276,.248,stoneP.x-.188*stoneP.y+.061*(bed.r-.47));
   float pocket=exp(-15.*ox*ox-58.*(oy-.024)*(oy-.024));
   float washTop=smoothstep(.027,.71,ageY);
   float diagonal=smoothstep(-.405,-.187,.31*ageY-stoneP.x-.516+.059*(rind.r-.44));
   float pool=diagonal*(.59+.41*washTop);
   vec3 lightGrade=vec3(.911,.865,.817)*mix(vec3(1.),vec3(.58,.702,.77),halfShadow);
   lightGrade*=1.-.292*pocket-.164*bloomCheek;
   float polish=clamp(.56+1.91*(silt.r-.47)+1.27*(grit.r-.53)+2.32*micro,.081,1.47);
   float lampReturn=pow(max(0.,dot(bounce,normalize(vec3(-.877,.723,.285)))),8.);
   float offAxis=pow(max(0.,dot(bounce,normalize(vec3(-.973,.294,.19)))),19.);
   float patina=closeView*tissue*(1.-sheltered)*polish*(1.-.802*lipFold)*(.39+.61*pool);
   vec3 milk=vec3(.194,.218,.205)*lampReturn+vec3(.367,.393,.372)*offAxis;
   totalEmissiveRadiance+=patina*milk*(.27+.83*pool);
   totalEmissiveRadiance+=.037*vec3(1.08,1.037,.906)*patina*pool*washTop;
   totalEmissiveRadiance*=1.-.91*lichen;
   float strip=clamp((abs(stoneP.x)-.184)*51.28205,0.,15.99);
    int ix=int(strip)+(stoneP.x<0.?0:17);
    vec3 anchor=mix(sunkenLid[ix],sunkenLid[ix+1],fract(strip));
    vec3 ds=stoneP-anchor;
    float focus=ds.y;
    float xOff=(abs(stoneP.x)-.34);
    totalEmissiveRadiance*=1.-(.94-.33*lowerEdge)*sheltered;
    float notch=exp(-abs(focus)*154.)*exp(-xOff*xOff*137.)*(1.-smoothstep(.03,.13,abs(ds.z)));
    float bloom=exp(-max(abs(focus)*27.,length(vec2(xOff,ds.y))*14.))*(1.-smoothstep(.053,.17,abs(ds.z)));
    totalEmissiveRadiance+=vec3(1.,.513,.20)*(.113*bloom+.83*notch)*dormant*(.75+.42*detail.r)*(1.-cavity);
   `);
 };
 return lens;
}
