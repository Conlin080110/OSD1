const c=document.getElementById("c"),ctx=c.getContext("2d");
const s=io("http://localhost:3000",{transports:["websocket"]});
document.getElementById("queue").onclick=()=>{
  s.emit("queue",{stats:{STR:25,DEX:25,VIT:25,TEC:25}});
};
