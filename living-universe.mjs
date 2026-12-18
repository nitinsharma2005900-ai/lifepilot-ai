/* Original procedural sculpture. Three.js is local, MIT licensed; no remote assets. */
import * as T from './assets/vendor/three/three.module.mjs';
let studio;
function studioLight(){
  return studio ||= new T.TextureLoader().loadAsync('./assets/studio-environment.png').then(texture=>{
    texture.flipY=false;texture.generateMipmaps=false;texture.mapping=T.CubeUVReflectionMapping;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;return texture;
  }).catch(()=>null);
}

export function createUniverse(host, options={}) {
  let renderer;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)'), fine=matchMedia('(hover:hover) and (pointer:fine)');
  if(!options.mascot&&!fine.matches){const caption=host.querySelector('.scene-caption small');if(caption)caption.textContent='TAP A DESTINATION · EXPLORE YOUR FUTURE';}
  function fallback(){host.dataset.render='fallback';if(!options.mascot){host.setAttribute('aria-label','Career destinations. WebGL is unavailable; select a destination to explore.');const caption=host.querySelector('.scene-caption small');if(caption)caption.textContent='3D UNAVAILABLE · EVERY DESTINATION IS STILL OPEN';}return {dispose(){},select(){},progress(){}};}
  const probe=document.createElement('canvas'),gl=probe.getContext('webgl2',{failIfMajorPerformanceCaveat:false});
  if(!gl)return fallback();
  try { renderer=new T.WebGLRenderer({canvas:probe,context:gl,antialias:false,alpha:true,powerPreference:'low-power'}); }
  catch {return fallback();}
  const debug=gl.getExtension('WEBGL_debug_renderer_info'),device=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'',software=/swiftshader|llvmpipe|software/i.test(device),integrated=/Intel|Mali|Adreno/i.test(device),economy=software||integrated||innerWidth<700;
  const canvas=renderer.domElement, mascot=!!options.mascot;
  canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio,software?1:innerWidth<700?1.4:1.8));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  renderer.shadowMap.enabled=!economy&&!mascot;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(mascot?35:34,1,.1,100);
  camera.position.set(mascot?0:6,mascot?0:4.2,mascot?7:9.5);
  const target=new T.Vector3(0,mascot?0:1.2,0),world=new T.Group();scene.add(world);
  // Original prefiltered studio lighting avoids expensive runtime PMREM compilation.
  if(!economy)studioLight().then(texture=>{if(!disposed&&texture){scene.environment=texture;wake();}});
  // Integrated drivers use inexpensive specular lighting and cube reflections.
  let cube=null;
  if(economy){cube=new T.CubeTexture(Array.from({length:6},(_,i)=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gradient=g.createLinearGradient(0,0,64,64);gradient.addColorStop(0,i===2?'#e6c4a0':'#312236');gradient.addColorStop(.4,'#5c3c40');gradient.addColorStop(.5,'#f6d7b4');gradient.addColorStop(.67,'#654356');gradient.addColorStop(1,'#211823');g.fillStyle=gradient;g.fillRect(0,0,64,64);return c;}));cube.needsUpdate=true;cube.colorSpace=T.SRGBColorSpace;}
  const metal=economy?new T.MeshPhongMaterial({color:'#bf8968',specular:'#ffe7c5',shininess:90,envMap:cube,reflectivity:.45}):new T.MeshPhysicalMaterial({color:'#ca9470',metalness:1,roughness:.24,clearcoat:.7,clearcoatRoughness:.25});
  const ivory=economy?new T.MeshPhongMaterial({color:'#e6d8c4',shininess:22}):new T.MeshStandardMaterial({color:'#ece1cf',roughness:.48,metalness:.12});
  const plum=economy?new T.MeshPhongMaterial({color:'#593b54',specular:'#d6a9cb',shininess:85,envMap:cube,reflectivity:.35}):new T.MeshPhysicalMaterial({color:'#603b55',metalness:.8,roughness:.24,clearcoat:1});
  const glass=economy?new T.MeshPhongMaterial({color:'#e1c4ab',specular:'#fff0d9',shininess:110,envMap:cube,reflectivity:.2,transparent:true,opacity:.3}):new T.MeshPhysicalMaterial({color:'#f1dcc9',metalness:.05,roughness:.06,transmission:.88,thickness:1.8,ior:1.45,transparent:true,opacity:.88,envMapIntensity:1.4});
  const light=new T.HemisphereLight('#fff0da','#241421',2.3);scene.add(light);
  const key=new T.DirectionalLight('#ffe4ca',4);key.position.set(3,7,4);key.castShadow=renderer.shadowMap.enabled;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=6;key.shadow.camera.bottom=-4;key.shadow.bias=-.002;scene.add(key);
  const rim=new T.PointLight('#bf97e2',30,18);rim.position.set(-3,4,-2);scene.add(rim);
  const cursorLight=new T.PointLight('#ffba83',16,14);cursorLight.position.set(4,2,4);scene.add(cursorLight);
  function mesh(geometry,material,parent=world){const obj=new T.Mesh(geometry,material);obj.castShadow=renderer.shadowMap.enabled;obj.receiveShadow=renderer.shadowMap.enabled;parent.add(obj);return obj;}
  const nodes=[],markers=[],core=new T.Group();world.add(core);
  if(mascot){
    // Pilot: a tiny glass compass with a copper shell, visor and a suspended needle.
    mesh(new T.SphereGeometry(.82,40,24),metal,core).scale.set(1,.9,.65);
    const face=mesh(new T.SphereGeometry(.66,32,20),plum,core);face.scale.set(1,.68,.4);face.position.z=.48;
    [-.23,.23].forEach(x=>{const eye=mesh(new T.CapsuleGeometry(.035,.17,4,8),ivory,core);eye.position.set(x,.06,.73);eye.rotation.z=-.1;});
    const antenna=mesh(new T.OctahedronGeometry(.12),glass,core);antenna.position.y=1.02;
    const collar=mesh(new T.TorusGeometry(.56,.055,12,64),metal,core);collar.rotation.x=Math.PI/2;collar.position.y=-.75;
    core.rotation.y=-.12;
  }else{
    const plinth=mesh(new T.CylinderGeometry(2.65,2.8,.25,96),plum);plinth.position.y=-.5;
    const rimBase=mesh(new T.CylinderGeometry(2.66,2.66,.035,96),metal);rimBase.position.y=-.35;
    const floor=mesh(new T.CircleGeometry(8,64),new T.ShadowMaterial({opacity:.22}));floor.rotation.x=-Math.PI/2;floor.position.y=-.64;
    // Three solid, bevelled architectural portals; not orbital particles.
    function arch(radius,height,depth,material){
      const s=new T.Shape();s.moveTo(-radius,0);s.lineTo(-radius,height);s.absarc(0,height,radius,Math.PI,0,true);s.lineTo(radius,0);s.lineTo(radius-.19,0);s.lineTo(radius-.19,height);s.absarc(0,height,radius-.19,0,Math.PI,false);s.lineTo(-radius+.19,0);s.closePath();
      return mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:.035,curveSegments:48}),material);
    }
    [0,1,2].forEach(i=>{const a=arch(1.34-i*.16,1.45-i*.1,.16,i===1?ivory:metal);a.position.set(-.25+i*.16,-.24,-.48-i*.5);a.rotation.y=-.12;});
    // A staircase makes practice toward the future legible in the sculpture.
    for(let i=0;i<8;i++){const step=mesh(new T.BoxGeometry(.84,.06+i*.05,.23),ivory);step.position.set(.4,-.31+(i*.05)/2,2.05-i*.25);}
    const crystal=mesh(new T.CapsuleGeometry(.36,1.25,8,32),glass,core);crystal.position.y=1.05;crystal.rotation.z=-.13;
    const growth=mesh(new T.CylinderGeometry(.19,.28,1.6,48),metal,core);growth.position.y=.85;growth.name='growth';
    for(let i=0;i<12;i++){
      const angle=i/12*Math.PI*2;const pin=mesh(new T.BoxGeometry(.075,.08,.075),i<6?metal:ivory);pin.position.set(Math.sin(angle)*2.32,-.27,Math.cos(angle)*2.32);markers.push(pin);
    }
    const roles=['frontend','fullstack','data','product'];
    const positions=[[-1.2,1.2,.7],[1.95,2.85,.3],[2.25,.75,1.9],[-1.85,2.65,-.6]];
    roles.forEach((id,i)=>{
      const g=[new T.BoxGeometry(.38,.38,.38),new T.OctahedronGeometry(.31),new T.SphereGeometry(.27,32,20),new T.TorusGeometry(.25,.07,12,48)][i];
      const obj=mesh(g,i%2?plum:metal);obj.position.fromArray(positions[i]);obj.userData={role:id,home:obj.position.clone()};nodes.push(obj);
      const end=obj.position.clone(),curve=new T.CatmullRomCurve3([new T.Vector3(0,.1,0),new T.Vector3(end.x*.4,.2,end.z*.4),end.clone().add(new T.Vector3(0,-.3,0)),end]);
      mesh(new T.TubeGeometry(curve,40,.012,6,false),i%2?ivory:metal);
    });
  }
  let disposed=false,raf=0,visible=true,drag=null,rotation=0,px=0,py=0,scroll=0,selected=options.role||'frontend',last=0,slow=0,frames=0,lastFrame=0,intervals=[],motionUntil=performance.now()+1500;
  const events=new AbortController(),on=(el,name,fn,opt={})=>el.addEventListener(name,fn,{...opt,signal:events.signal});
  const pointer=new T.Vector2(),ray=new T.Raycaster();
  function coordinates(e){const r=host.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);}
  function frame(now=0){raf=0;if(disposed||!visible||document.hidden)return;
    const dt=Math.min((now-last)/1000||.016,.05);last=now;
    if(lastFrame&&now-lastFrame<200){intervals.push(now-lastFrame);if(intervals.length>120)intervals.shift();}lastFrame=now;
    if(!reduced.matches){world.rotation.y+=((rotation+px*.15)-world.rotation.y)*Math.min(dt*4,1);world.rotation.x+=(-py*.035-world.rotation.x)*Math.min(dt*4,1);nodes.forEach((n,i)=>{n.position.y=n.userData.home.y+Math.sin(now*.00065+i)*.055;n.rotation.y=now*.00015+i;});if(mascot)core.position.y=Math.sin(now*.001)*.035;}
    camera.position.x+=( (mascot?px*.18:6+px*.45+scroll*.3)-camera.position.x)*.06;camera.position.y+=((mascot?py*.1:4.2+scroll*.5)-camera.position.y)*.06;camera.lookAt(target);
    cursorLight.position.x=2+px*3;cursorLight.position.y=4+py*2;
    nodes.forEach(n=>{n.scale.lerp(new T.Vector3().setScalar(n.userData.role===selected?1.32:1),.12);const button=host.querySelector(`[data-role="${n.userData.role}"]`);if(button){const p=n.getWorldPosition(new T.Vector3()).project(camera);button.style.left=(p.x*.5+.5)*100+'%';button.style.top=(-p.y*.5+.5)*100+'%';button.setAttribute('aria-pressed',String(n.userData.role===selected));}});
    renderer.render(scene,camera);frames++;host.dataset.frames=String(frames);host.dataset.render='webgl';
    // Adapt once when sustained frame cost exceeds a 30 fps budget.
    if(intervals.length>=8&&intervals.reduce((a,b)=>a+b,0)/intervals.length>34&&!slow){slow=1;renderer.setPixelRatio(.8);renderer.shadowMap.enabled=false;host.dataset.quality='adaptive';}
    if(!reduced.matches&&(now<motionUntil||drag))raf=requestAnimationFrame(frame);
  }
  function wake(){motionUntil=performance.now()+800;if(!raf&&!disposed&&visible&&!document.hidden){last=performance.now();raf=requestAnimationFrame(frame);}}
  function resize(){const r=host.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();wake();}
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)wake();else{cancelAnimationFrame(raf);raf=0;lastFrame=0;}},{rootMargin:'60px'});visibility.observe(host);
  on(document,'visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else wake();});
  on(reduced,'change',()=>{if(reduced.matches){cancelAnimationFrame(raf);raf=0;}wake();});
  on(host,'pointermove',e=>{coordinates(e);if(fine.matches){px=pointer.x;py=pointer.y;}if(drag){rotation=Math.max(-.8,Math.min(.8,drag.rotation+(e.clientX-drag.x)*.006));drag.distance=Math.max(drag.distance,Math.abs(e.clientX-drag.x));}wake();},{passive:true});
  on(canvas,'pointerdown',e=>{if(e.pointerType==='touch')return;drag={x:e.clientX,rotation,distance:0};canvas.setPointerCapture(e.pointerId);});
  on(canvas,'pointerup',e=>{if(e.pointerType==='touch')return;coordinates(e);if(!drag||drag.distance<6){ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(nodes)[0];if(hit)options.onSelect?.(hit.object.userData.role);}drag=null;});
  on(canvas,'pointercancel',()=>{drag=null;});
  on(window,'scroll',()=>{if(!visible)return;scroll=Math.min(1,Math.max(0,-host.getBoundingClientRect().top/innerHeight));wake();},{passive:true});
  on(canvas,'webglcontextlost',e=>{e.preventDefault();host.dataset.render='fallback';cancelAnimationFrame(raf);raf=0;});
  on(canvas,'webglcontextrestored',()=>{host.dataset.render='webgl';wake();});
  host.dataset.quality=software?'software':'standard';resize();
  return {
    select(role){selected=role;wake();},
    react(){if(mascot){px=px>.1?-.25:.25;wake();}},
    progress(score,skills=[]){const g=scene.getObjectByName('growth');if(g)g.scale.y=.2+Math.max(0,Math.min(100,score))/100*.8;markers.forEach((m,i)=>m.scale.y=1+(skills[i]||0)/25);wake();},
    stats(){return {frames,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixelRatio:renderer.getPixelRatio(),averageFrameMs:intervals.length?intervals.reduce((a,b)=>a+b)/intervals.length:0,rotation:world.rotation.y,camera:camera.position.toArray(),selected,progress:scene.getObjectByName('growth')?.scale.y};},
    dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);events.abort();resizeObserver.disconnect();visibility.disconnect();const geometries=new Set(),materials=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());cube?.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();}
  };
}
