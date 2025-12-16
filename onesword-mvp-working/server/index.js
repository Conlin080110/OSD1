import { createServer } from "http";
import { Server } from "socket.io";

const httpServer = createServer();
const io = new Server(httpServer, { cors: { origin: "*" } });

const TICK_RATE = 60;
const STATE_HZ = 25;

let queue = [];
const rooms = new Map();

const WORLD = { w: 40, groundY: 12, gravity: 40, moveAccel: 80, jumpV: 16 };

const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const makeId = ()=>Math.random().toString(36).slice(2,10);

function statsToParams(s){
  const STR=s.STR||25,DEX=s.DEX||25,VIT=s.VIT||25,TEC=s.TEC||25;
  return {
    maxSpeed: clamp(6+0.25*Math.sqrt(DEX),6,10),
    dmg: clamp(10+0.6*Math.sqrt(STR),10,16),
    maxHp: clamp(100+2.5*Math.sqrt(VIT),100,140),
    dashCd: clamp(1.2-0.01*Math.sqrt(TEC),0.8,1.2)
  };
}

function newPlayer(id,side,stats){
  const p=statsToParams(stats);
  return {
    id,side,x:side?32:8,y:WORLD.groundY,vx:0,vy:0,facing:side? -1:1,onGround:true,
    hp:p.maxHp,maxHp:p.maxHp,dmg:p.dmg,maxSpeed:p.maxSpeed,dashCd:p.dashCd,
    hitstun:0,atkTimer:0,atkCd:0,dashTimer:0,dashCdTimer:0,
    guardHold:0,parryWin:0,guardStun:0
  };
}

function createRoom(a,b){
  const id=makeId();
  const room={
    id,players:{
      [a.id]:newPlayer(a.id,0,a.stats),
      [b.id]:newPlayer(b.id,1,b.stats)
    },
    inputs:{[a.id]:{},[b.id]:{}},winner:null
  };
  rooms.set(id,room);
  io.to(a.id).socketsJoin(id);
  io.to(b.id).socketsJoin(id);
  io.to(id).emit("match",{roomId:id});
}

function findRoom(sid){
  for(const r of rooms.values()) if(r.players[sid]) return r;
  return null;
}

io.on("connection",s=>{
  s.on("queue",({stats})=>{
    const sum=stats.STR+stats.DEX+stats.VIT+stats.TEC;
    if(sum!==100) return;
    queue.push({id:s.id,stats});
    if(queue.length>=2) createRoom(queue.shift(),queue.shift());
  });

  s.on("input",d=>{
    const r=findRoom(s.id);
    if(r) r.inputs[s.id]=d;
  });
});

setInterval(()=>{
  for(const r of rooms.values()) tick(r,1/TICK_RATE);
},1000/TICK_RATE);

function tick(room,dt){
  const ids=Object.keys(room.players);
  if(ids.length<2) return;
  for(const id of ids){
    const p=room.players[id],i=room.inputs[id]||{};
    p.hitstun=Math.max(0,p.hitstun-dt);
    p.guardHold=Math.max(0,p.guardHold-dt);
    p.parryWin=Math.max(0,p.parryWin-dt);

    if(i.guard && p.guardHold<=0){ p.parryWin=0.12; p.guardHold=0.6; }

    if(i.atk && p.atkCd<=0){ p.atkTimer=0.12; p.atkCd=0.35; }
  }
}

httpServer.listen(3000,()=>console.log("Server on 3000"));
