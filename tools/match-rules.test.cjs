const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const source=fs.readFileSync('fwf-arena.html','utf8');
function fn(name){const start=source.indexOf(`function ${name}(`);assert.ok(start>=0);let i=source.indexOf('{',start),depth=1;for(let j=i+1;j<source.length;j++){if(source[j]==='{')depth++;if(source[j]==='}'&&!--depth)return source.slice(start,j+1);}}
function fixture(){
  const ctx={
    Math,currentEnv:'arena',
    envBounds:()=>({x:ctx.RING_HALF,z:ctx.RING_HALF}),
    performance:{now:()=>10000},S:1.5,RING_HALF:4.5,MAT_TOP:1.95,Match:{type:'ffa',state:'fighting',fighters:[],pin:{target:null,by:null,t:0}},events:[]
  };
  for(const n of ['dynCamTrigger','playLab2','playBank','playBell','crowdReact','flashHealthBar','triggerRumble','updateHUD','brushRopes'])ctx[n]=()=>{};
  ctx.torsoUp=()=>({y:1});
  ctx.isDown=c=>!!c.down;
  ctx.isUpright=c=>!c.down;
  ctx.kickOut=()=>ctx.events.push('kick');
  ctx.onFall=()=>ctx.events.push('fall');
  ctx.updateTraining=()=>ctx.events.push('training');
  vm.createContext(ctx);
  vm.runInContext(['envEdgeRatio','inRing','isOutsideRing','canKickOut','updatePin','damageCat','updateReentry','updateMatch'].map(fn).join('\n'),ctx);
  return ctx;
}
function cat(x=0,z=0,y=1.95){return{state:'in',name:'QA',hp:250,maxHp:250,downTimer:0,outTimer:0,lastMoveAt:10,lastMoveX:-1,lastMoveZ:0,reentryCooldownUntil:0,bodies:{torso:{position:{x,y,z},velocity:{x:0,y:0,z:0},wakeUp(){}}}};}
test('all four mat corners count as inside, side exterior does not',()=>{const c=fixture();for(const x of [-4,4])for(const z of [-4,4])assert.equal(c.inRing(cat(x,z)),true);assert.equal(c.inRing(cat(4.6,0)),false);});
test('corners do not accumulate outside time',()=>{const c=fixture();assert.equal(c.isOutsideRing(cat(4,4)),false);assert.equal(c.isOutsideRing(cat(5,0,0)),true);});
test('low HP corner pin completes at three seconds',()=>{const c=fixture(),a=cat(4,4),b=cat(3.9,4);a.down=true;a.hp=75;c.Match.fighters=[a,b];c.updatePin(3);assert.deepEqual(c.events,['fall']);});
test('healthy cat kicks out at two, broken proximity resets pin',()=>{const c=fixture(),a=cat(),b=cat(.1);a.down=true;c.Match.fighters=[a,b];c.updatePin(2);assert.deepEqual(c.events,['kick']);b.bodies.torso.position.x=3;c.updatePin(.1);assert.equal(c.Match.pin.target,null);});
test('training cannot damage or trigger match rules',()=>{const c=fixture(),a=cat();c.Match.type='training';c.Match.fighters=[a];c.damageCat(a,300,null);c.updateMatch(30);assert.equal(a.hp,250);assert.deepEqual(c.events,['training']);});
test('damage clamps HP and defers KO to match update',()=>{const c=fixture(),a=cat();c.damageCat(a,300,null);assert.equal(a.hp,0);assert.equal(a.koPending,true);c.Match.fighters=[a];c.updateMatch(.1);assert.deepEqual(c.events,['fall']);});
test('reentry ignores mat corners but hops outside corner with fresh intent',()=>{const c=fixture(),a=cat(4,4,0);c.updateReentry(a);assert.equal(a.bodies.torso.velocity.y,0);const b=cat(4.8,4.8,0);b.lastMoveZ=-1;c.updateReentry(b);assert.equal(b.bodies.torso.velocity.y,7.5);});
test('stale movement never triggers a reentry hop',()=>{const c=fixture(),a=cat(4.8,0,0);a.lastMoveAt=0;c.updateReentry(a);assert.equal(a.bodies.torso.velocity.y,0);});
test('AI approaches opponents at mat corners rather than retreating as outside',()=>{const c=fixture(),a=cat(4,4),b=cat(2,4);a.ai={nextThink:0,moveDir:{set(x,y,z){this.x=x;this.z=z;}}};a.staggerUntil=0;c.nearestOpponent=()=>b;c.catMove=()=>{};c.catStop=()=>{};c.Math=Object.create(Math);c.Math.random=()=>.7;vm.runInContext(fn('updateAI'),c);c.updateAI(a,.1);assert.equal(a.ai.moveDir.x,-1);assert.equal(a.ai.moveDir.z,0);});

test('human reversal and braking preserve vertical reactions, AI still coasts',()=>{
  const c=fixture();
  c.MOVE_SPEED=4;
  vm.runInContext(['catMove','catStop'].map(fn).join('\n'),c);
  for(const flags of [{isPlayer:true},{remote:true},{}]){
    const a=Object.assign(cat(),flags,{autoStepCooldownUntil:11});
    a.bodies.head={velocity:{x:2,y:-3,z:2}};
    const v=a.bodies.head.velocity;
    const human=a.isPlayer||a.remote;
    c.catMove(a,-1,0);
    assert.deepEqual(v,{x:human?-4:2-6*.22,y:-3,z:human?0:2-2*.22});
    const {x,z}=v;
    c.catStop(a);
    assert.equal(Math.abs(v.x),human?0:x*.55);
    assert.equal(v.z,human?0:z*.55);
    assert.equal(v.y,-3);
  }
});

test('lobby only shows a loading label when an opponent is present',()=>{
  const elements={};
  const Net={slot:null,players:[],ready:false};
  const ctx={
    Net,WebSocket:{OPEN:1},BELT_DEFAULT:{},
    document:{getElementById:id=>elements[id]??={}},
    playerCat:()=>null,mpLobbyStatus:()=>{},mpBeltConfigFromJSON:()=>null,drawBeltToCanvas:()=>{},
  };
  vm.runInNewContext(fn('mpRenderLobby'),ctx);
  function check(label,disabled){
    ctx.mpRenderLobby();
    assert.equal(elements.mpReadyBtn.textContent,label);
    assert.equal(elements.mpReadyBtn.disabled,disabled);
  }
  check('Ready',true);
  Object.assign(Net,{code:'ABCDEF',slot:0,ws:{readyState:1}});
  check('Ready',true);
  Net.players[1]={name:'Guest',cat:'Mabel'};
  check("Loading opponent's cat…",true);
  Net.remoteCat={};
  Net.remoteLoaded=true;
  check('Ready',false);
  Net.ready=true;
  check('Ready ✓ — waiting for opponent…',true);
});

test('relay pause suppresses attacks until a resumed state arrives',()=>{
  const Net={active:true,isHost:true,slot:0,players:[]};
  const ctx={Net,Match:{state:'fighting'},performance:{now:()=>1000},events:[]};
  for(const name of ['mpShowWait','mpHideWait','mpApplyAct','mpRenderLobby','playLab2']){
    ctx[name]=()=>ctx.events.push(name);
  }
  vm.runInNewContext(['mpIsGuest','mpPaused','mpAct','mpHandleMessage'].map(fn).join('\n'),ctx);
  const state=paused=>ctx.mpHandleMessage({type:'state',paused,players:[{}, {connected:!paused}]});
  const input={type:'input',seq:2,act:{kind:'pounce'}};
  state(true);
  assert.equal(ctx.mpPaused(),true);
  assert.equal(ctx.mpAct('pounce',{}),true); // consume the action before local fallback
  ctx.mpHandleMessage(input);
  assert.equal(ctx.events.includes('mpApplyAct'),false);
  assert.ok(ctx.events.includes('mpShowWait'));
  state(false);
  assert.equal(ctx.mpPaused(),false);
  assert.equal(ctx.mpAct('pounce',{}),false);
  ctx.mpHandleMessage(input);
  assert.ok(ctx.events.includes('mpHideWait'));
  assert.equal(ctx.events.filter(e=>e==='mpApplyAct').length,1);
  Net.active=false;
  Net.paused=true;
  assert.equal(ctx.mpPaused(),false);
});

test('ground support removes roll and pitch without changing heading or travel',()=>{
  const c=fixture(),a=cat(0,0,0.575*1.35);
  Object.assign(c,{CAT_H:1.35,surfaceYAt:()=>0,torsoForwardYaw:()=>Math.PI/2});
  vm.runInContext(['walkingOnGround','steadyFooting'].map(fn).join('\n'),c);
  const b=a.bodies.torso;
  b.angularVelocity={x:1,y:2,z:3};
  b.velocity={x:4,y:0.2,z:-1};
  b.quaternion={set(...values){this.values=values;}};
  c.steadyFooting(a,10);
  assert.equal(b.quaternion.values,undefined); // AI
  a.isPlayer=true;
  c.steadyFooting(a,10);
  assert.deepEqual(b.quaternion.values,[0,Math.sin(Math.PI/4),0,Math.cos(Math.PI/4)]);
  assert.deepEqual(b.angularVelocity,{x:0,y:2,z:0});
  assert.deepEqual(b.velocity,{x:4,y:0.2,z:-1});
  for(const flags of [{grabbedBy:{}},{grabbing:{}},{pounceAt:9.9},{thrownAt:9.9},
    {reactionUntil:10.5},{hopUntil:10.5},{staggerUntil:11},{aiOverride:true},{state:'ko'}]){
    assert.equal(c.walkingOnGround({...a,...flags},10),false);
  }
  assert.equal(c.walkingOnGround({...a,isPlayer:false,remote:true},10),true);
  c.Match.pin.target=a;
  assert.equal(c.walkingOnGround(a,10),false);
  c.Match.pin.target=null;
  b.velocity.y=-6;
  assert.equal(c.walkingOnGround(a,10),false);
  b.velocity.y=0;
  b.position.y+=1;
  assert.equal(c.walkingOnGround(a,10),false);
  b.position.y-=1;
  c.torsoUp=()=>({y:0.1});
  assert.equal(c.walkingOnGround(a,10),false);
});

test('continuous ramps skip hops while flower beds and thin hub walls trigger them',()=>{
  const c=fixture();
  Object.assign(c,{MOVE_SPEED:6,CAT_H:1.35,AUTO_STEP_MAX_RISE:1.15*1.35,HUB_STEP_MAX_RISE:1.45*1.35,AUTO_STEP_HOP_SPEED:4.4});
  vm.runInContext(fn('catMove'),c);
  function climb(surface,offset,hub=false,prop=()=>0){
    c.Hub={active:hub};
    const a=cat(0,0,0.78);
    a.isPlayer=true;
    c.surfaceYAt=surface;
    c.stepSurfaceAhead=x=>Math.max(surface(x)+offset,prop(x));
    c.catMove(a,1,0);
    return a.bodies.torso.velocity.y;
  }
  assert.equal(climb(x=>x*0.45,0.07),0);
  assert.equal(climb(x=>x*0.45,0.07,true),0);
  assert.equal(climb(x=>Math.max(0,x-1)*0.45,0.07,true),0); // ramp starts beyond the near probes
  assert.equal(climb(x=>Math.min(0.3,x*0.45),0.07,true),0); // crest
  const wall=x=>x>1.3&&x<1.5?1.8:0;
  assert.ok(climb(()=>0,0,true,wall)>0);
  assert.ok(climb(x=>x*0.19,0,true,wall)>0);
  assert.equal(climb(x=>x*0.19,0),0);
  assert.equal(climb(x=>x>0.3?0.42:0,0),4.4+0.42*2.2);
  assert.equal(climb(x=>x>0.5?1.56:0,0),0);
});
