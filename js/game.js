import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js";

export function startGame({canvas, ui, onHud, onResult, onToast}) {
  const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: !isTouch, powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = !isTouch;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x91a9ad);
  scene.fog = new THREE.Fog(0x91a9ad, 28, 95);
  const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, .1, 150);
  camera.position.set(0,1.7,8);
  const clock = new THREE.Clock();

  scene.add(new THREE.HemisphereLight(0xccecff,0x303a36,2.0));
  const sun = new THREE.DirectionalLight(0xffe4bf,2.2);
  sun.position.set(-12,22,8); sun.castShadow = !isTouch; sun.shadow.mapSize.set(1024,1024); scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x59645c,roughness:1}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-.06; ground.receiveShadow=true; scene.add(ground);
  const grid = new THREE.GridHelper(100,50,0x8da3a0,0x778b86); grid.position.y=-.045; scene.add(grid);

  // Procedural training-zone structures: no external model files are required for v0.1.
  const matBuilding = new THREE.MeshStandardMaterial({color:0x56656a,roughness:.9});
  const matTrim = new THREE.MeshStandardMaterial({color:0x253a42,metalness:.55,roughness:.55});
  function box(x,y,z,sx,sy,sz,mat=matBuilding) {
    const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);
    m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
  }
  // perimeter walls and training structures
  box(0,3,-25,52,6,1); box(-25,3,0,1,6,50); box(25,3,0,1,6,50);
  box(-12,2,-12,8,4,5); box(12,2,-15,7,4,7); box(-14,1.5,12,6,3,8);
  box(12,1.5,10,9,3,5); box(0,1,-19,5,2,3,matTrim);
  for(let i=0;i<8;i++){ box(-20+i*5,.18,22,2,.35,.3,matTrim); }
  // distant industrial towers
  for(let i=0;i<12;i++){
    const x=(i%6)*13-32, z=-38-Math.floor(i/6)*10;
    box(x,3+((i*7)%5),z,4,6+((i*7)%5)*2,4,matTrim);
  }
  const skyGlow=new THREE.Mesh(new THREE.SphereGeometry(2,16,12),new THREE.MeshBasicMaterial({color:0xc9f5e9}));
  skyGlow.position.set(-22,18,-35); scene.add(skyGlow);

  const player = {pos:new THREE.Vector3(0,1.7,12), yaw:0, pitch:0, hp:100, energy:100, speed:7.5, grounded:true, vy:0};
  camera.position.copy(player.pos);
  const keys={};
  let running=false, paused=true, hasPlayed=false, pointerLocked=false;
  let credits=Number(localStorage.getItem("per_credits")||"0");
  const upgrades=JSON.parse(localStorage.getItem("per_upgrades")||'{"power":1,"range":1,"energy":1}');
  const costs={power:100,range:120,energy:90};
  let enemies=[], disabled=0, total=5, lastShot=0, lastDamage=0, waveEffects=[];
  const enemyGroup=new THREE.Group(); scene.add(enemyGroup);

  function makeEnemy(x,z,type=0) {
    const g=new THREE.Group();
    const shell=new THREE.MeshStandardMaterial({color:type===1?0x9b7650:0x607c83,metalness:.72,roughness:.36});
    const dark=new THREE.MeshStandardMaterial({color:0x18272d,metalness:.6,roughness:.4});
    const eye=new THREE.MeshStandardMaterial({color:0xff573d,emissive:0x8b1608,emissiveIntensity:1.5});
    const torso=new THREE.Mesh(new THREE.BoxGeometry(type===1?1.25:.8,type===1?1.35:1,.55),shell); torso.position.y=1.25; torso.castShadow=true; g.add(torso);
    const head=new THREE.Mesh(new THREE.BoxGeometry(.55,.42,.48),dark); head.position.set(0,2.05,0); g.add(head);
    const eyes=new THREE.Mesh(new THREE.BoxGeometry(.32,.09,.04),eye); eyes.position.set(0,2.08,-.25); g.add(eyes);
    for(const side of [-1,1]){
      const leg=new THREE.Mesh(new THREE.BoxGeometry(.23,.85,.25),dark); leg.position.set(side*.25,.43,0); g.add(leg);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(.22,.8,.22),dark); arm.position.set(side*(type===1?.72:.52),1.25,0); g.add(arm);
    }
    g.position.set(x,0,z); g.userData={type,hp:type===1?2:1,disabled:false,attackTimer:Math.random()*1.2,phase:Math.random()*5};
    enemyGroup.add(g); enemies.push(g); return g;
  }
  function spawnEnemies(){
    enemies.forEach(e=>enemyGroup.remove(e)); enemies=[];
    [[-8,-7,0],[8,-9,0],[-18,5,0],[17,0,1],[0,-20,0]].forEach(p=>makeEnemy(...p));
    disabled=0; total=enemies.length;
  }
  spawnEnemies();

  function showWave(){
    const group=new THREE.Group();
    const ringMat=new THREE.MeshBasicMaterial({color:0x72f7ff,transparent:true,opacity:.72,side:THREE.DoubleSide});
    const ring=new THREE.Mesh(new THREE.RingGeometry(1.4,1.55,48),ringMat);
    ring.rotation.x=0; group.add(ring);
    const ring2=new THREE.Mesh(new THREE.RingGeometry(2.8,2.92,48),new THREE.MeshBasicMaterial({color:0x9ffcff,transparent:true,opacity:.35,side:THREE.DoubleSide}));
    group.add(ring2);
    group.position.copy(camera.position).addScaledVector(getForward(),2.5);
    group.quaternion.copy(camera.quaternion);
    scene.add(group); waveEffects.push({group,life:0});
  }
  function getForward(){return new THREE.Vector3(-Math.sin(player.yaw)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(player.yaw)*Math.cos(player.pitch)).normalize();}
  function fireEMP(){
    if(!running||paused)return;
    const now=performance.now();
    if(now-lastShot<650)return;
    if(player.energy<18){onToast("EMP ENERGY LOW");return;}
    lastShot=now; player.energy=Math.max(0,player.energy-18);
    showWave();
    const forward=getForward();
    const range=13+(upgrades.range-1)*3.5;
    const cone=Math.cos(THREE.MathUtils.degToRad(48));
    let hits=0;
    for(const e of enemies){
      if(e.userData.disabled)continue;
      const delta=e.position.clone().add(new THREE.Vector3(0,1.2,0)).sub(camera.position);
      const distance=delta.length();
      if(distance<=range && forward.dot(delta.normalize())>cone){
        e.userData.hp-=upgrades.power>=3?2:1;
        e.traverse(o=>{if(o.isMesh)o.material.emissive=new THREE.Color(0x28cddd);});
        if(e.userData.hp<=0){
          e.userData.disabled=true; e.userData.disabledAt=0; disabled++; hits++;
          const reward=e.userData.type===1?45:25; credits+=reward;
          localStorage.setItem("per_credits",String(credits));
          onToast(`機械無効化 +${reward} CR`);
        } else {hits++; onToast("EMP HIT - SYSTEM DAMAGED");}
      }
    }
    if(hits===0)onToast("EMP PULSE");
    refreshHud();
    if(disabled>=total)setTimeout(()=>finish(true),700);
  }

  function refreshHud(){
    onHud({credits,hp:player.hp,energy:player.energy,disabled,total,upgrades});
  }
  function finish(success){
    if(!running)return;
    running=false;paused=true;
    const reward=success?150:0; credits+=reward;
    localStorage.setItem("per_credits",String(credits)); refreshHud();
    document.exitPointerLock?.();
    ui.hud.classList.add("hidden");
    document.getElementById("mobile-controls").classList.add("hidden");
    onResult({success,reward});
  }

  function buy(kind){
    const level=upgrades[kind];
    const cost=costs[kind];
    if(level>=5){onToast("UPGRADE MAX");return;}
    if(credits<cost){onToast("CREDITS INSUFFICIENT");return;}
    credits-=cost; upgrades[kind]++;
    localStorage.setItem("per_credits",String(credits));
    localStorage.setItem("per_upgrades",JSON.stringify(upgrades));
    onToast("UPGRADE PURCHASED"); refreshHud();
  }

  function start(){
    hasPlayed=true; running=true; paused=false;
    player.hp=100; player.energy=100; player.pos.set(0,1.7,12); player.yaw=0;player.pitch=0;player.vy=0;
    camera.position.copy(player.pos); camera.rotation.set(0,0,0);
    spawnEnemies(); refreshHud();
    if(!isTouch)canvas.requestPointerLock?.();
  }
  function restart(){start();}
  function pause(){paused=true;running=false;document.exitPointerLock?.();}
  function resume(){if(hasPlayed){running=true;paused=false;if(!isTouch)canvas.requestPointerLock?.();}}
  canvas.addEventListener("click",()=>{if(running&&!isTouch&&!pointerLocked)canvas.requestPointerLock?.();});
  document.addEventListener("pointerlockchange",()=>{pointerLocked=document.pointerLockElement===canvas;});
  document.addEventListener("mousemove",e=>{
    if(!running||paused||isTouch||!pointerLocked)return;
    player.yaw-=e.movementX*.0022;
    player.pitch-=e.movementY*.0022;
    player.pitch=THREE.MathUtils.clamp(player.pitch,-1.35,1.35);
  });
  document.addEventListener("keydown",e=>{
    keys[e.code]=true;
    if(e.code==="Space"){e.preventDefault();jump();}
    if(e.code==="KeyR"&&running)player.energy=Math.min(100+(upgrades.energy-1)*20,player.energy+25);
  });
  document.addEventListener("keyup",e=>keys[e.code]=false);
  canvas.addEventListener("mousedown",e=>{if(e.button===0)fireEMP();});

  function jump(){if(running&&!paused&&player.grounded){player.vy=5.5;player.grounded=false;}}
  // Touch joystick and drag-look.
  const stick=document.getElementById("move-stick"), knob=stick.querySelector(".stick-knob");
  let movePointer=null, moveX=0, moveY=0, lookPointer=null, lastLookX=0,lastLookY=0;
  stick.addEventListener("pointerdown",e=>{movePointer=e.pointerId;stick.setPointerCapture(e.pointerId);updateStick(e);});
  stick.addEventListener("pointermove",e=>{if(e.pointerId===movePointer)updateStick(e);});
  stick.addEventListener("pointerup",endStick);stick.addEventListener("pointercancel",endStick);
  function updateStick(e){
    const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    let dx=e.clientX-cx,dy=e.clientY-cy;const max=37,len=Math.hypot(dx,dy);
    if(len>max){dx=dx/len*max;dy=dy/len*max;}
    knob.style.transform=`translate(${dx}px,${dy}px)`;
    moveX=dx/max;moveY=dy/max;
  }
  function endStick(e){if(e.pointerId!==movePointer)return;movePointer=null;moveX=moveY=0;knob.style.transform="translate(0,0)";}
  const lookZone=document.getElementById("look-zone");
  lookZone.addEventListener("pointerdown",e=>{lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;lookZone.setPointerCapture(e.pointerId);});
  lookZone.addEventListener("pointermove",e=>{
    if(e.pointerId!==lookPointer||!running||paused)return;
    player.yaw-=(e.clientX-lastLookX)*.006;
    player.pitch-=(e.clientY-lastLookY)*.006;
    player.pitch=THREE.MathUtils.clamp(player.pitch,-1.25,1.25);
    lastLookX=e.clientX;lastLookY=e.clientY;
  });
  function endLook(e){if(e.pointerId===lookPointer)lookPointer=null;}
  lookZone.addEventListener("pointerup",endLook);lookZone.addEventListener("pointercancel",endLook);

  function update(dt){
    if(!running||paused)return;
    const forward=getForward(); forward.y=0;forward.normalize();
    const right=new THREE.Vector3(-forward.z,0,forward.x);
    let mx=0,mz=0;
    if(keys.KeyW||keys.ArrowUp)mz+=1;if(keys.KeyS||keys.ArrowDown)mz-=1;
    if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;
    mx+=moveX;mz-=moveY;
    const move=new THREE.Vector3().addScaledVector(right,mx).addScaledVector(forward,mz);
    if(move.lengthSq()>1)move.normalize();
    const sprint=keys.ShiftLeft||keys.ShiftRight?1.35:1;
    player.pos.addScaledVector(move,player.speed*sprint*dt);
    player.pos.x=THREE.MathUtils.clamp(player.pos.x,-22,22);
    player.pos.z=THREE.MathUtils.clamp(player.pos.z,-22,23);
    player.vy-=14*dt;player.pos.y+=player.vy*dt;
    if(player.pos.y<1.7){player.pos.y=1.7;player.vy=0;player.grounded=true;}
    camera.position.copy(player.pos);camera.rotation.order="YXZ";camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;

    player.energy=Math.min(100+(upgrades.energy-1)*20,player.energy+7*dt);
    for(const e of enemies){
      if(e.userData.disabled){e.userData.disabledAt+=dt;e.rotation.z=Math.min(.9,e.userData.disabledAt*2);continue;}
      const dx=player.pos.x-e.position.x,dz=player.pos.z-e.position.z,dist=Math.hypot(dx,dz);
      if(dist>2.1){e.position.x+=(dx/dist)*dt*(e.userData.type===1?1.1:1.65);e.position.z+=(dz/dist)*dt*(e.userData.type===1?1.1:1.65);}
      e.rotation.y=Math.atan2(dx,dz);
      e.position.y=Math.sin(clock.elapsedTime*3+e.userData.phase)*.035;
      e.userData.attackTimer-=dt;
      if(dist<3.1&&e.userData.attackTimer<=0){
        e.userData.attackTimer=1.25;player.hp=Math.max(0,player.hp-(e.userData.type===1?9:5));
        document.getElementById("damage-flash").style.background="rgba(255,45,45,.18)";
        setTimeout(()=>document.getElementById("damage-flash").style.background="rgba(255,45,45,0)",120);
        refreshHud();if(player.hp<=0)finish(false);
      }
    }
    for(const w of waveEffects){
      w.life+=dt;w.group.scale.setScalar(1+w.life*4);w.group.children.forEach(c=>c.material.opacity=Math.max(0,.72-w.life*1.4));
    }
    waveEffects=waveEffects.filter(w=>{if(w.life>.55){scene.remove(w.group);return false;}return true;});
    refreshHud();
  }

  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.04);
    update(dt);
    renderer.render(scene,camera);
  }
  animate();
  addEventListener("resize",()=>{
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,isTouch?1.5:2));
  });

  return {start,restart,pause,resume,fireEMP,jump,buy,refreshHud,isTouch,get hasPlayed(){return hasPlayed;},get costs(){return costs;}};
}
