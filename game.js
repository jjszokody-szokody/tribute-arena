import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {Water} from 'three/addons/objects/Water.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutlinePass} from 'three/addons/postprocessing/OutlinePass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
const $=id=>document.getElementById(id);
const isTouch=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
function rnd(a,b){return a+Math.random()*(b-a);}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function sstep(a,b,x){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}

// ---------- quality ----------
// counts scale sub-linearly with area; chunks beyond draw distance are hidden
const PRESETS={
 low:{pr:1,shadow:0,grass:6000,grassDist:38,trees:480,fog:130,water:'simple',bloom:false,aa:false,rocks:110,tseg:150,toon:true,outline:false,rim:false},
 medium:{pr:1.5,shadow:1536,grass:18000,grassDist:58,trees:850,fog:185,water:'simple',bloom:false,aa:true,rocks:170,tseg:200,toon:false,outline:false,rim:false},
 high:{pr:2,shadow:2048,grass:38000,grassDist:85,trees:1300,fog:260,water:'reflect',bloom:true,aa:true,rocks:230,tseg:250,toon:false,outline:false,rim:false}};
let qSetting=localStorage.getItem('ta_quality')||'auto';
function autoQ(){if(!isTouch)return 'high';const mem=navigator.deviceMemory||4,cores=navigator.hardwareConcurrency||4;return (mem>=6&&cores>=8)?'medium':'low';}
const qName=qSetting==='auto'?autoQ():qSetting,QL=PRESETS[qName];
document.querySelectorAll('#qual button').forEach(b=>{b.classList.toggle('on',b.dataset.q===qSetting);b.onclick=()=>{if(b.dataset.q===qSetting)return;localStorage.setItem('ta_quality',b.dataset.q);location.reload();};});
$('qual').insertAdjacentHTML('beforeend',` <span style="opacity:.6">(${qName})</span>`);

// ---------- characters ----------
const PALETTES=[
 {n:'Crimson',c:0xa01818},{n:'Forest',c:0x2d6a3a},{n:'Ocean',c:0x2a5f8a},{n:'Sand',c:0xc4a46a},{n:'Night',c:0x2a2a3a}
];
const CHARS=[
 {name:'Kestrel Vane',skin:0xf1c9a5,d:1,c:0xd4af37,hp:105,spd:1.0,str:1.05,stl:0.45,desc:'Career with a golden spear',model:'Knight_Golden_Female',scale:1.0,weapon:'spear',acc:'cape',accC:0xa01818,hair:0x2a1a0a},
 {name:'Brakk Holloway',skin:0xc68642,d:2,c:0x8a8f99,hp:140,spd:0.85,str:1.4,stl:0.2,desc:'Hulking brute, battle axe',model:'Viking_Male',scale:1.14,weapon:'axe',acc:'none',hair:0x3a2a1a},
 {name:'Lyra Quill',skin:0xe0ac69,d:4,c:0x9b59b6,hp:90,spd:1.15,str:0.95,stl:0.7,desc:'Career archer',model:'Elf',scale:0.98,weapon:'bow',acc:'quiver',accC:0x4a3050,hair:0xc9a227},
 {name:'Rook Iron',skin:0x8d5524,d:3,c:0x2e86c1,hp:120,spd:0.95,str:1.25,stl:0.35,desc:'Shield wall fighter',model:'Soldier_Female',scale:1.02,weapon:'sword',acc:'sash',accC:0x2e86c1,hair:0x1a1a1a},
 {name:'Wren Ashby',skin:0xe0ac69,d:7,c:0x4c8a3a,hp:95,spd:1.1,str:1.15,stl:0.55,desc:'Lumberjack, mace & pack',model:'Worker_Male',scale:1.02,weapon:'mace',acc:'backpack',accC:0x5a3d22,hair:0x4a3020},
 {name:'Juniper Lark',skin:0x8d5524,d:11,c:0xc96b2c,hp:85,spd:1.25,str:0.85,stl:0.85,desc:'Orchard runner, throwing knives',model:'Cowboy_Female',scale:0.93,weapon:'throwknife',acc:'quiver',accC:0x6b4a2b,hair:0x3a2010},
 {name:'Moss Tiller',skin:0xffdbac,d:9,c:0xe8d27a,hp:110,spd:1.0,str:1.0,stl:0.5,desc:'Farmer with a pitch-spear',model:'Cowboy_Male',scale:1.05,weapon:'spear',acc:'bedroll',accC:0x3d6b8a,hair:0x5a4030},
 {name:'Shade Corrin',skin:0xa86f45,d:12,c:0x6a6a90,hp:80,spd:1.2,str:0.9,stl:1.0,desc:'Silent ninja, knife',model:'Ninja_Male',scale:0.96,weapon:'knife',acc:'none',hair:0x111111},
 {name:'Coral Voss',skin:0xf1c9a5,d:4,c:0x16a085,hp:95,spd:1.05,str:1.1,stl:0.5,desc:'Harbor fighter, trident',model:'Pirate_Female',scale:0.97,weapon:'trident',acc:'sash',accC:0x16a085,hair:0x8a2030},
 {name:'Ashen Pike',skin:0xc68642,d:6,c:0xe67e22,hp:100,spd:1.05,str:1.0,stl:0.6,desc:'Slinger from the dunes',model:'Casual_Male',scale:1.0,weapon:'sling',acc:'backpack',accC:0x8a6030,hair:0x3a2a1a},
 {name:'Hana Mist',skin:0xffdbac,d:8,c:0xc0392b,hp:88,spd:1.18,str:0.88,stl:0.75,desc:'Blade dancer',model:'Kimono_Male',scale:0.95,weapon:'sword',acc:'sash',accC:0xc0392b,hair:0x1a1a1a},
 {name:'Nyx Ember',skin:0x5c3a21,d:5,c:0x7f8c8d,hp:92,spd:1.1,str:0.95,stl:0.9,desc:'Witch of the woods, knife',model:'Witch',scale:0.94,weapon:'knife',acc:'cape',accC:0x3a1a4a,hair:0x111111}
];
let custom={name:'',palette:0,accOn:true};
const AI_MODELS=['Knight_Golden_Female','Viking_Male','Worker_Male','Cowboy_Female','Cowboy_Male','Ninja_Male','Pirate_Female','Casual_Male','Soldier_Female','Kimono_Male','Elf','Casual3_Female','Witch'];
const FIRST=['Ash','Briar','Cole','Dara','Ember','Fen','Garnet','Hollis','Ivy','Jory','Kit','Lumen','Marr','Nell','Orin','Pike','Quill','Rook','Sable','Tamsin','Ula','Vesper','Wynn','Yarrow'];
const DCOL=[0,0xd4af37,0x8a8f99,0x9b59b6,0x2e86c1,0x16a085,0xe67e22,0x4c8a3a,0xc0392b,0xe8d27a,0x7f8c8d,0xc96b2c,0x6a6a90];
let sel=0;

// ---------- models ----------
const MODELS={};
const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
const needed=[...new Set([...AI_MODELS,...CHARS.map(c=>c.model),'Wolf','Deer','Boar'])];
const loadP=Promise.all(needed.map(n=>new Promise((res,rej)=>loader.load('assets/models/'+n+'.glb',g=>{g.scene.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g.scene,['Wolf','Deer','Boar'].includes(n));g.h=b.max.y-b.min.y;MODELS[n]=g;res();},undefined,rej))));
const CLOTH=/Shirt|Pants|Jacket|Top|Scarf|Main|Clothes|Vest|Beige|DarkGreen|Light|Band|Belt/,HAIRM=/Hair/,SKINM=/^Skin$/;
const SKINS=[0xf1c9a5,0xe0ac69,0xc68642,0x8d5524,0x5c3a21,0xffdbac];
const accMats={};function accMat(c){return accMats[c]||(accMats[c]=new THREE.MeshStandardMaterial({color:c,roughness:.8}));}
function addAccessory(root,kind,c,h){if(kind==='none')return;const g=new THREE.Group(),m=accMat(c||0x553322);
 if(kind==='backpack'){const b=new THREE.Mesh(new THREE.BoxGeometry(.36,.42,.18),m);b.position.set(0,1.2,-.22);g.add(b);}
 if(kind==='quiver'){const q=new THREE.Mesh(new THREE.CylinderGeometry(.07,.06,.55,8),m);q.position.set(.12,1.25,-.2);q.rotation.z=.4;g.add(q);for(let i=0;i<3;i++){const a=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.25,4),accMat(0xdddddd));a.position.set(.2+i*.02,1.55,-.2);a.rotation.z=.4;g.add(a);}}
 if(kind==='bedroll'){const r=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.5,10),m);r.rotation.z=Math.PI/2;r.position.set(0,1.45,-.2);g.add(r);}
 if(kind==='cape'){const p=new THREE.Mesh(new THREE.PlaneGeometry(.55,.95),new THREE.MeshStandardMaterial({color:c,roughness:.7,side:THREE.DoubleSide}));p.position.set(0,1.0,-.2);p.rotation.x=.12;g.add(p);}
 if(kind==='sash'){const s=new THREE.Mesh(new THREE.TorusGeometry(.2,.03,5,12),m);s.position.set(0,1.0,0);s.rotation.x=Math.PI/2;s.scale.set(1,1.2,1);g.add(s);}
 g.scale.setScalar(h/1.8);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});root.add(g);}
// ---------- stylized / toon look (BOTW-inspired, original) ----------
const toonGrad=(()=>{const c=document.createElement('canvas');c.width=5;c.height=1;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,5,0);g.addColorStop(0,'#2a2a30');g.addColorStop(.33,'#5a5a62');g.addColorStop(.5,'#9a9aa2');g.addColorStop(.66,'#d0d0d6');g.addColorStop(1,'#ffffff');
 x.fillStyle=g;x.fillRect(0,0,5,1);const t=new THREE.CanvasTexture(c);t.minFilter=THREE.NearestFilter;t.magFilter=THREE.NearestFilter;return t;})();
function softenStd(m){if(!m||!m.isMeshStandardMaterial)return m;m.metalness=Math.min(m.metalness??0,.22);m.roughness=Math.min(Math.max(m.roughness??.55,.42),.85);m.envMapIntensity=Math.max(m.envMapIntensity??.3,.55);return m;}
function enrichStd(m){if(!m||!m.isMeshStandardMaterial)return m;softenStd(m);if(m.normalScale)m.normalScale.set(1.15,1.15);return m;}
function addCelRim(mat,str){if(!mat||str<=0)return mat;const key='cel'+str.toFixed(2)+(QL.toon?'T':'S');mat.onBeforeCompile=(shader)=>{
  shader.uniforms.uCelRim={value:str};
  const tag='vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
  if(shader.fragmentShader.includes(tag))shader.fragmentShader='uniform float uCelRim;\n'+shader.fragmentShader.replace(tag,
   tag+`\n float _cel=pow(1.0-max(dot(normal,normalize(vViewPosition)),0.0),2.5); outgoingLight=mix(outgoingLight,outgoingLight*0.28,_cel*uCelRim);`);
  else shader.fragmentShader='uniform float uCelRim;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
   `#include <opaque_fragment>\n {float _cel=1.0-max(dot(normalize(vNormal),normalize(vViewPosition)),0.0); gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*0.28,pow(clamp(_cel,0.,1.),2.4)*uCelRim);}`);};
 mat.needsUpdate=true;mat.customProgramCacheKey=()=>key;return mat;}
function stylizeCharMat(src){if(!src)return src;
 if(!QL.toon){// realistic: keep MeshStandard / convert toon leftovers to standard lighting
  if(src.isMeshToonMaterial){const m=new THREE.MeshStandardMaterial({color:src.color?src.color.clone():0xffffff,map:src.map||null,transparent:!!src.transparent,opacity:src.opacity??1,side:src.side??THREE.FrontSide,alphaTest:src.alphaTest||0,roughness:.58,metalness:.08,envMapIntensity:.65,fog:true,name:src.name,skinning:!!src.skinning,morphTargets:!!src.morphTargets});m.emissive=new THREE.Color(0);return m;}
  softenStd(src);src.envMapIntensity=Math.max(src.envMapIntensity??.4,.6);src.emissive=new THREE.Color(0);return src;}
 if(src.color)src.color.offsetHSL(0,.03,.015);
 const m=new THREE.MeshToonMaterial({color:src.color?src.color.clone():new THREE.Color(0xffffff),map:src.map||null,gradientMap:toonGrad,transparent:!!src.transparent,opacity:src.opacity??1,side:src.side??THREE.FrontSide,alphaTest:src.alphaTest||0,fog:true,name:src.name});
 if(src.skinning)m.skinning=true;if(src.morphTargets)m.morphTargets=true;
 addCelRim(m,QL.rim?.4:.25);m.emissive=new THREE.Color(0);return m;}
function makeFigure(o){ // o:{model,scale,cloth,skin,hair,acc,accC}
 const g=MODELS[o.model],root=new THREE.Group(),obj=SkeletonUtils.clone(g.scene);root.add(obj);
 const k=1.8/g.h*(o.scale||1);obj.scale.setScalar(k);const mats=[];
 obj.traverse(n=>{if(n.isMesh){n.castShadow=true;n.frustumCulled=false;let m=n.material.clone();
  if(o.cloth!==undefined&&CLOTH.test(m.name))m.color.lerp(new THREE.Color(o.cloth),.7);
  if(o.skin!==undefined&&SKINM.test(m.name))m.color.set(o.skin);
  if(o.hair!==undefined&&HAIRM.test(m.name))m.color.set(o.hair);
  m=stylizeCharMat(m);n.material=m;mats.push(m);}});
 addAccessory(root,o.acc||'none',o.accC,1.8*(o.scale||1));
 const mixer=new THREE.AnimationMixer(obj),acts={};
 const map={idle:'Idle',walk:'Walk',run:'Run',slash:'SwordSlash',punch:'Punch',death:'Death',hit:'RecieveHit'};
 for(const kk in map){const clip=THREE.AnimationClip.findByName(g.animations,map[kk]);if(!clip)continue;const a=mixer.clipAction(clip);acts[kk]=a;
  if(['slash','punch','death','hit'].includes(kk)){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;}else{a.play();a.setEffectiveWeight(kk==='idle'?1:0);}}
 root.userData={obj,mixer,acts,cur:'idle',mats,hand:obj.getObjectByName('FistR')||obj.getObjectByName('Fist.R'),head:obj.getObjectByName('Head'),acc:0,weap:null,oneShot:0,h:1.8*(o.scale||1)};
 return root;}
function setAnim(f,name,speed=1){const u=f.userData;if(u.oneShot>0)return;if(u.cur!==name){const from=u.acts[u.cur],to=u.acts[name];to.enabled=true;to.setEffectiveTimeScale(1);to.setEffectiveWeight(1);if(!to.isRunning())to.play();from.crossFadeTo(to,.25,true);u.cur=name;}u.acts[name].setEffectiveTimeScale(speed);}
function playOnce(f,name,dur){const u=f.userData,a=u.acts[name];if(!a)return;const from=u.acts[u.cur];a.reset();a.enabled=true;a.setEffectiveWeight(1);a.setEffectiveTimeScale(a.getClip().duration/dur);a.play();if(from&&from!==a)from.crossFadeTo(a,.1,false);u.cur=name;u.oneShot=dur;}
function endOneShot(f){const u=f.userData;if(u.oneShot>0||u.cur==='death')return;if(!['slash','punch','hit'].includes(u.cur))return;const a=u.acts[u.cur],to=u.acts.idle;to.enabled=true;to.setEffectiveWeight(1);to.setEffectiveTimeScale(1);to.play();a.crossFadeTo(to,.2,false);u.cur='idle';}

// ---------- weapon & item meshes ----------
const metal=new THREE.MeshStandardMaterial({color:0xc5ccd4,metalness:.32,roughness:.48,envMapIntensity:.45}),wood=new THREE.MeshStandardMaterial({color:0x7a5230,roughness:.88,metalness:.05}),leather=new THREE.MeshStandardMaterial({color:0x3b2416,roughness:.92,metalness:0});
function weaponMesh(t){const g=new THREE.Group();
 if(t==='knife'||t==='throwknife'||t==='spknife'){const b=new THREE.Mesh(new THREE.BoxGeometry(.04,.02,.32),t==='spknife'?new THREE.MeshStandardMaterial({color:0xe8eef8,metalness:.4,roughness:.35,envMapIntensity:.5}):metal);b.position.z=.22;const h=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.14,6),t==='spknife'?new THREE.MeshStandardMaterial({color:0xc9a227,roughness:.55,metalness:.25}):leather);h.rotation.x=Math.PI/2;g.add(b,h);if(t==='throwknife'){const b2=b.clone();b2.position.x=.06;b2.rotation.y=.3;g.add(b2);}}
 if(t==='spear'||t==='throwspear'){const s=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,2,6),wood);s.rotation.x=Math.PI/2;s.position.z=.4;const tip=new THREE.Mesh(new THREE.ConeGeometry(.05,.25,6),metal);tip.rotation.x=Math.PI/2;tip.position.z=1.5;g.add(s,tip);}
 if(t==='axe'){const s=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,.75,6),wood);s.rotation.x=Math.PI/2;s.position.z=.25;const hd=new THREE.Mesh(new THREE.BoxGeometry(.03,.2,.16),metal);hd.position.set(0,.09,.55);g.add(s,hd);}
 if(t==='sword'){const bl=new THREE.Mesh(new THREE.BoxGeometry(.04,.015,.7),metal);bl.position.z=.4;const gd=new THREE.Mesh(new THREE.BoxGeometry(.18,.03,.04),metal);gd.position.z=.08;const h=new THREE.Mesh(new THREE.CylinderGeometry(.03,.035,.16,8),leather);h.rotation.x=Math.PI/2;h.position.z=-.02;g.add(bl,gd,h);}
 if(t==='mace'){const s=new THREE.Mesh(new THREE.CylinderGeometry(.03,.035,.7,6),wood);s.rotation.x=Math.PI/2;s.position.z=.3;const hd=new THREE.Mesh(new THREE.DodecahedronGeometry(.12,0),metal);hd.position.z=.7;g.add(s,hd);}
 if(t==='trident'){const s=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,1.7,6),wood);s.rotation.x=Math.PI/2;s.position.z=.35;for(const ox of [-.08,0,.08]){const pr=new THREE.Mesh(new THREE.ConeGeometry(.035,.28,5),metal);pr.rotation.x=Math.PI/2;pr.position.set(ox,0,1.35);}const tips=[-.08,0,.08].map(ox=>{const pr=new THREE.Mesh(new THREE.ConeGeometry(.035,.28,5),metal);pr.rotation.x=Math.PI/2;pr.position.set(ox,0,1.35);return pr;});g.add(s,...tips);}
 if(t==='bow'){const limb=new THREE.Mesh(new THREE.TorusGeometry(.55,.025,6,16,Math.PI),wood);limb.rotation.y=Math.PI/2;limb.rotation.z=Math.PI/2;const str=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,1.05,4),new THREE.MeshBasicMaterial({color:0xddd}));str.rotation.x=Math.PI/2;g.add(limb,str);}
 if(t==='sling'){const p=new THREE.Mesh(new THREE.SphereGeometry(.05,6,5),leather);p.position.z=.2;const c1=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.45,4),leather);c1.rotation.x=Math.PI/2;c1.position.set(.05,0,.0);const c2=c1.clone();c2.position.x=-.05;g.add(p,c1,c2);}
 if(t==='shield'){const sh=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.06,12),wood);sh.rotation.x=Math.PI/2;const boss=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),metal);boss.position.z=.05;g.add(sh,boss);}
 g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}
const crateMat=new THREE.MeshStandardMaterial({color:0x8b6a3e,roughness:.85}),bushMat=new THREE.MeshStandardMaterial({color:0x2f5f28,roughness:.85,flatShading:!!QL.toon,envMapIntensity:QL.toon?.2:.45}),berryMat=new THREE.MeshStandardMaterial({color:0xb5123f,roughness:.3}),bottleMat=new THREE.MeshStandardMaterial({color:0x7fc8ff,roughness:.05,metalness:.1,transparent:true,opacity:.75});
const WEAPONS={
 fists:{n:'Fists',dmg:8,rng:1.9,cd:.45,melee:1},
 knife:{n:'Knife',dmg:18,rng:2.2,cd:.4,melee:1},
 sword:{n:'Sword',dmg:26,rng:2.5,cd:.55,melee:1},
 spear:{n:'Spear',dmg:28,rng:3.3,cd:.75,melee:1},
 axe:{n:'Axe',dmg:34,rng:2.4,cd:.9,melee:1},
 mace:{n:'Mace',dmg:32,rng:2.3,cd:.85,melee:1},
 trident:{n:'Trident',dmg:30,rng:3.5,cd:.8,melee:1},
 bow:{n:'Bow',dmg:22,rng:28,cd:.7,ranged:1,ammo:'arrow',ammoN:8,speed:42,noise:8},
 sling:{n:'Sling',dmg:14,rng:18,cd:.55,ranged:1,ammo:'stone',ammoN:12,speed:32,noise:5},
 throwknife:{n:'Throwing knives',dmg:16,rng:14,cd:.45,ranged:1,thrown:1,ammoN:5,speed:28,noise:6,fallback:'knife'},
 throwspear:{n:'Javelin',dmg:30,rng:16,cd:.9,ranged:1,thrown:1,ammoN:3,speed:30,noise:10,fallback:'spear'},
 shield:{n:'Shield',dmg:10,rng:1.8,cd:.6,melee:1,block:1},
 spknife:{n:'Sponsor knife',dmg:24,rng:2.3,cd:.35,melee:1}
};
const WI=Object.keys(WEAPONS);
function itemMesh(t){const g=new THREE.Group();
 if(t in WEAPONS){const w=weaponMesh(t);w.position.y=.06;g.add(w);return g;}
 if(t==='food'){const c=new THREE.Mesh(new THREE.BoxGeometry(.6,.4,.45),crateMat);c.position.y=.2;c.castShadow=true;g.add(c);}
 if(t==='water'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.4,10),bottleMat);c.position.y=.2;const cap=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.06,8),leather);cap.position.y=.43;g.add(c,cap);}
 if(t==='berries'){const b=new THREE.Mesh(new THREE.IcosahedronGeometry(.55,1),bushMat);b.position.y=.4;b.scale.y=.8;b.castShadow=true;g.add(b);const bg=new THREE.SphereGeometry(.06,6,4);for(let i=0;i<9;i++){const s=new THREE.Mesh(bg,berryMat);const a=rnd(0,6.28),e=rnd(-.2,.9);s.position.set(Math.cos(a)*.5*Math.cos(e),.4+Math.sin(e)*.42,Math.sin(a)*.5*Math.cos(e));g.add(s);}}
  if(t==='sticks'){for(let i=0;i<3;i++){const st=new THREE.Mesh(new THREE.CylinderGeometry(.03,.04,.9,5),logMat);st.rotation.z=Math.PI/2;st.rotation.y=i*.7;st.position.y=.05+i*.04;st.castShadow=true;g.add(st);}}
  if(t==='meat'){const mm=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),meatMat);mm.scale.set(1.3,.6,1);mm.position.y=.13;mm.castShadow=true;const bone=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.5,6),boneMat);bone.rotation.z=Math.PI/2;bone.position.y=.14;g.add(mm,bone);}
 if(t==='medicine'){const box=new THREE.Mesh(new THREE.BoxGeometry(.28,.18,.2),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5}));box.position.y=.12;const cross=new THREE.Mesh(new THREE.BoxGeometry(.12,.04,.04),new THREE.MeshStandardMaterial({color:0xcc2222}));cross.position.y=.22;g.add(box,cross);}
 if(t==='bandage'){const r=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.22,8),new THREE.MeshStandardMaterial({color:0xf5f0e6,roughness:.8}));r.rotation.z=Math.PI/2;r.position.y=.1;g.add(r);}
 if(t==='ammo_arrow'){for(let i=0;i<3;i++){const a=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.45,4),wood);a.rotation.x=Math.PI/2;a.position.set(i*.04,.12,0);g.add(a);}}
 if(t==='ammo_stone'){for(let i=0;i<4;i++){const s=new THREE.Mesh(new THREE.SphereGeometry(.05,5,4),new THREE.MeshStandardMaterial({color:0x888}));s.position.set((i%2)*.08,.08+(i>1)*.06,(i>>1)*.08);g.add(s);}}
 if(t==='cloak'){const c=new THREE.Mesh(new THREE.BoxGeometry(.5,.55,.12),new THREE.MeshStandardMaterial({color:0x3a4a6a,roughness:.9}));c.position.y=.3;g.add(c);}
 if(t==='flask'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,.35,10),new THREE.MeshStandardMaterial({color:0x4a7a9a,metalness:.4,roughness:.3}));c.position.y=.2;g.add(c);}
 if(t==='hide'){const h=new THREE.Mesh(new THREE.BoxGeometry(.5,.04,.38),new THREE.MeshStandardMaterial({color:0x7a5532,roughness:.95}));h.position.y=.04;h.rotation.y=.4;g.add(h);}
 if(t==='scrap'){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(.16,0),new THREE.MeshStandardMaterial({color:0x8a9098,metalness:.65,roughness:.4}));m.position.y=.12;m.castShadow=true;g.add(m);}
 if(t==='charcoal'){for(let i=0;i<3;i++){const c=new THREE.Mesh(new THREE.BoxGeometry(.1,.08,.14),new THREE.MeshStandardMaterial({color:0x222}));c.position.set((i-1)*.08,.06,i*.02);g.add(c);}}
 if(t==='log'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.75,8),new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.95}));c.rotation.z=Math.PI/2;c.position.y=.1;c.castShadow=true;g.add(c);}
 if(t==='fiber'){for(let k=0;k<5;k++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.5,4),new THREE.MeshStandardMaterial({color:0x9aa65a,roughness:.9}));b.rotation.z=Math.PI/2;b.rotation.y=k*.25;b.position.set(0,.03+k*.012,0);g.add(b);}}
 if(t==='cloth'){const c=new THREE.Mesh(new THREE.BoxGeometry(.4,.05,.32),new THREE.MeshStandardMaterial({color:0xd8d0b8,roughness:.95}));c.position.y=.03;g.add(c);}
 if(t==='rope'){const c=new THREE.Mesh(new THREE.TorusGeometry(.16,.035,6,14),new THREE.MeshStandardMaterial({color:0xb08a52,roughness:.95}));c.rotation.x=Math.PI/2;c.position.y=.04;g.add(c);}
 if(t==='jerky'){const c=new THREE.Mesh(new THREE.BoxGeometry(.3,.04,.12),new THREE.MeshStandardMaterial({color:0x5a2a18,roughness:.8}));c.position.y=.03;g.add(c);}
 if(t==='resin'){const c=new THREE.Mesh(new THREE.SphereGeometry(.12,6,5),new THREE.MeshStandardMaterial({color:0xc45a12,roughness:.45,metalness:.1}));c.position.y=.1;g.add(c);}
 return g;}
const meatMat=new THREE.MeshStandardMaterial({color:0xa8323a,roughness:.55}),boneMat=new THREE.MeshStandardMaterial({color:0xeee6d0,roughness:.6});

// ---------- select screen: thumbnails + rotating preview ----------
const pc=$('preview'),pr=new THREE.WebGLRenderer({canvas:pc,antialias:true,alpha:true,preserveDrawingBuffer:true});pr.toneMapping=THREE.ACESFilmicToneMapping;pr.toneMappingExposure=1.5;
const ps=new THREE.Scene(),pcam=new THREE.PerspectiveCamera(30,1,.1,50);pcam.position.set(0,1.2,4.8);pcam.lookAt(0,.95,0);
ps.add(new THREE.HemisphereLight(0xffffff,0x554433,1.6));const pd=new THREE.DirectionalLight(0xfff0dd,2.2);pd.position.set(2,4,3);ps.add(pd);const pd2=new THREE.DirectionalLight(0x88aaff,1);pd2.position.set(-3,2,-2);ps.add(pd2);
let pfig=null;const pclock=new THREE.Clock(),thumbs=[];
function charFig(c){const f=makeFigure(charLook(c));giveWeaponMesh(f,c.weapon);return f;}
function setPreview(){if(!MODELS[CHARS[0].model])return;if(pfig)ps.remove(pfig);pfig=charFig(CHARS[sel]);ps.add(pfig);sleeveMat.color.setHex((PALETTES[custom.palette]||PALETTES[0]).c);}
function makeThumbs(){pr.setSize(160,180,false);pcam.aspect=160/180;pcam.position.set(0,1.05,3.3);pcam.lookAt(0,.95,0);pcam.updateProjectionMatrix();
 CHARS.forEach((c,i)=>{const f=charFig(c);f.rotation.y=.5;ps.add(f);f.userData.mixer.update(.4);pr.render(ps,pcam);thumbs[i]=pc.toDataURL('image/png');ps.remove(f);});pcam.position.set(0,1.2,4.8);pcam.lookAt(0,.95,0);renderChars();}
function renderChars(){
 $('chars').innerHTML=CHARS.map((c,i)=>`<div class="ch ${i==sel?'sel':''}" data-i="${i}">${thumbs[i]?`<img src="${thumbs[i]}" alt="">`:''}<b style="color:#${c.c.toString(16).padStart(6,'0')}">${c.name}</b>D${c.d} · ${WEAPONS[c.weapon]?WEAPONS[c.weapon].n:''}<div style="opacity:.75;font-size:10px">${c.desc}</div>
 ${[['HP',c.hp/140,'#e33'],['SPD',c.spd/1.25,'#3c9'],['STR',c.str/1.4,'#e93'],['STL',c.stl,'#99f']].map(s=>`<div style="display:flex;gap:4px;align-items:center;font-size:10px"><span style="width:26px">${s[0]}</span><div class="bar" style="flex:1"><i style="width:${s[1]*100}%;background:${s[2]}"></i></div></div>`).join('')}</div>`).join('');
 document.querySelectorAll('.ch').forEach(e=>e.onclick=()=>{sel=+e.dataset.i;if(!$('cName').value)custom.name='';renderChars();setPreview();});}
function renderPals(){const row=$('palRow');if(!row)return;row.innerHTML=PALETTES.map((p,i)=>`<button type="button" data-p="${i}" style="width:28px;height:28px;border-radius:50%;border:2px solid ${i===custom.palette?'#f5b942':'#666'};background:#${p.c.toString(16).padStart(6,'0')};margin:0 3px;cursor:pointer" title="${p.n}"></button>`).join('');
 row.querySelectorAll('button').forEach(b=>b.onclick=()=>{custom.palette=+b.dataset.p;renderPals();setPreview();makeThumbs();});}
function wireCustomize(){const n=$('cName'),a=$('cAcc');if(!n)return;
 n.oninput=()=>{custom.name=n.value;};
 if(a)a.onchange=()=>{custom.accOn=a.checked;setPreview();makeThumbs();};
 renderPals();}
renderChars();wireCustomize();
function previewLoop(){requestAnimationFrame(previewLoop);const onLife=$('lifeCustom')&&!$('lifeCustom').classList.contains('hidden');if(($('select').classList.contains('hidden')&&!onLife)||!pfig)return;const w=pc.clientWidth,h=pc.clientHeight;if(pc.width!==w||pc.height!==h){pr.setSize(w,h,false);pcam.aspect=w/h;pcam.updateProjectionMatrix();}const dt=pclock.getDelta();pfig.rotation.y+=dt*.7;pfig.userData.mixer.update(dt);pr.render(ps,pcam);}previewLoop();

// ---------- audio ----------
let ac=null;const SFX_VOL=isTouch?.55:.7;
function audio(){if(!ac)try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}if(ac&&ac.state==='suspended')ac.resume();return ac;}
function tone(f,dur,type='sine',vol=.3,slide=0){if(!audio())return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),ac.currentTime+dur);g.gain.setValueAtTime(vol*SFX_VOL,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+dur+.02);}
function noiseBuf(sec=.12){if(!audio())return null;const n=Math.max(1,(ac.sampleRate*sec)|0),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);return b;}
function playNoise(dur,vol,bpFreq,bpQ=1.2){if(!audio())return;const src=ac.createBufferSource();src.buffer=noiseBuf(Math.min(.35,dur+.05));const g=ac.createGain(),f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=bpFreq;f.Q.value=bpQ;g.gain.setValueAtTime(vol*SFX_VOL,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);src.connect(f).connect(g).connect(ac.destination);src.start();src.stop(ac.currentTime+dur+.02);}
function sfxWhoosh(hi=900,lo=180,dur=.12,vol=.14){tone(hi,dur,'triangle',vol,lo);playNoise(dur*.9,vol*.55,hi*.6,0.8);}
function sfxThud(f=90,dur=.14,vol=.2){tone(f,dur,'sine',vol,f*.4);playNoise(dur*.7,vol*.45,120,0.6);}
function sfxClang(f=520,dur=.1,vol=.16){tone(f,dur,'square',vol*.7,f*1.6);tone(f*1.5,dur*.8,'triangle',vol*.5,f*.8);playNoise(dur*.5,vol*.3,1800,1.4);}
function sfxSteelSwipe(dur=.09,vol=.13){sfxWhoosh(1400,400,dur,vol);playNoise(dur,vol*.4,2200,1.8);}
function attackSfx(weapon,kind){// kind: swing|hit|block|whiff
 if(simMode||!audio())return;const w=weapon||'fists',k=kind||'swing';
 if(k==='block'){sfxClang(380,.12,.18);return;}
 if(w==='fists'){if(k==='hit')sfxThud(110,.16,.22);else if(k==='whiff')sfxWhoosh(280,90,.1,.08);else sfxWhoosh(220,80,.08,.1);return;}
 if(w==='knife'||w==='throwknife'||w==='spknife'){if(k==='hit'){sfxSteelSwipe(.07,.12);sfxThud(160,.08,.1);}else if(k==='whiff')sfxSteelSwipe(.08,.09);else sfxSteelSwipe(.09,.12);return;}
 if(w==='sword'){if(k==='hit'){sfxWhoosh(700,200,.14,.16);sfxClang(640,.11,.18);}else if(k==='whiff')sfxWhoosh(650,180,.13,.12);else sfxWhoosh(780,220,.14,.15);return;}
 if(w==='spear'||w==='throwspear'||w==='trident'){if(k==='hit'){sfxWhoosh(500,140,.11,.14);if(w==='trident')sfxClang(480,.08,.12);else sfxThud(130,.1,.12);}else if(k==='whiff')sfxWhoosh(480,120,.12,.1);else sfxWhoosh(560,150,.12,.13);return;}
 if(w==='axe'){if(k==='hit'){sfxWhoosh(420,100,.16,.17);sfxThud(80,.18,.24);}else if(k==='whiff')sfxWhoosh(400,90,.14,.12);else sfxWhoosh(450,100,.15,.15);return;}
 if(w==='mace'){if(k==='hit')sfxThud(70,.2,.26);else if(k==='whiff')sfxWhoosh(300,70,.12,.1);else sfxWhoosh(320,80,.11,.12);return;}
 if(w==='bow'){if(k==='swing'||k==='whiff'){tone(220,.04,'triangle',.08,90);sfxWhoosh(1100,500,.16,.11);}else if(k==='hit'){sfxThud(150,.08,.1);playNoise(.06,.08,800,1);}return;}
 if(w==='sling'){if(k==='swing'||k==='whiff'){playNoise(.1,.1,400,0.7);sfxWhoosh(600,200,.12,.1);}else if(k==='hit')sfxThud(140,.1,.14);return;}
 if(w==='shield'){if(k==='hit'||k==='swing'){sfxThud(100,.12,.16);sfxClang(300,.08,.1);}else sfxWhoosh(250,80,.1,.08);return;}
 if(k==='hit')sfxThud(120,.12,.16);else sfxWhoosh(500,150,.1,.1);}
function hitAnimalSfx(){if(!simMode)sfxThud(150,.1,.12);}
function cannon(){if(!ac)return;tone(90,1.2,'sine',.8,30);const n=ac.createBufferSource(),b=ac.createBuffer(1,ac.sampleRate*.6,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);n.buffer=b;const g=ac.createGain();g.gain.value=.5;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=400;n.connect(f).connect(g).connect(ac.destination);n.start();}
// Capitol-style night anthem (original procedural WebAudio — not any copyrighted soundtrack)
let wasNight=false,anthemOn=false,anthemNodes=[],reelTimer=null,reelIdx=0,pendingReel=[],activeReel=[],reelHideT=null;
function stopAnthem(){for(const n of anthemNodes){try{n.stop?.();n.disconnect?.();}catch(e){}}anthemNodes=[];anthemOn=false;/* keep strip if flashing fallen */if(!reelHideT)hideDeathReel();}
function hideDeathReel(){clearTimeout(reelTimer);reelTimer=null;clearTimeout(reelHideT);reelHideT=null;activeReel=[];const el=$('nightReel');if(el){el.classList.remove('on');setTimeout(()=>{if(!anthemOn)el.classList.add('hidden');},700);}}
function showReelStrip(){const el=$('nightReel');if(!el||simMode)return;el.classList.remove('hidden');requestAnimationFrame(()=>el.classList.add('on'));}
function paintReelEntry(d){if(!d){$('reelName').textContent='No fallen yet';$('reelDist').textContent='';$('reelZone').textContent='The arena waits';return;}
 $('reelName').textContent=d.name;$('reelDist').textContent=`District ${d.d}`;$('reelZone').textContent=d.zone||'';}
function showDeathReel(){const el=$('nightReel');if(!el||simMode)return;
 activeReel=pendingReel.splice(0,pendingReel.length);showReelStrip();
 reelIdx=0;clearTimeout(reelTimer);clearTimeout(reelHideT);reelHideT=null;
 const tick=()=>{if(!activeReel.length)paintReelEntry(null);else paintReelEntry(activeReel[reelIdx%activeReel.length]),reelIdx++;
  reelTimer=setTimeout(tick,activeReel.length?2200:4000);};
 tick();setTimeout(()=>{hideDeathReel();},Math.max(22000,activeReel.length*2200+4000));}
function queueFallen(rec){pendingReel.push(rec);if(anthemOn){activeReel.push(rec);showReelStrip();paintReelEntry(rec);}
 else if(isNight()&&!anthemOn){ // brief name-only strip, no daytime banner
  activeReel=[rec];showReelStrip();paintReelEntry(rec);
  clearTimeout(reelHideT);reelHideT=setTimeout(()=>{hideDeathReel();},4500);}}
function bumpFallen(name,d,zone){queueFallen({t:Math.round(time),name,d,zone:zone||''});}
function note(freq,t0,dur,type,vol,filt){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();
 o.type=type||'sawtooth';o.frequency.value=freq;f.type='lowpass';f.frequency.value=filt||1800;f.Q.value=0.7;
 g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol,t0+.08);g.gain.exponentialRampToValueAtTime(vol*.55,t0+dur*.55);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
 o.connect(f);f.connect(g);g.connect(ac.destination);o.start(t0);o.stop(t0+dur+.05);anthemNodes.push(o,g,f);}
function pad(freqs,t0,dur,vol){for(const fq of freqs){note(fq,t0,dur,'sine',vol*.45,900);note(fq*1.002,t0,dur,'triangle',vol*.25,700);}}
function playAnthem(fromNet){if(simMode)return;if(anthemOn)return;audio();anthemOn=true;showDeathReel();
 if(!ac){setTimeout(()=>{anthemOn=false;},22000);if(NET.role==='host'&&!fromNet)try{netBroadcast({t:'anthem'});}catch(e){}return;}
 try{if(ac.state==='suspended')ac.resume();}catch(e){}
 const t0=ac.currentTime+.05;
 // Solemn D-minor Capitol march (original): brass fanfare + choir pad, ~22s
 const bpm=72,beat=60/bpm;
 const mel=[ // [degree semitone from D3, beats, vol]
  [0,2,.14],[2,1,.12],[3,1,.12],[5,2,.15],[3,1,.11],[2,1,.11],[0,2,.14],
  [7,2,.13],[5,1,.12],[3,1,.12],[5,2,.14],[7,1,.11],[8,1,.11],[7,2,.13],
  [5,2,.14],[3,1,.12],[2,1,.12],[0,2,.15],[2,1,.11],[-2,1,.11],[0,3,.16],
  [12,2,.12],[10,1,.11],[8,1,.11],[7,2,.13],[5,1,.1],[3,1,.1],[0,4,.15]
 ];
 const D3=146.83;
 pad([D3,D3*1.2,D3*1.5],t0,beat*8,.07);
 pad([D3*.75,D3,D3*1.5],t0+beat*8,beat*8,.08);
 pad([D3,D3*1.189,D3*1.498],t0+beat*16,beat*10,.09);
 let t=t0+beat*.5;for(const [semi,beats,vol] of mel){const f=D3*Math.pow(2,semi/12);
  note(f,t,beat*beats*.92,'sawtooth',vol,1400);note(f*.5,t,beat*beats*.92,'triangle',vol*.55,900); // brass octave
  if(beats>=2)note(f*1.5,t+beat*.15,beat*(beats-.2)*.8,'triangle',vol*.22,1100); // soft fifth
  t+=beat*beats;}
 // closing choir swell
 pad([D3,D3*1.2,D3*1.5,D3*2],t0+beat*26,beat*6,.1);
 setTimeout(()=>{anthemOn=false;anthemNodes=[];},24000);
 if(NET.role==='host'&&!fromNet)try{netBroadcast({t:'anthem'});}catch(e){}}
function nightCycle(){const n=isNight();if(n&&!wasNight&&running&&!simMode)playAnthem();wasNight=n;}

// ---------- renderer / scene ----------
let R=220,WL=-.6,arenaId='wilds',arena=null,thirstK=1,coldK=0,hazT=0,hazActive=false;
let LAKE={x:95,z:70,r:30},POND={x:-120,z:-40,r:15},SPRING={x:14,z:17,r:5};
let RIVERS=[{a:[95,70],b:[205,120],w:3.2},{a:[-112,-32],b:[-35,38],w:2.2}];
let CORN={x:0,z:0},RUINS={x:115,z:-75},CAVE={x:-60,z:-170},CACHES=[],ARENA_SEED=20261015;
const ARENAS=[
 {id:'wilds',name:'The Wilds',blurb:'Forest, meadow, highlands & lake — the classic Games.',diff:'Classic',tag:'🌲',
  R:220,WL:-.6,seed:20261015,thirstK:1,coldK:0,muttMul:1,sky:{turb:3.8,ray:2.4,mie:.0035},
  day:0x9ec9e8,dusk:0xe8a068,night:0x0c1428,fogFar:1.05,hemi:0xd6f0ff,hemiG:0x5a8a38,sunC:0xffe8c0,
  wall:0x7ad4ff,water:0x1a5a6e,waterS:0x2a7a8e,treeMul:1,rockMul:1,grassMul:1.15,berryMul:1,waterItems:1,
  animals:{rabbit:10,deer:6,boar:4,wolf:6,bear:1},animalTint:null,
  LAKE:{x:95,z:70,r:30},POND:{x:-120,z:-40,r:15},SPRING:{x:14,z:17,r:5},
  RIVERS:[{a:[95,70],b:[205,120],w:3.2},{a:[-112,-32],b:[-35,38],w:2.2}],
  RUINS:{x:115,z:-75},CAVE:{x:-60,z:-170},
  CACHES:[[-150,20],[0,165],[40,-175],[115,-75],[60,115],[-135,-70],[165,-20],[-60,120]]},
 {id:'desert',name:'Desert Wastes',blurb:'Dunes, rock mesas & scarce oases. Sandstorms punish the unsheltered.',diff:'Hard',tag:'🏜️',
  R:220,WL:-1.2,seed:20261016,thirstK:1.45,coldK:0,muttMul:1,sky:{turb:7,ray:1.35,mie:.012},
  day:0xf0d090,dusk:0xe07840,night:0x1a1020,fogFar:.9,hemi:0xffe8b8,hemiG:0xa07840,sunC:0xffe8b0,
  wall:0xf0c070,water:0x2a7a8a,waterS:0x3a88a0,treeMul:.12,rockMul:1.6,grassMul:.08,berryMul:.25,waterItems:.45,
  animals:{rabbit:4,deer:2,boar:2,wolf:3,bear:0},animalTint:null,
  LAKE:{x:110,z:90,r:14},POND:{x:-90,z:-50,r:8},SPRING:{x:18,z:14,r:4},
  RIVERS:[],RUINS:{x:140,z:-40},CAVE:{x:-80,z:-160},
  CACHES:[[-140,40],[20,150],[-30,-160],[140,-40],[70,90],[-100,-80],[160,10],[-50,130],[0,-100]]},
 {id:'tundra',name:'Frozen Tundra',blurb:'Snow, ice & blizzards. Stay near fire or the cold will kill you.',diff:'Hard',tag:'❄️',
  R:210,WL:-.4,seed:20261017,thirstK:.85,coldK:1,muttMul:.8,sky:{turb:2.2,ray:1.6,mie:.0018},
  day:0xc8dcfa,dusk:0xb0a8d0,night:0x08101c,fogFar:.95,hemi:0xe0f0ff,hemiG:0x7a8a9a,sunC:0xf0f6ff,
  wall:0xb0d8ff,water:0x9abfd8,waterS:0xa8cce0,treeMul:.45,rockMul:1.1,grassMul:.15,berryMul:.35,waterItems:.7,
  animals:{rabbit:8,deer:5,boar:0,wolf:7,bear:1},animalTint:'arctic',
  LAKE:{x:80,z:60,r:34},POND:{x:-100,z:-30,r:12},SPRING:{x:12,z:16,r:4},
  RIVERS:[{a:[80,60],b:[180,40],w:2.4}],RUINS:{x:100,z:-90},CAVE:{x:-50,z:-155},
  CACHES:[[-130,30],[10,150],[50,-150],[100,-90],[40,100],[-120,-60],[150,-10],[-40,110]]},
 {id:'urban',name:'Urban Ruins',blurb:'Shattered city blocks, alleys & rooftops. Close-quarters and dark nights.',diff:'Brutal',tag:'🏙️',
  R:175,WL:-.8,seed:20261018,thirstK:1.05,coldK:0,muttMul:2.2,sky:{turb:5.5,ray:1.5,mie:.007},
  day:0xa8b8c8,dusk:0xa07050,night:0x080a12,fogFar:.8,hemi:0xc8d0d8,hemiG:0x4a4a48,sunC:0xe8e0d0,
  wall:0x98a8b8,water:0x1a4a5c,waterS:0x2a5a6e,treeMul:.18,rockMul:.5,grassMul:.25,berryMul:.4,waterItems:1.1,
  animals:{rabbit:3,deer:1,boar:2,wolf:4,bear:0},animalTint:null,
  LAKE:{x:0,z:55,r:12},POND:{x:-70,z:-40,r:7},SPRING:{x:8,z:10,r:3.5},
  RIVERS:[],RUINS:{x:0,z:0},CAVE:{x:-90,z:-100},
  CACHES:[[-90,20],[40,100],[-40,-90],[70,-50],[90,40],[-100,-60],[60,70],[-60,80],[20,-70],[-20,40],[80,-20],[-80,-20]]}
];
arena=ARENAS[0];let hPhase=0,hScale=1,stormJitter=0,hazIntensity=1,worldBuilt=false;
let ground=null,dirtRing=null,water=null,simpleWaterMat=null,wall=null,zoneMesh=null,cornMesh=null,worldExtras=[];
let obstacles=[],SHORE=[],chunks=[],TL=[],PL=[],LL=[],RL=[];
const GC=8,grid=new Map(),CH=100;
const M4=new THREE.Matrix4(),QQ=new THREE.Quaternion(),S3=new THREE.Vector3(),P3=new THREE.Vector3(),E=new THREE.Euler(),col=new THREE.Color();

const renderer=new THREE.WebGLRenderer({antialias:QL.aa,powerPreference:'high-performance'});
let pixelRatio=Math.min(devicePixelRatio,QL.pr);renderer.setPixelRatio(pixelRatio);renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=QL.toon?1.05:1.18;renderer.outputColorSpace=THREE.SRGBColorSpace;
if(QL.shadow){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;}
document.body.prepend(renderer.domElement);renderer.domElement.style.display='none';
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,1500);scene.add(camera);
scene.fog=new THREE.Fog(QL.toon?0x9ec9e8:0xb7c9d4,QL.toon?42:55,QL.fog);
const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),QL.toon?.04:.02).texture;
const hemi=new THREE.HemisphereLight(QL.toon?0xd6f0ff:0xcfe4ff,QL.toon?0x5a8a38:0x4a6a3a,QL.toon?.72:.95),sun=new THREE.DirectionalLight(QL.toon?0xffe8c0:0xfff2dd,QL.toon?2.1:2.55);scene.add(hemi,sun,sun.target);
const rimLight=new THREE.DirectionalLight(0xa8d8ff,QL.rim?.4:QL.toon?0:.22);scene.add(rimLight,rimLight.target);
const fillLight=new THREE.AmbientLight(0xfff0e0,QL.toon?(QL.rim?.18:.08):.22);scene.add(fillLight);
if(QL.shadow){sun.castShadow=true;sun.shadow.mapSize.set(QL.shadow,QL.shadow);const c=sun.shadow.camera;c.left=c.bottom=-38;c.right=c.top=38;c.near=1;c.far=220;sun.shadow.bias=-.0005;sun.shadow.normalBias=.04;}
const sky=new Sky();sky.scale.setScalar(1400);scene.add(sky);const su=sky.material.uniforms;su.turbidity.value=3.8;su.rayleigh.value=2.4;su.mieCoefficient.value=.0035;su.mieDirectionalG.value=.75;
let composer=null,outlinePass=null,gradePass=null;
const GradeShader={uniforms:{tDiffuse:{value:null},warm:{value:QL.toon?.12:.04},cool:{value:QL.toon?.08:.03},sat:{value:QL.toon?1.08:1.02}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float warm,cool,sat;varying vec2 vUv;
  void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 g=vec3(dot(c.rgb,vec3(.299,.587,.114)));c.rgb=mix(g,c.rgb,sat);
  c.r+=warm*.08;c.b+=cool*.06;c.g+=warm*.03;gl_FragColor=c;}`};
{const wantFX=QL.bloom||QL.outline;if(wantFX&&!isTouch){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
 if(QL.outline){outlinePass=new OutlinePass(new THREE.Vector2(innerWidth,innerHeight),scene,camera);outlinePass.edgeStrength=2.2;outlinePass.edgeGlow=.35;outlinePass.edgeThickness=1.2;outlinePass.pulsePeriod=0;outlinePass.visibleEdgeColor.setHex(0x2a2218);outlinePass.hiddenEdgeColor.setHex(0x1a1510);composer.addPass(outlinePass);}
 if(QL.bloom)composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),QL.toon?.32:.18,.5,.92));
 gradePass=new ShaderPass(GradeShader);composer.addPass(gradePass);composer.addPass(new OutputPass());}
 else if(QL.bloom&&isTouch){/* phones: skip heavy FX */}
}
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);composer&&composer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
const tl=new THREE.TextureLoader();
function tex(n,rep,srgb){const t=tl.load('assets/tex/'+n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=isTouch?2:8;return t;}

// ---------- terrain & zones ----------
const _realRandom=Math.random;
function segDist(x,z,a,b){const abx=b[0]-a[0],abz=b[1]-a[1];const t=Math.min(1,Math.max(0,((x-a[0])*abx+(z-a[1])*abz)/(abx*abx+abz*abz)));return Math.hypot(x-(a[0]+abx*t),z-(a[1]+abz*t));}
function zoneW(x,z){
 if(arenaId==='desert'){const dune=sstep(30,80,Math.hypot(x*.7+40,z*.9-20));return{forest:0,meadow:dune*.4,high:sstep(-80,-140,z)*.7+sstep(120,170,Math.hypot(x-140,z+40))*.8,ruins:1-sstep(10,22,Math.hypot(x-RUINS.x,z-RUINS.z)),dune};}
 if(arenaId==='tundra'){return{forest:sstep(-40,-100,x)*(1-sstep(-80,-130,z))*.7,meadow:sstep(60,100,z)*.5,high:sstep(-90,-140,z),ruins:1-sstep(12,22,Math.hypot(x-RUINS.x,z-RUINS.z)),ice:sstep(LAKE.r+6,LAKE.r-2,Math.hypot(x-LAKE.x,z-LAKE.z))};}
 if(arenaId==='urban'){const bx=Math.floor((x+R)/28),bz=Math.floor((z+R)/28);const block=((bx*17+bz*31)&3);return{forest:0,meadow:block===0?.2:0,high:0,ruins:block?0.85:0.3,street:((Math.abs(x)%28)<5||(Math.abs(z)%28)<5)?1:0};}
 return{forest:sstep(-70,-110,x)*(1-sstep(-120,-150,z)),meadow:sstep(80,115,z)*(1-sstep(110,150,Math.abs(x))),high:sstep(-100,-145,z),ruins:1-sstep(14,26,Math.hypot(x-RUINS.x,z-RUINS.z))};}
function zoneName(x,z){if(lifeMode&&!lifeArena){if(lifeScene==='train')return LIFE&&LIFE.phase==='tour'?'Victory Tour train':'Train car';if(lifeScene==='training'){const st=STATIONS.find(s=>Math.hypot(s.x-x,s.z-z)<7);return st?st.ic+' '+st.n:'Training Center';}const s=LIFE&&LIFE.spots&&lifeSpotNear({x,z},10);if(s)return s.title;if(z<-22)return 'The woods';return 'District '+(LIFE?LIFE.d:'?')+' square';}const r=Math.hypot(x,z);if(r<22)return 'Cornucopia';
 if(arenaId==='desert'){if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+6)return 'Oasis';if(Math.hypot(x-POND.x,z-POND.z)<POND.r+5)return 'Wellspring';if(Math.hypot(x-SPRING.x,z-SPRING.z)<8)return 'Well';const w=zoneW(x,z);if(w.ruins>.5)return 'Sand Ruins';if(w.high>.5)return 'Rock Mesa';if(w.dune>.5)return 'Dune Sea';return 'Wastes';}
 if(arenaId==='tundra'){if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+6)return 'Frozen Lake';if(Math.hypot(x-POND.x,z-POND.z)<POND.r+5)return 'Ice Pond';const w=zoneW(x,z);if(w.ruins>.5)return 'Frozen Ruins';if(Math.hypot(x-CAVE.x,z-CAVE.z)<25)return 'Ice Caves';if(w.high>.5)return 'Glacial Ridge';if(w.forest>.4)return 'Sparse Pines';return 'Snowfield';}
 if(arenaId==='urban'){if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+5)return 'Fountain Plaza';const w=zoneW(x,z);if(w.street>.5)return 'Alley';if(w.ruins>.5)return 'Ruined Block';return 'Rubble';}
 if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+8)return 'Lake';if(Math.hypot(x-POND.x,z-POND.z)<POND.r+8)return 'Pond';
 const w=zoneW(x,z);if(w.ruins>.5)return 'Old Ruins';if(Math.hypot(x-CAVE.x,z-CAVE.z)<25)return 'Rock Caves';if(w.high>.5)return 'Rocky Highlands';if(w.forest>.5)return 'Dense Forest';if(w.meadow>.5)return 'Open Meadow';return 'Woodland';}
let FLAT=0,FLAT_BL=26,FLATY=.3,lastFlat=0;
function H(x,z){const h0=H0(x,z);if(!FLAT)return h0;const r=Math.hypot(x,z);if(r<FLAT)return FLATY;if(r>FLAT+FLAT_BL)return h0;const k=sstep(FLAT,FLAT+FLAT_BL,r);return FLATY*(1-k)+h0*k;}
function H0(x,z){const r=Math.hypot(x,z);let h;
 if(arenaId==='desert'){{const X=x*hScale+hPhase,Z=z*hScale+hPhase*1.2;h=1.2+3.5*Math.sin(X*.018)*Math.cos(Z*.02)+2.2*Math.sin(X*.04+1)*Math.sin(Z*.035)+1.1*Math.abs(Math.sin(X*.012)*Math.cos(Z*.015));}
  const w=zoneW(x,z);h=h*(1-.3*w.meadow)+w.high*(9+6*Math.abs(Math.sin(x*.04)*Math.cos(z*.05)));h=h*(1-w.ruins*.5)+w.ruins*1.5;
  h=h*sstep(9,28,r)+.5*(1-sstep(9,28,r));
  let wt=Math.max(sstep(LAKE.r+6,LAKE.r-2,Math.hypot(x-LAKE.x,z-LAKE.z)),sstep(POND.r+5,POND.r-2,Math.hypot(x-POND.x,z-POND.z)),sstep(SPRING.r+3,SPRING.r-1.5,Math.hypot(x-SPRING.x,z-SPRING.z)));
  h=h*(1-wt)-1.6*wt;return h+sstep(R,R+40,r)*22;}
 if(arenaId==='tundra'){{const X=x*hScale+hPhase,Z=z*hScale+hPhase*1.1;h=2.0*Math.sin(X*.028)*Math.cos(Z*.03)+1.1*Math.sin(X*.07)*Math.sin(Z*.06)+.4*Math.sin((X+Z)*.15);}h=h<0?h*.3:h;h+=.6;
  const w=zoneW(x,z);h=h*(1-.4*w.meadow)+w.high*(6+4*Math.abs(Math.sin(x*.04)*Math.cos(z*.045)));h=h*(1-w.ruins*.6)+w.ruins*1.0;
  h=h*sstep(9,28,r)+.35*(1-sstep(9,28,r));
  let wt=Math.max(sstep(LAKE.r+8,LAKE.r-4,Math.hypot(x-LAKE.x,z-LAKE.z)),sstep(POND.r+6,POND.r-3,Math.hypot(x-POND.x,z-POND.z)),sstep(SPRING.r+3,SPRING.r-2,Math.hypot(x-SPRING.x,z-SPRING.z)));
  for(const rv of RIVERS)wt=Math.max(wt,sstep(rv.w*2.3,rv.w*.8,segDist(x,z,rv.a,rv.b)));
  // frozen lake: flat ice near WL instead of deep water
  if(wt>.4&&Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+2)return WL+.08+Math.sin(x*.2)*Math.cos(z*.2)*.04;
  h=h*(1-wt)-1.8*wt;return h+sstep(R,R+40,r)*22;}
 if(arenaId==='urban'){const off=((hPhase*10)|0)%7;const bx=((x+R+off)%28+28)%28,bz=((z+R+off*3)%28+28)%28;const street=bx<5||bx>23||bz<5||bz>23;
  h=street?.35:1.1+((Math.floor((x+R)/28)*13+Math.floor((z+R)/28)*7+(hPhase|0))&3)*.15;
  // plaza fountain dip
  let wt=Math.max(sstep(LAKE.r+5,LAKE.r-2,Math.hypot(x-LAKE.x,z-LAKE.z)),sstep(POND.r+4,POND.r-2,Math.hypot(x-POND.x,z-POND.z)),sstep(SPRING.r+2.5,SPRING.r-1,Math.hypot(x-SPRING.x,z-SPRING.z)));
  h=h*(1-wt)-1.4*wt;h=h*sstep(8,22,r)+.4*(1-sstep(8,22,r));return h+sstep(R,R+30,r)*18;}
 // wilds
 {const X=x*hScale+hPhase,Z=z*hScale+hPhase*1.37;h=2.6*Math.sin(X*.03)*Math.cos(Z*.034)+1.4*Math.sin(X*.075+1.3)*Math.sin(Z*.062+.7)+.5*Math.sin((X+Z)*.18);}
 h=h<0?h*.25:h;h+=.8;const w=zoneW(x,z);
 h=h*(1-.6*w.meadow);h+=w.high*(7+5*Math.abs(Math.sin(x*.045)*Math.cos(z*.05))+2*Math.sin(x*.13+z*.09));
 h=h*(1-w.ruins*.7)+w.ruins*1.2;h=h*sstep(9,30,r)+.4*(1-sstep(9,30,r));
 let wt=Math.max(sstep(LAKE.r+8,LAKE.r-4,Math.hypot(x-LAKE.x,z-LAKE.z)),sstep(POND.r+6,POND.r-3,Math.hypot(x-POND.x,z-POND.z)),sstep(SPRING.r+3,SPRING.r-2,Math.hypot(x-SPRING.x,z-SPRING.z)));
 for(const rv of RIVERS)wt=Math.max(wt,sstep(rv.w*2.3,rv.w*.8,segDist(x,z,rv.a,rv.b)));
 h=h*(1-wt)-2.2*wt;return h+sstep(R,R+40,r)*22;}
function inWater(x,z){if(arenaId==='tundra'&&Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+1)return false;return H(x,z)<WL+.05;}
function onIce(x,z){return arenaId==='tundra'&&Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r+1;}
const wnorm=tl.load('assets/tex/waternormals.jpg');wnorm.wrapS=wnorm.wrapT=THREE.RepeatWrapping;
const barkMat=new THREE.MeshStandardMaterial({map:tex('bark_c.jpg',1,true),normalMap:tex('bark_n.jpg',1),roughness:.88,metalness:.02,envMapIntensity:QL.toon?.25:.5,normalScale:new THREE.Vector2(QL.toon?1:1.3,QL.toon?1:1.3)});barkMat.map.repeat.set(1,2);barkMat.normalMap.repeat.set(1,2);
const pineGeo=mergeGeometries([[2.0,2.5,2.7],[1.55,2.2,4.0],[1.05,1.9,5.2],[.55,1.4,6.2]].map(([r,h,y])=>{const g=new THREE.ConeGeometry(r,h,7,1);g.translate(0,y,0);return g;}));
{const p=pineGeo.attributes.position;for(let i=0;i<p.count;i++){const n=.06*Math.sin(p.getX(i)*2.2+p.getY(i));p.setXYZ(i,p.getX(i)*(1+n),p.getY(i),p.getZ(i)*(1+n));}pineGeo.computeVertexNormals();}
const pineMat=new THREE.MeshStandardMaterial({color:0x3d6b3a,roughness:QL.toon?.92:.78,flatShading:!!QL.toon,metalness:0,envMapIntensity:QL.toon?.25:.55});
const leafGeo=mergeGeometries([[0,4.6,0,2.05],[1.1,4,.55,1.45],[-1.05,4.2,-.35,1.5],[.25,5.5,-.55,1.35],[-.45,3.7,1.05,1.25],[.6,3.5,-1.0,1.15]].map(([x,y,z,r])=>{const g=new THREE.IcosahedronGeometry(r,1);g.translate(x,y,z);return g;}));
{const p=leafGeo.attributes.position;for(let i=0;i<p.count;i++){const n=Math.sin(p.getX(i)*2.8+p.getY(i)*2.1)*.14;p.setXYZ(i,p.getX(i)*(1+n),p.getY(i)*(1+n*.45),p.getZ(i)*(1+n));}leafGeo.computeVertexNormals();}
const leafMat=new THREE.MeshStandardMaterial({color:0x5a9a3e,roughness:QL.toon?.88:.72,flatShading:!!QL.toon,metalness:0,envMapIntensity:QL.toon?.3:.6});
const trunkGeo=new THREE.CylinderGeometry(.16,.28,4.2,6);trunkGeo.translate(0,2.1,0);
const rockGeo=new THREE.DodecahedronGeometry(1,1);{const p=rockGeo.attributes.position;for(let i=0;i<p.count;i++){const v=P3.fromBufferAttribute(p,i),n=1+.12*Math.sin(v.x*3.2+v.y*2.5)*Math.cos(v.z*4);p.setXYZ(i,v.x*n*.95,v.y*n*.82,v.z*n*.95);}rockGeo.computeVertexNormals();}
const rockMat=new THREE.MeshStandardMaterial({map:tex('rock_c.jpg',1,true),normalMap:tex('rock_n.jpg',1),roughness:.88,metalness:.05,envMapIntensity:QL.toon?.2:.55,normalScale:new THREE.Vector2(QL.toon?1:1.25,QL.toon?1:1.25)});
const stoneMat=new THREE.MeshStandardMaterial({normalMap:tex('rock_n.jpg',1),color:0xd0c8b4,roughness:.85,metalness:.04,envMapIntensity:QL.toon?.2:.5});
const grassU={time:{value:0}};
const grassBlade=(()=>{const bl=[];for(let k=0;k<3;k++){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.04,0,0,.04,0,0,.0,.42,0],3));g.setAttribute('color',new THREE.Float32BufferAttribute([.14,.32,.08,.14,.32,.08,.48,.72,.22],3));g.rotateY(k*2.1);bl.push(g);}const gg=mergeGeometries(bl);gg.computeVertexNormals();return gg;})();
const grassMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
grassMat.onBeforeCompile=s=>{s.uniforms.time=grassU.time;s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27; float sway=sin(time*1.6+ph)*.14*position.y; transformed.x+=sway; transformed.z+=cos(time*1.15+ph)*.08*position.y;');};
const groundMat=new THREE.MeshStandardMaterial({map:tex('grass_c.jpg',100,true),normalMap:tex('grass_n.jpg',100),vertexColors:true,roughness:.9,metalness:0,envMapIntensity:QL.toon?.28:.5,normalScale:new THREE.Vector2(QL.toon?1:1.2,QL.toon?1:1.2)});
const dirtMat=new THREE.MeshStandardMaterial({map:tex('ground_c.jpg',6,true),normalMap:tex('ground_n.jpg',6),roughness:.92,metalness:0,transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,envMapIntensity:QL.toon?.2:.45});
function gkey(cx,cz){return cx*10007+cz;}
function buildGrid(){grid.clear();for(const o of obstacles){const r=o.r*(o.b||1);for(let cx=Math.floor((o.x-r)/GC);cx<=Math.floor((o.x+r)/GC);cx++)for(let cz=Math.floor((o.z-r)/GC);cz<=Math.floor((o.z+r)/GC);cz++){const k=gkey(cx,cz);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(o);}}}
function obsNear(x,z){return grid.get(gkey(Math.floor(x/GC),Math.floor(z/GC)))||[];}
function chunked(geo,mat,list,opts={}){const by=new Map();for(const it of list){const k=Math.floor(it.x/CH)+','+Math.floor(it.z/CH);if(!by.has(k))by.set(k,[]);by.get(k).push(it);}
 for(const [k,arr] of by){const m=new THREE.InstancedMesh(geo,mat,arr.length);let cx=0,cz=0;arr.forEach((it,i)=>{m.setMatrixAt(i,it.m);if(it.c)m.setColorAt(i,it.c);cx+=it.x;cz+=it.z;});
  m.castShadow=!!opts.shadow;m.receiveShadow=!!opts.recv;m.computeBoundingSphere();scene.add(m);chunks.push({m,x:cx/arr.length,z:cz/arr.length,dist:opts.dist||QL.fog+CH*.7});worldExtras.push(m);}}
function chunkedSmall(geo,mat,list){const C=40,by=new Map();for(const it of list){const k=Math.floor(it.x/C)+','+Math.floor(it.z/C);if(!by.has(k))by.set(k,[]);by.get(k).push(it);}
 for(const [,arr] of by){const m=new THREE.InstancedMesh(geo,mat,arr.length);let cx=0,cz=0;arr.forEach((it,i)=>{m.setMatrixAt(i,it.m);cx+=it.x;cz+=it.z;});m.computeBoundingSphere();scene.add(m);chunks.push({m,x:cx/arr.length,z:cz/arr.length,dist:QL.grassDist+20});worldExtras.push(m);}}
function updateChunks(px,pz){for(const c of chunks)c.m.visible=Math.hypot(c.x-px,c.z-pz)<c.dist;}
function treeDensity(x,z){const r=Math.hypot(x,z);if(r<24)return 0;if(FLAT&&r<FLAT+8)return 0;const w=zoneW(x,z);if(w.ruins>.3||Math.hypot(x-CAVE.x,z-CAVE.z)<18)return 0;if(H(x,z)<WL+.6)return 0;
 const base=.28+w.forest*1.4-w.meadow*.27+w.high*-.1+(r>R?.35:0);return base*(arena.treeMul||1);}
function addRock(x,z,sx,sy,sz,ry=rnd(0,6),y0){const y=y0!==undefined?y0:H(x,z)+sy*.25;RL.push({x,z,m:new THREE.Matrix4().compose(P3.set(x,y,z),QQ.setFromEuler(E.set(rnd(-.3,.3),ry,rnd(-.3,.3))),S3.set(sx,sy,sz))});if(Math.hypot(x,z)<R)obstacles.push({x,z,r:Math.max(sx,sz)*.85,b:sy>1.2?1.3:.6,climb:sy>0.9?1:0,h:Math.max(1.2,sy*1.65)});}
function seedRng(seed){let s=seed|0;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function clearWorldMeshes(){for(const m of worldExtras){scene.remove(m);if(m.geometry&&m.geometry.dispose&&m!==ground)try{m.geometry.dispose();}catch(e){}}worldExtras=[];chunks=[];obstacles=[];SHORE=[];TL.length=0;PL.length=0;LL.length=0;RL.length=0;
 if(ground){scene.remove(ground);ground.geometry.dispose();ground=null;}if(dirtRing){scene.remove(dirtRing);dirtRing.geometry.dispose();dirtRing=null;}
 if(water){scene.remove(water);water=null;}if(wall){scene.remove(wall);wall=null;}if(zoneMesh){scene.remove(zoneMesh);zoneMesh=null;}if(cornMesh){scene.remove(cornMesh);cornMesh=null;}if(cornLight){scene.remove(cornLight);cornLight=null;}cornInside=null;purgeCornucopias();}
function purgeCornucopias(){// defensive: no stale Cornucopia (mesh, light, collision) may survive a rebuild
 const dead=[];scene.traverse(o=>{if(o.name==='cornucopia'||o.name==='cornLight')dead.push(o);});for(const o of dead){if(o.parent)o.parent.remove(o);}
 obstacles=obstacles.filter(o=>!o.corn);worldExtras=worldExtras.filter(m=>m.name!=='cornucopia');}
function placeLandmarks(A){ // procedural from current seeded RNG
 const ang=()=>rnd(0,6.283),rad=(a,b)=>rnd(a,b);
 const spot=(rmin,rmax,avoid=[])=>{for(let i=0;i<40;i++){const a=ang(),r=rad(rmin,rmax),x=Math.cos(a)*r,z=Math.sin(a)*r;if(avoid.every(o=>Math.hypot(x-o.x,z-o.z)>(o.r||40)))return {x,z};}const a=ang(),r=(rmin+rmax)/2;return {x:Math.cos(a)*r,z:Math.sin(a)*r};};
 R=A.R;WL=A.WL;thirstK=A.thirstK;coldK=A.coldK;hazIntensity=.7+Math.random()*.6;stormJitter=rnd(-12,18);
 hPhase=rnd(-80,80);hScale=.92+Math.random()*.16;
 const base=A.LAKE;const lk=spot(Math.max(50,R*.35),Math.min(R*.62,130),[{x:0,z:0,r:35}]);
 LAKE={x:lk.x,z:lk.z,r:base.r*(.85+Math.random()*.35)};
 const pd=spot(Math.max(40,R*.28),Math.min(R*.55,120),[{x:0,z:0,r:30},{x:LAKE.x,z:LAKE.z,r:LAKE.r+25}]);
 POND={x:pd.x,z:pd.z,r:A.POND.r*(.8+Math.random()*.4)};
 SPRING={x:rnd(-22,22),z:rnd(-22,22),r:A.SPRING.r};
 const ru=spot(Math.max(70,R*.4),Math.min(R*.75,160),[{x:0,z:0,r:40},{x:LAKE.x,z:LAKE.z,r:35}]);
 RUINS={x:ru.x,z:ru.z};const cv=spot(Math.max(90,R*.5),Math.min(R*.85,190),[{x:0,z:0,r:50},{x:RUINS.x,z:RUINS.z,r:40}]);
 CAVE={x:cv.x,z:cv.z};
 CORN={x:rnd(-4,4),z:rnd(-4,4)};
 if(A.RIVERS&&A.RIVERS.length){RIVERS=[{a:[LAKE.x,LAKE.z],b:[Math.cos(ang())*(R*.85),Math.sin(ang())*(R*.85)],w:A.RIVERS[0].w*(.8+Math.random()*.4)}];if(A.RIVERS[1])RIVERS.push({a:[POND.x,POND.z],b:[Math.cos(ang())*(R*.7),Math.sin(ang())*(R*.7)],w:A.RIVERS[1].w});}else RIVERS=[];
 // caches: mix of fixed-ish + random
 CACHES=[];const nCache=A.id==='urban'?12:A.id==='desert'?9:8;
 for(let i=0;i<nCache;i++){const s=spot(30,R-20,[{x:0,z:0,r:18},...CACHES.map(([x,z])=>({x,z,r:28}))]);CACHES.push([s.x,s.z]);}
 // also keep a cache near ruins/cave
 CACHES.push([RUINS.x+rnd(-4,4),RUINS.z+rnd(-4,4)]);CACHES.push([CAVE.x+rnd(-6,6),CAVE.z+rnd(-6,6)]);
}
function groundColors(c,x,z,y,r,w){
 if(arenaId==='desert'){const sand=new THREE.Color(.91,.78,.52),mesa=new THREE.Color(.62,.48,.36),rockC=new THREE.Color(.55,.5,.45);c.copy(sand).lerp(mesa,w.high*.7).lerp(rockC,sstep(R,R+30,r)*.5).lerp(new THREE.Color(.45,.55,.35),Math.max(sstep(WL+.8,WL,y),1-sstep(8,14,r))*.4);return;}
 if(arenaId==='tundra'){const snow=new THREE.Color(.92,.95,.98),ice=new THREE.Color(.7,.82,.9),rockC=new THREE.Color(.55,.58,.62);c.copy(snow).lerp(rockC,w.high*.6).lerp(ice,w.ice||0).lerp(new THREE.Color(.5,.55,.45),(w.forest||0)*.35);return;}
 if(arenaId==='urban'){const ash=new THREE.Color(.45,.45,.42),road=new THREE.Color(.28,.28,.3),rubble=new THREE.Color(.55,.5,.42);c.copy(ash).lerp(road,w.street||0).lerp(rubble,w.ruins*.4).lerp(new THREE.Color(.35,.4,.3),1-sstep(8,14,r));return;}
 const g0=new THREE.Color(.82,.9,.72),dirtC=new THREE.Color(.75,.62,.48),rockC=new THREE.Color(.62,.6,.56),meadC=new THREE.Color(.95,1,.62);
 c.copy(g0).lerp(meadC,w.meadow*.6).lerp(rockC,Math.min(1,w.high*.8+sstep(R,R+30,r)*.6)).lerp(dirtC,Math.max(1-sstep(8,14,r),sstep(WL+.6,WL-.3,y)*.9,w.ruins*.7));
}

let cornLight=null,cornInside=null;
function buildCornucopia(A){
 if(cornMesh){scene.remove(cornMesh);cornMesh=null;}if(cornLight){scene.remove(cornLight);cornLight=null;}purgeCornucopias();
 const g=new THREE.Group();const y0=H(CORN.x,CORN.z);const R0=5.2,R1=4.4,Hwall=4.2,door=1.15; // door half-angle rad, opens toward +Z
 const id=A.id;
 const wallM=id==='desert'?new THREE.MeshStandardMaterial({color:0xb87333,metalness:.85,roughness:.35}):
  id==='tundra'?new THREE.MeshStandardMaterial({color:0xb8d4e8,metalness:.3,roughness:.25,transparent:true,opacity:.92}):
  id==='urban'?new THREE.MeshStandardMaterial({color:0x6a7078,metalness:.7,roughness:.45}):
  new THREE.MeshStandardMaterial({color:0xd9a93a,metalness:.95,roughness:.28});
 const roofM=wallM.clone();roofM.color=wallM.color.clone().offsetHSL(0,0,id==='tundra'?.1:-.08);
 const floorM=new THREE.MeshStandardMaterial({color:id==='desert'?0xc2a060:id==='tundra'?0xd0e0f0:id==='urban'?0x4a4a4a:0x8a6a3a,roughness:.9});
 // floor disc
 const floor=new THREE.Mesh(new THREE.CircleGeometry(R1-.15,24),floorM);floor.rotation.x=-Math.PI/2;floor.position.y=.04;floor.receiveShadow=true;g.add(floor);
 // wall segments (open door toward +Z = angle near 0 in atan2(x,z)? atan2(x,z): +Z is angle 0)
 const segs=18;for(let i=0;i<segs;i++){
  const a0=i/segs*Math.PI*2,a1=(i+.92)/segs*Math.PI*2,amid=(a0+a1)/2;
  let da=amid;while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;
  if(Math.abs(da)<door)continue; // entrance gap
  const x=Math.sin(amid)*((R0+R1)/2),z=Math.cos(amid)*((R0+R1)/2);
  const wlen=R0*2*Math.PI/segs*.9;
  const wall=new THREE.Mesh(new THREE.BoxGeometry(wlen,Hwall,.55),wallM);
  wall.position.set(x,Hwall/2,z);wall.rotation.y=amid;wall.castShadow=wall.receiveShadow=true;g.add(wall);
  obstacles.push({x:CORN.x+x,z:CORN.z+z,r:wlen*.45,b:1.6,corn:1,climb:1,h:Hwall});
 }
 // doorway pillars
 for(const side of [-1,1]){const a=side*door;const x=Math.sin(a)*R0,z=Math.cos(a)*R0;
  const p=new THREE.Mesh(new THREE.CylinderGeometry(.28,.32,Hwall+.3,8),wallM);p.position.set(x,Hwall/2+.1,z);p.castShadow=true;g.add(p);
  obstacles.push({x:CORN.x+x,z:CORN.z+z,r:.45,b:1.7,corn:1,climb:1,h:Hwall});}
 // roof / canopy (elevated so FP feels enclosed but walkable)
 if(id==='desert'){const roof=new THREE.Mesh(new THREE.ConeGeometry(R0+1.2,2.2,12,1,true),roofM);roof.position.y=Hwall+1.0;roof.castShadow=true;g.add(roof);
  // sunburst rays
  for(let i=0;i<8;i++){const a=i/8*6.28;const ray=new THREE.Mesh(new THREE.BoxGeometry(.15,.08,R0+2),wallM);ray.position.set(Math.sin(a)*(R0*.5),Hwall+.2,Math.cos(a)*(R0*.5));ray.rotation.y=a;g.add(ray);}}
 else if(id==='tundra'){for(let i=0;i<6;i++){const a=i/6*6.28+door;if(Math.abs(((a+Math.PI)%(Math.PI*2))-Math.PI)<door)continue;
  const sp=new THREE.Mesh(new THREE.ConeGeometry(.35,2.8,5),wallM);sp.position.set(Math.sin(a)*R1*.7,Hwall+1.2,Math.cos(a)*R1*.7);sp.castShadow=true;g.add(sp);}
  const dome=new THREE.Mesh(new THREE.SphereGeometry(R0*.95,12,8,0,Math.PI*2,0,Math.PI*.45),wallM);dome.position.y=Hwall*.85;g.add(dome);}
 else if(id==='urban'){const roof=new THREE.Mesh(new THREE.CylinderGeometry(R0+0.3,R0+0.6,.4,12),roofM);roof.position.y=Hwall+.15;g.add(roof);
  for(let i=0;i<4;i++){const a=i/4*6.28+.4;const beam=new THREE.Mesh(new THREE.BoxGeometry(.25,.25,R0*1.6),wallM);beam.position.set(Math.sin(a)*R0*.3,Hwall-.1,Math.cos(a)*R0*.3);beam.rotation.y=a;g.add(beam);}}
 else{ // wilds: iconic lying horn shell as pavilion rear + golden ring mouth
  const pts=[];for(let i=0;i<=14;i++){const t=i/14;pts.push(new THREE.Vector2(.9+2.4*Math.pow(t,1.3),t*7));}
  const horn=new THREE.Mesh(new THREE.LatheGeometry(pts,20),wallM);horn.rotation.x=Math.PI/2-.05;horn.position.set(0,2.8,-R0*.15);horn.scale.set(1.1,1.1,1.1);horn.castShadow=true;g.add(horn);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(R0+.1,.12,6,24),wallM);rim.rotation.x=Math.PI/2;rim.position.y=Hwall*.55;g.add(rim);
  // overflowing crates at mouth
  for(let i=0;i<5;i++){const cr=new THREE.Mesh(new THREE.BoxGeometry(.55,.4,.45),crateMat);const a=(-door+.2)+i*.35;cr.position.set(Math.sin(a)*(R0+.6),0.25,Math.cos(a)*(R0+.6));cr.rotation.y=a;cr.castShadow=true;g.add(cr);}}
 // interior light
 cornLight=new THREE.PointLight(id==='tundra'?0xaaccff:id==='desert'?0xffcc88:id==='urban'?0xffaa77:0xffd480,1.6,14,1.4);
 cornLight.position.set(CORN.x,y0+2.4,CORN.z);scene.add(cornLight);
 g.position.set(CORN.x,y0,CORN.z);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 g.name='cornucopia';g.userData.cornBiome=id;cornLight.name='cornLight';cornMesh=g;scene.add(g);cornInside={x:CORN.x,z:CORN.z,r:R1};
 worldExtras.push(g);
}
function inCornucopia(x,z){return cornInside&&Math.hypot(x-cornInside.x,z-cornInside.z)<cornInside.r;}

function rebuildArena(biomeId,seed){lastFlat=FLAT;
 const A=ARENAS.find(a=>a.id===biomeId)||ARENAS[0];
 arena=A;arenaId=A.id;ARENA_SEED=seed|0;thirstK=A.thirstK;coldK=A.coldK;
 seedRng(ARENA_SEED);placeLandmarks(A);
 // mood
 su.turbidity.value=A.sky.turb;su.rayleigh.value=A.sky.ray;su.mieCoefficient.value=A.sky.mie;
 hemi.color.setHex(A.hemi);hemi.groundColor.setHex(A.hemiG);sun.color.setHex(A.sunC);
 scene.fog.near=40;scene.fog.far=QL.fog*(A.fogFar||1);scene.fog.color.setHex(A.day);
 pineMat.color.setHex(A.id==='tundra'?0x2a4a38:A.id==='desert'?0x6a7a40:0x3d6b3a);
 leafMat.color.setHex(A.id==='tundra'?0x4a6a48:A.id==='desert'?0x7a8a40:0x5a9a3e);
 stoneMat.color.setHex(A.id==='desert'?0xc2a878:A.id==='tundra'?0xb8c4d0:A.id==='urban'?0x8a8680:0xcbc2ad);
 clearWorldMeshes();
 const TS=R+80;const tg=new THREE.PlaneGeometry(TS*2,TS*2,QL.tseg,QL.tseg);tg.rotateX(-Math.PI/2);
 {const p=tg.attributes.position,cols=new Float32Array(p.count*3),c=new THREE.Color();
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=H(x,z);p.setY(i,y);groundColors(c,x,z,y,Math.hypot(x,z),zoneW(x,z));cols.set([c.r,c.g,c.b],i*3);}
  tg.setAttribute('color',new THREE.BufferAttribute(cols,3));tg.computeVertexNormals();}
 groundMat.map.repeat.set(TS/3,TS/3);groundMat.normalMap.repeat.set(TS/3,TS/3);
 if(A.id==='desert'){groundMat.map=tex('ground_c.jpg',TS/3,true);groundMat.normalMap=tex('ground_n.jpg',TS/3);}
 else if(A.id==='tundra'){groundMat.map=tex('ground_c.jpg',TS/4,true);groundMat.normalMap=tex('rock_n.jpg',TS/4);}
 else if(A.id==='urban'){groundMat.map=tex('rock_c.jpg',TS/5,true);groundMat.normalMap=tex('rock_n.jpg',TS/5);}
 else{groundMat.map=tex('grass_c.jpg',TS/3,true);groundMat.normalMap=tex('grass_n.jpg',TS/3);}
 ground=new THREE.Mesh(tg,groundMat);ground.receiveShadow=true;scene.add(ground);
 {const dg=new THREE.CircleGeometry(14,40);dg.rotateX(-Math.PI/2);const p=dg.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i)+CORN.x,p.getZ(i)+CORN.z)+.03);
  const a=new Float32Array(p.count*4);for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i));a.set([1,1,1,1-sstep(9,14,r)],i*4);}dg.setAttribute('color',new THREE.BufferAttribute(a,4));
  dirtRing=new THREE.Mesh(dg,dirtMat);dirtRing.position.set(CORN.x,0,CORN.z);dirtRing.receiveShadow=true;scene.add(dirtRing);}
 const wgeo=new THREE.PlaneGeometry(TS*2,TS*2);
 if(QL.water==='reflect'){water=new Water(wgeo,{textureWidth:512,textureHeight:512,waterNormals:wnorm,sunDirection:new THREE.Vector3(),sunColor:0xffffff,waterColor:A.water,distortionScale:A.id==='tundra'?1.2:2.5,fog:true});}
 else{wnorm.repeat.set(30,30);simpleWaterMat=new THREE.MeshStandardMaterial({color:A.waterS,roughness:A.id==='tundra'?.4:.08,metalness:A.id==='tundra'?.1:.3,normalMap:wnorm,normalScale:new THREE.Vector2(.6,.6),transparent:true,opacity:A.id==='tundra'?.7:.88,envMapIntensity:1.2});water=new THREE.Mesh(wgeo,simpleWaterMat);}
 water.rotation.x=-Math.PI/2;water.position.y=WL;if(A.id==='tundra')water.position.y=WL-.05;scene.add(water);
 for(let x=-R;x<=R;x+=3)for(let z=-R;z<=R;z+=3){if(Math.hypot(x,z)>R-4)continue;if(H(x,z)<WL&&(H(x+3,z)>WL||H(x-3,z)>WL||H(x,z+3)>WL||H(x,z-3)>WL))SHORE.push([x,z]);}
 // frozen lake drink points for tundra
 if(A.id==='tundra'){for(let i=0;i<24;i++){const a=i/24*6.28;SHORE.push([LAKE.x+Math.cos(a)*(LAKE.r+1),LAKE.z+Math.sin(a)*(LAKE.r+1)]);}}
 wall=new THREE.Mesh(new THREE.CylinderGeometry(R,R,16,96,1,true),new THREE.MeshBasicMaterial({color:A.wall,transparent:true,opacity:.1,side:THREE.DoubleSide,depthWrite:false,fog:false}));wall.position.y=6;scene.add(wall);
 zoneMesh=new THREE.Mesh(new THREE.CylinderGeometry(1,1,50,96,1,true),new THREE.MeshBasicMaterial({color:0xff4410,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));zoneMesh.position.y=14;scene.add(zoneMesh);
 obstacles=[];buildCornucopia(A);
 // trees
 const nTrees=Math.max(40,Math.floor(QL.trees*(A.treeMul||1)));
 {let n=0,guard=0;while(n<nTrees&&guard++<nTrees*40){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*(R+28),x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.random()*1.7>treeDensity(x,z))continue;
  const s=rnd(1.25,2.45),y=H(x,z)-.25;QQ.setFromEuler(E.set(0,rnd(0,6.28),0));const m=new THREE.Matrix4().compose(P3.set(x,y,z),QQ,S3.set(s,s,s));TL.push({x,z,m});
  const pine=A.id==='tundra'||zoneW(x,z).high>.55||(A.id!=='wilds'&&Math.random()<.35)||(A.id==='wilds'&&Math.random()<.28);(pine?PL:LL).push({x,z,m,c:pine?new THREE.Color().setHSL(rnd(.26,.33),rnd(.35,.5),rnd(.18,.26)):new THREE.Color().setHSL(rnd(.2,.3),rnd(.4,.55),rnd(.22,.32))});
  // thicker trunk + taller climb; canopy disk for standing/mantling on thick tops
  if(r<R)obstacles.push({x,z,r:.48*s,b:4,climb:1,h:5.4+s*2.15,canopy:Math.max(1.05,s*1.15)});n++;}}
 if(TL.length)chunked(trunkGeo,barkMat,TL,{shadow:true,recv:true});if(PL.length)chunked(pineGeo,pineMat,PL,{shadow:true});if(LL.length)chunked(leafGeo,leafMat,LL,{shadow:true});
 // rocks / mesas / urban rubble
 const nRocks=Math.floor(QL.rocks*(A.rockMul||1));
 {let n=0,g9=0;while(n<nRocks&&g9++<nRocks*60){const x=rnd(-R,R),z=rnd(-R,R);if(FLAT&&Math.hypot(x,z)<FLAT+10)continue;if(Math.hypot(x,z)>R-3||Math.hypot(x,z)<16||inWater(x,z))continue;const hw=zoneW(x,z).high||0;if(Math.random()>.35+hw*.65&&A.id!=='urban')continue;if(A.id==='urban'&&!(zoneW(x,z).ruins>.4||zoneW(x,z).street>.5)&&Math.random()>.3)continue;const s=rnd(.5,2.1)*(1+hw*1.2)*(A.id==='desert'?1.3:1);addRock(x,z,s,s*rnd(.5,.9),s*rnd(.8,1.2));n++;}
  if(A.id!=='urban'){for(let i=0;i<14;i++){const a=rnd(0,6.28),r=rnd(R*.65,R*.95),x=Math.cos(a)*r,z=Math.sin(a)*r;addRock(x,z,rnd(6,10),rnd(5,9),rnd(3,5),a+Math.PI/2);}
   const c=CAVE,h=H(c.x,c.z);addRock(c.x-5,c.z,3,6,3.5,0);addRock(c.x+5,c.z,3,6,3.5,0);addRock(c.x,c.z,8,2.2,4,0,h+6.5);addRock(c.x-9,c.z+3,4,4,4);addRock(c.x+9,c.z-2,4,5,4);addRock(c.x,c.z-6,7,7,3,0);}}
 if(RL.length)chunked(rockGeo,rockMat,RL,{shadow:true,recv:true});
 // ruins / city blocks
 {const colG=new THREE.CylinderGeometry(.7,.8,1,10),wallG=new THREE.BoxGeometry(1,1,1),CL=[],WLs=[];
  if(A.id==='urban'){for(let bx=-3;bx<=3;bx++)for(let bz=-3;bz<=3;bz++){if(Math.abs(bx)+Math.abs(bz)<1)continue;const cx=bx*28+rnd(-3,3),cz=bz*28+rnd(-3,3);if(Math.hypot(cx,cz)>R-20||Math.hypot(cx,cz)<28)continue;
   for(let i=0;i<4;i++){const a=i/4*6.28+.2,x=cx+Math.cos(a)*8,z=cz+Math.sin(a)*8,hh=rnd(3,9),y=H(x,z);CL.push({x,z,m:new THREE.Matrix4().compose(P3.set(x,y+hh/2,z),QQ.identity(),S3.set(1.2,hh,1.2))});obstacles.push({x,z,r:1.1,b:1.4,climb:1,h:hh});}
   for(let i=0;i<3;i++){const a=rnd(0,6.28),x=cx+Math.cos(a)*rnd(2,7),z=cz+Math.sin(a)*rnd(2,7),l=rnd(4,9),hh=rnd(1.5,4),y=H(x,z);WLs.push({x,z,m:new THREE.Matrix4().compose(P3.set(x,y+hh/2,z),QQ.setFromEuler(E.set(0,a,0)),S3.set(l,hh,.7))});obstacles.push({x,z,r:l*.35,b:1,climb:1,h:hh});}}}
  else{for(let i=0;i<12;i++){const a=i/12*6.283,x=RUINS.x+Math.cos(a)*11,z=RUINS.z+Math.sin(a)*11,hh=Math.random()<.4?rnd(1,2.5):rnd(4.5,6.5),y=H(x,z);CL.push({x,z,m:new THREE.Matrix4().compose(P3.set(x,y+hh/2,z),QQ.identity(),S3.set(1,hh,1))});obstacles.push({x,z,r:.85,b:1.2,climb:1,h:hh});}
   for(let i=0;i<6;i++){const a=rnd(0,6.28),x=RUINS.x+Math.cos(a)*rnd(3,8),z=RUINS.z+Math.sin(a)*rnd(3,8),l=rnd(3,6),hh=rnd(.8,2.2),y=H(x,z);WLs.push({x,z,m:new THREE.Matrix4().compose(P3.set(x,y+hh/2,z),QQ.setFromEuler(E.set(0,a,0)),S3.set(l,hh,.6))});obstacles.push({x,z,r:l*.4,b:1,climb:1,h:hh});}}
  if(CL.length)chunked(colG,stoneMat,CL,{shadow:true,recv:true});if(WLs.length)chunked(wallG,stoneMat,WLs,{shadow:true,recv:true});}
 buildGrid();
 // grass / scrub
 {const nGrass=Math.floor(QL.grass*(A.grassMul||1));const GL=[],centers=[];
  for(let i=0;i<120;i++){let x,z;do{x=rnd(-R,R);z=rnd(-R,R);}while(Math.hypot(x,z)>R);centers.push([x,z,zoneW(x,z).meadow>.4?16:8]);}
  let guard=0;while(GL.length<nGrass&&guard++<Math.max(nGrass,1)*4){const c=pick(centers),x=c[0]+rnd(-c[2],c[2]),z=c[1]+rnd(-c[2],c[2]);if(Math.hypot(x,z)>R-1||Math.hypot(x,z)<11||H(x,z)<WL+.3||zoneW(x,z).high>.65)continue;
   const s=rnd(.7,1.6);GL.push({x,z,m:new THREE.Matrix4().compose(P3.set(x,H(x,z)-.03,z),QQ.setFromEuler(E.set(0,rnd(0,6.28),0)),S3.set(s,s*rnd(.8,1.4),s))});}
  if(GL.length)chunkedSmall(grassBlade,grassMat,GL);}
 Math.random=_realRandom;worldBuilt=true;redrawMinimapBg();
 return {biome:arenaId,seed:ARENA_SEED,code:arenaCode(ARENA_SEED)};}
function arenaCode(seed){return ((seed>>>0)%10000).toString().padStart(4,'0');}
function pickArenaSeed(biomeId){return (Math.random()*0xffffffff)|0;}
// initial Wilds build (seeded)
{const _s=ARENA_SEED;seedRng(_s);/*rebuild after mats ready*/}
Math.random=_realRandom;
// line of sight (trees' foliage and rocks block view)
function LOS(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/GC)+1,seen=new Set();
 for(let i=0;i<=n;i++){const t=i/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;for(const o of obsNear(x,z)){if(seen.has(o))continue;seen.add(o);
  const r=o.r*(o.b||1)*.8;if(Math.hypot(o.x-ax,o.z-az)<r+.5||Math.hypot(o.x-bx,o.z-bz)<r+.5)continue;if(segDist(o.x,o.z,[ax,az],[bx,bz])<r)return false;}}return true;}

// ---------- items ----------
let items=[];
// CACHES set by arena;
let itemId=0,itemsVer=0;function addItem(type,x,z,id){const m=itemMesh(type);m.position.set(x,H(x,z),z);m.rotation.y=rnd(0,6.28);scene.add(m);const it={type,m,x,z,id:id??itemId++};items.push(it);itemsVer++;return it;}
let cacheCrates=[];
function biomeWeapons(){
 if(arenaId==='desert')return ['sword','mace','knife','sling','sling','axe','throwknife','shield','spear'];
 if(arenaId==='tundra')return ['bow','bow','axe','sword','spear','knife','mace','throwspear','shield'];
 if(arenaId==='urban')return ['sword','knife','mace','trident','shield','shield','throwknife','bow','axe'];
 return ['bow','spear','axe','sword','knife','mace','trident','throwknife','throwspear','sling','shield'];}
function spawnItems(){items.forEach(i=>scene.remove(i.m));items=[];cacheCrates.forEach(c=>scene.remove(c));cacheCrates=[];
 const pool=biomeWeapons();
 const near=[...pool,...pool.slice(0,4),'food','food','water','water','food','axe','knife'];
 near.forEach((t,i)=>{const a=i/near.length*6.283,r=rnd(5.5,12);addItem(t,CORN.x+Math.cos(a)*r,CORN.z+Math.sin(a)*r);});
 // high-value inside Cornucopia
 const inside=['food','water',pick(pool),pick(['sword','bow','trident','shield'])];
 inside.forEach((t,i)=>{const a=i/inside.length*6.283+1,r=rnd(.8,2.2);addItem(t,CORN.x+Math.sin(a)*r,CORN.z+Math.cos(a)*r);});
 for(const [cx,cz] of CACHES){const c=new THREE.Mesh(new THREE.BoxGeometry(1.2,.8,.9),crateMat);c.position.set(cx,H(cx,cz)+.4,cz);c.rotation.y=rnd(0,3);c.castShadow=true;scene.add(c);cacheCrates.push(c);
  for(const t of [pick(pool),'food','water',pick(['food','berries',pick(pool)]),pick(['scrap','scrap','scrap','charcoal'])]){const a=rnd(0,6.28);addItem(t,cx+Math.cos(a)*2.2,cz+Math.sin(a)*2.2);}
  if(Math.random()<.85){const a=rnd(0,6.28);addItem('scrap',cx+Math.cos(a)*1.6,cz+Math.sin(a)*1.6);}
  if(Math.random()<.45){const a=rnd(0,6.28);addItem('scrap',cx+Math.cos(a)*2.4,cz+Math.sin(a)*2.4);}}
 // biome flavor near water
 if(arenaId==='urban'||arenaId==='wilds'){for(let i=0;i<3;i++){const a=rnd(0,6.28);addItem('trident',LAKE.x+Math.cos(a)*(LAKE.r+3),LAKE.z+Math.sin(a)*(LAKE.r+3));}}
 if(arenaId==='wilds'||arenaId==='tundra'){for(let i=0;i<4;i++){let x,z;do{x=rnd(-R+20,R-20);z=rnd(-R+20,R-20);}while(Math.hypot(x,z)<40);addItem('bow',x,z);}}
 // crafting mats: scrap near ruins/urban, charcoal in wilds/desert, resin near pines
 {const nScrap=arenaId==='urban'?18:arenaId==='desert'?10:arenaId==='wilds'?12:8;for(let i=0;i<nScrap;i++){let x,z,g=0;do{x=rnd(-R+15,R-15);z=rnd(-R+15,R-15);g++;}while(g<80&&(Math.hypot(x,z)<22||inWater(x,z)));addItem('scrap',x,z);}
  const nCh=arenaId==='desert'?6:arenaId==='wilds'?5:3;for(let i=0;i<nCh;i++){let x,z,g=0;do{x=rnd(-R+20,R-20);z=rnd(-R+20,R-20);g++;}while(g<60&&(Math.hypot(x,z)<30||inWater(x,z)));addItem('charcoal',x,z);}
  if(arenaId==='wilds'||arenaId==='tundra'){for(let i=0;i<5;i++){const t=pick(TL);if(!t)break;addItem('resin',t.x+rnd(-1.2,1.2),t.z+rnd(-1.2,1.2));}}}
 for(let i=0;i<110;i++){let x,z;do{x=rnd(-R+5,R-5);z=rnd(-R+5,R-5);}while(Math.hypot(x,z)>R-5||inWater(x,z));const w=zoneW(x,z);
  addItem(i<70?(w.high>.5?'food':'berries'):i<92?'food':i<104?'water':pick(pool),x,z);}
 spawnSticks();}

// ---------- first-person arms ----------
const fpArms=new THREE.Group();camera.add(fpArms);
const skinMat=new THREE.MeshStandardMaterial({color:0xd9a27c,roughness:.75,metalness:0,envMapIntensity:.25}),sleeveMat=new THREE.MeshStandardMaterial({color:0x666666,roughness:.85,metalness:0,envMapIntensity:.2});
{const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,.3,10),sleeveMat);sleeve.rotation.x=Math.PI/2;
 const arm=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.16,10),skinMat);arm.rotation.x=Math.PI/2;arm.position.z=-.22;
 const fist=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),skinMat);fist.scale.set(1,.85,1.2);fist.position.z=-.33;
 fpArms.add(sleeve,arm,fist);fpArms.position.set(.3,-.3,-.5);fpArms.rotation.set(.1,.45,0);}
let fpWeapon=null;
function giveWeaponMesh(f,t){const u=f.userData;if(u.weap){u.weap.parent.remove(u.weap);u.weap=null;}if(!t||t==='fists'||!u.hand)return;
 const w=weaponMesh(t);f.updateMatrixWorld(true);const ws=new THREE.Vector3();u.hand.getWorldScale(ws);const fs=new THREE.Vector3();f.getWorldScale(fs);w.scale.setScalar(fs.x/ws.x);w.rotation.set(Math.PI/2,0,0);u.hand.add(w);u.weap=w;}
function setWeaponModel(){if(fpWeapon)fpArms.remove(fpWeapon);fpWeapon=null;giveWeaponMesh(player.fig,player.weapon);const t=player.weapon;
 if(t==='fists')return;fpWeapon=weaponMesh(t);fpWeapon.position.set(0,0,-.33);fpWeapon.rotation.x=-.25;fpArms.add(fpWeapon);}

// ---------- name tags ----------
function makeTag(e){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='bold 30px system-ui';x.textAlign='center';
 x.fillStyle='rgba(0,0,0,.45)';x.fillRect(20,8,216,48);x.fillStyle='#'+(DCOL[e.d]||0xffffff).toString(16).padStart(6,'0');x.fillRect(20,52,216,4);const mine=e.ally&&e.ally===myTeam();x.fillStyle=mine?'#5dff7a':e.isHuman?'#7fd4ff':e.ally?'#ff8a8a':'#fff';x.fillText(`${mine?'★ ':e.isHuman?'◆ ':''}${e.name} · D${e.d}`,128,42);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,fog:false}));s.scale.set(1.6,.4,1);s.position.y=e.fig.userData.h+.45;s.visible=false;e.fig.add(s);return s;}
function refreshTag(e){if(!e.tag)return;const v=e.tag.visible;e.fig.remove(e.tag);e.tag.material.map.dispose();e.tag=makeTag(e);e.tag.visible=v;}

// ---------- entities ----------
let ents=[],player=null,zoneR=R,time=0,running=false,camMode=isTouch?'third':'first',yaw=0,pitch=0,simMode=false,deaths=[],allianceOn=true,winner=null;
const dayLen=150,GRACE=15,STORM_DUR=600,STORM_MIN=22;let STORM_START=40;
const PERS={spar:{aggr:.12,caution:.7,loot:.4},career:{aggr:.9,caution:.25,loot:.7},hunter:{aggr:.6,caution:.45,loot:.5},scavenger:{aggr:.35,caution:.55,loot:1},hider:{aggr:.15,caution:.9,loot:.35}};
function makeEnt(cfg,isPlayer){const fig=makeFigure(cfg.look);scene.add(fig);
 const e={name:cfg.name,d:cfg.d,fig,isPlayer,isHuman:!!(isPlayer||cfg.remote),isRemote:!!cfg.remote,conn:cfg.conn,look:cfg.look,hp:cfg.hp,maxhp:cfg.hp,spd:cfg.spd,str:cfg.str,stl:cfg.stl,hunger:100,thirst:100,weapon:cfg.weapon||'fists',ammo:(WEAPONS[cfg.weapon||'fists']&&WEAPONS[cfg.weapon||'fists'].ammoN)||0,x:0,z:0,y:0,vy:0,dir:0,cd:0,alive:true,swing:0,flash:0,think:0,tx:0,tz:0,target:null,speed:0,deadT:0,blocking:false,blockHeld:false,climbStam:100,coyote:0,jumpCd:0,climbCd:0,climbing:null,grounded:true,favor:cfg.pers==='career'?48:cfg.isPlayer||cfg.remote?32:28,cloak:0,campIdle:0,clutchT:0,lastGiftT:-999,emergUsed:0,
  pers:cfg.pers,P:PERS[cfg.pers]||PERS.hunter,ally:cfg.ally||0,state:'loot',mem:new Map(),windup:0,recover:0,strafe:Math.random()<.5?1:-1,strafeT:0,stuckT:0,detour:0,dx:0,dz:0,noise:0,hiding:false,lastX:0,lastZ:0,checkT:0,ambushSpot:null,kills:0};
 if(!isPlayer&&!cfg.noTag)e.tag=makeTag(e);if(e.weapon!=='fists')giveWeaponMesh(fig,e.weapon);return e;}
function aiLook(excl){const pool=AI_MODELS.filter(m=>!excl.includes(m));return {model:pick(pool),scale:rnd(.88,1.12),cloth:new THREE.Color().setHSL(Math.random(),rnd(.35,.75),rnd(.25,.55)).getHex(),skin:pick(SKINS),hair:new THREE.Color().setHSL(rnd(.02,.12),rnd(.3,.7),rnd(.08,.6)).getHex(),acc:pick(['none','backpack','quiver','bedroll','cape','sash']),accC:new THREE.Color().setHSL(Math.random(),.5,.35).getHex()};}
function charLook(c){const pal=PALETTES[custom.palette]||PALETTES[0];return {model:c.model,scale:c.scale,acc:custom.accOn===false?'none':(c.acc||'none'),accC:custom.accOn===false?c.accC:(pal.c),skin:c.skin,cloth:pal.c,hair:c.hair};}
function clearWorld(){ents.forEach(e=>scene.remove(e.fig));ents=[];clearAnimals();clearCamps();clearProjs();clearGifts();clearPlaceables();cancelPlaceMode(true);fortDismissed.clear();fortPromptCd=0;hideFortPrompt();}
function startGame(opts={}){
 audio();if(FLAT||lastFlat){FLAT=0;if(!opts.biome&&opts.keepArena){opts={...opts,keepArena:false};}}if(typeof gmPreBuild==='function')gmPreBuild(opts);
 if(opts.biome){rebuildArena(opts.biome,opts.seed|0);syncArenaSky();}
 else if(!opts.keepArena){const b=ARENAS[Math.floor(Math.random()*ARENAS.length)];rebuildArena(b.id,(Math.random()*0xffffffff)|0);syncArenaSky();}
 else if(!worldBuilt){rebuildArena(arenaId,ARENA_SEED);syncArenaSky();}
 clearWorld();spawnItems();zoneR=R;time=0;hazT=rnd(25,50);hazActive=false;STORM_START=40;deaths=[];pendingReel=[];activeReel=[];allianceOn=true;winner=null;wasNight=isNight();stopAnthem();simMode=!!opts.sim;practice=!!opts.practice;survK=practice?.08:1;paused=false;homeActive=false;
 let pc=CHARS[sel];let pName=(custom.name||'').trim().slice(0,14)||pc.name;let pLook=charLook(pc);let pCfg={...pc,name:pName,look:pLook,pers:'player'};
 if(opts.spectate){pc={...pc,d:0};pCfg={...pCfg,d:0,name:'Camera'};}
 if(opts.life){const L=opts.life;pc={name:L.name,d:L.d,hp:L.hp,spd:L.spd,str:L.str,stl:L.stl,weapon:L.weapon||'fists'};pName=L.name;pLook=L.look;pCfg={name:L.name,d:L.d,hp:L.hp,spd:L.spd,str:L.str,stl:L.stl,look:L.look,weapon:L.weapon||'fists',pers:'player'};}
 player=makeEnt(pCfg,true);ents.push(player);player.ghost=simMode||!!opts.spectate;player.lastCraft=null;if(opts.life)applyLifeStart(player,opts.life);try{localStorage.removeItem('ta_lastCraft');}catch(_){}player.ally=TEAM;player.order='follow';player.netName=opts.myName||pName;player.ammo=(WEAPONS[player.weapon]&&WEAPONS[player.weapon].ammoN)||0;if(!opts.life)player.favor=34;onlyOneAnnounced=false;clearGifts();nextGiftT=practice?25:rnd(120,170);aidCd=0;sleeveMat.color.setHex((PALETTES[custom.palette]||PALETTES[0]).c);
 const usedD=opts.spectate?[]:[pc.d],models=[pc.model];
 (opts.remotes||[]).forEach((r,k)=>{const c=CHARS[r.char]||CHARS[0];const e=makeEnt({...c,name:r.name||c.name,look:{model:c.model,scale:c.scale,acc:c.acc||'none',accC:c.accC,skin:c.skin,cloth:c.c,hair:c.hair},pers:'player',remote:true,conn:r.conn},false);e.ally=100+k;e.order='follow';e.inp={};r.ent=e;ents.push(e);usedD.push(c.d);models.push(c.model);});
 const names=FIRST.slice().sort(()=>Math.random()-.5);
 if(practice){for(let i=0;i<3;i++)spawnSpar(names[i]);const dum=[[24,-6],[24,0],[24,6],[30,-3],[30,3]];dum.forEach(([x,z])=>spawnDummy(x,z));}
 else{const others=[];for(let d=1;d<=12;d++)for(let k=0;k<2;k++)others.push(d);for(const d of usedD){const ix=others.indexOf(d);if(ix>=0)others.splice(ix,1);}
  others.forEach((d,i)=>{const career=d<=2||d===4;const pers=career?'career':pick(['hunter','scavenger','scavenger','hider','hider','hunter']);
   ents.push(makeEnt({name:names[i%names.length],d,hp:(career?rnd(105,130):rnd(80,115))|0,spd:rnd(.85,1.12),str:career?rnd(1.05,1.3):rnd(.8,1.15),stl:pers==='hider'?.8:.5,look:aiLook(models),pers,ally:career?1:0},false));});}
 const ring=ents.filter(e=>!e.isDummy);ring.forEach((e,i)=>{const a=i/ring.length*6.283;e.x=Math.cos(a)*17;e.z=Math.sin(a)*17;e.y=H(e.x,e.z);e.dir=Math.atan2(-e.x,-e.z);e.tx=e.x;e.tz=e.z;e.lastX=e.x;e.lastZ=e.z;});
 if(practice){player.x=16;player.z=0;player.dir=Math.PI/2;}
 yaw=player.dir+Math.PI;pitch=0;
 spawnAnimals();if(typeof v2AfterSpawn==='function')v2AfterSpawn(opts);
 if(simMode){running=true;return;}
 if(opts.spectate){specBegin(opts);return;}
 showGameUI();setCam();fpsLog=[];
 announce(`${arena.tag} ${arena.name} · Arena #${arenaCode(ARENA_SEED)}`);
 setTimeout(()=>announce(practice?'Practice: hit the dummies to the east!':'Let the Games begin!'),practice?0:2200);updateCount();
 if(practice)startTutorial();}
function showGameUI(){['select','end','home','online','pauseMenu','lifeMenu','lifeDist','lifeCustom','lifeStory'].forEach(s=>$(s).classList.add('hidden'));['hud','count','cross','mapwrap','pauseBtn','campBtn','aidBtn','invBtn'].forEach(s=>$(s).classList.remove('hidden'));if($('aidBtn'))$('aidBtn').style.display='';
 if(isTouch){$('touch').classList.remove('hidden');$('btns').classList.remove('hidden');hideKeysUI();}
 else{openKeysLegend(true);}
 renderer.domElement.style.display='block';running=true;$('hint').textContent=isTouch?'':'Click to lock mouse';}
function spawnSpar(name){const look=aiLook([]);const e=makeEnt({name:name||pick(FIRST),d:pick([3,5,6,8,10]),hp:70,spd:.85,str:.6,stl:.4,look,pers:'spar'},false);const a=rnd(0,6.28);e.x=Math.cos(a)*14;e.z=Math.sin(a)*14;e.y=H(e.x,e.z);e.tx=e.x;e.tz=e.z;ents.push(e);updateCount();return e;}
function spawnDummy(x,z){const g=new THREE.Group(),straw=new THREE.MeshStandardMaterial({color:0xc8a860,roughness:.9}),woodM=new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.9});
 const post=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,1.8,6),woodM);post.position.y=.9;const body=new THREE.Mesh(new THREE.CylinderGeometry(.32,.28,.8,8),straw);body.position.y=1.25;const head=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),straw);head.position.y=1.85;const arm=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.1,5),woodM);arm.rotation.z=Math.PI/2;arm.position.y=1.45;
 g.add(post,body,head,arm);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});g.userData={mats:[straw],h:1.9,mixer:{update(){}},acts:{}};const y=H(x,z);g.position.set(x,y,z);scene.add(g);
 const e={name:'Dummy',d:0,fig:g,isDummy:true,alive:true,hp:9999,maxhp:9999,x,z,y,dir:-Math.PI/2,weapon:'fists',str:1,stl:0,ally:0,noise:0,speed:0,flash:0,mem:new Map(),P:PERS.hider,kills:0};ents.push(e);return e;}
$('start').onclick=()=>startGame({practice:gameMode==='practice'});$('retry').onclick=()=>startGame({practice:gameMode==='practice'});
$('newchar').onclick=()=>{hideGameUI();$('end').classList.add('hidden');$('select').classList.remove('hidden');renderer.domElement.style.display='none';};
loadP.then(()=>{makeThumbs();$('start').disabled=false;$('start').textContent='Enter the Arena';setPreview();$('homeStatus').textContent='Each match rolls a random biome & layout';modelsReady=true;onReady();}).catch(e=>{$('start').textContent='Failed to load models';console.error(e);});
let msgT;const annLog=[];function announce(t){if(/night\s*(has\s+)?(fallen|falls|fall)|nightfall|dusk\s+has|darkness\s+falls/i.test(t||'')){annLog.push(Math.round(time)+'s [silenced night cue] '+t);return;}annLog.push(Math.round(time)+'s '+t);if(simMode)return;const m=$('msg');m.textContent=t;m.style.opacity=1;clearTimeout(msgT);msgT=setTimeout(()=>m.style.opacity=0,3000);}
function alive(){return ents.filter(e=>e.alive&&!e.ghost&&!e.isDummy);}
function updateCount(){if(!simMode){if(lifeMode&&!lifeArena){$('count').classList.add('hidden');}else{$('count').classList.remove('hidden');$('count').innerHTML=practice?`Practice: ${alive().length-1} sparring partners`:`Tributes remaining: ${alive().length}`;}}}
function kill(e,by){if(!e.alive)return;e.alive=false;e.deadT=0;const u=e.fig.userData;u.oneShot=0;playOnce(e.fig,'death',1.2);u.oneShot=99;if(e.tag)e.tag.visible=false;
 if(!simMode)setTimeout(()=>scene.remove(e.fig),8000);if(by&&by.kills!==undefined){by.kills++;by.favor=Math.min(100,(by.favor||0)+8+(by.isPlayer?4:0));}
 const fallen={t:Math.round(time),name:e.name,d:e.d,pers:e.pers,by:by?(by.name||by):'?',zone:zoneName(e.x,e.z)};
 deaths.push(fallen);if(!e.isDummy&&e.pers!=='spar')queueFallen(fallen);if(specMode&&!e.isDummy)specOnKill(e,by,fallen);
 if(e.weapon!=='fists'){const it=addItem(e.weapon,e.x+1,e.z);if(it)it.ammo=e.ammo|0;giveWeaponMesh(e.fig,null);}if(e.bag){e.bag.forEach((s,j)=>{const it=addItem(s.w,e.x+Math.cos(j*2.1)*1.2,e.z+Math.sin(j*2.1)*1.2);if(it)it.ammo=s.ammo;});e.bag=[];}if(!e.isDummy&&Math.random()<.38)addItem('scrap',e.x+rnd(-.6,.6),e.z+rnd(-.6,.6));
 if(!simMode)cannon();updateCount();
 if(practice&&e.pers==='spar')setTimeout(()=>{if(practice&&running)spawnSpar();},8000);
 if(NET.role==='host'){netBroadcast({t:'fallen',name:e.name,d:e.d,zone:fallen.zone,cannon:1});if(e.isRemote&&e.conn)netSend(e.conn,{t:'dead',by:by?(by.name||by):''});}
 if(e.isPlayer){camMode='third';setCam();return endGame(false,by);}
 /* no BOOM name banner — revealed at night remembrance */
 const al=alive();if(allianceOn&&al.length<=7){allianceOn=false;for(const t of ents)if(t.ally===1){t.ally=0;refreshTag(t);}announce("The Careers' alliance has broken!");}
 if(specMode){if(al.length<=1)specFinishSoon(al[0]||null);return;}
 checkTeamEnd();
 if(simMode&&al.length===1){winner=al[0];running=false;}
 else if(!practice&&al.length===1&&NET.role==='host'){netBroadcast({t:'over',winner:al[0].name});if(al[0].isPlayer)endGame(true);}
 else if(!practice&&player.alive&&!player.ghost&&al.length===1)endGame(true);}
function endGame(win,by){if(lifeArena&&LIFE){lifeFinishGames(win,by);return;}if(NET.role!=='host')running=false;$('pauseBtn').classList.add('hidden');$('tut').classList.add('hidden');$('retry').classList.toggle('hidden',!!NET.role);$('newchar').classList.toggle('hidden',!!NET.role);if(document.pointerLockElement)document.exitPointerLock();
 $('endTitle').textContent=win?'VICTOR!':'YOU DIED';$('endTitle').style.color=win?'#f5b942':'#e33';
 const mins=Math.floor(time/60),secs=Math.floor(time%60);
 $('final').innerHTML=win?`${player.name} of District ${player.d} wins the Games!<br>Survived ${mins}m ${secs}s · ${player.kills} kills`:`${practice?'Practice over':'Placed #'+(alive().length+1)+' of 24'} · survived ${mins}m ${secs}s${by?`<br>Killed by ${by.name||by}`:''}`;
 setTimeout(()=>{$('end').classList.remove('hidden');['touch','btns','cross','mapwrap'].forEach(s=>$(s).classList.add('hidden'));},win?600:1800);}
let gifts=[],giftId=0,nextGiftT=140,aidCd=0,giftsVer=0;
function clearGifts(){for(const g of gifts)if(g.m)scene.remove(g.m);gifts=[];giftId=0;giftsVer++;}
function chuteMesh(){const g=new THREE.Group();
 const silk=new THREE.MeshStandardMaterial({color:0xd8dee8,metalness:.55,roughness:.35,side:THREE.DoubleSide});
 const chute=new THREE.Mesh(new THREE.SphereGeometry(.55,10,6,0,Math.PI*2,0,Math.PI*.55),silk);chute.position.y=1.35;chute.scale.set(1.15,.55,1.15);
 const cordM=new THREE.MeshBasicMaterial({color:0xbbbbbb});for(let i=0;i<6;i++){const a=i/6*6.28;const c=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,1.1,3),cordM);c.position.set(Math.cos(a)*.35,.75,Math.sin(a)*.35);c.rotation.z=Math.cos(a)*.25;c.rotation.x=Math.sin(a)*.25;g.add(c);}
 const box=new THREE.Mesh(new THREE.BoxGeometry(.32,.22,.28),new THREE.MeshStandardMaterial({color:0x8a9098,metalness:.7,roughness:.4}));box.position.y=.12;box.castShadow=true;
 const ribbon=new THREE.Mesh(new THREE.BoxGeometry(.34,.04,.04),new THREE.MeshStandardMaterial({color:0xc9a227,metalness:.6,roughness:.35}));ribbon.position.y=.24;
 g.add(chute,box,ribbon);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}
function giftChime(){if(!ac){audio();if(!ac)return;}const t0=ac.currentTime;[[880,.12],[1100,.12],[1320,.18],[1760,.28]].forEach(([f,d],i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t0+i*.1);g.gain.exponentialRampToValueAtTime(.12,t0+i*.1+.03);g.gain.exponentialRampToValueAtTime(.0001,t0+i*.1+d);o.connect(g).connect(ac.destination);o.start(t0+i*.1);o.stop(t0+i*.1+d+.02);});}
function giftLabel(t){return({food:'rations',water:'water',medicine:'medicine',bandage:'bandages',ammo_arrow:'arrows',ammo_stone:'sling stones',shield:'a shield',spknife:'a sponsor knife',sword:'a sword',bow:'a bow',cloak:'a warm cloak',flask:'a water flask',axe:'an axe',trident:'a trident',mace:'a mace',knife:'a knife',scrap:'metal scrap',charcoal:'charcoal',resin:'resin'}[t]||t);}
function pickGiftContents(e,favor,emerg){const f=favor||0,need=[];
 if(e.hp/e.maxhp<.45||emerg)need.push('medicine','bandage');
 if(e.hunger<40||emerg)need.push('food','food');
 if(e.thirst<40||emerg)need.push('water','flask');
 if(arenaId==='tundra')need.push('cloak');
 if(arenaId==='desert')need.push('flask','water');
 if(e.weapon==='bow'&&(e.ammo|0)<4)need.push('ammo_arrow');
 if(e.weapon==='sling'&&(e.ammo|0)<4)need.push('ammo_stone');
 const tier=f>=75?3:f>=55?2:f>=35?1:0;
 const poolLow=['food','water','bandage','berries','scrap'];
 const poolMid=['food','water','medicine','bandage','ammo_arrow','ammo_stone','knife','cloak','flask','scrap','scrap','scrap','charcoal'];
 const poolHi=['medicine','shield','spknife','bow','sword','ammo_arrow','cloak','flask','axe','trident'];
 const pool=tier>=3?poolHi.concat(poolMid):tier>=2?poolMid.concat(poolHi.slice(0,4)):tier>=1?poolMid:poolLow;
 const out=[];const n=emerg?1:(tier>=2?2:1);
 for(let i=0;i<n;i++){const t=need.length&&Math.random()<.55?pick(need):pick(pool);out.push(t);need.splice(need.indexOf(t),1);}
 if(tier>=3&&Math.random()<.35&&!out.includes('spknife'))out[0]='spknife';
 return out;}
function dropGift(target,opts={}){if(!target||!target.alive||simMode&&!opts.force)return null;
 const ang=rnd(0,6.28),dist=rnd(3.5,7.5);let x=target.x+Math.cos(ang)*dist,z=target.z+Math.sin(ang)*dist;
 if(Math.hypot(x,z)>R-6){x=target.x;z=target.z+4;}
 const fav=target.favor||30;const contents=opts.contents||pickGiftContents(target,fav,!!opts.emerg);
 const m=simMode?null:chuteMesh();const gy=H(x,z);if(m){m.position.set(x,gy+18,z);scene.add(m);}
 const instant=!!opts.instant;const g={id:giftId++,x,z,y:instant?gy:gy+18,landY:gy,landed:instant,opened:false,contents,forEnt:target,m,spin:rnd(0,6),age:0};
 gifts.push(g);giftsVer++;target.lastGiftT=time;if(m&&instant){m.position.set(x,gy,z);const ch=m.children[0];if(ch&&ch.scale)ch.scale.y=.25;}
 if(!simMode){giftChime();const who=target.isPlayer||target===player?'your sponsors':(target.name+"'s sponsors");
  if(target.isPlayer||target===player||Math.hypot((player?player.x:0)-x,(player?player.z:0)-z)<40)announce(`A gift from ${who}!`);
  if(NET.role==='host')netBroadcast({t:'ann',text:`A gift from ${who}!`});}
 return g;}
function openGift(e,g){if(!g||g.opened)return;g.opened=true;giftsVer++;
 const labels=g.contents.map(giftLabel);
 for(const t of g.contents){
  if(WEAPONS[t]){acquireWeapon(e,t);}
  else if(t==='food'){e.hunger=Math.min(100,e.hunger+50);e.hp=Math.min(e.maxhp,e.hp+8);}
  else if(t==='water'||t==='flask'){e.thirst=Math.min(100,e.thirst+(t==='flask'?100:55));if(t==='flask')e.flask=1;}
  else if(t==='medicine')e.hp=Math.min(e.maxhp,e.hp+55);
  else if(t==='bandage'){e.hp=Math.min(e.maxhp,e.hp+25);e.cloth=(e.cloth||0)+0;}
  else if(t==='scrap')e.scrap=Math.min(8,(e.scrap||0)+1);
  else if(t==='charcoal')e.charcoal=Math.min(8,(e.charcoal||0)+1);
  else if(t==='resin')e.resin=Math.min(6,(e.resin||0)+1);
  else if(t==='ammo_arrow'){if(e.weapon==='bow')e.ammo=(e.ammo||0)+8;else{e.weapon='bow';e.ammo=8;if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,'bow');}}
  else if(t==='ammo_stone'){if(e.weapon==='sling')e.ammo=(e.ammo||0)+10;else{e.weapon='sling';e.ammo=10;if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,'sling');}}
  else if(t==='cloak')e.cloak=Math.max(e.cloak||0,200);
  else if(t==='berries'){e.hunger=Math.min(100,e.hunger+20);e.hp=Math.min(e.maxhp,e.hp+5);}
 }
 if(g.m){scene.remove(g.m);g.m=null;}
 gifts=gifts.filter(x=>x!==g);
 e.favor=Math.min(100,(e.favor||0)+3);
 const stolen=g.forEnt&&g.forEnt!==e;
 if(e.isPlayer){announce((stolen?'Stolen sponsor gift: ':'Sponsor gift: ')+labels.join(', '));tone(720,.12,'triangle',.14,1200);}
 else say(e,stolen?`Stole a parachute (${labels[0]})`:`Sponsor gift (${labels[0]})`);
 if(NET.role==='host')giftsVer++;}
function favorTick(dt){if(simMode||practice&&survK<.2){/* still track lightly in practice */}
 for(const e of ents){if(!e.alive||e.isDummy||e.ghost)continue;
  e.favor=e.favor??28;
  // survive slowly
  e.favor=Math.min(100,e.favor+dt*.035*(e.isHuman?1.15:1));
  // clutch: low HP while alive
  if(e.hp/e.maxhp<.28){e.favor=Math.min(100,e.favor+dt*.2);e.clutchT=(e.clutchT||0)+dt;}else e.clutchT=0;
  // camping forever penalty
  const camped=!!myCampNear(e,5)||e.sleeping||(e.state==='rest'&&e.speed<.2);
  if(camped){e.campIdle=(e.campIdle||0)+dt;if(e.campIdle>25)e.favor=Math.max(0,e.favor-dt*.08);}else e.campIdle=Math.max(0,(e.campIdle||0)-dt*2);
  // almost-died scare once per stretch
  if(e.hp/e.maxhp<.12&&!e.emergUsed){e.favor=Math.max(0,e.favor-4);e.emergUsed=1;}
  if(e.hp/e.maxhp>.4)e.emergUsed=0;
 }}
function giftTick(dt){if(simMode)return;if(lifeMode&&!lifeArena)return;if(NET.role==='client'){/* host owns drops; still animate */animateGifts(dt);return;}
 aidCd=Math.max(0,aidCd-dt);
 // drift / land
 animateGifts(dt);
 if(!running||!player||!player.alive)return;
 // scheduled gift for player
 if(!player.ghost&&time>=nextGiftT){nextGiftT=time+rnd(90,150);
  if((player.favor||0)>=28&&time- (player.lastGiftT||-999)>70)dropGift(player);}
 // emergency
 if(!player.ghost&&(player.hp/player.maxhp<.22||player.hunger<12||player.thirst<12)&&(player.favor||0)>=38&&time-(player.lastGiftT||-999)>45){
  dropGift(player,{emerg:true});nextGiftT=Math.max(nextGiftT,time+80);}
 // AI gifts (rarer; careers favored)
 if(Math.random()<dt*.015){const cands=ents.filter(e=>e.alive&&!e.isPlayer&&!e.isDummy&&!e.ghost&&time-(e.lastGiftT||-999)>100);
  if(cands.length){cands.sort((a,b)=>(b.favor||0)+(b.pers==='career'?20:0)-((a.favor||0)+(a.pers==='career'?20:0)));
   const t=cands[0];if((t.favor||0)+(t.pers==='career'?15:0)>30)dropGift(t);}}
 // AI grab nearby landed gifts
 for(const e of ents){if(!e.alive||e.isPlayer||e.isDummy||e.isRemote)continue;if(Math.random()>dt*1.2)continue;
  for(const g of gifts.slice()){if(g.landed&&!g.opened&&Math.hypot(g.x-e.x,g.z-e.z)<2.5){openGift(e,g);break;}}}
}
function animateGifts(dt){for(const g of gifts){if(g.opened)continue;g.age+=dt;g.spin+=dt*.6;
  if(!g.landed){g.y-=dt*3.2;if(g.y<=g.landY+.05){g.y=g.landY;g.landed=true;giftsVer++;}
   else{g.x+=Math.sin(g.age*1.3)*.015;g.z+=Math.cos(g.age*1.1)*.015;}}
  if(g.m){g.m.position.set(g.x,g.y,g.z);g.m.rotation.y=g.spin;if(g.landed){const ch=g.m.children[0];if(ch&&ch.scale)ch.scale.y=.25;}}}}
function requestAid(){if(lifeMode&&!lifeArena){announce('No sponsors out here — only inside the arena.');return;}if(specMode)return;if(!player||!player.alive||aidCd>0||NET.role==='client'){if(NET.role==='client'){netSend(NET.conn,{t:'aid'});return;}if(aidCd>0)return announce('Sponsors need time…');return;}
 const cost=18;if((player.favor||0)<cost+5)return announce('Not enough sponsor favor');
 player.favor-=cost;aidCd=75;
 const chance=.35+player.favor*.005;if(Math.random()<chance){dropGift(player);announce('Your plea was heard…');}else announce('No gift this time — favor spent');}
function giftSnap(){return gifts.filter(g=>!g.opened).map(g=>[g.id,q(g.x),q(g.z),q(g.y),g.landed?1:0,ents.indexOf(g.forEnt),g.contents.join(',')]);}
function clientGifts(arr){const seen=new Set();for(const [id,x,z,y,landed,fi,cont] of arr){seen.add(id);let g=gifts.find(k=>k.id===id);
  if(!g){const m=chuteMesh();m.position.set(x,y,z);scene.add(m);g={id,x,z,y,landY:H(x,z),landed:!!landed,opened:false,contents:(cont||'food').split(','),forEnt:ents[fi]||null,m,spin:0,age:0};gifts.push(g);}
  g.x=x;g.z=z;g.y=y;g.landed=!!landed;if(g.m)g.m.position.set(x,y,z);}
 for(let i=gifts.length-1;i>=0;i--)if(!seen.has(gifts[i].id)){if(gifts[i].m)scene.remove(gifts[i].m);gifts.splice(i,1);}}

let projs=[];
function clearProjs(){for(const p of projs)if(p.m)scene.remove(p.m);projs=[];}
function projMesh(kind){if(kind==='arrow'||kind==='throwspear'){const g=new THREE.Group();const s=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,.55,5),wood);s.rotation.x=Math.PI/2;const tip=new THREE.Mesh(new THREE.ConeGeometry(.04,.12,5),metal);tip.rotation.x=Math.PI/2;tip.position.z=.32;g.add(s,tip);return g;}
 if(kind==='throwknife'){const b=new THREE.Mesh(new THREE.BoxGeometry(.03,.01,.28),metal);return b;}
 const s=new THREE.Mesh(new THREE.SphereGeometry(.06,6,5),new THREE.MeshStandardMaterial({color:0x888}));return s;}
function fireProj(a,w){const ammo=a.ammo|0;if(ammo<=0){if(w.fallback){a.weapon=w.fallback;a.ammo=0;if(a.isPlayer){announce('Out of ammo — switching to '+WEAPONS[w.fallback].n);setWeaponModel();}else giveWeaponMesh(a.fig,a.weapon);}else if(a.isPlayer)announce('Out of ammo!');return;}
 a.ammo=ammo-1;a.cd=w.cd;a.swing=.25;a.noise=w.noise||10;
 if(!simMode)playOnce(a.fig,'slash',.4);if(a.isPlayer||a.isHuman)attackSfx(a.weapon,'swing');
 const fx=Math.sin(a.dir),fz=Math.cos(a.dir);const kind=w.ammo||(w.thrown?a.weapon:'stone');
 const m=simMode?null:projMesh(kind);if(m){m.position.set(a.x,a.y+1.3,a.z);m.rotation.y=a.dir;scene.add(m);}
 projs.push({m,x:a.x,y:a.y+1.35,z:a.z,vx:fx*(w.speed||30),vz:fz*(w.speed||30),life:1.8,dmg:w.dmg*a.str*rnd(.9,1.1),owner:a,kind,...(w.thrown?{drop:a.weapon,dropAmmo:1,dropP:.65,thrown:1}:{})});}
function stepProjs(dt){for(let i=projs.length-1;i>=0;i--){const p=projs[i];p.life-=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;if(p.grav){p.vy-=p.grav*dt;p.y+=p.vy*dt;}else p.y-=1.2*dt;
  if(p.m){p.m.position.set(p.x,p.y,p.z);p.m.rotation.y=Math.atan2(p.vx,p.vz);if(p.grav)p.m.rotation.x=-Math.atan2(p.vy,Math.hypot(p.vx,p.vz));}
  let hit=null;for(const e of ents){if(e===p.owner||!e.alive||e.ghost||(p.owner.ally&&e.ally===p.owner.ally))continue;if(Math.hypot(e.x-p.x,e.z-p.z)<1.0&&Math.abs((e.y||0)+1-p.y)<1.6){hit=e;break;}}
  if(!hit){for(const an of animals){if(!an.alive)continue;if(Math.hypot(an.x-p.x,an.z-p.z)<.9&&Math.abs((an.y??H(an.x,an.z))+.6-p.y)<1.4){hitAnimal(an,p.dmg,p.owner);p.life=0;p.hitAt=[an.x+rnd(-.4,.4),an.z+rnd(-.4,.4)];break;}}}
  if(hit){applyHit(p.owner,hit,p.dmg,Math.sin(Math.atan2(p.vx,p.vz)),Math.cos(Math.atan2(p.vx,p.vz)));p.life=0;p.hitAt=[hit.x+rnd(-.5,.5),hit.z+rnd(-.5,.5)];if(p.thrown&&(p.owner.isPlayer||hit.isPlayer))attackSfx(p.kind,'hit');}
  const gy=H(p.x,p.z);if(p.life<=0||p.y<gy-.2||(p.grav&&p.y<=gy+.05)){if(p.m)scene.remove(p.m);if(p.drop){const [dx,dz]=p.hitAt||[p.x,p.z];projDrop(p,dx,dz);}projs.splice(i,1);}}}
function applyHit(a,best,dmg,fx,fz){if(best&&best.isLifeNpc){if(a&&a.isPlayer)announce(best.lifeId?"They're family.":lifeScene==='training'?'Not here. The trainers are watching.':'Not here. A Peacekeeper is watching.');return;}if(specMode&&a&&best&&!best.isDummy)specOnHit(a,best,dmg);const blocked=!!(best.blocking||(best.weapon==='shield'&&best.blockHeld));
 if(blocked){dmg*=.25;if(a.isPlayer||best.isPlayer)attackSfx(a.weapon,'block');}
 dmg*=(best.isHuman?.55:1);if(best.armor)dmg*=1-best.armor;if(best.isDummy){best.flash=.25;best.lastDmg=dmg;if(a&&a.isPlayer&&typeof trainOnHit==='function')trainOnHit(best,dmg);if(a.isPlayer){bubble(best,Math.round(dmg)+' dmg','#a01818');attackSfx(a.weapon,'hit');}tutEvent('hit');return;}
 best.hp-=dmg;best.flash=.2;best.x+=(fx||0)*.45;best.z+=(fz||0)*.45;
 if((a.poisonCoat||0)>0&&!blocked){a.poisonCoat--;best.poisonT=Math.max(best.poisonT||0,6);if(a.isPlayer)announce(a.poisonCoat?'☠ Poison tip applied':'☠ Poison tip worn off');}
 if(a.isHuman){a.lastHit=best;a.lastHitT=time;best.hitByPlayer=(best.hitByPlayer||0)+1;best.lastHitBy=a;}if(best.isHuman){best.lastAttacker=a;best.lastAttackT=time;}
 if(!best.isPlayer){remember(best,a,true);if(best.state!=='flee')best.target=a;}
 if(!blocked&&(best.isPlayer||a.isPlayer||a.isHuman))attackSfx(a.weapon,'hit');
 if(best.hp<=0)kill(best,a);}
function attack(a){if(a.cd>0||!a.alive||a.blocking)return;const w=WEAPONS[a.weapon];if(!w)return;
 if(w.ranged){fireProj(a,w);return;}
 a.cd=w.cd;a.swing=.3;a.noise=22;
 if(!simMode)playOnce(a.fig,a.weapon==='fists'?'punch':'slash',Math.max(.35,w.cd*.9));
 const fx=Math.sin(a.dir),fz=Math.cos(a.dir);let best=null,bd=1e9;
 for(const e of ents){if(e===a||!e.alive||e.ghost||(a.ally&&e.ally===a.ally))continue;const dx=e.x-a.x,dz=e.z-a.z,d=Math.hypot(dx,dz);if(d>w.rng+.4)continue;if((dx*fx+dz*fz)/(d||1)<.4)continue;if(d<bd){bd=d;best=e;}}
 {const an=animalInFront(a,fx,fz,w.rng+.4,best?bd:1e9);if(an){if(a.isPlayer||a.isHuman)attackSfx(a.weapon,'swing');const dmg=w.dmg*a.str*rnd(.85,1.15)*(a.ambushBonus?1.6:1);a.ambushBonus=false;if(a.isHuman){a.lastAnimal=an;a.lastAnimalT=time;}hitAnimal(an,dmg,a);if(a.isPlayer||a.isHuman){attackSfx(a.weapon,'hit');hitAnimalSfx();}return;}}
 if(!best&&a.weapon==='axe'&&a.isHuman&&chopTree(a)){if(a.isPlayer)attackSfx('axe','hit');return;}
 if(best){if(a.isPlayer||a.isHuman)attackSfx(a.weapon,'swing');const dmg=w.dmg*a.str*rnd(.85,1.15)*(a.ambushBonus?1.6:1);a.ambushBonus=false;applyHit(a,best,dmg,fx,fz);}
 else if(a.isPlayer||a.isHuman)attackSfx(a.weapon,'whiff');}
function nearWater(e){for(const[dx,dz]of[[0,0],[2,0],[-2,0],[0,2],[0,-2]])if(H(e.x+dx,e.z+dz)<WL)return true;return false;}
function pickup(e){if(lifeMode||lifeScene==='train'){if(e===player&&lifeInteract())return true;if(lifeScene==='train')return false;}
 // sponsor parachute first
 let bg=null,bgd=2.8;for(const g of gifts){if(!g.landed||g.opened)continue;const d=Math.hypot(g.x-e.x,g.z-e.z);if(d<bgd){bgd=d;bg=g;}}
 if(bg){openGift(e,bg);return true;}
 let best=null,bd=2.6;for(const it of items){if(!e.isHuman&&it.type==='sticks')continue;if(e.isHuman&&(it.type==='sticks'||it.type==='log')&&(e.wood||0)>=woodMax(e))continue;const d=Math.hypot(it.x-e.x,it.z-e.z);if(d<bd){bd=d;best=it;}}
 if(best){scene.remove(best.m);items.splice(items.indexOf(best),1);itemsVer++;const t=best.type;
  if(WEAPONS[t]){acquireWeapon(e,t,best.ammo);}
  else if(storeConsumable(e,t)){}
  else if(t==='log'){e.wood=Math.min(woodMax(e),(e.wood||0)+1);say(e,`Picked up wood (🪵 ${e.wood})`);}
  else if(t==='fiber'){e.fiber=Math.min(FIBER_MAX,(e.fiber||0)+1);say(e,`Plant fiber (🌾 ${e.fiber})`);}
  else if(t==='cloth'){e.cloth=Math.min(CLOTH_MAX,(e.cloth||0)+1);say(e,`Cloth (🩹 ${e.cloth})`);}
  else if(t==='rope'){e.rope=(e.rope||0)+1;say(e,`Rope (🪢 ${e.rope})`);}
  else if(t==='jerky'){e.hunger=Math.min(100,e.hunger+40);say(e,'Ate jerky');}
  else if(t==='berries'){e.hunger=Math.min(100,e.hunger+20);e.hp=Math.min(e.maxhp,e.hp+5);if(e.isHuman)e.fiber=Math.min(FIBER_MAX,(e.fiber||0)+2);if(e.isPlayer)announce('Ate berries · +2 fiber (🌾 '+e.fiber+')');}
  else if(t==='hide'){e.hide=Math.min(HIDE_MAX,(e.hide||0)+1);say(e,`Animal hide (🟫 ${e.hide})`);}
  else if(t==='food'){e.hunger=Math.min(100,e.hunger+45);e.hp=Math.min(e.maxhp,e.hp+10);if(e.isPlayer)announce('Ate rations');}
  else if(t==='meat'){if(e.isHuman){if((e.meat||0)<MEAT_MAX){e.meat=(e.meat||0)+1;say(e,`Raw meat (🍖 ${e.meat}) – cook it at a campfire`);}else{e.hunger=Math.min(100,e.hunger+15);say(e,'Pack full – ate raw meat (+15)');}}else{e.hunger=Math.min(100,e.hunger+30);e.hp=Math.min(e.maxhp,e.hp+6);}}
  else if(t==='sticks'){e.wood=Math.min(woodMax(e),(e.wood||0)+2+(e.lifeTag==='lumber'?2:0));say(e,`Gathered sticks (🪵 ${e.wood})`);}
  else if(t==='water'){e.thirst=Math.min(100,e.thirst+50);if(e.isPlayer)announce('Drank water');}
  else if(t==='medicine'){e.hp=Math.min(e.maxhp,e.hp+55);if(e.isPlayer)announce('Used medicine (+55 HP)');}
  else if(t==='bandage'){if(e.hp>=e.maxhp-2){e.cloth=Math.min(CLOTH_MAX,(e.cloth||0)+1);if(e.isPlayer)announce('Saved cloth scrap (🩹 '+(e.cloth)+')');}else{e.hp=Math.min(e.maxhp,e.hp+25);if(e.isPlayer)announce('Applied bandage (+25 HP)');}}
  else if(t==='ammo_arrow'){if(e.weapon==='bow'){e.ammo=(e.ammo||0)+8;if(e.isPlayer)announce('Arrows +8');}else{e.weapon='bow';e.ammo=8;if(e.isPlayer){announce('Bow with arrows');setWeaponModel();}else giveWeaponMesh(e.fig,'bow');}}
  else if(t==='ammo_stone'){if(e.weapon==='sling'){e.ammo=(e.ammo||0)+10;if(e.isPlayer)announce('Stones +10');}else{e.weapon='sling';e.ammo=10;if(e.isPlayer){announce('Sling with stones');setWeaponModel();}else giveWeaponMesh(e.fig,'sling');}}
  else if(t==='cloak'){e.cloak=Math.max(e.cloak||0,180);if(e.isPlayer)announce('Warm cloak — protected from cold awhile');}
  else if(t==='flask'){e.thirst=100;e.flask=Math.max(e.flask||0,1);if(e.isPlayer)announce('Sponsor flask — thirst restored');}
  else if(t==='scrap'){e.scrap=Math.min(8,(e.scrap||0)+1);say(e,`Metal scrap (⚙ ${e.scrap})`);}
  else if(t==='charcoal'){e.charcoal=Math.min(8,(e.charcoal||0)+1);say(e,`Charcoal (⬛ ${e.charcoal})`);}
  else if(t==='resin'){e.resin=Math.min(6,(e.resin||0)+1);say(e,`Tree resin (🟤 ${e.resin})`);}
  if(e.isPlayer)tone(660,.1,'triangle',.15,990);return true;}
 // relocate placeables / camp gadgets / resume held
 if(e.heldPlace&&!placeMode){return resumeHeldPlace(e);}
 {const ch=placeables.find(p=>p.kind==='chest'&&ownsPlace(e,p)&&Math.hypot(p.x-e.x,p.z-e.z)<2.2);if(ch){ch.store=ch.store||{wood:0,meat:0,cloth:0,fiber:0};const has=(e.wood||0)+(e.meat||0)+(e.cloth||0)+(e.fiber||0);if(has>0){for(const k in ch.store){ch.store[k]+=e[k]||0;e[k]=0;}say(e,`📦 Stashed in chest (🪵${ch.store.wood} 🍖${ch.store.meat} 🩹${ch.store.cloth} 🌾${ch.store.fiber})`);}else{e.wood=Math.min(woodMax(e),ch.store.wood);ch.store.wood-=e.wood;e.meat=ch.store.meat;e.cloth=ch.store.cloth;e.fiber=ch.store.fiber;ch.store.meat=ch.store.cloth=ch.store.fiber=0;say(e,'📦 Took items from chest');}return true;}}
 const pp=nearestPickablePlace(e);if(pp)return pickupPlaceable(e,pp);
 const cg=nearestCampPickup(e);if(cg)return pickupCampGadget(e,cg);
 if(nearWater(e)&&e.rod&&e.isHuman&&(e.fishT||0)<time&&e.thirst>80){e.fishT=time+2.5;if(Math.random()<(e.lifeTag==='fish'?.75:.45)){e.hunger=Math.min(100,e.hunger+30+(e.lifeTag==='fish'?15:0));say(e,'🎣 Caught a fish! (+'+(e.lifeTag==='fish'?45:30)+' food)');}else say(e,'🎣 Nothing biting…');return true;}
 if(nearWater(e)){e.thirst=Math.min(100,e.thirst+35);if(e.isPlayer){announce('You drink from the water');tone(500,.15,'sine',.12,300);}return true;}
 if(e.isHuman&&arenaId!=='urban'&&!e.climbing&&(e.y||0)<H(e.x,e.z)+.6){if((e.fiberT||0)>time)return false;e.fiberT=time+1.2;if((e.fiber||0)>=FIBER_MAX){say(e,'Fiber pouch full');return true;}const ok=Math.random()<(arenaId==='desert'?.45:.8);if(ok){e.fiber=(e.fiber||0)+1;say(e,`Pulled plant fiber (🌾 ${e.fiber})`);if(e.isPlayer)tone(420,.06,'triangle',.08,520);}else say(e,'No usable fiber here');return true;}
 return false;}
// ---------- inventory + throwing ----------
const BAG_MAX=3,STORE_MAX=6,THROWABLE=new Set(['knife','spear','spknife','trident','throwknife','throwspear']);
let invOpen=false,invPausedUs=false;
function equipRaw(e,t,ammo){e.weapon=t;e.ammo=ammo|0;if(e.isPlayer)setWeaponModel();else if(!simMode&&e.fig)giveWeaponMesh(e.fig,t==='fists'?null:t);}
function acquireWeapon(e,t,ammo){const W=WEAPONS[t];ammo=ammo??(W.ammoN||0);
 if(!e.isHuman){if(e.weapon!=='fists'&&e.weapon!=='shield'&&e.weapon!==t)addItem(e.weapon,e.x+.8,e.z+.8);equipRaw(e,t,ammo);return;}
 const b=e.bag||(e.bag=[]);
 if(W.ammoN&&e.weapon===t){e.ammo=(e.ammo|0)+ammo;say(e,`${W.n} +${ammo} (${e.ammo})`);return;}
 const same=W.ammoN&&b.find(s=>s.w===t);if(same){same.ammo+=ammo;say(e,`${W.n} +${ammo} in inventory`);return;}
 if(e.weapon==='fists'){equipRaw(e,t,ammo);say(e,'Picked up '+W.n+(ammo?` (${ammo})`:''));return;}
 if(b.length<BAG_MAX){b.push({w:t,ammo});say(e,`${W.n} stored in inventory (${b.length+1}/${BAG_MAX+1})`);return;}
 const it=addItem(e.weapon,e.x+.8,e.z+.8);if(it)it.ammo=e.ammo|0;equipRaw(e,t,ammo);say(e,`Inventory full — swapped for ${W.n}`);}
function nextWeapon(e){const b=e.bag||[];if(b.length){const s=b.shift();equipRaw(e,s.w,s.ammo);}else equipRaw(e,'fists',0);}
function cycleWeapon(e){const b=e.bag||[];if(!b.length)return false;const s=b.shift();if(e.weapon!=='fists')b.push({w:e.weapon,ammo:e.ammo|0});equipRaw(e,s.w,s.ammo);say(e,'Equipped '+WEAPONS[s.w].n);return true;}
function storeConsumable(e,t){// returns true if item was stored instead of consumed
 if(!e.isHuman)return false;const k={food:'food',water:'drink',medicine:'meds',bandage:'bandages',jerky:'jerky'}[t];if(!k)return false;
 if(t==='jerky'){e.jerky=(e.jerky|0)+1;say(e,`Jerky (🥩 ${e.jerky})`);return true;}
 const full=t==='food'?e.hunger>70:t==='water'?e.thirst>70:e.hp>=e.maxhp-(t==='medicine'?10:2);
 if(!full||(e[k]|0)>=STORE_MAX)return false;e[k]=(e[k]|0)+1;say(e,`Saved ${INV_CONS[k].n.toLowerCase()} to inventory (${e[k]})`);return true;}
const INV_CONS={food:{n:'Rations',ic:'🥫',use:e=>{e.hunger=Math.min(100,e.hunger+45);e.hp=Math.min(e.maxhp,e.hp+10);return 'Ate rations';},item:'food'},
 drink:{n:'Water',ic:'💧',use:e=>{e.thirst=Math.min(100,e.thirst+50);return 'Drank water';},item:'water'},
 meds:{n:'Medicine',ic:'💊',use:e=>{e.hp=Math.min(e.maxhp,e.hp+55);return 'Used medicine (+55 HP)';},item:'medicine'},
 bandages:{n:'Bandage',ic:'🩹',use:e=>{e.hp=Math.min(e.maxhp,e.hp+25);return 'Applied bandage (+25 HP)';},item:'bandage'},
 jerky:{n:'Jerky',ic:'🥩',use:e=>{e.hunger=Math.min(100,e.hunger+40);e.hp=Math.min(e.maxhp,e.hp+6);return 'Ate jerky';},item:'jerky'},
 meat:{n:'Raw meat',ic:'🍖',use:e=>{eatMeat(e,false);return 'Ate raw meat';},item:'meat'}};
const INV_MATS={wood:{n:'Wood',ic:'🪵',item:'log'},fiber:{n:'Fiber',ic:'🌾',item:'fiber'},cloth:{n:'Cloth',ic:'🧵',item:'cloth'},hide:{n:'Hide',ic:'🟫',item:'hide'},rope:{n:'Rope',ic:'🪢',item:'rope'},scrap:{n:'Scrap',ic:'⚙',item:'scrap'},charcoal:{n:'Charcoal',ic:'⬛',item:'charcoal'},resin:{n:'Resin',ic:'🟤',item:'resin'}};
function gearList(e){const g=[];if(e.backpack)g.push('🎒 Backpack');if(e.armor)g.push('🛡 Armor');if(e.waterskin)g.push('💧 Waterskin');if(e.rod)g.push('🎣 Fishing rod');if(e.quiverC)g.push('🏹 Quiver');if((e.cloak||0)>0)g.push('🧥 Cloak');if(e.flask)g.push('⚗ Flask');if(e.torchUntil&&e.torchUntil>time)g.push('🔥 Torch');return g;}
function invAction(e,a,k,i){if(!e||!e.alive)return false;const b=e.bag||(e.bag=[]);
 if(a==='equip'){const s=b[i];if(!s)return false;b.splice(i,1);if(e.weapon!=='fists')b.splice(i,0,{w:e.weapon,ammo:e.ammo|0});equipRaw(e,s.w,s.ammo);say(e,'Equipped '+WEAPONS[s.w].n);return true;}
 if(a==='holster'){if(e.weapon==='fists'||b.length>=BAG_MAX)return false;b.unshift({w:e.weapon,ammo:e.ammo|0});equipRaw(e,'fists',0);say(e,'Weapon put away');return true;}
 if(a==='cycle')return cycleWeapon(e);
 if(a==='dropw'){let w,am;if(i<0){if(e.weapon==='fists')return false;w=e.weapon;am=e.ammo|0;nextWeapon(e);}else{const s=b[i];if(!s)return false;b.splice(i,1);w=s.w;am=s.ammo;}
  const it=addItem(w,e.x+Math.sin(e.dir)*1.1,e.z+Math.cos(e.dir)*1.1);if(it)it.ammo=am;say(e,'Dropped '+WEAPONS[w].n);return true;}
 if(a==='use'){const c=INV_CONS[k];if(!c||!((e[k]|0)>0))return false;if(k==='meat'){if(!eatMeat(e,false))return false;say(e,'Ate raw meat');return true;}e[k]--;say(e,c.use(e));return true;}
 if(a==='drop'){const c=INV_CONS[k]||INV_MATS[k];if(!c||!((e[k]|0)>0))return false;e[k]--;addItem(c.item,e.x+Math.sin(e.dir)*1.1+rnd(-.3,.3),e.z+Math.cos(e.dir)*1.1+rnd(-.3,.3));say(e,'Dropped '+c.n.toLowerCase());return true;}
 return false;}
function invSnap(e){return {b:(e.bag||[]).map(s=>[s.w,s.ammo|0]),f:e.food|0,d:e.drink|0,md:e.meds|0,bd:e.bandages|0,jk:e.jerky|0,g:gearList(e),hp:e.heldPlace?e.heldPlace.kind||'':''};}
function applyInv(e,v){e.bag=(v.b||[]).map(([w,ammo])=>({w,ammo}));e.food=v.f;e.drink=v.d;e.meds=v.md;e.bandages=v.bd;e.jerky=v.jk;e._gear=v.g||[];e._held=v.hp||'';if(invOpen)renderInv();}
function cmdInv(a,k,i){if(!player)return;if(NET.role==='client'){netSend(NET.conn,{t:"inv",a,k,i});setTimeout(()=>invOpen&&renderInv(),250);return;}if(invAction(player,a,k,i))tone(560,.06,'triangle',.08,700);if(invOpen)renderInv();}
function renderInv(){const el=$('invPanel');if(!el||!player)return;const e=player,b=e.bag||[],cl=NET.role==='client';const W=w=>WEAPONS[w];
 const amm=(w,a)=>W(w).ammoN||w==='bow'||w==='sling'?` <small>×${a|0}</small>`:'';
 let h=`<div class="ih"><b>🎒 INVENTORY</b><span>${isTouch?'':'<kbd>I</kbd> close · <kbd>Q</kbd> swap · <kbd>T</kbd> throw'}</span><button id="invClose">✕</button></div><div class="ib">`;
 h+=`<div class="is">Weapons <small>(${(e.weapon!=='fists'?1:0)+b.length}/${BAG_MAX+1})</small></div><div class="ig">`;
 h+=`<div class="ic eq"><div class="in">${W(e.weapon).n}${amm(e.weapon,e.ammo)}</div><div class="it">Equipped${THROWABLE.has(e.weapon)?' · throwable':''}</div><div class="ia">${e.weapon!=='fists'?`<button data-a="holster">Stow</button><button data-a="dropw" data-i="-1">Drop</button>`:''}</div></div>`;
 for(let i=0;i<BAG_MAX;i++){const s=b[i];h+=s?`<div class="ic"><div class="in">${W(s.w).n}${amm(s.w,s.ammo)}</div><div class="it">Slot ${i+2}${THROWABLE.has(s.w)?' · throwable':''}</div><div class="ia"><button data-a="equip" data-i="${i}">Equip</button><button data-a="dropw" data-i="${i}">Drop</button></div></div>`:`<div class="ic em"><div class="in">—</div><div class="it">Empty slot ${i+2}</div></div>`;}
 h+=`</div><div class="is">Food · water · medicine</div><div class="ig">`;let any=0;
 for(const k in INV_CONS){const n=e[k]|0;if(!n)continue;any=1;const c=INV_CONS[k];h+=`<div class="ic"><div class="in">${c.ic} ${c.n} <small>×${n}</small></div><div class="ia"><button data-a="use" data-k="${k}">${k==='drink'?'Drink':k==='meds'||k==='bandages'?'Use':'Eat'}</button><button data-a="drop" data-k="${k}">Drop</button></div></div>`;}
 if(!any)h+=`<div class="ie">Nothing stored. Rations, water, medicine and bandages are saved here when you're already full.</div>`;
 h+=`</div><div class="is">Materials</div><div class="ig">`;any=0;
 for(const k in INV_MATS){const n=e[k]|0;if(!n)continue;any=1;const c=INV_MATS[k];h+=`<div class="ic"><div class="in">${c.ic} ${c.n} <small>×${n}</small></div><div class="ia"><button data-a="drop" data-k="${k}">Drop 1</button></div></div>`;}
 if(!any)h+=`<div class="ie">No materials yet.</div>`;
 const gear=cl?(e._gear||[]):gearList(e),held=cl?e._held:(e.heldPlace&&(e.heldPlace.kind||'item'));
 h+=`</div><div class="is">Gear & placeables</div><div class="ig">`;
 if(held)h+=`<div class="ic"><div class="in">📦 ${String(held).replace(/^\w/,c=>c.toUpperCase())}</div><div class="it">Carried placeable</div><div class="ia"><button data-a="place">Place</button></div></div>`;
 for(const g of gear)h+=`<div class="ic"><div class="in">${g}</div><div class="it">Crafted gear</div></div>`;
 if(!held&&!gear.length)h+=`<div class="ie">No crafted gear yet — open the camp menu (C) to craft.</div>`;
 h+=`</div></div>`;if(el._h===h)return;el._h=h;const sb=el.querySelector('.ib'),st=sb?sb.scrollTop:0;el.innerHTML=h;const nb=el.querySelector('.ib');if(nb)nb.scrollTop=st;
 $('invClose').onclick=ev=>{ev.stopPropagation();closeInv();};
 el.querySelectorAll('button[data-a]').forEach(bt=>{const f=ev=>{ev.preventDefault();ev.stopPropagation();const a=bt.dataset.a;if(a==='place'){closeInv();cmdUse();return;}cmdInv(a,bt.dataset.k,bt.dataset.i!=null?+bt.dataset.i:undefined);};bt.addEventListener('click',f);});}
function openInv(){if(!running||invOpen||!player||!player.alive)return;if(mapOpen)closeFullMap();invOpen=true;$('invPanel').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();
 if(!NET.role&&!paused){paused=true;invPausedUs=true;}else invPausedUs=false;renderInv();}
function closeInv(){if(!invOpen)return;invOpen=false;$('invPanel')._h='';$('invPanel').classList.add('hidden');if(invPausedUs){paused=false;}invPausedUs=false;}
function toggleInv(){if(invOpen)closeInv();else openInv();}
// thrown melee weapons: arc projectile, sticks where it lands, can be picked back up
function throwWeapon(a,elev){if(!a||!a.alive||a.cd>0||a.climbing||a.blocking||a.sleeping)return false;const w=a.weapon;if(!THROWABLE.has(w))return false;
 const W=WEAPONS[w];if(W.ranged){attack(a);return true;}
 a.cd=.9;a.swing=.3;a.noise=Math.max(a.noise||0,12);if(!simMode&&a.fig)playOnce(a.fig,'slash',.5);
 const sp=(w==='spear'||w==='trident')?25:21,el=THREE.MathUtils.clamp(elev??.12,-.35,.95),fx=Math.sin(a.dir),fz=Math.cos(a.dir),hs=Math.cos(el)*sp;
 let m=null;if(!simMode){m=weaponMesh(w);const g=new THREE.Group();g.add(m);g.rotation.order='YXZ';scene.add(g);m=g;}
 projs.push({m,x:a.x+fx*.6,y:(a.y||H(a.x,a.z))+1.5,z:a.z+fz*.6,vx:fx*hs,vz:fz*hs,vy:Math.sin(el)*sp,grav:9.8,life:4,dmg:W.dmg*1.35*a.str*rnd(.9,1.1),owner:a,kind:w,drop:w,dropAmmo:0,dropP:1,thrown:1});
 if(a.isPlayer||a.isHuman||Math.hypot(a.x-(player?player.x:0),a.z-(player?player.z:0))<40)attackSfx&&attackSfx(w,'swing');
 nextWeapon(a);if(a.isHuman)say(a,`Threw ${W.n}`+(a.weapon!=='fists'?` · now ${WEAPONS[a.weapon].n}`:''));return true;}
function projDrop(p,x,z){if(!p.drop||Math.random()>p.dropP)return;const it=addItem(p.drop,x,z);if(!it)return;it.ammo=p.dropAmmo;
 if(it.m&&p.thrown){it.stuck=1;it.m.rotation.order='YXZ';it.m.rotation.set(.95,Math.atan2(p.vx,p.vz),0);it.m.position.y+=.42;}}
function cmdThrow(){if(specMode||!player||!player.alive||placeMode)return;tutEvent&&tutEvent('throw');if(NET.role==='client'){netSend(NET.conn,{t:"throw",el:pitch+.12});return;}throwWeapon(player,pitch+.12);}
function aiThrowElev(a,t,sp){const d=Math.hypot(t.x-a.x,t.z-a.z);return .5*Math.asin(Math.min(1,9.8*d/(sp*sp)))+((t.y||0)-(a.y||0))/Math.max(4,d)*.6;}
// client-side visual of host projectiles
let clientPj=[];function clientProjs(arr){arr=arr||[];for(let i=0;i<Math.max(arr.length,clientPj.length);i++){const s=arr[i],c=clientPj[i];
 if(!s){if(c)scene.remove(c.m);continue;}if(!c||c.k!==s[0]){if(c)scene.remove(c.m);const g=new THREE.Group();const k=s[0];const wm=['knife','spear','spknife','trident'].includes(k)?weaponMesh(k):projMesh(k);g.add(wm);g.rotation.order='YXZ';scene.add(g);clientPj[i]={k,m:g};}
 const m=clientPj[i].m;m.position.set(s[1],s[2],s[3]);m.rotation.y=s[4];m.rotation.x=s[5]||0;}
 clientPj.length=arr.length;}
function clearClientProjs(){for(const c of clientPj)if(c)scene.remove(c.m);clientPj=[];}
function setCam(){if(player)player.fig.visible=camMode==='third'||!player.alive;fpArms.visible=camMode==='first'&&player&&player.alive;if(player)setWeaponModel();}

// ---------- input ----------
const keys={};let moveX=0,moveY=0;
addEventListener('keydown',e=>{keys[e.code]=true;if(!running||simMode||specMode)return;if(placeMode&&(e.code==='Escape'||e.code==='KeyQ')){e.preventDefault();cancelPlaceMode(false);return;}if(e.code==='KeyF')cmdOffer();if(e.code==='Digit1')cmdOrder('follow');if(e.code==='Digit2')cmdOrder('hold');if(e.code==='Digit3')cmdOrder('scavenge');if(invOpen&&(e.code==='Escape'||e.code==='KeyP')){closeInv();return;}if(e.code==='KeyI'||e.code==='Tab'){e.preventDefault();toggleInv();return;}if(invOpen)return;if(e.code==='KeyQ'){cmdInv('cycle');}if(e.code==='KeyT')cmdThrow();if(e.code==='Escape'||e.code==='KeyP')togglePause();if(e.code==='KeyE')cmdUse();if(e.code==='KeyV'){camMode=camMode==='first'?'third':'first';setCam();}if(e.code==='Space')cmdJump();});
addEventListener('keyup',e=>keys[e.code]=false);
const cv=renderer.domElement;
cv.addEventListener('mousedown',e=>{if(!running||isTouch||specMode)return;if(placeMode){e.preventDefault();e.stopPropagation();const pm=placeMode;confirmPlace(pm.x??player.x+Math.sin(player.dir)*2.2,pm.z??player.z+Math.cos(player.dir)*2.2);return;}
 if(document.pointerLockElement!==cv){cv.requestPointerLock?.();$('hint').textContent='';}else if(e.button===2)cmdThrow();else cmdAttack();});
addEventListener('mousemove',e=>{if(document.pointerLockElement===cv){yaw-=e.movementX*.0025;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0025,-1.3,1.3);}});
let lookX=0,lookY=0;
function makeJoy(el,cb){const knob=el.querySelector('.knob');let id=null;const MAX=46;
 const set=(t)=>{const r=el.getBoundingClientRect();let dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2);const l=Math.hypot(dx,dy);if(l>MAX){dx*=MAX/l;dy*=MAX/l;}knob.style.transform=`translate(${dx}px,${dy}px)`;cb(dx/MAX,dy/MAX);};
 el.addEventListener('touchstart',e=>{e.preventDefault();audio();if(id!==null)return;const t=e.changedTouches[0];id=t.identifier;set(t);},{passive:false});
 el.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(t.identifier===id)set(t);},{passive:false});
 const end=e=>{for(const t of e.changedTouches)if(t.identifier===id){id=null;knob.style.transform='';cb(0,0);}};
 el.addEventListener('touchend',end);el.addEventListener('touchcancel',end);}
makeJoy($('joyL'),(x,y)=>{moveX=x;moveY=-y;});
makeJoy($('joyR'),(x,y)=>{lookX=x;lookY=y;if(x||y)tutEvent('look');});
document.addEventListener('touchmove',e=>{if(running)e.preventDefault();},{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('contextmenu',e=>{if(running)e.preventDefault();});
function applyLook(dt){const dz=.12,f=v=>{const a=Math.abs(v);return a<dz?0:Math.sign(v)*Math.pow((a-dz)/(1-dz),1.5);};
 yaw-=f(lookX)*2.6*dt;pitch=THREE.MathUtils.clamp(pitch-f(lookY)*1.8*dt,-1.2,1.2);}
let atkHeld=false,blkHeld=false;
function btn(k){if(!running||specMode)return;if(placeMode&&(k==='use'||k==='atk')){const pm=placeMode;confirmPlace(pm.x??player.x+Math.sin(player.dir)*2.2,pm.z??player.z+Math.cos(player.dir)*2.2);return;}if(k==='atk')cmdAttack();if(k==='jump')cmdJump();if(k==='use')cmdUse();if(k==='throw')cmdThrow();if(k==='cam'){camMode=camMode==='first'?'third':'first';setCam();}}
document.querySelectorAll('#btns div').forEach(b=>{b.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();audio();if(b.dataset.b==='atk')atkHeld=true;if(b.dataset.b==='block')blkHeld=true;btn(b.dataset.b);},{passive:false});
 b.addEventListener('touchend',e=>{e.preventDefault();if(b.dataset.b==='atk')atkHeld=false;if(b.dataset.b==='block')blkHeld=false;});
 b.addEventListener('mousedown',e=>{e.stopPropagation();if(b.dataset.b==='block'){blkHeld=true;const up=()=>{blkHeld=false;removeEventListener('mouseup',up);};addEventListener('mouseup',up);}btn(b.dataset.b);});});

// ---------- AI: perception ----------
function isNight(){const p=(time/dayLen)%1;return p>.55&&p<.95;}
function remember(e,o,share){if(o.ghost)return;e.mem.set(o,{x:o.x,z:o.z,t:time});if(share&&e.ally)for(const a of ents)if(a!==e&&a.alive&&a.ally===e.ally&&Math.hypot(a.x-e.x,a.z-e.z)<35)a.mem.set(o,{x:o.x,z:o.z,t:time});}
function perceive(e){const fx=Math.sin(e.dir),fz=Math.cos(e.dir),night=isNight();
 for(const o of ents){if(o===e||!o.alive||o.ghost||o.isDummy||(e.ally&&o.ally===e.ally)||(o.isHuman&&e.peaceUntil>time&&e.peaceWith===o))continue;const dx=o.x-e.x,dz=o.z-e.z,d=Math.hypot(dx,dz);if(d>50)continue;
  let sightR=(night?15:32)*(o.isHuman?1.25-o.stl*.6:1-o.stl*.3)*(o.hiding?.5:1);
  if((e.smokeBlind||0)>0)sightR*=.28;if((o.smokeBlind||0)>0)sightR*=.5;
  if(camps.length&&litCampNear(o,6))sightR=night?Math.max(sightR,50):sightR*1.4;
  const noiseR=o.noise*(o.isHuman?1.2-o.stl*.7:1)*(night?1.25:1);
  if(d<noiseR||d<2.5){remember(e,o,true);continue;}
  if(d<sightR&&(dx*fx+dz*fz)/d>.34&&LOS(e.x,e.z,o.x,o.z))remember(e,o,true);}
 let best=null,bd=1e9;for(const [o,m] of e.mem){if(!o.alive||time-m.t>9||(e.ally&&o.ally===e.ally)){e.mem.delete(o);continue;}const d=Math.hypot(m.x-e.x,m.z-e.z);if(d<bd){bd=d;best=o;}}
 return best;}
const power=o=>Math.max(1,o.hp)*WEAPONS[o.weapon].dmg*o.str;
function nearestItem(e,f,maxD){let best=null,bd=maxD;for(const it of items){if(!f(it))continue;const d=Math.hypot(it.x-e.x,it.z-e.z);if(d<bd){bd=d;best=it;}}return best;}
function nearestShore(e){let b=null,bd=1e9;for(const s of SHORE){if(Math.hypot(s[0],s[1])>zoneR-6)continue;const d=Math.hypot(s[0]-e.x,s[1]-e.z);if(d<bd){bd=d;b=s;}}return b;}
function coverSpot(e){let b=null,bd=1e9;for(let i=0;i<8;i++){const a=rnd(0,6.28),r=rnd(4,18),x=e.x+Math.cos(a)*r,z=e.z+Math.sin(a)*r;if(Math.hypot(x,z)>zoneR-10||inWater(x,z))continue;const n=obsNear(x,z).length;const s=-n*3+r*.2;if(s<bd){bd=s;b=[x,z];}}return b||[e.x,e.z];}
// ---------- AI: utility decision (staggered) ----------
function aiThink(e){
 if(e.ally>=TEAM){if(allyBeast(e))return;if(allyCamp(e))return;return allyThink(e);}
 const P=e.P,hpF=e.hp/e.maxhp,t=perceive(e),known=t?e.mem.get(t):null,dT=t?Math.hypot(known.x-e.x,known.z-e.z):1e9;
 const myP=power(e),thP=t?power(t):1,ratio=Math.min(2.5,Math.max(.25,myP/thP)),grace=time<GRACE;
 const U={};
 U.hunt=t&&!grace?P.aggr*(.35+hpF)*ratio*(t.isHuman?.8:1)*(dT<35?1:.4)*(e.weapon==='fists'&&t.weapon!=='fists'?.5:1):0;
 U.flee=t?(hpF<.3?.9:0)+P.caution*(1-hpF)*1.3+(ratio<.55?P.caution*.9:0)*(dT<20?1:.3):0;
 U.drink=Math.pow(1-e.thirst/100,2)*1.6+(e.thirst<25?1.2:0)+(e.state==='drink'&&e.thirst<92?.8:0);
 U.forage=Math.pow(1-e.hunger/100,2)*1.4+(e.hunger<22?1:0)+(e.state==='forage'&&e.hunger<85?.6:0);
 const better=it=>{if(!(it.type in WEAPONS))return false;const A=WEAPONS[it.type],B=WEAPONS[e.weapon];return (A.dmg*(A.ranged?1.3:1))>(B.dmg*(B.ranged?1.3:1));};
 const loot=nearestItem(e,better,time<60?40:70);U.loot=loot?P.loot*(e.weapon==='fists'?1:.45):0;
 U.rest=!t||dT>25?(hpF<.75?(1-hpF)*1.4*(.5+P.caution):0):0;
 U.ambush=!t&&time>GRACE?(isNight()?.32:.14)*(e.pers==='hider'||e.pers==='career'?1.4:.6):0;
 U.patrol=.28;
 if(U[e.state]!==undefined)U[e.state]+=.12; // hysteresis
 let st='patrol',bv=-1;for(const k in U)if(U[k]>bv){bv=U[k];st=k;}
 if(st!==e.state){e.state=st;e.ambushSpot=null;e.stateT=0;}
 e.target=st==='hunt'?t:null;e.threat=t;e.hiding=st==='rest'||st==='ambush';
 // choose movement goal for state
 const safeR=Math.max(STORM_MIN-4,zoneR-12-(time>STORM_START+stormJitter?(R-STORM_MIN)/STORM_DUR*25:0));
 const outside=Math.hypot(e.x,e.z)>safeR;
 if(!simMode||true)aiCamp(e,st);
 if(!(e.pers!=='spar'&&aiBeast(e,t,dT,hpF)))switch(st){
  case 'hunt':e.tx=t.alive?(Math.hypot(t.x-e.x,t.z-e.z)<12?t.x:known.x):known.x;e.tz=Math.hypot(t.x-e.x,t.z-e.z)<12?t.z:known.z;e.pace=1;break;
  case 'flee':{const ax=e.x-known.x,az=e.z-known.z,l=Math.hypot(ax,az)||1;e.tx=e.x+ax/l*20;e.tz=e.z+az/l*20;e.pace=1;break;}
  case 'drink':{if(nearWater(e)){pickup(e);e.pace=0;e.tx=e.x;e.tz=e.z;}else{const it=nearestItem(e,i=>i.type==='water',30),s=it?[it.x,it.z]:nearestShore(e);if(s){e.tx=s[0];e.tz=s[1];if(it&&Math.hypot(it.x-e.x,it.z-e.z)<2)pickup(e);}e.pace=.75;}break;}
  case 'forage':{const it=nearestItem(e,i=>i.type==='food'||i.type==='berries'||i.type==='meat',80);if(it){e.tx=it.x;e.tz=it.z;if(Math.hypot(it.x-e.x,it.z-e.z)<2)pickup(e);}else wander(e,safeR);e.pace=.7;break;}
  case 'loot':if(loot){e.tx=loot.x;e.tz=loot.z;if(Math.hypot(loot.x-e.x,loot.z-e.z)<2)pickup(e);}e.pace=time<30?1:.75;break;
  case 'rest':if(!e.ambushSpot)e.ambushSpot=coverSpot(e);e.tx=e.ambushSpot[0];e.tz=e.ambushSpot[1];e.pace=.5;break;
  case 'ambush':if(!e.ambushSpot){const s=pick([nearestShore(e),[e.x+rnd(-15,15),e.z+rnd(-15,15)]])||[e.x,e.z];e.ambushSpot=coverSpot({x:s[0],z:s[1]});}e.tx=e.ambushSpot[0];e.tz=e.ambushSpot[1];e.pace=.45;
   for(const o of ents)if(o!==e&&o.alive&&!o.ghost&&!(e.ally&&o.ally===e.ally)&&Math.hypot(o.x-e.x,o.z-e.z)<8&&time>GRACE){remember(e,o);e.state='hunt';e.target=o;e.ambushBonus=true;e.hiding=false;break;}break;
  default:{ // patrol; careers stick together
   if(e.ally){const lead=ents.find(a=>a.alive&&a.ally===e.ally);if(lead&&lead!==e&&Math.hypot(lead.x-e.x,lead.z-e.z)>6){e.tx=lead.x+rnd(-4,4);e.tz=lead.z+rnd(-4,4);e.pace=.8;break;}}
   if(Math.hypot(e.tx-e.x,e.tz-e.z)<3||Math.random()<.04)wander(e,safeR);e.pace=.55;}}
 if(outside&&!(st==='hunt'&&Math.hypot(e.tx,e.tz)<safeR)){const a=Math.atan2(e.z,e.x)+rnd(-.4,.4),r=safeR*.55;e.tx=Math.cos(a)*r;e.tz=Math.sin(a)*r;e.pace=1;}}
function wander(e,safeR){for(let i=0;i<6;i++){const a=Math.random()*6.283,r=rnd(10,45),x=e.x+Math.cos(a)*r,z=e.z+Math.sin(a)*r;if(Math.hypot(x,z)<Math.min(safeR,R-6)&&!inWater(x,z)){e.tx=x;e.tz=z;return;}}const a=Math.atan2(e.z,e.x);e.tx=Math.cos(a)*safeR*.5;e.tz=Math.sin(a)*safeR*.5;}
// ---------- AI: steering with obstacle avoidance ----------
function steerDir(e,dx,dz){let l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;let ax=0,az=0;
 for(const o of obsNear(e.x+dx*2,e.z+dz*2)){const rx=o.x-e.x,rz=o.z-e.z,ahead=rx*dx+rz*dz;if(ahead<=0||ahead>3.5)continue;const lat=rx*-dz+rz*dx,need=o.r+.75;if(Math.abs(lat)<need){const s=(lat>0?-1:1)*(1-ahead/3.5)*2.2;ax+=-dz*s;az+=dx*s;}}
 for(const o of ents){if(o===e||!o.alive)continue;const rx=e.x-o.x,rz=e.z-o.z,d=Math.hypot(rx,rz);if(d<1.1&&d>.01){ax+=rx/d*.8;az+=rz/d*.8;}}
 dx+=ax;dz+=az;l=Math.hypot(dx,dz)||1;return[dx/l,dz/l];}
function obsTop(o){return H(o.x,o.z)+(o.h||1.5);}
function standY(x,z,yHint){if(lifeScene==='train')return trainFloorY;let y=Math.max(H(x,z),WL-.9);
 for(const o of obsNear(x,z)){if(!(o.h>1.05))continue;const d=Math.hypot(x-o.x,z-o.z);const rad=o.canopy||o.r;const pad=Math.max(.12,rad*.98);
  if(d>=pad)continue;const top=obsTop(o);// floor only when near/above the lip (or no hint)
  if(yHint===undefined||yHint>top-1.6)y=Math.max(y,top);}
 // tree forts / elevated placeable floors
 for(const p of placeables){if(p.kind!=='treefort'||p.spent)continue;const d=Math.hypot(x-p.x,z-p.z);if(d>=(p.platR||1.7)*.98)continue;
  const top=(p.deckY!=null?p.deckY:H(p.x,p.z)+5);if(yHint===undefined||yHint>top-1.6)y=Math.max(y,top);}
 return y;}
function collide(e){if(lifeScene==='train'){e.x=Math.max(-6.4,Math.min(6.4,e.x));e.z=Math.max(-1.15,Math.min(1.15,e.z));return;}if(e.climbing)return;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const o of (grid.get(gkey(Math.floor(e.x/GC)+i,Math.floor(e.z/GC)+j))||[])){
  const top=obsTop(o);if(e.y>=top-.3)continue;// standing on top — walkable disk
  const dx=e.x-o.x,dz=e.z-o.z,d2=dx*dx+dz*dz,r=o.r+.35;if(d2<r*r&&d2>1e-6){const d=Math.sqrt(d2);e.x=o.x+dx/d*r;e.z=o.z+dz/d*r;}}
 for(const p of placeables){if(p.kind!=='treefort'||p.spent)continue;const top=p.deckY||(H(p.x,p.z)+5);if(e.y>=top-.35)continue;
  const dx=e.x-p.x,dz=e.z-p.z,d2=dx*dx+dz*dz,r=(p.platR||1.7)*.55;if(d2<r*r&&d2>1e-6&&e.y<top-.2){const d=Math.sqrt(d2);e.x=p.x+dx/d*r;e.z=p.z+dz/d*r;}}
 const d=Math.hypot(e.x,e.z);if(d>R-1){e.x*=(R-1)/d;e.z*=(R-1)/d;}}
function move(e,mx,mz,dt){if(e.climbing)return;const ox=e.x,oz=e.z;let sp=4.6*e.spd*(e.snowshoes&&arenaId==='tundra'?1.12:1)*(e.sandals?(arenaId==='desert'?1.1:1.04):1)*(inWater(e.x,e.z)?(e.lifeTag==='fish'?.78:.5):1)*(e.hunger<=0||e.thirst<=0?.7:1)*(e.grounded===false?.85:1);if((e.caltropSlow||0)>0){e.caltropSlow-=dt;sp*=.45;}if((e.smokeBlind||0)>0)e.smokeBlind-=dt;if(onIce(e.x,e.z)){e.iceVx=(e.iceVx||0)*0.94+mx*sp*dt*2.2;e.iceVz=(e.iceVz||0)*0.94+mz*sp*dt*2.2;e.x+=e.iceVx;e.z+=e.iceVz;}else{e.iceVx=e.iceVz=0;e.x+=mx*sp*dt;e.z+=mz*sp*dt;}if(placeableBlock(e,e.x,e.z)){e.x=ox;e.z=oz;}collide(e);e.speed=Math.hypot(e.x-ox,e.z-oz)/dt;}
function grounded(e){const gy=standY(e.x,e.z,e.y);return e.y<=gy+.1&&e.vy<=.15;}
function climbable(o){return !!(o&&(o.climb||o.b===4||o.corn)&&((o.h||0)>1.1));}
function findClimb(e,needFace){const fx=Math.sin(e.dir),fz=Math.cos(e.dir);let best=null,bd=6;
 // scan 3x3 cells so large rocks/walls beside the player still register
 const sx=Math.floor((e.x+fx*.6)/GC),sz=Math.floor((e.z+fz*.6)/GC);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const o of (grid.get(gkey(sx+i,sz+j))||[])){if(!climbable(o))continue;
  const dx=o.x-e.x,dz=o.z-e.z,d=Math.hypot(dx,dz),reach=o.r+1.15;if(d>reach||d>bd)continue;
  if(needFace){const ahead=(dx*fx+dz*fz)/(d||1);if(ahead<.15)continue;}
  bd=d;best=o;}return best;}
function startClimb(e,o){if(!o||e.climbStam<(e.isHuman?12:8))return false;const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz)||1;
 const hold=o.r+.42;e.x=o.x+dx/d*hold;e.z=o.z+dz/d*hold;
 const base=H(o.x,o.z),full=Math.max(1.4,o.h||3.5);e.climbing={o,base,maxH:e.isHuman||e.isPlayer?full:Math.min(full,2.8),stam:e.climbStam};e.vy=0;e.grounded=false;
 if(e.isPlayer&&!simMode){announce('Climbing — up to top out, JUMP near lip to mantle');tone(260,.08,'triangle',.1,180);}return true;}
function endClimb(e,push){if(!e.climbing)return;const o=e.climbing.o;e.climbStam=e.climbing.stam;e.climbing=null;e.climbCd=.55;
 if(push&&o){const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz)||1;e.x+=dx/d*.55;e.z+=dz/d*.55;e.vy=1.6;}
 collide(e);}
function mantleTop(e){if(!e.climbing)return false;const o=e.climbing.o,top=obsTop(o);e.climbStam=e.climbing.stam;e.climbing=null;e.climbCd=.28;
 const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz)||1;const rad=o.canopy||o.r;const onto=Math.max(.08,Math.min(rad*.45,Math.max(rad-.3,.1)));
 e.x=o.x+(dx/d)*onto;e.z=o.z+(dz/d)*onto;e.y=top+.05;e.vy=0;e.grounded=true;e.onTop=o;
 if(e.isPlayer&&!simMode){announce('Topped out');tone(340,.07,'triangle',.1,260);if(e.fig)playOnce(e.fig,'punch',.28);if(o&&o.b===4)maybeFortPrompt(o);}
 return true;}

/* ---- tree fort climb prompt ---- */
const fortDismissed=new Set();let fortPromptTree=null,fortPromptCd=0;
function treeKey(o){return (o.x.toFixed(1)+','+o.z.toFixed(1));}
function hideFortPrompt(){const el=$('fortPrompt');if(el)el.classList.add('hidden');fortPromptTree=null;}
function maybeFortPrompt(tree){if(!player||!player.isPlayer||simMode||NET.role==='client')return;
 if(fortPromptCd>time)return;if(!tree||tree.b!==4||(tree.h||0)<6)return;
 if(typeof countPlace==='function'&&countPlace(player,'treefort')>=1)return;
 if(placeables.some(p=>p.kind==='treefort'&&Math.hypot(p.x-tree.x,p.z-tree.z)<2.5))return;
 const key=treeKey(tree);if(fortDismissed.has(key))return;
 if(fortPromptTree)return;
 showFortPrompt(tree);}
function showFortPrompt(tree){const el=$('fortPrompt');if(!el)return;fortPromptTree=tree;
 const need=(typeof recipeFor==='function'&&recipeFor('treefort',player))||{wood:6,scrap:2};
 const miss=[];if((player.wood||0)<(need.wood||0))miss.push(`${need.wood} wood (have ${player.wood||0})`);
 if((player.scrap||0)<(need.scrap||0))miss.push(`${need.scrap} scrap (have ${player.scrap||0})`);
 const can=!miss.length;const cost=`Cost: ${need.wood||0} wood + ${need.scrap||0} scrap`;
 el.innerHTML=`<div class="ft">🌳 Build a tree fort?</div><div class="fd">You're in the canopy — a fort here means cover, a walkable deck, and a torch perch.</div><div class="fc">${cost}${can?'':`<br><span style="color:#f88">Need ${miss.join(' · ')}</span>`}</div><div class="fb"><button type="button" data-f="yes" ${can?'':'disabled'}>${can?'Build fort':'Need materials'}</button><button type="button" class="no" data-f="no">Not now</button></div>`;
 el.classList.remove('hidden');
 if(document.pointerLockElement)document.exitPointerLock();}
function fortPromptAnswer(yes){const tree=fortPromptTree;hideFortPrompt();if(!tree||!player)return;
 const key=treeKey(tree);fortDismissed.add(key);fortPromptCd=time+12;
 if(!yes){announce('Maybe later');return;}
 if(countPlace(player,'treefort')>=1)return announce('You already have a tree fort');
 if(NET.role==='client'){netSend(NET.conn,{t:'fortBuild',x:tree.x,z:tree.z});return;}
 const need=recipeFor('treefort',player);if(!need||!takeMat(player,need))return announce('Missing materials for a tree fort');
 noteCraft(player,'treefort');spawnPlaceable('treefort',tree.x,tree.z,player.dir,player,{tree});
 announce('🌳 Tree fort built in the canopy!');tone(380,.1,'triangle',.12,520);}
{const el=$('fortPrompt');if(el){el.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;ev.preventDefault();ev.stopPropagation();fortPromptAnswer(b.dataset.f==='yes');});
  for(const evn of ['touchstart','mousedown'])el.addEventListener(evn,e=>{if(e.target.closest('button')){e.stopPropagation();}},{passive:true});}}

function stepClimb(e,mx,mz,dt){const C=e.climbing;if(!C)return;const o=C.o;C.stam-=dt*(e.isHuman?9:14);e.climbStam=C.stam;
 if(C.stam<=0||!e.alive){endClimb(e,true);return;}
 const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz)||1,hold=o.r+.42;
 const up=mz,slide=mx;const ang=Math.atan2(dx,dz)+slide*dt*1.6;
 e.x=o.x+Math.sin(ang)*hold;e.z=o.z+Math.cos(ang)*hold;
 const top=obsTop(o),lo=C.base+.15,hi=C.base+C.maxH;
 // allow topping out even when climb height was capped below true surface
 const lip=Math.min(top,hi);
 e.y=Math.min(hi, Math.max(C.base+.1, e.y+up*3.0*dt));
 if(e.y>=lip-.55&&up>.15){mantleTop(e);return;}
 if(e.y>=hi-.06&&up>.12){mantleTop(e);return;}
 if(e.y<=lo&&up<-.2)endClimb(e,true);
 e.vy=0;e.speed=Math.abs(up)*2.5+Math.abs(slide)*1.2;e.dir=Math.atan2(o.x-e.x,o.z-e.z);
 if(!simMode&&e.fig)setAnim(e.fig,Math.abs(up)>.1||Math.abs(slide)>.1?'walk':'idle',1.1);}
function doJump(e){if(!e||!e.alive)return false;
 if(e.climbing){const o=e.climbing.o,top=obsTop(o);
  if(e.y>=top-.9){mantleTop(e);return true;}
  endClimb(e,true);if(!simMode&&e.fig)playOnce(e.fig,'punch',.35);return true;}
 const onG=grounded(e)||(e.coyote||0)>0;if(!onG||(e.jumpCd||0)>0){
  const o=findClimb(e,true);if(o&&(e.y<=Math.max(H(e.x,e.z),WL-.9)+1.2))return startClimb(e,o);
  return false;}
 e.vy=7.6;e.jumpCd=.38;e.coyote=0;e.grounded=false;
 if(!simMode&&e.fig)playOnce(e.fig,'punch',.32);if(e.isPlayer)tone(300,.05,'square',.06,140);return true;}
function face(e,want,dt,k=8){let dd=want-e.dir;dd=Math.atan2(Math.sin(dd),Math.cos(dd));e.dir+=dd*Math.min(1,dt*k);}
function aiAct(e,dt){
 const t=e.target;e.strafeT-=dt;if(e.strafeT<=0){e.strafeT=rnd(1.2,2.8);if(Math.random()<.5)e.strafe*=-1;}
 if(e.windup>0){e.windup-=dt;if(t)face(e,Math.atan2(t.x-e.x,t.z-e.z),dt,10);if(e.windup<=0){e.cd=0;attack(e);e.recover=rnd(.35,.75);}return;}
 // shield block when threatened at close range
 if(e.weapon==='shield'&&t&&t.alive&&Math.hypot(t.x-e.x,t.z-e.z)<4){e.blocking=true;e.blockHeld=true;face(e,Math.atan2(t.x-e.x,t.z-e.z),dt,8);return;}else{e.blocking=false;e.blockHeld=false;}
 if(t&&t.alive){const dx=t.x-e.x,dz=t.z-e.z,d=Math.hypot(dx,dz),w=WEAPONS[e.weapon];
  if(w&&w.ranged&&d>3.5&&d<w.rng&&e.cd<=0&&(e.ammo>0||!w.ammoN)){face(e,Math.atan2(dx,dz),dt,10);if(Math.random()<dt*2.5)attack(e);if(d<w.rng*.55){const [sx,sz]=steerDir(e,-dx,-dz);move(e,sx*.6,sz*.6,dt);}return;}
  if(THROWABLE.has(e.weapon)&&!w.ranged&&!e.isHuman&&!t.isDummy&&d>6&&d<14&&e.cd<=0&&e.pers!=='spar'&&Math.random()<dt*.22){e.dir=Math.atan2(dx,dz);throwWeapon(e,aiThrowElev(e,t,(e.weapon==='spear'||e.weapon==='trident')?25:21));return;}
  if(d<w.rng+3){face(e,Math.atan2(dx,dz),dt,9);const nx=dx/d,nz=dz/d;
   if(e.recover>0){e.recover-=dt;move(e,-nx*.7+(-nz)*e.strafe*.4,-nz*.7+nx*e.strafe*.4,dt*.85);return;}
   if((t.windup>0||t.swing>.15)&&Math.random()<e.P.caution*dt*6){e.recover=.4;return;} // dodge back
   if(d<=w.rng*.95&&e.cd<=0&&Math.random()<dt*(t.isHuman?2.2:3.5)){e.windup=t.isHuman?.45:.3;if(!simMode)playOnce(e.fig,e.weapon==='fists'?'punch':'slash',.55);return;}
   const want=w.rng*.8,rad=(d-want)*.9;const [sx,sz]=steerDir(e,nx*rad+(-nz)*e.strafe*.65,nz*rad+nx*e.strafe*.65);move(e,sx*.75,sz*.75,dt);return;}}
 const dx=e.tx-e.x,dz=e.tz-e.z,d=Math.hypot(dx,dz);
 if(e.detour>0){e.detour-=dt;const ddx=e.dx-e.x,ddz=e.dz-e.z,l=Math.hypot(ddx,ddz)||1;face(e,Math.atan2(ddx,ddz),dt);move(e,ddx/l*.8,ddz/l*.8,dt);return;}
 if(d>1.2&&e.pace>0){const [sx,sz]=steerDir(e,dx,dz);face(e,Math.atan2(sx,sz),dt);move(e,sx*e.pace,sz*e.pace,dt);e.wantMove=true;}else e.wantMove=false;
 e.checkT+=dt;if(e.checkT>1.5){if(e.wantMove&&Math.hypot(e.x-e.lastX,e.z-e.lastZ)<1){e.stuck=(e.stuck||0)+1;const o=findClimb(e,false);if(o&&(o.h||0)<2.8&&!e.climbing&&Math.random()<.55){startClimb(e,o);e._cmz=1;e._cmx=0;}else{const a=Math.atan2(dz,dx)+(Math.random()<.5?1.7:-1.7);e.dx=e.x+Math.cos(a)*6;e.dz=e.z+Math.sin(a)*6;e.detour=1.3;}}e.checkT=0;e.lastX=e.x;e.lastZ=e.z;}}
// ---------- per-entity update ----------
function updateEnt(e,dt){
 if(!e.alive||e.ghost)return;e.cd-=dt;e.swing=Math.max(0,e.swing-dt);e.flash=Math.max(0,e.flash-dt);e.noise=Math.max(0,e.noise-dt*20);
 e.hunger-=dt*(e.isHuman?.2:.15)*survK*.8*(e.lifeTag==='grain'?.72:1);e.thirst-=dt*(e.isHuman?.27:.2)*survK*thirstK*.8*(e.waterskin?.85:1);
 if(e.hunger<0){e.hunger=0;e.hp-=dt*1.5;}if(e.thirst<0){e.thirst=0;e.hp-=dt*2.5;}
 // cold (tundra): drain without fire/shelter
 if(e.stunT>0){e.stunT-=dt;e.speed=0;if(e.stunT>0){e.fig.position.set(e.x,e.y,e.z);e.fig.rotation.y=e.dir;return;}}
 if(e.poisonT>0){e.poisonT-=dt;e.hp-=dt*4.5*survK;e.flash=Math.max(e.flash,.08);if(e.hp<=0)return kill(e,'poison');}
 if(e.cloak>0)e.cloak-=dt;if(coldK>0&&!e.isDummy&&!practice){const warm=!!litCampNear(e,5)||!!myCampNear(e,4)||(e.cloak>0)||((e.torchUntil||0)>time);if(!warm)e.hp-=dt*coldK*(isNight()?2.2:1.1)*survK;}
 // sandstorm (desert)
 if(arenaId==='desert'&&hazActive&&!e.isDummy){const shel=!!myCampNear(e,4)||obsNear(e.x,e.z).some(o=>o.b>1&&Math.hypot(o.x-e.x,o.z-e.z)<o.r+1.2);if(!shel){e.hp-=dt*3.5*hazIntensity;e.flash=.1;}}
 if(e.isDummy)return;const out=Math.hypot(e.x,e.z)>zoneR;if(out)e.hp-=dt*8;if(e.isPlayer&&!simMode)$('danger').style.opacity=out?1:0;
 if(e.hunger>50&&e.thirst>50)e.hp=Math.min(e.maxhp,e.hp+dt*(e.hiding&&e.speed<.5?2:.6));if(camps.length&&litCampNear(e,4))e.hp=Math.min(e.maxhp,e.hp+dt*1.2);
 if(e.hp<=0)return kill(e,out?'the firestorm':e.hunger<=0||e.thirst<=0?'starvation & thirst':null);
 if(e.sleeping){if(sleepTick(e,dt)){e.speed=0;e.fig.position.set(e.x,e.y,e.z);return;}}
 if(e.isHuman&&e.meat>0&&e.hunger<20&&eatMeat(e,false))say(e,'Starving – you ate raw meat');
 e.speed=0;
 if(e.isPlayer){e.blocking=!!(blkHeld||keys.ShiftLeft||keys.ShiftRight||keys.KeyB);e.blockHeld=e.blocking;
  let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+moveX,mz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+moveY;
  if(keys.ArrowLeft)yaw+=dt*2;if(keys.ArrowRight)yaw-=dt*2;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l;}
  e._cmx=mx;e._cmz=mz;e.dir=yaw+Math.PI;const fx=Math.sin(e.dir),fz=Math.cos(e.dir),rx=-fz,rz=fx;
  if(e.climbing){/* stick move handled in stepClimb */}else if(l>.05){move(e,fx*mz+rx*mx,fz*mz+rz*mx,dt);tutEvent('move');}if(atkHeld&&!e.blocking&&!e.climbing)attack(e);}
 else if(e.isRemote){const I=e.inp||{};e.blocking=!!I.block;e.blockHeld=e.blocking;let mx=I.mx||0,mz=I.mz||0;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l;}e._cmx=mx;e._cmz=mz;e.dir=(I.yaw||0)+Math.PI;const fx=Math.sin(e.dir),fz=Math.cos(e.dir),rx=-fz,rz=fx;if(!e.climbing&&l>.05)move(e,fx*mz+rx*mx,fz*mz+rz*mx,dt);if(I.atk&&!e.blocking&&!e.climbing)attack(e);
  e.seen=e.seen||{};for(const k of ['jump','use','offer']){if((I[k]||0)!==(e.seen[k]||0)){e.seen[k]=I[k];if(k==='jump')doJump(e);if(k==='use')pickup(e);if(k==='offer')offerAlly(null,undefined,e);}}}
 else if(e.isLifeNpc){lifeNpcAct(e,dt);}else if(e.climbing){e._cmz=1;e._cmx=0;}else{e.think-=dt;if(e.think<=0){const dp=player&&!player.ghost?Math.hypot(e.x-player.x,e.z-player.z):0;e.think=(dp<60?rnd(.25,.4):dp<140?rnd(.5,.7):rnd(.9,1.2));aiThink(e);}aiAct(e,dt);}
 if(e.speed>3.6)e.noise=Math.max(e.noise,15);else if(e.speed>.4)e.noise=Math.max(e.noise,6);
 e.jumpCd=Math.max(0,(e.jumpCd||0)-dt);e.climbCd=Math.max(0,(e.climbCd||0)-dt);
 if(!e.climbing)e.climbStam=Math.min(100,(e.climbStam||100)+dt*14);
 if(e.climbing){stepClimb(e,e._cmx||0,e._cmz||0,dt);}
 else{const gy=standY(e.x,e.z,e.y);e.vy-=18*dt;e.y+=e.vy*dt;
  if(e.y<=gy){e.y=gy;e.vy=0;e.grounded=true;e.coyote=.14;}else{e.grounded=false;e.coyote=Math.max(0,(e.coyote||0)-dt);}
  if(!e.grounded&&e.vy<1.5&&!(e.climbCd>0)&&(e.isHuman||e.isPlayer)){const o=findClimb(e,true);const gnd=Math.max(H(e.x,e.z),WL-.9);if(o&&e.y>gnd+.4&&e.y<obsTop(o)-.35){const d=Math.hypot(e.x-o.x,e.z-o.z);if(d<o.r+1.05&&d>o.r*.3)startClimb(e,o);}}}
 e.fig.position.set(e.x,e.y,e.z);e.fig.rotation.y=e.dir;}
let frameNo=0;
function animateFig(e,dt){const f=e.fig,u=f.userData;if(e.isDummy){for(const m of u.mats)m.emissive.setRGB(e.flash>0?.6:0,0,0);return;}
 if(!e.alive){if(f.parent)u.mixer.update(dt);return;}
 const dist=player?Math.hypot(e.x-player.x,e.z-player.z):0;f.visible=(e.isPlayer?(!e.ghost&&(camMode==='third'||!e.alive)):dist<QL.fog&&!(e.townLod&&dist>e.townLod));
 if(e.tag)e.tag.visible=!e.isPlayer&&dist<22&&f.visible;
 if(!f.visible&&!e.isPlayer)return;
 if(u.oneShot>0){u.oneShot-=dt;if(u.oneShot<=0){u.oneShot=0;endOneShot(f);}}
 const s=e.speed;if(e.climbing)setAnim(f,s>.2?'walk':'idle',1.15);else if(!e.grounded&&(e.coyote||0)<=0)setAnim(f,'run',.7);else if(s<.4)setAnim(f,'idle');else if(s<3.6)setAnim(f,'walk',Math.max(.6,s/2.2));else setAnim(f,'run',s/5);
 u.acc+=dt;const every=dist>60?3:dist>30?2:1;if(e.isPlayer||frameNo%every===0){u.mixer.update(u.acc);u.acc=0;}
 const fl=e.flash>0;for(const m of u.mats)m.emissive.setRGB(fl?.6:0,0,0);}
const STORM_SPEED=(R-STORM_MIN)/STORM_DUR;
function hazTick(dt){if(practice||simMode)return;hazT-=dt;
 if(arenaId==='desert'){if(hazT<=0){if(!hazActive&&time>50&&Math.random()<.35){hazActive=true;hazT=rnd(12,22)*hazIntensity;annAll('🌪 Sandstorm! Find shelter!');}else if(hazActive){hazActive=false;hazT=rnd(40,80);annAll('The sandstorm fades…');}else hazT=rnd(20,45);}}
 else if(arenaId==='tundra'){if(hazT<=0){if(!hazActive&&isNight()&&Math.random()<.4){hazActive=true;hazT=rnd(15,28);annAll('❄ Blizzard rolling in!');}else if(hazActive){hazActive=false;hazT=rnd(35,70);annAll('The blizzard eases.');}else hazT=rnd(25,50);}}
 else hazActive=false;}
function stormR0(t){if(practice||(lifeMode&&!lifeArena))return R;const st=STORM_START+stormJitter;return THREE.MathUtils.clamp(R-(t-st)*STORM_SPEED,STORM_MIN,R);}
function stepWorld(dt){time+=dt;if(lifeMode&&!lifeArena){time=40;if(lifeScene==='train')stepTrain(dt);if(lifeScene==='training')trainStep(dt);}if(specMode)specStep(dt);nightCycle();favorTick(dt);giftTick(dt);allyTick(dt);hazTick(dt);zoneR=stormR(time);if(Math.abs(time-(STORM_START+stormJitter))<dt*.6)announce('The firestorm is closing in!');for(const e of ents)updateEnt(e,dt);stepProjs(dt);animalsStep(dt);campsStep(dt);placeablesStep(dt);placeModeTick(dt);}

// ---------- minimap + fullscreen map ----------
const mm=$('minimap'),mx=mm.getContext('2d'),MS=240;let mk=MS/2/(R+8);
const mmBg=document.createElement('canvas');mmBg.width=mmBg.height=MS;
const fm=$('fullMapCan'),fx=fm?fm.getContext('2d'):null,FS=640;
let mapOpen=false,mapPausedUs=false;
function redrawMinimapBg(){mk=MS/2/(R+8);const g=mmBg.getContext('2d'),img=g.createImageData(MS,MS);
 for(let py=0;py<MS;py++)for(let px=0;px<MS;px++){const x=(px-MS/2)/mk,z=(py-MS/2)/mk,i=(py*MS+px)*4;if(Math.hypot(x,z)>R){img.data[i+3]=0;continue;}
  const h=H(x,z),w=zoneW(x,z);let c;
  if(arenaId==='desert')c=h<WL?[40,100,140]:w.high>.5?[150,120,80]:[210,180,110];
  else if(arenaId==='tundra')c=h<WL?[160,190,210]:w.high>.5?[140,150,160]:w.forest>.4?[80,110,90]:[230,235,240];
  else if(arenaId==='urban')c=h<WL?[40,80,100]:w.street>.5?[60,60,65]:w.ruins>.5?[120,110,95]:[90,90,88];
  else c=h<WL?[50,110,190]:w.high>.5?[130,125,115]:w.forest>.5?[30,80,35]:w.meadow>.5?[140,170,80]:w.ruins>.5?[180,160,120]:[70,120,55];
  img.data.set([...c,230],i);}g.putImageData(img,0,0);}
function paintMap(ctx,size,{big=false}={}){if(!ctx)return;if(typeof homeMapOn==='function'&&homeMapOn()){homePaintMap(ctx,size,big);return;}const c=size/2,sc=size/2/(R+8),lw=big?5:4,dot=big?9:6,cache=big?5:3,ruin=big?7:4,arr=big?16:11;
 ctx.clearRect(0,0,size,size);ctx.save();ctx.beginPath();ctx.arc(c,c,c-2,0,7);ctx.clip();
 if(mmBg.width){ctx.drawImage(mmBg,0,0,MS,MS,0,0,size,size);}
 // lake / pond rings (water already in bg)
 ctx.strokeStyle='#ff5522';ctx.lineWidth=lw;ctx.beginPath();ctx.arc(c,c,zoneR*sc,0,7);ctx.stroke();
 ctx.fillStyle='#ffd24a';ctx.beginPath();ctx.arc(c+CORN.x*sc,c+CORN.z*sc,dot,0,7);ctx.fill();
 if(big){ctx.fillStyle='#ffd24a';ctx.font=`bold ${Math.round(size*.028)}px system-ui`;ctx.textAlign='center';ctx.fillText('Cornucopia',c+CORN.x*sc,c+CORN.z*sc+dot+14);}
 ctx.fillStyle='#ddd';ctx.fillRect(c+RUINS.x*sc-ruin/2,c+RUINS.z*sc-ruin/2,ruin,ruin);
 if(big){ctx.fillStyle='#ccc';ctx.font=`${Math.round(size*.022)}px system-ui`;ctx.textAlign='center';ctx.fillText('Ruins',c+RUINS.x*sc,c+RUINS.z*sc+ruin+12);}
 if(CAVE){ctx.fillStyle='#666';ctx.beginPath();ctx.arc(c+CAVE.x*sc,c+CAVE.z*sc,big?6:4,0,7);ctx.fill();}
 for(const [x,z] of CACHES){ctx.fillStyle='#c8964a';ctx.fillRect(c+x*sc-cache/2,c+z*sc-cache/2,cache,cache);}
 if(player&&player.parchment){for(const an of animals){if(!an.alive)continue;ctx.fillStyle=an.K.pred?'#e05040':'#f0e6c8';ctx.fillRect(c+an.x*sc-1.5,c+an.z*sc-1.5,3,3);}}
 for(const p of placeables){if(p.kind==='watchtower'||p.kind==='treefort'||p.kind==='chest'||p.kind==='banner'){ctx.fillStyle=p.kind==='banner'?'#e04040':'#a0d070';ctx.fillRect(c+p.x*sc-2,c+p.z*sc-2,4,4);}}
 // sponsor parachutes (nearby or all on full map)
 for(const g of gifts){if(g.opened)continue;if(!big&&player&&Math.hypot(g.x-player.x,g.z-player.z)>80)continue;
  const gx=c+g.x*sc,gz=c+g.z*sc;ctx.fillStyle='#e8eef8';ctx.strokeStyle='#9aa';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(gx,gz- (big?8:5));ctx.lineTo(gx+(big?7:4),gz+(big?4:2));ctx.lineTo(gx-(big?7:4),gz+(big?4:2));ctx.closePath();ctx.fill();ctx.stroke();}
 for(const k of camps){if(!(k.owner===viewer()||(k.owner&&k.owner.ally&&k.owner.ally===myTeam())))continue;const x=c+k.x*sc,z=c+k.z*sc;ctx.fillStyle=k.lit?'#ff9a2a':'#a87a4a';ctx.strokeStyle='#000';ctx.lineWidth=big?2:1.5;ctx.beginPath();ctx.moveTo(x,z-(big?12:8));ctx.lineTo(x+(big?10:7),z+(big?9:6));ctx.lineTo(x-(big?10:7),z+(big?9:6));ctx.closePath();ctx.fill();ctx.stroke();}
 for(const p of placeables){if(p.kind!=='fence'&&p.kind!=='torchstake'&&p.kind!=='beartrap'&&p.kind!=='treefort')continue;if(!(p.owner===viewer()||(p.owner&&viewer()&&p.owner.ally&&p.owner.ally===viewer().ally)))continue;
  const x=c+p.x*sc,z=c+p.z*sc;ctx.fillStyle=p.kind==='fence'?'#8a6a3a':p.kind==='torchstake'?'#ffb060':p.kind==='treefort'?'#5dff7a':'#888';ctx.beginPath();if(p.kind==='fence'){ctx.save();ctx.translate(x,z);ctx.rotate(-p.dir);ctx.fillRect(-(big?7:4),-(big?2:1),big?14:8,big?4:2);ctx.restore();}else if(p.kind==='treefort'){ctx.moveTo(x,z-(big?9:6));ctx.lineTo(x+(big?7:5),z+(big?6:4));ctx.lineTo(x-(big?7:5),z+(big?6:4));ctx.closePath();ctx.fill();}else{ctx.arc(x,z,big?4:2.5,0,6.28);ctx.fill();}}
 for(const a of ents)if(a.alive&&a.ally&&a.ally===myTeam()&&a!==viewer()){ctx.fillStyle='#4dff6a';ctx.beginPath();ctx.arc(c+a.x*sc,c+a.z*sc,big?8:6,0,7);ctx.fill();}
 if(player){const px=c+player.x*sc,pz=c+player.z*sc,d=player.dir;ctx.save();ctx.translate(px,pz);ctx.rotate(-d+Math.PI);ctx.fillStyle='#fff';ctx.strokeStyle='#000';ctx.lineWidth=big?2.5:2;ctx.beginPath();ctx.moveTo(0,-arr);ctx.lineTo(arr*.55,arr*.7);ctx.lineTo(0,arr*.35);ctx.lineTo(-arr*.55,arr*.7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
 ctx.restore();
 ctx.fillStyle='#fff';ctx.font=`bold ${Math.round(size*.09)}px system-ui`;ctx.textAlign='center';ctx.textBaseline='top';ctx.fillText('N',c,size*.04);
 ctx.strokeStyle='#fff5';ctx.lineWidth=big?3:2;ctx.beginPath();ctx.arc(c,c,c-2,0,7);ctx.stroke();}
function drawMinimap(){paintMap(mx,MS,{big:false});if(mapOpen)drawFullMap();}
function drawFullMap(){if(!fx)return;paintMap(fx,FS,{big:true});
 const title=$('fmTitle');if(title)title.textContent=(typeof homeMapOn==='function'&&homeMapOn())?`District ${LIFE.d} · your home is marked 🏠`:`${arena?arena.tag+' '+arena.name:'Arena'} · #${arenaCode(ARENA_SEED)}`;
 const leg=document.querySelector('#fullMap .fmLeg');if(leg)leg.textContent=(typeof homeMapOn==='function'&&homeMapOn())?'🏠 Your home · ▲ You · ▢ Houses · ● Townsfolk · ■ Places (Justice Hall, Market, Bakery, School…) · ┅ Fence':'✦ Cornucopia · 🏛 Ruins · 📦 Cache · ⛺ Camp · 🌳 Tree fort · 🚧 Fence · 🔴 Firestorm · ▲ You · ● Allies · 🪂 Gifts';
 const note=$('fmNote');if(note)note.textContent=NET.role?'Online: map is local only — match keeps running':'Tap map or ✕ to close · game paused';}
function openFullMap(){if(!running||mapOpen)return;mapOpen=true;$('fullMap').classList.remove('hidden');
 if(document.pointerLockElement)document.exitPointerLock();
 // Solo/Practice: pause sim like pause menu. Online: overlay only (host keeps simulating).
 if(!NET.role&&!paused){paused=true;mapPausedUs=true;$('pauseMenu').classList.add('hidden');}else mapPausedUs=false;
 drawFullMap();tutEvent('map');}
function closeFullMap(){if(!mapOpen)return;mapOpen=false;$('fullMap').classList.add('hidden');
 if(mapPausedUs){paused=false;mapPausedUs=false;}mapPausedUs=false;}
function toggleFullMap(){if(mapOpen)closeFullMap();else openFullMap();}

// ---------- loop ----------
const clock=new THREE.Clock(),skyDay=new THREE.Color(0x9ec9e8),skyDusk=new THREE.Color(0xe8a068),skyNight=new THREE.Color(0x0c1428),fogC=new THREE.Color(),sunV=new THREE.Vector3();
function syncArenaSky(){if(!arena)return;skyDay.setHex(arena.day);skyDusk.setHex(arena.dusk);skyNight.setHex(arena.night);}
let hudT=0,fpsLog=[],fpsT=0,fpsN=0,fpsNow=0;
const envMats=[];scene.traverse(o=>{if(o.material&&o.material.isMeshStandardMaterial)envMats.push([o.material,o.material.envMapIntensity]);});
let lastEnv=-1;function envScale(k){if(Math.abs(k-lastEnv)<.03)return;lastEnv=k;for(const[m,b]of envMats)m.envMapIntensity=b*k;}
function updateSky(){const p=(time/dayLen)%1,a=p*Math.PI*2+.8,elev=Math.sin(a);
 sunV.set(Math.cos(a)*.8,elev,.45).normalize();su.sunPosition.value.copy(sunV);
 const day=sstep(-.12,.35,elev);fogC.copy(skyNight).lerp(skyDusk,sstep(-.15,.05,elev)).lerp(skyDay,sstep(.05,.35,elev));
 if(hazActive&&arenaId==='desert'){fogC.lerp(new THREE.Color(0xd4b070),.5);scene.fog.near=12;scene.fog.far=Math.min(scene.fog.far,75);}else if(hazActive&&arenaId==='tundra'){fogC.lerp(new THREE.Color(0xd8e4f0),.45);scene.fog.near=14;scene.fog.far=Math.min(QL.fog*.75,120);}else{scene.fog.near=40;scene.fog.far=QL.fog*(arena&&arena.fogFar||1)*(arenaId==='urban'&&isNight()?.6:1);}
 scene.fog.color.copy(fogC);
 const moon=elev<0,L=moon?sunV.clone().negate():sunV;sun.intensity=moon?.4:2.15*day;sun.color.setHex(moon?0x9ab0ff:(arena&&arena.sunC)||0xffe8c0);hemi.intensity=.22+.58*day;
 if(arena){hemi.color.setHex(arena.hemi);hemi.groundColor.setHex(arena.hemiG);}
 rimLight.intensity=(QL.rim?(moon?.25:.5):0)*Math.max(.2,day+.3);rimLight.color.setHex(moon?0x88aaff:0xb8e0ff);
 fillLight.intensity=(QL.rim?.16:.06)+.1*day;
 renderer.toneMappingExposure=(QL.toon?.55:.62)+(.55+.12*(QL.toon?0:1))*day;envScale((QL.toon?.12:.22)+(.55+.15*(QL.toon?0:1))*day);
 const c=player||{x:0,z:0,y:0};sun.position.set(c.x+L.x*80,c.y+Math.max(.15,L.y)*80,c.z+L.z*80);sun.target.position.set(c.x,c.y,c.z);
 rimLight.position.set(c.x-L.x*50,c.y+30,c.z-L.z*50);rimLight.target.position.set(c.x,c.y+1,c.z);
 if(water.material.uniforms&&water.material.uniforms.sunDirection)water.material.uniforms.sunDirection.value.copy(L);
 if(outlinePass&&running){const sel=[];for(const e of ents){if(!e.alive||!e.fig||!e.fig.visible)continue;const d=player?Math.hypot(e.x-player.x,e.z-player.z):99;if(e.isPlayer||d<28)sel.push(e.fig);}outlinePass.selectedObjects=sel;}
}
function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05);frameNo++;
 if(renderer.domElement.style.display==='none'||simMode)return;
 if(homeActive){homeOrbit(dt);return;}
 if(running){applyLook(dt);if(NET.role==='client')clientStep(dt);else if(!paused||NET.role==='host'){const sdt=specMode&&specReplayT>0?dt*.3:dt;stepWorld(sdt);if(specMode&&specSpeed>1&&!(specReplayT>0))for(let i=1;i<specSpeed&&running&&specMode;i++)stepWorld(dt);if(player&&player.sleeping&&!NET.role)for(let i=0;i<5&&player.sleeping&&running;i++)stepWorld(dt);if(NET.role==='host')hostTick(dt);}}
 zoneMesh.scale.set(zoneR,1,zoneR);
 for(const e of ents)animateFig(e,dt);animateAnimals(dt);campsVisual(dt);
 updateSky();grassU.time.value+=dt;
 if(water.material.uniforms&&water.material.uniforms.time)water.material.uniforms.time.value+=dt*.5;else if(simpleWaterMat){wnorm.offset.x+=dt*.01;wnorm.offset.y+=dt*.006;}
 zoneMesh.material.opacity=.22+.08*Math.sin(time*3);
 if(player){updateChunks(player.x,player.z);const hy=player.y+1.62*((player.look&&player.look.scale)||(CHARS[sel]&&CHARS[sel].scale)||1);
  if(camMode==='first'&&player.alive){camera.position.set(player.x,hy,player.z);camera.rotation.set(pitch,yaw,0,'YXZ');}
  else{const back=4.2,cx=player.x+Math.sin(yaw)*back*Math.cos(pitch),cz=player.z+Math.cos(yaw)*back*Math.cos(pitch),cy=hy+.5-Math.sin(pitch)*back;camera.position.set(cx,Math.max(H(cx,cz)+.4,cy),cz);camera.lookAt(player.x,hy+.1,player.z);
   if(!player.alive){camera.position.y+=1.5;camera.lookAt(player.x,player.y,player.z);}}
  const sw=player.swing>0?Math.sin((1-player.swing/.3)*Math.PI):0;fpArms.rotation.x=.1-sw*.9;fpArms.position.z=-.5-sw*.15;
  fpArms.position.y=-.3+(player.speed>.5?Math.sin(time*11)*.012:0);}
 hudT-=dt;if(hudT<=0&&player){hudT=.2;$('hp').style.width=Math.max(0,player.hp/player.maxhp*100)+'%';$('hu').style.width=player.hunger+'%';$('th').style.width=player.thirst+'%';sponsorHud();if($('favor'))$('favor').style.width=Math.max(0,Math.min(100,player.favor||0))+'%';
  $('weap').textContent='Weapon: '+WEAPONS[player.weapon].n+(player.ammo?` · ${player.ammo}`:'')+(player.blocking?' · 🛡':'')+((player.bag||[]).length?` · +${player.bag.length} in bag`:'');{const tb=$('throwBtn');if(tb)tb.style.visibility=THROWABLE.has(player.weapon)&&player.alive?'visible':'hidden';}{let inv=`🪵 Wood ${player.wood||0}  ·  🍖 Raw ${player.meat||0}`;if(player.jerky)inv+=`  ·  🥩 Jerky ${player.jerky}`;if((player.cloth||0)>0)inv+=`  ·  🩹 Cloth ${player.cloth}`;if((player.scrap||0)>0)inv+=`  ·  ⚙ Scrap ${player.scrap}`;if((player.charcoal||0)>0)inv+=`  ·  ⬛ Char ${player.charcoal}`;if((player.resin||0)>0)inv+=`  ·  🟤 Resin ${player.resin}`;if((player.fiber||0)>0)inv+=`  ·  🌾 Fiber ${player.fiber}`;if((player.hide||0)>0)inv+=`  ·  🟫 Hide ${player.hide}`;if((player.rope||0)>0)inv+=`  ·  🪢 Rope ${player.rope}`;if((player.torchUntil||0)>time)inv+=`  ·  🔥 Torch`;if(player.poisonCoat)inv+=`  ·  ☠ Poison`;if(player.heldPlace)inv+=`  ·  📦 ${PLACE_LABEL[player.heldPlace.kind]||player.heldPlace.kind}`;$('inv').textContent=inv;}$('dayl').textContent=`${practice?'Practice · ':''}${arena?arena.tag+' ':''}#${arenaCode(ARENA_SEED)} · Day ${Math.floor(time/dayLen)+1} · ${isNight()?'Night 🌙':'Day ☀'}${hazActive?(arenaId==='desert'?' · 🌪':arenaId==='tundra'?' · ❄':''):''} · ${Math.round(fpsNow)} fps${NET.role==='client'?` · ping ${NET.ping|0}ms`:NET.role==='host'?` · hosting ${NET.conns.length}`:''}`;
  $('zonename').textContent=zoneName(player.x,player.z);drawMinimap();if(typeof homeMarkStep==='function')homeMarkStep();
  let near=items.some(it=>Math.hypot(it.x-player.x,it.z-player.z)<2.6);const nearGift=running&&player&&gifts.some(g=>g.landed&&!g.opened&&Math.hypot(g.x-player.x,g.z-player.z)<2.8);const climbP=running&&player&&!player.climbing&&findClimb(player,true);
  const nearPlace=running&&player&&!placeMode&&nearestPickablePlace(player);const nearCampG=running&&player&&!placeMode&&nearestCampPickup(player);const held=player&&player.heldPlace;
  $('hint').textContent=specMode?'':(lifeMode||lifeScene==='train')?lifeHint():placeMode?(isTouch?'Tap to place · GRAB cancel pack':'Click to place · Esc packs item'):nearGift?(isTouch?'Tap GRAB — sponsor gift':'Press E — open sponsor gift'):player&&player.climbing?(isTouch?'Up to top out · JUMP near lip':'W/S climb · Space near top to mantle'):climbP?(isTouch?'JUMP to climb':'Space / JUMP to climb'):nearPlace?(isTouch?`Tap GRAB — pick up ${PLACE_LABEL[nearPlace.kind]||'item'}`:`Press E — pick up ${PLACE_LABEL[nearPlace.kind]||'item'}`):nearCampG?(isTouch?`Tap GRAB — pack ${PLACE_LABEL[nearCampG.kind]}`:`Press E — pack ${PLACE_LABEL[nearCampG.kind]}`):held?(isTouch?`Tap GRAB — place ${PLACE_LABEL[held.kind]}`:`Press E — place ${PLACE_LABEL[held.kind]}`):running&&near?(isTouch?'Tap GRAB to pick up':'Press E to pick up'):running&&nearWater(player)?(isTouch?'Tap GRAB to drink':'Press E to drink'):(!isTouch&&running&&document.pointerLockElement!==cv?'Click to lock mouse':'');updateAllyUI();}
 for(const it of items)if(it.type in WEAPONS&&!it.stuck)it.m.rotation.y+=dt*.8;
 if(specMode)specCam(dt);
 if(composer)composer.render();else renderer.render(scene,camera);
 fpsN++;const nowT=performance.now()/1000;if(!fpsT)fpsT=nowT;if(nowT-fpsT>=2){fpsNow=fpsN/(nowT-fpsT);fpsLog.push(fpsNow);fpsT=nowT;fpsN=0;
  if(running&&qSetting==='auto'&&fpsNow<28&&pixelRatio>.7){pixelRatio=Math.max(.7,pixelRatio-.2);renderer.setPixelRatio(pixelRatio);composer=null;}
  else if(running&&qSetting==='auto'&&fpsNow>55&&pixelRatio<Math.min(devicePixelRatio,QL.pr)){pixelRatio=Math.min(Math.min(devicePixelRatio,QL.pr),pixelRatio+.1);renderer.setPixelRatio(pixelRatio);}}}
loop();

// ---------- headless sim harness ----------
function runSim(maxSec=1200,opts={},dt=.1){startGame({sim:true,...opts});const stuckLog={};let t0=performance.now();const samples=[];
 while(running&&time<maxSec){stepWorld(dt);if(Math.floor(time)%60===0&&Math.abs(time-Math.round(time))<dt/2)samples.push({t:Math.round(time),alive:alive().length,zoneR:Math.round(zoneR),states:alive().reduce((a,e)=>(a[e.state]=(a[e.state]||0)+1,a),{})});}
 for(const e of ents)if(!e.isPlayer)stuckLog[e.name]=e.stuck||0;
 const r={simSeconds:Math.round(time),wallMs:Math.round(performance.now()-t0),winner:winner?`${winner.name} D${winner.d} (${winner.pers}, ${winner.kills} kills)`:null,aliveAtEnd:alive().length,deaths,samples,stuckEvents:stuckLog,animalKills:animalKills.reduce((o,k)=>(o[k.kind]=(o[k.kind]||0)+1,o),{}),animalsAlive:animals.filter(a=>a.alive).length,muttReleases};
 simMode=false;running=false;ents.forEach(e=>scene.remove(e.fig));ents=[];clearAnimals();return r;}
window.__game={setMove:(x,y)=>{moveX=x;moveY=y;},camDirs:()=>{const f=new THREE.Vector3();camera.getWorldDirection(f);f.y=0;f.normalize();return {f:[f.x,f.z],r:[-f.z,f.x]};},
 tp:(x,z,yw)=>{player.x=x;player.z=z;player.y=H(x,z);player.fig.position.set(x,player.y,z);if(yw!==undefined){yaw=yw;player.dir=yw+Math.PI;player.fig.rotation.y=player.dir;}},get player(){return player},get ents(){return ents},setCam:m=>{camMode=m;setCam();},get fps(){return fpsLog},quality:qName,get pr(){return pixelRatio},swing:()=>{player.swing=.3;},
 dbgWeap:()=>{const u=player.fig.userData;if(!u.weap)return 'none';player.fig.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(u.weap),ws=new THREE.Vector3();u.hand.getWorldScale(ws);return JSON.stringify({min:b.min.toArray().map(v=>v.toFixed(2)),max:b.max.toArray().map(v=>v.toFixed(2)),p:[player.x.toFixed(1),player.y.toFixed(2),player.z.toFixed(1)],ws:ws.toArray()});},offerAlly:(e,force)=>offerAlly(e,force),allyChance:e=>allyChance(e),cand:()=>{const c=allyCandidate();return c?c.name:null},setOrder,get allies(){return teamAllies()},step:s=>{for(let t=0;t<s;t+=.05)stepWorld(.05);},kill:(e,by)=>kill(e,by),get announcements(){return annLog},runSim,setTime:t=>{time=t;},sel:i=>{sel=i;},chunks:()=>chunks.filter(c=>c.m.visible).length+'/'+chunks.length,counts:{obstacles:obstacles.length,shore:SHORE.length}};

// ---------- alliances (leader = any human tribute) ----------
const TEAM=99,MAX_ALLIES=3;let onlyOneAnnounced=false,allyCand=null,betrayT=0;
function myTeam(){return player?player.ally:0;}
function viewer(){return player;}
function humans(){return ents.filter(e=>e.isHuman&&e.alive&&!e.ghost);}
function say(h,text){if(!h||h.isPlayer)announce(text);else if(h.conn)netSend(h.conn,{t:'ann',text});}
function teamAllies(h=player){return h?ents.filter(e=>e.alive&&e.ally&&e.ally===h.ally&&!e.isHuman):[];}
let lastCand=null,lastCandT=0;
function allyCandidate(h=player){if(!h||!h.alive)return null;let best=null,bd=8;for(const e of ents){if(e===h||!e.alive||e.isDummy||e.ally&&e.ally===h.ally)continue;const d=Math.hypot(e.x-h.x,e.z-h.z);if(d>=bd)continue;
 if(e.target===h&&e.state==='hunt')continue;if(h.lastHit===e&&time-h.lastHitT<8)continue;
 const fx=Math.sin(e.dir),fz=Math.cos(e.dir);if(!e.isHuman&&d>5.5&&((h.x-e.x)*fx+(h.z-e.z)*fz)/d<.2)continue;if(!LOS(e.x,e.z,h.x,h.z))continue;bd=d;best=e;}
 if(h.isPlayer){if(best){lastCand=best;lastCandT=time;}else if(lastCand&&lastCand.alive&&lastCand.ally!==h.ally&&time-lastCandT<2.5&&Math.hypot(lastCand.x-h.x,lastCand.z-h.z)<9)best=lastCand;}return best;}
function allyChance(e,h=player){const base={hider:.75,scavenger:.65,hunter:.18,career:.08,spar:.8}[e.pers]??.3;let c=base;
 if(e.pers==='career'&&([1,2,4].includes(h.d)||power(h)>power(e)*1.2))c=.6;
 if(h.weapon!=='fists')c+=.12;c+=Math.min(.2,h.kills*.06);c+=(h.hp/h.maxhp-.5)*.3;
 const n=alive().length;if(n<=8)c-=.2;if(n<=5)c-=.3;if(e.hitByPlayer&&e.lastHitBy===h)c-=.6;else if(e.hitByPlayer)c-=.3;if(e.ally===1&&allianceOn)c-=.15;
 if(power(h)<power(e)*.5)c-=.1;return Math.max(0,Math.min(.95,c));}
function bubble(e,text,col='#222'){if(simMode)return;const c=document.createElement('canvas');c.width=320;c.height=72;const x=c.getContext('2d');x.fillStyle='rgba(255,255,255,.92)';x.beginPath();x.roundRect(6,4,308,52,14);x.fill();x.beginPath();x.moveTo(150,56);x.lineTo(160,70);x.lineTo(170,56);x.fill();
 x.fillStyle=col;x.font='bold 28px system-ui';x.textAlign='center';x.fillText(text,160,40);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,fog:false}));s.scale.set(2.2,.5,1);s.position.y=e.fig.userData.h+1;e.fig.add(s);setTimeout(()=>{e.fig.remove(s);s.material.map.dispose();},2500);
 if(NET.role==='host')netBroadcast({t:'bub',i:ents.indexOf(e),text,col});}
function joinTeam(e,h){if(h.isPlayer)tutEvent('ally');h.favor=Math.min(100,(h.favor||0)+12);e.ally=h.ally;e.leader=h;e.mem.delete(h);e.target=null;e.state='follow';e.peaceUntil=0;refreshTag(e);}
function offerAlly(target,force,h=player){if(!h||!h.alive)return {ok:false};const e=target||allyCandidate(h);if(!e){return {ok:false,why:'nobody'};}
 if(e.isHuman){ // human-to-human offer: ask them
  if(e.isPlayer)showHumanOffer(h);else if(e.conn)netSend(e.conn,{t:'offer',from:ents.indexOf(h),name:h.name});say(h,`Alliance offer sent to ${e.name}.`);return {ok:true,pending:true};}
 if(teamAllies(h).length>=MAX_ALLIES){say(h,'You already have 3 allies.');return {ok:false,why:'max'};}
 if((e.askCd||{})[ents.indexOf(h)]>time){say(h,`${e.name} is ignoring you for now.`);return {ok:false,why:'cooldown'};}
 e.askCd=e.askCd||{};e.askCd[ents.indexOf(h)]=time+25;const ch=allyChance(e,h),roll=force??Math.random();
 if(roll<ch){joinTeam(e,h);const l=pick(['Deal.','Together, then.','I\'ve got your back.','Fine. Stay close.']);bubble(e,l,'#187a2c');say(h,`${e.name} (D${e.d}) joined you: "${l}"`);if(h.isPlayer)tone(520,.12,'triangle',.15,780);return {ok:true,chance:ch};}
 const l=pick(['Not a chance.','Get lost.','I work alone.','Nice try.']);bubble(e,l,'#a01818');
 const angry=Math.random()<e.P.aggr*.7;if(angry&&time>GRACE){remember(e,h);e.target=h;e.state='hunt';e.askCd[ents.indexOf(h)]=time+60;say(h,`${e.name}: "${l}" — they turn on you!`);}else say(h,`${e.name}: "${l}"`);
 return {ok:false,why:'declined',chance:ch,angry};}
function acceptHumanOffer(fromIdx,toEnt){const h=ents[fromIdx];if(!h||!h.alive||!toEnt.alive)return;const old=toEnt.ally;for(const e of ents)if(e.alive&&old&&e.ally===old&&e!==toEnt){e.ally=h.ally;if(!e.isHuman)e.leader=e.leader;refreshTag(e);}toEnt.ally=h.ally;refreshTag(toEnt);for(const e of ents)refreshTag(e);
 announce(`${h.name} and ${toEnt.name} formed an alliance!`);if(NET.role==='host')netBroadcast({t:'ann',text:`${h.name} and ${toEnt.name} formed an alliance!`});}
function showHumanOffer(h){const box=$('offerBox');box.innerHTML=`<div>${h.name} offers an alliance</div><button id="offYes">Accept</button><button id="offNo">Decline</button>`;box.classList.remove('hidden');
 const done=y=>{box.classList.add('hidden');if(NET.role==='client')netSend(NET.conn,{t:'offerReply',from:NET.pendingFrom,yes:y});else if(y)acceptHumanOffer(ents.indexOf(h),player);};
 $('offYes').onclick=()=>done(true);$('offNo').onclick=()=>done(false);setTimeout(()=>box.classList.add('hidden'),12000);}
function setOrder(o,h=player){h.order=o;for(const a of teamAllies(h))a.holdAt=o==='hold'?[a.x,a.z]:null;say(h,'Allies: '+({follow:'Follow me',hold:'Hold here',scavenge:'Go scavenge'}[o]));if(h.isPlayer)updateAllyUI(true);}
function dismissAlly(e,h=player){if(!e||e.ally!==h.ally||e.isHuman)return;e.ally=0;e.leader=null;e.peaceUntil=time+90;e.peaceWith=h;e.mem.delete(h);e.state='patrol';const a=Math.atan2(e.z-h.z,e.x-h.x);e.tx=e.x+Math.cos(a)*40;e.tz=e.z+Math.sin(a)*40;refreshTag(e);bubble(e,'Good luck.');say(h,`You parted ways with ${e.name}.`);if(h.isPlayer)updateAllyUI(true);}
function betray(e,why){const h=e.leader||player;e.ally=0;e.leader=null;remember(e,h);e.target=h;e.state='hunt';e.ambushBonus=true;refreshTag(e);bubble(e,'Sorry. Only one wins.','#a01818');say(h,`${e.name} has betrayed you!${why?' ('+why+')':''}`);if(h.isPlayer&&!simMode)tone(200,.4,'sawtooth',.2,90);if(h.isPlayer)updateAllyUI(true);}
function checkTeamEnd(){if(onlyOneAnnounced||practice)return;const al=alive();if(al.length>1&&al[0].ally&&al.every(e=>e.ally===al[0].ally)&&al.some(e=>e.isHuman)){onlyOneAnnounced=true;
 for(const e of al){e.ally=0;e.leader=null;refreshTag(e);}for(const e of al)if(!e.isHuman){const h=al.find(x=>x.isHuman);remember(e,h);e.target=h;e.state='hunt';}
 announce('Only one can win! Your alliance dissolves.');if(NET.role==='host')netBroadcast({t:'ann',text:'Only one can win! Alliances dissolve.'});updateAllyUI(true);}}
function allyTick(dt){betrayT-=dt;const doBetray=betrayT<=0;if(doBetray)betrayT=10;
 for(const h of humans()){const team=teamAllies(h);if(!team.length)continue;h.shareT=(h.shareT??rnd(45,90))-dt;
  if(h.shareT<=0){h.shareT=rnd(45,90);const a=pick(team);if(Math.hypot(a.x-h.x,a.z-h.z)<15){if(h.hunger<65&&a.hunger>55){h.hunger=Math.min(100,h.hunger+20);a.hunger-=10;say(h,`${a.name} gave you berries`);}else if(h.thirst<65&&a.thirst>55){h.thirst=Math.min(100,h.thirst+20);a.thirst-=10;say(h,`${a.name} shared some water`);}}}
  if(doBetray&&!practice){const n=alive().length;for(const a of team){const tr={career:.55,hunter:.5,scavenger:.35,hider:.2}[a.pers]??.3;let p=0;if(n<=4)p=tr;else if(n<=7)p=tr*.12;if(a.hunger<15&&a.thirst<15)p+=.08;if(Math.random()<p){betray(a,n<=4?'only '+n+' left':'desperate');break;}}}}
 checkTeamEnd();}
function allyThink(e){const h=e.leader&&e.leader.alive&&e.leader.ally===e.ally?e.leader:humans().find(x=>x.ally===e.ally);if(!h){e.ally=0;refreshTag(e);return;}e.leader=h;
 const hpF=e.hp/e.maxhp;perceive(e);
 let threat=null,bd=26;for(const o of ents){if(!o.alive||o.ghost||o.isDummy||o.ally&&o.ally===e.ally)continue;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d>bd)continue;
  if(o.target===h||o.target===e||(h.lastHit===o&&time-h.lastHitT<8)||(h.lastAttacker===o&&time-h.lastAttackT<8)){bd=d;threat=o;}}
 e.hiding=false;const dp=Math.hypot(h.x-e.x,h.z-e.z),order=h.order||'follow';
 if(threat&&time>GRACE&&hpF>.2){e.state='hunt';e.target=threat;remember(e,threat);e.tx=threat.x;e.tz=threat.z;e.pace=1;return;}
 e.target=null;
 if(e.thirst<30){e.state='drink';if(nearWater(e)){pickup(e);e.pace=0;}else{const s=nearestShore(e);if(s){e.tx=s[0];e.tz=s[1];}e.pace=.8;}return;}
 if(e.hunger<30||order==='scavenge'){const it=nearestItem(e,i=>(i.type==='food'||i.type==='berries'||i.type==='meat'||(i.type in WEAPONS&&WEAPONS[i.type].dmg>WEAPONS[e.weapon].dmg)),order==='scavenge'?45:30);
  if(it&&Math.hypot(it.x-h.x,it.z-h.z)<60){e.state='forage';e.tx=it.x;e.tz=it.z;e.pace=.8;if(Math.hypot(it.x-e.x,it.z-e.z)<2)pickup(e);return;}}
 if(order==='hold'){if(!e.holdAt)e.holdAt=[e.x,e.z];e.state='hold';e.tx=e.holdAt[0];e.tz=e.holdAt[1];e.pace=.6;return;}
 const idx=teamAllies(h).indexOf(e),side=[1,-1,0][idx]??1,ang=h.dir+Math.PI+side*.95,dist=idx===2?6:4.5;
 e.state='follow';e.tx=h.x+Math.sin(ang)*dist;e.tz=h.z+Math.cos(ang)*dist;e.pace=dp>14?1:dp>6?.8:.5;}
// ---------- alliance UI ----------
let allyUIKey='';
function updateAllyUI(force){if(simMode)return;const me=viewer();if(!me)return;
 const cand=NET.role==='client'?(NET.cand>=0?ents[NET.cand]:null):allyCandidate();if(cand)tutEvent('allyNear');allyCand=cand;
 const team=teamAllies(me);
 const ab=$('allyBtn');if(ab)ab.classList.toggle('hidden',!(running&&cand&&!lifeMode&&!lifeArena&&!specMode&&(team.length<MAX_ALLIES||cand.isHuman)));
 if(cand&&running&&!specMode&&!isTouch&&$('hint').textContent==='')$('hint').textContent=`Press F to offer ${cand.name} an alliance`;
 const order=(NET.role==='client'?NET.order:player.order)||'follow';
 const key=team.map(a=>a.name).join()+order;const panel=$('allies');panel.classList.toggle('hidden',!running||!team.length);
 if(force||key!==allyUIKey){allyUIKey=key;panel.innerHTML=`<div class="ah">Allies</div>`+team.map(a=>`<div class="ar"><div class="ab"><i data-hp="${a.name}"></i></div><span>${a.name} D${a.d}</span><b data-dis="${a.name}">✕</b></div>`).join('')+
  `<div class="ao">${['follow','hold','scavenge'].map((o,i)=>`<button data-o="${o}" class="${order===o?'on':''}">${['Follow','Hold','Scavenge'][i]}${isTouch?'':' ('+(i+1)+')'}</button>`).join('')}</div>`;
  panel.querySelectorAll('[data-o]').forEach(b=>{const f=ev=>{ev.preventDefault();ev.stopPropagation();cmdOrder(b.dataset.o);};b.addEventListener('touchstart',f,{passive:false});b.addEventListener('click',f);});
  panel.querySelectorAll('[data-dis]').forEach(b=>{const f=ev=>{ev.preventDefault();ev.stopPropagation();cmdDismiss(b.dataset.dis);};b.addEventListener('touchstart',f,{passive:false});b.addEventListener('click',f);});}
 for(const a of team){const i=panel.querySelector(`[data-hp="${a.name}"]`);if(i)i.style.width=Math.max(0,a.hp/a.maxhp*100)+'%';}}
function cmdOffer(){if(NET.role==='client')NET.inp.offer=(NET.inp.offer||0)+1;else offerAlly();}
function cmdOrder(o){if(NET.role==='client'){netSend(NET.conn,{t:'order',o});NET.order=o;updateAllyUI(true);}else setOrder(o);}
function cmdDismiss(name){if(NET.role==='client')netSend(NET.conn,{t:'dismiss',name});else{const a=teamAllies().find(t=>t.name===name);if(a)dismissAlly(a);}}
{const ab=$('allyBtn');const f=ev=>{ev.preventDefault();ev.stopPropagation();audio();if(running)cmdOffer();};ab.addEventListener('touchstart',f,{passive:false});ab.addEventListener('mousedown',f);}

// ---------- modes, home screen, pause, tutorial ----------
let practice=false,survK=1,paused=false,homeActive=true,gameMode='solo',modelsReady=false,homeT=0;
function hideGameUI(){['hud','count','cross','mapwrap','pauseBtn','touch','btns','allies','allyBtn','campBtn','aidBtn','campMenu','sleepOv','tut','offerBox','fortPrompt','pauseMenu','fullMap','keysBtn','keysPanel','invBtn','invPanel','lifeHud','lifeSheet','lifeTalk'].forEach(s=>$(s).classList.add('hidden'));mapOpen=false;mapPausedUs=false;invOpen=false;invPausedUs=false;clearClientProjs();keysAutoT&&clearTimeout(keysAutoT);keysAutoT=0;$('danger').style.opacity=0;}
function showHome(){specCleanup();if($('hint'))$('hint').textContent='';fpArms.visible=false;running=false;paused=false;practice=false;clearWorld();player=null;hideGameUI();['select','end','online','arena','lifeMenu','lifeDist','lifeCustom','lifeStory'].forEach(s=>{const el=$(s);if(el)el.classList.add('hidden');});hideLifeUI();lifeTeardownWorld();lifeMode=false;lifeArena=false;$('home').classList.remove('hidden');homeActive=true;renderer.domElement.style.display='block';if(document.pointerLockElement)document.exitPointerLock();}
function homeOrbit(dt){homeT+=dt;time=40;const a=homeT*.05,r=70;camera.position.set(Math.cos(a)*r,26+H(Math.cos(a)*r,Math.sin(a)*r),Math.sin(a)*r);camera.lookAt(0,4,0);updateChunks(camera.position.x*.5,camera.position.z*.5);updateSky();grassU.time.value+=dt;
 if(water&&water.material.uniforms&&water.material.uniforms.time)water.material.uniforms.time.value+=dt*.5;if(zoneMesh)zoneMesh.scale.set(R,1,R);if(composer)composer.render();else renderer.render(scene,camera);}
function goSelect(mode){gameMode=mode;homeActive=false;$('home').classList.add('hidden');$('select').classList.remove('hidden');renderer.domElement.style.display='none';$('start').textContent=mode==='practice'?'Start Practice':'Enter the Arena';}
$('mPractice').onclick=()=>{audio();goSelect('practice');};$('mSolo').onclick=()=>{audio();goSelect('solo');};$('mOnline').onclick=()=>{audio();openOnline();};
$('sBack').onclick=()=>showHome();$('endHome').onclick=()=>{netClose();showHome();};
function onReady(){const room=new URLSearchParams(location.search).get('room');if(room){openOnline();$('oCode').value=room.toUpperCase();setTimeout(()=>$('oJoin').click(),300);}}
let keysOpen=false,keysAutoT=0,keysDismissed=false;
function hideKeysUI(){keysAutoT&&clearTimeout(keysAutoT);keysAutoT=0;keysOpen=false;const b=$('keysBtn'),p=$('keysPanel');if(b)b.classList.add('hidden');if(p)p.classList.add('hidden');}
function setKeysPanel(open){if(isTouch){hideKeysUI();return;}keysOpen=!!open;const b=$('keysBtn'),p=$('keysPanel');if(b)b.classList.remove('hidden');if(p)p.classList.toggle('hidden',!keysOpen);if(b)b.textContent=keysOpen?'Hide':'Keys';}
function openKeysLegend(auto){if(isTouch)return hideKeysUI();keysAutoT&&clearTimeout(keysAutoT);keysAutoT=0;
 if(auto)keysDismissed=false;setKeysPanel(true);
 if(auto){keysAutoT=setTimeout(()=>{keysAutoT=0;setKeysPanel(false);},10000);}}
function dismissKeysLegend(){keysDismissed=true;keysAutoT&&clearTimeout(keysAutoT);keysAutoT=0;setKeysPanel(false);}
function toggleKeysLegend(){if(isTouch)return;keysAutoT&&clearTimeout(keysAutoT);keysAutoT=0;if(keysOpen)dismissKeysLegend();else{keysDismissed=false;setKeysPanel(true);}}
{const kb=$('keysBtn');if(kb)kb.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleKeysLegend();});
 const kc=$('keysClose');if(kc)kc.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();dismissKeysLegend();});}
function togglePause(){if(mapOpen){closeFullMap();return;}if(!running&&!paused)return;paused=!paused;$('pauseMenu').classList.toggle('hidden',!paused);$('pauseNote').textContent=NET.role?'Online matches keep running while this menu is open.':'';if(paused&&document.pointerLockElement)document.exitPointerLock();}
{const pb=$('pauseBtn');const f=ev=>{ev.preventDefault();ev.stopPropagation();togglePause();};pb.addEventListener('touchstart',f,{passive:false});pb.addEventListener('click',f);}
$('pResume').onclick=()=>togglePause();$('pQuit').onclick=()=>{if(lifeArena){netClose();lifeFinishGames(false,'leaving');return;}if(lifeMode){lifeSave();netClose();openLifeMenu();return;}netClose();showHome();};
function bindMapTap(el,fn){if(!el)return;let last=0;const go=ev=>{ev.preventDefault();ev.stopPropagation();const n=performance.now();if(n-last<350)return;last=n;fn();};el.addEventListener('click',go);el.addEventListener('touchend',go,{passive:false});}
bindMapTap(mm,()=>toggleFullMap());
bindMapTap($('fmClose'),()=>closeFullMap());
bindMapTap(fm,()=>closeFullMap());
$('fullMap')&&$('fullMap').addEventListener('click',ev=>{if(ev.target===$('fullMap'))closeFullMap();});
addEventListener('keydown',e=>{if(!running)return;if(e.code==='KeyM')toggleFullMap();if((e.code==='Escape'||e.code==='KeyP')&&mapOpen){e.preventDefault();closeFullMap();}});
const TUT=[['move','Move: '+(isTouch?'drag the left joystick':'W A S D or arrow keys')+(isTouch?'':'. Open <b>Keys</b> (bottom-right) anytime for the full shortcut list')],['look','Look around: '+(isTouch?'drag the right joystick':'move the mouse (click to lock it)')],['hit','Attack: '+(isTouch?'tap ATK':'left click')+' — hit a straw dummy to the east'],
 ['jump','Jump: '+(isTouch?'tap JUMP':'Space')+' — face a tree, rock, or wall and press Space to climb; keep pushing up (or Space near the lip) to mantle on top'],['grab','Grab: '+(isTouch?'tap GRAB':'press E')+' near weapons and food, or at water to drink'],['cam','Camera: '+(isTouch?'tap CAM':'press V')+' to switch first/third person'],
 ['ally','Allies: walk up to a sparring tribute and '+(isTouch?'tap 🤝 ALLY':'press F')+'. Give orders in the Allies panel'+(isTouch?'':' (1 follow / 2 hold / 3 scavenge)')],['map','Minimap (top right): '+(isTouch?'tap':'click or press M for')+' fullscreen map. White arrow = you, gold = Cornucopia, red = firestorm, green = allies. In your district the minimap shows the town, follows you, and marks 🏠 your home in pink (a pink arrow at the edge points to it when it is off the map). Pause with II'+(isTouch?'':' / Esc / P')+'.'+(isTouch?'':' Desktop: C camp · G AID · B/Shift block.')]];
let tutI=-1;function startTutorial(){tutI=0;showTut();}
function showTut(){if(tutI<0||tutI>=TUT.length){$('tut').classList.add('hidden');tutI=-1;return;}$('tut').classList.remove('hidden');$('tutText').innerHTML=`<b>Step ${tutI+1}/${TUT.length}</b><br>${TUT[tutI][1]}`;$('tutNext').textContent=tutI===TUT.length-1?'Done':'Next';}
function tutEvent(k){if(tutI>=0&&TUT[tutI][0]===k){tutI++;setTimeout(showTut,400);}}
$('tutNext').onclick=()=>{tutI++;showTut();};$('tutSkip').onclick=()=>{tutI=-1;showTut();};
function cmdAttack(){if(NET.role==='client'){NET.inp.atkUntil=performance.now()+150;return;}attack(player);}
function cmdJump(){tutEvent('jump');if(NET.role==='client'){NET.inp.jump=(NET.inp.jump||0)+1;return;}doJump(player);}
function cmdUse(){tutEvent('grab');if(NET.role==='client'){NET.inp.use=(NET.inp.use||0)+1;return;}pickup(player);}
addEventListener('keydown',e=>{if(e.code==='KeyV')tutEvent('cam');});document.querySelector('#btns [data-b="cam"]').addEventListener('touchstart',()=>tutEvent('cam'));
addEventListener('mousemove',()=>{if(document.pointerLockElement)tutEvent('look');});
const _al=applyLook;
// ---------- ONLINE (PeerJS WebRTC, host-authoritative) ----------
const NET={role:null,peer:null,conns:[],conn:null,lobby:[],code:'',me:null,inp:{},ping:0,cand:-1,order:'follow',snapT:0,inT:0,pingT:0,myChar:0,pendingFrom:-1};
function netSend(c,m){try{if(c&&c.open)c.send(m);}catch(e){}}
function netBroadcast(m){for(const c of NET.conns)netSend(c,m);}
function netClose(){try{NET.conns.forEach(c=>c.close());NET.conn&&NET.conn.close();NET.peer&&NET.peer.destroy();}catch(e){}NET.role=null;NET.peer=null;NET.conns=[];NET.conn=null;NET.lobby=[];}
function loadPeer(){return window.Peer?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';s.onload=res;s.onerror=()=>rej(new Error('Could not load PeerJS'));document.head.appendChild(s);});}
function oStatus(t){$('oStatus').textContent=t;}
function openOnline(){homeActive=false;['home','select'].forEach(s=>$(s).classList.add('hidden'));$('online').classList.remove('hidden');renderer.domElement.style.display='none';
 $('oName').value=$('oName').value||localStorage.getItem('ta_name')||'';renderOChars();renderLobby();}
function renderOChars(){$('oChars').innerHTML=CHARS.map((c,i)=>`<button data-c="${i}" class="${i===NET.myChar?'on':''}">${c.name.split(' ')[0]} D${c.d}</button>`).join('');
 $('oChars').querySelectorAll('button').forEach(b=>b.onclick=()=>{NET.myChar=+b.dataset.c;renderOChars();if(NET.role==='client')netSend(NET.conn,{t:'char',char:NET.myChar});if(NET.role==='host'){NET.lobby[0].char=NET.myChar;pushLobby();}});}
function myName(){const n=($('oName').value||'').trim().slice(0,14)||CHARS[NET.myChar].name.split(' ')[0];localStorage.setItem('ta_name',n);return n;}
function renderLobby(){const L=NET.lobby;$('oLobby').innerHTML=L.length?`<b>Room ${NET.code}</b> · ${L.length}/6 players · AI fills to 24<div style="opacity:.75;font-size:12px;margin:4px 0">Biome rolls when the host starts (Wilds / Desert / Tundra / Urban)</div>`+L.map((p,i)=>`<div>${i===0?'👑 ':'• '}${p.name} — ${CHARS[p.char].name} (D${CHARS[p.char].d})</div>`).join(''):'';
 $('oStart').classList.toggle('hidden',NET.role!=='host');$('oCopy').classList.toggle('hidden',!NET.code);}
function pushLobby(){renderLobby();netBroadcast({t:'lobby',players:NET.lobby.map(p=>({name:p.name,char:p.char})),code:NET.code});}
function inviteLink(){return location.origin+location.pathname+'?room='+NET.code;}
$('oCopy').onclick=()=>{const l=inviteLink();(navigator.clipboard?navigator.clipboard.writeText(l):Promise.reject()).then(()=>oStatus('Invite link copied: '+l)).catch(()=>oStatus('Share this link: '+l));if(navigator.share&&isTouch)navigator.share({title:'Tribute Arena',url:l}).catch(()=>{});};
$('oBack').onclick=()=>{netClose();showHome();};
$('oHost').onclick=async()=>{audio();netClose();oStatus('Connecting to matchmaking…');try{await loadPeer();}catch(e){return oStatus(e.message);}
 const code=Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*31)]).join('');
 const peer=new Peer('tribarena-'+code,{debug:0});NET.peer=peer;
 peer.on('open',()=>{NET.role='host';NET.code=code;NET.lobby=[{name:myName(),char:NET.myChar,conn:null}];oStatus('Room ready. Share the code or link.');pushLobby();});
 peer.on('error',e=>oStatus('Network error: '+(e.type||e.message)));
 peer.on('connection',c=>{c.on('open',()=>{if(running||NET.lobby.length>=6){netSend(c,{t:'full'});setTimeout(()=>c.close(),300);return;}NET.conns.push(c);});
  c.on('data',m=>hostOnData(c,m));c.on('close',()=>hostOnClose(c));c.on('error',()=>hostOnClose(c));});};
$('oJoin').onclick=async()=>{audio();const code=($('oCode').value||'').trim().toUpperCase();if(code.length<4)return oStatus('Enter the room code.');netClose();oStatus('Connecting…');
 try{await loadPeer();}catch(e){return oStatus(e.message);}
 const peer=new Peer(undefined,{debug:0});NET.peer=peer;
 peer.on('error',e=>oStatus(e.type==='peer-unavailable'?'Room not found.':'Network error: '+(e.type||e.message)));
 peer.on('open',()=>{const c=peer.connect('tribarena-'+code,{reliable:true});NET.conn=c;
  const to=setTimeout(()=>{if(!c.open)oStatus('Could not reach host (strict network/firewall?).');},15000);
  c.on('open',()=>{clearTimeout(to);NET.role='client';NET.code=code;oStatus('Joined! Waiting for host to start…');netSend(c,{t:'hello',name:myName(),char:NET.myChar});});
  c.on('data',m=>clientOnData(m));c.on('close',()=>clientHostLeft());});};
$('oStart').onclick=()=>{if(NET.role!=='host')return;hostStart();};
function hostOnData(c,m){const L=NET.lobby;let p=L.find(x=>x.conn===c);
 if(m.t==='hello'){if(!p){p={name:m.name,char:m.char|0,conn:c};L.push(p);}pushLobby();return;}
 if(m.t==='char'&&p){p.char=m.char|0;pushLobby();return;}
 if(m.t==='ping'){netSend(c,{t:'pong',ts:m.ts});return;}
 if(m.t==='camp'&&p&&p.ent){if(m.a==='wake')wakeUp(p.ent,'');else if(m.a==='craftlast')craftLast(p.ent);else if(PLACE_CRAFTS.has(m.a))craftAndPlace(p.ent,m.a);else campAction(p.ent,m.a);return;}
 if(m.t==='place'&&p&&p.ent){const kind=m.kind;p.ent.heldPlace=null;
  if(m.campG||kind==='snare'||kind==='decoy'||kind==='alarm'){const c=myCampNear(p.ent,4.5);if(!c)return;if(kind==='snare'){c.snare=true;c.snareT=time+rnd(50,90);}if(kind==='decoy')c.decoy=true;if(kind==='alarm')c.alarm=true;campSet(c);return;}
  if(!PLACE_LIMITS[kind]&&kind!=='smoke')return;const tree=kind==='treefort'?nearestFortTree({x:m.x,z:m.z},4):null;spawnPlaceable(kind,m.x,m.z,m.dir||p.ent.dir,p.ent,{tree});return;}
 if(m.t==='fortBuild'&&p&&p.ent){const tree=nearestFortTree({x:m.x,z:m.z},4)||nearestFortTree(p.ent,8);if(!tree)return;if(countPlace(p.ent,'treefort')>=1)return;const need=recipeFor('treefort',p.ent);if(!need||!takeMat(p.ent,need))return;spawnPlaceable('treefort',tree.x,tree.z,p.ent.dir,p.ent,{tree});return;}
 if(m.t==='placePick'&&p&&p.ent){const pl=placeables.find(x=>x.id===m.id);if(pl)pickupPlaceable(p.ent,pl);return;}
 if(m.t==='campPick'&&p&&p.ent){const c=camps.find(x=>x.id===m.cid)||myCampNear(p.ent,4);if(!c)return;pickupCampGadget(p.ent,{camp:c,kind:m.kind});return;}
 if(m.t==='aid'&&p&&p.ent){const was=player;player=p.ent;requestAid();player=was;return;}
 const e=p&&p.ent;if(!e)return;
 if(m.t==='inv'){invAction(e,m.a,m.k,m.i);return;}
 if(m.t==='throw'){e.dir=(e.inp&&e.inp.yaw||0)+Math.PI;throwWeapon(e,m.el);return;}
 if(m.t==='in'){e.inp=m;}
 else if(m.t==='order')setOrder(m.o,e);
 else if(m.t==='dismiss'){const a=teamAllies(e).find(t=>t.name===m.name);if(a)dismissAlly(a,e);}
 else if(m.t==='offerReply'){if(m.yes)acceptHumanOffer(m.from,e);else say(ents[m.from],`${e.name} declined your alliance.`);}}
function hostOnClose(c){NET.conns=NET.conns.filter(x=>x!==c);const p=NET.lobby.find(x=>x.conn===c);if(!p)return;NET.lobby=NET.lobby.filter(x=>x!==p);
 if(p.ent&&p.ent.alive){const e=p.ent;e.isRemote=false;e.isHuman=false;e.conn=null;e.pers='hunter';e.P=PERS.hunter;e.ally=0;e.state='patrol';refreshTag(e);announce(`${e.name} disconnected — an AI takes over`);netBroadcast({t:'ann',text:`${e.name} disconnected — an AI takes over`});}
 if(!running)pushLobby();}
function entInit(e){return {name:e.name,d:e.d,look:e.look,maxhp:e.maxhp,ally:e.ally,human:e.isHuman,weapon:e.weapon,dummy:!!e.isDummy};}
function hostStart(){sel=NET.myChar;const biome=ARENAS[Math.floor(Math.random()*ARENAS.length)].id,seed=(Math.random()*0xffffffff)|0;
 const remotes=NET.lobby.slice(1).map(p=>({name:p.name,char:p.char,conn:p.conn}));startGame({remotes,myName:NET.lobby[0].name,biome,seed});player.name=NET.lobby[0].name;refreshTag(player);
 remotes.forEach((r,i)=>{NET.lobby[i+1].ent=r.ent;});const init=ents.map(entInit);
 for(const p of NET.lobby.slice(1))netSend(p.conn,{t:'start',biome:arenaId,seed:ARENA_SEED,me:ents.indexOf(p.ent),ents:init,items:items.map(i=>[i.id,i.type,+i.x.toFixed(2),+i.z.toFixed(2)]),time});NET.sentVer=itemsVer;}
function q(v,k=100){return Math.round(v*k)/k;}
function hostTick(dt){NET.snapT-=dt;if(NET.snapT>0||!NET.conns.length)return;NET.snapT=1/12;
 const E=ents.map(e=>[q(e.x),q(e.z),q(e.y),q(e.dir),Math.round(e.hp),q(e.speed,10),e.alive?1:0,WI.indexOf(e.weapon),e.swing>.2?1:0,e.ally||0,e.flash>0?1:0]);
 const base={t:'s',time:q(time,10),zr:q(zoneR,10),e:E,a:animalSnap(),c:campSnap(),g:giftSnap(),p:placeSnap(),pj:projs.map(p=>[p.kind,q(p.x,100),q(p.y,100),q(p.z,100),q(Math.atan2(p.vx,p.vz),100),p.grav?q(-Math.atan2(p.vy,Math.hypot(p.vx,p.vz)),100):0])};if(NET.sentVer!==itemsVer){base.items=items.map(i=>[i.id,i.type,q(i.x),q(i.z)]);NET.sentVer=itemsVer;}
 for(const p of NET.lobby.slice(1)){const e=p.ent;if(!e)continue;const c=allyCandidate(e);netSend(p.conn,{...base,me:{hu:Math.round(e.hunger),th:Math.round(e.thirst),cand:c?ents.indexOf(c):-1,order:e.order||'follow',wd:e.wood||0,mt:e.meat||0,sl:e.sleeping?1:0,kills:e.kills,ammo:e.ammo|0,bl:e.blocking?1:0,fv:Math.round(e.favor||0),sc:e.scrap|0,ch:e.charcoal|0,rs:e.resin|0,cl:e.cloth|0,fb:e.fiber|0,hd:e.hide|0,rp:e.rope|0,lc:e.lastCraft||'',iv:invSnap(e)}});}}
// ---- client side ----
function clientOnData(m){
 if(m.t==='lobby'){NET.lobby=m.players;NET.code=m.code;renderLobby();return;}
 if(m.t==='full'){oStatus('Room is full or already playing.');return;}
 if(m.t==='pong'){NET.ping=performance.now()-m.ts;return;}
 if(m.t==='start')return clientStart(m);
 if(m.t==='s')return clientSnap(m);
 if(m.t==='ann'){announce(m.text);if(m.cannon)cannon();return;}
 if(m.t==='fallen'){if(m.cannon)cannon();const rec={t:Math.round(time),name:m.name,d:m.d,zone:m.zone||''};deaths.push(rec);queueFallen(rec);updateCount();return;}
 if(m.t==='anthem'){if(NET.role==='client')playAnthem(true);return;}
 if(m.t==='bub'){const e=ents[m.i];if(e)bubble(e,m.text,m.col);return;}
 if(m.t==='offer'){NET.pendingFrom=m.from;showHumanOffer({name:m.name});return;}
 if(m.t==='dead'){if(player){player.alive=false;camMode='third';setCam();endGame(false,m.by?{name:m.by}:null);}return;}
 if(m.t==='over'){const win=player&&m.winner===player.name&&player.alive;if(win)endGame(true);else if(player&&player.alive){announce(`${m.winner} won the Games!`);endGame(false,{name:m.winner+' (winner)'});}}}
function clientStart(m){if(m.biome){rebuildArena(m.biome,m.seed|0);syncArenaSky();}
 clearWorld();items.forEach(i=>scene.remove(i.m));items=[];for(const [id,t,x,z] of m.items)addItem(t,x,z,id);
 practice=false;survK=1;homeActive=false;time=m.time;
 ents=m.ents.map((c,i)=>{if(c.dummy)return null;const e=makeEnt({name:c.name,d:c.d,hp:c.maxhp,spd:1,str:1,stl:.5,look:c.look,weapon:c.weapon,ally:c.ally,remote:c.human&&i!==m.me},i===m.me);e.ally=c.ally;e.isHuman=c.human;if(e.tag)refreshTag(e);return e;}).filter(Boolean);
 player=ents[m.me];NET.me=player;const ch=CHARS.findIndex(c=>c.model===player.look.model);sel=ch>=0?ch:0;sleeveMat.color.setHex(CHARS[sel].c);
 for(const e of ents)if(e.tag)refreshTag(e);
 showGameUI();setCam();announce(`${arena.tag} ${arena.name} · Arena #${arenaCode(ARENA_SEED)}`);}
function clientSnap(m){time=m.time;zoneR=m.zr;NET.lastSnap=performance.now();if(NET.role==="client")nightCycle();
 m.e.forEach((a,i)=>{const e=ents[i];if(!e)return;const [x,z,y,dir,hp,sp,al,wi,sw,ally,fl]=a;
  if(!e.net){e.x=x;e.z=z;e.y=y;e.dir=dir;}e.net={x,z,y,dir};e.hp=hp;e.speed=sp;if(fl)e.flash=.15;
  if(e.alive&&!al){e.alive=false;const u=e.fig.userData;u.oneShot=0;playOnce(e.fig,'death',1.2);u.oneShot=99;if(e.tag)e.tag.visible=false;}
  const w=WI[wi]||'fists';if(w!==e.weapon){e.weapon=w;if(e===player)setWeaponModel();else giveWeaponMesh(e.fig,w);}
  if(sw&&!e.netSw)playOnce(e.fig,w==='fists'?'punch':'slash',.5);e.netSw=sw;if(sw&&e===player)player.swing=.3;
  if((e.ally||0)!==ally){e.ally=ally;for(const o of ents)refreshTag(o);}});
 if(m.pj)clientProjs(m.pj);
 if(m.items){const keep=new Set(m.items.map(i=>i[0]));for(const it of items.slice())if(!keep.has(it.id)){scene.remove(it.m);items.splice(items.indexOf(it),1);}const have=new Set(items.map(i=>i.id));for(const [id,t,x,z] of m.items)if(!have.has(id))addItem(t,x,z,id);}
 if(m.me&&player){player.hunger=m.me.hu;player.thirst=m.me.th;NET.cand=m.me.cand;NET.order=m.me.order;player.kills=m.me.kills;player.wood=m.me.wd;player.meat=m.me.mt;if(m.me.ammo!=null)player.ammo=m.me.ammo;player.blocking=!!m.me.bl;player.blockHeld=player.blocking;if(m.me.fv!=null)player.favor=m.me.fv;if(m.me.sc!=null)player.scrap=m.me.sc;if(m.me.ch!=null)player.charcoal=m.me.ch;if(m.me.rs!=null)player.resin=m.me.rs;if(m.me.cl!=null)player.cloth=m.me.cl;if(m.me.fb!=null)player.fiber=m.me.fb;if(m.me.hd!=null)player.hide=m.me.hd;if(m.me.rp!=null)player.rope=m.me.rp;if(m.me.lc!==undefined)player.lastCraft=m.me.lc||null;if(m.me.iv)applyInv(player,m.me.iv);if(!m.me.sl&&player.sleeping)$('sleepOv').classList.add('hidden');player.sleeping=!!m.me.sl;}
 if(m.a)clientAnimals(m.a);if(m.c)clientCamps(m.c);if(m.g)clientGifts(m.g);if(m.p)clientPlaceables(m.p);
 updateCount();}
function clientStep(dt){if(NET.lastSnap&&performance.now()-NET.lastSnap>20000){clientHostLeft();return;}const k=Math.min(1,dt*12);for(const e of ents){if(!e.net)continue;e.x+=(e.net.x-e.x)*k;e.z+=(e.net.z-e.z)*k;e.y+=(e.net.y-e.y)*k;let dd=e.net.dir-e.dir;dd=Math.atan2(Math.sin(dd),Math.cos(dd));e.dir+=dd*k;
  e.flash=Math.max(0,(e.flash||0)-dt);e.swing=Math.max(0,(e.swing||0)-dt);e.fig.position.set(e.x,e.y,e.z);e.fig.rotation.y=e.dir;}
 clientAnimalStep(dt);if(player&&player.alive)player.dir=yaw+Math.PI;
 NET.inT-=dt;if(NET.inT<=0){NET.inT=.05;const mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+moveX,mz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+moveY;
  netSend(NET.conn,{t:'in',mx:q(mx),mz:q(mz),yaw:q(yaw,1000),atk:(atkHeld||performance.now()<(NET.inp.atkUntil||0))?1:0,block:(blkHeld||keys.ShiftLeft||keys.ShiftRight||keys.KeyB)?1:0,jump:NET.inp.jump||0,use:NET.inp.use||0,offer:NET.inp.offer||0});}
 NET.pingT-=dt;if(NET.pingT<=0){NET.pingT=2;netSend(NET.conn,{t:'ping',ts:performance.now()});}}
function clientHostLeft(){if(NET.role!=='client')return;NET.role=null;NET.lastSnap=0;const wasPlaying=running;running=false;hideGameUI();clearWorld();
 $('end').classList.remove('hidden');$('endTitle').textContent='HOST LEFT';$('endTitle').style.color='#e33';$('final').textContent='The host closed the match.';$('retry').classList.add('hidden');$('newchar').classList.add('hidden');netClose();}

renderer.domElement.style.display='block';fpArms.visible=false;
addEventListener('beforeunload',()=>{try{NET.peer&&NET.peer.destroy()}catch(e){}});

// ---------- wildlife ----------
const AK={
 rabbit:{prey:1,hp:14,spd:5.6,h:.45,meat:1,n:'Rabbit'},
 deer:{prey:1,hp:45,spd:6.4,h:1.65,meat:2,model:'Deer',run:'Gallop',atk:'Attack_Headbutt',n:'Deer'},
 boar:{prey:1,fights:1,hp:75,spd:5.6,h:.95,meat:2,dmg:11,cd:1.1,rng:1.7,model:'Boar',run:'Run',atk:'Headbutt',tint:{AtlasMaterial:0x5a5550},n:'Wild boar'},
 wolf:{pred:1,hp:55,spd:6.9,h:1.0,meat:1,dmg:9,cd:1.15,rng:1.8,model:'Wolf',run:'Gallop',atk:'Attack',tint:{Main:0x8a8580,Main_Light:0xb8b2a8},n:'Wolf'},
 bear:{pred:1,hp:230,spd:5.4,h:1.45,meat:3,dmg:24,cd:1.6,rng:2.4,model:'Wolf',run:'Gallop',atk:'Attack',tint:{Main:0x4a2e1a,Main_Light:0x6e4a2e,Nose:0x111111},bulk:1.35,n:'Bear'},
 cow:{prey:1,calm:1,hp:90,spd:4.6,h:1.45,meat:5,hide:2,model:'Deer',run:'Gallop',atk:'Attack_Kick',recolor:{Main:0xf2efe8,Main_Light:0xfbfaf6,Main_Dark:0x2a2420,Hooves:0x3a3028},bulk:1.45,n:'Cow'},
 mutt:{pred:1,mutt:1,hp:70,spd:7.2,h:1.2,meat:1,dmg:10,cd:1.0,rng:1.9,model:'Wolf',run:'Gallop',atk:'Attack',tint:{Main:0x1c1c22,Main_Light:0x34343e},eyes:1,n:'Mutt'}};
const KI=Object.keys(AK);
const CAPS={rabbit:10,deer:6,boar:4,wolf:6,bear:1};
let animals=[],animalId=0,respawnT=0,muttReleases=0,muttNight=-1,lastMuttDay=-99,animalKills=[];
function findClip(anims,n){return anims.find(c=>c.name===n)||anims.find(c=>c.name.endsWith('|'+n));}
function animalFig(kind){const K=AK[kind],root=new THREE.Group();
 if(!K.model){const fur=new THREE.MeshStandardMaterial({color:arena&&arena.animalTint==='arctic'?pick([0xe8eef4,0xd8e0ea,0xc8d0dc]):pick([0x9a8670,0x7d6a55,0xb5a58f]),roughness:.95}),wht=new THREE.MeshStandardMaterial({color:0xeeeeee,roughness:.9});
  const body=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),fur);body.scale.set(1,.85,1.35);body.position.y=.2;
  const head=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),fur);head.position.set(0,.33,.22);
  const e1=new THREE.Mesh(new THREE.CapsuleGeometry(.03,.16,3,6),fur);e1.position.set(.05,.5,.18);e1.rotation.x=-.3;const e2=e1.clone();e2.position.x=-.05;
  const tail=new THREE.Mesh(new THREE.SphereGeometry(.06,6,5),wht);tail.position.set(0,.24,-.27);
  const g=new THREE.Group();g.add(body,head,e1,e2,tail);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});root.add(g);
  root.userData={hop:g,mats:[fur],acts:{},mixer:null,cur:'idle'};return root;}
 const src=MODELS[K.model],obj=SkeletonUtils.clone(src.scene);root.add(obj);const k=K.h/src.h;obj.scale.set(k*(K.bulk||1),k*(K.bulk||1),k);const mats=[];
 obj.traverse(n=>{if(n.isMesh){n.castShadow=true;n.frustumCulled=false;let m=n.material.clone();if(K.recolor&&K.recolor[m.name]!==undefined)m.color.set(K.recolor[m.name]);if(K.tint&&K.tint[m.name]!==undefined)m.color.multiply(new THREE.Color(K.tint[m.name])).multiplyScalar(K.model==='Boar'?.9:2.2);
  if(K.eyes&&/Eye/.test(m.name)){m.color.set(0xff2a00);m.emissive=new THREE.Color(0xff2000);m.emissiveIntensity=3;}else m.emissive=new THREE.Color(0);
  if(arena&&arena.animalTint==='arctic'&&!K.mutt){if(/Main|Atlas|Bunny/.test(m.name))m.color.lerp(new THREE.Color(0xe8eef5),.65);if(/Main_Light|Main_Dark/.test(m.name))m.color.lerp(new THREE.Color(0xd0d8e0),.5);}
  m=stylizeCharMat(m);n.material=m;mats.push(m);}});
 if(K.eyes){const em=new THREE.MeshBasicMaterial({color:0xff3010});for(const s of [-1,1]){const p=new THREE.Mesh(new THREE.SphereGeometry(.045,6,5),em);p.position.set(s*.09,K.h*.78,K.h*.62);root.add(p);}}
 const mixer=new THREE.AnimationMixer(obj),acts={};const map={idle:'Idle',walk:'Walk',run:K.run,attack:K.atk,death:'Death',eat:'Eating'};
 for(const kk in map){const c=findClip(src.animations,map[kk]);if(!c)continue;const a=mixer.clipAction(c);acts[kk]=a;if(kk==='attack'||kk==='death'){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;}else{a.play();a.setEffectiveWeight(kk==='idle'?1:0);}}
 root.userData={mats,acts,mixer,cur:'idle',one:0,acc:0};return root;}
function aAnim(a,name,sp=1){const u=a.fig.userData;if(!u.mixer||!u.acts[name])return;if(u.one>0&&name!=='death')return;
 if(name==='attack'||name==='death'){const ac=u.acts[name],from=u.acts[u.cur];ac.reset();ac.enabled=true;ac.setEffectiveWeight(1);ac.setEffectiveTimeScale(name==='attack'?1.4:1);ac.play();if(from&&from!==ac)from.crossFadeTo(ac,.12,false);u.cur=name;u.one=name==='death'?99:ac.getClip().duration/1.4;return;}
 if(u.cur!==name){const from=u.acts[u.cur],to=u.acts[name];to.enabled=true;to.setEffectiveTimeScale(1);to.setEffectiveWeight(1);if(!to.isRunning())to.play();if(from)from.crossFadeTo(to,.25,true);u.cur=name;}u.acts[name].setEffectiveTimeScale(sp);}
function makeAnimal(kind,x,z,o={}){const K=AK[kind];const a={id:o.id??animalId++,kind,K,x,z,y:H(x,z),dir:rnd(0,6.28),hp:K.hp,maxhp:K.hp,alive:true,speed:0,flash:0,cd:0,think:rnd(0,1),tx:x,tz:z,pace:0,state:'idle',target:null,fleeT:0,angryT:0,home:[x,z],pack:o.pack||0,windup:0,swing:0,atkT:0,deadT:0,isAnimal:true,born:time,stuckT:0,lx:x,lz:z};
 a.fig=simMode?null:animalFig(kind);if(a.fig){a.fig.position.set(x,a.y,z);scene.add(a.fig);}animals.push(a);return a;}
function clearAnimals(){for(const a of animals)if(a.fig)scene.remove(a.fig);animals=[];respawnT=0;muttReleases=0;muttNight=-1;lastMuttDay=-99;animalKills=[];}
function humansNear(x,z,r){return ents.some(e=>e.alive&&!e.ghost&&e.isHuman&&Math.hypot(e.x-x,e.z-z)<r);}
function zoneSpot(kind,tries=40){for(let i=0;i<tries;i++){let x,z;
  if(kind==='bear'){const ang=rnd(0,6.28),r=rnd(6,22);x=CAVE.x+Math.cos(ang)*r;z=CAVE.z+Math.sin(ang)*r;}
  else{const ang=rnd(0,6.28),r=Math.sqrt(Math.random())*(R-12);x=Math.cos(ang)*r;z=Math.sin(ang)*r;}
  if(inWater(x,z)||Math.hypot(x,z)>Math.min(R-8,zoneR-8)||Math.hypot(x,z)<35)continue;if(obsNear(x,z).some(o=>Math.hypot(o.x-x,o.z-z)<o.r+1))continue;
  const w=zoneW(x,z);const ok={cow:(w.meadow>.2||(w.forest<.25&&w.high<.25&&!w.dune&&!w.street))&&arenaId!=='urban',rabbit:w.meadow>.25||(w.forest<.3&&w.high<.3)||w.dune>.3||Math.random()<.4,deer:w.meadow>.25||w.forest>.25||Math.random()<.35,boar:w.forest>.3||w.ruins>.4||Math.random()<.25,wolf:w.forest>.3||w.high>.35||w.ruins>.4||Math.random()<.3,bear:true}[kind];
  if(ok)return [x,z];}return null;}
function spawnKind(kind,avoid=55){if(kind==='wolf'){const s=zoneSpot('wolf');if(!s||humansNear(s[0],s[1],avoid))return 0;const pk=animalId+1;let n=0;for(let i=0;i<3;i++){const x=s[0]+rnd(-3,3),z=s[1]+rnd(-3,3);if(!inWater(x,z)){makeAnimal('wolf',x,z,{pack:pk});n++;}}return n;}
 const s=zoneSpot(kind);if(!s||humansNear(s[0],s[1],avoid))return 0;makeAnimal(kind,s[0],s[1]);return 1;}
function spawnAnimals(){clearAnimals();const tab=arena&&arena.animals?arena.animals:CAPS;if(practice){for(let i=0;i<4;i++)makeAnimal('rabbit',rnd(-30,30),rnd(26,40));makeAnimal('deer',-28,30);makeAnimal('deer',-34,24);makeAnimal('cow',-20,40);makeAnimal('cow',-24,46);return;}
 for(const k of ['rabbit','deer','boar','bear','cow']){const n=k==='cow'?(tab.cow!=null?tab.cow:(arenaId==='wilds'||arenaId==='forest'?5:arenaId==='urban'||arenaId==='desert'?0:2)):tab[k]|0;for(let i=0;i<n;i++)spawnKind(k,25);}const wn=Math.max(0,tab.wolf|0);for(let i=0;i<Math.ceil(wn/3);i++)spawnKind('wolf',40);}
function annAll(t){announce(t);if(NET.role==='host')netBroadcast({t:'ann',text:t});}
function tributes(){return ents.filter(e=>e.alive&&!e.ghost&&!e.isDummy);}
function animalThink(a){const K=a.K,night=isNight();let near=null,nd=1e9;
 for(const o of ents){if(!o.alive||o.ghost||o.isDummy)continue;const d=Math.hypot(o.x-a.x,o.z-a.z);if(d<nd){nd=d;near=o;}}
 const outside=Math.hypot(a.x,a.z)>zoneR-6;
 if(K.prey){let det=0;if(near){const st=1-(near.stl||.5)*.4;det=(night?6:11)*st+near.noise*.75*st;if(K.calm)det*=.3;}
  if(K.fights&&a.angryT>time&&a.target&&a.target.alive){a.state='charge';a.tx=a.target.x;a.tz=a.target.z;a.pace=1;return;}
  if(K.fights&&near&&nd<3.2&&near.speed>.4&&Math.random()<.35){a.target=near;a.angryT=time+5;a.state='charge';return;} // cornered
  if(near&&(nd<det||a.fleeT>time)){if(nd<det)a.fleeT=time+rnd(2.5,4.5);a.state='flee';const ax=a.x-near.x,az=a.z-near.z,l=Math.hypot(ax,az)||1;let tx=a.x+ax/l*18,tz=a.z+az/l*18;if(Math.hypot(tx,tz)>zoneR-8||inWater(tx,tz)){const t2=a.x-az/l*18,z2=a.z+ax/l*18;tx=t2;tz=z2;}a.tx=tx;a.tz=tz;a.pace=1;a.target=null;return;}
  a.target=null;if(outside){a.tx=a.x*.6;a.tz=a.z*.6;a.pace=.6;a.state='walk';return;}
  if(Math.random()<.45){a.state='graze';a.pace=0;}else{const ang=rnd(0,6.28),r=rnd(5,14);const x=a.x+Math.cos(ang)*r,z=a.z+Math.sin(ang)*r;if(!inWater(x,z)&&Math.hypot(x,z)<zoneR-8){a.tx=x;a.tz=z;a.pace=.35;a.state='walk';}}return;}
 // predators
 if(a.hp<a.maxhp*.22&&!K.mutt&&a.kind!=='bear'){a.state='flee';if(near){const ax=a.x-near.x,az=a.z-near.z,l=Math.hypot(ax,az)||1;a.tx=a.x+ax/l*25;a.tz=a.z+az/l*25;}a.pace=1;a.target=null;return;}
 let range=K.mutt?400:a.kind==='bear'?14:night?40:16;let tgt=null,td=range;
 if(a.target&&a.target.alive&&!a.target.ghost&&(a.angryT>time||Math.hypot(a.target.x-a.x,a.target.z-a.z)<range*1.4))tgt=a.target,td=0;
 if(!tgt)for(const o of ents){if(!o.alive||o.ghost||o.isDummy)continue;const d=Math.hypot(o.x-a.x,o.z-a.z)*(o.hiding?1.6:1)*(1+(o.stl||.5)*.3)*(camps.length&&litCampNear(o,6)?(a.kind==='wolf'?3:.55):1);if(d<td){td=d;tgt=o;}}
 if(a.kind==='bear'&&tgt&&!(a.angryT>time)&&Math.hypot(tgt.x-a.home[0],tgt.z-a.home[1])>34)tgt=null; // territorial
 if(tgt){a.target=tgt;a.state='chase';a.tx=tgt.x;a.tz=tgt.z;a.pace=K.mutt||night||a.kind==='bear'?1:.85;
  if(a.pack)for(const b of animals)if(b!==a&&b.alive&&b.pack===a.pack&&!(b.target&&b.target.alive))b.target=tgt; return;}
 a.target=null;
 if(a.kind==='bear'&&Math.hypot(a.x-a.home[0],a.z-a.home[1])>20){a.tx=a.home[0];a.tz=a.home[1];a.pace=.5;a.state='walk';return;}
 if(a.pack){const lead=animals.find(b=>b.alive&&b.pack===a.pack);if(lead&&lead!==a&&Math.hypot(lead.x-a.x,lead.z-a.z)>5){a.tx=lead.x+rnd(-3,3);a.tz=lead.z+rnd(-3,3);a.pace=.6;a.state='walk';return;}}
 if(outside){a.tx=a.x*.6;a.tz=a.z*.6;a.pace=.6;a.state='walk';return;}
 if(Math.random()<.4){a.state='idle';a.pace=0;}else{const ang=rnd(0,6.28),r=rnd(6,20),x=a.x+Math.cos(ang)*r,z=a.z+Math.sin(ang)*r;if(!inWater(x,z)&&Math.hypot(x,z)<zoneR-8){a.tx=x;a.tz=z;a.pace=night?.55:.35;a.state='walk';}}}
function hurtEnt(t,dmg,a){if(!t.alive||t.ghost)return;if(t.isDummy)return;t.hp-=dmg*(t.isHuman?.75:1);t.flash=.2;const l=Math.hypot(t.x-a.x,t.z-a.z)||1;t.x+=(t.x-a.x)/l*.5;t.z+=(t.z-a.z)/l*.5;collide(t);t.beast=a;t.beastT=time;
 if(t.isPlayer){tone(120,.15,'sawtooth',.18,50);}if(!simMode&&player&&Math.hypot(a.x-player.x,a.z-player.z)<30)tone(a.kind==='bear'?70:180,.25,'sawtooth',.12,a.kind==='bear'?40:90);
 if(t.hp<=0)kill(t,{name:a.K.mutt?'Gamemaker mutts':a.kind==='wolf'?'a wolf pack':'a '+a.K.n.toLowerCase()});}
function animalAttack(a,dt){const K=a.K,t=a.target;if(!t||!t.alive)return false;const dx=t.x-a.x,dz=t.z-a.z,d=Math.hypot(dx,dz);
 if(a.windup>0){a.windup-=dt;face(a,Math.atan2(dx,dz),dt,10);if(a.windup<=0){if(d<K.rng+.8)hurtEnt(t,K.dmg*rnd(.8,1.2)*(K.mutt&&!t.isHuman?.7:1),a);a.cd=K.cd;}return true;}
 if(d<K.rng&&a.cd<=0){a.windup=.35;a.swing=.4;if(a.fig)aAnim(a,'attack');return true;}
 if(d<K.rng*.8){face(a,Math.atan2(dx,dz),dt,10);return true;}return false;}
function animalMove(a,dt){const dx=a.tx-a.x,dz=a.tz-a.z,d=Math.hypot(dx,dz);a.speed=0;if(d<1||a.pace<=0)return;
 const [sx,sz]=steerDir(a,dx,dz);const night=isNight();let sp=a.K.spd*a.pace*(a.pace<.7?.45:1)*(a.kind==='wolf'&&night?1.12:1);if(a.state==='flee'&&a.K.prey){a.tire=(a.tire||0)+dt;if(a.tire>6)sp*=.45;}else a.tire=Math.max(0,(a.tire||0)-dt*.5);
 if((a.caltropSlow||0)>0)sp*=.4;
 const ox=a.x,oz=a.z;let nx=a.x+sx*sp*dt,nz=a.z+sz*sp*dt;if(inWater(nx,nz)&&!inWater(a.x,a.z)){a.tx=a.x-dx;a.tz=a.z-dz;return;}if(placeableBlock(a,nx,nz)){a.tx=a.x-sx*4;a.tz=a.z-sz*4;return;}a.x=nx;a.z=nz;collide(a);face(a,Math.atan2(sx,sz),dt,7);a.speed=Math.hypot(a.x-ox,a.z-oz)/dt;}
function hitAnimal(a,dmg,by){if(!a.alive)return;a.hp-=dmg;a.flash=.2;const l=Math.hypot(a.x-by.x,a.z-by.z)||1;a.x+=(a.x-by.x)/l*.5;a.z+=(a.z-by.z)/l*.5;by.noise=Math.max(by.noise||0,22);
 if(by.isPlayer){tone(300,.08,'square',.1,200);if(!simMode&&a.alive)bubble(a,Math.round(dmg)+'','#a01818');}
 if(a.K.prey&&!a.K.fights){a.fleeT=time+5;a.think=0;}else{a.target=by;a.angryT=time+(a.K.fights?7:12);a.think=0;}
 if(a.hp<=0)killAnimal(a,by);}
function killAnimal(a,by){a.alive=false;a.deadT=time;a.speed=0;if(a.fig)aAnim(a,'death');
 const meatN=a.K.meat+((by&&by.lifeTag==='stock')?1:0);for(let i=0;i<meatN;i++){const ang=rnd(0,6.28);addItem('meat',a.x+Math.cos(ang)*.6,a.z+Math.sin(ang)*.6);}
 if(a.K.hide){for(let i=0;i<a.K.hide;i++)addItem('hide',a.x+.4+i*.3,a.z-.4);}else if((a.kind==='deer'||a.kind==='boar'||a.kind==='bear'||a.kind==='wolf')&&Math.random()<(a.kind==='deer'||a.kind==='boar'?.85:.5))addItem('hide',a.x+.4,a.z-.4);
 animalKills.push({t:Math.round(time),kind:a.kind,by:by?by.name:'?'});if(by&&by.isPlayer){announce(`You killed a ${a.K.n.toLowerCase()}${a.K.meat?' – grab the meat!':''}`);}
 else if(by&&by.isHuman&&by.conn)netSend(by.conn,{t:'ann',text:`You killed a ${a.K.n.toLowerCase()} – grab the meat!`});}
function animalInFront(att,fx,fz,rng,maxD){let best=null,bd=maxD;for(const a of animals){if(!a.alive)continue;const dx=a.x-att.x,dz=a.z-att.z,d=Math.hypot(dx,dz)-(a.K.h>1.2?.6:0);if(d>rng+.3||d>=bd)continue;if((dx*fx+dz*fz)/(Math.hypot(dx,dz)||1)<.35&&d>.8)continue;bd=d;best=a;}return best;}
function releaseMutts(){muttReleases++;const T=tributes();if(!T.length)return;const hs=T.filter(e=>e.isHuman);const focus=hs.length?pick(hs):pick(T);
 annAll('⚠ Attention, tributes! The Gamemakers have released the mutts. Run!');if(!simMode)tone(70,1.6,'sawtooth',.3,140);
 const n=Math.max(1,Math.round((1+Math.min(3,muttReleases))*(arena&&arena.muttMul||1)));for(let i=0;i<n;i++){for(let k=0;k<20;k++){const ang=rnd(0,6.28),r=rnd(30,45);const x=focus.x+Math.cos(ang)*r,z=focus.z+Math.sin(ang)*r;if(inWater(x,z)||Math.hypot(x,z)>zoneR-4)continue;const m=makeAnimal('mutt',x,z);m.target=focus;m.angryT=time+30;break;}}}
function animalsStep(dt){if(practice&&animals.some(a=>a.K.pred))return;
 const night=isNight(),day=Math.floor(time/dayLen);
 if(!practice&&running){if(night&&day>=1&&muttNight!==day){muttNight=day; // consider at most once per night
   const left=tributes().length,since=day-(lastMuttDay<-90? -99:lastMuttDay);
   let chance=.30;if(left<=8)chance=.42;if(left<=5)chance=.58;if(left<=3)chance=.72;
   if(since<2)chance*=.2;else if(since>=3)chance=Math.min(.75,chance+.12);
   if(muttReleases>=4||day<1)chance=0;
   if(Math.random()<chance){lastMuttDay=day;releaseMutts();}}
  else if(!night&&lastMuttDay!==-2&&tributes().length<=4&&muttReleases<3&&time>280&&Math.random()<dt*.002){lastMuttDay=-2;releaseMutts();}}
 respawnT-=dt;if(respawnT<=0){respawnT=25;const cnt={};for(const a of animals)if(a.alive)cnt[a.kind]=(cnt[a.kind]||0)+1;
  if(practice){if((cnt.rabbit||0)<4)makeAnimal('rabbit',rnd(-30,30),rnd(26,40));if((cnt.deer||0)<2)makeAnimal('deer',-30,28);}
  else for(const k of ['rabbit','deer','boar','wolf','bear']){if((cnt[k]||0)<(k==='wolf'?CAPS.wolf-2:CAPS[k])&&Math.random()<(k==='bear'?.15:.5)){spawnKind(k);break;}}}
 for(let i=animals.length-1;i>=0;i--){const a=animals[i];
  if(!a.alive){if(time-a.deadT>7){if(a.fig)scene.remove(a.fig);animals.splice(i,1);}continue;}
  if(Math.hypot(a.x,a.z)>zoneR+3){a.hp-=dt*10;if(a.hp<=0){a.alive=false;a.deadT=time;if(a.fig)aAnim(a,'death');continue;}}
  if(a.K.mutt&&time-a.born>100&&!humansNear(a.x,a.z,40)){if(a.fig)scene.remove(a.fig);animals.splice(i,1);continue;}
  a.cd-=dt;a.flash=Math.max(0,a.flash-dt);a.swing=Math.max(0,a.swing-dt);
  if((a.stunT||0)>0){a.stunT-=dt;a.speed=0;a.y=Math.max(H(a.x,a.z),WL-.6);if(a.fig){a.fig.position.set(a.x,a.y,a.z);a.fig.rotation.y=a.dir;}continue;}
  if((a.caltropSlow||0)>0)a.caltropSlow-=dt;
  const dp=player&&!player.ghost?Math.hypot(a.x-player.x,a.z-player.z):0;
  a.think-=dt;if(a.think<=0){a.think=dp<60?rnd(.25,.45):rnd(.8,1.4);animalThink(a);}
  const fear=a.kind==='wolf'&&a.state==='chase'&&a.target&&camps.length?litCampNear(a.target,7):null;
  if(fear){const ax=a.x-fear.x,az=a.z-fear.z,l=Math.hypot(ax,az)||1;if(l<9){a.tx=fear.x+ax/l*11;a.tz=fear.z+az/l*11;a.pace=.8;}else{a.tx=a.x-az/l*3;a.tz=a.z+ax/l*3;a.pace=.4;}animalMove(a,dt);}
  else if((a.state==='chase'||a.state==='charge')&&a.target&&a.target.alive){a.tx=a.target.x;a.tz=a.target.z;if(animalAttack(a,dt)){a.speed=0;}else animalMove(a,dt);}
  else animalMove(a,dt);
  a.y=Math.max(H(a.x,a.z),WL-.6);if(a.fig){a.fig.position.set(a.x,a.y,a.z);a.fig.rotation.y=a.dir;}}}
function animateAnimals(dt){for(const a of animals){if(!a.fig)continue;const u=a.fig.userData;const dist=player?Math.hypot(a.x-player.x,a.z-player.z):0;a.fig.visible=dist<QL.fog;if(!a.fig.visible)continue;
 if(u.hop){const h=u.hop;if(!a.alive){h.rotation.z=Math.min(1.5,(h.rotation.z||0)+dt*4);h.position.y=0;}else if(a.speed>.3){u.ph=(u.ph||0)+dt*a.speed*2.2;h.position.y=Math.abs(Math.sin(u.ph))*.22;h.rotation.x=Math.cos(u.ph)*.2;}else{h.position.y*=.8;h.rotation.x=0;}}
 else{if(u.one>0&&u.one<90){u.one-=dt;if(u.one<=0){u.one=0;const ac=u.acts[u.cur],to=u.acts.idle;to.enabled=true;to.setEffectiveWeight(1);to.play();ac.crossFadeTo(to,.15,false);u.cur='idle';}}
  if(a.alive&&u.one<=0){const s=a.speed;if(s<.3)aAnim(a,a.state==='graze'&&u.acts.eat?'eat':'idle');else if(s<3.2)aAnim(a,'walk',Math.max(.6,s/1.8));else aAnim(a,'run',Math.max(.7,s/a.K.spd*1.1));}
  u.acc+=dt;const every=dist>50?3:dist>25?2:1;if(frameNo%every===0){u.mixer.update(u.acc);u.acc=0;}}
 const fl=a.flash>0;for(const m of u.mats)if(m.emissive&&!(a.K.eyes&&/Eye/.test(m.name)))m.emissive.setRGB(fl?.6:0,0,0);}}
// AI tributes vs wildlife
function aiBeast(e,t,dT,hpF){let pred=null,pd=1e9;for(const a of animals){if(!a.alive||!a.K.pred&&!(a.K.fights&&a.target===e))continue;const d=Math.hypot(a.x-e.x,a.z-e.z);if(d>16)continue;if(a.target===e||d<9){if(d<pd){pd=d;pred=a;}}}
 if(pred){const strong=e.weapon!=='fists'||pred.kind==='wolf'||pred.kind==='boar';if(hpF>.4&&(strong||pred.target!==e)&&!(pred.kind==='bear'&&hpF<.8&&e.weapon==='fists')){e.state='hunt';e.target=pred;e.tx=pred.x;e.tz=pred.z;e.pace=1;e.hiding=false;return true;}
  e.state='flee';e.target=null;const ax=e.x-pred.x,az=e.z-pred.z,l=Math.hypot(ax,az)||1;e.tx=e.x+ax/l*22;e.tz=e.z+az/l*22;e.pace=1;e.hiding=false;return true;}
 if(e.hunger<60&&(!t||dT>25)&&!['drink','flee'].includes(e.state)){const meat=nearestItem(e,i=>i.type==='meat',40);if(meat){e.state='forage';e.target=null;e.tx=meat.x;e.tz=meat.z;e.pace=.9;if(Math.hypot(meat.x-e.x,meat.z-e.z)<2)pickup(e);return true;}
  let prey=null,bd=e.hunger<35?45:30;for(const a of animals){if(!a.alive||!a.K.prey)continue;if(a.kind==='boar'&&e.weapon==='fists')continue;const d=Math.hypot(a.x-e.x,a.z-e.z);if(d<bd){bd=d;prey=a;}}
  if(prey){e.state='forage';e.target=prey;e.tx=prey.x;e.tz=prey.z;e.pace=1;e.hiding=false;return true;}}
 return false;}
function allyBeast(e){const h=e.leader;if(!h||!h.alive)return false;let best=null,bd=22;for(const a of animals){if(!a.alive)continue;if(!(a.target===h||a.target===e||(a.target&&a.target.ally===e.ally))&&!(h.lastAnimal===a&&time-h.lastAnimalT<6))continue;const d=Math.hypot(a.x-e.x,a.z-e.z);if(d<bd){bd=d;best=a;}}
 if(best&&e.hp/e.maxhp>.25){e.state='hunt';e.target=best;e.tx=best.x;e.tz=best.z;e.pace=1;e.hiding=false;return true;}return false;}
// net
function animalSnap(){return animals.map(a=>[a.id,KI.indexOf(a.kind),q(a.x),q(a.z),q(a.dir),q(a.speed,10),a.alive?1:0,a.flash>0?1:0,a.swing>.2?1:0,a.state==='graze'?1:0]);}
function clientAnimals(arr){const seen=new Set();for(const [id,ki,x,z,dir,sp,al,fl,sw,gz] of arr){seen.add(id);let a=animals.find(b=>b.id===id);
  if(!a){a=makeAnimal(KI[ki],x,z,{id});a.dir=dir;}a.net={x,z,dir};a.speed=sp;if(fl)a.flash=.15;a.state=gz?'graze':'walk';
  if(sw&&!a.netSw&&a.fig)aAnim(a,'attack');a.netSw=sw;if(a.alive&&!al){a.alive=false;a.deadT=time;if(a.fig)aAnim(a,'death');}}
 for(let i=animals.length-1;i>=0;i--)if(!seen.has(animals[i].id)){if(animals[i].fig)scene.remove(animals[i].fig);animals.splice(i,1);}}
function clientAnimalStep(dt){const k=Math.min(1,dt*10);for(const a of animals){if(!a.net)continue;a.x+=(a.net.x-a.x)*k;a.z+=(a.net.z-a.z)*k;let dd=a.net.dir-a.dir;dd=Math.atan2(Math.sin(dd),Math.cos(dd));a.dir+=dd*k;a.flash=Math.max(0,a.flash-dt);a.y=Math.max(H(a.x,a.z),WL-.6);if(a.fig){a.fig.position.set(a.x,a.y,a.z);a.fig.rotation.y=a.dir;}}}
Object.assign(window.__game,{animals:()=>animals.map(a=>({id:a.id,kind:a.kind,x:+a.x.toFixed(1),z:+a.z.toFixed(1),hp:Math.round(a.hp),alive:a.alive,state:a.state,target:a.target?a.target.name:null})),
 spawnAnimal:(k,x,z)=>makeAnimal(k,x,z).id,releaseMutts,animalKills:()=>animalKills,
 hitAnimal:(id,d)=>{const a=animals.find(b=>b.id===id);if(a)hitAnimal(a,d,player);},
 clearAnimals:()=>{for(const a of animals)if(a.fig)scene.remove(a.fig);animals=[];}});
Object.defineProperty(window.__game,'time',{get:()=>time});

// ---------- camping ----------
function woodMax(e){return 16+(e&&e.backpack?10:0);}
const WOOD_COST=4,WOOD_MAX=16,MEAT_MAX=4,FIBER_MAX=12,HIDE_MAX=4,CLOTH_MAX=6;let camps=[],campId=0;
const logMat=new THREE.MeshStandardMaterial({color:0x5a3a20,roughness:.95}),flameMat=new THREE.MeshBasicMaterial({color:0xff7a1a,transparent:true,opacity:.85,fog:false}),flameMat2=new THREE.MeshBasicMaterial({color:0xffd060,transparent:true,opacity:.9,fog:false}),
 tentMat=new THREE.MeshStandardMaterial({color:0x8c7a52,roughness:.9,side:THREE.DoubleSide}),bedMat=new THREE.MeshStandardMaterial({color:0x2f4f7a,roughness:.9}),ashMat=new THREE.MeshStandardMaterial({color:0x222222,roughness:1});
const campLight=new THREE.PointLight(0xff9040,0,16,1.5);scene.add(campLight);const torchLight=new THREE.PointLight(0xffb060,0,11,2);scene.add(torchLight);
function campMesh(){const g=new THREE.Group(),fire=new THREE.Group();g.add(fire);
 for(let i=0;i<3;i++){const l=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,.8,6),logMat);l.rotation.z=Math.PI/2;l.rotation.y=i*2.1;l.position.y=.08;fire.add(l);}
 for(let i=0;i<7;i++){const s=new THREE.Mesh(new THREE.DodecahedronGeometry(.11,0),rockMat);const a=i/7*6.28;s.position.set(Math.cos(a)*.5,.05,Math.sin(a)*.5);fire.add(s);}
 const ash=new THREE.Mesh(new THREE.CircleGeometry(.4,10),ashMat);ash.rotation.x=-Math.PI/2;ash.position.y=.02;fire.add(ash);
 const fl=new THREE.Mesh(new THREE.ConeGeometry(.24,.75,7),flameMat);fl.position.y=.45;const fl2=new THREE.Mesh(new THREE.ConeGeometry(.13,.45,6),flameMat2);fl2.position.y=.33;const flames=new THREE.Group();flames.add(fl,fl2);fire.add(flames);
 const sh=new THREE.Group();sh.position.set(0,0,-2.3);g.add(sh);
 for(const x of [-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.5,5),logMat);p.position.set(x*1.05,.75,.55);sh.add(p);}
 const ridge=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.3,5),logMat);ridge.rotation.z=Math.PI/2;ridge.position.set(0,1.48,.55);sh.add(ridge);
 const roof=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.9),tentMat);roof.position.set(0,.78,-.12);roof.rotation.x=-.88;sh.add(roof);
 const bed=new THREE.Mesh(new THREE.CapsuleGeometry(.2,1.4,3,8),bedMat);bed.rotation.z=Math.PI/2;bed.position.set(0,.18,.1);sh.add(bed);
 const snare=new THREE.Group();const sp=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.7,4),logMat);sp.position.y=.35;sp.rotation.z=.4;const loop=new THREE.Mesh(new THREE.TorusGeometry(.15,.015,4,10),bedMat);loop.rotation.x=Math.PI/2;loop.position.set(.15,.03,0);snare.add(sp,loop);snare.position.set(2.2,0,.6);snare.visible=false;g.add(snare);
 const rack=new THREE.Group();for(const x of [-.35,.35]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1.1,4),logMat);p.position.set(x,.55,-1.1);rack.add(p);}for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.85,4),logMat);b.rotation.z=Math.PI/2;b.position.set(0,.35+i*.22,-1.1);rack.add(b);}rack.visible=false;g.add(rack);
 const coll=new THREE.Group();const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.28,.22,.18,8),new THREE.MeshStandardMaterial({color:0x6a8aaa,roughness:.4,metalness:.2}));bowl.position.set(-1.6,.12,.9);const peg=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.7,4),logMat);peg.position.set(-1.6,.4,.9);coll.add(bowl,peg);coll.visible=false;g.add(coll);
 const decoy=new THREE.Group();const post=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.4,5),logMat);post.position.y=.7;const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.2,.5,6),tentMat);body.position.y=1.15;const head=new THREE.Mesh(new THREE.SphereGeometry(.16,6,5),new THREE.MeshStandardMaterial({color:0xc8a860,roughness:.9}));head.position.y=1.55;const arm=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.9,4),logMat);arm.rotation.z=Math.PI/2;arm.position.y=1.2;decoy.add(post,body,head,arm);decoy.position.set(-2.0,0,-.4);decoy.visible=false;g.add(decoy);
 const alarm=new THREE.Group();const w1=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,2.4,4),new THREE.MeshBasicMaterial({color:0xddd}));w1.rotation.z=Math.PI/2;w1.position.set(0,.35,1.8);alarm.add(w1);alarm.visible=false;g.add(alarm);
 const lean=new THREE.Group();const flap=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.2),new THREE.MeshStandardMaterial({color:0x6a5a3a,roughness:.95,side:THREE.DoubleSide}));flap.position.set(0,.9,-2.9);flap.rotation.x=-.3;lean.add(flap);lean.visible=false;g.add(lean);
 const gate=new THREE.Group();const gp=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.3,.12),logMat);gp.position.set(0,.65,2.0);const bar=new THREE.Mesh(new THREE.BoxGeometry(1.7,.08,.08),new THREE.MeshStandardMaterial({color:0x8a9098,metalness:.5,roughness:.4}));bar.position.set(0,.9,2.08);gate.add(gp,bar);gate.visible=false;g.add(gate);
 const barrel=new THREE.Group();const br=new THREE.Mesh(new THREE.CylinderGeometry(.28,.3,.55,10),new THREE.MeshStandardMaterial({color:0x5a3a20,roughness:.85}));br.position.set(1.5,.28,1.0);barrel.add(br);barrel.visible=false;g.add(barrel);
 g.traverse(o=>{if(o.isMesh&&o.material!==flameMat&&o.material!==flameMat2)o.castShadow=true;});g.userData={flames,snare,rack,coll,decoy,alarm,lean,gate,barrel};return g;}
function campSet(c){if(!c.fig)return;const u=c.fig.userData;u.flames.visible=c.lit;u.snare.visible=!!c.snare;if(u.rack)u.rack.visible=!!c.rack;if(u.coll)u.coll.visible=!!c.collector;if(u.decoy)u.decoy.visible=!!c.decoy;if(u.alarm)u.alarm.visible=!!c.alarm;if(u.lean)u.lean.visible=!!c.leanUp;if(u.gate)u.gate.visible=!!c.gate;if(u.barrel)u.barrel.visible=!!c.barrel;}
function addCamp(owner,x,z,dir,o={}){removeCamp(owner);const c={id:o.id??campId++,owner,x,z,dir,lit:o.lit??true,snare:false,snareT:0,rack:false,rackMeat:0,rackT:0,collector:false,collectorT:0,leanUp:false,alarm:false,alarmLast:0,decoy:false,gate:false,barrel:false,fig:null};if(!simMode){c.fig=campMesh();c.fig.position.set(x,H(x,z),z);c.fig.rotation.y=dir;scene.add(c.fig);campSet(c);}camps.push(c);if(owner)owner.camp=c;return c;}
function removeCamp(owner){if(!owner)return;for(const c of camps.filter(c=>c.owner===owner)){if(c.fig)scene.remove(c.fig);camps.splice(camps.indexOf(c),1);}owner.camp=null;}
function clearCamps(){for(const c of camps)if(c.fig)scene.remove(c.fig);camps=[];}
function litCampNear(o,r=6){for(const c of camps)if(c.lit&&Math.hypot(c.x-o.x,c.z-o.z)<r)return c;return null;}
function myCampNear(e,r=4){const c=e.camp;if(c&&Math.hypot(c.x-e.x,c.z-e.z)<r)return c;for(const k of camps)if(k.owner&&k.owner!==e&&e.ally&&k.owner.ally===e.ally&&Math.hypot(k.x-e.x,k.z-e.z)<r)return k;return null;}
function inCombat(e){if(time-(e.lastAttackT||-99)<8||time-(e.beastT||-99)<8)return true;for(const o of ents)if(o!==e&&o.alive&&!o.isDummy&&o.target===e&&Math.hypot(o.x-e.x,o.z-e.z)<15)return true;for(const a of animals)if(a.alive&&a.target===e&&Math.hypot(a.x-e.x,a.z-e.z)<18)return true;return false;}
function campBlock(e){if(inWater(e.x,e.z)||nearWater(e))return 'Too close to water';if(Math.hypot(e.x,e.z)>zoneR-4)return 'Not inside the firestorm';if(inCombat(e))return 'Not while in danger';if((e.wood||0)<WOOD_COST)return `Need ${WOOD_COST} wood (have ${e.wood||0}) – grab sticks or chop trees with an axe`;return null;}
function eatMeat(e,cooked){if(!(e.meat>0))return false;e.meat--;if(cooked){e.hunger=Math.min(100,e.hunger+55);e.hp=Math.min(e.maxhp,e.hp+12);}else{e.hunger=Math.min(100,e.hunger+15);if(Math.random()<.3){e.hp-=8;say(e,'Raw meat upset your stomach (-8 HP)');return true;}}return true;}
function wakeUp(e,why){if(!e.sleeping)return;e.sleeping=false;if(why){say(e,'⚠ You wake up! '+why);if(e.isPlayer&&!simMode){tone(880,.15,'square',.2,440);setTimeout(()=>tone(880,.15,'square',.2,440),200);}}if(e.isPlayer)$('sleepOv').classList.add('hidden');}
function takeWood(e,n){if((e.wood||0)<n)return false;e.wood-=n;return true;}
function campAction(e,act){if(!e||!e.alive)return;const c=myCampNear(e,4.5);
 if(act==='build'){const why=campBlock(e);if(why)return say(e,why);e.wood-=WOOD_COST;const fx=Math.sin(e.dir),fz=Math.cos(e.dir);const had=!!e.camp;addCamp(e,e.x+fx*1.8,e.z+fz*1.8,e.dir+Math.PI);tutEvent&&e.isPlayer&&tutEvent('camp');return say(e,had?'New camp built – the old one was abandoned':'Camp built! Campfire, shelter & bedroll ready');}
 if(act==='raw'){if(eatMeat(e,false))say(e,'You eat raw meat (+15 hunger)');return;}
 if(act==='jerky'){if(!(e.jerky>0))return say(e,'No jerky');e.jerky--;e.hunger=Math.min(100,e.hunger+40);e.hp=Math.min(e.maxhp,e.hp+4);return say(e,'Ate jerky (+40 hunger)');}
 if(act==='torch'){if(!takeWood(e,2))return say(e,'Need 2 wood for a torch');e.torchUntil=Math.max(e.torchUntil||0,time)+180;noteCraft(e,act);return say(e,'🔥 Torch lit — warmth & light awhile (no campfire needed)');}
 if(act==='bandage'){const useCloth=(e.cloth||0)>0;if(!useCloth&&!takeWood(e,2))return say(e,'Need 2 wood or 1 cloth for a bandage');if(useCloth)e.cloth--;e.hp=Math.min(e.maxhp,e.hp+25);noteCraft(e,act);return say(e,useCloth?'🩹 Cloth bandage (+25 HP)':'🩹 Improvised bandage (+25 HP)');}
 if(act==='spear'){if(!takeWood(e,3))return say(e,'Need 3 wood for a spear');if(e.weapon!=='fists'&&e.weapon!=='shield'&&e.weapon!=='spear')addItem(e.weapon,e.x+.8,e.z+.8);e.weapon='spear';e.ammo=0;if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,'spear');noteCraft(e,act);return say(e,'Crafted a spear');}
 if(act==='arrows'){if(!takeWood(e,2))return say(e,'Need 2 wood for arrows');if(e.weapon==='bow'){e.ammo=(e.ammo||0)+6;noteCraft(e,act);return say(e,`Crafted arrows (🏹 ${e.ammo})`);}e.weapon='bow';e.ammo=6;if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,'bow');noteCraft(e,act);return say(e,'Crafted a bow & arrows');}
 if(!c)return say(e,'Go back to your camp first');
 if(act==='cook'){if(!c.lit)return say(e,'Light the fire to cook');let n=0;while(e.meat>0&&e.hunger<96){eatMeat(e,true);n++;}return say(e,n?`Cooked & ate ${n} meat (+${n*55} hunger)`:e.meat?'You are not hungry':'No raw meat to cook');}
 if(act==='fire'){c.lit=!c.lit;campSet(c);return say(e,c.lit?'You light the campfire':'You stomp out the fire');}
 if(act==='snare'){if(c.snare)return say(e,'Snare already set');if(!takeWood(e,1))return say(e,'Need 1 wood');c.snare=true;c.snareT=time+rnd(50,90);campSet(c);noteCraft(e,act);return say(e,'Snare set – check back later');}
 if(act==='rack'){if(c.rack)return say(e,'Drying rack already built');if(!takeWood(e,3))return say(e,'Need 3 wood');c.rack=true;campSet(c);noteCraft(e,act);return say(e,'🥩 Drying rack built — hang raw meat to make jerky');}
 if(act==='dry'){if(!c.rack)return say(e,'Build a drying rack first');if(!(e.meat>0))return say(e,'No raw meat');if(c.rackMeat>=2)return say(e,'Rack is full');e.meat--;c.rackMeat++;if(c.rackMeat===1)c.rackT=time+40;return say(e,`Hung meat to dry (${c.rackMeat}/2)`);}
 if(act==='collector'){if(c.collector)return say(e,'Already have a collector');if(!takeWood(e,2))return say(e,'Need 2 wood');c.collector=true;c.collectorT=time+rnd(35,55);campSet(c);noteCraft(e,act);return say(e,arenaId==='tundra'?'❄ Snow-melt pot set':'🌧 Rain collector set');}
 if(act==='lean'){if(c.leanUp)return say(e,'Lean-to already upgraded');if(!takeWood(e,4))return say(e,'Need 4 wood');c.leanUp=true;campSet(c);noteCraft(e,act);return say(e,'⛺ Upgraded lean-to — better rest regen');}
 if(act==='alarm'){if(c.alarm)return say(e,'Tripwire already set');if(!takeWood(e,2))return say(e,'Need 2 wood');c.alarm=true;campSet(c);noteCraft(e,act);return say(e,'🔔 Alarm tripwire set around camp');}
 if(act==='decoy'){if(c.decoy)return say(e,'Scarecrow already placed');if(!takeWood(e,2))return say(e,'Need 2 wood');if(!(e.meat>0))return say(e,'Need 1 raw meat for bait');e.meat--;c.decoy=true;campSet(c);noteCraft(e,act);return say(e,'Scarecrow decoy placed — may distract predators');}
 if(act==='rest'){if(inCombat(e))return say(e,'Not while in danger');e.sleeping=true;e.sleepHp=e.hp;if(e.isPlayer&&!simMode){$('sleepOv').classList.remove('hidden');$('campMenu').classList.add('hidden');}return say(e,NET.role?'Resting… (health regenerates)':'Sleeping… time passes faster');}}
function sleepTick(e,dt){const c=myCampNear(e,6);if(!c){wakeUp(e,'');return false;}if(e.bedroll){e.hp=Math.min(e.maxhp,e.hp+dt*.6);e.sleepHp=Math.max(e.sleepHp||0,e.hp);}
 if(e.hp<e.sleepHp-1)return wakeUp(e,'You were attacked!'),false;
 for(const o of ents)if(o!==e&&o.alive&&!o.ghost&&!o.isDummy&&!(e.ally&&o.ally===e.ally)&&Math.hypot(o.x-e.x,o.z-e.z)<16){wakeUp(e,`${o.name} is close by!`);return false;}
 for(const a of animals)if(a.alive&&a.K.pred&&Math.hypot(a.x-e.x,a.z-e.z)<20){wakeUp(e,`A ${a.K.n.toLowerCase()} is nearby!`);return false;}
 if(Math.hypot(e.x,e.z)>zoneR-3){wakeUp(e,'The firestorm is coming!');return false;}
 e.hp=Math.min(e.maxhp,e.hp+dt*(c.lit?7:5)*(c.leanUp?1.5:1));e.sleepHp=e.hp;return true;}
function campsStep(dt){for(const c of camps){if(c.owner&&!c.owner.alive&&c.owner.isAnimal)continue;
  if(c.snare&&time>c.snareT){c.snareT=time+rnd(60,110);const o=c.owner;if(o&&o.alive&&Math.hypot(o.x-c.x,o.z-c.z)>5||Math.random()<.5){const a=c.dir;addItem('meat',c.x+Math.cos(a)*2.2,c.z-Math.sin(a)*2.2);if(o&&o.isHuman)say(o,'🪤 Your snare caught a rabbit!');}}
  if(c.rack&&c.rackMeat>0&&time>c.rackT){c.rackMeat--;const o=c.owner;if(o&&o.alive){o.jerky=(o.jerky||0)+1;if(o.isHuman)say(o,'🥩 Jerky finished drying');}if(c.rackMeat>0)c.rackT=time+38;}
  if(c.collector&&time>(c.collectorT||0)){c.collectorT=time+rnd(c.barrel?28:40,c.barrel?48:70);const o=c.owner;if(o&&o.alive){const amt=c.barrel?48:32;o.thirst=Math.min(100,o.thirst+amt);if(o.isHuman)say(o,c.barrel?('💧 Water barrel — thirst +'+amt):(arenaId==='tundra'?'❄ Snow melt — thirst +32':'🌧 Rain collector — thirst +32'));}}
  if(c.alarm&&c.owner&&c.owner.alive&&time-(c.alarmLast||0)>10){for(const o of ents){if(o===c.owner||!o.alive||o.isDummy||o.ghost||(c.owner.ally&&o.ally===c.owner.ally))continue;if(Math.hypot(o.x-c.x,o.z-c.z)<14){c.alarmLast=time;if(c.owner.isHuman)say(c.owner,'🔔 Tripwire! Intruder near camp');if(c.owner.sleeping)wakeUp(c.owner,'Tripwire alarm!');break;}}}
  if(c.decoy){for(const a of animals){if(!a.alive||!a.K.pred)continue;const d=Math.hypot(a.x-c.x,a.z-c.z);if(d<30&&d>3&&Math.random()<dt*.25){a.tx=c.x+rnd(-1.5,1.5);a.tz=c.z+rnd(-1.5,1.5);a.target=null;a.state='hunt';}}}}}
function campsVisual(dt){let best=null,bd=45;for(const c of camps){if(!c.fig)continue;const f=c.fig.userData.flames;if(c.lit){const t=performance.now()/1000+c.id;f.scale.set(1+Math.sin(t*13)*.08,1+Math.sin(t*9.3)*.18,1+Math.cos(t*11)*.08);}
  if(c.lit&&player){const d=Math.hypot(c.x-player.x,c.z-player.z);if(d<bd){bd=d;best=c;}}}
 if(best){campLight.position.set(best.x,H(best.x,best.z)+1,best.z);campLight.intensity=(isNight()?14:3)*(.85+Math.random()*.15);}else campLight.intensity=0;
 if(typeof torchLight!=='undefined'){if(player&&player.alive&&(player.torchUntil||0)>time){torchLight.position.set(player.x,(player.y||0)+1.6,player.z);torchLight.intensity=(isNight()?9:2.5)*(.9+Math.random()*.1);}else torchLight.intensity=0;}}
function aiCamp(e,st){if(e.camp||e.isHuman||camps.length>=8||!isNight()||!(st==='rest'||st==='ambush'))return;if(!(e.pers==='hider'||e.pers==='scavenger'&&Math.random()<.4))return;if(Math.random()>.08||inCombat(e)||nearWater(e))return;
 addCamp(e,e.x,e.z,e.dir,{lit:Math.random()<.45});e.ambushSpot=[e.x,e.z];}
function allyCamp(e){const h=e.leader;if(!h||!h.alive||!h.sleeping||!h.camp)return false;const c=h.camp,idx=teamAllies(h).indexOf(e),a=c.dir+1.6+idx*1.4;e.state='guard';e.target=null;e.tx=c.x+Math.sin(a)*3;e.tz=c.z+Math.cos(a)*3;e.pace=.6;e.hiding=false;return true;}
function chopTree(a){const fx=Math.sin(a.dir),fz=Math.cos(a.dir);for(const o of obsNear(a.x+fx*1.5,a.z+fz*1.5)){if(o.b!==4)continue;const dx=o.x-a.x,dz=o.z-a.z,d=Math.hypot(dx,dz);if(d<2.6&&(dx*fx+dz*fz)/(d||1)>.3){if((a.wood||0)>=woodMax(a))return say(a,'You can\'t carry more wood'),true;a.wood=(a.wood||0)+1;if(Math.random()<.22){a.resin=Math.min(6,(a.resin||0)+1);say(a,`Chopped wood + resin (🪵 ${a.wood} · 🟤 ${a.resin})`);}else if(Math.random()<.12){a.scrap=Math.min(8,(a.scrap||0)+1);say(a,`Chopped wood + scrap (🪵 ${a.wood} · ⚙ ${a.scrap})`);}else say(a,`Chopped wood (🪵 ${a.wood})`);if(a.isPlayer)tone(170,.1,'square',.12,120);return true;}}return false;}
function spawnSticks(){let n=0,g=0;while(n<70&&g++<2000){const t=pick(TL);if(Math.hypot(t.x,t.z)>R-8)continue;const a=rnd(0,6.28),x=t.x+Math.cos(a)*1.6,z=t.z+Math.sin(a)*1.6;if(inWater(x,z))continue;addItem('sticks',x,z);n++;}
 for(let i=0;i<6;i++){const a=rnd(0,6.28),r=rnd(18,30);addItem('sticks',Math.cos(a)*r,Math.sin(a)*r);}}
/* ---- placeables / advanced craft ---- */
let placeables=[],placeId=0,placeMode=null,placeGhost=null;
const PLACE_LIMITS={beartrap:8,fence:16,dynamite:3,caltrop:10,torchstake:6,smoke:4,treefort:1,birdsnare:4,spikepit:6,molotov:4,tripbomb:4,banner:4,watchtower:1,chest:2,whistle:3};
function clearPlaceables(){for(const p of placeables){if(p.m)scene.remove(p.m);if(p.light)scene.remove(p.light);}placeables=[];placeId=0;}
function countPlace(owner,kind){let n=0;for(const p of placeables)if(p.owner===owner&&p.kind===kind&&!p.spent)n++;return n;}
function placeMesh(kind){const g=new THREE.Group();
 {const S=(c,r=.85,mt=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:mt});const add=(geo,mat,x,y,z,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;g.add(m);return m;};
 if(kind==='birdsnare'){add(new THREE.CylinderGeometry(.02,.02,.6,4),logMat,0,.3,0);add(new THREE.TorusGeometry(.15,.01,4,10),S(0xc8b47a),0,.55,0,Math.PI/2);return g;}
 if(kind==='spikepit'){add(new THREE.CylinderGeometry(.75,.75,.04,12),S(0x3a2c1c,1),0,.02,0);for(let i=0;i<7;i++){const a=i/7*6.28;add(new THREE.ConeGeometry(.05,.35,4),logMat,Math.cos(a)*.45,.15,Math.sin(a)*.45);}return g;}
 if(kind==='molotov'){add(new THREE.CylinderGeometry(.07,.08,.28,8),S(0x6aa060,.15,.1),0,.14,0);add(new THREE.CylinderGeometry(.03,.03,.1,5),S(0xe0d8c0),0,.32,0);return g;}
 if(kind==='tripbomb'){add(new THREE.BoxGeometry(.25,.15,.2),S(0x5a4a3a),0,.08,0);add(new THREE.BoxGeometry(1.6,.01,.01),S(0xdddddd),0,.12,0);return g;}
 if(kind==='banner'){add(new THREE.CylinderGeometry(.035,.04,2.6,6),logMat,0,1.3,0);const f=add(new THREE.PlaneGeometry(.9,.6),new THREE.MeshStandardMaterial({color:0xb02a2a,roughness:.9,side:THREE.DoubleSide}),.47,2.2,0);return g;}
 if(kind==='watchtower'){for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]])add(new THREE.CylinderGeometry(.08,.1,6,6),logMat,x*.9,3,z*.9);add(new THREE.BoxGeometry(2.4,.15,2.4),logMat,0,6,0);for(const[x,z,ry]of[[0,1.15,0],[0,-1.15,0],[1.15,0,Math.PI/2],[-1.15,0,Math.PI/2]])add(new THREE.BoxGeometry(2.4,.08,.08),logMat,x,6.6,z,0,ry);for(let i=0;i<10;i++)add(new THREE.BoxGeometry(.6,.05,.05),logMat,0,.4+i*.56,1.25);return g;}
 if(kind==='chest'){add(new THREE.BoxGeometry(.9,.5,.55),S(0x7a5230),0,.25,0);add(new THREE.BoxGeometry(.92,.06,.57),S(0x5a5e62,.5,.5),0,.5,0);return g;}
 if(kind==='whistle'){add(new THREE.CylinderGeometry(.04,.04,.5,6),logMat,0,.25,0);add(new THREE.SphereGeometry(.09,6,5),S(0xc9a227,.5,.3),0,.55,0);return g;}}
 if(kind==='beartrap'){const base=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.06,10),new THREE.MeshStandardMaterial({color:0x4a4e52,metalness:.55,roughness:.45}));base.position.y=.03;
  const jaw=new THREE.Mesh(new THREE.TorusGeometry(.3,.035,5,14,Math.PI),new THREE.MeshStandardMaterial({color:0x6a7078,metalness:.6,roughness:.4}));jaw.rotation.x=Math.PI/2;jaw.position.y=.08;g.add(base,jaw);}
 else if(kind==='fence'){const post=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,.95,5),logMat);post.position.set(-.7,.48,0);const post2=post.clone();post2.position.x=.7;
  for(let i=0;i<3;i++){const rail=new THREE.Mesh(new THREE.BoxGeometry(1.5,.07,.07),logMat);rail.position.set(0,.25+i*.25,0);g.add(rail);}
  const spike=new THREE.Mesh(new THREE.ConeGeometry(.06,.28,5),new THREE.MeshStandardMaterial({color:0x8a9098,metalness:.4,roughness:.5}));spike.position.set(0,.1,.12);for(let i=-2;i<=2;i++){const s=spike.clone();s.position.set(i*.28,.95,.05);g.add(s);}g.add(post,post2);}
 else if(kind==='dynamite'){const stick=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.38,8),new THREE.MeshStandardMaterial({color:0xa01818,roughness:.7}));stick.position.y=.2;stick.rotation.z=.2;const fuse=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.2,4),new THREE.MeshStandardMaterial({color:0xd8c080}));fuse.position.set(.02,.42,0);g.add(stick,fuse);}
 else if(kind==='caltrop'){for(let i=0;i<4;i++){const sp=new THREE.Mesh(new THREE.ConeGeometry(.05,.22,4),new THREE.MeshStandardMaterial({color:0x666,metalness:.5,roughness:.45}));const a=i*1.57;sp.position.set(Math.cos(a)*.08,.1,Math.sin(a)*.08);sp.rotation.z=a;g.add(sp);}}
 else if(kind==='torchstake'){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,1.4,5),logMat);pole.position.y=.7;const flame=new THREE.Mesh(new THREE.ConeGeometry(.1,.28,6),flameMat);flame.position.y=1.45;g.add(pole,flame);}
 else if(kind==='smoke'){const pot=new THREE.Mesh(new THREE.SphereGeometry(.18,8,6),new THREE.MeshStandardMaterial({color:0x555,roughness:.9}));pot.position.y=.18;g.add(pot);}
 else if(kind==='snare'){const sp=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.7,4),logMat);sp.position.y=.35;sp.rotation.z=.4;const loop=new THREE.Mesh(new THREE.TorusGeometry(.15,.015,4,10),bedMat);loop.rotation.x=Math.PI/2;loop.position.set(.15,.03,0);g.add(sp,loop);}
 else if(kind==='decoy'){const post=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.4,5),logMat);post.position.y=.7;const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.2,.5,6),tentMat);body.position.y=1.15;g.add(post,body);}
 else if(kind==='alarm'){const w1=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,2.4,4),new THREE.MeshBasicMaterial({color:0xddd}));w1.rotation.z=Math.PI/2;w1.position.set(0,.35,0);g.add(w1);}
 else if(kind==='treefort'){
  const deck=new THREE.Mesh(new THREE.CylinderGeometry(1.75,1.85,.12,12),logMat);deck.position.y=.06;
  const hole=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.14,8),new THREE.MeshStandardMaterial({color:0x1a1208,roughness:1}));hole.position.y=.07;
  for(let i=0;i<10;i++){const a=i/10*6.28;const post=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,.7,5),logMat);post.position.set(Math.cos(a)*1.55,.4,Math.sin(a)*1.55);g.add(post);
   const rail=new THREE.Mesh(new THREE.BoxGeometry(.95,.06,.06),logMat);rail.position.set(Math.cos(a+.31)*1.55,.65,Math.sin(a+.31)*1.55);rail.rotation.y=-(a+.31);g.add(rail);}
  const shel=new THREE.Mesh(new THREE.BoxGeometry(1.4,.08,1.1),tentMat);shel.position.set(0,.95,-.15);shel.rotation.x=-.15;
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,1.1,5),logMat);mast.position.set(.9,.55,.9);
  const torch=new THREE.Mesh(new THREE.ConeGeometry(.08,.22,5),flameMat);torch.position.set(.9,1.2,.9);
  const ladder=new THREE.Group();for(let i=0;i<5;i++){const rung=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.7,4),logMat);rung.rotation.z=Math.PI/2;rung.position.set(0,-.15-i*.55,1.55);ladder.add(rung);}
  g.add(deck,hole,shel,mast,torch,ladder);}
 g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}
function ghostMat(m){m=m.clone();m.transparent=true;m.opacity=.45;m.depthWrite=false;return m;}
function makeGhost(kind){const g=placeMesh(kind);g.traverse(o=>{if(o.isMesh)o.material=ghostMat(o.material);});g.renderOrder=9;return g;}
function takeMat(e,need){// need:{wood,scrap,charcoal,cloth,resin,meat}
 if(e&&e.craftDisc&&need){const d=e.craftDisc,n={};for(const k in need)n[k]=typeof need[k]==='number'?Math.max(k==='knife'?0:1,Math.ceil(need[k]*(1-d))):need[k];need=n;}
 if((need.wood||0)>(e.wood||0))return false;if((need.scrap||0)>(e.scrap||0))return false;if((need.charcoal||0)>(e.charcoal||0))return false;
 if((need.cloth||0)>(e.cloth||0))return false;if((need.resin||0)>(e.resin||0))return false;if((need.meat||0)>(e.meat||0))return false;if((need.fiber||0)>(e.fiber||0))return false;if((need.hide||0)>(e.hide||0))return false;if((need.rope||0)>(e.rope||0))return false;
 if(need.wood)e.wood-=need.wood;if(need.scrap)e.scrap-=need.scrap;if(need.charcoal)e.charcoal-=need.charcoal;
 if(need.cloth)e.cloth-=need.cloth;if(need.resin)e.resin-=need.resin;if(need.meat)e.meat-=need.meat;if(need.fiber)e.fiber-=need.fiber;if(need.hide)e.hide-=need.hide;if(need.rope)e.rope-=need.rope;return true;}
function refundMat(e,need){if(!e||!need)return;if(need.wood)e.wood=(e.wood||0)+need.wood;if(need.scrap)e.scrap=(e.scrap||0)+need.scrap;if(need.charcoal)e.charcoal=(e.charcoal||0)+need.charcoal;if(need.cloth)e.cloth=(e.cloth||0)+need.cloth;if(need.resin)e.resin=(e.resin||0)+need.resin;if(need.meat)e.meat=(e.meat||0)+need.meat;if(need.fiber)e.fiber=(e.fiber||0)+need.fiber;if(need.hide)e.hide=(e.hide||0)+need.hide;if(need.rope)e.rope=(e.rope||0)+need.rope;}
const GEAR_FX={
 rope:e=>{e.rope=(e.rope||0)+1;return `🪢 Twisted rope (${e.rope})`;},
 backpack:e=>{e.backpack=1;return '🎒 Backpack — carry +10 wood';},
 bowcraft:e=>{if(e.weapon!=='fists'&&e.weapon!=='bow')addItem(e.weapon,e.x+.8,e.z+.8);e.weapon='bow';e.ammo=Math.max(e.ammo||0,6);if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,'bow');return '🏹 Strung a bow (+6 arrows)';},
 armor:e=>{e.armor=.25;return '🛡 Leather armor — 25% less damage';},
 waterskin:e=>{e.waterskin=1;e.thirst=Math.min(100,e.thirst+20);return '💧 Waterskin — thirst drains 15% slower';},
 bedroll:e=>{e.bedroll=1;return '🛏 Bedroll — better rest at camp';},
 rod:e=>{e.rod=1;return '🎣 Fishing rod — GRAB at water (when not thirsty) to fish';},
 shieldc:e=>{if(e.weapon!=='fists'&&e.weapon!=='shield')addItem(e.weapon,e.x+.8,e.z+.8);e.weapon='shield';e.ammo=0;if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,'shield');return '🛡 Wooden shield equipped';},
 quiver:e=>{e.quiverC=1;if(e.weapon==='bow')e.ammo=(e.ammo||0)+10;return '🏹 Quiver (+10 arrows with a bow)';},
 herbs:e=>{e.hp=Math.min(e.maxhp,e.hp+40);return '🌿 Herbal medicine (+40 HP)';},
 raincloak:e=>{e.cloak=Math.max(e.cloak||0,360);return '🧥 Rain cloak — warm & dry';},
 snowshoes:e=>{e.snowshoes=1;return arenaId==='tundra'?'❄ Snowshoes — faster on snow':'Snowshoes (best in tundra)';},
 sandals:e=>{e.sandals=1;return '👡 Sandals — slightly faster'+(arenaId==='desert'?' on sand':'');},
 parchment:e=>{e.parchment=1;return '🗺 Map parchment — animals & your builds shown on map';}};

const CRAFT_NAMES={rope:'Rope',weave:'Cloth',tan:'Cloth',makescrap:'Scrap ×2',char:'Charcoal',poison:'Poison tip',gate:'Reinforced gate',barrel:'Water barrel',backpack:'Backpack',bowcraft:'Bow',quiver:'Quiver',armor:'Leather armor',waterskin:'Waterskin',bedroll:'Bedroll',rod:'Fishing rod',shieldc:'Wooden shield',herbs:'Herbal medicine',raincloak:'Rain cloak',snowshoes:'Snowshoes',sandals:'Sandals',parchment:'Map parchment',torch:'Hand torch',bandage:'Bandage',spear:'Spear',arrows:'Bow & arrows',snare:'Snare',rack:'Drying rack',collector:'Collector',lean:'Lean-to upgrade',alarm:'Tripwire alarm',decoy:'Scarecrow decoy',dynamite:'Dynamite',smoke:'Smoke bomb'};
const CRAFT_ONEOFF={backpack:'backpack',armor:'armor',waterskin:'waterskin',bedroll:'bedroll',rod:'rod',snowshoes:'snowshoes',sandals:'sandals',parchment:'parchment',quiver:'quiverC'};
function craftName(kind){return CRAFT_NAMES[kind]||PLACE_LABEL[kind]||kind;}
function noteCraft(e,kind){if(!e||!kind)return;e.lastCraft=kind;if(e.isPlayer){try{localStorage.setItem('ta_lastCraft',kind);}catch(_){}}}
function lastCraftOf(e){if(!e)return null;if(e.lastCraft)return e.lastCraft;if(e.isPlayer){try{return localStorage.getItem('ta_lastCraft')||null;}catch(_){return null;}}return null;}
function craftCostText(kind,e){const r=recipeFor(kind,e);if(r)return costLabel(kind,e);return {torch:'2 wood',bandage:'1 cloth or 2 wood',spear:'3 wood',arrows:'2 wood',snare:'1 wood',rack:'3 wood',collector:'2 wood',lean:'4 wood',alarm:'2 wood',decoy:'2 wood + 1 meat'}[kind]||'';}
function craftRepeatReason(e,kind){
 if(!e||!kind)return 'Craft something first';
 const lim=PLACE_LIMITS[kind];if(lim!=null&&countPlace(e,kind)>=lim)return `Limit reached (${countPlace(e,kind)}/${lim})`;
 if(CRAFT_ONEOFF[kind]&&e[CRAFT_ONEOFF[kind]])return 'Already have it';
 if(kind==='rope'&&(e.rope||0)>=6)return 'Rope full (6)';
 if((kind==='weave'||kind==='tan')&&(e.cloth||0)>=CLOTH_MAX)return `Cloth full (${CLOTH_MAX})`;
 if(kind==='makescrap'&&(e.scrap||0)>=8)return 'Scrap full (8)';
 if(kind==='char'){if((e.charcoal||0)>=8)return 'Charcoal full (8)';const c=myCampNear(e,4.5);if(!c||!c.lit)return 'Need a lit campfire';}
 if(kind==='poison'&&(e.poisonCoat||0)>0)return 'Blades already poisoned';
 if(kind==='gate'||kind==='barrel'){const c=myCampNear(e,4.5);if(!c)return 'Need your camp nearby';if(kind==='gate'&&c.gate)return 'Gate already built';if(kind==='barrel'&&c.barrel)return 'Barrel already built';}
 if(kind==='treefort'){if(countPlace(e,'treefort')>=1)return 'Already have a tree fort';if(!nearestFortTree(e,7)&&!myCampNear(e,5))return 'Need a large tree or camp nearby';}
 const r=recipeFor(kind,e);
 if(r){if(r.knife&&!(e.weapon==='knife'||e.weapon==='throwknife'||e.weapon==='spknife'))return 'Need a knife (or scrap)';const miss=[];for(const k of ['wood','scrap','charcoal','cloth','resin','fiber','hide','rope','meat'])if(r[k]&&(e[k]||0)<r[k])miss.push(`${r[k]-(e[k]||0)} more ${k}`);if(miss.length)return 'Need '+miss.join(', ');return canCraftKind(e,kind)?'':'Requirements not met';}
 const c=myCampNear(e,4.5),w=e.wood||0;
 const needWood=n=>w>=n?'':`Need ${n-w} more wood`;
 if(kind==='torch')return needWood(2);
 if(kind==='bandage')return (e.cloth||0)>0||w>=2?'':'Need 1 cloth or 2 wood';
 if(kind==='spear')return needWood(3);
 if(kind==='arrows')return needWood(2);
 if(kind==='snare'||kind==='rack'||kind==='collector'||kind==='lean'||kind==='alarm'||kind==='decoy'){
  if(!c)return 'Need your camp nearby';
  if(kind==='snare'&&c.snare)return 'Snare already set';if(kind==='rack'&&c.rack)return 'Rack already built';
  if(kind==='collector'&&c.collector)return 'Collector already built';if(kind==='lean'&&c.leanUp)return 'Lean-to already upgraded';
  if(kind==='alarm'&&c.alarm)return 'Alarm already set';if(kind==='decoy'&&c.decoy)return 'Scarecrow already placed';
  const nw={snare:1,rack:3,collector:2,lean:4,alarm:2,decoy:2}[kind];const wr=needWood(nw);if(wr)return wr;
  if(kind==='decoy'&&!(e.meat>0))return 'Need 1 raw meat';return '';}
 return 'That item cannot be repeated';}
function craftLastInfo(e){const kind=lastCraftOf(e);if(!kind)return {kind:null,label:'\u267b\ufe0f Craft last item again',enabled:false,reason:'Craft something first'};const reason=craftRepeatReason(e,kind);const cost=craftCostText(kind,e);return {kind,label:`\u267b\ufe0f Craft last item again: ${craftName(kind)}${cost?` (${cost})`:''}`,enabled:!reason,reason};}
function craftLast(e){const kind=lastCraftOf(e);if(!kind){say(e,'Craft something first \u2014 then you can repeat it here');return false;}
 const reason=craftRepeatReason(e,kind);if(reason){say(e,`Can't craft ${craftName(kind)} again \u2014 ${reason}`);return false;}
 if(PLACE_CRAFTS.has(kind)){const ok=craftAndPlace(e,kind);return !!ok||!!placeMode;}
 campAction(e,kind);return true;}
function recipeFor(kind,e){
 if(kind==='beartrap'){if((e.scrap||0)>=1)return {wood:2,scrap:1};return {wood:3,knife:1};}
 if(kind==='fence')return {wood:2};
 if(kind==='dynamite'){if((e.resin||0)>=1)return {charcoal:1,resin:1,cloth:1};return {charcoal:1,scrap:1,cloth:1};}
 if(kind==='smoke')return {charcoal:1,cloth:1};
 if(kind==='caltrop'){if((e.scrap||0)>=1)return {scrap:1};return {wood:2};}
 if(kind==='torchstake')return {wood:2};
 if(kind==='gate')return {wood:4,scrap:1};
 if(kind==='barrel')return {wood:3};
 if(kind==='poison')return {cloth:1,resin:1};
 if(kind==='char')return {wood:1};
 if(kind==='makescrap')return {wood:10};
 if(kind==='weave')return {fiber:4};
 if(kind==='rope')return {fiber:3};
 if(kind==='backpack')return {cloth:2,hide:1,rope:1};
 if(kind==='bowcraft')return {wood:3,rope:1};
 if(kind==='armor')return {hide:2,rope:1};
 if(kind==='waterskin')return {hide:1,rope:1};
 if(kind==='bedroll')return {cloth:2,fiber:2};
 if(kind==='rod')return {wood:2,rope:1};
 if(kind==='shieldc')return {wood:4,hide:1};
 if(kind==='quiver')return {hide:1,rope:1,wood:2};
 if(kind==='herbs')return {fiber:3,resin:1};
 if(kind==='raincloak')return {cloth:2,resin:1};
 if(kind==='snowshoes')return {hide:1,rope:1,wood:1};
 if(kind==='sandals')return {fiber:3,hide:1};
 if(kind==='parchment')return {cloth:1,charcoal:1};
 if(kind==='birdsnare')return {fiber:2,wood:1};
 if(kind==='spikepit')return {wood:4};
 if(kind==='molotov')return {charcoal:1,cloth:1,resin:1};
 if(kind==='tripbomb')return {charcoal:1,scrap:1,rope:1};
 if(kind==='banner')return {cloth:1,wood:2};
 if(kind==='watchtower')return {wood:10,rope:2};
 if(kind==='chest')return {wood:5,scrap:1};
 if(kind==='whistle')return {wood:1,fiber:1};
 if(kind==='tan')return {hide:1};
 if(kind==='treefort')return {wood:6,scrap:2};
 return null;}
function nearestFortTree(e,maxD=6.5){let best=null,bd=maxD;for(const o of obstacles){if(o.b!==4||(o.h||0)<6.2)continue;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<bd){bd=d;best=o;}}return best;}
function canCraftKind(e,kind){const lim=PLACE_LIMITS[kind];if(lim!=null&&countPlace(e,kind)>=lim)return false;
 if(kind==='gate'||kind==='barrel'){const c=myCampNear(e,4.5);if(!c)return false;if(kind==='gate'&&c.gate)return false;if(kind==='barrel'&&c.barrel)return false;}
 if(kind==='treefort'){if(countPlace(e,'treefort')>=1)return false;if(!nearestFortTree(e,7)&&!myCampNear(e,5))return false;}
 if(kind==='poison'&&(e.poisonCoat||0)>0)return false;
 if(kind==='makescrap'&&(e.scrap||0)>=8)return false;
 if({backpack:'backpack',armor:'armor',waterskin:'waterskin',bedroll:'bedroll',rod:'rod',snowshoes:'snowshoes',sandals:'sandals',parchment:'parchment',quiver:'quiver'}[kind]&&e[{quiver:'quiverC'}[kind]||kind])return false;
 if(kind==='rope'&&(e.rope||0)>=6)return false;
 if((kind==='weave'||kind==='tan')&&(e.cloth||0)>=CLOTH_MAX)return false;
 const r=recipeFor(kind,e);if(!r)return false;
 if(r.knife&&!(e.weapon==='knife'||e.weapon==='throwknife'||e.weapon==='spknife'))return false;
 if(r.wood&&(e.wood||0)<r.wood)return false;if(r.scrap&&(e.scrap||0)<r.scrap)return false;
 if(r.charcoal&&(e.charcoal||0)<r.charcoal)return false;if(r.cloth&&(e.cloth||0)<r.cloth)return false;
 if(r.resin&&(e.resin||0)<r.resin)return false;if(r.fiber&&(e.fiber||0)<r.fiber)return false;if(r.hide&&(e.hide||0)<r.hide)return false;if(r.rope&&(e.rope||0)<r.rope)return false;return true;}
function costLabel(kind,e){const r=recipeFor(kind,e);if(!r)return '';
 const bits=[];if(r.wood)bits.push(r.wood+' wood');if(r.scrap)bits.push(r.scrap+' scrap');if(r.charcoal)bits.push(r.charcoal+' charcoal');
 if(r.cloth)bits.push(r.cloth+' cloth');if(r.resin)bits.push(r.resin+' resin');if(r.fiber)bits.push(r.fiber+' fiber');if(r.hide)bits.push(r.hide+' hide');if(r.rope)bits.push(r.rope+' rope');if(r.knife)bits.push('knife');return bits.join(' + ');}
function startPlaceMode(e,kind,need){if(NET.role==='client'){netSend(NET.conn,{t:'placeStart',kind});}
 cancelPlaceMode(true);placeMode={owner:e,kind,need,dir:e.dir};if(!simMode){placeGhost=makeGhost(kind);scene.add(placeGhost);}
 if(e.isPlayer&&!simMode){announce((isTouch?'Tap':'Click')+' to place · Esc cancel');$('hint').textContent=isTouch?'Tap to place · open Keys/back to cancel':'Click to place · Esc to cancel';}
 toggleCampMenu(false);}
function cancelPlaceMode(silent){if(placeGhost){scene.remove(placeGhost);placeGhost=null;}const pm=placeMode;placeMode=null;
 if(pm&&!silent&&pm.need)refundMat(pm.owner,pm.need);
 if(pm&&pm.relocating&&pm.owner){pm.owner.heldPlace={kind:pm.kind,campGadget:pm.campGadget?1:0};if(!silent&&pm.owner.isPlayer)announce(`${PLACE_LABEL[pm.kind]||pm.kind} packed — press E to place`);return;}
 if(!silent&&pm&&pm.owner&&pm.owner.isPlayer)announce('Placement cancelled');}
function placeModeTick(dt){if(!placeMode||!placeGhost||!player)return;const e=placeMode.owner||player;
 const fx=Math.sin(e.dir),fz=Math.cos(e.dir);let x=e.x+fx*2.2,z=e.z+fz*2.2,yOff=0;
 if(placeMode.kind==='fence'){x=e.x+fx*1.8;z=e.z+fz*1.8;}
 if(placeMode.kind==='treefort'){const t=nearestFortTree(e,8)||nearestFortTree({x:e.x+fx*3,z:e.z+fz*3},10);if(t){x=t.x;z=t.z;placeMode.tree=t;yOff=obsTop(t)-H(t.x,t.z)-.15;}else{placeMode.tree=null;yOff=4.5;}}
 placeMode.x=x;placeMode.z=z;placeMode.dir=e.dir;placeGhost.position.set(x,H(x,z)+yOff,z);placeGhost.rotation.y=e.dir;
 let ok=!inWater(x,z)&&Math.hypot(x,z)<zoneR-3;if(placeMode.kind==='treefort')ok=ok&&!!placeMode.tree;
 placeGhost.visible=true;placeGhost.traverse(o=>{if(o.isMesh)o.material.opacity=ok?.5:.22});}
function confirmPlace(x,z){if(!placeMode)return false;if(NET.role==='client'){netSend(NET.conn,{t:'place',kind:placeMode.kind,x,z,dir:placeMode.dir,reloc:placeMode.relocating?1:0,campG:placeMode.campGadget?1:0});const e=placeMode.owner;if(e)e.heldPlace=null;cancelPlaceMode(true);return true;}
 const e=placeMode.owner,kind=placeMode.kind,dir=placeMode.dir||e.dir,reloc=!!placeMode.relocating,campG=!!placeMode.campGadget;
 if(inWater(x,z)||Math.hypot(x,z)>zoneR-3){if(e.isPlayer)announce('Cannot place there');return false;}
 if(campG||kind==='snare'||kind==='decoy'||kind==='alarm'){const c=myCampNear(e,4.5);if(!c){if(e.isPlayer)announce('Place camp gear at your camp');return false;}
  if(kind==='snare'){c.snare=true;c.snareT=time+rnd(50,90);}if(kind==='decoy')c.decoy=true;if(kind==='alarm')c.alarm=true;campSet(c);
  e.heldPlace=null;placeMode.need=null;cancelPlaceMode(true);if(e.isPlayer)announce(`${PLACE_LABEL[kind]} set at camp`);return true;}
 if(!reloc&&PLACE_LIMITS[kind]!=null&&countPlace(e,kind)>=PLACE_LIMITS[kind]){if(e.isPlayer)announce('Limit reached');cancelPlaceMode(false);return false;}
 if(kind==='treefort'){const t=placeMode.tree||nearestFortTree({x,z},3.5)||nearestFortTree(e,8);if(!t){if(e.isPlayer)announce('Need a large climbable tree');return false;}x=t.x;z=t.z;placeMode.tree=t;}
 spawnPlaceable(kind,x,z,dir,e,{tree:placeMode.tree});e.heldPlace=null;placeMode.need=null;cancelPlaceMode(true);
 if(e.isPlayer)announce({beartrap:'Bear trap armed',fence:'Spike barricade set',dynamite:'Dynamite planted — fuse lit!',caltrop:'Caltrops scattered',torchstake:'Torch stake planted',smoke:'Smoke pot set',treefort:'🌳 Tree fort built in the canopy!',birdsnare:'Bird snare set',spikepit:'Spike pit dug (hidden)',molotov:'Molotov lit!',tripbomb:'Tripwire bomb armed',banner:'Banner raised',watchtower:'Watchtower built — climb up',chest:'Storage chest placed — E to stash/take',whistle:'Noisemaker set — draws tributes in'}[kind]||'Placed');
 return true;}
function spawnPlaceable(kind,x,z,dir,owner,o={}){const p={id:o.id??placeId++,kind,x,z,dir,owner,armed:kind==='beartrap'||kind==='spikepit'||kind==='tripbomb',fuse:kind==='dynamite'?(o.fuse??3):kind==='smoke'?(o.fuse??8):kind==='molotov'?(o.fuse??1.2):kind==='whistle'?(o.fuse??14):0,hp:kind==='fence'?40:kind==='torchstake'?20:kind==='treefort'?80:15,spent:false,age:0,m:null,light:null,platR:1.7,deckY:null};
 if(kind==='treefort'){const t=o.tree||nearestFortTree({x,z},4)||{x,z,h:7,r:1};x=t.x;z=t.z;p.x=x;p.z=z;p.tree=t;
  const top=obsTop(t);p.deckY=top-.12;p.platR=Math.max(1.55,(t.canopy||t.r||1)*1.35);p.hp=90;
  // climbable fort cylinder registered as obstacle (rebuild cell)
  p.obs={x,z,r:p.platR*.55,b:1.5,climb:1,h:p.deckY-H(x,z),canopy:p.platR,fort:1};obstacles.push(p.obs);buildGrid();}
 if(kind==='watchtower'){p.deckY=H(x,z)+6.08;p.platR=1.3;p.obs={x,z,r:.9,b:1.5,climb:1,h:6.08,canopy:1.3,fort:1};obstacles.push(p.obs);buildGrid();}
 if(kind==='birdsnare')p.nextT=time+rnd(40,70);
 if(!simMode){p.m=placeMesh(kind);const y0=kind==='treefort'?(p.deckY||H(x,z)+5):H(x,z);p.m.position.set(x,y0,z);p.m.rotation.y=dir;scene.add(p.m);
  if(kind==='torchstake'||kind==='treefort'){p.light=new THREE.PointLight(0xffb060,0,kind==='treefort'?14:12,2);p.light.position.set(x,(kind==='treefort'?p.deckY:H(x,z))+1.4,z);scene.add(p.light);}}
 placeables.push(p);return p;}
function removePlaceable(p){if(p.m)scene.remove(p.m);if(p.light)scene.remove(p.light);if(p.obs){const oi=obstacles.indexOf(p.obs);if(oi>=0)obstacles.splice(oi,1);buildGrid();}const i=placeables.indexOf(p);if(i>=0)placeables.splice(i,1);}
const PLACE_LABEL={birdsnare:'Bird snare',spikepit:'Spike pit',molotov:'Molotov',tripbomb:'Tripwire bomb',banner:'Banner',watchtower:'Watchtower',chest:'Storage chest',whistle:'Noisemaker',beartrap:'Bear trap',fence:'Spike fence',torchstake:'Torch stake',caltrop:'Caltrops',treefort:'Tree fort',snare:'Snare',decoy:'Scarecrow',alarm:'Tripwire',smoke:'Smoke pot'};
const PICKABLE_PLACE=new Set(['beartrap','fence','torchstake','caltrop','treefort','birdsnare','spikepit','tripbomb','banner','watchtower','chest']);
function ownsPlace(e,p){if(!e||!p||!p.owner)return false;if(p.owner===e)return true;if(e.ally&&p.owner.ally&&e.ally===p.owner.ally)return true;return false;}
function canPickPlace(p){if(!p||p.spent)return false;if(p.kind==='dynamite')return false;// fuse already lit
 if(p.kind==='smoke')return false;if((p.kind==='beartrap'||p.kind==='spikepit'||p.kind==='tripbomb')&&!p.armed)return false;return PICKABLE_PLACE.has(p.kind);}
function nearestPickablePlace(e,maxD=2.8){let best=null,bd=maxD;for(const p of placeables){if(!canPickPlace(p)||!ownsPlace(e,p))continue;const d=Math.hypot(p.x-e.x,p.z-e.z);if(d<bd){bd=d;best=p;}}return best;}
function nearestCampPickup(e,maxD=3.2){const c=myCampNear(e,maxD);if(!c||c.owner!==e&&!(e.ally&&c.owner&&c.owner.ally===e.ally))return null;
 // only camp owner (or ally) can pack camp gadgets
 if(!(c.owner===e||(e.ally&&c.owner&&c.owner.ally===e.ally)))return null;
 if(c.snare)return {camp:c,kind:'snare'};if(c.decoy)return {camp:c,kind:'decoy'};if(c.alarm)return {camp:c,kind:'alarm'};return null;}
function startRelocate(e,kind){e.heldPlace=null;startPlaceMode(e,kind,null);placeMode.relocating=true;placeMode.need=null;
 if(e.isPlayer&&!simMode)announce(`Moving ${PLACE_LABEL[kind]||kind} — place anywhere`);}
function pickupPlaceable(e,p){if(!p||!canPickPlace(p)||!ownsPlace(e,p))return false;
 if(NET.role==='client'){netSend(NET.conn,{t:'placePick',id:p.id});return true;}
 const kind=p.kind;removePlaceable(p);startRelocate(e,kind);if(e.isPlayer)tone(520,.08,'triangle',.12,700);return true;}
function pickupCampGadget(e,info){if(!info)return false;const {camp:c,kind}=info;
 if(NET.role==='client'){netSend(NET.conn,{t:'campPick',kind,cid:c.id});return true;}
 if(kind==='snare')c.snare=false;if(kind==='decoy')c.decoy=false;if(kind==='alarm')c.alarm=false;campSet(c);
 // camp gadgets re-apply at a camp when placed (special confirm)
 e.heldPlace={kind,campGadget:1};startPlaceMode(e,kind==='decoy'?'decoy':kind==='alarm'?'alarm':'snare',null);
 // use ghost of fence-like / simple — reuse beartrap mesh for snare etc via placeMesh fallback
 if(placeMode)placeMode.relocating=true;placeMode.campGadget=1;placeMode.need=null;
 if(e.isPlayer){announce(`Packed ${PLACE_LABEL[kind]} — place at a camp`);tone(520,.08,'triangle',.12,700);}return true;}
function resumeHeldPlace(e){if(!e.heldPlace)return false;const kind=e.heldPlace.kind;const campG=!!e.heldPlace.campGadget;e.heldPlace=null;startRelocate(e,kind);if(placeMode&&campG)placeMode.campGadget=1;return true;}
function explodeAt(x,z,owner,r=5.5,dmg=55){if(!simMode){tone(80,.25,'sawtooth',.2,40);tone(200,.15,'square',.12,60);}
 for(const e of ents){if(!e.alive||e.ghost||e.isDummy)continue;const d=Math.hypot(e.x-x,e.z-z);if(d>r)continue;
  const falloff=1-d/r;const dd=dmg*falloff*(e===owner?.35:1);e.hp-=dd*(e.isHuman?.7:1);e.flash=.35;e.stunT=Math.max(e.stunT||0,.6*falloff);
  const l=d||1;e.x+=(e.x-x)/l*1.2*falloff;e.z+=(e.z-z)/l*1.2*falloff;collide(e);
  if(e.hp<=0)kill(e,owner||'explosion');}
 for(const a of animals){if(!a.alive)continue;const d=Math.hypot(a.x-x,a.z-z);if(d>r)continue;hitAnimal(a,dmg*(1-d/r),owner||a);}
 for(const p of placeables.slice()){if(p.kind==='fence'||p.kind==='torchstake'){const d=Math.hypot(p.x-x,p.z-z);if(d<r*.85){p.hp-=40;if(p.hp<=0)removePlaceable(p);}}}}
function placeablesStep(dt){if(NET.role==='client'){for(const p of placeables){if((p.kind==='torchstake'||p.kind==='treefort')&&p.light)p.light.intensity=(isNight()?8:2.2)*(.9+Math.random()*.1);}return;}
 for(const p of placeables.slice()){p.age=(p.age||0)+dt;
  if((p.kind==='torchstake'||p.kind==='treefort')&&p.light)p.light.intensity=(isNight()?(p.kind==='treefort'?10:8):2.2)*(.9+Math.random()*.1);
  if(p.kind==='dynamite'&&!p.spent){p.fuse-=dt;if(p.m)p.m.rotation.y+=dt*4;if(p.fuse<=0){p.spent=true;explodeAt(p.x,p.z,p.owner);removePlaceable(p);}continue;}
  if(p.kind==='smoke'&&!p.spent){p.fuse=(p.fuse||8)-dt;p.smokeR=3.8;if(p.fuse<=0){removePlaceable(p);continue;}
   for(const e of ents){if(!e.alive||e===p.owner)continue;if(Math.hypot(e.x-p.x,e.z-p.z)<p.smokeR){e.smokeBlind=Math.max(e.smokeBlind||0,1.2);}}}
  if(p.kind==='beartrap'&&p.armed){
   const trySnap=(t,isAn)=>{const d=Math.hypot(t.x-p.x,t.z-p.z);if(d>.55)return false;p.armed=false;p.spent=true;
    if(p.m){p.m.scale.y=.4;p.m.position.y=H(p.x,p.z);}
    if(isAn){hitAnimal(t,28,p.owner||t);t.stunT=1.6;t.state='hurt';}else{t.hp-=22*(t.isHuman?.65:1);t.flash=.3;t.stunT=Math.max(t.stunT||0,1.8);if(t.hp<=0)kill(t,p.owner||'a bear trap');}
    if(p.owner&&p.owner.isHuman)say(p.owner,'Bear trap snapped!');if(!simMode)tone(140,.12,'square',.15,80);
    setTimeout(()=>removePlaceable(p),8000);return true;};
   for(const e of ents){if(!e.alive||e.ghost||e.isDummy)continue;if(p.owner&&(e===p.owner||(p.owner.ally&&e.ally===p.owner.ally)))continue;if(trySnap(e,false))break;}
   if(p.armed)for(const a of animals){if(a.alive&&trySnap(a,true))break;}}
  if(p.kind==='molotov'&&!p.spent){p.fuse-=dt;if(p.fuse<=0){p.spent=true;explodeAt(p.x,p.z,p.owner,3.6,32);removePlaceable(p);}continue;}
  if(p.kind==='whistle'){p.fuse-=dt;if(((p.age*10)|0)%20===0&&!simMode&&p.age%2<dt)tone(1800,.08,'sine',.05,2200);for(const e of ents){if(!e.alive||e.isHuman||e===p.owner||(p.owner&&e.ally&&e.ally===p.owner.ally))continue;if(Math.hypot(e.x-p.x,e.z-p.z)<35&&e.state!=='hunt'){e.tx=p.x;e.tz=p.z;e.pace=.8;}}if(p.fuse<=0){removePlaceable(p);}continue;}
  if(p.kind==='birdsnare'&&time>(p.nextT||0)){p.nextT=time+rnd(50,90);addItem('meat',p.x+.4,p.z+.3);if(p.owner&&p.owner.isPlayer)say(p.owner,'🐦 Bird snare caught something');}
  if((p.kind==='spikepit'||p.kind==='tripbomb')&&p.armed){for(const t of [...ents,...animals]){if(!t.alive||t.ghost||t.isDummy)continue;if(!t.isAnimal&&p.owner&&(t===p.owner||(p.owner.ally&&t.ally===p.owner.ally)))continue;const d=Math.hypot(t.x-p.x,t.z-p.z);if(d>(p.kind==='tripbomb'?.85:.7))continue;p.armed=false;
    if(p.kind==='tripbomb'){p.spent=true;explodeAt(p.x,p.z,p.owner,4.2,45);removePlaceable(p);}else{if(t.isAnimal)hitAnimal(t,30,p.owner||t);else{t.hp-=30*(t.isHuman?.65:1);t.flash=.3;t.stunT=Math.max(t.stunT||0,2.2);t.caltropSlow=4;if(t.hp<=0)kill(t,p.owner||'a spike pit');}if(p.m)p.m.scale.y=.3;setTimeout(()=>removePlaceable(p),9000);}break;}}
  if(p.kind==='caltrop'&&!p.spent){
   for(const e of ents){if(!e.alive||e.ghost||e.isDummy||e===p.owner)continue;if(Math.hypot(e.x-p.x,e.z-p.z)<.7){e.hp-=6;e.flash=.15;e.caltropSlow=Math.max(e.caltropSlow||0,2.5);p.spent=true;removePlaceable(p);break;}}
   if(!p.spent)for(const a of animals){if(!a.alive)continue;if(Math.hypot(a.x-p.x,a.z-p.z)<.7){hitAnimal(a,10,p.owner||a);a.caltropSlow=2;removePlaceable(p);break;}}}
 }}
// slow from caltrops / fences in move
const _move=move;
// patched below via string replace of move body — fence push in collideExtra
function placeableBlock(e,nx,nz){ // returns true if blocked
 for(const p of placeables){if(p.kind!=='fence'&&p.kind!=='gate')continue;const dx=nx-p.x,dz=nz-p.z;const localX=dx*Math.cos(p.dir)+dz*Math.sin(p.dir),localZ=-dx*Math.sin(p.dir)+dz*Math.cos(p.dir);
  if(Math.abs(localX)<.95&&Math.abs(localZ)<.35&&(e.y||0)<H(p.x,p.z)+1.1)return true;}
 return false;}
function craftAndPlace(e,kind){if(!canCraftKind(e,kind))return say(e,'Missing materials or at limit');
 if(kind==='char'){const c=myCampNear(e,4.5);if(!c||!c.lit)return say(e,'Need a lit campfire to burn charcoal');}
 const need=recipeFor(kind,e);if(need.knife){if(!(e.weapon==='knife'||e.weapon==='throwknife'||e.weapon==='spknife'))return say(e,'Need a knife (or scrap) for the jaws');
  need.knifeUsed=e.weapon;if(e.weapon==='throwknife'&&(e.ammo|0)>0){e.ammo--;}else{e.weapon='fists';e.ammo=0;if(e.isPlayer)setWeaponModel();else if(!simMode)giveWeaponMesh(e.fig,null);}delete need.knife;}
 if(!takeMat(e,need))return say(e,'Missing materials');
 if(kind==='poison'){e.poisonCoat=5;noteCraft(e,kind);say(e,'☠ Blades poisoned (5 hits)');return true;}
 if(kind==='char'){e.charcoal=Math.min(8,(e.charcoal||0)+1);noteCraft(e,kind);say(e,`Burned charcoal (⬛ ${e.charcoal})`);return true;}
 if(GEAR_FX[kind]){const msg=GEAR_FX[kind](e);noteCraft(e,kind);say(e,msg);return true;}
 if(kind==='weave'||kind==='tan'){e.cloth=Math.min(CLOTH_MAX,(e.cloth||0)+1);noteCraft(e,kind);say(e,`${kind==='weave'?'Wove fiber':'Tanned hide'} into cloth (🩹 ${e.cloth})`);return true;}
 if(kind==='makescrap'){const room=Math.max(0,8-(e.scrap||0));const gain=Math.min(2,room);e.scrap=(e.scrap||0)+gain;noteCraft(e,kind);say(e,`Forged scrap from wood (⚙ ${e.scrap}`+(gain<2?', pack full':'')+`)`);return true;}
 if(kind==='gate'){const c=myCampNear(e,4.5);if(!c){refundMat(e,need);return say(e,'Need camp');}c.gate=true;campSet(c);noteCraft(e,kind);say(e,'Reinforced gate added to camp');return true;}
 if(kind==='barrel'){const c=myCampNear(e,4.5);if(!c){refundMat(e,need);return say(e,'Need camp');}c.barrel=true;if(!c.collector){c.collector=true;c.collectorT=time+20;}campSet(c);noteCraft(e,kind);say(e,'Water barrel installed — better water yield');return true;}
 noteCraft(e,kind);startPlaceMode(e,kind,need);return true;}
function placeSnap(){return placeables.filter(p=>!p.spent||p.kind==='beartrap'||p.kind==='treefort').map(p=>[p.id,p.kind,q(p.x),q(p.z),q(p.dir,10),ents.indexOf(p.owner),p.armed?1:0,+(p.fuse||0).toFixed(1),p.hp|0,p.deckY!=null?q(p.deckY,10):0,+(p.platR||0).toFixed(2)]);}
function clientPlaceables(arr){const seen=new Set();for(const row of arr){const [id,kind,x,z,dir,oi,armed,fuse,hp,deckY=0,platR=0]=row;seen.add(id);let p=placeables.find(k=>k.id===id);
  if(!p){p=spawnPlaceable(kind,x,z,dir,ents[oi]||null,{id,fuse});}p.x=x;p.z=z;p.dir=dir;p.armed=!!armed;p.fuse=fuse;p.hp=hp;p.owner=ents[oi]||p.owner;
  if(deckY)p.deckY=deckY;if(platR)p.platR=platR;
  const y0=kind==='treefort'?(p.deckY||H(x,z)+5):H(x,z);
  if(p.m){p.m.position.set(x,y0,z);p.m.rotation.y=dir;}if(p.light)p.light.position.set(x,y0+(kind==='treefort'?1.4:1.5),z);}
 for(let i=placeables.length-1;i>=0;i--)if(!seen.has(placeables[i].id))removePlaceable(placeables[i]);}

// UI
let campCraftView=false;
function campOptions(){const e=player;if(!e||!e.alive)return [];const c=myCampNear(e,4.5),o=[];const w=e.wood||0,m=e.meat||0;{const li=craftLastInfo(e);o.push(['craftlast',li.label+(isTouch?'':' · R'),li.enabled,li.reason]);}
 if(c){o.push(['cook',`🍖 Cook meat (${m})`,c.lit&&m>0]);o.push(['rest','💤 Rest / sleep',true]);o.push(['fire',c.lit?'🥾 Stomp out fire':'🔥 Light fire',true]);if(c.rack&&m>0)o.push(['dry',`🥩 Hang meat to dry (${c.rackMeat||0}/2)`,(c.rackMeat||0)<2]);}
 o.push(['build',(e.camp?'⛺ Move camp here':'⛺ Build camp')+` (${w}/${WOOD_COST} wood)`,w>=WOOD_COST]);
 if(m>0)o.push(['raw',`Eat raw meat (${m})`,true]);if((e.jerky||0)>0)o.push(['jerky',`Eat jerky (${e.jerky})`,true]);
 if(c)o.push(['craft','🛠 Craft…',true]);return o;}
function craftOptions(){const e=player;if(!e||!e.alive)return [];const c=myCampNear(e,4.5),o=[];const w=e.wood||0,m=e.meat||0,cl=e.cloth||0,sc=e.scrap||0,ch=e.charcoal||0,rs=e.resin||0;{const li=craftLastInfo(e);o.push(['craftlast',li.label+(isTouch?'':' · R'),li.enabled,li.reason]);}
 o.push(['torch',`🔥 Hand torch (2 wood)`,w>=2]);
 o.push(['bandage',cl>0?`🩹 Bandage (1 cloth)`:`🩹 Bandage (2 wood)`,cl>0||w>=2]);
 o.push(['spear',`🗡️ Spear (3 wood)`,w>=3]);
 o.push(['arrows',`🏹 Arrows (2 wood)`,w>=2]);
 o.push(['char',`⬛ Burn charcoal (1 wood)`,w>=1&&!!c&&c.lit]);
 o.push(['weave',`🧵 Weave cloth (4 fiber → 1 cloth) · 🌾 ${e.fiber||0}`,canCraftKind(e,'weave')]);
 o.push(['tan',`🟫 Tan hide (1 hide → 1 cloth) · ${e.hide||0}`,canCraftKind(e,'tan')]);
 o.push(['rope',`🪢 Rope (${costLabel('rope',e)})`,canCraftKind(e,'rope')]);
 o.push(['backpack',`🎒 Backpack (+10 wood carry) (${costLabel('backpack',e)})`,canCraftKind(e,'backpack')]);
 o.push(['bowcraft',`🏹 Bow + 6 arrows (${costLabel('bowcraft',e)})`,canCraftKind(e,'bowcraft')]);
 o.push(['quiver',`🏹 Quiver (+10 arrows) (${costLabel('quiver',e)})`,canCraftKind(e,'quiver')]);
 o.push(['armor',`🛡 Leather armor (−25% dmg) (${costLabel('armor',e)})`,canCraftKind(e,'armor')]);
 o.push(['shieldc',`🛡 Wooden shield (${costLabel('shieldc',e)})`,canCraftKind(e,'shieldc')]);
 o.push(['waterskin',`💧 Waterskin (${costLabel('waterskin',e)})`,canCraftKind(e,'waterskin')]);
 o.push(['herbs',`🌿 Herbal medicine (+40 HP) (${costLabel('herbs',e)})`,canCraftKind(e,'herbs')]);
 o.push(['rod',`🎣 Fishing rod (${costLabel('rod',e)})`,canCraftKind(e,'rod')]);
 o.push(['raincloak',`🧥 Rain cloak (${costLabel('raincloak',e)})`,canCraftKind(e,'raincloak')]);
 o.push(['bedroll',`🛏 Bedroll (${costLabel('bedroll',e)})`,canCraftKind(e,'bedroll')]);
 o.push(['sandals',`👡 Sandals (${costLabel('sandals',e)})`,canCraftKind(e,'sandals')]);
 o.push(['snowshoes',`❄ Snowshoes (${costLabel('snowshoes',e)})`,canCraftKind(e,'snowshoes')]);
 o.push(['parchment',`🗺 Map parchment (${costLabel('parchment',e)})`,canCraftKind(e,'parchment')]);
 o.push(['birdsnare',`🐦 Bird snare (${costLabel('birdsnare',e)})`,canCraftKind(e,'birdsnare')]);
 o.push(['spikepit',`🕳 Spike pit (${costLabel('spikepit',e)})`,canCraftKind(e,'spikepit')]);
 o.push(['molotov',`🍾 Molotov (${costLabel('molotov',e)})`,canCraftKind(e,'molotov')]);
 o.push(['tripbomb',`💣 Tripwire bomb (${costLabel('tripbomb',e)})`,canCraftKind(e,'tripbomb')]);
 o.push(['whistle',`📯 Noisemaker (${costLabel('whistle',e)})`,canCraftKind(e,'whistle')]);
 o.push(['banner',`🚩 Banner (${costLabel('banner',e)})`,canCraftKind(e,'banner')]);
 o.push(['chest',`📦 Storage chest (${costLabel('chest',e)})`,canCraftKind(e,'chest')]);
 o.push(['watchtower',`🗼 Watchtower (${costLabel('watchtower',e)})`,canCraftKind(e,'watchtower')]);
 o.push(['makescrap',`⚙ Forge scrap (10 wood → 2 scrap)`,canCraftKind(e,'makescrap')]);
 // placeables
 o.push(['beartrap',`🐻 Bear trap (${costLabel('beartrap',e)}) · ${countPlace(e,'beartrap')}/${PLACE_LIMITS.beartrap}`,canCraftKind(e,'beartrap')]);
 o.push(['fence',`🚧 Spike fence (${costLabel('fence',e)}) · ${countPlace(e,'fence')}/${PLACE_LIMITS.fence}`,canCraftKind(e,'fence')]);
 o.push(['caltrop',`✴ Caltrops (${costLabel('caltrop',e)})`,canCraftKind(e,'caltrop')]);
 o.push(['torchstake',`🔥 Torch stake (${costLabel('torchstake',e)})`,canCraftKind(e,'torchstake')]);
 o.push(['smoke',`💨 Smoke bomb (${costLabel('smoke',e)})`,canCraftKind(e,'smoke')]);
 o.push(['dynamite',`💥 Dynamite (${costLabel('dynamite',e)}) · rare`,canCraftKind(e,'dynamite')]);
 o.push(['poison',`☠ Poison tip (${costLabel('poison',e)})`,canCraftKind(e,'poison')]);
 o.push(['treefort',`🌳 Tree fort (${costLabel('treefort',e)}) · near big tree`,canCraftKind(e,'treefort')]);
 if(c){if(!c.snare)o.push(['snare','🪤 Snare (1 wood)',w>=1]);
  if(!c.rack)o.push(['rack','🥩 Drying rack (3 wood)',w>=3]);
  if(!c.collector)o.push(['collector',arenaId==='tundra'?'❄ Snow melt (2 wood)':'🌧 Rain collector (2 wood)',w>=2]);
  if(!c.barrel)o.push(['barrel',`💧 Water barrel (${costLabel('barrel',e)})`,canCraftKind(e,'barrel')]);
  if(!c.leanUp)o.push(['lean','⛺ Upgrade lean-to (4 wood)',w>=4]);
  if(!c.gate)o.push(['gate',`🚪 Reinforced gate (${costLabel('gate',e)})`,canCraftKind(e,'gate')]);
  if(!c.alarm)o.push(['alarm','🔔 Tripwire alarm (2 wood)',w>=2]);
  if(!c.decoy)o.push(['decoy','Scarecrow decoy (2 wood + 1 meat)',w>=2&&m>=1]);}
 else o.push(['hint','(Stand at camp for upgrades: barrel, gate, snare…)',false]);
 return o;}
function campMenuScrollHint(el){const sc=el&&el.querySelector('.campScroll');if(!sc){el&&el.classList.remove('hasMore');return;}
 const more=sc.scrollHeight>sc.clientHeight+4&&sc.scrollTop+sc.clientHeight<sc.scrollHeight-8;el.classList.toggle('hasMore',more);}
function bindCampScroll(el){const sc=el.querySelector('.campScroll');if(!sc||sc._bound)return;sc._bound=1;
 const sync=()=>campMenuScrollHint(el);sc.addEventListener('scroll',sync,{passive:true});
 sc.addEventListener('wheel',ev=>{ev.stopPropagation();},{passive:true});
 sc.addEventListener('touchmove',ev=>{ev.stopPropagation();},{passive:true});
 // prevent drag on buttons from stealing vertical scroll: allow pan-y on list
 requestAnimationFrame(sync);setTimeout(sync,50);}
function toggleCampMenu(force){const el=$('campMenu');const show=force!==undefined?force:el.classList.contains('hidden');if(!show){el.classList.add('hidden');el.classList.remove('hasMore','craftMode');campCraftView=false;return;}
 if(document.pointerLockElement)document.exitPointerLock();
 const e=player,w=e?e.wood||0:0,m=e?e.meat||0:0,j=e?e.jerky||0:0,cl=e?e.cloth||0:0;
 if(campCraftView){const sc=e.scrap||0,ch=e.charcoal||0,rs=e.resin||0;
  const rows=craftOptions().map(([k,t,en,rs])=>`<button data-a="${k}" title="${rs||''}" class="${en?'craft':''}${en?'':' off'}" ${en||k==='craftlast'?'':'disabled'}>${t}</button>`).join('');
  el.innerHTML=`<div class="campHead"><div class="ch">Craft</div><div class="cs">🪵 ${w} · 🍖 ${m}`+(j?` · 🥩 ${j}`:'')+(cl?` · 🩹 ${cl}`:'')+(sc?` · ⚙ ${sc}`:'')+(ch?` · ⬛ ${ch}`:'')+(rs?` · 🟤 ${rs}`:'')+(e.fiber?` · 🌾 ${e.fiber}`:'')+(e.hide?` · 🟫 ${e.hide}`:'')+(e.rope?` · 🪢 ${e.rope}`:'')+`</div><div class="campHint">Scroll for more recipes</div></div><div class="campScroll">${rows}</div><div class="campFade"></div><div class="campFoot"><button data-a="campback">← Back</button></div>`;
  el.classList.add('craftMode');}
  else{const rows=campOptions().map(([k,t,en,rs])=>`<button data-a="${k}" title="${rs||''}" class="${en?'':'off'}" ${en||k==='craftlast'?'':'disabled'}>${t}</button>`).join('');
  el.innerHTML=`<div class="campHead"><div class="ch">Camp</div><div class="cs">🪵 ${w} · 🍖 ${m}`+(j?` · 🥩 ${j}`:'')+`</div></div><div class="campScroll">${rows}</div><div class="campFade"></div><div class="campFoot"><button data-a="close">✕ Close</button></div>`;
  el.classList.remove('craftMode');}
 el.classList.remove('hidden');bindCampScroll(el);campMenuScrollHint(el);}
const PLACE_CRAFTS=new Set(['beartrap','fence','dynamite','smoke','caltrop','torchstake','gate','barrel','poison','char','makescrap','weave','tan','rope','backpack','bowcraft','armor','waterskin','bedroll','rod','shieldc','quiver','herbs','raincloak','snowshoes','sandals','parchment','birdsnare','spikepit','molotov','tripbomb','banner','watchtower','chest','whistle','treefort']);
function cmdCamp(a){if(a==='close'){campCraftView=false;return toggleCampMenu(false);}
 if(a==='craftlast'){const wasCraft=campCraftView;
  if(NET.role==='client'){netSend(NET.conn,{t:'camp',a:'craftlast'});toggleCampMenu(false);campCraftView=false;if(wasCraft){campCraftView=true;toggleCampMenu(true);}return;}
  const ok=craftLast(player);
  if(!ok){toggleCampMenu(true);return;}
  if(placeMode)return;
  toggleCampMenu(false);campCraftView=false;if(wasCraft){campCraftView=true;toggleCampMenu(true);}return;}
 if(a==='craft'){campCraftView=true;return toggleCampMenu(true);}
 if(a==='campback'||a==='hint'){campCraftView=false;return toggleCampMenu(true);}
 const stay=campCraftView;toggleCampMenu(false);campCraftView=false;
 if(PLACE_CRAFTS.has(a)){if(NET.role==='client'){netSend(NET.conn,{t:'camp',a});return;}craftAndPlace(player,a);return;}
 if(NET.role==='client'){netSend(NET.conn,{t:'camp',a});if(a==='rest')$('sleepOv').classList.remove('hidden');return;}
 campAction(player,a);if(stay&&a!=='rest'){campCraftView=true;toggleCampMenu(true);}}
$('campMenu').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)cmdCamp(b.dataset.a);});
$('campMenu').addEventListener('wheel',ev=>{ev.stopPropagation();},{passive:true});
$('campMenu').addEventListener('touchmove',ev=>{ev.stopPropagation();},{passive:false});
for(const ev of ['touchstart','mousedown'])$('invBtn').addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();audio();toggleInv();},{passive:false});
$('invPanel').addEventListener('wheel',ev=>{ev.stopPropagation();},{passive:true});
$('invPanel').addEventListener('touchmove',ev=>{ev.stopPropagation();},{passive:false});
$('invPanel').addEventListener('mousedown',ev=>ev.stopPropagation());
for(const ev of ['touchstart','mousedown'])$('campBtn').addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();audio();toggleCampMenu();},{passive:false});
for(const ev of ['touchstart','mousedown']){const ab=$('aidBtn');if(ab)ab.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();audio();requestAid();},{passive:false});}
addEventListener('keydown',e=>{if(!running||simMode||specMode)return;if(e.code==='KeyG')requestAid();});
$('sleepOv').addEventListener('click',()=>{if(NET.role==='client'){netSend(NET.conn,{t:'camp',a:'wake'});$('sleepOv').classList.add('hidden');}else if(player)wakeUp(player,'');});
addEventListener('keydown',e=>{if(!running||simMode||specMode)return;if(e.code==='KeyC')toggleCampMenu();});
addEventListener('keydown',e=>{if(!running||simMode||specMode)return;const el=$('campMenu');if(e.code==='KeyR'&&el&&!el.classList.contains('hidden')){e.preventDefault();cmdCamp('craftlast');}});
function campFlags(c){return (c.rack?1:0)|(c.collector?2:0)|(c.leanUp?4:0)|(c.alarm?8:0)|(c.decoy?16:0)|(c.gate?32:0)|(c.barrel?64:0);}
function applyCampFlags(c,f){c.rack=!!(f&1);c.collector=!!(f&2);c.leanUp=!!(f&4);c.alarm=!!(f&8);c.decoy=!!(f&16);c.gate=!!(f&32);c.barrel=!!(f&64);}
function campSnap(){return camps.map(c=>[c.id,ents.indexOf(c.owner),q(c.x),q(c.z),q(c.dir,10),c.lit?1:0,c.snare?1:0,campFlags(c),c.rackMeat|0]);}
function clientCamps(arr){const seen=new Set();for(const row of arr){const [id,oi,x,z,dir,lit,sn,fl=0,rm=0]=row;seen.add(id);let c=camps.find(k=>k.id===id);const owner=ents[oi]||null;if(!c){if(owner)removeCamp(owner);c={id,owner,x,z,dir,lit:!!lit,snare:!!sn,rack:false,rackMeat:0,rackT:0,collector:false,collectorT:0,leanUp:false,alarm:false,alarmLast:0,decoy:false,gate:false,barrel:false,fig:campMesh()};c.fig.position.set(x,H(x,z),z);c.fig.rotation.y=dir;scene.add(c.fig);camps.push(c);if(owner)owner.camp=c;}c.lit=!!lit;c.snare=!!sn;c.rackMeat=rm|0;applyCampFlags(c,fl|0);campSet(c);}
 for(let i=camps.length-1;i>=0;i--)if(!seen.has(camps[i].id)){const c=camps[i];if(c.fig)scene.remove(c.fig);if(c.owner&&c.owner.camp===c)c.owner.camp=null;camps.splice(i,1);}}
Object.assign(window.__game,{camps:()=>camps.map(c=>({id:c.id,owner:c.owner&&c.owner.name,x:+c.x.toFixed(1),z:+c.z.toFixed(1),lit:c.lit,snare:c.snare,rack:!!c.rack,collector:!!c.collector,leanUp:!!c.leanUp,alarm:!!c.alarm,decoy:!!c.decoy,rackMeat:c.rackMeat|0})),campAction:a=>campAction(player,a),campOptions,craftOptions,toggleCampMenu,craftAndPlace:(k)=>craftAndPlace(player,k),lastCraft:()=>lastCraftOf(player),craftLast:()=>craftLast(player),craftLastInfo:()=>craftLastInfo(player),placeables:()=>placeables.map(p=>({id:p.id,kind:p.kind,x:+p.x.toFixed(1),z:+p.z.toFixed(1),armed:!!p.armed,fuse:+(p.fuse||0).toFixed(1),owner:p.owner&&p.owner.name,deckY:p.deckY!=null?+p.deckY.toFixed(2):null,platR:p.platR||null})),placeMode:()=>placeMode&&{kind:placeMode.kind,x:placeMode.x,z:placeMode.z},confirmPlace,cancelPlaceMode,startPlaceMode:(k)=>{const need=recipeFor(k,player);if(!need||!takeMat(player,need))return false;startPlaceMode(player,k,need);return true;},nearestPickablePlace:()=>nearestPickablePlace(player),pickupPlaceable:(id)=>{const p=placeables.find(x=>x.id===id);return p&&pickupPlaceable(player,p);},held:()=>player&&player.heldPlace,
 setTime:t=>{time=t;},inv:()=>({wood:player.wood||0,meat:player.meat||0,jerky:player.jerky||0,cloth:player.cloth||0,scrap:player.scrap||0,charcoal:player.charcoal||0,resin:player.resin||0,fiber:player.fiber||0,hide:player.hide||0,rope:player.rope||0,armor:player.armor||0,backpack:!!player.backpack,poison:player.poisonCoat||0,torch:!!(player&&(player.torchUntil||0)>time),sleeping:!!player.sleeping,hp:Math.round(player.hp),hunger:Math.round(player.hunger)}),
 setInv:(o)=>{if(!player)return;if(o.wood!=null)player.wood=o.wood;if(o.meat!=null)player.meat=o.meat;if(o.jerky!=null)player.jerky=o.jerky;if(o.cloth!=null)player.cloth=o.cloth;if(o.scrap!=null)player.scrap=o.scrap;if(o.charcoal!=null)player.charcoal=o.charcoal;if(o.resin!=null)player.resin=o.resin;if(o.fiber!=null)player.fiber=o.fiber;if(o.hide!=null)player.hide=o.hide;if(o.rope!=null)player.rope=o.rope;if(o.charcoal!=null)player.charcoal=o.charcoal;},
 forceAlly:()=>{const e=ents.find(x=>x.alive&&!x.isPlayer&&!x.isDummy&&x.pers==='spar'&&(!x.ally||x.ally!==player.ally))||ents.find(x=>x.alive&&!x.isPlayer&&!x.isDummy&&(!x.ally||x.ally!==player.ally));if(!e)return null;joinTeam(e,player);updateAllyUI(true);return e.name;}});
Object.assign(window.__game,{sticks:()=>{let b=null,bd=1e9;for(const it of items)if(it.type==='sticks'){const d=Math.hypot(it.x-player.x,it.z-player.z);if(d<bd){bd=d;b=it;}}return b&&{x:b.x,z:b.z};},killFar:()=>{for(const e of ents)if(!e.isPlayer&&Math.hypot(e.x-player.x,e.z-player.z)<40){e.x+=80;e.z+=80;}}});
window.__game.dbgA=()=>animals.map(a=>{const bb=new THREE.Box3().setFromObject(a.fig,true);return [a.kind,a.fig.visible,a.fig.parent===scene,bb.min.toArray().map(v=>+v.toFixed(1)),bb.max.toArray().map(v=>+v.toFixed(1)),a.K.model?+MODELS[a.K.model].h.toFixed(2):0]});
/*initArena*/try{rebuildArena('wilds',20261015);syncArenaSky();}catch(e){console.error('arena init',e);}
Object.assign(window.__game,{rebuildArena,runSim,
 arenaInfo:()=>({id:arenaId,name:arena&&arena.name,seed:ARENA_SEED,code:arenaCode(ARENA_SEED),R,LAKE:{...LAKE},RUINS:{...RUINS},CAVE:{...CAVE},POND:{...POND}}),
 roll:(b,sd)=>{const biome=b||ARENAS[Math.floor(Math.random()*ARENAS.length)].id;const seed=sd!=null?sd:(Math.random()*0xffffffff)|0;rebuildArena(biome,seed);syncArenaSky();return window.__game.arenaInfo();},
 peekArena:(b,s)=>{const r=window.__game.roll(b,s);homeActive=true;running=false;paused=false;hideGameUI();['home','select','end','online','arena'].forEach(id=>{const el=$(id);if(el)el.classList.add('hidden');});renderer.domElement.style.display='block';homeT=Math.random()*50;return r;}});
Object.assign(window.__game,{
 netState:()=>({role:NET.role,code:NET.code}),clientPjN:()=>clientPj.length,invAct:(a,k,i)=>invAction(player,a,k,i),throwW:(el)=>throwWeapon(player,el),openInv:()=>openInv(),closeInv:()=>closeInv(),isInvOpen:()=>invOpen,isPaused:()=>paused,itemList:()=>items.map(i=>({t:i.type,x:+i.x.toFixed(2),z:+i.z.toFixed(2),ammo:i.ammo,stuck:!!i.stuck})),drop:(t,x,z)=>{addItem(t,x,z);},grab:()=>pickup(player),
 cornCount:()=>{const r={groups:[],lights:0,lathe:0,obs:obstacles.filter(o=>o.corn).length};scene.traverse(o=>{if(o.name==='cornucopia')r.groups.push(o.userData.cornBiome);if(o.name==='cornLight')r.lights++;if(o.isMesh&&o.geometry&&o.geometry.type==='LatheGeometry')r.lathe++;});r.biome=arenaId;return r;},corn:()=>({pos:{x:CORN.x,z:CORN.z},inside:cornInside,obs:obstacles.filter(o=>o.corn).length,loot:items.filter(i=>inCornucopia(i.x,i.z)).map(i=>i.type)}),
 inCorn:()=>!!player&&inCornucopia(player.x,player.z),
 give:(t)=>{if(!player)return;player.weapon=t;player.ammo=(WEAPONS[t]&&WEAPONS[t].ammoN)||0;setWeaponModel();if($('weap'))$('weap').textContent='Weapon: '+WEAPONS[t].n+(player.ammo?` · ${player.ammo}`:'');return {weapon:player.weapon,ammo:player.ammo};},
 fire:()=>{if(player)attack(player);return {ammo:player&&player.ammo,w:player&&player.weapon};},playAttackSfx:(w,k)=>{audio();attackSfx(w,k);return !!ac;},
 weapons:Object.keys(WEAPONS),
 charNames:CHARS.map(c=>c.name),
 setCustom:(o)=>{Object.assign(custom,o||{});},
 startPractice:(biome,seed)=>startGame({practice:true,biome:biome||'wilds',seed:seed!=null?seed:42}),
 keysUI:()=>({isTouch,open:keysOpen,btn:!$('keysBtn')?.classList.contains('hidden'),panel:!$('keysPanel')?.classList.contains('hidden')}),openKeysLegend,dismissKeysLegend,toggleKeysLegend,
 startSolo:(biome,seed)=>startGame({biome:biome||'wilds',seed:seed!=null?seed:42}),
 yaw:(v)=>{if(v!==undefined)yaw=v;return yaw;},
 pitch:(v)=>{if(v!==undefined)pitch=v;return pitch;},
 projs:()=>projs.map(p=>({k:p.kind,th:!!p.grav,x:+p.x.toFixed(1),z:+p.z.toFixed(1),y:+p.y.toFixed(2),life:+p.life.toFixed(2)})),
 playAnthem,stopAnthem,doJump,findClimb,startClimb,endClimb,mantleTop,obsTop,standY,grounded,anthemPlaying:()=>anthemOn,nightFlag:()=>wasNight,nightCycle,isNight,deaths:()=>deaths,pendingReel:()=>pendingReel.slice(),queueFallen,releaseMutts,muttStats:()=>({releases:muttReleases,lastDay:lastMuttDay,night:muttNight}),cannon,
 nearestClimbable:(kind)=>{let best=null,bd=1e9;for(const o of obstacles){if(!climbable(o))continue;if(kind==='tree'&&o.b!==4)continue;if(kind==='rock'&&(o.b===4||o.corn))continue;if(kind==='corn'&&!o.corn)continue;const d=Math.hypot(o.x-(player?player.x:0),o.z-(player?player.z:0));if(d<bd){bd=d;best=o;}}return best||null},
 forceGift:(opts={})=>{if(!player)return null;if(opts.favor!=null)player.favor=opts.favor;const g=dropGift(player,{force:true,instant:opts.instant!==false,contents:opts.contents,emerg:!!opts.emerg});return g&&{id:g.id,x:g.x,z:g.z,landed:g.landed,contents:g.contents.slice()};},
 gifts:()=>gifts.map(g=>({id:g.id,x:+g.x.toFixed(1),z:+g.z.toFixed(1),y:+g.y.toFixed(1),landed:g.landed,opened:g.opened,contents:g.contents.slice()})),
 openNearestGift:()=>{const g=gifts.find(x=>x.landed&&!x.opened);if(!g||!player)return false;openGift(player,g);return true;},
 setFavor:(v)=>{if(player)player.favor=v;},
 getFavor:()=>player&&player.favor,
 requestAid,openFullMap,closeFullMap,toggleFullMap,isMapOpen:()=>mapOpen,


});

// ---------- Life in Panem ----------
const LIFE_KEY='ta_life_v1';
const LIFE_POINTS=6,LIFE_STAT_MAX=5,LIFE_ACTIONS=3,LIFE_REAP_EVERY=7;
const HAIRS=[0x111111,0x3a2a1a,0x5a4030,0x8a5a2a,0xc9a227,0x8a2030,0x4a3050,0xd8d0c0,0x2a4a6a];
const BODIES=[
 {m:'Casual_Male',g:'m',n:'Town clothes',sc:1},{m:'Casual3_Female',g:'f',n:'Soft jacket',sc:.96},
 {m:'Cowboy_Male',g:'m',n:'Field coat',sc:1.04},{m:'Cowboy_Female',g:'f',n:'Trail jacket',sc:.94},
 {m:'Worker_Male',g:'m',n:'Work vest',sc:1.02},{m:'Soldier_Female',g:'f',n:'Guard coat',sc:1},
 {m:'Pirate_Female',g:'f',n:'Harbor coat',sc:.97},{m:'Viking_Male',g:'m',n:'Heavy wrap',sc:1.1},
 {m:'Ninja_Male',g:'m',n:'Close blacks',sc:.96},{m:'Kimono_Male',g:'m',n:'Wrapped robe',sc:.96},
 {m:'Elf',g:'n',n:'Light tunic',sc:.98},{m:'Witch',g:'n',n:'Hooded robe',sc:.94},
 {m:'Knight_Golden_Female',g:'f',n:'Fine coat',sc:1}
];
const SURNAMES=['Veld','Ashcomb','Morrow','Tulley','Bramble','Cinder','Solace','Hart','Rowan','Nash','Ellin','Quay','Holt','Fen'];
const DISTRICTS=[
 {id:1,ic:'💎',n:'Luxury crafts',blurb:'Artisans who finish jewels, silks, and fine goods for the wealthy. Soft beds, hard expectations.',perk:'Start with finer gear and stronger sponsor interest.',tag:'luxury',biome:'urban',work:'the atelier',pay:9,tokens:18,food:4},
 {id:2,ic:'🪨',n:'Masonry & arms',blurb:'Quarries and forges. Stone dust in the morning, tempered steel at dusk.',perk:'Melee hits land harder.',tag:'arms',biome:'urban',work:'the quarry forge',pay:7,tokens:8,food:3},
 {id:3,ic:'⚙️',n:'Precision works',blurb:'Workshops of wire, gears, and careful hands. A broken thing is a puzzle, not an ending.',perk:'Crafting and traps cost less material.',tag:'tech',biome:'urban',work:'the workshop',pay:8,tokens:10,food:3},
 {id:4,ic:'🐟',n:'Harbor fisheries',blurb:'Nets, salt air, and long tides. The sea feeds the district — when it is kind.',perk:'Start with a trident. Better fishing, easier movement in water.',tag:'fish',biome:'wilds',work:'the docks',pay:6,tokens:8,food:4},
 {id:5,ic:'⚡',n:'Power plants',blurb:'Long shifts in the hum of the plants that keep the lights on elsewhere.',perk:'Extra stamina and climbing endurance.',tag:'power',biome:'urban',work:'the plant',pay:7,tokens:8,food:3},
 {id:6,ic:'🚂',n:'Transport',blurb:'Rails, wagons, and the roads between districts. You learn to move and keep moving.',perk:'You travel faster on foot.',tag:'transit',biome:'urban',work:'the depot',pay:7,tokens:8,food:3},
 {id:7,ic:'🌲',n:'Lumber',blurb:'Axes in the pines. Timber leaves here; splinters stay.',perk:'Start with an axe. Every wood haul brings more.',tag:'lumber',biome:'wilds',work:'the timber mill',pay:6,tokens:7,food:3},
 {id:8,ic:'🧵',n:'Textiles',blurb:'Looms, dye vats, and bolts of cloth stacked to the rafters.',perk:'More cloth from fiber, and you are harder to spot.',tag:'textiles',biome:'urban',work:'the looms',pay:6,tokens:8,food:3},
 {id:9,ic:'🌾',n:'Grain',blurb:'Mills and gold-green fields. The country eats what you cut.',perk:'Hunger fades more slowly, and the larder starts fuller.',tag:'grain',biome:'wilds',work:'the granary',pay:6,tokens:7,food:5},
 {id:10,ic:'🐄',n:'Livestock',blurb:'Pens, pasture, and the long work of herding. You know animals — living or not.',perk:'Better hunting, and more meat from a catch.',tag:'stock',biome:'wilds',work:'the stockyard',pay:6,tokens:7,food:4},
 {id:11,ic:'🍎',n:'Agriculture',blurb:'Orchards, rows, and harvest days that start before the sun.',perk:'Foraging finds more food. You start with extra rations.',tag:'agri',biome:'wilds',work:'the orchards',pay:5,tokens:7,food:5},
 {id:12,ic:'⛏️',n:'Mining',blurb:'Deep seams of coal and scrap. Lean kitchens, strong backs, long winters.',perk:'Extra scrap and charcoal — but a hard, lean start.',tag:'mine',biome:'desert',work:'the mine head',pay:5,tokens:4,food:2}
];
const MENTORS=[
 {n:'Sable Quinn',line:'I walked out of my Games with a limp and a house I still do not feel I earned.'},
 {n:'Torren Kael',line:'Stone taught me to stand still and hit once. You will need both.'},
 {n:'Ivo Lens',line:'People forget the quiet ones until a trap snaps shut. Be easy to forget — until you are not.'},
 {n:'Maris Quay',line:'The water does not care how brave you are. Breathe, watch, then move.'},
 {n:'Nedra Holt',line:'Shifts taught me to save a little in the tank. Do not sprint the first hour.'},
 {n:'Jace Rellin',line:'A moving target is a living one. Keep your feet smarter than your pride.'},
 {n:'Olver Ashcomb',line:'An axe is honest. So is a tree line. Use cover like you were born in it.'},
 {n:'Kora Vell',line:'Cloth can hide a blade and a bruise. Look like you belong until you do not.'},
 {n:'Ellis Bram',line:'Patience feeds more people than luck. Wait for the right hour.'},
 {n:'Ruda Fen',line:'Animals tell you when the woods are wrong. Listen the same way in a crowd.'},
 {n:'Pell Orchard',line:'I lasted by knowing what I could eat and when to share it. That still works.'},
 {n:'Bram Cinder',line:'Nobody from our seams is supposed to come home. I did. I will not dress that up.'}
];
const LIFE_ESCORT={n:'Calida Wren',look:{model:'Knight_Golden_Female',scale:.98,cloth:0xc45a9a,skin:0xf1c9a5,hair:0xc9a227,acc:'sash',accC:0xf5d76e}};
const LIFE_STYLE={n:'Oren Vale'};
const LIFE_GAME={n:'Director Halden Voss'};
let lifeMode=false,lifeArena=false,lifeScene=null,LIFE=null,lifeHubG=null,lifeTrainG=null,trainFloorY=0,trainT=0,lifeGender='all';
function Dof(){return DISTRICTS[(LIFE&&LIFE.d||1)-1];}
function Ment(){return MENTORS[(LIFE&&LIFE.d||1)-1];}
function lifeHasSave(){try{const r=JSON.parse(localStorage.getItem(LIFE_KEY)||'null');return r&&r.v===1&&!r.dead;}catch(e){return false;}}
function lifePeek(){try{return JSON.parse(localStorage.getItem(LIFE_KEY)||'null');}catch(e){return null;}}
function lifeSave(){if(!LIFE||LIFE.dead)return;try{localStorage.setItem(LIFE_KEY,JSON.stringify(LIFE));}catch(e){}}
function lifeClearSave(){try{localStorage.removeItem(LIFE_KEY);}catch(e){}}
function lifeLook(){const L=LIFE.look;return {model:L.model,scale:L.scale||1,cloth:L.cloth,skin:L.skin,hair:L.hair,acc:L.acc||'none',accC:L.cloth};}
function lifeSkill(k,n=1){LIFE.skills[k]=Math.min(10,(LIFE.skills[k]||0)+n);}
function lifeStats(){const s=LIFE.stats,k=LIFE.skills||{},D=Dof();
 const hp=80+s.sta*10+s.str*4+(k.work||0)+(D.tag==='power'?12:0);
 const spd=.85+s.spd*.07+(k.work||0)*.008+(D.tag==='transit'?.12:0);
 const str=.8+s.str*.1+(k.combat||0)*.03+(D.tag==='arms'?.18:0);
 const stl=.35+s.srv*.12+(k.forage||0)*.02+(k.hunt||0)*.02+(D.tag==='textiles'?.18:0);
 return {hp:hp|0,spd:+spd.toFixed(3),str:+str.toFixed(3),stl:+stl.toFixed(3)};}
function lifeDefaultLook(){const b=BODIES[0];return {model:b.m,scale:b.sc,skin:SKINS[1],hair:HAIRS[1],cloth:PALETTES[0].c,acc:'none',accC:PALETTES[0].c};}
function lifeNewState(d,look,name,stats){const D=DISTRICTS[d-1];const sur=name.split(' ').slice(1).join(' ')||pick(SURNAMES);
 const fam=[{id:'par',name:(Math.random()<.5?'Mara':'Edden')+' '+sur,rel:'parent',age:41,hunger:78,hp:90,maxhp:90},
  {id:'sib',name:(Math.random()<.5?'Pip':'Tansy')+' '+sur,rel:'younger sibling',age:12,hunger:82,hp:80,maxhp:80,entries:1}];
 if(Math.random()<.6)fam.push({id:'kin',name:(Math.random()<.5?'Reed':'Nessa')+' '+sur,rel:Math.random()<.5?'grandparent':'aunt',age:63,hunger:70,hp:70,maxhp:70});
 return {v:1,d,name,look,stats,skills:{work:0,hunt:0,forage:0,craft:0,combat:0},day:1,age:16,tokens:D.tokens,food:D.food,grain:D.tag==='grain'?2:0,tesserae:0,entries:1,actions:LIFE_ACTIONS,family:fam,surname:sur,
  phase:'life',victor:0,favor:20,trainScore:0,style:{},tips:{},partner:null,dead:false,seed:(Math.random()*0xffffffff)|0};}
function hideLifeUI(){['lifeMenu','lifeDist','lifeCustom','lifeStory','lifeHud','lifeSheet','lifeTalk','lifeSkip'].forEach(id=>{const el=$(id);if(el)el.classList.add('hidden');});hideLifeSkip();
 const mount=$('lifePrevMount'),sel=$('select');if(mount&&pc.parentElement===mount&&sel)sel.insertBefore(pc,sel.children[1]||sel.firstChild);}
function lifeOpenScreen(id){homeActive=false;$('home').classList.add('hidden');['select','end','online','arena','lifeMenu','lifeDist','lifeCustom','lifeStory'].forEach(s=>{const el=$(s);if(el)el.classList.toggle('hidden',s!==id);});
 renderer.domElement.style.display='none';if(document.pointerLockElement)document.exitPointerLock();}
function openLifeMenu(){lifeTeardownWorld();hideGameUI();lifeOpenScreen('lifeMenu');
 const sv=lifePeek(),ok=sv&&sv.v===1&&!sv.dead;$('lifeContinue').classList.toggle('hidden',!ok);
 $('lifeSaveBlurb').textContent=ok?`${sv.name} · District ${sv.d} · Day ${sv.day}${sv.victor?' · Victor':''}${sv.phase&&sv.phase!=='life'?' · '+sv.phase:''}`:'No saved life yet.';}
function renderLifeDist(){const box=$('lifeDistList');box.innerHTML=DISTRICTS.map(D=>`<button type="button" class="lifeCard" data-d="${D.id}"><b>${D.ic} District ${D.id} — ${D.n}</b><p>${D.blurb}</p><div class="perk">Perk: ${D.perk}</div></button>`).join('');
 box.querySelectorAll('.lifeCard').forEach(b=>b.onclick=()=>{audio();lifePickDistrict(+b.dataset.d);});}
function lifePickDistrict(d){LIFE=lifeNewState(d,lifeDefaultLook(),pick(FIRST)+' '+pick(SURNAMES),{str:1,spd:1,sta:1,srv:1});LIFE._pts=LIFE_POINTS;openLifeCustom();}
function setLifePreview(){if(!LIFE||!MODELS[LIFE.look.model])return;if(pfig)ps.remove(pfig);pfig=makeFigure(lifeLook());ps.add(pfig);sleeveMat.color.setHex(LIFE.look.cloth||0x666);}
function openLifeCustom(){lifeOpenScreen('lifeCustom');const mount=$('lifePrevMount');if(mount&&pc.parentElement!==mount)mount.appendChild(pc);renderLifeCustom();setLifePreview();}
function renderLifeCustom(){const el=$('lifeForm');if(!el||!LIFE)return;const L=LIFE.look,st=LIFE.stats,pts=LIFE._pts??0;
 const bodies=BODIES.filter(b=>lifeGender==='all'||b.g===lifeGender||b.g==='n');
 el.innerHTML=`<label>Name</label><input id="lifeName" maxlength="18" value="${LIFE.name.replace(/"/g,'')}">
  <label>Body / clothes</label>
  <div class="lifeSw" style="margin-bottom:6px">${[['all','All'],['f','Feminine'],['m','Masculine']].map(([g,n])=>`<button type="button" data-g="${g}" style="width:auto;border-radius:8px;padding:6px 10px;background:${lifeGender===g?'#3a2c0e':'#0007'};color:#fff;border:2px solid ${lifeGender===g?'#f5b942':'#666'}">${n}</button>`).join('')}</div>
  <div class="lifeBodies">${bodies.map(b=>`<button type="button" class="${L.model===b.m?'sel':''}" data-model="${b.m}" data-sc="${b.sc}">${b.n}</button>`).join('')}</div>
  <label>Skin tone</label><div class="lifeSw">${SKINS.map(v=>`<button type="button" class="${L.skin===v?'sel':''}" data-k="skin" data-v="${v}" style="background:#${v.toString(16).padStart(6,'0')}"></button>`).join('')}</div>
  <label>Hair color</label><div class="lifeSw">${HAIRS.map(v=>`<button type="button" class="${L.hair===v?'sel':''}" data-k="hair" data-v="${v}" style="background:#${v.toString(16).padStart(6,'0')}"></button>`).join('')}</div>
  <label>Outfit color</label><div class="lifeSw">${PALETTES.map(p=>`<button type="button" class="${L.cloth===p.c?'sel':''}" data-k="cloth" data-v="${p.c}" style="background:#${p.c.toString(16).padStart(6,'0')}" title="${p.n}"></button>`).join('')}</div>
  <div id="lifePts">${pts} stat point${pts===1?'':'s'} left</div>
  <div class="lifeStats">${[['str','Strength'],['spd','Speed'],['sta','Stamina'],['srv','Survival']].map(([k,n])=>`<div class="lifeStat"><span>${n}</span><div class="bar"><i style="width:${(st[k]/LIFE_STAT_MAX)*100}%"></i></div>
   <span><button type="button" data-stat="${k}" data-dir="-1">−</button> ${st[k]} <button type="button" data-stat="${k}" data-dir="1">+</button></span></div>`).join('')}</div>
  <div style="font-size:12px;opacity:.75;margin-top:8px">District ${LIFE.d} — ${Dof().n}. ${Dof().perk}</div>`;
 const nm=$('lifeName');if(nm)nm.oninput=()=>{LIFE.name=nm.value.slice(0,18);};
 el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{lifeGender=b.dataset.g;renderLifeCustom();});
 el.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{LIFE.look.model=b.dataset.model;LIFE.look.scale=+b.dataset.sc;setLifePreview();renderLifeCustom();});
 el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{LIFE.look[b.dataset.k]=+b.dataset.v;setLifePreview();renderLifeCustom();});
 el.querySelectorAll('[data-stat]').forEach(b=>b.onclick=()=>{const k=b.dataset.stat,dir=+b.dataset.dir;if(dir>0&&(LIFE._pts|0)>0&&st[k]<LIFE_STAT_MAX){st[k]++;LIFE._pts--;}else if(dir<0&&st[k]>1){st[k]--;LIFE._pts++;}renderLifeCustom();});}
function lifeTeardownWorld(){if(lifeTrainG){scene.remove(lifeTrainG);lifeTrainG=null;}if(lifeHubG){scene.remove(lifeHubG);lifeHubG=null;}
 lifeScene=null;if(zoneMesh)zoneMesh.visible=true;closeLifeSheet();closeLifeTalk();if($('lifeHud'))$('lifeHud').classList.add('hidden');hideLifeSkip();}
function lifeSpotNear(e,maxD=2.8){if(!LIFE||!LIFE.spots)return null;let best=null,bd=maxD;for(const s of LIFE.spots){const d=Math.hypot(e.x-s.x,e.z-s.z);if(d<bd){bd=d;best=s;}}return best;}
function closeLifeSheet(){const el=$('lifeSheet');if(el)el.classList.add('hidden');}
function closeLifeTalk(){const el=$('lifeTalk');if(el)el.classList.add('hidden');}
function openSheet(title,html,acts){const el=$('lifeSheet');el.classList.remove('hidden');el.innerHTML=`<h3>${title}</h3>${html}<div class="acts"></div>`;
 const box=el.querySelector('.acts');for(const a of acts){const b=document.createElement('button');b.textContent=a.t;if(a.alt)b.className='alt';if(a.warn)b.className='warn';b.onclick=ev=>{ev.stopPropagation();a.fn();};box.appendChild(b);}
 if(document.pointerLockElement)document.exitPointerLock();}
function lifeOpenSpot0(s){const D=Dof(),S=LIFE;
 if(s.id==='home'){const fam=S.family.map(f=>`${f.name} (${f.rel}) — hunger ${Math.round(f.hunger)}, health ${Math.round(f.hp)}`).join('<br>');
  openSheet(S.victor?"Victor's house":'Home',`<p>${fam}</p><p>Food stores: ${S.food} · Grain: ${S.grain||0} · Tokens: ${S.tokens}</p><p>${S.actions} task${S.actions===1?'':'s'} left today.</p>`,[
   {t:'Feed the family (1 food each hungry person)',fn:()=>lifeDo('feed')},
   {t:'Rest until morning',fn:()=>lifeDo('sleep')},
   {t:'Just sit a while',alt:1,fn:()=>{announce(pick(['The kettle ticks. Someone laughs in the other room.','You mend a sleeve by the window.','A chair creaks. Nobody asks the question on the table.']));closeLifeSheet();}},
   {t:'Close',alt:1,fn:closeLifeSheet}]);return;}
 if(s.id==='market'){openSheet('Market square',`<p>Stalls of bread, salt, cloth scraps, and gossip. Tesserae grain is posted on a weathered board.</p><p>Tokens: ${S.tokens} · Food: ${S.food}</p>`,[
   {t:'Buy food (3 tokens)',fn:()=>lifeDo('buyfood')},
   {t:'Sell meat if you have it (2 tokens each)',fn:()=>lifeDo('sellmeat')},
   {t:S._tessDay===S.day?'Tesserae already taken today':'Take tesserae (extra grain, +1 reaping entry)',fn:()=>lifeDo('tess')},
   {t:'Close',alt:1,fn:closeLifeSheet}]);return;}
 if(s.id==='work'){openSheet(D.work,`<p>A shift at ${D.work}. Pay is ${D.pay} tokens, more if you know the work.</p><p>Tasks left: ${S.actions}</p>`,[
   {t:'Work a shift',fn:()=>lifeDo('work')},{t:'Close',alt:1,fn:closeLifeSheet}]);return;}
 if(s.id==='woods'||s.id==='fence'){openSheet('Past the fence',`<p>The trees lean in. Officially you should not be here. Unofficially, everyone is.</p><p>Tasks left: ${S.actions}</p>`,[
   {t:'Hunt',fn:()=>lifeDo('hunt')},{t:'Gather food and fiber',fn:()=>lifeDo('gather')},{t:'Cut wood',fn:()=>lifeDo('wood')},{t:'Close',alt:1,fn:closeLifeSheet}]);return;}
 if(s.id==='hall'){openSheet('Notice hall',`<p>Reaping day comes every ${LIFE_REAP_EVERY} days. Yours is day ${Math.ceil(S.day/LIFE_REAP_EVERY)*LIFE_REAP_EVERY}. You have ${S.entries} ${S.entries===1?'entry':'entries'}.</p>`,[
   {t:'Close',alt:1,fn:closeLifeSheet}]);}}
function lifeNeedAction(){if(LIFE.actions<=0){announce('You are spent for today. Rest at home.');return false;}return true;}
function lifeDo(a){if(!LIFE)return false;const D=Dof(),S=LIFE,e=player;
 if(a==='work'){if(!lifeNeedAction())return false;S.actions--;const pay=D.pay+((S.skills.work|0)>3?2:0)+(S.victor?4:0);S.tokens+=pay;lifeSkill('work',1);if(D.tag==='tech')lifeSkill('craft',1);if(D.tag==='arms')lifeSkill('combat',.5);say(e,`Worked ${D.work} · +${pay} tokens`);closeLifeSheet();lifeSave();lifePaintHud();return true;}
 if(a==='hunt'){if(!lifeNeedAction())return false;S.actions--;lifeSkill('hunt',1);const p=.35+(S.skills.hunt||0)*.05+(D.tag==='stock'?.2:0)+(S.stats.srv||1)*.04;if(Math.random()<p){const n=1+(D.tag==='stock'&&Math.random()<.5?1:0);S.food+=n;if(e)e.meat=Math.min(MEAT_MAX,(e.meat||0)+n);say(e,`Caught game · +${n} food`);}else say(e,'The woods were empty today.');closeLifeSheet();lifeSave();lifePaintHud();return true;}
 if(a==='gather'){if(!lifeNeedAction())return false;S.actions--;lifeSkill('forage',1);const n=1+(D.tag==='agri'?1:0)+((S.skills.forage|0)>3?1:0);S.food+=n;if(e){e.fiber=Math.min(FIBER_MAX,(e.fiber||0)+1+(D.tag==='textiles'?1:0));e.hunger=Math.min(100,e.hunger+8);}say(e,`Gathered berries and fiber · +${n} food`);closeLifeSheet();lifeSave();lifePaintHud();return true;}
 if(a==='wood'){if(!lifeNeedAction())return false;S.actions--;lifeSkill('work',.4);const n=2+(D.tag==='lumber'?2:0);if(e)e.wood=Math.min(woodMax(e),(e.wood||0)+n);say(e,`Cut wood (+${n} 🪵)`);closeLifeSheet();lifeSave();lifePaintHud();return true;}
 if(a==='buyfood'){if(S.tokens<3){announce('Not enough tokens.');return false;}S.tokens-=3;S.food++;say(e,'Bought a loaf and a jar.');lifeSave();lifePaintHud();lifeOpenSpot({id:'market'});return true;}
 if(a==='sellmeat'){if(!e||!(e.meat>0)){announce('No meat to sell.');return false;}e.meat--;S.tokens+=2;say(e,'Sold a parcel of meat · +2 tokens');lifeSave();lifePaintHud();lifeOpenSpot({id:'market'});return true;}
 if(a==='tess'){if(S._tessDay===S.day){announce('The clerk already marked you today.');return false;}S._tessDay=S.day;S.tesserae++;S.entries++;S.grain=(S.grain||0)+1;S.food++;say(e,`Tesserae taken. Grain in the sack. Your name is written again (${S.entries} entries).`);lifeSave();lifePaintHud();closeLifeSheet();return true;}
 if(a==='feed'){const need=S.family.filter(f=>f.hp>0&&!f.taken&&f.hunger<90);if(!need.length){announce('Everyone has eaten enough today.');return false;}let fed=0;for(const f of need){if(S.food<=0&&S.grain<=0)break;if(S.food>0)S.food--;else S.grain--;f.hunger=Math.min(100,f.hunger+55);f.hp=Math.min(f.maxhp,f.hp+8);fed++;}if(!fed){announce('The cupboard is empty.');return false;}say(e,`You fed ${fed} of your family.`);lifeSave();lifePaintHud();lifeOpenSpot({id:'home'});return true;}
 if(a==='sleep'){closeLifeSheet();lifeAdvanceDay();return true;}
 return false;}
function lifeAdvanceDay0(){const S=LIFE;S.day++;S.actions=LIFE_ACTIONS;if(S.victor){S.tokens+=6;S.food+=S.family.length;announce("A victor's stipend arrives with the morning cart.");}
 for(const f of S.family){if(f.hp<=0||f.taken)continue;f.hunger=Math.max(0,f.hunger-(S.victor?8:32));if(f.hunger<=0){f.hp=Math.max(0,f.hp-18);f.hunger=0;}else f.hp=Math.min(f.maxhp,f.hp+4);if(f.hp<=0)announce(`${f.name} is too weak to rise. The house is very quiet.`);}
 if(player){player.hunger=Math.min(100,player.hunger+20);player.thirst=Math.min(100,player.thirst+30);player.hp=Math.min(player.maxhp,player.hp+8);}
 lifeSave();lifePaintHud();
 if(S.day%LIFE_REAP_EVERY===0){lifeStartReaping();return;}
 announce(`Morning of day ${S.day}. The district wakes.`);}
function lifePaintHud0(){const el=$('lifeHud');if(!el||!LIFE)return;const S=LIFE;const weak=S.family.filter(f=>f.hp>0&&!f.taken&&(f.hunger<30||f.hp<40)).length;
 el.textContent=`Day ${S.day} · District ${S.d} · ${S.tokens} tokens · Food ${S.food} · ${S.actions} task${S.actions===1?'':'s'} · ${S.entries} reaping ${S.entries===1?'entry':'entries'}${weak?` · ${weak} family need care`:''}${S.victor?' · Victor':''}`;
 el.classList.remove('hidden');}
function placeSign(g,x,z,y,text){const c=document.createElement('canvas');c.width=256;c.height=64;const x2=c.getContext('2d');x2.fillStyle='rgba(20,16,10,.8)';x2.fillRect(0,0,256,64);x2.fillStyle='#f5e6b0';x2.font='bold 26px system-ui';x2.textAlign='center';x2.fillText(text,128,42);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,fog:true}));s.position.set(x,y,z);s.scale.set(2.4,.6,1);g.add(s);}
function addBox(g,x,y,z,w,h,d,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;}
function lifeHouse(g,x,z,col,roof,w=6,d=5,h=3.2){const wall=new THREE.MeshStandardMaterial({color:col,roughness:.9}),rf=new THREE.MeshStandardMaterial({color:roof,roughness:.85});
 addBox(g,x,h/2,z,w,h,d,wall);const r=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,1.4,4),rf);r.position.set(x,h+0.7,z);r.rotation.y=Math.PI/4;r.castShadow=true;g.add(r);
 addBox(g,x,1.1,z+d/2+.02,1.1,2.2,.12,new THREE.MeshStandardMaterial({color:0x3a2a18,roughness:.9}));
 obstacles.push({x,z,r:Math.max(w,d)*.55,b:1.6,climb:1,h:h+1.2});}
function openLifeStory(title,body,acts,opts={}){hideGameUI();if($('hint'))$('hint').textContent='';if($('msg'))$('msg').textContent='';if(!opts.keepWorld){running=false;renderer.domElement.style.display=opts.showWorld?'block':'none';}
 lifeOpenScreen('lifeStory');$('lifeStoryTitle').textContent=title;$('lifeStoryBody').innerHTML=body;
 const box=$('lifeStoryActs');box.innerHTML='';
 for(const a of (acts||[])){const b=document.createElement('button');b.textContent=a.t;if(a.alt)b.className='alt';b.onclick=()=>a.fn();box.appendChild(b);}
 if(opts.skip)showLifeSkip(opts.skip);else hideLifeSkip();}
function showLifeSkip(fn){const b=$('lifeSkip');if(!b)return;b.classList.remove('hidden');b.style.display='block';b.onclick=ev=>{ev.preventDefault();audio();fn();};}
function hideLifeSkip(){const b=$('lifeSkip');if(!b)return;b.classList.add('hidden');b.style.display='none';b.onclick=null;}
function startLifeTrain0(){audio();lifeTeardownWorld();lifeMode=true;lifeArena=false;lifeScene='train';gameMode='life';practice=false;homeActive=false;paused=false;
 if(!worldBuilt){rebuildArena(Dof().biome,LIFE.seed|0);syncArenaSky();}
 purgeCornucopias();if(zoneMesh)zoneMesh.visible=false;clearWorld();items.forEach(i=>scene.remove(i.m));items=[];
 STORM_START=1e9;survK=0;hazActive=false;time=40;stopAnthem();
 const car=new THREE.Group();car.name='lifeTrain';lifeTrainG=car;trainT=0;trainFloorY=42;
 const floorM=new THREE.MeshStandardMaterial({color:0x4a3020,roughness:.85}),wallM=new THREE.MeshStandardMaterial({color:0x3a2a28,roughness:.7}),cream=new THREE.MeshStandardMaterial({color:0xd8c8b0,roughness:.7}),glass=new THREE.MeshStandardMaterial({color:0x87b8d0,transparent:true,opacity:.22,roughness:.1,metalness:.2,side:THREE.DoubleSide});
 const L=14,W=3.2,Hgt=2.8,y0=trainFloorY;
 const fl=new THREE.Mesh(new THREE.BoxGeometry(L,0.12,W),floorM);fl.position.set(0,y0-0.06,0);car.add(fl);
 const cl=new THREE.Mesh(new THREE.BoxGeometry(L,0.08,W),cream);cl.position.set(0,y0+Hgt,0);car.add(cl);
 const wl=W/2,t=.12;
 for(const side of[-1,1]){
  for(const [cx,cw] of[[-5.5,3],[0,3],[5.5,3]]){const p=new THREE.Mesh(new THREE.BoxGeometry(cw,1.05,t),wallM);p.position.set(cx,y0+.52,side*wl);car.add(p);
   const p2=new THREE.Mesh(new THREE.BoxGeometry(cw,0.7,t),wallM);p2.position.set(cx,y0+Hgt-.35,side*wl);car.add(p2);
   const win=new THREE.Mesh(new THREE.PlaneGeometry(cw-.2,1.15),glass);win.position.set(cx,y0+1.45,side*(wl-0.02));win.rotation.y=side===1?0:Math.PI;car.add(win);}
  for(const cx of[-2.5,2.5]){const s=new THREE.Mesh(new THREE.BoxGeometry(.5,Hgt,t),wallM);s.position.set(cx,y0+Hgt/2,side*wl);car.add(s);}
 }
 for(const sx of[-1,1]){const e=new THREE.Mesh(new THREE.BoxGeometry(t,Hgt,W),wallM);e.position.set(sx*L/2,y0+Hgt/2,0);car.add(e);}
 for(const [x,z] of[[-4,-.85],[-4,.85],[0,-.85],[0,.85],[4,-.85],[4,.85]]){const b=new THREE.Mesh(new THREE.BoxGeometry(2.2,.4,.7),cream);b.position.set(x,y0+.2,z);car.add(b);const bk=new THREE.Mesh(new THREE.BoxGeometry(2.2,.7,.1),cream);bk.position.set(x,y0+.55,z+(z>0?.35:-.35));car.add(bk);}
 const lamp=new THREE.PointLight(0xffe0b0,1.1,12,1.4);lamp.position.set(0,y0+2.4,0);car.add(lamp);
 const sc=new THREE.Group();sc.name='trainScenery';car.userData.sc=sc;
 const hillM=new THREE.MeshStandardMaterial({color:0x4a6a38,roughness:.95}),trunk=new THREE.MeshStandardMaterial({color:0x5a3a20,roughness:.9}),leaf=new THREE.MeshStandardMaterial({color:0x2d5a30,roughness:.85});
 for(let i=0;i<28;i++){const z=-20+i*6,xSide=i%2===0?1:-1;const hill=new THREE.Mesh(new THREE.ConeGeometry(4+Math.random()*3,3+Math.random()*4,5),hillM);
  hill.position.set(xSide*(8+Math.random()*6),y0-1+Math.random(),z);sc.add(hill);
  const tr=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,2.2,5),trunk);tr.position.set(xSide*(6+Math.random()*4),y0+1.1,z+1.2);sc.add(tr);
  const lf=new THREE.Mesh(new THREE.SphereGeometry(.9,6,5),leaf);lf.position.copy(tr.position);lf.position.y+=1.4;sc.add(lf);}
 const groundStrip=new THREE.Mesh(new THREE.BoxGeometry(80,0.2,160),new THREE.MeshStandardMaterial({color:0x5a7a40,roughness:1}));groundStrip.position.set(0,y0-2.2,0);sc.add(groundStrip);
 car.add(sc);car.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(car);worldExtras.push(car);
 const st=lifeStats();player=makeEnt({name:LIFE.name,d:LIFE.d,hp:st.hp,spd:st.spd,str:st.str,stl:st.stl,look:lifeLook(),weapon:'fists',pers:'player'},true);
 ents.push(player);player.x=2.2;player.z=0;player.y=trainFloorY;player.dir=Math.PI;yaw=player.dir+Math.PI;pitch=0;camMode='third';
 const escort=makeEnt({name:LIFE_ESCORT.n,d:0,hp:100,spd:.6,str:.5,stl:.5,look:LIFE_ESCORT.look,weapon:'fists',pers:'hider'},false);
 escort.isLifeNpc=true;escort.lifeTalk='escort';escort.x=-4;escort.z=.85;escort.y=trainFloorY;escort.dir=Math.PI;if(escort.tag)escort.tag.visible=true;ents.push(escort);
 const Mn=Ment();const ml={model:pick(['Worker_Male','Viking_Male','Casual_Male','Witch','Cowboy_Female']),scale:1,skin:pick(SKINS),hair:pick(HAIRS.slice(0,4)),cloth:0x3a3a48,acc:'cape',accC:0x2a2a38};
 const mentor=makeEnt({name:Mn.n,d:LIFE.d,hp:110,spd:.7,str:1,stl:.6,look:ml,weapon:'fists',pers:'hider'},false);
 mentor.isLifeNpc=true;mentor.lifeTalk='mentor';mentor.x=0;mentor.z=-.85;mentor.y=trainFloorY;mentor.dir=0;if(mentor.tag)mentor.tag.visible=true;ents.push(mentor);
 const pr=LIFE.partner||{name:pick(FIRST)+' '+pick(SURNAMES)};LIFE.partner=pr;
 const plook={model:pick(['Casual_Male','Casual3_Female','Cowboy_Female','Soldier_Female','Ninja_Male']),scale:.98,skin:pick(SKINS),hair:pick(HAIRS),cloth:PALETTES[LIFE.d%PALETTES.length].c,acc:'none'};
 const part=makeEnt({name:pr.name,d:LIFE.d,hp:90,spd:.9,str:.9,stl:.5,look:plook,weapon:'fists',pers:'hider'},false);
 part.isLifeNpc=true;part.lifeTalk='partner';part.x=-4;part.z=-.85;part.y=trainFloorY;part.dir=0;if(part.tag)part.tag.visible=true;ents.push(part);
 hideLifeUI();showGameUI();['campBtn','aidBtn','allyBtn','invBtn'].forEach(id=>{if($(id))$(id).classList.add('hidden');});
 if($('lifeHud')){$('lifeHud').textContent=`Train to the city · District ${LIFE.d}`;$('lifeHud').classList.remove('hidden');}
 setCam();renderer.domElement.style.display='block';running=true;
 announce('The train leans into a long curve. Hills start to run.');
 showLifeSkip(()=>lifeFinishTrain());
 openTalkBox('The train',`<p>A narrow car, brass fittings, windows that will not open. ${LIFE_ESCORT.n} fusses with a timetable. ${Mn.n} — a past victor from your district — has already claimed a seat and a bottle. Across the aisle sits ${pr.name}, the other tribute from District ${LIFE.d}.</p><p>Walk the car and talk. Or skip ahead when you are ready.</p>`,[{t:'Look around',fn:closeLifeTalk}]);}
function stepTrain(dt){if(!lifeTrainG)return;trainT+=dt;const sc=lifeTrainG.userData.sc;if(sc){sc.position.x+=28*dt;if(sc.position.x>18)sc.position.x-=24;}
 lifeTrainG.rotation.z=Math.sin(trainT*1.6)*0.012;lifeTrainG.position.y=Math.sin(trainT*3.1)*0.03;}
function openTalkBox(title,html,acts){const el=$('lifeTalk');el.classList.remove('hidden');el.innerHTML=`<h3>${title}</h3>${html}<div class="acts"></div>`;
 const box=el.querySelector('.acts');for(const a of acts){const b=document.createElement('button');b.textContent=a.t;if(a.alt)b.className='alt';b.onclick=ev=>{ev.stopPropagation();a.fn();};box.appendChild(b);}
 if(document.pointerLockElement)document.exitPointerLock();}
function lifeOpenTalk0(npc){const kind=npc.lifeTalk,Mn=Ment(),pr=LIFE.partner;
 if(kind==='escort'){openTalkBox(LIFE_ESCORT.n,`<p>"Smile when the doors open, please. Not a large smile — a photographable one. I have a schedule, and the schedule has me."</p><p>She smooths a cuff that does not need smoothing. "There will be clothes, a ceremony, a private session, and then Gildan Pryce will ask you questions in front of the whole country. I will be nearby with water."</p>`,[
   {t:'"I\'ll try to keep up."',fn:()=>{LIFE.tips.escort=1;LIFE.favor=Math.min(100,(LIFE.favor||20)+2);announce('Calida looks relieved, which is new.');closeLifeTalk();}},
   {t:'"The country can wait a minute."',fn:()=>{LIFE.tips.escort=2;announce('She inhales as if the air itself were late.');closeLifeTalk();}},
   {t:'Step back',alt:1,fn:closeLifeTalk}]);return;}
 if(kind==='mentor'){if(LIFE.tips.mentor){openTalkBox(Mn.n,`<p>"I already said the useful part. The rest is just an old person talking."</p><p>${Mn.line}</p>`,[{t:'Sit with that',fn:closeLifeTalk}]);return;}
  openTalkBox(Mn.n,`<p>${Mn.n} does not look like the posters. There is a nick in one brow and a habit of watching the windows, not you.</p><p>"${Mn.line}"</p><p>"I get one good piece of advice. You pick which kind you want to carry off this train."</p>`,[
   {t:'Ask how to stay alive the first day',fn:()=>lifeMentorTip('survive')},
   {t:'Ask how to be noticed by sponsors',fn:()=>lifeMentorTip('sponsor')},
   {t:'Ask what to show the Gamemakers',fn:()=>lifeMentorTip('train')},
   {t:'Later',alt:1,fn:closeLifeTalk}]);return;}
 if(kind==='partner'){const cocky=pr&&pr.career;openTalkBox(pr.name,cocky?`<p>${pr.name} stretches like the seat is already too small. "Try not to trip on the way in. I would rather not share a chariot with a rumor."</p>`:`<p>${pr.name} keeps their bag in their lap and their eyes on the trees. "I keep thinking if I memorize the hills they will still be there later."</p>`,[
   {t:cocky?'"We can stay out of each other\'s way."':'"We could watch each other\'s backs."',fn:()=>{LIFE.tips.partner=cocky?'space':'ally';LIFE.favor=Math.min(100,(LIFE.favor||20)+(cocky?2:5));announce(cocky?'They shrug, which is almost a truce.':'They nod, once, like a promise they can afford.');closeLifeTalk();}},
   {t:'"Good luck. I mean it."',fn:()=>{LIFE.tips.partner='kind';LIFE.favor=Math.min(100,(LIFE.favor||20)+3);closeLifeTalk();}},
   {t:'Step back',alt:1,fn:closeLifeTalk}]);return;}
 if(npc.isLifeNpc){openTalkBox(npc.name,`<p>${npc.name} looks at you and finds a smile that almost holds.</p>`,[{t:'Squeeze their hand',fn:closeLifeTalk}]);}}
function lifeMentorTip(k){LIFE.tips.mentor=k;if(k==='survive'){lifeSkill('forage',1);LIFE.stats.srv=Math.min(LIFE_STAT_MAX,LIFE.stats.srv+1);announce(Ment().n+': "Edges, water, a weapon you can run with. The middle of the field is a rumor that kills."');}
 else if(k==='sponsor'){LIFE.favor=Math.min(100,(LIFE.favor||20)+12);announce(Ment().n+': "Speak like a person, not a poster. They send help to people they remember."');}
 else{LIFE.tips.trainBoost=2;LIFE.favor=Math.min(100,(LIFE.favor||20)+4);announce(Ment().n+': "One clean trick. Do it well. Sit down. Let them lean forward."');}
 closeLifeTalk();lifeSave();}
function lifeFinishTrain(){closeLifeTalk();hideLifeSkip();LIFE.phase='style';lifeSave();lifeStartStyle();}
function lifeStartStyle(){lifeTeardownWorld();LIFE.phase='style';
 openLifeStory('Prep rooms',`<div class="who">${LIFE_STYLE.n}, stylist</div>
  <p>A quiet room, too many mirrors, and a person who looks at you the way a tailor looks at a seam — interested, not hungry.</p>
  <p>"I am Oren Vale. I will not make you into a firework. I will make them see a person they cannot immediately file away. You get a say."</p>
  <p>Nilo, Tess, and Marq hover with pots of color and a coat on a stand.</p>`,[
  {t:'Ask for a bold color — let them stare',fn:()=>lifeStylePick('bold')},
  {t:'Keep it simple and sharp',fn:()=>lifeStylePick('sharp')},
  {t:'Wear your district plainly, with pride',fn:()=>lifeStylePick('home')}],
  {skip:()=>lifeStylePick('sharp')});}
function lifeStylePick(k){const pal=k==='bold'?0xc0392b:k==='home'?(PALETTES[(LIFE.d-1)%PALETTES.length].c):0x2a2a3a;
 LIFE.style={kind:k,cloth:pal,hair:k==='bold'?0xc9a227:LIFE.look.hair};LIFE.look.cloth=pal;if(k==='bold')LIFE.look.hair=0xc9a227;
 LIFE.favor=Math.min(100,(LIFE.favor||20)+(k==='bold'?8:k==='home'?6:5));lifeSave();lifeStartChariot();}
function lifeStartChariot(){LIFE.phase='chariot';
 const note=LIFE.style.kind==='bold'?'The coat throws light like a warning.':LIFE.style.kind==='home'?'Someone in the crowd recognizes the cloth and shouts your district.':'The cut is clean. Cameras find you anyway.';
 openLifeStory('Opening ceremony',`<div class="who">The city, at night, too bright</div>
  <p>A chariot lane lined with faces. ${LIFE.partner.name} stands beside you, knuckles white on the rail. ${LIFE_ESCORT.n} mouths a reminder from a step below.</p>
  <p>${note}</p>
  <p>The street is a river of noise. You have a few seconds to decide how you stand in it.</p>`,[
  {t:'Wave, slow and even',fn:()=>lifeChariot('wave')},
  {t:'Stand still and look back at them',fn:()=>lifeChariot('still')},
  {t:'Share the rail with your district partner',fn:()=>lifeChariot('share')}],
  {skip:()=>lifeChariot('wave')});}
function lifeChariot(k){LIFE.tips.chariot=k;LIFE.favor=Math.min(100,(LIFE.favor||20)+(k==='share'?7:k==='still'?5:6));lifeSave();lifeStartTrainingCenter();}
function lifeStartTraining(){LIFE.phase='training';LIFE._mini=[];LIFE._miniI=0;
 openLifeStory('Private session',`<div class="who">${LIFE_GAME.n}, Head Gamemaker</div>
  <p>A bare gallery. A few figures in dark clothes sit behind a rail, not leaning. ${LIFE_GAME.n} has a pencil he does not use.</p>
  <p>"This is not a performance for the street. Show us something true about what you can do. You will get a mark from one to twelve. Do not explain. Begin."</p>
  <p>Tap or click when the marker is in the bright band. Three tries. Space works on a keyboard.</p>
  <div id="lifeMini"><div class="track"><div class="ok" style="left:58%;width:16%"></div><div class="mark" id="lifeMark" style="left:0%"></div></div><div class="score" id="lifeMiniScore">Ready</div></div>`,[
  {t:'Start the demonstration',fn:lifeMiniStart}],
  {skip:()=>lifeFinishTraining(null)});}
let lifeMiniRaf=0,lifeMiniRun=false;
function lifeMiniStart(){if(lifeMiniRun)return;lifeMiniRun=true;const mark=$('lifeMark'),score=$('lifeMiniScore');if(!mark){lifeFinishTraining(null);return;}
 let t0=performance.now(),hit=false;const band=[58,74];
 const onHit=()=>{if(hit||!lifeMiniRun)return;hit=true;const x=parseFloat(mark.style.left)||0;const good=x>=band[0]&&x<=band[1];const near=Math.min(Math.abs(x-band[0]),Math.abs(x-66),Math.abs(x-band[1]));
  const pts=good?3:near<12?2:0;LIFE._mini.push(pts);if(score)score.textContent=pts===3?'Clean.':pts===2?'Acceptable.':'Voss does not look up.';lifeMiniRun=false;cancelAnimationFrame(lifeMiniRaf);window.removeEventListener('keydown',kd);
  if(LIFE._mini.length>=3)setTimeout(()=>lifeFinishTraining(LIFE._mini),500);else setTimeout(()=>{lifeMiniRun=false;lifeMiniStart();},550);};
 const kd=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();onHit();}};
 window.addEventListener('keydown',kd);mark.parentElement.onclick=onHit;
 const tick=now=>{if(!lifeMiniRun)return;const p=((now-t0)/1300)%2;const x=p<1?p*100:(2-p)*100;mark.style.left=x+'%';lifeMiniRaf=requestAnimationFrame(tick);};
 lifeMiniRaf=requestAnimationFrame(tick);}
function lifeFinishTraining(tries){lifeMiniRun=false;cancelAnimationFrame(lifeMiniRaf);hideLifeSkip();
 const sk=(LIFE.skills.combat||0)+(LIFE.skills.work||0)+(LIFE.stats.str||1)+(LIFE.tips.trainBoost||0)+(typeof trainSum==='function'?trainSum()*1.4:0);
 let raw;if(!tries){raw=Math.max(3,Math.min(10,4+Math.round(sk/3)));}else{const avg=tries.reduce((a,b)=>a+b,0)/3;raw=Math.max(1,Math.min(12,Math.round(3+avg*2+sk*.35)));}
 LIFE.trainScore=raw;LIFE.favor=Math.min(100,(LIFE.favor||20)+raw*2);lifeSave();
 openLifeStory('The mark',`<div class="who">${LIFE_GAME.n}</div><p>He writes a single number and turns the slate.</p><p style="font-size:28px;text-align:center;color:#f5b942;margin:12px 0">${raw}</p><p>${raw>=10?'A small stir behind the rail. Someone puts a cup down too carefully.':raw>=6?'He nods once, as if a column has added up.':'He looks already late for something else.'}</p>`,[
  {t:'Continue to the interview',fn:lifeStartInterview}]);}
function lifeStartInterview(){LIFE.phase='interview';LIFE._interview=[];lifeShowQuestion(0);}
const LIFE_QS=[
 {who:'Gildan Pryce',ask:'The lights are warmer than any sun you have known. Gildan Pryce — sequins to the wrist, hair like a painted comet — leans in as if you were a secret.<br><br>"Darling. District {d}. Tell the country the first true thing they should know about you."',
  opts:[{t:'"I want my family to eat in the winter."',f:6,k:'honest'},{t:'"I intend to come home."',f:8,k:'bold'},{t:'"I am better than I look on a sofa."',f:7,k:'wit'}]},
 {who:'Gildan Pryce',ask:'He laughs, a bright practiced bell, and the audience follows half a second later.<br><br>"And if the Games are a kind of terrible theater — what role have you come dressed to play?"',
  opts:[{t:'"I did not come to play."',f:5,k:'stern'},{t:'"Someone who is still standing at the end."',f:8,k:'bold'},{t:'"Whoever keeps the people in the cheap seats guessing."',f:9,k:'wit'}]},
 {who:'Gildan Pryce',ask:'A softer look, almost private, though nothing here is private.<br><br>"Last one, and then I will let you breathe. Who are you doing this for?"',
  opts:[{t:'Name your family, plainly',f:9,k:'home'},{t:'"For everyone who thinks our district is already finished."',f:8,k:'pride'},{t:'"For myself. I will not apologize for that."',f:6,k:'self'}]}
];
function lifeShowQuestion(i){const q=LIFE_QS[i];if(!q){lifeFinishInterview();return;}
 openLifeStory('Night interview',`<div class="who">${q.who}</div><p>${q.ask.replace('{d}',LIFE.d)}</p>`,
  q.opts.map(o=>({t:o.t,fn:()=>{LIFE._interview=LIFE._interview||[];LIFE._interview.push(o.k);LIFE.favor=Math.min(100,(LIFE.favor||20)+o.f);lifeShowQuestion(i+1);}})),
  {skip:()=>lifeFinishInterview()});}
function lifeFinishInterview(){hideLifeSkip();LIFE.phase='arena';lifeSave();
 openLifeStory('Tomorrow',`<p>Gildan catches your hand for the cameras and lets it go the instant the light shifts. ${Ment().n} is already at the edge of the set with a coat over one arm.</p>
  <p>"Sleep if you can," the old victor says. "Tomorrow they put you in a field and call it fair."</p>
  <p>Training mark: <b>${LIFE.trainScore||'—'}</b> · Sponsor interest: <b>${Math.round(LIFE.favor)}</b></p>`,[
  {t:'Enter the arena',fn:()=>startLifeArena()}],{skip:()=>startLifeArena()});}
function startLifeArena(){hideLifeSkip();hideLifeUI();lifeTeardownWorld();lifeMode=false;lifeArena=true;LIFE.phase='arena';lifeSave();
 const st=lifeStats();const D=Dof();let weapon='fists';if(D.tag==='lumber')weapon='axe';else if(D.tag==='fish')weapon='trident';else if(D.tag==='luxury')weapon='sword';else if(D.tag==='arms')weapon='mace';
 startGame({life:{name:LIFE.name,d:LIFE.d,hp:st.hp,spd:st.spd,str:st.str,stl:st.stl,look:lifeLook(),weapon,favor:LIFE.favor,trainScore:LIFE.trainScore,tag:D.tag,tips:LIFE.tips||{},trainRes:LIFE.trainRes||{}}});}
function applyLifeStart(P,L){if(!P||!L)return;P.favor=Math.max(0,Math.min(100,L.favor||20));P.lifeTag=L.tag;P.craftDisc=L.tag==='tech'?0.25:0;
 if(L.tag==='power')P.climbStam=100;if(L.tag==='fish')P.rod=1;if(L.tag==='luxury'){P.armor=Math.max(P.armor||0,.15);P.meds=(P.meds||0)+1;P.food=(P.food||0)+1;}
 if(L.tag==='mine'){P.scrap=Math.min(8,(P.scrap||0)+2);P.charcoal=(P.charcoal||0)+1;}if(L.tag==='textiles')P.cloth=Math.min(CLOTH_MAX,(P.cloth||0)+2);
 if(L.tag==='agri'||L.tag==='grain')P.hunger=100;if(L.tag==='lumber')P.wood=Math.min(woodMax(P),(P.wood||0)+4);
 if(L.weapon&&WEAPONS[L.weapon]){P.weapon=L.weapon;P.ammo=(WEAPONS[L.weapon].ammoN)||0;if(P.isPlayer)setWeaponModel();}if(typeof trainArenaApply==='function')trainArenaApply(P,L);}
function lifeFinishGames(win,by){running=false;if(document.pointerLockElement)document.exitPointerLock();hideGameUI();lifeArena=false;lifeMode=false;
 const mins=Math.floor(time/60),secs=Math.floor(time%60);const place=win?1:(alive().filter(e=>e!==player).length+1);
 LIFE.daysLived=LIFE.day;LIFE.placement=place;LIFE.kills=player?player.kills:0;LIFE.arenaTime=`${mins}m ${secs}s`;
 const fam=LIFE.family.map(f=>f.hp<=0||f.taken?`${f.name} — gone`:`${f.name} (${f.rel}) is ${f.hunger<30?'hungry':'waiting'}`).join('<br>');
 if(win){LIFE.victor=1;LIFE.phase='victor';LIFE.dead=false;LIFE.food+=8;LIFE.tokens+=20;LIFE.family.forEach(f=>{if(f.hp>0&&!f.taken){f.hunger=100;f.hp=f.maxhp;}});lifeSave();
  openLifeStory('Victor',`<p>${LIFE.name} of District ${LIFE.d} walks out of the arena. The noise is a physical thing.</p>
   <p>A house is already being painted at the end of a quiet street. Your family will eat. The Games will not take your name out of a bowl again.</p>
   <p>Survived ${LIFE.arenaTime} · ${LIFE.kills} defeated · Training ${LIFE.trainScore||'—'}</p><p>${fam}</p>`,[
   {t:'Begin the Victory Tour',fn:()=>lifeStartTour()},
   {t:'Home screen',alt:1,fn:()=>{lifeSave();openLifeMenu();}}]);}
 else{LIFE.dead=true;LIFE.phase='dead';try{localStorage.setItem(LIFE_KEY,JSON.stringify(LIFE));}catch(e){}
  const killed=by?(by.name||by):'the arena';
  openLifeStory('The Games are over',`<p>${LIFE.name} of District ${LIFE.d} does not come home.</p>
   <p>Placed #${place} of 24 · ${LIFE.arenaTime} · ${LIFE.kills} defeated${by?` · felled by ${killed}`:''}</p>
   <p>Days lived in the district: ${LIFE.daysLived}. Tesserae taken: ${LIFE.tesserae||0}.</p><p>${fam}</p>`,[
   {t:'New Life',fn:()=>{lifeClearSave();LIFE=null;openLifeMenu();}},
   {t:'Home screen',alt:1,fn:()=>{openLifeMenu();}}]);}}
$('mLife').onclick=()=>{audio();openLifeMenu();};
$('lifeMenuBack').onclick=()=>showHome();
$('lifeContinue').onclick=()=>{audio();const sv=lifePeek();if(!sv||sv.dead)return openLifeMenu();LIFE=sv;lifeResume();};
$('lifeNew').onclick=()=>{audio();if(lifeHasSave()&&!confirm('Start a new life? The saved one will be replaced.'))return;lifeClearSave();lifeOpenScreen('lifeDist');renderLifeDist();};
$('lifeDistBack').onclick=()=>openLifeMenu();
$('lifeCustomBack').onclick=()=>{lifeOpenScreen('lifeDist');renderLifeDist();};
$('lifeBegin').onclick=()=>{audio();if(!LIFE)return;LIFE.name=(($('lifeName')&&$('lifeName').value)||LIFE.name||'Tribute').trim().slice(0,18)||(pick(FIRST)+' '+pick(SURNAMES));const sur=(LIFE.name.split(' ').slice(1).join(' ')||LIFE.surname||pick(SURNAMES));LIFE.surname=sur;for(const f of LIFE.family){const first=f.name.split(' ')[0];f.name=first+' '+sur;}LIFE.phase='life';LIFE.day=1;lifeSave();startLifeHub({welcome:`First morning in District ${LIFE.d}. Your family is waiting at home.`});};
function lifeResume(){const p=LIFE.phase||'life';
 if(p==='dead'){openLifeMenu();return;}
 if(p==='train')return startLifeTrain();
 if(p==='style')return lifeStartStyle();
 if(p==='chariot')return lifeStartChariot();
 if(p==='training')return lifeStartTraining();
 if(p==='trainingCenter')return lifeStartTrainingCenter();
 if(p==='interview')return lifeStartInterview();
 if(p==='arena')return openLifeStory('The arena is waiting',`<p>You were about to step in. The field is still there.</p>`,[{t:'Enter the arena',fn:startLifeArena},{t:'Back',alt:1,fn:openLifeMenu}]);
 if(p==='reaped')return lifeStartReaping();
 if(p==='tour'){if(LIFE.tour&&!LIFE.tour.done)return startLifeTrain('tour');return lifeStartTour();}
 if(p==='victor')return lifeStartTour();
 if(p==='mentorReap'||p==='mentorTrain'||p==='mentorGames'){if(LIFE.mentor){if(p==='mentorGames')return mentorStart();return startLifeTrain('mentor');}}
 startLifeHub({welcome:`District ${LIFE.d} · Day ${LIFE.day}. The kettle is on.`});}
function lifeDebugState(){return LIFE?{name:LIFE.name,d:LIFE.d,day:LIFE.day,tokens:LIFE.tokens,food:LIFE.food,entries:LIFE.entries,tesserae:LIFE.tesserae,actions:LIFE.actions,phase:LIFE.phase,favor:LIFE.favor,trainScore:LIFE.trainScore,victor:LIFE.victor,dead:LIFE.dead,tips:LIFE.tips,skills:LIFE.skills,stats:LIFE.stats,look:LIFE.look,family:LIFE.family.map(f=>({name:f.name,rel:f.rel,hunger:f.hunger,hp:f.hp,taken:!!f.taken})),scene:lifeScene,mode:lifeMode,arena:!!lifeArena,partner:LIFE.partner}:null;}



Object.assign(window.__game,{
 lifeState:()=>lifeDebugState(),
 lifeOpenMenu:()=>openLifeMenu(),
 lifeNewAt:(d)=>{lifeClearSave();LIFE=lifeNewState(d,lifeDefaultLook(),'Remy Veld',{str:2,spd:2,sta:2,srv:2});LIFE._pts=0;LIFE.name='Remy Veld';LIFE.look.model='Casual_Male';lifeSave();return lifeDebugState();},
 lifeBeginHub:(msg)=>startLifeHub({welcome:msg||undefined}),
 lifeDo:(a)=>lifeDo(a),
 lifeAdvanceDay:()=>lifeAdvanceDay(),
 lifeForceReap:(who)=>{if(!LIFE)return;LIFE._forceReap=who||'me';lifeStartReaping();return lifeDebugState();},
 lifeStartTrain:()=>startLifeTrain(),
 lifeTalkKind:(k)=>{const n=ents.find(e=>e.lifeTalk===k);if(n){lifeOpenTalk(n);return n.name;}return null;},
 lifeMentor:(k)=>{lifeMentorTip(k);return LIFE&&LIFE.tips;},
 lifeSkip:()=>{const b=$('lifeSkip');if(b&&b.style.display!=='none'&&b.onclick){b.onclick({preventDefault(){}});return true;}return false;},
 lifeStyle:(k)=>lifeStylePick(k),
 lifeChariot:(k)=>lifeChariot(k),
 lifeFinishTrain:()=>lifeFinishTrain(),
 lifeStartStyle:()=>lifeStartStyle(),
 lifeStartChariot:()=>lifeStartChariot(),
 lifeStartTraining:()=>lifeStartTraining(),
 lifeFinishTraining:(t)=>lifeFinishTraining(t||[3,3,2]),
 lifeStartInterview:()=>lifeStartInterview(),
 lifeAnswer:(i)=>{const q=LIFE_QS[LIFE._interview?LIFE._interview.length:0];if(!q){lifeFinishInterview();return 'done';}const o=q.opts[i]||q.opts[0];LIFE._interview=LIFE._interview||[];LIFE._interview.push(o.k);LIFE.favor=Math.min(100,(LIFE.favor||20)+o.f);if((LIFE._interview.length)>=3)lifeFinishInterview();else lifeShowQuestion(LIFE._interview.length);return lifeDebugState();},
 lifeStartArena:()=>startLifeArena(),
 lifeForceWin:()=>{if(!LIFE)return;lifeArena=true;lifeFinishGames(true);return lifeDebugState();},
 lifeForceLose:()=>{if(!LIFE)return;lifeArena=true;lifeFinishGames(false,'the field');return lifeDebugState();},
 lifeStory:()=>({title:$('lifeStoryTitle')&&$('lifeStoryTitle').textContent,body:($('lifeStoryBody')&&$('lifeStoryBody').innerText||'').slice(0,400),hidden:$('lifeStory').classList.contains('hidden'),acts:[...document.querySelectorAll('#lifeStoryActs button')].map(b=>b.textContent),skipOn:$('lifeSkip')&&$('lifeSkip').style.display!=='none'&&!$('lifeSkip').classList.contains('hidden')}),
 lifeHud:()=>$('lifeHud')&&$('lifeHud').textContent,
 lifeHomeBtn:()=>$('mSolo')&&$('mSolo').innerText,
 lifeScreens:()=>['home','select','lifeMenu','lifeDist','lifeCustom','lifeStory','lifeSheet','lifeTalk'].map(id=>{const el=$(id);return [id,el&&!el.classList.contains('hidden')];})
});

// ================= v2 stage 1: spectating, volunteering, no sponsors outside the arena =================
let specMode=null,specSpeed=1,specReplayT=0,specUIBuilt=false,specPaintT=0;
const SPEC_CAMS=['auto','follow','drama','top','free'];
const SPEC_CAM_N={auto:'AUTO DIRECTOR',follow:'FOLLOW CAM',drama:'CLOSE-UP',top:'OVERHEAD',free:'FREE CAM',replay:'REPLAY'};
function sponsorHud(){const f=$('favor');const show=running&&!specMode&&!(lifeMode&&!lifeArena)&&lifeScene!=='train'&&lifeScene!=='training';
 if(f&&f.parentElement){f.parentElement.style.display=show?'':'none';const lab=f.parentElement.previousElementSibling;if(lab&&lab.classList.contains('hudLabel'))lab.style.display=show?'':'none';}
 const ab=$('aidBtn');if(ab&&!show){ab.classList.add('hidden');}}
function specStart(kind,o={}){specCleanup();closeLifeSheet&&closeLifeSheet();closeLifeTalk&&closeLifeTalk();hideLifeUI();lifeTeardownWorld();lifeMode=false;lifeArena=false;lifeScene=null;
 specMode={kind,cam:'auto',target:null,rating:kind==='gm'?50:0,money:o.money||0,kills:[],hl:[],cd:{},t:0,real:0,done:false,endT:0,homeD:o.homeD||0,names:o.names||null,mentees:o.mentees||null,gm:o.gm||null,onEnd:o.onEnd||null,
  free:{x:0,y:38,z:70,yaw:0,pitch:-.55},autoT:0,lastHit:null,lastKill:null,pos:new THREE.Vector3(0,40,60),look:new THREE.Vector3(),fx:[],tipT:0,quietT:0,count:o.count||24,listOpen:false,palOpen:false};
 specSpeed=1;specReplayT=0;
 const b=o.biome||(ARENAS[Math.floor(Math.random()*ARENAS.length)].id);
 startGame({spectate:true,biome:b,seed:o.seed!=null?o.seed:(Math.random()*0xffffffff)|0,gm:o.gm||null});}
function specBegin(opts){const S=specMode;if(!S)return;hideGameUI();camMode='third';fpArms.visible=false;
 for(const e of ents){if(e.tag&&!e.isPlayer)e.tag.visible=true;}
 specBuildUI();$('specUI').classList.remove('hidden');renderer.domElement.style.display='block';running=true;paused=false;
 const home=specAlive().filter(e=>e.homeTrib);specSetTarget(home[0]||specAlive()[0]);
 announce(S.kind==='gm'?'You are the Head Gamemaker. Make it a show.':S.kind==='mentor'?'You watch from the mentors’ lounge. Your sponsors are listening.':`${arena.tag} ${arena.name} · The Games begin.`);
 specPaint(true);}
function v2AfterSpawn(opts){if(opts&&opts.life&&typeof trainAfterSpawn==='function'){trainAfterSpawn(opts);return;}if(!opts||!opts.spectate||!specMode)return;const S=specMode;
 if(typeof gmAfterSpawn==='function')gmAfterSpawn(opts);
 if(S.homeD){const mine=ents.filter(e=>!e.isPlayer&&e.d===S.homeD);mine.forEach((e,i)=>{e.homeTrib=1;const nm=S.names&&S.names[i];if(nm){e.name=nm.name||nm;refreshTag(e);}if(S.mentees&&S.mentees[i]){e.mentee=S.mentees[i];if(typeof menteeApply==='function')menteeApply(e,S.mentees[i]);}});}}
function specCleanup(){if(!specMode&&!specUIBuilt)return;specMode=null;specSpeed=1;specReplayT=0;const u=$('specUI');if(u)u.classList.add('hidden');const e=$('specEnd');if(e)e.classList.add('hidden');}
function specAlive(){return ents.filter(e=>e.alive&&!e.ghost&&!e.isDummy);}
function specSetTarget(e){const S=specMode;if(!S||!e)return;if(S.target&&S.target.tag)S.target.tag.visible=true;S.target=e;S.autoT=0;specPaint(true);}
function specPick(dir){const S=specMode;if(!S)return;const L=specOrder();if(!L.length)return;let i=L.indexOf(S.target);i=(i+dir+L.length)%L.length;specSetTarget(L[i]);if(S.cam==='auto'||S.cam==='free'||S.cam==='replay')S.cam='follow';specPaint(true);}
function specOrder(){return specAlive().sort((a,b)=>(b.homeTrib?1:0)-(a.homeTrib?1:0)||(a.d-b.d));}
function specHot(){let best=null,bs=-1;const al=specAlive();for(const e of al){let s=(e.homeTrib?3:0)+(e.mentee?4:0);for(const o of al){if(o===e)continue;const d=Math.hypot(o.x-e.x,o.z-e.z);if(d<10)s+=(10-d)*.6;}if(e.target&&e.target.alive)s+=4;if(e.hp<e.maxhp*.4)s+=2;if(s>bs){bs=s;best=e;}}return best;}
function specOnHit(a,b,dmg){const S=specMode;if(!S)return;S.lastHit={x:b.x,z:b.z,t:time,a,b};S.quietT=0;if(S.kind==='gm')S.rating=Math.min(100,S.rating+.5);}
function specOnKill(e,by,fallen){const S=specMode;if(!S)return;const byN=by&&by.name?by.name:(typeof by==='string'?by:'the arena');
 S.kills.push({t:time,name:e.name,d:e.d,by:byN,home:!!e.homeTrib});S.lastKill={x:e.x,z:e.z,t:time,victim:e,by:by&&by.x!=null?by:null};S.quietT=0;
 S.hl.push(`${fmtT(time)} — ${e.name} (D${e.d}) fell to ${byN}`);if(S.kind==='gm')S.rating=Math.min(100,S.rating+9);
 if(e.homeTrib)announce(`💀 ${e.name} of District ${e.d} has fallen.`);
 if(S.target===e){S.switchT=2.5;}specPaint(true);}
function fmtT(t){return `${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;}
function specFinishSoon(w){const S=specMode;if(!S||S.done)return;S.done=true;S.winner=w||null;S.endT=3.2;if(w){specSetTarget(w);S.cam='drama';announce(`🏆 ${w.name} of District ${w.d} is the victor!`);}}
function specSimWinner(){const al=specAlive();if(!al.length)return null;let tot=0;const w=al.map(e=>{const s=Math.max(5,e.hp)*(e.str||1)*(1+(e.kills||0)*.3)*(e.pers==='career'?1.35:1)*(e.mentee?1+(e.menteeBoost||0):1);tot+=s;return s;});let r=Math.random()*tot;for(let i=0;i<al.length;i++){r-=w[i];if(r<=0)return al[i];}return al[0];}
function specLeave(){const S=specMode;if(!S)return;if(!S.done){const w=specSimWinner();for(const e of specAlive()){if(e!==w){S.kills.push({t:time,name:e.name,d:e.d,by:'(simulated)',home:!!e.homeTrib,sim:1});e.alive=false;}}S.winner=w;S.simulated=true;S.done=true;}specFinish();}
function specResult(){const S=specMode;const w=S.winner;const homeT=ents.filter(e=>e.homeTrib).map(e=>({name:e.name,d:e.d,won:e===w,kills:e.kills||0,alive:e.alive&&e===w,mentee:!!e.mentee}));
 return {winner:w?{name:w.name,d:w.d,kills:w.kills||0,home:!!w.homeTrib,mentee:!!w.mentee}:null,home:homeT,kills:S.kills.slice(),hl:S.hl.slice(-8),rating:Math.round(S.rating),simulated:!!S.simulated,time:fmtT(time),kind:S.kind,money:S.money};}
function specFinish(){const S=specMode;if(!S)return;const res=specResult();const cb=S.onEnd;running=false;specCleanup();
 if(cb){cb(res);return;}specShowEnd(res);}
function specShowEnd(res){specBuildUI();const el=$('specEnd');el.classList.remove('hidden');
 const w=res.winner;el.innerHTML=`<h2>${res.kind==='gm'?'Broadcast complete':'The Games are over'}</h2><p class="big">${w?`🏆 ${w.name} · District ${w.d} · ${w.kills} KO`:'No victor'}</p>
 ${res.kind==='gm'?`<p>Capitol ratings: <b>${res.rating}</b> — ${res.rating>=80?'a season they will rerun for years':res.rating>=55?'solid numbers, a few raised glasses':res.rating>=30?'polite applause from the box seats':'the sponsors left early'}</p>`:''}
 <p>Length ${res.time}${res.simulated?' (rest simulated)':''} · ${res.kills.length} fallen</p><div class="hl">${res.hl.map(h=>`<div>${h}</div>`).join('')||'<div>No highlights.</div>'}</div><div class="acts"><button id="specEndHome">Home screen</button>${res.kind==='gm'?'<button id="specEndAgain" class="alt">Direct another</button>':''}</div>`;
 $('specEndHome').onclick=()=>{el.classList.add('hidden');showHome();};const ag=$('specEndAgain');if(ag)ag.onclick=()=>{el.classList.add('hidden');if(typeof openGmSetup==='function')openGmSetup();};}
function specStep(dt){const S=specMode;if(!S)return;S.t+=dt;S.quietT+=dt;
 if(S.kind==='gm'){S.rating=Math.max(0,S.rating-dt*(S.quietT>25?.35:.08));for(const k in S.cd)S.cd[k]=Math.max(0,S.cd[k]-dt);if(typeof gmStep==='function')gmStep(dt);}
 if(S.kind==='mentor'&&typeof mentorStep==='function')mentorStep(dt);
 if(S.switchT>0){S.switchT-=dt;if(S.switchT<=0&&!S.done){const n=specHot()||specAlive()[0];if(n)specSetTarget(n);}}
 if(S.target&&!S.target.alive&&!(S.switchT>0)&&!S.done)S.switchT=.01;
 if(S.done){S.endT-=dt;if(S.endT<=0){specFinish();return;}}
 if(!S.done&&specAlive().length<=1)specFinishSoon(specAlive()[0]||null);}
function specCam(dt){const S=specMode;if(!S||!player)return;let t=S.target;if(!t||!t.fig)t=specAlive()[0];const mode=specReplayT>0?'replay':S.cam;if(specReplayT>0)specReplayT-=dt;
 if(mode==='auto'){S.autoT+=dt;if(S.autoT>14&&!S.done){const h=specHot();if(h&&h!==S.target)specSetTarget(h);S.autoT=0;}}
 const want=new THREE.Vector3(),look=new THREE.Vector3();
 if(mode==='free'){const F=S.free,sp=(keys.ShiftLeft?60:28)*dt;const fx=Math.sin(F.yaw),fz=Math.cos(F.yaw);
  if(keys.KeyW||keys.ArrowUp){F.x-=fx*sp;F.z-=fz*sp;}if(keys.KeyS||keys.ArrowDown){F.x+=fx*sp;F.z+=fz*sp;}if(keys.KeyA){F.x-=fz*sp;F.z+=fx*sp;}if(keys.KeyD){F.x+=fz*sp;F.z-=fx*sp;}if(keys.KeyQ)F.y=Math.max(4,F.y-sp);if(keys.KeyE)F.y=Math.min(140,F.y+sp);
  F.x=THREE.MathUtils.clamp(F.x,-R,R);F.z=THREE.MathUtils.clamp(F.z,-R,R);F.y=Math.max(F.y,H(F.x,F.z)+3);
  camera.position.set(F.x,F.y,F.z);camera.rotation.set(F.pitch,F.yaw,0,'YXZ');const d=new THREE.Vector3(0,0,-1).applyEuler(camera.rotation);const k=Math.max(10,(F.y-H(F.x,F.z))/Math.max(.25,-d.y||.25));player.x=F.x+d.x*Math.min(k,60);player.z=F.z+d.z*Math.min(k,60);player.y=H(player.x,player.z);specLod();return;}
 if(!t){camera.position.set(0,60,80);camera.lookAt(0,0,0);return;}
 const hy=t.y+1.4;
 if(mode==='top'){want.set(t.x,t.y+55,t.z+18);look.set(t.x,t.y,t.z);}
 else if(mode==='drama'||mode==='replay'){const a=S.t*(mode==='replay'?.5:.25)+t.dir;const P=mode==='replay'&&S.lastKill?S.lastKill:null;const cx=P?P.x:t.x,cz=P?P.z:t.z,cy=P?H(P.x,P.z):t.y;want.set(cx+Math.sin(a)*4.2,cy+1.0,cz+Math.cos(a)*4.2);look.set(cx,cy+1.5,cz);}
 else{const back=7.5,up=3.6;want.set(t.x-Math.sin(t.dir)*back,hy+up,t.z-Math.cos(t.dir)*back);look.set(t.x,hy,t.z);}
 want.y=Math.max(want.y,H(want.x,want.z)+1.2);
 const k=1-Math.exp(-dt*(mode==='top'?3:4.5));S.pos.lerp(want,S.t<.2?1:k);S.look.lerp(look,S.t<.2?1:Math.min(1,k*1.6));
 camera.position.copy(S.pos);camera.lookAt(S.look);if(S.shake>0){camera.position.x+=rnd(-.35,.35)*S.shake;camera.position.y+=rnd(-.25,.25)*S.shake;}if(S.weatherT>0){scene.fog.far=Math.min(scene.fog.far,70);scene.fog.near=8;scene.fog.color.lerp(new THREE.Color(0x56606a),.6);}
 if(t.tag)t.tag.visible=!(mode==='drama'||mode==='replay');
 player.x=S.look.x;player.z=S.look.z;player.y=S.look.y;specLod();
 S.free.x=S.pos.x;S.free.y=Math.max(S.pos.y,20);S.free.z=S.pos.z;S.free.yaw=camera.rotation.y;
 specPaintT-=dt;if(specPaintT<=0){specPaintT=.35;specPaint();}}
function specLod(){}
function specReplay(){const S=specMode;if(!S)return;if(!S.lastKill&&!S.lastHit){announce('Nothing to replay yet.');return;}if(!S.lastKill&&S.lastHit)S.lastKill={x:S.lastHit.x,z:S.lastHit.z};specReplayT=4;announce('▶ Replay — slow motion at the last fight');}
function specCmd(c){const S=specMode;if(!S)return;audio();
 if(c==='next')specPick(1);else if(c==='prev')specPick(-1);
 else if(c==='cam'){const i=SPEC_CAMS.indexOf(S.cam);S.cam=SPEC_CAMS[(i+1)%SPEC_CAMS.length];if(S.cam==='free'){S.free.pitch=-.5;}announce(SPEC_CAN(S.cam));}
 else if(c==='free'){S.cam=S.cam==='free'?'follow':'free';announce(SPEC_CAN(S.cam));}
 else if(c==='top'){S.cam='top';}else if(c==='drama'){S.cam='drama';}else if(c==='follow'){S.cam='follow';}else if(c==='auto'){S.cam='auto';}
 else if(c==='speed'){specSpeed=specSpeed>=8?1:specSpeed*2;}
 else if(c==='list'){S.listOpen=!S.listOpen;S.palOpen=false;}
 else if(c==='pal'){S.palOpen=!S.palOpen;S.listOpen=false;}
 else if(c==='replay')specReplay();
 else if(c==='leave'){if(S.done){specFinish();return;}if(confirmLeave())specLeave();return;}
 specPaint(true);}
function SPEC_CAN(c){return SPEC_CAM_N[c]||c;}
function confirmLeave(){const S=specMode;if(!S)return false;if(S._leaveArm&&performance.now()-S._leaveArm<3000)return true;S._leaveArm=performance.now();announce('Tap LEAVE again — the rest of the Games will be simulated.');return false;}
function specBuildUI(){if(specUIBuilt)return;specUIBuilt=true;
 const css=document.createElement('style');css.textContent=`#specUI{position:fixed;inset:0;z-index:9;pointer-events:none;font-family:system-ui,sans-serif;color:#fff}
#specUI .sTop{position:absolute;left:50%;transform:translateX(-50%);top:calc(max(8px,env(safe-area-inset-top)) + 4px);display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:96vw}
#specUI .chip{background:#000b;border:1px solid #fff3;border-radius:10px;padding:5px 9px;font-size:12px;font-weight:600;white-space:nowrap}
#specUI .chip.live{background:#b0182ad8;border-color:#ff8a8a}#specUI .chip.gold{color:#f5b942}
#sRateW{width:110px;height:8px;border-radius:5px;background:#0008;overflow:hidden;display:inline-block;vertical-align:middle;margin-left:4px}#sRateW i{display:block;height:100%;background:linear-gradient(90deg,#c0392b,#f5b942,#5ad17a)}
#sCard{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 46px);background:#000b;border:1px solid #fff3;border-radius:12px;padding:8px 10px;min-width:150px;max-width:56vw;font-size:12px;pointer-events:auto}
#sCard b{font-size:14px}#sCard .hpb{height:6px;background:#0008;border-radius:4px;margin:4px 0;overflow:hidden}#sCard .hpb i{display:block;height:100%;background:#5ad17a}
#specUI .sBtns{position:absolute;left:0;right:0;bottom:max(10px,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:0 8px;pointer-events:auto}
#specUI .sBtns button,#specUI .pal button{min-width:48px;min-height:44px;padding:6px 10px;border-radius:12px;border:1px solid #fff4;background:#101418d8;color:#fff;font-weight:700;font-size:13px;cursor:pointer;touch-action:manipulation}
#specUI .sBtns button.on{background:#f5b942;color:#111}#specUI .sBtns button.warn{background:#7a1f1fd8}
#sList,#sPal{position:absolute;right:max(10px,env(safe-area-inset-right));top:calc(max(8px,env(safe-area-inset-top)) + 46px);bottom:calc(max(10px,env(safe-area-inset-bottom)) + 112px);width:min(300px,62vw);overflow:auto;background:#000c;border:1px solid #fff3;border-radius:12px;padding:6px;pointer-events:auto;font-size:12px}
#sList .row{display:flex;justify-content:space-between;gap:6px;padding:7px 6px;border-radius:8px;cursor:pointer}#sList .row.home{background:#f5b94233;border:1px solid #f5b94288}#sList .row.dead{opacity:.45;text-decoration:line-through}#sList .row.sel{outline:2px solid #fff}
#sPal .pal{display:grid;grid-template-columns:1fr 1fr;gap:6px}#sPal .pal button{font-size:12px;text-align:left;position:relative;overflow:hidden}#sPal .pal button[disabled]{opacity:.45}#sPal .pal button .cdb{position:absolute;left:0;bottom:0;height:3px;background:#f5b942}
#sPal h4{margin:4px 2px 6px;color:#f5b942}#sPal .sub{opacity:.8;margin:2px 2px 8px}
#specEnd{position:fixed;inset:0;z-index:30;background:#0a0c10ee;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center;font-family:system-ui,sans-serif}
#specEnd .big{font-size:20px;color:#f5b942}#specEnd .hl{max-height:40vh;overflow:auto;font-size:13px;opacity:.9;margin:8px 0}#specEnd .acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}#specEnd button{min-height:46px;padding:10px 18px;border-radius:14px;border:0;background:#f5b942;color:#111;font-weight:800}#specEnd button.alt{background:#333;color:#fff}
#sKeys{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(10px,env(safe-area-inset-bottom)) + 56px);font-size:11px;opacity:.75;background:#0008;padding:3px 8px;border-radius:8px;white-space:nowrap}
@media (max-width:520px){#specUI .sBtns button{min-width:44px;padding:6px 8px;font-size:12px}#sCard{max-width:50vw;top:calc(max(8px,env(safe-area-inset-top)) + 124px)}#sList,#sPal{top:calc(max(8px,env(safe-area-inset-top)) + 124px)}}`;document.head.appendChild(css);
 const u=document.createElement('div');u.id='specUI';u.className='hidden';u.innerHTML=`<div class="sTop"><span class="chip live">● LIVE</span><span class="chip" id="sCam">AUTO</span><span class="chip" id="sInfo"></span><span class="chip gold" id="sRate"></span></div>
${isTouch?'':'<div id="sKeys">←/→ tribute · C camera · T overhead · V free cam (WASD/QE, drag) · X speed · L list · G events · R replay · Esc leave</div>'}<div id="sCard"></div><div id="sList" class="hidden"></div><div id="sPal" class="hidden"></div>
<div class="sBtns"><button data-c="prev">◀</button><button data-c="next">▶</button><button data-c="cam" id="sbCam">🎥 CAM</button><button data-c="free" id="sbFree">🕊 FREE</button><button data-c="speed" id="sbSpd">⏩ 1×</button><button data-c="list" id="sbList">👥 LIST</button><button data-c="replay">⏪ REPLAY</button><button data-c="pal" id="sbPal" class="hidden">⚡ EVENTS</button><button data-c="leave" class="warn" id="sbLeave">⏏ LEAVE</button></div>`;
 document.body.appendChild(u);const en=document.createElement('div');en.id='specEnd';en.className='hidden';document.body.appendChild(en);
 u.querySelectorAll('.sBtns button').forEach(b=>{const f=ev=>{ev.preventDefault();ev.stopPropagation();specCmd(b.dataset.c);};b.addEventListener('click',f);});
 $('sList').addEventListener('click',ev=>{const r=ev.target.closest('[data-i]');if(!r||!specMode)return;const e=ents[+r.dataset.i];if(e&&e.alive){specSetTarget(e);if(specMode.cam==='free'||specMode.cam==='auto')specMode.cam='follow';specMode.listOpen=false;specPaint(true);}});
 $('sCard').addEventListener('click',()=>{if(specMode){specMode.cam=specMode.cam==='drama'?'follow':'drama';specPaint(true);}});
 addEventListener('keydown',e=>{if(!specMode||!running)return;const c=e.code;
  if(c==='ArrowRight'||c==='BracketRight'){e.preventDefault();specCmd('next');}else if(c==='ArrowLeft'||c==='BracketLeft'){e.preventDefault();specCmd('prev');}
  else if(c==='KeyC')specCmd('cam');else if(c==='KeyV'||c==='KeyF')specCmd('free');else if(c==='KeyX')specCmd('speed');else if(c==='KeyL'||c==='Tab'){e.preventDefault();specCmd('list');}
  else if(c==='KeyG')specCmd('pal');else if(c==='KeyR')specCmd('replay');else if(c==='KeyT')specCmd('top');else if(c==='Escape')specCmd('leave');
  else if(/^Digit[1-9]$/.test(c)&&specMode.palOpen&&typeof specPalKey==='function')specPalKey(+c.slice(5));});
 let drag=null;const cvs=renderer.domElement;
 const down=(x,y)=>{if(!specMode||specMode.cam!=='free')return;drag={x,y};},mv=(x,y)=>{if(!drag||!specMode)return;const F=specMode.free,dx=x-drag.x,dy=y-drag.y;drag={x,y};
  if(isTouch){F.yaw-=dx*.006;const sp=dy*.12;F.x+=Math.sin(F.yaw)*sp;F.z+=Math.cos(F.yaw)*sp;}else{F.yaw-=dx*.005;F.pitch=THREE.MathUtils.clamp(F.pitch-dy*.004,-1.45,.4);}};
 cvs.addEventListener('mousedown',e=>down(e.clientX,e.clientY));addEventListener('mousemove',e=>mv(e.clientX,e.clientY));addEventListener('mouseup',()=>drag=null);
 cvs.addEventListener('touchstart',e=>{if(!specMode)return;const t=e.touches[0];down(t.clientX,t.clientY);if(e.touches.length===2&&specMode.cam==='free')specMode._pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);},{passive:true});
 cvs.addEventListener('touchmove',e=>{if(!specMode)return;if(e.touches.length===2&&specMode._pinch){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);specMode.free.y=THREE.MathUtils.clamp(specMode.free.y-(d-specMode._pinch)*.15,5,140);specMode._pinch=d;return;}const t=e.touches[0];mv(t.clientX,t.clientY);},{passive:true});
 cvs.addEventListener('touchend',()=>{drag=null;if(specMode)specMode._pinch=0;});
 cvs.addEventListener('wheel',e=>{if(specMode&&specMode.cam==='free'){specMode.free.y=THREE.MathUtils.clamp(specMode.free.y+e.deltaY*.05,5,140);}},{passive:true});}
function specPaint(force){const S=specMode;if(!S||!specUIBuilt)return;const al=specAlive();
 $('sCam').textContent=(specReplayT>0?'⏪ ':'🎥 ')+SPEC_CAN(specReplayT>0?'replay':S.cam);
 $('sInfo').textContent=`${al.length} left · ${fmtT(time)} · ${isNight()?'🌙':'☀'}${specSpeed>1?' · '+specSpeed+'×':''}`;
 const rt=$('sRate');if(S.kind==='gm'){rt.innerHTML=`📺 Ratings <span id="sRateW"><i style="width:${Math.round(S.rating)}%"></i></span> ${Math.round(S.rating)}`;rt.style.display='';}
 else if(S.kind==='mentor'){rt.textContent=`💰 Sponsor money ${Math.floor(S.money)}`;rt.style.display='';}else rt.style.display='none';
 $('sbSpd').textContent=`⏩ ${specSpeed}×`;$('sbFree').classList.toggle('on',S.cam==='free');$('sbList').classList.toggle('on',S.listOpen);
 const pb=$('sbPal');pb.classList.toggle('hidden',!(S.kind==='gm'||S.kind==='mentor'));pb.textContent=S.kind==='mentor'?'🪂 GIFTS':'⚡ EVENTS';pb.classList.toggle('on',S.palOpen);
 $('sbLeave').textContent=S.done?'▶ RESULTS':'⏏ LEAVE';
 const t=S.target;const card=$('sCard');if(t){const act=!t.alive?'Fallen':t.target&&t.target.alive?'Fighting '+(t.target.name||(t.target.kind==='bear'?'a bear':'a beast')):t.hiding?'Hiding':t.state==='loot'?'Scavenging':t.state==='flee'?'Running':t.sleeping?'Sleeping':'On the move';
  card.innerHTML=`<b>${t.homeTrib?'⭐ ':''}${t.name}</b> · D${t.d}${t.mentee?' · your tribute':''}<div class="hpb"><i style="width:${Math.max(0,t.hp/t.maxhp*100)}%"></i></div>${WEAPONS[t.weapon]?WEAPONS[t.weapon].n:''} · ${t.kills||0} KO · ${act}`;card.style.display='';}else card.style.display='none';
 const L=$('sList');L.classList.toggle('hidden',!S.listOpen);if(S.listOpen&&(force||Math.random()<.5)){const all=ents.filter(e=>!e.isPlayer&&!e.isDummy).sort((a,b)=>(b.alive-a.alive)||((b.homeTrib?1:0)-(a.homeTrib?1:0))||(a.d-b.d));
  L.innerHTML=all.map(e=>`<div class="row${e.homeTrib?' home':''}${e.alive?'':' dead'}${e===S.target?' sel':''}" data-i="${ents.indexOf(e)}"><span>${e.homeTrib?'⭐ ':''}${e.name} · D${e.d}</span><span>${e.alive?Math.round(e.hp/e.maxhp*100)+'% · '+(e.kills||0)+' KO':'✝'}</span></div>`).join('');}
 const P=$('sPal');P.classList.toggle('hidden',!S.palOpen);if(S.palOpen&&typeof specPaintPal==='function')specPaintPal(P,force);}

// ---- reaping, volunteering, watching from the district ----
function reapName(){return pick(FIRST)+' '+pick(SURNAMES);}
function bodyGender(){const b=BODIES.find(x=>x.m===(LIFE.look&&LIFE.look.model));let g=b?b.g:'n';if(g==='n'){if(!LIFE.slotG)LIFE.slotG=Math.random()<.5?'f':'m';g=LIFE.slotG;}return g;}
function lifeStartReaping(){const S=LIFE;if(S.victor&&typeof lifeMentorReaping==='function'){lifeMentorReaping();return;}
 S.phase='reaped';lifeSave();running=false;closeLifeSheet();closeLifeTalk();
 const pool=380+S.d*18;const sib=S.family.find(f=>f.id==='sib'&&f.hp>0&&!f.taken);const se=sib?(1+Math.max(0,(sib.age||12)-12)+(sib.entries||0)):0;
 if(sib&&!sib.g)sib.g=Math.random()<.5?'f':'m';
 const myG=bodyGender();const slots={f:{name:reapName(),who:'npc'},m:{name:reapName(),who:'npc'}};
 const roll=Math.random()*pool;let who='none';if(roll<S.entries)who='me';else if(roll<S.entries+se)who='sib';
 if(S._forceReap){who=S._forceReap;delete S._forceReap;}
 if(who==='me')slots[myG]={name:S.name,who:'me'};else if(who==='sib'&&sib)slots[sib.g]={name:sib.name,who:'sib'};
 const career=S.d<=2||S.d===4;const vol={};for(const g of['f','m']){if(slots[g].who==='npc'&&career&&Math.random()<.75)vol[g]=reapName();}
 if(S._noNpcVol){for(const g in vol)delete vol[g];delete S._noNpcVol;}
 S.reapWho=who;S.age++;if(sib)sib.age++;S.reapSlots=slots;S.reapVol=vol;S.reapG=myG;lifeSave();
 const head=`<div class="who">District ${S.d} · Day ${S.day} · Reaping</div><p>The square is packed and roped into pens by age. A glass bowl for each side of the stage. ${LIFE_ESCORT.n} taps the microphone twice, as if it might bite.</p>`;
 const line=g=>{const s=slots[g],lab=g==='f'?'From the girls’ bowl':'From the boys’ bowl';if(s.who==='me')return `<p>${lab}: <b>${s.name}</b>. Your name. It does not sound like it belongs to anyone else.</p>`;if(s.who==='sib')return `<p>${lab}: <b>${s.name}</b>. Your sibling. The square makes a sound like a dropped plate.</p>`;return `<p>${lab}: <b>${s.name}</b>.${vol[g]?` Before ${s.name} reaches the steps, <b>${vol[g]}</b> pushes out of the pen: <i>"I volunteer."</i> A trained, rehearsed voice. Some of the crowd claps.`:''}</p>`;};
 const body=head+line('f')+line('m')+`<p class="small">Anyone of reaping age may volunteer to take a drawn tribute’s place.</p>`;
 const acts=[];
 if(who==='me'){acts.push({t:'Walk up the steps',fn:()=>lifeReapGo(myG,false)});}
 else{for(const g of['f','m']){const s=slots[g];const nm=vol[g]||s.name;acts.push({t:`🙋 VOLUNTEER in place of ${nm}`,fn:()=>lifeVolunteer(g)});}
  acts.push({t:who==='sib'?'Stay where you are':'Stay silent',alt:1,fn:()=>lifeReapStay()});}
 openLifeStory('The reaping',body,acts,{skip:()=>{if(who==='me')lifeReapGo(myG,false);else lifeReapStay();}});}
function lifeReapPartner(myG){const S=LIFE,o=myG==='f'?'m':'f',s=S.reapSlots[o];const nm=S.reapVol[o]||s.name;return {name:nm,d:S.d,career:!!S.reapVol[o]||(S.d<=2||S.d===4)&&Math.random()<.5,vol:!!S.reapVol[o],sib:s.who==='sib'};}
function lifeVolunteer(g){const S=LIFE;const s=S.reapSlots[g];const took=S.reapVol[g]||s.name;S.volunteered=1;S.volFor=took;S.reapWho='me';
 const partnerG=g==='f'?'m':'f';const o=S.reapSlots[partnerG];const pn=S.reapVol[partnerG]||o.name;S.partner={name:pn,d:S.d,career:!!S.reapVol[partnerG]||(S.d<=2||S.d===4),sib:o.who==='sib'};
 if(o.who==='sib'){const sib=S.family.find(f=>f.id==='sib');if(sib){sib.taken=1;}}
 S.repute=(S.repute||0)+(s.who==='sib'?15:8);S.favor=Math.min(100,(S.favor||20)+(s.who==='sib'?10:6));lifeSave();
 openLifeStory('A volunteer',`<p>Your hand is up before your thoughts catch it. <b>"I volunteer!"</b></p><p>${s.who==='sib'?`${s.name} grabs your sleeve and you have to pry their fingers loose, one at a time.`:`${took} stares at you as if you had handed back a life — which you have.`} ${LIFE_ESCORT.n} recovers fast: "Well! A volunteer! Come up, come up."</p><p>Your district partner will be <b>${pn}</b>.</p>`,[{t:'Say goodbye',fn:()=>lifeGoodbyes()}],{skip:()=>lifeGoodbyes()});}
function lifeReapGo(g,vol){const S=LIFE;const vc=S.reapVol;S.partner=lifeReapPartner(g);S.reapWho='me';lifeSave();lifeGoodbyes();}
function lifeGoodbyes(){const S=LIFE;const fam=S.family.filter(f=>f.hp>0&&!f.taken);const fr=(S.town&&S.town.npcs||[]).filter(n=>(S.rel&&S.rel[n.id]||0)>=50).slice(0,3);
 const lines=fam.map(f=>`<p><b>${f.name}</b> (${f.rel}): ${pick(['"Eat whatever they give you. All of it."','"Come back. That is the whole message."','"Don’t try to be brave. Try to be clever."','"I will keep your seat by the window."'])}</p>`).join('')+fr.map(n=>`<p><b>${n.name}</b>: ${n.role==='baker'?'presses a wrapped loaf into your hands. "For the train."':n.role==='friend'?'"I’ll look after them. You look after you."':n.role==='hunter'?'"Stay off open ground. You know how."':'"The whole street will be watching."'}</p>`).join('');
 if(fr.some(n=>n.role==='friend'))S.friendHelps=1;
 openLifeStory('Goodbyes',`<p>A room in the Justice Hall with velvet chairs nobody sits in. You get a few minutes.</p>${lines||'<p>No one comes. The clock is very loud.</p>'}`,[{t:'Board the train',fn:()=>lifeAfterReap()}],{skip:()=>lifeAfterReap()});}
function lifeAfterReap(){LIFE.phase='train';LIFE.partner=LIFE.partner||{name:reapName(),d:LIFE.d,career:LIFE.d<=2||LIFE.d===4};if(typeof lifeResetGamesPrep==='function')lifeResetGamesPrep();lifeSave();startLifeTrain();}
function lifeReapStay(){const S=LIFE;const sl=S.reapSlots;const names=['f','m'].map(g=>({name:S.reapVol[g]||sl[g].name,sib:sl[g].who==='sib'&&!S.reapVol[g]}));
 const sibGone=names.some(n=>n.sib);if(sibGone){const sib=S.family.find(f=>f.id==='sib');if(sib)sib.taken=1;}
 S.games={names,day:S.day,done:false,sib:sibGone,biome:pick(ARENAS).id,seed:(Math.random()*0xffffffff)|0};S.phase='life';lifeSave();
 openLifeStory(sibGone?'After the square':'The tributes',sibGone?`<p>You do not move. The train leaves with your sibling in a clean, terrible coat. The house is a room with a missing chair.</p><p>The Games will be broadcast on the big screen at the Justice Hall, and at home. You can watch — or not.</p>`:`<p>${names.map(n=>'<b>'+n.name+'</b>').join(' and ')} stand on the stage while the anthem plays. Then they are gone, and the square empties as if someone pulled a plug.</p><p>The Games will be broadcast on the big screen at the Justice Hall and at home. Watch, or try to keep living.</p>`,[
  {t:'📺 Watch the Games now',fn:()=>lifeWatchGames()},{t:'Go home',alt:1,fn:()=>startLifeHub({welcome:'The Games start tonight. The screen at the Justice Hall is already glowing.'})}],{skip:()=>startLifeHub({})});}
function lifeNoTribute(){lifeReapStay();}
function lifeSiblingTaken(){lifeReapStay();}
function lifeWatchGames(){const S=LIFE;if(!S||!S.games||S.games.done){announce('Nothing is being broadcast right now.');return;}closeLifeSheet();
 const G=S.games;specStart('watch',{homeD:S.d,names:G.names.map(n=>n.name),biome:G.biome,seed:G.seed,onEnd:res=>lifeGamesOutcome(res,true)});}
function lifeResolveGamesOffscreen(){const S=LIFE,G=S.games;if(!G||G.done)return;const home=G.names.map(n=>({name:n.name,d:S.d,won:false,kills:Math.random()<.4?1+(Math.random()*3|0):0}));
 const hw=Math.random()<(S.d<=2||S.d===4?.22:.06);if(hw){pick(home).won=true;}
 const w=home.find(h=>h.won)||{name:reapName(),d:pick([1,2,4,1,2,3,5,6,7,8,9,10,11,12].filter(d=>d!==S.d)),kills:2+(Math.random()*5|0)};
 lifeGamesOutcome({winner:{name:w.name,d:w.d,kills:w.kills,home:!!w.won},home,kills:[],hl:[],simulated:true,kind:'watch'},false);}
function lifeGamesOutcome(res,watched){const S=LIFE,G=S.games;if(!S)return;if(G)G.done=true;S.lastGames={winner:res.winner,home:res.home,day:S.day};const homeWon=res.winner&&res.winner.home;
 const sib=S.family.find(f=>f.id==='sib');let fam='';
 if(G&&G.sib&&sib){if(homeWon&&res.home.find(h=>h.won&&h.name===sib.name)){sib.taken=0;sib.hp=sib.maxhp;sib.hunger=90;fam=`<p><b>${sib.name} is coming home.</b> Your family holds each other in the doorway and nobody can speak.</p>`;}else{sib.hp=0;fam=`<p>${sib.name} does not come home. The house is very quiet for a long time.</p>`;}}
 if(homeWon){S.food+=3;S.tokens+=6;S.districtWin=(S.districtWin||0)+1;}
 const reacts=homeWon?['The street erupts. Strangers hug. Parcels of grain are promised to every family for a year.','The bakery gives away loaves. Nobody remembers to pay.']:['People keep their eyes down at the well. Two chairs at two tables stay empty.','Someone leaves flowers at the Justice Hall steps. By morning there are dozens.'];
 const famR=S.family.filter(f=>f.hp>0&&!f.taken).map(f=>f.name.split(' ')[0]).join(', ');
 if(typeof townReactGames==='function')townReactGames(homeWon);
 S.phase='life';lifeSave();
 const w=res.winner;
 openLifeStory(homeWon?'A district victor!':'The Games are over',`<p>${w?`The victor is <b>${w.name}</b> of District ${w.d}${w.kills?` (${w.kills} defeated)`:''}.`:'The broadcast ends without a clear victor.'}${watched?'':' You hear it from the screens before you see it.'}</p>
 ${res.home.map(h=>`<p>${h.won?'🏆':'✝'} <b>${h.name}</b> — ${h.won?'comes home a victor.':'does not come home.'}</p>`).join('')}${fam}<p>${pick(reacts)}</p>${famR?`<p>${famR} ${homeWon?'cannot stop smiling.':'sit close together that night.'}</p>`:''}`,[{t:'Back to the district',fn:()=>startLifeHub({welcome:homeWon?'Bunting on every door. A victor from District '+S.d+'!':'The district goes back to work. It always does.'})}],{skip:()=>startLifeHub({})});}
function lifeOpenSpot(s){if((s.id==='fence'||s.id==='woods')&&typeof lifeFenceRisk==='function'&&LIFE._fenceDay!==LIFE.day){LIFE._fenceDay=LIFE.day;lifeFenceRisk();}lifeOpenSpot0(s);const G=LIFE&&LIFE.games;if((s.id==='hall'||s.id==='home')&&G&&!G.done){const box=document.querySelector('#lifeSheet .acts');if(box){const b=document.createElement('button');b.textContent=s.id==='hall'?'📺 Watch the Games on the big screen':'📺 Watch the Games at home';b.onclick=ev=>{ev.stopPropagation();lifeWatchGames();};box.prepend(b);}}}
function lifeAdvanceDay(){lifeAdvanceDay0();const G=LIFE&&LIFE.games;if(G&&!G.done&&LIFE.day>=G.day+2&&LIFE.phase==='life'&&running)lifeResolveGamesOffscreen();}
function lifePaintHud(){lifePaintHud0();const el=$('lifeHud'),G=LIFE&&LIFE.games;if(el&&G&&!G.done)el.textContent+=' · 📺 Games on air';}
Object.assign(window.__game,{
 v2:()=>({spec:specMode?{kind:specMode.kind,cam:specMode.cam,target:specMode.target&&specMode.target.name,alive:specAlive().length,rating:Math.round(specMode.rating),money:Math.floor(specMode.money),done:specMode.done,kills:specMode.kills.length,home:ents.filter(e=>e.homeTrib).map(e=>e.name)}:null,specSpeed,ghost:!!(player&&player.ghost),
  favorVisible:!!($('favor')&&$('favor').parentElement.style.display!=='none'&&!$('hud').classList.contains('hidden')),aidVisible:!!($('aidBtn')&&!$('aidBtn').classList.contains('hidden')),gifts:gifts.length,
  life:LIFE?{phase:LIFE.phase,games:LIFE.games,volunteered:LIFE.volunteered,partner:LIFE.partner,victor:LIFE.victor,rel:LIFE.rel,mentor:LIFE.mentor,tour:LIFE.tour,trainRes:LIFE.trainRes,trainScore:LIFE.trainScore,repute:LIFE.repute}:null,scene:lifeScene,specUI:!!($('specUI')&&!$('specUI').classList.contains('hidden')),endUI:!!($('specEnd')&&!$('specEnd').classList.contains('hidden'))}),
 specStart:(k,o)=>specStart(k||'watch',o||{}),specCmd:c=>{specCmd(c);return specMode&&specMode.cam;},specLeave:()=>{specLeave();return true;},specSpeed:n=>{specSpeed=n;return specSpeed;},
 specFollow:i=>{const L=specOrder();specSetTarget(L[i|0]);return specMode&&specMode.target&&specMode.target.name;},
 specKillSome:n=>{const L=specAlive().filter(e=>!e.homeTrib);for(let i=0;i<n&&i<L.length;i++){L[i].hp=0;kill(L[i],specAlive().find(o=>o!==L[i]));}return specAlive().length;},
 storyClick:txt=>{const b=[...document.querySelectorAll('#lifeStoryActs button')].find(b=>b.textContent.includes(txt));if(b){b.click();return b.textContent;}return null;},
 sheetClick:txt=>{const b=[...document.querySelectorAll('#lifeSheet .acts button')].find(b=>b.textContent.includes(txt));if(b){b.click();return b.textContent;}return null;},
 sheetButtons:()=>[...document.querySelectorAll('#lifeSheet:not(.hidden) .acts button')].map(b=>b.textContent),
 setLife:o=>{Object.assign(LIFE,o);lifeSave();return lifeDebugState();},
 forceReap:(who,noVol)=>{LIFE._forceReap=who||'none';if(noVol)LIFE._noNpcVol=1;lifeStartReaping();return LIFE.reapSlots;},
 lifeWatch:()=>lifeWatchGames(),lifeSpot:id=>{lifeOpenSpot(LIFE.spots.find(s=>s.id===id)||{id});return [...document.querySelectorAll('#lifeSheet .acts button')].map(b=>b.textContent);}
});

// ================= v2: bigger districts, townsfolk, volunteering, training center, tour, mentoring, spectating, Gamemaker =================
const TOWN_FIRST=['Ansel','Bree','Corin','Della','Emmet','Fia','Garrick','Hester','Ione','Jules','Kesh','Lorna','Milo','Nora','Osric','Pella','Ruth','Silas','Tova','Ulric','Vida','Wade','Yara','Bastian','Clea','Doran','Elsie','Fenwick','Greta','Hob','Inez','Joss','Kaia','Lev','Moira','Ned','Orla','Pim','Rosa','Tam','Una','Wren','Abel','Cass','Dov','Etta'];
const TOWN_SUR=['Pell','Harrow','Vane','Corder','Mossfield','Tarn','Lisle','Brack','Ostler','Quarry','Selby','Dunmore','Ketch','Wold','Sallow','Ferrin'];
const TOWN_ROLES={baker:{t:'Baker',ic:'🍞'},peacekeeper:{t:'Peacekeeper',ic:'🛡'},friend:{t:'Your friend',ic:'⭐'},merchant:{t:'Merchant',ic:'⚖'},kid:{t:'Kid',ic:'🧒'},elder:{t:'Elderly neighbor',ic:'🧓'},hunter:{t:'Hunting partner',ic:'🏹'},teacher:{t:'Teacher',ic:'📖'},worker:{t:'Worker',ic:'🔨'},shopper:{t:'Neighbor',ic:'🏠'},idler:{t:'Townsperson',ic:'👤'}};
const RUMORS=['They say the Gamemakers have been ordering crates of salt. Salt means heat, or a desert, or both.','A clerk swears the bowl has been "rebalanced" this year. Nobody knows what that means, which is how you know it means something.','Someone saw a Capitol train stop at the old quarry and leave again with nothing. Or with something very small.','The mill foreman says this year’s arena has a lake that freezes overnight. The foreman says many things.','Peacekeepers counted the fence posts twice this week. That only happens when someone important is visiting.','Word is the career districts have been training volunteers since they could walk. Everyone knows. Everyone says it anyway.','Last year’s victor still does not sleep with the lights off. So I hear.','The market woman says bread will cost more after the reaping. She says it every year and she is right every year.','There are new posters at the notice hall. Same faces, brighter paint.','A cousin in the next district says the Capitol is building a stadium screen that can be seen from the hills.','People are trading tesserae stories at the well. Who took the most. Who will not say.','The old miners say the Games used to be shorter. Then the cameras got better.','A Peacekeeper laughed at the fence yesterday. Nobody can decide whether that is good or bad news.','They say a sponsor once paid for a single loaf to be dropped in an arena. The loaf is in a museum now. Probably.'];
const PLANTS=[{q:'Which of these is safe to eat?',o:[['Starwort — small white star flowers, mild smell',1],['Duskberry — glossy black berries in tight clusters',0],['Ashcap — grey mushroom with a ring on the stem',0]]},
 {q:'Which one helps a wound stay clean?',o:[['Bitterreed — hollow stem, sweet sap',0],['Silverleaf — fuzzy pale leaves, crush and press',1],['Redthorn — shiny leaves, burns the skin',0]]},
 {q:'Which root is good to boil and eat?',o:[['Coalroot — black skin, smells of pepper',0],['Pale tuber — sweet, starchy, white inside',1],['Weepvine — milky sap, twists around trees',0]]},
 {q:'You are thirsty and see three plants by a stream. Which is safe to chew?',o:[['Bluehood — purple hooded flowers',0],['Mintgrass — square stem, cool smell',1],['Sweetfoil — bright yellow berries',0]]}];
let townNpcs=[],townG=null,trainG=null,trainRun=null,lifeRivals=[];
function relOf(id){return Math.round(((LIFE&&LIFE.rel)||{})[id]??20);}
function relAdd(id,n){LIFE.rel=LIFE.rel||{};LIFE.rel[id]=Math.max(0,Math.min(100,(LIFE.rel[id]??20)+n));}
function relWord(r){return r>=80?'Close':r>=60?'Friendly':r>=40?'Warm':r>=20?'Neutral':'Wary';}
function relBar(r){return `<div class="relBar"><i style="width:${r}%"></i></div><span class="relW">♥ ${relWord(r)} (${r})</span>`;}
function townWealth(d){return d<=2?2:d<=6?1:d===12?-1:0;}
function townGen(){const D=Dof();if(LIFE.town&&LIFE.town.d===D.id&&LIFE.town.v===2)return LIFE.town;
 const rs=(LIFE.seed^0x51ed27)>>>0;seedRng(rs);const w=townWealth(D.id);
 const rows=[20,33,46,59,-20,-33,-46],houses=[];const step=w<0?8.4:w>1?11.5:10;
 for(const z of rows)for(let x=-62;x<=62;x+=step){if(Math.abs(x)<6)continue;if(Math.abs(z)===20&&Math.abs(x)<26)continue;if(Math.abs(z)<36&&x<-30&&Math.abs(z)<24)continue;
  const face=(z===20||z===46||z===-33)?1:-1;const jitter=rnd(-.8,.8);houses.push({x:+(x+jitter).toFixed(2),z,face});}
 Math.random=_realRandom;
 const byNear=(tx,tz)=>houses.reduce((b,h)=>Math.hypot(h.x-tx,h.z-tz)<Math.hypot(b.x-tx,b.z-tz)?h:b,houses[0]);
 const home=byNear(-30,20),elder=byNear(-41,20),friend=byNear(-30,33);home.id='home';elder.id='elder';friend.id='friend';
 const free=houses.filter(h=>!h.id);
 const npcs=[];const used=new Set();const nm=()=>{let n;do{n=pick(TOWN_FIRST)+' '+pick(TOWN_SUR);}while(used.has(n));used.add(n);return n;};
 const door=h=>[h.x,h.z+h.face*3.6];
 const SP={bakery:[-11.6,7],store:[11.6,7],post:[11.8,-9],school:[-11.6,-9],work:[-44,0],square:[0,0],fence:[0,-58],hall:[0,11.5]};
 const mk=(role,id,h,work,extra={})=>{const hm=h?door(h):[rnd(-40,40),rnd(-40,40)];const kid=role==='kid',old=role==='elder';
  const look={model:pick(kid?['Casual_Male','Casual3_Female','Elf']:old?['Witch','Casual_Male','Worker_Male']:role==='peacekeeper'?['Soldier_Female','Worker_Male']:['Casual_Male','Casual3_Female','Cowboy_Male','Cowboy_Female','Worker_Male','Pirate_Female','Viking_Male','Kimono_Male']),
   scale:kid?.78:old?.93:rnd(.92,1.06),skin:pick(SKINS),hair:old?0xd8d0c0:pick(HAIRS),cloth:role==='peacekeeper'?0xe8e8ec:w<0?pick([0x4a4440,0x5a4a3a,0x3a3a40]):w>1?pick([0x6a3a8a,0x2a6a8a,0xc8a040,0x8a2a3a]):PALETTES[(npcs.length*3)%PALETTES.length].c,acc:role==='peacekeeper'?'sash':'none',accC:0x222222};
  npcs.push({id,role,name:extra.name||nm(),home:hm,work:work||hm,look,...extra});};
 mk('baker','baker',byNear(-17,20),SP.bakery);mk('peacekeeper','pk',null,SP.post,{name:'Officer '+pick(TOWN_SUR)});mk('friend','friend',friend,SP.square);
 mk('merchant','merchant',byNear(17,20),SP.store);mk('kid','kid1',byNear(-10,33),SP.school);mk('kid','kid2',byNear(10,33),SP.school);
 mk('elder','elder',elder,door(elder));mk('hunter','hunter',byNear(-50,-20),SP.fence);mk('teacher','teacher',byNear(-17,-20),SP.school);
 const nGen=isTouch?16:22;for(let i=0;i<nGen;i++){const h=free[(i*7+3)%free.length];const role=i%3===0?'worker':i%3===1?'shopper':'idler';mk(role,'t'+i,h,role==='worker'?[SP.work[0]+rnd(-5,5),SP.work[1]+rnd(-5,5)]:role==='shopper'?[rnd(8,16),rnd(-6,6)]:[rnd(-12,12),rnd(-12,12)]);}
 LIFE.town={v:2,d:D.id,houses,npcs,sp:SP};LIFE.rel=LIFE.rel||{};
 for(const n of npcs)if(LIFE.rel[n.id]==null)LIFE.rel[n.id]=n.role==='friend'?55:n.role==='hunter'?45:n.role==='peacekeeper'?15:20;
 return LIFE.town;}
function townBox(list,x,y,z,w,h,d,col,ry=0){list.push({x,y,z,w,h,d,col,ry});}
function instBoxes(g,list,mat,shadow){if(!list.length)return;const geo=new THREE.BoxGeometry(1,1,1),m=new THREE.InstancedMesh(geo,mat,list.length),M=new THREE.Matrix4(),q=new THREE.Quaternion(),c=new THREE.Color();
 list.forEach((b,i)=>{q.setFromEuler(new THREE.Euler(0,b.ry||0,0));M.compose(new THREE.Vector3(b.x,b.y,b.z),q,new THREE.Vector3(b.w,b.h,b.d));m.setMatrixAt(i,M);m.setColorAt(i,c.setHex(b.col));});
 m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.castShadow=!!shadow;m.receiveShadow=true;g.add(m);return m;}
function instRoofs(g,list,mat){if(!list.length)return;const geo=new THREE.ConeGeometry(1,1,4),m=new THREE.InstancedMesh(geo,mat,list.length),M=new THREE.Matrix4(),q=new THREE.Quaternion(),c=new THREE.Color();
 list.forEach((b,i)=>{q.setFromEuler(new THREE.Euler(0,Math.PI/4+(b.ry||0),0));M.compose(new THREE.Vector3(b.x,b.y,b.z),q,new THREE.Vector3(b.w,b.h,b.d));m.setMatrixAt(i,M);m.setColorAt(i,c.setHex(b.col));});
 m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.castShadow=QL.trees>500;g.add(m);}
const TOWN_PAL={2:{wall:[0xe8dcc8,0xd8cbb0,0xf0e6d8,0xe0d0e0],roof:[0x7a2e2e,0x3a4a6a,0x4a4a52,0x2e5a4a],street:0xb4aea4,W:[7,8.5],Hh:[3.8,5.2],D:[5.5,6.5]},
 1:{wall:[0xb8a078,0xa89070,0xc0b090,0x9a9a90],roof:[0x5a3020,0x4a3a2a,0x3a4038,0x45454a],street:0x8e8676,W:[6,7.2],Hh:[3.2,3.9],D:[5,5.8]},
 0:{wall:[0x8a6a48,0x7a5a3a,0x9a7a52,0x846a50],roof:[0x5a4028,0x6a5030,0x4a3a28,0x3e4a30],street:0x7a6a50,W:[5.6,6.6],Hh:[3,3.4],D:[4.8,5.4]},
 '-1':{wall:[0x5a5048,0x4a443e,0x6a5a4a,0x544c46],roof:[0x2e2a28,0x3a3430,0x4a3a30,0x302c2a],street:0x55504a,W:[4.6,5.4],Hh:[2.5,2.9],D:[4.2,4.8]}};
function decorateLifeHub(){if(lifeHubG)scene.remove(lifeHubG);const g=new THREE.Group();g.name='lifeHub';lifeHubG=g;townG=g;
 const D=Dof(),T=townGen(),w=townWealth(D.id),P=TOWN_PAL[w];seedRng((LIFE.seed^0x2b7)>>>0);
 const boxes=[],roofs=[],flat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),roofM=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});
 const Y=FLATY;
 const stM=new THREE.MeshStandardMaterial({color:P.street,roughness:1});
 const addPlane=(x,z,wd,dp,mat,y=Y+.02)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(wd,dp),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;g.add(m);return m;};
 addPlane(0,0,150,7,stM);for(const z of[26.5,52.5,-26.5,-52])addPlane(0,z,140,6,stM);for(const x of[0,-34,34])addPlane(x,0,6,120,stM);
 const sq=new THREE.Mesh(new THREE.CylinderGeometry(14,14,.06,28),new THREE.MeshStandardMaterial({color:w>1?0xcac4b8:w<0?0x6a645c:0x9a8a70,roughness:.95}));sq.position.y=Y+.03;sq.receiveShadow=true;g.add(sq);
 const homeH=T.houses.find(h=>h.id==='home');
 for(const h of T.houses){const ww=rnd(P.W[0],P.W[1]),dd=rnd(P.D[0],P.D[1]),hh=rnd(P.Hh[0],P.Hh[1])*(h.id==='home'&&w>1?1.1:1);const tilt=w<0?rnd(-.04,.04):0;
  const wc=pick(P.wall),rc=pick(P.roof);townBox(boxes,h.x,Y+hh/2,h.z,ww,hh,dd,wc,tilt);roofs.push({x:h.x,y:Y+hh+ (w>1?.9:.7),z:h.z,w:Math.max(ww,dd)*.74,h:w>1?1.8:1.4,d:Math.max(ww,dd)*.74,col:rc,ry:tilt});
  townBox(boxes,h.x,Y+1.05,h.z+h.face*(dd/2+.03),1,2.1,.1,0x3a2a18);
  for(const s of[-1,1])townBox(boxes,h.x+s*ww*.28,Y+hh*.62,h.z+h.face*(dd/2+.03),.9,.8,.06,w<0?0x2a2a30:0xd8c890);
  if(w>1&&Math.random()<.6)townBox(boxes,h.x,Y+.4,h.z+h.face*(dd/2+1.6),ww*.9,.8,.3,0x3a6a3a);
  if(w<0&&Math.random()<.4)townBox(boxes,h.x+ww*.45,Y+.5,h.z,.6,1,.6,0x2a2622);
  obstacles.push({x:h.x,z:h.z,r:Math.max(ww,dd)*.52,b:1.6,climb:1,h:hh+1});}
 instBoxes(g,boxes,flat,true);instRoofs(g,roofs,roofM);
 const bld=(x,z,ww,dd,hh,wc,rc,label,face=[0,1])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(ww,hh,dd),new THREE.MeshStandardMaterial({color:wc,roughness:.9}));m.position.set(x,Y+hh/2,z);m.castShadow=m.receiveShadow=true;g.add(m);
  const r=new THREE.Mesh(new THREE.BoxGeometry(ww+.6,.35,dd+.6),new THREE.MeshStandardMaterial({color:rc,roughness:.85}));r.position.set(x,Y+hh+.17,z);g.add(r);
  addBox(g,x+face[0]*(ww/2+.05),Y+1.1,z+face[1]*(dd/2+.05),face[0]?.12:1.4,2.2,face[0]?1.4:.12,new THREE.MeshStandardMaterial({color:0x3a2a18}));
  if(label)placeSign(g,x+face[0]*(ww/2+.6),z+face[1]*(dd/2+.6),Y+hh-.4,label);obstacles.push({x,z,r:Math.max(ww,dd)*.5,b:1.4,climb:1,h:hh});};
 bld(-17,7,8,6,4,w<0?0x6a5040:0xc8a070,0x6a3a20,'Bakery',[1,0]);addBox(g,-12.6,Y+.55,7,.9,1.1,3,new THREE.MeshStandardMaterial({color:0xb08040}));
 bld(17,7,8,6,4,w<0?0x5a5048:0x9a8a70,0x3a4a38,'Merchant',[-1,0]);
 for(let i=0;i<4;i++){addBox(g,8+i*2.6,Y+1.05,-3.5,2.2,.1,1.5,new THREE.MeshStandardMaterial({color:[0xa83a2a,0x2a6a8a,0xc8a040,0x3a8a4a][i]}));addBox(g,8+i*2.6,Y+.5,-3.5,2,1,1.3,new THREE.MeshStandardMaterial({color:0x6b4a2b}));}
 placeSign(g,12,-3.5,Y+2.3,'Market');
 bld(17,-9,8,6,4.4,0xd0d0d4,0x404048,'Peacekeepers',[-1,0]);{const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,6,6),new THREE.MeshStandardMaterial({color:0xcccccc,metalness:.5}));pole.position.set(12.5,Y+3,-13);g.add(pole);addBox(g,13.3,Y+5.4,-13,1.6,.9,.04,new THREE.MeshStandardMaterial({color:0xb02030}));}
 bld(-17,-9,9,6,4,0x9a7a5a,0x4a3a5a,'School',[1,0]);
 bld(0,17,16,6,6.5,w>1?0xe8e0d0:0x8a8478,0x3a3a40,null,[0,-1]);placeSign(g,0,13.4,Y+6.2,'Justice Hall');
 addBox(g,0,Y+.5,12.2,9,1,3,new THREE.MeshStandardMaterial({color:0x5a4030}));
 const scr=new THREE.Mesh(new THREE.PlaneGeometry(8,4),new THREE.MeshStandardMaterial({color:0x101418,emissive:LIFE.games?0x3a5a8a:0x0a0c10,emissiveIntensity:LIFE.games?1.2:.4}));scr.position.set(0,Y+4.2,13.95);scr.rotation.y=Math.PI;g.add(scr);
 const scr2=scr.clone();scr2.rotation.y=0;scr2.position.z=13.96;g.add(scr2);
 const wx=-52,wz=0;
 if(D.tag==='mine'||D.tag==='power'||D.tag==='tech'||D.tag==='arms'){bld(wx,wz,12,10,6,0x5a5e62,0x3a3a3e,D.work.replace(/^the /,''),[1,0]);const ch=new THREE.Mesh(new THREE.CylinderGeometry(.8,1.1,9,8),new THREE.MeshStandardMaterial({color:0x4a4a4a,metalness:.4,roughness:.5}));ch.position.set(wx-3,Y+4.5,wz+3);g.add(ch);}
 else if(D.tag==='fish'){bld(wx,wz,12,8,4,0x6b4a2b,0x3a5a6a,D.work.replace(/^the /,''),[1,0]);}
 else bld(wx,wz,12,9,5,w>1?0xd8c8b0:0x7a6048,0x4a3a28,D.work.replace(/^the /,''),[1,0]);
 if(LIFE.victor){for(let i=0;i<5;i++){const x=46+(i%3)*9,z=-8+Math.floor(i/3)*16;bld(x,z,8,7,5,0xe8dcc0,0x2e4a5a,i===0?"Victor's house":null,[0,1]);}placeSign(g,52,6,Y+4,"Victors' Village");}
 const well=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.3,.8,10),new THREE.MeshStandardMaterial({color:0x7a7568,roughness:.85}));well.position.set(-6,Y+.4,-6);g.add(well);obstacles.push({x:-6,z:-6,r:1.4,b:.9,h:.8});
 const lamps=[];for(let x=-60;x<=60;x+=15){if(w<0&&Math.random()<.5)continue;townBox(lamps,x,Y+1.8,4,.12,3.6,.12,0x2a2a2a);townBox(lamps,x,Y+3.6,4,.4,.3,.4,w>1?0xf5e6b0:0xb0a080);}
 const posts=[];for(let x=-70;x<=70;x+=2.4){if(Math.abs(x)<2.4)continue;townBox(posts,x,Y+.9,-62,.14,1.8,.14,0x5a4030);}townBox(posts,-36,Y+1.1,-62,68,.08,.08,0x6a6a6a);townBox(posts,36,Y+1.1,-62,68,.08,.08,0x6a6a6a);
 instBoxes(g,lamps.concat(posts),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7}),false);
 placeSign(g,0,-61,Y+2.2,'Fence / woods');
 const trunks=[],crowns=[];for(let i=0;i<70;i++){const x=rnd(-80,80),z=rnd(-115,-68);if(Math.abs(x)<3&&z>-75)continue;const s=rnd(.8,1.4);townBox(trunks,x,H(x,z)+1.4*s,z,.35*s,2.8*s,.35*s,0x5a3a20);crowns.push({x,y:H(x,z)+3.6*s,z,w:1.6*s,h:3.4*s,d:1.6*s,col:pick([0x2d5a30,0x3a6a34,0x2a4a2c])});obstacles.push({x,z,r:.4*s,b:4,climb:1,h:4.6*s,canopy:1.2*s});}
 instBoxes(g,trunks,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),true);instRoofs(g,crowns,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85}));
 Math.random=_realRandom;
 if(typeof homeMarkBuild==='function')homeMarkBuild();
 scene.add(g);worldExtras.push(g);buildGrid();
 const H0d=homeH?[homeH.x,homeH.z+homeH.face*3.4]:[-30,23.4];
 LIFE.spots=[{id:'home',x:LIFE.victor?46:H0d[0],z:LIFE.victor?-4:H0d[1],r:3.2,label:LIFE.victor?"enter the victor's house":'enter home',title:LIFE.victor?"Victor's house":'Home'},
  {id:'market',x:12,z:-1.5,r:3.4,label:'trade at the market',title:'Market'},
  {id:'work',x:wx+7,z:wz,r:3.6,label:'work a shift at '+D.work,title:D.work},
  {id:'hall',x:0,z:11,r:3,label:LIFE.games?'watch the Games on the big screen':'read the notices',title:'Justice Hall'},
  {id:'fence',x:0,z:-60,r:3.4,label:'pass the fence into the woods',title:'The fence'}];}
// ---- townsfolk: routines, talk, favors ----
function townPhase(){const a=LIFE?LIFE.actions:3;return a>=3?'morning':a===2?'midday':a===1?'evening':'night';}
function townTarget(n,ph){const T=LIFE.town,SP=T.sp,h=n.home,w=n.work;const j=(p,r=3)=>[p[0]+rnd(-r,r),p[1]+rnd(-r,r)];
 if(ph==='night')return h;
 switch(n.role){case 'baker':return ph==='evening'?j(SP.square,5):SP.bakery;
  case 'merchant':return ph==='evening'?h:[15,-2];
  case 'peacekeeper':return ph==='midday'?j(SP.square,8):ph==='evening'?j(SP.fence,6):SP.post;
  case 'friend':return ph==='morning'?j(SP.work,4):ph==='midday'?j(SP.square,4):j(h,2);
  case 'kid':return ph==='morning'?j(SP.school,3):ph==='midday'?j(SP.square,9):j(h,3);
  case 'teacher':return ph==='evening'?j(SP.square,6):SP.school;
  case 'elder':return ph==='midday'?j([-6,-3],2):h;
  case 'hunter':return ph==='morning'?j(SP.fence,4):ph==='midday'?j([10,-1],3):h;
  case 'worker':return ph==='evening'?j([12,-2],5):j(w,4);
  case 'shopper':return ph==='morning'?h:ph==='midday'?j([12,-1],6):j(SP.square,10);
  default:return ph==='morning'?j(SP.square,12):ph==='midday'?j([rnd(-50,50),rnd(-40,40)],2):j(h,2);}}
function spawnTownNpcs(){const T=townGen();const ph=townPhase();
 for(const n of T.npcs){const e=makeEnt({name:n.name,d:LIFE.d,hp:80,spd:.62,str:.6,stl:.5,look:n.look,weapon:'fists',pers:'hider'},false);
  e.isLifeNpc=true;e.townId=n.id;e.townRole=n.role;e.townLod=isTouch?40:58;e.speedK=n.role==='kid'?.55:n.role==='elder'?.25:.38;
  const tg=townTarget(n,ph);e.x=tg[0]+rnd(-1,1);e.z=tg[1]+rnd(-1,1);e.homeX=e.x;e.homeZ=e.z;e.y=H(e.x,e.z);e.dir=rnd(0,6.28);e._ph=ph;e._wt=rnd(2,8);ents.push(e);}
 LIFE._npcN=T.npcs.length;}
function townRetarget(){if(!LIFE||!LIFE.town)return;const ph=townPhase();for(const e of ents){if(!e.townId||e._ph===ph)continue;const n=LIFE.town.npcs.find(q=>q.id===e.townId);if(!n)continue;const tg=townTarget(n,ph);e.homeX=tg[0];e.homeZ=tg[1];e._ph=ph;}}
function lifeNpcAct(e,dt){e.blocking=false;e._cmx=e._cmz=0;
 if(e.townId){if(e._ph!==townPhase())townRetarget();const dx=e.homeX-e.x,dz=e.homeZ-e.z,d=Math.hypot(dx,dz);const far=player?Math.hypot(e.x-player.x,e.z-player.z)>(e.townLod||50):false;
  if(player&&e===lifeTalkTarget&&!$('lifeTalk').classList.contains('hidden')){e.speed=0;face(e,Math.atan2(player.x-e.x,player.z-e.z),dt,5);return;}
  if(d>1.2){if(far){const sp=Math.min(d,3.2*dt);e.x+=dx/d*sp;e.z+=dz/d*sp;e.y=H(e.x,e.z);e.dir=Math.atan2(dx,dz);e.speed=0;}else{face(e,Math.atan2(dx,dz),dt,4);move(e,dx/d*e.speedK,dz/d*e.speedK,dt);}}
  else{e.speed=0;e._wt-=dt;if(e._wt<=0){e._wt=rnd(4,12);if(e._ph!=='night'&&Math.random()<.6){e.homeX+=rnd(-2.5,2.5);e.homeZ+=rnd(-2.5,2.5);}else e.dir+=rnd(-1,1);}}
  return;}
 const hx=e.homeX??e.x,hz=e.homeZ??e.z;const dx=hx-e.x,dz=hz-e.z,d=Math.hypot(dx,dz);
 if(d>1.8){const l=d||1;face(e,Math.atan2(dx,dz),dt,4);move(e,dx/l*.35,dz/l*.35,dt);}else{e.speed=0;if(Math.random()<dt*.15)e.dir+=rnd(-.4,.4);}}
let lifeTalkTarget=null;
function lifeTalkNear(){if(!player)return null;let best=null,bd=2.8;for(const e of ents){if(e===player||!e.alive||!(e.lifeTalk||e.isLifeNpc||e.rival))continue;const d=Math.hypot(e.x-player.x,e.z-player.z);if(d<bd){bd=d;best=e;}}return best;}
let _useLbl='';function setUseLabel(t){if(t===_useLbl)return;_useLbl=t;const b=document.querySelector('#btns [data-b="use"]');if(b){if(!b.dataset.orig)b.dataset.orig=b.textContent;b.textContent=t||b.dataset.orig;}}
function lifeHint(){if(!player)return '';const K=isTouch?'Tap ':'Press E — ';
 if(lifeScene==='training'&&typeof trainHint==='function')return trainHint();
 const n=lifeTalkNear();
 if(lifeScene==='train'){setUseLabel(n?'TALK':'');return n?(isTouch?'Tap TALK — talk to ':'Press E — talk to ')+n.name:'Walk the car and talk · Skip when you are ready';}
 const s=lifeSpotNear(player);
 if(n&&(!s||Math.hypot(n.x-player.x,n.z-player.z)<Math.hypot(s.x-player.x,s.z-player.z))){setUseLabel('TALK');const r=n.townRole?TOWN_ROLES[n.townRole]:null;return (isTouch?'Tap TALK — ':'Press E — talk to ')+n.name+(r?` (${r.t})`:n.lifeId?' (family)':'');}
 setUseLabel(s?'USE':'');
 if(s)return K+s.label;if(player.z<-62)return isTouch?'Woods — tap GRAB to hunt or gather':'Woods — E to hunt or gather';
 return isTouch?'Walk up to people to talk · visit home, market, work, the Justice Hall, or the fence':'E to talk to people · home, market, work, Justice Hall, fence';}
function lifeInteract(){if(!(lifeMode&&!lifeArena)&&lifeScene!=='train')return false;
 if(lifeScene==='training'&&typeof trainInteract==='function')return trainInteract();
 const n=lifeTalkNear();
 if(lifeScene==='train'){if(n){lifeOpenTalk(n);return true;}announce('Walk over to someone to talk, or Skip.');return true;}
 const s=lifeSpotNear(player);
 if(n&&(!s||Math.hypot(n.x-player.x,n.z-player.z)<Math.hypot(s.x-player.x,s.z-player.z))){lifeOpenTalk(n);return true;}
 if(s){lifeOpenSpot(s);return true;}if(player&&player.z<-62){lifeOpenSpot({id:'woods',title:'The woods past the fence',label:'hunt or gather'});return true;}return false;}
function lifeOpenTalk(npc){lifeTalkTarget=npc;if(npc.townId)return lifeTownTalk(npc);if(npc.rival&&typeof rivalTalk==='function')return rivalTalk(npc);if(npc.mentee&&typeof menteeTalk==='function')return menteeTalk(npc);
 if(npc.lifeId)return lifeFamilyTalk(npc);if(typeof tourTrainTalk==='function'&&tourTrainTalk(npc))return;return lifeOpenTalk0(npc);}
function lifeFamilyTalk(npc){const f=LIFE.family.find(x=>x.id===npc.lifeId);if(!f)return;
 const mood=f.hunger<30?'is hungry and trying not to show it':f.hp<50?'looks pale and tired':'is in good spirits';
 openTalkBox(npc.name,`<p><b>${f.name}</b> (${f.rel}) ${mood}.</p><p>${pick(['"Did you see the bread prices?"','"Tell me something good that happened today."','"Don’t go past the fence alone."','"The neighbors were asking about you."'])}</p>`,[
  {t:'Sit with them a while',fn:()=>{announce(pick(['You trade small stories until the kettle boils.','They lean on your shoulder for a minute.']));closeLifeTalk();}},
  {t:'Step back',alt:1,fn:closeLifeTalk}]);}
function closeTalkV2(){lifeTalkTarget=null;closeLifeTalk();lifeSave();}
function townNpc(id){return LIFE.town&&LIFE.town.npcs.find(n=>n.id===id);}
function townQuests(){LIFE.quests=LIFE.quests||{};return LIFE.quests;}
function lifeTownTalk(e){const n=townNpc(e.townId);if(!n)return;const S=LIFE,Q=townQuests(),R=TOWN_ROLES[n.role]||TOWN_ROLES.idler,r=relOf(n.id);S.talked=S.talked||{};const today=S.talked[n.id]===S.day;
 const elder=townNpc('elder'),baker=townNpc('baker');const acts=[];let body='';
 const greet=r>=70?pick(['"There you are! I was hoping you’d come by."','"My favorite face on this street."']):r>=40?pick(['"Morning."','"Busy day?"','"Good to see you."']):n.role==='peacekeeper'?'"Keep moving, citizen."':pick(['"Hm? Oh. Hello."','"Can I help you?"']);
 const mood=S.townMood==='win'?' There’s bunting on half the doors and everyone is a little louder.':S.townMood==='loss'?' Everyone speaks a little quieter since the Games.':'';
 body=`<div class="who">${R.ic} ${R.t}${n.role==='friend'?'':''}</div>${relBar(r)}<p>${greet}${mood}</p>`;
 const say=(txt,dr,extra)=>{relAdd(n.id,dr);if(extra)extra();openTalkBox(n.name,`<div class="who">${R.ic} ${R.t}</div>${relBar(relOf(n.id))}<p>${txt}</p>`,[{t:'Back',fn:()=>lifeTownTalk(e)},{t:'Goodbye',alt:1,fn:closeTalkV2}]);lifeSave();};
 acts.push({t:today?'Chat a bit more':'💬 Chat',fn:()=>{const first=!today;S.talked[n.id]=S.day;say(townChat(n),first?4:1);}});
 acts.push({t:'🗣 Any news or rumors?',fn:()=>{S.rumorDay=S.rumorDay||{};const fresh=S.rumorDay[n.id]!==S.day;S.rumorDay[n.id]=S.day;say(fresh?pick(RUMORS):'"That’s all I’ve heard today. Ask me tomorrow."',fresh?1:0);}});
 if(S.food>0)acts.push({t:'🎁 Give a gift (1 food)',fn:()=>{S.food--;lifePaintHud();say(pick(['They take it with both hands. "You didn’t have to." You did, a little.','"For me? Well. I won’t forget this."']),9);}});
 // role-specific favors and trades
 if(n.role==='baker'){
  if(!Q.bread)acts.push({t:`📜 Favor: deliver bread to ${elder?elder.name:'the old neighbor'}`,fn:()=>{Q.bread={state:'carry'};say(`"${elder?elder.name.split(' ')[0]:'The old one'} on your street can’t make it to the shop with those knees. Take this loaf to them? I’ll make it worth your while."`,2);}});
  else if(Q.bread.state==='delivered')acts.push({t:'✅ Tell them the bread was delivered',fn:()=>{Q.bread.state='done';S.tokens+=4;S.food+=1;lifePaintHud();say('"Bless you. Here — four tokens and a heel of yesterday’s rye. Come by anytime."',10);}});
  else if(Q.bread.state==='carry')acts.push({t:'(You are carrying the loaf)',alt:1,fn:()=>say('"Go on, before it goes stale!"',0)});
  acts.push({t:'🍞 Buy a day-old loaf (1 token)',fn:()=>{if(S.tokens<1)return announce('Not enough tokens.');S.tokens--;S.food++;lifePaintHud();say('"Day-old is still bread." The loaf is warm anyway.',1);}});}
 if(n.role==='elder'){
  if(Q.bread&&Q.bread.state==='carry')acts.push({t:'🍞 Hand over the bread',fn:()=>{Q.bread.state='delivered';say('"Oh, from the bakery? You’re a good one. Sit, sit. When I was your age the bread had raisins in it, once a year."',8);}});
  if(!Q.med)acts.push({t:'📜 "You sound unwell…"',fn:()=>{Q.med={state:'need'};say('"Just this cough. The merchant sells a tonic, but tokens are tokens." They wave it off. You can tell it is not nothing.',2);}});
  else if(Q.med.state==='need'&&(S.meds||0)>0)acts.push({t:'💊 Give them the medicine',fn:()=>{S.meds--;Q.med.state='done';S.grain=(S.grain||0)+2;say('"You found the tonic? Here, take this grain. No — take it. I insist."',15);}});
  acts.push({t:'🪑 Sit and listen to an old story',fn:()=>{say(pick(['"The first year they held the Games, nobody believed they would hold a second."','"My sister knitted a scarf for a tribute once. They wore it on the stage. Nobody else noticed. We did."','"Hope is a stubborn weed. It grows through anything, given a crack."']),3);}});}
 if(n.role==='merchant'){
  acts.push({t:'⚖ Sell 2 food for 5 tokens',fn:()=>{if(S.food<2)return announce('You need 2 food.');S.food-=2;S.tokens+=5;lifePaintHud();say('"Fair trade." The scale agrees.',1);}});
  acts.push({t:'💊 Buy medicine (4 tokens)',fn:()=>{if(S.tokens<4)return announce('Not enough tokens.');S.tokens-=4;S.meds=(S.meds||0)+1;lifePaintHud();say('A small brown bottle. "Two spoons, not three."',1);}});
  if(r>=60)acts.push({t:'🤝 Ask for a discount for regulars',fn:()=>{S.tokens+=2;lifePaintHud();say('"For you? Here’s two back from last time. Don’t tell anyone."',1);}});}
 if(n.role==='peacekeeper'){
  acts.push({t:'🛡 Ask about the fence',fn:()=>say(r>=60?'He lowers his voice. "Patrols are thin before midday. You didn’t hear it from me."':'"The fence is there for your protection." He does not look at the fence.',r>=60?1:2)});
  acts.push({t:'Offer to carry the post bag (1 task)',fn:()=>{if(!lifeNeedAction())return;S.actions--;S.tokens+=2;lifePaintHud();say('You carry it to the hall and back. He nods, nearly human.',8);}});}
 if(n.role==='friend'){
  acts.push({t:'🏹 Spend time together (1 task)',fn:()=>{if(!lifeNeedAction())return;S.actions--;lifeSkill('hunt',.5);lifePaintHud();say(pick(['You sit on the rocks above the square and say nothing important for an hour. It is the best hour of the week.','You race to the well like you are ten. You lose. You claim you didn’t.']),7);}});
  if(r>=50)acts.push({t:'🫶 Ask them to look in on your family',fn:()=>{S.friendHelp=S.friendHelp||-9;if(S.day-S.friendHelp<3)return say('"I was there yesterday! They’re fine. Mostly."',0);S.friendHelp=S.day;for(const f of S.family)if(f.hp>0&&!f.taken){f.hunger=Math.min(100,f.hunger+30);f.hp=Math.min(f.maxhp,f.hp+6);}say('"Already on it. I’ll bring soup tonight."',2);}});}
 if(n.role==='hunter'){
  acts.push({t:'🏹 Go hunting together (1 task)',fn:()=>{if(!lifeNeedAction())return;S.actions--;const got=1+(Math.random()<.5+relOf(n.id)/250?1:0)+(Math.random()<.3?1:0);S.food+=got;lifeSkill('hunt',1);lifePaintHud();say(`Past the fence, two sets of quiet feet. You come back with ${got} food between you.`,6);}});
  if(r>=55)acts.push({t:'🪢 Learn a snare knot',fn:()=>{if(S.snareTip)return say('"You already know it. Practice it."',0);S.snareTip=1;lifeSkill('craft',1);say('"Loop, twist, tuck. Again. Again." By the tenth time your fingers know it.',3);}});}
 if(n.role==='kid'){
  acts.push({t:'🏃 Play tag',fn:()=>say(pick(['They shriek and run. You let them win. Mostly.','"You’re it!" You are it for a very long time.']),5)});
  if(S.tokens>0)acts.push({t:'🍬 Buy them a sweet (1 token)',fn:()=>{S.tokens--;lifePaintHud();say('They stare at the sweet like it is a miracle. Possibly it is.',8);}});}
 if(n.role==='teacher')acts.push({t:'📖 Ask for a lesson about wild plants (1 task)',fn:()=>{if(!lifeNeedAction())return;S.actions--;lifeSkill('forage',1);S.plantLesson=(S.plantLesson||0)+1;lifePaintHud();say('"Starwort: white, five points, mild. Duskberry: glossy, clustered — never." You copy it into the margins of your memory.',4);}});
 if(['worker','shopper','idler'].includes(n.role))acts.push({t:'🤲 Offer to help with their load (1 task)',fn:()=>{if(!lifeNeedAction())return;S.actions--;const pay=1+(Math.random()*2|0);S.tokens+=pay;lifePaintHud();say(`They press ${pay} token${pay>1?'s':''} on you, and a smile.`,6);}});
 acts.push({t:'Goodbye',alt:1,fn:closeTalkV2});
 openTalkBox(n.name,body,acts);}
function townChat(n){const S=LIFE;const D=Dof();const g=S.lastGames;
 const L={baker:['"Flour’s short again. Rye it is, for everyone."','"The trick is to let the dough rest. Same with people."'],peacekeeper:['"Quiet day. Keep it that way."','"Curfew’s at dark. That includes you."'],friend:['"If you get reaped, I’m volunteering to throw a rock at the escort’s hat."','"Meet me at the fence tomorrow? I found a patch of berries nobody’s touched."'],merchant:['"Everything has a price. Most of it is too high."','"Salt’s up, cloth is down, gossip is free."'],kid:['"Is it true the Capitol has food that changes color?"','"I can whistle with two fingers! Watch!"'],elder:['"These knees have seen sixty winters and want to see sixty-one."','"Sit down, you make my neck ache."'],hunter:['"Wind’s from the east. Good day to be quiet."','"Saw deer tracks by the creek. Big ones."'],teacher:['"The children ask why. I teach them how to spell it."','"Reading is a door. Most people forget it opens both ways."']}[n.role]||[`"Another day at ${D.work}."`,'"Did you hear the bell this morning?"','"Weather’s turning."','"My cousin swears the bread is smaller this month."'];
 let t=pick(L);if(g&&S.day-g.day<5)t+=g.winner&&g.winner.home?' "And a victor from our own streets! I still can’t believe it."':' "I keep thinking about the tributes."';if(S.victor)t+=' They glance at your new coat, then away.';return t;}
function townReactGames(homeWon){LIFE.townMood=homeWon?'win':'loss';if(LIFE.rel)for(const k in LIFE.rel)LIFE.rel[k]=Math.min(100,LIFE.rel[k]+(homeWon?2:1));}
function lifeFenceRisk(){const S=LIFE;const pkR=relOf('pk');const p=(townPhase()==='morning'?.06:.13)*(pkR>=60?.35:1);if(Math.random()<p){const fine=Math.min(S.tokens,2);S.tokens-=fine;relAdd('pk',-3);lifePaintHud();announce(`🛡 A patrol spots you at the fence. ${fine?`Fined ${fine} tokens.`:'A warning, this time.'}`);return true;}return false;}
{const st=document.createElement('style');st.textContent=`.relBar{height:7px;border-radius:5px;background:#0006;overflow:hidden;margin:4px 0 2px}.relBar i{display:block;height:100%;background:linear-gradient(90deg,#c0392b,#f5b942,#5ad17a)}.relW{font-size:12px;opacity:.85}#lifeTalk .who{color:#f5b942;font-weight:700;font-size:12px}`;document.head.appendChild(st);}
// ---- the bigger district hub ----
function startLifeHub(opts={}){if(!LIFE)return;audio();specCleanup();lifeTeardownWorld();lifeMode=true;lifeArena=false;lifeScene='hub';gameMode='life';practice=false;homeActive=false;paused=false;
 const D=Dof();FLAT=92;FLATY=.3;rebuildArena(D.biome,LIFE.seed|0);syncArenaSky();purgeCornucopias();if(zoneMesh)zoneMesh.visible=false;
 clearWorld();clearProjs();items.forEach(i=>scene.remove(i.m));items=[];decorateLifeHub();
 STORM_START=1e9;survK=0;hazActive=false;nextGiftT=1e9;time=40;zoneR=R;stopAnthem();
 const st=lifeStats(),look=lifeLook();
 player=makeEnt({name:LIFE.name,d:LIFE.d,hp:st.hp,spd:st.spd,str:st.str,stl:st.stl,look,weapon:'fists',pers:'player'},true);
 const H0=LIFE.spots[0];ents.push(player);player.x=opts.atHome?H0.x+1:-4;player.z=opts.atHome?H0.z+1.5:3;player.y=H(player.x,player.z);player.dir=opts.atHome?0:Math.PI*.9;yaw=player.dir+Math.PI;pitch=0;camMode='third';
 if(D.tag==='lumber'){player.weapon='axe';giveWeaponMesh(player.fig,'axe');}if(D.tag==='fish')player.rod=1;
 if(D.tag==='textiles')player.cloth=Math.min(CLOTH_MAX,(player.cloth||0)+1);if(D.tag==='mine'){player.scrap=Math.min(8,(player.scrap||0)+2);player.charcoal=Math.min(8,(player.charcoal||0)+1);}
 const seats=[[H0.x+2.2,H0.z+1.1],[H0.x-2.0,H0.z+.6],[H0.x+1.2,H0.z+2.4],[H0.x-1.4,H0.z+2.6]];
 LIFE.family.forEach((f,i)=>{if(f.hp<=0||f.taken)return;const bm=i===0?pick(['Casual_Male','Worker_Male','Casual3_Female','Cowboy_Female']):i===1?pick(['Casual3_Female','Casual_Male','Elf']):pick(['Witch','Worker_Male','Casual_Male']);
  const lk={model:bm,scale:f.rel.includes('sibling')?.86:f.rel==='grandparent'?.95:1,skin:pick(SKINS),hair:pick(HAIRS),cloth:PALETTES[(i+2)%PALETTES.length].c,acc:'none'};
  const npc=makeEnt({name:f.name,d:LIFE.d,hp:f.hp,spd:.7,str:.7,stl:.5,look:lk,weapon:'fists',pers:'hider'},false);
  npc.isLifeNpc=true;npc.lifeId=f.id;const sp=seats[i%seats.length];npc.homeX=sp[0];npc.homeZ=sp[1];npc.x=npc.homeX;npc.z=npc.homeZ;npc.y=H(npc.x,npc.z);npc.dir=rnd(0,6.28);ents.push(npc);});
 spawnTownNpcs();
 hideLifeUI();showGameUI();['campBtn','aidBtn','allyBtn'].forEach(id=>{if($(id))$(id).classList.add('hidden');});sponsorHud();
 lifePaintHud();setCam();renderer.domElement.style.display='block';running=true;updateCount();
 announce(opts.welcome||(LIFE.day===1?`First morning in District ${LIFE.d}. Your family is at home.`:`District ${LIFE.d} · Day ${LIFE.day}`));
 lifeSave();}
// ---- playable Training Center ----
const STATIONS=[
 {id:'archery',n:'Archery',ic:'🏹',x:-20,z:-10,type:'hit',weapon:'bow',ammo:12,dur:22,tg:[[-28,-15],[-30,-10],[-28,-5]],start:[-19,-10],face:-Math.PI/2,th:[1,3,5],desc:'Loose arrows at the straw targets before the horn. Each hit counts.',bonus:'Start the arena with a bow and arrows'},
 {id:'throw',n:'Knife throwing',ic:'🔪',x:0,z:-10,type:'hit',weapon:'throwknife',ammo:10,dur:20,tg:[[-3,-18],[0,-18.5],[3,-18]],start:[0,-11],face:Math.PI,th:[1,3,5],desc:'Throw knives at the targets. T or the THROW button throws; attack also works.',bonus:'Start with throwing knives'},
 {id:'melee',n:'Melee drills',ic:'⚔️',x:20,z:-10,type:'hit',weapon:'sword',ammo:0,dur:16,tg:[[18.6,-12.2],[21.4,-12.2]],start:[20,-10.3],face:Math.PI,th:[60,140,240],dmg:1,desc:'Hit the drill dummies as hard and as often as you can.',bonus:'Melee hits land harder'},
 {id:'climb',n:'Climbing wall',ic:'🧗',x:-20,z:6,type:'timing',band:[60,76],speed:1100,desc:'Grab each hold when the marker is in the bright band. Three holds.',bonus:'Climb longer before tiring'},
 {id:'fire',n:'Fire-making',ic:'🔥',x:0,z:6,type:'timing',band:[44,58],speed:900,desc:'Strike the flint when the spark meter peaks. Three strikes.',bonus:'Start with wood and charcoal'},
 {id:'snare',n:'Snares & knots',ic:'🪢',x:20,z:6,type:'timing',band:[30,44],speed:1250,desc:'Pull each knot tight at the right moment. Three knots.',bonus:'Start with rope'},
 {id:'plants',n:'Plant identification',ic:'🌿',x:-20,z:20,type:'quiz',desc:'The trainer lays out leaves, roots, and berries. Pick the safe one.',bonus:'Start with medicine; foraging is safer'},
 {id:'camo',n:'Camouflage',ic:'🎨',x:0,z:20,type:'timing',band:[48,60],speed:1500,desc:'Mud, moss, and stillness. Freeze when the marker is in the band.',bonus:'Harder to spot in the arena'},
 {id:'weights',n:'Strength & weights',ic:'🏋️',x:20,z:20,type:'mash',dur:5,th:[12,22,32],desc:'Lift! Tap LIFT (or Space) as fast as you can for five seconds.',bonus:'More health at the start'}];
const TRAIN_DAYS=3,TRAIN_PER_DAY=3;
function stars(n){return '★'.repeat(n)+'☆'.repeat(3-n);}
function trainStationNear(e,d=3.6){let b=null,bd=d;for(const s of STATIONS){const q=Math.hypot(e.x-s.x,e.z-s.z);if(q<bd){bd=q;b=s;}}return b;}
function lifeResetGamesPrep(){if(!LIFE)return;LIFE.trainRes={};LIFE.trainDay=1;LIFE.trainLeft=TRAIN_PER_DAY;LIFE.preAllies=[];LIFE.rivals=null;LIFE.trainScore=0;}
function trainRivals(){if(LIFE.rivals&&LIFE.rivals.length)return LIFE.rivals;const R=[];const used=new Set([LIFE.name,LIFE.partner&&LIFE.partner.name]);
 for(let d=1;d<=12;d++){if(d===LIFE.d)continue;for(let k=0;k<2;k++){let nm;do{nm=pick(FIRST)+' '+pick(SURNAMES);}while(used.has(nm));used.add(nm);R.push({name:nm,d,career:d<=2||d===4,best:pick(STATIONS).id,look:aiLook([])});}}
 LIFE.rivals=R;return R;}
function lifeStartTrainingCenter(){if(!LIFE)return;audio();specCleanup();closeLifeTalk();hideLifeSkip();lifeTeardownWorld();
 LIFE.phase='trainingCenter';if(!LIFE.trainRes)lifeResetGamesPrep();if(!LIFE.trainDay){LIFE.trainDay=1;LIFE.trainLeft=TRAIN_PER_DAY;}lifeSave();
 lifeMode=true;lifeArena=false;lifeScene='training';gameMode='life';practice=false;homeActive=false;paused=false;
 FLAT=60;FLATY=.3;rebuildArena('urban',(LIFE.seed^0x7a11)|0);syncArenaSky();purgeCornucopias();if(zoneMesh)zoneMesh.visible=false;clearWorld();clearProjs();items.forEach(i=>scene.remove(i.m));items=[];
 STORM_START=1e9;survK=0;hazActive=false;nextGiftT=1e9;time=40;zoneR=R;stopAnthem();
 const g=new THREE.Group();g.name='trainingCenter';lifeHubG=g;const Y=FLATY;
 const floor=new THREE.Mesh(new THREE.BoxGeometry(66,.2,50),new THREE.MeshStandardMaterial({color:0x5a5e66,roughness:.8}));floor.position.set(0,Y-.05,4);floor.receiveShadow=true;g.add(floor);
 const wallM=new THREE.MeshStandardMaterial({color:0x2e3440,roughness:.6,metalness:.2}),trim=new THREE.MeshStandardMaterial({color:0xc9a227,roughness:.4,metalness:.6});
 for(const [x,z,w,d] of[[0,-21,66,1],[0,29,66,1],[-33,4,1,50],[33,4,1,50]]){addBox(g,x,Y+4,z,w,8,d,wallM);obstacles.push(...wallObs(x,z,w,d));}
 addBox(g,0,Y+5.2,-19.6,30,.3,2.4,trim);addBox(g,0,Y+4.4,-20.2,30,1.4,1.2,new THREE.MeshStandardMaterial({color:0x1a1d24}));
 for(let i=0;i<6;i++){const gm=makeFigure({model:pick(['Casual_Male','Kimono_Male','Witch','Casual3_Female']),scale:.95,skin:pick(SKINS),hair:pick(HAIRS),cloth:0x4a2a6a,acc:'none'});gm.position.set(-12+i*4.8,Y+5.35,-20.3);gm.rotation.y=0;g.add(gm);}
 placeSign(g,0,-19.4,Y+7,'Gamemakers’ gallery');
 const mats={};for(const s of STATIONS){placeSign(g,s.x,s.z-3.6,Y+3.8,s.ic+' '+s.n);const pad=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,.06,24),new THREE.MeshStandardMaterial({color:0x3a4a5a,roughness:.9,transparent:true,opacity:.85}));pad.position.set(s.x,Y+.06,s.z);g.add(pad);
  if(s.id==='climb'){addBox(g,s.x-4,Y+3,s.z,1,6,6,new THREE.MeshStandardMaterial({color:0x6a5040}));for(let k=0;k<10;k++)addBox(g,s.x-3.4,Y+.6+k*.55,s.z-2+(k%3)*1.6,.2,.2,.3,trim);}
  if(s.id==='fire'){for(let k=0;k<5;k++)addBox(g,s.x+rnd(-1,1),Y+.15,s.z+rnd(-1,1),.8,.12,.12,new THREE.MeshStandardMaterial({color:0x6b4a2b}));}
  if(s.id==='weights'){addBox(g,s.x,Y+.9,s.z-1.6,2.4,.1,.1,new THREE.MeshStandardMaterial({color:0x888888,metalness:.8}));for(const k of[-1.2,1.2])addBox(g,s.x+k,Y+.9,s.z-1.6,.12,.6,.6,new THREE.MeshStandardMaterial({color:0x222222}));}
  if(s.id==='plants'){for(let k=0;k<6;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(.25,6,5),new THREE.MeshStandardMaterial({color:pick([0x2d5a30,0x6a2a5a,0x3a6a34,0x8a2a2a,0xc8c040])}));m.position.set(s.x-1.5+k*.6,Y+.95,s.z-1.4);g.add(m);}addBox(g,s.x,Y+.4,s.z-1.4,4,.8,1,new THREE.MeshStandardMaterial({color:0x6b4a2b}));}
  if(s.id==='camo'){for(let k=0;k<4;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(.9,7,6),new THREE.MeshStandardMaterial({color:pick([0x3a5a30,0x4a3a28,0x2a4a2a])}));m.position.set(s.x-2.5+k*1.7,Y+.5,s.z-2.4);g.add(m);}}
  if(s.id==='snare'){addBox(g,s.x,Y+1,s.z-1.6,.12,2,.12,new THREE.MeshStandardMaterial({color:0x6b4a2b}));addBox(g,s.x,Y+1.9,s.z-1.2,.05,.05,.9,new THREE.MeshStandardMaterial({color:0xd8c890}));}}
 scene.add(g);worldExtras.push(g);buildGrid();
 for(const s of STATIONS)if(s.tg){s._d=s.tg.map(([x,z])=>{const d=spawnDummy(x,z);d.station=s.id;return d;});}
 const st=lifeStats();player=makeEnt({name:LIFE.name,d:LIFE.d,hp:st.hp,spd:st.spd,str:st.str,stl:st.stl,look:lifeLook(),weapon:'fists',pers:'player'},true);ents.push(player);player.x=0;player.z=-1;player.y=H(0,-1);player.dir=Math.PI;yaw=player.dir+Math.PI;pitch=0;camMode='third';
 const RV=trainRivals();const nR=isTouch?8:12;const show=[...RV.filter(r=>r.career).slice(0,4),...RV.filter(r=>!r.career).slice(0,nR-4)];
 const pr=LIFE.partner;if(pr)show.unshift({name:pr.name,d:LIFE.d,career:pr.career,best:'melee',look:{model:'Casual3_Female',scale:.98,skin:pick(SKINS),hair:pick(HAIRS),cloth:PALETTES[LIFE.d%PALETTES.length].c,acc:'none'},partner:1});
 show.forEach((r,i)=>{const e=makeEnt({name:r.name,d:r.d,hp:90,spd:.8,str:1,stl:.5,look:r.look,weapon:'fists',pers:'hider'},false);e.isLifeNpc=true;e.rival=r;const s=STATIONS[i%STATIONS.length];e.homeX=s.x+rnd(-2.5,2.5);e.homeZ=s.z+rnd(1.5,3);e.x=e.homeX;e.z=e.homeZ;e.y=H(e.x,e.z);e.dir=rnd(0,6.28);e._wt=rnd(6,14);ents.push(e);});
 hideLifeUI();showGameUI();['campBtn','aidBtn','allyBtn'].forEach(id=>{if($(id))$(id).classList.add('hidden');});sponsorHud();updateCount();
 trainPaintHud();setCam();renderer.domElement.style.display='block';running=true;showLifeSkip(()=>trainSkipAll());
 announce(LIFE.trainDay===1?'The Training Center. Nine stations, three days, and everyone watching everyone.':`Training day ${LIFE.trainDay} of ${TRAIN_DAYS}.`);lifeSave();}
function wallObs(x,z,w,d){const o=[];const n=Math.max(1,Math.round(Math.max(w,d)/2));for(let i=0;i<n;i++){const t=(i+.5)/n-.5;o.push({x:x+(w>d?t*w:0),z:z+(d>w?t*d:0),r:1.1,b:1,h:8});}return o;}
function trainSum(){const r=LIFE.trainRes||{};let s=0;for(const k in r)s+=r[k];return s/3;}
function trainPaintHud(){const el=$('lifeHud');if(!el||!LIFE)return;const r=LIFE.trainRes||{};const tot=Object.values(r).reduce((a,b)=>a+b,0);
 el.textContent=`Training Center · Day ${LIFE.trainDay}/${TRAIN_DAYS} · ${LIFE.trainLeft} station${LIFE.trainLeft===1?'':'s'} left today · ★ ${tot}/27${(LIFE.preAllies||[]).length?' · 🤝 '+LIFE.preAllies.length:''}`;el.classList.remove('hidden');}
function trainHint(){if(trainRun){const t=trainRun;return t.st.type==='hit'?`${t.st.ic} ${Math.ceil(t.t)}s · hits ${t.hits}${t.st.dmg?' · '+Math.round(t.score)+' dmg':''}${t.st.ammo?' · '+(player.ammo||0)+' left':''}`:'';}
 const n=lifeTalkNear(),s=trainStationNear(player);
 if(n&&(!s||Math.hypot(n.x-player.x,n.z-player.z)<1.8)){setUseLabel('TALK');return (isTouch?'Tap TALK — ':'Press E — talk to ')+n.name+` (D${n.d})`;}
 if(s){setUseLabel('USE');const b=(LIFE.trainRes||{})[s.id];return (isTouch?'Tap USE — ':'Press E — ')+s.ic+' '+s.n+(b!=null?' '+stars(b):'');}
 setUseLabel('');return isTouch?'Walk to a station, or talk to the other tributes':'Walk to a station (E), or talk to the other tributes';}
function trainInteract(){if(trainRun)return true;const n=lifeTalkNear(),s=trainStationNear(player);if(n&&(!s||Math.hypot(n.x-player.x,n.z-player.z)<1.8)){lifeOpenTalk(n);return true;}if(s){trainOpenStation(s);return true;}announce('Walk up to a station to train.');return true;}
function trainOpenStation(s){const b=(LIFE.trainRes||{})[s.id];if(LIFE.trainLeft<=0){openTalkBox(s.ic+' '+s.n,'<p>That’s all for today. The trainers are packing up.</p>',[{t:'End the day',fn:()=>{closeLifeTalk();trainNextDay();}}]);return;}
 openTalkBox(s.ic+' '+s.n,`<p>${s.desc}</p><p>Best so far: <b>${b!=null?stars(b):'—'}</b></p><p class="small">Arena bonus at ★★: ${s.bonus}</p>`,[{t:'▶ Start',fn:()=>{closeLifeTalk();trainBegin(s);}},{t:'Not now',alt:1,fn:closeLifeTalk}]);}
let trainMiniRaf=0;
function trainBegin(s){if(trainRun)return;trainRun={st:s,t:s.dur||10,hits:0,score:0,tries:[],presses:0};
 if(s.type==='hit'){player.x=s.start[0];player.z=s.start[1];player.y=H(player.x,player.z);player.dir=s.face;yaw=s.face+Math.PI;pitch=s.weapon==='bow'?.04:0;trainRun.prevW=player.weapon;player.weapon=s.weapon;player.ammo=s.ammo||(WEAPONS[s.weapon].ammoN||0);setWeaponModel();giveWeaponMesh(player.fig,s.weapon);announce(`${s.ic} Go! ${s.dur} seconds.`);return;}
 if(s.type==='quiz'){trainQuiz(0);return;}
 if(s.type==='mash'){trainRun.t=s.dur;trainRun.started=false;openTalkBox(s.ic+' '+s.n,`<p>${s.desc}</p><div id="lifeMini"><div class="score" id="trScore" style="font-size:22px">Ready…</div></div>`,[{t:'💪 LIFT',fn:()=>trainPress()}]);
  const kd=e=>{if(!trainRun||trainRun.st!==s){removeEventListener('keydown',kd);return;}if(e.code==='Space'){e.preventDefault();trainPress();}};addEventListener('keydown',kd);return;}
 trainTimingTry();}
function trainTimingTry(){const R=trainRun,s=R.st;const band=s.band;const n=R.tries.length+1;
 openTalkBox(s.ic+' '+s.n,`<p>${s.desc}</p><div id="lifeMini"><div class="track" id="trTrack"><div class="ok" style="left:${band[0]}%;width:${band[1]-band[0]}%"></div><div class="mark" id="trMark" style="left:0%"></div></div><div class="score" id="trScore">Try ${n} of 3 — tap the bar or press Space</div></div>`,[{t:'⏱ NOW',fn:()=>trainTimingHit()}]);
 const tr=$('trTrack');if(tr)tr.onclick=ev=>{ev.stopPropagation();trainTimingHit();};
 R.t0=performance.now();R.armed=true;cancelAnimationFrame(trainMiniRaf);const tick=now=>{if(!trainRun||!trainRun.armed)return;const p=((now-R.t0)/s.speed)%2;const x=p<1?p*100:(2-p)*100;R.x=x;const m=$('trMark');if(m)m.style.left=x+'%';trainMiniRaf=requestAnimationFrame(tick);};trainMiniRaf=requestAnimationFrame(tick);
 if(!R.kd){R.kd=e=>{if(!trainRun||trainRun.st.type!=='timing')return;if(e.code==='Space'||e.code==='Enter'){e.preventDefault();trainTimingHit();}};addEventListener('keydown',R.kd);}}
function trainTimingHit(x){const R=trainRun;if(!R||!R.armed)return;R.armed=false;cancelAnimationFrame(trainMiniRaf);const s=R.st;if(x==null)x=R.x||0;const [a,b]=s.band;const mid=(a+b)/2;const pts=x>=a&&x<=b?3:Math.abs(x-mid)<(b-a)/2+10?2:Math.abs(x-mid)<(b-a)/2+22?1:0;R.tries.push(pts);
 const sc=$('trScore');if(sc)sc.textContent=pts===3?'Perfect!':pts===2?'Good.':pts===1?'Shaky.':'Missed.';
 if(R.tries.length>=3)setTimeout(()=>trainEnd(Math.round(R.tries.reduce((p,q)=>p+q,0)/3)),450);else setTimeout(()=>{if(trainRun===R)trainTimingTry();},500);}
function trainPress(){const R=trainRun;if(!R||R.st.type!=='mash')return;if(!R.started){R.started=true;R.t=R.st.dur;}R.presses++;const sc=$('trScore');if(sc)sc.textContent=`${R.presses} lifts · ${Math.max(0,R.t).toFixed(1)}s`;}
function trainQuiz(i){const R=trainRun;const qs=R.qs||(R.qs=PLANTS.slice().sort(()=>Math.random()-.5).slice(0,3));const q=qs[i];if(!q){trainEnd(R.tries.reduce((a,b)=>a+b,0));return;}
 let opts=q.o.slice().sort(()=>Math.random()-.5);const hint=(LIFE.plantLesson||0)>0||(LIFE.skills.forage||0)>=3;
 openTalkBox('🌿 Plant identification',`<p>Question ${i+1} of 3: <b>${q.q}</b></p>${hint?'<p class="small">Your lessons back home help — one wrong answer is crossed out.</p>':''}`,opts.filter((o,k)=>!(hint&&!o[1]&&opts.findIndex(z=>!z[1])===k)).map(o=>({t:o[0],fn:()=>{R.tries.push(o[1]);announce(o[1]?'Correct.':'The trainer shakes her head.');trainQuiz(i+1);}})));}
function trainOnHit(d,dmg){const R=trainRun;if(!R||R.st.type!=='hit'||!d.station||d.station!==R.st.id)return;R.hits++;R.score+=dmg;}
function trainStep(dt){const R=trainRun;
 for(const e of ents){if(!e.rival)continue;e._wt-=dt;if(e._wt<=0){e._wt=rnd(8,16);const s=pick(STATIONS);e.homeX=s.x+rnd(-2.5,2.5);e.homeZ=s.z+rnd(1.5,3);}}
 if(!R)return;
 if(R.st.type==='hit'){R.t-=dt;const out=R.st.ammo&&(player.ammo||0)<=0&&!projs.some(p=>p.owner===player);if(R.t<=0||out){const th=R.st.th,v=R.st.dmg?R.score:R.hits;trainEnd(v>=th[2]?3:v>=th[1]?2:v>=th[0]?1:0);}}
 if(R.st.type==='mash'&&R.started){R.t-=dt;const sc=$('trScore');if(sc)sc.textContent=`${R.presses} lifts · ${Math.max(0,R.t).toFixed(1)}s`;if(R.t<=0){const th=R.st.th;trainEnd(R.presses>=th[2]?3:R.presses>=th[1]?2:R.presses>=th[0]?1:0);}}}
function trainEnd(st){const R=trainRun;if(!R)return;trainRun=null;cancelAnimationFrame(trainMiniRaf);if(R.kd)removeEventListener('keydown',R.kd);const s=R.st;st=Math.max(0,Math.min(3,st|0));
 if(s.type==='hit'){player.weapon=R.prevW||'fists';player.ammo=0;setWeaponModel();giveWeaponMesh(player.fig,player.weapon);}
 LIFE.trainRes=LIFE.trainRes||{};const prev=LIFE.trainRes[s.id];LIFE.trainRes[s.id]=Math.max(prev??0,st);LIFE.trainLeft=Math.max(0,LIFE.trainLeft-1);
 if(st>=2)LIFE.favor=Math.min(100,(LIFE.favor||20)+st);lifeSave();trainPaintHud();
 const watchers=st>=3?'A Gamemaker in the gallery leans forward.':st>=2?'A few tributes stop to watch.':st>=1?'Nobody looks up.':'Someone at the next station snickers.';
 openTalkBox(s.ic+' '+s.n,`<p style="font-size:24px;text-align:center;color:#f5b942">${stars(st)}</p><p>${watchers}</p>${prev!=null&&prev>st?`<p class="small">Your best stays ${stars(prev)}.</p>`:''}`,[{t:LIFE.trainLeft>0?'Continue':'End the day',fn:()=>{closeLifeTalk();trainAfterTurn();}}]);}
function trainAfterTurn(){if(LIFE.trainLeft<=0)trainNextDay();}
function trainNextDay(){if(LIFE.trainDay>=TRAIN_DAYS){trainFinishCenter();return;}LIFE.trainDay++;LIFE.trainLeft=TRAIN_PER_DAY;lifeSave();
 openLifeStory('Night in the tower',`<p>Dinner on plates too large for the food. ${Ment().n} reads your scores off a napkin and says nothing for a while, then: "${pick(['Better. Not good. Better.','Pick one thing tomorrow and do it twice.','You were watched today. Act like you know it.'])}"</p><p>Training day ${LIFE.trainDay} of ${TRAIN_DAYS} tomorrow.</p>`,[{t:'Back to the Training Center',fn:()=>lifeStartTrainingCenter()}],{skip:()=>lifeStartTrainingCenter()});}
function trainSkipAll(){if(trainRun)trainEnd(1);closeLifeTalk();const r=LIFE.trainRes=LIFE.trainRes||{};const left=STATIONS.filter(s=>r[s.id]==null);let n=Math.max(0,Math.min(left.length,5-Object.keys(r).length));for(const s of left.sort(()=>Math.random()-.5).slice(0,n))r[s.id]=1+(Math.random()<.4?1:0);trainFinishCenter();}
function trainFinishCenter(){hideLifeSkip();closeLifeTalk();running=false;LIFE.trainDay=TRAIN_DAYS;LIFE.trainLeft=0;lifeSave();const r=LIFE.trainRes||{};
 const list=STATIONS.filter(s=>r[s.id]!=null).map(s=>`${s.ic} ${s.n} ${stars(r[s.id])}`).join('<br>')||'You barely trained.';
 openLifeStory('Training is over',`<p>Three days of straw targets and sore hands.</p><p>${list}</p>${(LIFE.preAllies||[]).length?`<p>🤝 You leave with ${LIFE.preAllies.map(a=>a.name+' (D'+a.d+')').join(' and ')} on your side — for now.</p>`:''}<p>Tomorrow: a private session with the Gamemakers.</p>`,[{t:'Go to the private session',fn:()=>{lifeTeardownWorld();lifeStartTraining();}}],{skip:()=>{lifeTeardownWorld();lifeStartTraining();}});}
function rivalTalk(e){const r=e.rival;const best=STATIONS.find(s=>s.id===r.best);const mine=Math.max(0,...Object.values(LIFE.trainRes||{}));const already=(LIFE.preAllies||[]).some(a=>a.name===r.name);
 const line=r.partner?pick(['"Whatever happens in there… I’m glad it’s you from home."','"I keep counting exits. There aren’t any."']):r.career?pick(['"Enjoy the straw targets. They don’t hit back."','"Watch closely. You’ll see me again, briefly."']):pick(['"I’ve never held a real knife before this week."','"The food here is the best I’ve ever eaten. Isn’t that awful?"','"Stay away from the ones from 1 and 2. They’ve done this before."']);
 const acts=[];if(!already)acts.push({t:'🤝 Propose an alliance',fn:()=>{const p=r.partner?.85:Math.min(.85,.22+mine*.12+relBonus(r)-(r.career&&!(LIFE.d<=2||LIFE.d===4)?.2:0));LIFE.preAllies=LIFE.preAllies||[];
  if(LIFE.preAllies.length>=2){openTalkBox(r.name,'<p>"You’ve already got friends. Too many cooks."</p>',[{t:'Fair',fn:closeLifeTalk}]);return;}
  if(Math.random()<p||LIFE._forceAlly){LIFE.preAllies.push({name:r.name,d:r.d});lifeSave();trainPaintHud();openTalkBox(r.name,`<p>${r.name} studies you, then nods. "Find me at the start. Not in the middle — at the edge."</p>`,[{t:'Deal',fn:closeLifeTalk}]);}
  else openTalkBox(r.name,`<p>${r.career?'A laugh. "Train harder."':'"I… I don’t think so. Sorry."'}</p>`,[{t:'Step back',fn:closeLifeTalk}]);}});
 acts.push({t:'Step back',alt:1,fn:closeLifeTalk});
 openTalkBox(r.name+` · District ${r.d}`,`<div class="who">${r.partner?'Your district partner':r.career?'Career tribute':'Tribute'} · best at ${best.ic} ${best.n}</div><p>${line}</p>${already?'<p>🤝 Allied</p>':''}`,acts);}
function relBonus(r){return 0;}
function trainArenaApply(P,L){const r=L.trainRes||{};if(!P)return;const two=k=>(r[k]||0)>=2;
 if(two('archery')&&(P.weapon==='fists'||P.weapon==='knife')){P.weapon='bow';P.ammo=(WEAPONS.bow.ammoN||8)+4;if(P.isPlayer)setWeaponModel();}
 else if(two('throw')&&P.weapon==='fists'){P.weapon='throwknife';P.ammo=WEAPONS.throwknife.ammoN||5;if(P.isPlayer)setWeaponModel();}
 if(r.melee)P.str*=1+r.melee*.05;if(r.weights){P.maxhp+=r.weights*6;P.hp=P.maxhp;}if(r.camo)P.stl=Math.min(1,(P.stl||.5)+r.camo*.06);
 if(two('fire')){P.wood=Math.min(woodMax(P),(P.wood||0)+3);P.charcoal=(P.charcoal||0)+1;}if(two('snare'))P.rope=(P.rope||0)+1;if(two('plants'))P.meds=(P.meds||0)+1;if(r.climb)P.climbStam=100+r.climb*15;}
function trainAfterSpawn(opts){const L=opts.life;if(!L||!LIFE)return;const R=LIFE.rivals||[];const byD={};for(const r of R)(byD[r.d]=byD[r.d]||[]).push(r);
 for(const e of ents){if(e.isPlayer||e.isDummy)continue;if(e.d===LIFE.d&&LIFE.partner){e.name=LIFE.partner.name;refreshTag(e);continue;}const q=byD[e.d]&&byD[e.d].shift();if(q){e.name=q.name;refreshTag(e);if((LIFE.preAllies||[]).some(a=>a.name===q.name)){joinTeam(e,player);}}}}
// ---- Victory Tour ----
const TOUR_SCENE={rich:['Flower petals on the platform, a band in matching coats, and a crowd that cheers on the beat.','Polished stone, banners, and a mayor who shakes your hand like a contract.'],mid:['Work clothes under borrowed scarves. The applause is real, but tired.','A crowd that came straight from the shift whistle. Some of them are still holding tools.'],poor:['Thin faces packed into a square smaller than yours. Peacekeepers outnumber the bunting.','Rain, a sagging stage, and a silence that listens harder than any cheering.']};
function tourWealth(d){return d<=2?'rich':d<=6?'mid':'poor';}
function lifeStartTour(){const S=LIFE;S.victor=1;S.phase='tour';const others=[];for(let d=12;d>=1;d--)if(d!==S.d)others.push(d);
 const fallen=others.filter(()=>Math.random()<.5);const stops=[...new Set([...fallen.slice(0,3),...others])].slice(0,5).sort((a,b)=>b-a);
 S.tour={stops,i:0,favor:Math.round(S.favor||40),unrest:10,log:[],done:false};lifeSave();
 openLifeStory('The Victory Tour',`<p>Six months later, the Capitol sends a train. A victor is supposed to be seen — in every district that lost someone to make you one.</p><p>Stops: ${stops.map(d=>'District '+d).join(' → ')} → the Capitol.</p><p>${LIFE_ESCORT.n} has already planned your smiles. ${Ment().n} has already planned to drink through most of them.</p>`,[{t:'Board the tour train',fn:()=>startLifeTrain('tour')}],{skip:()=>startLifeTrain('tour')});}
function tourNextStop(){const S=LIFE,T=S.tour;if(!T)return lifeStartTour();closeLifeTalk();hideLifeSkip();running=false;
 if(T.i>=T.stops.length)return tourCapitol();const d=T.stops[T.i];const D=DISTRICTS[d-1];const w=tourWealth(d);const fam=T.i%2===0;
 openLifeStory(`District ${d} · ${D.n}`,`<div class="who">Victory Tour · stop ${T.i+1} of ${T.stops.length}</div><p>${pick(TOUR_SCENE[w])}</p>${fam?`<p>On a raised platform to the side stand the families of District ${d}’s two tributes. One of them holds a folded coat that you recognize from the arena.</p>`:''}<p>${LIFE_ESCORT.n} presses a card into your hand. The words on it were written in the Capitol.</p>`,[
  {t:'📜 Read the card, word for word',fn:()=>tourSpeech('card')},
  {t:`🕯 Speak about District ${d}’s fallen tributes by name`,fn:()=>tourSpeech('honor')},
  {t:'🏠 Talk about home and what the Games cost',fn:()=>tourSpeech('heart')}],{skip:()=>tourSpeech('card')});}
function tourSpeech(k){const S=LIFE,T=S.tour,d=T.stops[T.i];const w=tourWealth(d);
 const fx={card:{f:6,u:-2,r:-1,txt:'The words come out smooth and empty. The crowd applauds when the card tells them to.'},honor:{f:-3,u:6,r:6,txt:'You say their names. The square goes so quiet you can hear the flags. Somewhere at the back, a woman starts to cry and does not stop.'},heart:{f:2,u:2,r:3,txt:'You talk about kitchen tables and long winters. People nod. A few of them look surprised to be spoken to.'}}[k];
 T.favor=Math.max(0,Math.min(100,T.favor+fx.f+(w==='rich'&&k==='card'?3:0)));T.unrest=Math.max(0,Math.min(100,T.unrest+fx.u+(w==='poor'&&k!=='card'?3:0)));S.repute=(S.repute||0)+fx.r;
 const ev=w==='poor'||k==='honor';T.log.push({d,k});lifeSave();
 const after=ev?`<p>As you step back, an old man in the front row takes off his cap and holds it to his chest. Then another. Then a whole row. The Peacekeepers start moving.</p>`:`<p>The mayor presents you with a plaque. It is heavier than it looks.</p>`;
 openLifeStory(`District ${d}`,`<p>${fx.txt}</p>${after}<p class="small">Capitol favor ${T.favor} · District unrest ${T.unrest}</p>`,ev?[
  {t:'Nod to them, slowly',fn:()=>{T.unrest=Math.min(100,T.unrest+5);T.favor=Math.max(0,T.favor-4);tourAfterStop('You nod. The caps stay raised until the curtain falls. Backstage, nobody will meet your eyes.');}},
  {t:'Look away and wave to the cameras',fn:()=>{T.favor=Math.min(100,T.favor+3);tourAfterStop('You wave. The caps go back on heads. The Peacekeepers stop moving. It feels like losing something.');}}]:
  [{t:'Back to the train',fn:()=>tourAfterStop('')}],{skip:()=>tourAfterStop('')});}
function tourAfterStop(msg){const T=LIFE.tour;T.i++;lifeSave();if(msg)announce(msg);if(T.i>=T.stops.length)return tourCapitol();startLifeTrain('tour');}
function tourMontage(){const T=LIFE.tour;while(T.i<T.stops.length){T.log.push({d:T.stops[T.i],k:'card'});T.favor=Math.min(100,T.favor+3);T.i++;}lifeSave();tourCapitol();}
function tourCapitol(){const S=LIFE,T=S.tour;closeLifeTalk();hideLifeSkip();lifeTeardownWorld();running=false;
 openLifeStory('The Capitol celebration',`<p>A mansion with a ceiling painted like a sky that never rains. Tables of food you cannot name, and people who eat it like it is nothing.</p><p>${LIFE_GAME.n} raises a glass to you from across the hall. ${T.unrest>30?'Someone mentions, too casually, how lively the districts were this tour.':'Everyone agrees the tour was lovely.'}</p>`,[
  {t:'💃 Dance and charm the sponsors',fn:()=>tourEnd('charm')},{t:'🌙 Slip out to the balcony',fn:()=>tourEnd('balcony')},{t:'🍷 Ask the Head Gamemaker about next year',fn:()=>tourEnd('gm')}],{skip:()=>tourEnd('charm')});}
function tourEnd(k){const S=LIFE,T=S.tour;if(k==='charm')T.favor=Math.min(100,T.favor+8);if(k==='gm')S.gmChat=1;T.done=true;S.favor=T.favor;S.phase='life';S.victor=1;S.tourDone=(S.tourDone||0)+1;lifeSave();
 const end=k==='balcony'?'The city glitters below like a jewelry case. You count the dark spaces between the lights.':k==='gm'?`${LIFE_GAME.n} smiles. "Next year? Next year you get to help. Victors mentor. Did nobody tell you?"`:'You dance until your feet ache and smile until your face does.';
 openLifeStory('Home again',`<p>${end}</p><p>The train brings you back to District ${S.d} and a house in the Victors’ Village with too many rooms.</p><p>Capitol favor ${T.favor} · unrest you stirred ${T.unrest}${T.unrest>40?' — some people at home will thank you for it quietly. Others will not.':''}</p><p><b>From now on, at each reaping you will be your district’s mentor.</b></p>`,[{t:'Go home to the Victors’ Village',fn:()=>startLifeHub({atHome:true,welcome:'The Victors’ Village. Quiet, clean, and very large.'})}],{skip:()=>startLifeHub({atHome:true})});}
// ---- Mentoring ----
const MENTOR_GIFTS=[{k:'food',n:'🍞 Food parcel',c:15},{k:'drink',n:'💧 Water',c:15},{k:'meds',n:'💊 Medicine',c:35},{k:'bandages',n:'🩹 Bandages',c:20},{k:'knife',n:'🔪 Knife',c:30},{k:'spear',n:'🗡 Spear',c:40},{k:'bow',n:'🏹 Bow',c:55},{k:'rope',n:'🪢 Rope',c:12}];
const MENTOR_TIPS=[{k:'hide',n:'🤫 "Hide tonight"'},{k:'water',n:'💧 "Find water"'},{k:'fight',n:'⚔ "Take the fight"'},{k:'run',n:'🏃 "Run, now"'}];
function lifeMentorReaping(){const S=LIFE;S.phase='mentorReap';lifeSave();running=false;closeLifeSheet();closeLifeTalk();const career=S.d<=2||S.d===4;
 const mk=g=>{const vol=career&&Math.random()<.7;return {name:reapName(),g,career:vol,vol,trait:vol?'confident':pick(['scared','stubborn','clever','quiet']),adv:null,focus:null};};
 const ms=[mk('f'),mk('m')];S.mentor={mentees:ms,money:Math.round(20+(S.favor||30)*.4),cycle:(S.mentor&&S.mentor.cycle||0)+1,gifts:0};S.mentorCycles=(S.mentorCycles||0)+1;lifeSave();
 openLifeStory('The reaping — from the stage',`<div class="who">District ${S.d} · Day ${S.day}</div><p>This year you sit on the stage, in the victors’ chairs, and watch the bowls instead of fearing them.</p>${ms.map(m=>`<p>${m.g==='f'?'Girls’ bowl':'Boys’ bowl'}: <b>${m.name}</b>${m.vol?' — a volunteer pushes forward and takes the place':''}.</p>`).join('')}<p>${LIFE_ESCORT.n} turns to you with a bright, practiced face. "Your tributes, mentor."</p>`,[{t:'Board the train as their mentor',fn:()=>{S.phase='mentorTrain';lifeSave();startLifeTrain('mentor');}}],{skip:()=>{S.phase='mentorTrain';lifeSave();startLifeTrain('mentor');}});}
function menteeTalk(e){const M=LIFE.mentor;const m=M.mentees[e.mentee.idx];const line={scared:'"I can’t stop shaking. Is that normal? Tell me that’s normal."',stubborn:'"I don’t need a speech. I need something that works."',clever:'"What do the Gamemakers actually want? Not the official answer."',quiet:'They watch the window and wait for you to talk first.',confident:'"I trained for this. Just keep the sponsors happy and stay out of my way."'}[m.trait];
 if(!m.adv){openTalkBox(m.name,`<div class="who">Your tribute · ${m.trait}${m.vol?' · volunteer':''}</div><p>${line}</p><p>What advice do you give?</p>`,[
  {t:'"Edges and water. Don’t go to the middle."',fn:()=>mentorAdvise(e,'survive')},{t:'"Be someone the sponsors remember."',fn:()=>mentorAdvise(e,'sponsor')},{t:'"Show the Gamemakers one real skill."',fn:()=>mentorAdvise(e,'train')},{t:'Later',alt:1,fn:closeLifeTalk}]);return;}
 if(!m.focus){openTalkBox(m.name,`<p>"And in training? What should I spend the days on?"</p>`,[
  {t:'⚔ Weapons',fn:()=>mentorFocus(e,'weapons')},{t:'🌿 Survival skills',fn:()=>mentorFocus(e,'survival')},{t:'🎨 Hiding and camouflage',fn:()=>mentorFocus(e,'hiding')},{t:'🤝 Make allies',fn:()=>mentorFocus(e,'allies')}]);return;}
 openTalkBox(m.name,`<p>"${pick(['Thanks. I think.','I’ll remember it.','Okay. Okay. I can do that.'])}"</p><p class="small">Advice: ${m.adv} · Training focus: ${m.focus}</p>`,[{t:'Step back',fn:closeLifeTalk}]);}
function mentorAdvise(e,k){const m=LIFE.mentor.mentees[e.mentee.idx];m.adv=k;lifeSave();menteeTalk(e);}
function mentorFocus(e,k){const m=LIFE.mentor.mentees[e.mentee.idx];m.focus=k;lifeSave();closeLifeTalk();announce(`${m.name} will focus on ${k}.`);mentorDone();}
function mentorDone(){const M=LIFE.mentor;if(M.mentees.every(m=>m.adv&&m.focus)){showLifeSkip(()=>mentorFundraise());announce('Both tributes are ready. Tap Skip to arrive at the Capitol.');}}
function mentorFundraise(i=0){const S=LIFE,M=S.mentor;closeLifeTalk();hideLifeSkip();lifeTeardownWorld();running=false;M.mentees.forEach(m=>{if(!m.adv)m.adv='survive';if(!m.focus)m.focus='survival';});
 if(i>=2){lifeSave();return openLifeStory('The Games begin',`<p>Training scores are posted. Interviews are aired. Your tributes rise into the arena on round plates while you sit in the mentors’ lounge with a sponsor ledger.</p><p>Sponsor money raised: <b>${Math.floor(M.money)}</b>. Every gift costs. Spend it well.</p>`,[{t:'📺 Watch and mentor',fn:()=>mentorStart()}],{skip:()=>mentorStart()});}
 const m=M.mentees[i];openLifeStory('Sponsor party',`<div class="who">Raising money · ${i+1} of 2</div><p>A sponsor in a coat of feathers asks why they should spend a single token on <b>${m.name}</b>.</p>`,[
  {t:`"${m.name} is tougher than they look."`,fn:()=>{M.money+=m.trait==='stubborn'||m.career?30:18;mentorFundraise(i+1);}},
  {t:'"Because the story is better if they win."',fn:()=>{M.money+=m.adv==='sponsor'?34:22;mentorFundraise(i+1);}},
  {t:'Tell them about your own Games',fn:()=>{M.money+=12+Math.round((S.favor||30)*.3);mentorFundraise(i+1);}}],{skip:()=>{M.money+=18;mentorFundraise(i+1);}});}
function mentorStart(){const S=LIFE,M=S.mentor;S.phase='mentorGames';lifeSave();specStart('mentor',{homeD:S.d,names:M.mentees.map(m=>m.name),mentees:M.mentees.map((m,idx)=>({...m,idx})),money:M.money,onEnd:res=>mentorOutcome(res)});}
function menteeApply(e,m){e.menteeBoost=0;if(m.adv==='survive'){e.maxhp+=10;e.hp=e.maxhp;e.menteeBoost+=.12;}if(m.adv==='train'){e.str*=1.08;e.menteeBoost+=.1;}if(m.adv==='sponsor'){e.favor=(e.favor||30)+15;e.menteeBoost+=.06;}
 if(m.focus==='weapons'&&e.weapon==='fists'){e.weapon=pick(['knife','spear']);e.ammo=WEAPONS[e.weapon].ammoN||0;giveWeaponMesh(e.fig,e.weapon);e.menteeBoost+=.1;}
 if(m.focus==='survival'){e.hunger=100;e.thirst=100;e.menteeBoost+=.08;}if(m.focus==='hiding'){e.stl=Math.min(1,(e.stl||.5)+.25);e.pers='hider';e.P=PERS.hider;e.menteeBoost+=.12;}
 if(m.focus==='allies'){const o=ents.find(x=>!x.isPlayer&&!x.homeTrib&&x.d!==e.d&&!x.ally);if(o){e.ally=e.ally||900+e.d;o.ally=e.ally;}e.menteeBoost+=.08;}}
function mentorStep(dt){const S=specMode;if(!S)return;const mine=specAlive().filter(e=>e.mentee);S.money+=dt*mine.length*.35;S.pend=S.pend||[];
 for(const p of S.pend){if(p.done)continue;const t=p.t;if(p.g.opened){p.done=1;if(t.alive&&Math.hypot(t.x-p.g.x,t.z-p.g.z)<4){S.giftsOpened=(S.giftsOpened||0)+1;announce(`🪂 ${t.name} grabbed your gift.`);}continue;}if(!t.alive){p.done=1;continue;}if(p.g.landed){t.tx=p.g.x;t.tz=p.g.z;}if(p.g.landed&&(Math.hypot(t.x-p.g.x,t.z-p.g.z)<2.4||time>p.until)){p.done=1;openGift(t,p.g);announce(`🪂 ${t.name} opened your gift.`);S.giftsOpened=(S.giftsOpened||0)+1;}}
 S.tipT=Math.max(0,(S.tipT||0)-dt);}
function mentorGift(k){const S=specMode;if(!S||S.kind!=='mentor')return false;const t=S.target&&S.target.mentee&&S.target.alive?S.target:specAlive().find(e=>e.mentee);if(!t){announce('None of your tributes are alive to receive it.');return false;}
 const G=MENTOR_GIFTS.find(x=>x.k===k);if(!G)return false;if(S.money<G.c){announce('Not enough sponsor money.');return false;}S.money-=G.c;const g=dropGift(t,{contents:[k],force:true});if(!g)return false;g.x=t.x+.9;g.z=t.z+.6;g.landY=H(g.x,g.z);S.pend=S.pend||[];S.pend.push({g,t,until:time+9});S.gifts=(S.gifts||0)+1;if(LIFE&&LIFE.mentor)LIFE.mentor.gifts++;specSetTarget(t);S.cam='follow';announce(`🪂 You send ${G.n} to ${t.name}.`);specPaint(true);return true;}
function mentorTip(k){const S=specMode;if(!S||S.kind!=='mentor')return false;if(S.tipT>0){announce('They can’t hear you again so soon.');return false;}const t=S.target&&S.target.mentee&&S.target.alive?S.target:specAlive().find(e=>e.mentee);if(!t)return false;S.tipT=20;
 if(k==='hide'){t.pers='hider';t.P=PERS.hider;t.hiding=true;}if(k==='water'){t.thirst=Math.min(100,t.thirst+10);const s=nearestShore?nearestShore(t):null;if(s){t.tx=s[0]??s.x;t.tz=s[1]??s.z;}}if(k==='fight'){t.pers='hunter';t.P=PERS.hunter;}if(k==='run'){t.target=null;t.state='flee';t.tx=t.x+rnd(-30,30);t.tz=t.z+rnd(-30,30);}
 announce(`📨 A note in a gift tin: ${MENTOR_TIPS.find(x=>x.k===k).n}`);return true;}
function specPaintPal(P,force){const S=specMode;if(!S)return;if(S.kind==='gm'&&typeof gmPaintPal==='function')return gmPaintPal(P,force);
 if(S.kind!=='mentor')return;if(!force&&P._t&&performance.now()-P._t<500)return;P._t=performance.now();const t=S.target;const ok=t&&t.mentee&&t.alive;
 P.innerHTML=`<h4>🪂 Sponsor gifts</h4><div class="sub">💰 ${Math.floor(S.money)} · ${ok?'to '+t.name:'select one of your tributes ⭐'}</div><div class="pal">${MENTOR_GIFTS.map((g,i)=>`<button data-g="${g.k}" ${!ok||S.money<g.c?'disabled':''}>${g.n}<br><small>${g.c} · key ${i+1}</small></button>`).join('')}</div><h4>📨 Advice</h4><div class="pal">${MENTOR_TIPS.map(m=>`<button data-tip="${m.k}" ${!ok||S.tipT>0?'disabled':''}>${m.n}</button>`).join('')}</div>`;
 P.querySelectorAll('[data-g]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();mentorGift(b.dataset.g);});P.querySelectorAll('[data-tip]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();mentorTip(b.dataset.tip);specPaint(true);});}
function specPalKey(n){const S=specMode;if(!S)return;if(S.kind==='mentor'){const g=MENTOR_GIFTS[n-1];if(g)mentorGift(g.k);}else if(S.kind==='gm'&&typeof gmPalKey==='function')gmPalKey(n);}
function mentorOutcome(res){const S=LIFE,M=S.mentor;const won=res.winner&&res.winner.mentee;if(won)S.mentorWins=(S.mentorWins||0)+1;townReactGames(!!won);S.lastGames={winner:res.winner,home:res.home,day:S.day};
 const lines=res.home.map(h=>`<p>${h.won?'🏆':'✝'} <b>${h.name}</b> — ${h.won?'comes home a victor. Your victor.':'does not come home.'}${h.kills?` (${h.kills} defeated)`:''}</p>`).join('');
 S.phase='life';S.mentor=null;S.favor=Math.min(100,(S.favor||30)+(won?15:2));lifeSave();
 openLifeStory(won?'Your tribute won!':'The Games are over',`<p>${res.winner?`Victor: <b>${res.winner.name}</b>, District ${res.winner.d}.`:'No victor.'}</p>${lines}<p>${won?'The train home is loud with music. You sit with your new victor and teach them how to breathe again.':'You ride home alone in a car built for three. The families will want to see you. You go to every door.'}</p><p class="small">Gifts sent: ${res.money!=null?'':''}${(specMode&&specMode.gifts)||''}</p>`,[{t:'Back to the Victors’ Village',fn:()=>startLifeHub({atHome:true,welcome:won?'A second house in the Victors’ Village is being painted.':'The village is very quiet.'})}],{skip:()=>startLifeHub({atHome:true})});}
// train modes: tribute / tour / mentor
function startLifeTrain(mode){mode=mode||(LIFE.phase==='tour'?'tour':LIFE.phase==='mentorTrain'?'mentor':'tribute');startLifeTrain0();if(mode==='tribute')return;
 const part=ents.find(e=>e.lifeTalk==='partner');const ment=ents.find(e=>e.lifeTalk==='mentor');const esc=ents.find(e=>e.lifeTalk==='escort');
 if(mode==='tour'){if(part){scene.remove(part.fig);ents.splice(ents.indexOf(part),1);}if(ment)ment.lifeTalk='tourMentor';if(esc)esc.lifeTalk='tourEscort';const T=LIFE.tour;const d=T.stops[T.i];
  if($('lifeHud'))$('lifeHud').textContent=`Victory Tour · next stop District ${d} (${T.i+1}/${T.stops.length}) · favor ${T.favor} · unrest ${T.unrest}`;
  showLifeSkip(()=>tourNextStop());openTalkBox('The Victory Tour',`<p>The same brass fittings, a different kind of quiet. Next stop: <b>District ${d}</b>.</p><p>Walk the car and talk, or tap Skip to arrive.</p>`,[{t:'Arrive at District '+d,fn:()=>tourNextStop()},{t:'Skip ahead to the Capitol',alt:1,fn:()=>tourMontage()},{t:'Look around',alt:1,fn:closeLifeTalk}]);return;}
 if(mode==='mentor'){if(ment){scene.remove(ment.fig);ents.splice(ents.indexOf(ment),1);}if(part){scene.remove(part.fig);ents.splice(ents.indexOf(part),1);}const M=LIFE.mentor;
  M.mentees.forEach((m,idx)=>{const lk={model:m.g==='f'?pick(['Casual3_Female','Cowboy_Female','Soldier_Female']):pick(['Casual_Male','Worker_Male','Ninja_Male']),scale:.92,skin:pick(SKINS),hair:pick(HAIRS),cloth:PALETTES[(LIFE.d+idx)%PALETTES.length].c,acc:'none'};
   const e=makeEnt({name:m.name,d:LIFE.d,hp:90,spd:.8,str:.9,stl:.5,look:lk,weapon:'fists',pers:'hider'},false);e.isLifeNpc=true;e.mentee={idx};e.x=idx?-4:0;e.z=idx?-.85:-.85;e.y=trainFloorY;e.dir=0;ents.push(e);});
  if($('lifeHud'))$('lifeHud').textContent=`Mentor · District ${LIFE.d} · talk to both tributes`;hideLifeSkip();mentorDone();
  openTalkBox('The train — as mentor',`<p>You take the seat by the window. The one the old victor took, the year you rode this train scared.</p><p>Your tributes, <b>${M.mentees[0].name}</b> and <b>${M.mentees[1].name}</b>, are waiting for you to say something useful. Walk over and talk to each of them.</p>`,[{t:'Get up',fn:closeLifeTalk}]);}}
function tourTrainTalk(npc){if(npc.lifeTalk==='tourEscort'){openTalkBox(LIFE_ESCORT.n,`<p>"Twelve outfits, eleven speeches, one smile. Well — a few smiles. Please use the cards. The cards are your friends."</p>`,[{t:'Nod',fn:closeLifeTalk}]);return true;}
 if(npc.lifeTalk==='tourMentor'){openTalkBox(Ment().n,`<p>"Every stop is a test you didn’t sign up for. The Capitol is watching how you speak to people it would rather you didn’t understand."</p>`,[{t:'"And if I fail it?"',fn:()=>{openTalkBox(Ment().n,'<p>"Then they will notice. That is the only thing worse than being noticed."</p>',[{t:'Sit back',fn:closeLifeTalk}]);}},{t:'Step back',alt:1,fn:closeLifeTalk}]);return true;}return false;}
// ---- Gamemaker mode ----
const GM_EVENTS=[
 {k:'fire',n:'🔥 Fire wall',cd:35,r:10},{k:'mist',n:'☠ Poison mist',cd:40,r:9},{k:'flood',n:'🌊 Flood',cd:60,r:8},{k:'mutt',n:'🐺 Release mutts',cd:45,r:12},
 {k:'bear',n:'🐻 Release a bear',cd:50,r:10},{k:'feast',n:'🍖 Feast at the horn',cd:70,r:11},{k:'weather',n:'⛈ Storm & fog',cd:45,r:6},{k:'tod',n:'🌗 Advance the clock',cd:20,r:3},
 {k:'night',n:'🌙 Night + anthem',cd:60,r:5},{k:'shrink',n:'⭕ Shrink the border',cd:40,r:8},{k:'traps',n:'🪤 Spawn traps',cd:30,r:6},{k:'gift',n:'🪂 Sponsor gift',cd:15,r:4},{k:'quake',n:'🌋 Earthquake',cd:55,r:10}];
let gmSel={biome:'wilds',size:'medium',seed:null,supply:'normal',count:24};
const GM_SIZE={small:{n:'Small',b:105},medium:{n:'Medium',b:165},large:{n:'Large',b:999}};
function stormR(t){let r=stormR0(t);if(specMode&&specMode.gm){r=Math.min(r,specMode.gm.border);}return r;}
function openGmSetup(){audio();specCleanup();hideGameUI();['select','end','online','home','lifeMenu','lifeDist','lifeCustom','lifeStory'].forEach(s=>{const el=$(s);if(el)el.classList.add('hidden');});homeActive=true;
 let el=$('gmSetup');if(!el){el=document.createElement('div');el.id='gmSetup';el.className='screen';document.body.appendChild(el);const css=document.createElement('style');css.textContent=`#gmSetup{position:fixed;inset:0;z-index:20;overflow:auto;background:linear-gradient(180deg,#0b0d14f2,#141022f2);color:#fff;padding:max(16px,env(safe-area-inset-top)) 14px 24px;font-family:system-ui,sans-serif;text-align:center}
#gmSetup h2{color:#f5b942;margin:6px 0 2px}#gmSetup .sub{opacity:.8;font-size:13px;margin-bottom:10px}#gmSetup .grp{max-width:560px;margin:10px auto;text-align:left}#gmSetup .lab{font-weight:700;font-size:13px;margin:8px 2px 6px;color:#f5b942}
#gmSetup .chips{display:flex;flex-wrap:wrap;gap:6px}#gmSetup .chips button{min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid #fff3;background:#1c2030;color:#fff;font-weight:700;font-size:13px}#gmSetup .chips button.on{background:#f5b942;color:#111}
#gmSetup input{min-height:42px;border-radius:10px;border:1px solid #fff4;background:#0008;color:#fff;padding:0 10px;font-size:15px;width:150px}#gmSetup .go{margin-top:14px;min-height:52px;padding:12px 26px;border-radius:16px;border:0;background:#f5b942;color:#111;font-weight:900;font-size:17px}#gmSetup .back{background:#333;color:#fff;margin-left:8px}`;document.head.appendChild(css);}
 el.classList.remove('hidden');renderGmSetup();}
function renderGmSetup(){const el=$('gmSetup');const S=gmSel;const chip=(grp,v,lab)=>`<button data-g="${grp}" data-v="${v}" class="${String(S[grp])===String(v)?'on':''}">${lab}</button>`;
 el.innerHTML=`<h2>🎬 GAMEMAKER</h2><div class="sub">Design the arena. Then sit in the control room and make it a show.</div>
 <div class="grp"><div class="lab">Biome</div><div class="chips">${ARENAS.map(a=>chip('biome',a.id,(a.tag||'')+' '+a.name)).join('')}</div></div>
 <div class="grp"><div class="lab">Arena size</div><div class="chips">${Object.entries(GM_SIZE).map(([k,v])=>chip('size',k,v.n)).join('')}</div></div>
 <div class="grp"><div class="lab">Cornucopia supply</div><div class="chips">${[['sparse','Sparse'],['normal','Normal'],['rich','Overflowing']].map(([k,n])=>chip('supply',k,n)).join('')}</div></div>
 <div class="grp"><div class="lab">Tributes</div><div class="chips">${[8,12,16,24].map(n=>chip('count',n,n)).join('')}</div></div>
 <div class="grp"><div class="lab">Seed</div><input id="gmSeed" inputmode="numeric" placeholder="random" value="${S.seed??''}"> <span class="chips" style="display:inline-flex"><button data-act="rand">🎲 Random</button></span></div>
 <button class="go" id="gmGo">▶ START THE BROADCAST</button><button class="go back" id="gmBack">Back</button>`;
 el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const v=b.dataset.v;gmSel[b.dataset.g]=b.dataset.g==='count'?+v:v;renderGmSetup();});
 el.querySelector('[data-act="rand"]').onclick=()=>{gmSel.seed=(Math.random()*1e6)|0;renderGmSetup();};
 $('gmSeed').oninput=e=>{const v=e.target.value.trim();gmSel.seed=v===''?null:(parseInt(v,10)||0);};
 $('gmGo').onclick=()=>gmGo();$('gmBack').onclick=()=>{el.classList.add('hidden');showHome();};}
function gmGo(o){Object.assign(gmSel,o||{});const el=$('gmSetup');if(el)el.classList.add('hidden');const S=gmSel;const seed=S.seed!=null?S.seed:(Math.random()*1e6)|0;
 specStart('gm',{biome:S.biome,seed,gm:{size:S.size,border:GM_SIZE[S.size].b,supply:S.supply,count:S.count,seed},count:S.count});}
function gmPreBuild(opts){}
function gmAfterSpawn(opts){const S=specMode;if(!S||S.kind!=='gm')return;const G=S.gm;
 const ai=ents.filter(e=>!e.isPlayer&&!e.isDummy);const keep=Math.max(2,Math.min(24,G.count||24));
 if(ai.length>keep){const drop=ai.sort(()=>Math.random()-.5).slice(0,ai.length-keep);for(const e of drop){scene.remove(e.fig);ents.splice(ents.indexOf(e),1);}const ring=ents.filter(e=>!e.isPlayer&&!e.isDummy);ring.forEach((e,i)=>{const a=i/ring.length*6.283;e.x=Math.cos(a)*17;e.z=Math.sin(a)*17;e.y=H(e.x,e.z);e.dir=Math.atan2(-e.x,-e.z);e.tx=e.x;e.tz=e.z;});updateCount();}
 if(G.supply==='sparse'){const near=items.filter(i=>Math.hypot(i.x,i.z)<26);near.sort(()=>Math.random()-.5).slice(0,Math.floor(near.length*.65)).forEach(i=>{scene.remove(i.m);items.splice(items.indexOf(i),1);});}
 if(G.supply==='rich'){for(let i=0;i<18;i++){const a=rnd(0,6.28),r=rnd(4,12);addItem(pick(['sword','spear','knife','bow','axe','mace','food','drink','meds','throwknife']),Math.cos(a)*r,Math.sin(a)*r);}}
 S.gm.border=GM_SIZE[G.size]?GM_SIZE[G.size].b:999;S.fx=[];S.rating=50;}
function gmStep(dt){const S=specMode;if(!S||!S.fx)return;
 for(let i=S.fx.length-1;i>=0;i--){const f=S.fx[i];f.t-=dt;
  if(f.kind==='fire'){f.x+=f.vx*dt;f.z+=f.vz*dt;}if(f.kind==='mist'){f.x+=f.vx*dt;f.z+=f.vz*dt;f.r=Math.min(f.r+dt*.25,18);}
  if(f.m){f.m.position.set(f.x,H(f.x,f.z)+(f.kind==='rock'?f.y:f.kind==='mist'?2:1.1),f.z);if(f.kind==='fire')f.m.scale.y=1+.25*Math.sin(time*9+i);if(f.kind==='mist'){f.m.scale.setScalar(f.r/10);}}
  if(f.kind==='rock'){f.y=Math.max(0,f.y-dt*22);if(f.y<=0&&!f.hit){f.hit=1;for(const e of specAlive())if(Math.hypot(e.x-f.x,e.z-f.z)<2.6)envHurt(e,22,'a falling rock');}}
  if(f.kind==='fire'||f.kind==='mist'){for(const e of specAlive()){const d=Math.hypot(e.x-f.x,e.z-f.z);if(d<f.r){envHurt(e,(f.kind==='fire'?14:6)*dt,f.kind==='fire'?'the fire':'the poison mist');if(!e._fleeT||e._fleeT<time){e._fleeT=time+1.5;const l=d||1;e.tx=e.x+(e.x-f.x)/l*20;e.tz=e.z+(e.z-f.z)/l*20;e.state='flee';}}}}
  if(f.kind==='flood'&&f.t<=0){WL=f.wl0;if(water)water.position.y=WL;}
  if(f.t<=0){if(f.m)scene.remove(f.m);S.fx.splice(i,1);}}
 if(S.flood&&S.flood.t>0){S.flood.t-=dt;const k=Math.min(1,(18-S.flood.t)/3,S.flood.t/3);WL=S.flood.wl0+1.6*Math.max(0,k);if(water)water.position.y=WL;if(S.flood.t<=0){WL=S.flood.wl0;if(water)water.position.y=WL;S.flood=null;}}
 if(S.weatherT>0)S.weatherT-=dt;if(S.shake>0)S.shake-=dt;}
function envHurt(e,dmg,src){if(!e.alive||e.ghost)return;e.hp-=dmg;e.flash=.15;if(e.hp<=0){e.hp=0;kill(e,src);}}
function gmFocus(){const S=specMode;return S.target&&S.target.alive?S.target:specHot()||specAlive()[0];}
function gmMesh(kind,r){const col=kind==='fire'?0xff6a1a:kind==='mist'?0x6ad04a:0x6a5a4a;const m=new THREE.Mesh(kind==='rock'?new THREE.DodecahedronGeometry(.9):kind==='mist'?new THREE.SphereGeometry(10,14,10):new THREE.ConeGeometry(r*.9,2.6,8,1,true),new THREE.MeshBasicMaterial({color:col,transparent:kind!=='rock',opacity:kind==='fire'?.7:kind==='mist'?.28:1,depthWrite:kind==='rock',side:THREE.DoubleSide,fog:true}));scene.add(m);return m;}
function gmEvent(k){const S=specMode;if(!S||S.kind!=='gm')return false;const E=GM_EVENTS.find(x=>x.k===k);if(!E)return false;if((S.cd[k]||0)>0){announce(`${E.n} is recharging (${Math.ceil(S.cd[k])}s).`);return false;}
 const t=gmFocus();if(!t&&!['tod','night','weather','shrink'].includes(k))return false;S.cd[k]=E.cd;S.used=S.used||{};const rep=S.used[k]=(S.used[k]||0)+1;S.rating=Math.min(100,S.rating+E.r/Math.sqrt(rep));S.quietT=0;S.hl.push(`${fmtT(time)} — Gamemakers: ${E.n.replace(/^\S+\s/,'')}`);
 if(k==='fire'){const a=Math.atan2(t.x,t.z)+Math.PI/2;const cx=t.x-Math.sin(a+Math.PI/2)*14,cz=t.z-Math.cos(a+Math.PI/2)*14;const vx=(t.x-cx)/14*1.6,vz=(t.z-cz)/14*1.6;for(let i=-4;i<=4;i++){const f={kind:'fire',x:cx+Math.sin(a)*i*3,z:cz+Math.cos(a)*i*3,r:2.4,t:22,vx,vz};f.m=gmMesh('fire',2.4);S.fx.push(f);}annAll('🔥 A wall of fire sweeps across the arena!');}
 if(k==='mist'){const f={kind:'mist',x:t.x+rnd(-14,14),z:t.z+rnd(-14,14),r:10,t:28,vx:(t.x-0)/120,vz:(t.z-0)/120};f.vx=(t.x-f.x)/20;f.vz=(t.z-f.z)/20;f.m=gmMesh('mist',10);S.fx.push(f);annAll('☠ A green mist rolls in from the trees.');}
 if(k==='flood'){if(!S.flood)S.flood={t:18,wl0:WL};annAll('🌊 The water is rising!');}
 if(k==='mutt')releaseMutts();
 if(k==='bear'){for(let i=0;i<12;i++){const a=rnd(0,6.28),r=rnd(18,26),x=t.x+Math.cos(a)*r,z=t.z+Math.sin(a)*r;if(inWater(x,z))continue;const b=makeAnimal('bear',x,z);b.target=t;b.angryT=time+40;break;}annAll('🐻 Something big is crashing through the brush.');}
 if(k==='feast'){for(let i=0;i<10;i++){const a=rnd(0,6.28),r=rnd(2,7);addItem(pick(['food','drink','meds','bandages','sword','bow']),Math.cos(a)*r,Math.sin(a)*r);}for(const e of specAlive())if(Math.random()<.55){e.tx=rnd(-4,4);e.tz=rnd(-4,4);e.state='loot';}annAll('🍖 A feast at the Cornucopia — everything you need.');}
 if(k==='weather'){S.weatherT=40;annAll('⛈ Thunder rolls over the arena. Visibility drops.');}
 if(k==='tod'){time+=dayLen*.25;annAll('🌗 The sun lurches across the sky.');}
 if(k==='night'){const p=(time/dayLen)%1;time+=((.6-p+1)%1)*dayLen;annAll('🌙 Night falls on command.');}
 if(k==='shrink'){S.gm.border=Math.max(28,Math.min(S.gm.border,zoneR)*.72);annAll('⭕ The border is closing in!');}
 if(k==='traps'){for(let i=0;i<5;i++){const a=rnd(0,6.28),r=rnd(3,9);try{spawnPlaceable(i%2?'spikepit':'beartrap',t.x+Math.cos(a)*r,t.z+Math.sin(a)*r,0,player);}catch(_){} }announce('🪤 Traps spring up from the ground.');}
 if(k==='gift'){dropGift(t,{force:true});}
 if(k==='quake'){S.shake=3;for(let i=0;i<10;i++){const f={kind:'rock',x:t.x+rnd(-12,12),z:t.z+rnd(-12,12),y:rnd(18,30),t:4};f.m=gmMesh('rock');S.fx.push(f);}for(const e of specAlive())if(Math.hypot(e.x-t.x,e.z-t.z)<35&&Math.random()<.5)envHurt(e,rnd(4,10),'the earthquake');annAll('🌋 The ground splits and the cliffs come down!');}
 specPaint(true);return true;}
function gmPaintPal(P,force){const S=specMode;if(!force&&P._t&&performance.now()-P._t<400)return;P._t=performance.now();
 P.innerHTML=`<h4>⚡ Gamemaker controls</h4><div class="sub">Target: ${S.target?S.target.name+' (D'+S.target.d+')':'—'} · 📺 ${Math.round(S.rating)}</div><div class="pal">${GM_EVENTS.map((E,i)=>{const c=S.cd[E.k]||0;return `<button data-e="${E.k}" ${c>0?'disabled':''}>${E.n}${i<9&&!isTouch?`<small> · ${i+1}</small>`:''}${c>0?`<br><small>${Math.ceil(c)}s</small>`:''}<i class="cdb" style="width:${c>0?Math.round(c/E.cd*100):0}%"></i></button>`;}).join('')}</div>`;
 P.querySelectorAll('[data-e]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();gmEvent(b.dataset.e);});}
function gmPalKey(n){const E=GM_EVENTS[n-1];if(E)gmEvent(E.k);}
{const b=$('mGm');if(b)b.onclick=()=>openGmSetup();}
Object.assign(window.__game,{
 townNpcsList:()=>ents.filter(e=>e.townId).map(e=>({id:e.townId,name:e.name,role:e.townRole,x:+e.x.toFixed(1),z:+e.z.toFixed(1),vis:e.fig.visible})),
 townTalk:id=>{const e=ents.find(x=>x.townId===id);if(!e)return null;player.x=e.x+1.2;player.z=e.z;lifeOpenTalk(e);return {name:e.name,buttons:[...document.querySelectorAll('#lifeTalk .acts button')].map(b=>b.textContent)};},
 talkButtons:()=>[...document.querySelectorAll('#lifeTalk:not(.hidden) .acts button')].map(b=>b.textContent),
 talkClick:txt=>{const b=[...document.querySelectorAll('#lifeTalk:not(.hidden) .acts button')].find(b=>b.textContent.includes(txt));if(b){b.click();return b.textContent;}return null;},
 talkText:()=>$('lifeTalk').innerText,lifeHintText:()=>lifeHint(),
});
{const _v2=window.__game.v2;window.__game.v2=()=>({..._v2(),houses:LIFE&&LIFE.town?LIFE.town.houses.length:0,npcs:ents.filter(e=>e.townId).length,quests:LIFE&&LIFE.quests});}
Object.assign(window.__game,{
 lifeTrainingCenter:()=>{lifeStartTrainingCenter();return LIFE.trainDay;},
 trainBegin:id=>{const s=STATIONS.find(x=>x.id===id);trainBegin(s);return !!trainRun;},
 trainHit:n=>{const R=trainRun;if(!R)return null;const d=R.st._d&&R.st._d[0];for(let i=0;i<n;i++)applyHit(player,d,R.st.dmg?30:20,0,1);return R.hits;},
 trainPress:n=>{for(let i=0;i<n;i++)trainPress();return trainRun&&trainRun.presses;},
 trainTime:x=>{trainTimingHit(x);return trainRun&&trainRun.tries;},
 trainQuizAnswer:ok=>{const btn=[...document.querySelectorAll('#lifeTalk .acts button')];const q=trainRun&&trainRun.qs&&trainRun.qs[trainRun.tries.length];if(!q)return null;const right=q.o.find(o=>o[1])[0],wrong=q.o.find(o=>!o[1])[0];const b=btn.find(b=>b.textContent===(ok?right:wrong))||btn[0];b.click();return trainRun&&trainRun.tries;},
 trainState:()=>({run:trainRun&&{id:trainRun.st.id,hits:trainRun.hits,t:trainRun.t},res:LIFE.trainRes,day:LIFE.trainDay,left:LIFE.trainLeft,allies:LIFE.preAllies,score:LIFE.trainScore}),
 trainStations:()=>STATIONS.map(s=>({id:s.id,x:s.x,z:s.z})),
 rivalsList:()=>ents.filter(e=>e.rival).map(e=>({name:e.name,d:e.d,career:e.rival.career,x:e.x,z:e.z})),
 rivalTalk:i=>{const e=ents.filter(e=>e.rival)[i|0];if(!e)return null;lifeOpenTalk(e);return e.name;},
});
Object.assign(window.__game,{
 startTour:()=>{lifeStartTour();return LIFE.tour;},tourState:()=>LIFE&&LIFE.tour,
 menteeTalk:i=>{const e=ents.find(x=>x.mentee&&x.mentee.idx===i);if(!e)return null;player.x=e.x+1.4;player.z=0;player.dir=-Math.PI/2;yaw=player.dir+Math.PI;lifeOpenTalk(e);return [...document.querySelectorAll('#lifeTalk .acts button')].map(b=>b.textContent);},
 mentorState:()=>LIFE&&LIFE.mentor,mentorGift:k=>mentorGift(k),mentorTip:k=>mentorTip(k),
 specGifts:()=>specMode?{sent:specMode.gifts||0,opened:specMode.giftsOpened||0,money:Math.floor(specMode.money)}:null,
});
Object.assign(window.__game,{gmEvent:k=>gmEvent(k),openGmSetup:()=>{openGmSetup();return !!$('gmSetup');},gmGo:o=>gmGo(o),gmState:()=>specMode&&specMode.kind==='gm'?{rating:Math.round(specMode.rating),cd:{...specMode.cd},fx:specMode.fx.length,border:Math.round(specMode.gm.border),zoneR:Math.round(zoneR),count:specAlive().length,WL:+WL.toFixed(2),hl:specMode.hl.length}:null,
 gmSetupClick:(g,v)=>{const b=document.querySelector(`#gmSetup [data-g="${g}"][data-v="${v}"]`);if(b){b.click();return true;}return false;}});
// ---- home marker: your family house on the district map + in the world ----
let homeMark=null,homeArrowInfo=null;
function homeMapOn(){return !!(lifeMode&&!lifeArena&&lifeScene==='hub'&&LIFE&&LIFE.spots&&LIFE.spots[0]&&LIFE.spots[0].id==='home'&&running);}
function homeSpot(){const h=homeHouse(),f=h.face||1;return {x:h.victor?46:h.x,z:h.victor?-4:h.z+f*3.4};}
function homeHouse(){if(LIFE.victor)return {x:46,z:-8,face:1,victor:1};const T=townGen();const h=T.houses.find(q=>q.id==='home')||T.houses.reduce((b,q)=>Math.hypot(q.x+30,q.z-20)<Math.hypot(b.x+30,b.z-20)?q:b,T.houses[0]);return h||{x:-30,z:20,face:1};}
function homeSurname(){return LIFE.surname||(LIFE.name||'').split(' ').slice(1).join(' ')||'Family';}
function homeSignText(){return (LIFE.victor?"Victor's house · ":'')+'The '+homeSurname()+(homeSurname().endsWith('s')?"'":"'s");}
function homeSprite(text,fg,bg,border,w,h,px,outline){const c=document.createElement('canvas');c.width=384;c.height=96;const x=c.getContext('2d');
 x.fillStyle=bg;x.strokeStyle=border;x.lineWidth=8;x.beginPath();if(x.roundRect)x.roundRect(6,6,372,84,18);else x.rect(6,6,372,84);x.fill();x.stroke();
 let fs=px||52;x.font=`bold ${fs}px system-ui`;while(x.measureText(text).width>340&&fs>18){fs-=2;x.font=`bold ${fs}px system-ui`;}
 x.textAlign='center';x.textBaseline='middle';if(outline){x.lineJoin='round';x.lineWidth=12;x.strokeStyle=outline;x.strokeText(text,192,50);}x.fillStyle=fg;x.fillText(text,192,50);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,transparent:true}));s.scale.set(w,h,1);return s;}
function homeMarkBuild(){const g=lifeHubG;if(!g||!homeMapOn()&&!(lifeMode&&lifeScene==='hub'))return;homeMark=null;
 const h=homeHouse(),Y=FLATY,f=h.face||1,dz=h.victor?3.5:3.3;
 const doorZ=h.z+f*dz;
 // family name sign on a post beside the door
 const px=h.x+1.7,pz=doorZ+f*.7;
 const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,2.2,6),new THREE.MeshStandardMaterial({color:0x4a3320,roughness:.9}));post.position.set(px,Y+1.1,pz);post.castShadow=true;g.add(post);
 const sign=homeSprite(homeSignText(),'#fff4d6','rgba(40,24,12,.92)','#ff5fd2',2.3,.58,50);sign.position.set(px,Y+2.45,pz);g.add(sign);
 // soft glow at the door (stronger when you are far away) + tall beacon
 const glow=new THREE.Mesh(new THREE.SphereGeometry(.55,14,10),new THREE.MeshBasicMaterial({color:0xff6fdd,transparent:true,opacity:.5,depthWrite:false}));glow.position.set(h.x,Y+1.4,doorZ+f*.35);g.add(glow);
 const halo=new THREE.Mesh(new THREE.RingGeometry(.7,1.05,28),new THREE.MeshBasicMaterial({color:0xff6fdd,transparent:true,opacity:.45,side:THREE.DoubleSide,depthWrite:false}));halo.rotation.x=-Math.PI/2;halo.position.set(h.x,Y+.05,doorZ+f*1.2);g.add(halo);
 const beam=new THREE.Group();const bcol=new THREE.Color(1,.36,.86);for(const [r0,r1,op] of [[.3,.55,.7],[.75,1.2,.28]]){const m=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,70,14,1,true),new THREE.MeshBasicMaterial({color:bcol,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide,fog:false}));m.userData.k=op;beam.add(m);}beam.position.set(h.x,Y+35,h.z);g.add(beam);
 const top=homeSprite('🏠 Home','#ffffff','rgba(46,6,36,.96)','#ff7fe0',3.2,.8,58,'#1a0214');top.position.set(h.x,Y+11,h.z);top.material.depthTest=false;top.material.fog=false;top.renderOrder=5;g.add(top);
 homeMark={g,glow,halo,beam,top,x:h.x,z:h.z,doorZ};}
function homeMarkStep(){const M=homeMark;if(!M||!player||!homeMapOn())return;if(!M.beam.parent){homeMark=null;return;}
 const d=Math.hypot(player.x-M.x,player.z-M.z),t=performance.now()/1000,pulse=.5+.5*Math.sin(t*2.4);
 const far=THREE.MathUtils.clamp((d-10)/25,0,1);
 for(const m of M.beam.children)m.material.opacity=m.userData.k*(.35+far*(.65+.15*pulse));M.top.material.opacity=.55+far*.45;
 M.glow.material.opacity=.3+far*(.35+.2*pulse);M.halo.material.opacity=.2+far*(.3+.25*pulse);
 const sc=1+pulse*.12*far;M.halo.scale.set(sc,sc,1);}
function homeMapLabel(ctx,txt,x,y,size,big,fg,bg){const fs=Math.round(size*(big?.026:.062));ctx.font=`bold ${fs}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
 const w=ctx.measureText(txt).width+fs*.7,h=fs*1.35;ctx.fillStyle=bg;ctx.strokeStyle=fg;ctx.lineWidth=big?2.5:1.8;
 ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x-w/2,y-h/2,w,h,h/2);else ctx.rect(x-w/2,y-h/2,w,h);ctx.fill();ctx.stroke();ctx.fillStyle=fg;ctx.fillText(txt,x,y+fs*.05);return h;}
function homeIcon(ctx,x,y,s,pulse){ // magenta house icon with glow
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#ff5fd2';ctx.shadowBlur=s*(1.2+pulse);
 ctx.fillStyle='#ff4fd0';ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(1.5,s*.16);
 ctx.beginPath();ctx.moveTo(-s*1.15,-s*.05);ctx.lineTo(0,-s*1.05);ctx.lineTo(s*1.15,-s*.05);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillRect(-s*.8,-s*.05,s*1.6,s*.95);ctx.strokeRect(-s*.8,-s*.05,s*1.6,s*.95);
 ctx.shadowBlur=0;ctx.fillStyle='#fff6c8';ctx.fillRect(-s*.22,s*.3,s*.44,s*.6);ctx.restore();}
function homePaintMap(ctx,size,big){const c=size/2;const hs=homeSpot();
 const sc=big?size/(big?190:1):size/(2*62);
 const cx=big?0:player.x,cz=big?0:player.z;
 const X=x=>c+(x-cx)*sc,Z=z=>c+(z-cz)*sc;
 ctx.clearRect(0,0,size,size);ctx.save();ctx.beginPath();ctx.arc(c,c,c-2,0,7);ctx.clip();
 // ground + woods beyond the fence
 ctx.fillStyle='#5f7f3e';ctx.fillRect(0,0,size,size);
 ctx.fillStyle='#2f5230';ctx.fillRect(0,Z(-62),size,size);
 // streets
 ctx.fillStyle='#b9ad93';for(const z of[0,26.5,52.5,-26.5,-52])ctx.fillRect(0,Z(z)-3*sc,size,6*sc);
 for(const x of[0,-34,34])ctx.fillRect(X(x)-3*sc,0,6*sc,size);
 ctx.fillStyle='#cfc4a8';ctx.beginPath();ctx.arc(X(0),Z(0),14*sc,0,7);ctx.fill();
 // fence line
 ctx.strokeStyle='#6a4a2a';ctx.lineWidth=big?4:2.5;ctx.setLineDash([big?10:6,big?6:4]);ctx.beginPath();ctx.moveTo(0,Z(-62));ctx.lineTo(size,Z(-62));ctx.stroke();ctx.setLineDash([]);
 // houses
 const T=townGen();const hw=big?11:7;
 for(const h of T.houses){if(h.id==='home'&&!LIFE.victor)continue;ctx.fillStyle='#8a6a48';ctx.strokeStyle='#3a2a1a';ctx.lineWidth=1;ctx.fillRect(X(h.x)-hw/2,Z(h.z)-hw/2,hw,hw);ctx.strokeRect(X(h.x)-hw/2,Z(h.z)-hw/2,hw,hw);}
 if(LIFE.victor)for(let i=1;i<5;i++){const x=46+(i%3)*9,z=-8+Math.floor(i/3)*16;ctx.fillStyle='#d8c8a0';ctx.fillRect(X(x)-hw*.7,Z(z)-hw*.6,hw*1.4,hw*1.2);}
 // key places
 const spots=LIFE.spots;const places=[];
 const add=(id,label,col)=>{const s=spots.find(q=>q.id===id);if(s)places.push({x:s.x,z:s.z,label,col});};
 add('hall','Justice Hall','#e8e0d0');add('market','Market','#f0b040');add('work','Work','#9ab0c0');add('fence','Fence','#c8a070');
 places.push({x:-17,z:7,label:'Bakery',col:'#e0a860'},{x:17,z:7,label:'Merchant',col:'#c8b890'},{x:-17,z:-9,label:'School',col:'#b090d0'});
 for(const p of places){ctx.fillStyle=p.col;ctx.strokeStyle='#000a';ctx.lineWidth=1.2;const r=big?8:4.5;ctx.beginPath();ctx.rect(X(p.x)-r,Z(p.z)-r,r*2,r*2);ctx.fill();ctx.stroke();}
 // townsfolk
 for(const e of ents){if(e===player||!e.alive||!(e.townId||e.lifeId))continue;ctx.fillStyle=e.lifeId?'#ffe08a':'#f4f4f4';ctx.beginPath();ctx.arc(X(e.x),Z(e.z),big?4.5:2.6,0,7);ctx.fill();}
 // labels for key places (full map only) with simple collision avoidance
 if(big){const fs=Math.round(size*.022);ctx.font=`bold ${fs}px system-ui`;ctx.textAlign='center';ctx.textBaseline='top';
  const placed=[];const homeLbl={x:X(homeSpot().x),y:Z(homeSpot().z)-(big?24:17)-size*.04*.2-size*.02,w:size*.11,h:size*.04};placed.push(homeLbl);
  const hit=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+3&&Math.abs(a.y+a.h/2-(b.y+b.h/2))<(a.h+b.h)/2+3;
  for(const p of places){const x=X(p.x),z=Z(p.z),w=ctx.measureText(p.label).width,h=fs*1.15;let y=z+10,best=null;
   for(const dy of [0,h+6,-(h+18),2*(h+6),-(2*h+30)]){const cand={x,y:z+10+dy,w,h};if(!placed.some(q=>hit(cand,q))){best=cand;break;}}
   if(!best){for(const dx of [w*.6+8,-w*.6-8]){const cand={x:x+dx,y:z+10,w,h};if(!placed.some(q=>hit(cand,q))){best=cand;break;}}}
   best=best||{x,y:z+10,w,h};placed.push(best);
   ctx.lineWidth=4;ctx.strokeStyle='#000b';ctx.strokeText(p.label,best.x,best.y);ctx.fillStyle='#fff';ctx.fillText(p.label,best.x,best.y);}}
 // your home
 const t=performance.now()/1000,pulse=.5+.5*Math.sin(t*3);
 const hx=X(hs.x),hz=Z(hs.z),hd=Math.hypot(hx-c,hz-c),edge=c-(big?26:20);
 homeArrowInfo=null;
 if(hd<=edge){homeIcon(ctx,hx,hz,big?15:10,pulse);const lh=big?size*.04:size*.085;homeMapLabel(ctx,'Home',hx,hz-(big?24:17)-lh*.2,size,big,'#fff','rgba(150,10,110,.92)');}
 else{const a=Math.atan2(hz-c,hx-c),ax=c+Math.cos(a)*(c-(big?22:15)),az=c+Math.sin(a)*(c-(big?22:15));
  ctx.save();ctx.translate(ax,az);ctx.rotate(a);const s=big?22:15;ctx.fillStyle='#ff4fd0';ctx.strokeStyle='#fff';ctx.lineWidth=big?3:2;ctx.beginPath();ctx.moveTo(s,0);ctx.lineTo(-s*.6,s*.75);ctx.lineTo(-s*.25,0);ctx.lineTo(-s*.6,-s*.75);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  const lx=c+Math.cos(a)*(c-(big?70:48)),lz=c+Math.sin(a)*(c-(big?70:48));homeMapLabel(ctx,'Home',lx,lz,size,big,'#fff','rgba(150,10,110,.92)');
  homeArrowInfo={angle:a};}
 // you
 if(player){const px=X(player.x),pz=Z(player.z),d=player.dir,arr=big?18:12;ctx.save();ctx.translate(px,pz);ctx.rotate(-d+Math.PI);ctx.fillStyle='#fff';ctx.strokeStyle='#000';ctx.lineWidth=big?2.5:2;
  ctx.beginPath();ctx.moveTo(0,-arr);ctx.lineTo(arr*.55,arr*.7);ctx.lineTo(0,arr*.35);ctx.lineTo(-arr*.55,arr*.7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
 ctx.restore();
 ctx.fillStyle='#fff';ctx.font=`bold ${Math.round(size*.09)}px system-ui`;ctx.textAlign='center';ctx.textBaseline='top';ctx.fillText('N',c,size*.035);
 ctx.strokeStyle='#fff5';ctx.lineWidth=big?3:2;ctx.beginPath();ctx.arc(c,c,c-2,0,7);ctx.stroke();}
Object.assign(window.__game,{homeInfo:()=>{const s=homeSpot();return {on:homeMapOn(),x:s.x,z:s.z,house:homeHouse(),sign:homeSignText(),mark:!!(homeMark&&homeMark.beam.parent),beamOp:homeMark?+homeMark.beam.children[0].material.opacity.toFixed(2):null,arrow:homeArrowInfo};},
 openMap:()=>{openFullMap();return mapOpen;}});
Object.assign(window.__game,{faceTo:(tx,tz)=>{const p=window.__game.player;const vx=tx-p.x,vz=tz-p.z;yaw=Math.atan2(-vx,-vz);p.dir=yaw+Math.PI;},
 homeObjs:()=>{const M=homeMark;if(!M)return null;return M.g.children.filter(o=>o.isSprite||o===M.beam||o===M.glow).map(o=>({t:o.type,p:o.position.toArray().map(v=>+v.toFixed(1)),vis:o.visible,op:+(o.material.opacity).toFixed(2)}));},
 homeScreen:()=>{const M=homeMark;if(!M)return null;const v=new THREE.Vector3(M.x,FLATY+11,M.z).project(camera);return [+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)];}});
Object.assign(window.__game,{homeTown:()=>({hs:townGen().houses.map(h=>[h.x,h.z,h.face,h.id||'']),spots:LIFE.spots.map(s=>[s.id,s.x,s.z])})});
