const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const { Chess } = require('chess.js');
const crypto = require('crypto');
const PORT = process.env.PORT || 10000;
const rooms = new Map();
const waiting = [];
const server = http.createServer((req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({ok:true,service:'chess-arena',rooms:rooms.size,uptime:Math.floor(process.uptime())}));}
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('Chess Arena multiplayer server is running.');}
  res.writeHead(404);res.end('Not found');
});
const wss = new WebSocketServer({server});
function send(ws,obj){if(ws&&ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj));}
function roomCode(){let c;do{c=crypto.randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(c));return c;}
function roomInfo(room,ws,msg){const color=room.white===ws?'white':'black';send(ws,{type:'room',code:room.code,color,opponent:!!(room.white&&room.black),moves:room.game.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||'')),message:msg});}
function joinRoom(ws,room){if(room.white===ws||room.black===ws)return;if(!room.white){room.white=ws;ws.color='white';}else if(!room.black){room.black=ws;ws.color='black';}else return send(ws,{type:'error',message:'That room is full.'});ws.room=room.code;roomInfo(ws,room,'Room joined.');if(room.white&&room.black){send(room.white,{type:'opponent-joined'});send(room.black,{type:'opponent-joined'});}}
function broadcast(room,obj){send(room.white,obj);send(room.black,obj);}
wss.on('connection',ws=>{
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw.toString());}catch{return send(ws,{type:'error',message:'Invalid message.'});}
  if(m.type==='create'){
   if(ws.room)return send(ws,{type:'error',message:'Leave your current room first.'});
   const code=roomCode(),room={code,game:new Chess(),white:null,black:null};rooms.set(code,room);joinRoom(ws,room);return;
  }
  if(m.type==='join'){
   const code=String(m.code||'').toUpperCase(),room=rooms.get(code);if(!room)return send(ws,{type:'error',message:'Room not found. Check the code.'});if(ws.room)return send(ws,{type:'error',message:'You are already in a room.'});joinRoom(ws,room);return;
  }
  if(m.type==='matchmake'){
   if(ws.room)return send(ws,{type:'error',message:'Leave your current room first.'});
   let other;while(waiting.length&&!other){const candidate=waiting.shift();if(candidate!==ws&&candidate.readyState===WebSocket.OPEN&&!candidate.room)other=candidate;}
   if(!other){waiting.push(ws);return send(ws,{type:'queue',message:'Searching for an opponent…'});}
   const code=roomCode(),room={code,game:new Chess(),white:null,black:null};rooms.set(code,room);joinRoom(other,room);joinRoom(ws,room);
   send(room.white,{type:'matched',code,color:'white',moves:[]});send(room.black,{type:'matched',code,color:'black',moves:[]});return;
  }
  if(m.type==='move'){
   const room=rooms.get(ws.room);if(!room)return send(ws,{type:'error',message:'You are not in a room.'});
   if(!room.white||!room.black)return send(ws,{type:'error',message:'Waiting for an opponent.'});
   const expected=room.game.turn()==='w'?'white':'black';if(ws.color!==expected)return send(ws,{type:'error',message:'It is not your turn.'});
   const uci=String(m.uci||'');if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return send(ws,{type:'error',message:'Invalid move format.'});
   try{const move=room.game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||'q'});if(!move)return send(ws,{type:'error',message:'Illegal move.'});}
   catch{return send(ws,{type:'error',message:'Illegal move.'});}
   const status=room.game.isCheckmate()?'checkmate':room.game.isDraw()?'draw':room.game.isCheck()?'check':'active';
   broadcast(room,{type:'move',uci,ply:room.game.history().length,status});return;
  }
  send(ws,{type:'error',message:'Unknown action.'});
 });
 ws.on('close',()=>{
  const i=waiting.indexOf(ws);if(i>=0)waiting.splice(i,1);
  const room=rooms.get(ws.room);if(room){const other=room.white===ws?room.black:room.white;if(other)send(other,{type:'opponent-left'});if(room.white===ws)room.white=null;if(room.black===ws)room.black=null;if(!room.white&&!room.black)rooms.delete(room.code);}
 });
});
server.listen(PORT,'0.0.0.0',()=>console.log(`Chess Arena server listening on ${PORT}`));
