"use strict";
const http = require("node:http");
const express = require("express");
const { Server } = require("socket.io");

const PORT = Number(process.env.PORT || 3000);
const WORLD = { width: 2200, height: 1400 };
const GARDEN_ROOM = "fayzbog-main";
const VOICE_ROOMS = new Set(["center", "lake", "rose"]);
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "https://akamabit.github.io").split(",").map(s => s.trim()).filter(Boolean);
const app = express();
app.disable("x-powered-by");
app.get("/", (_req, res) => res.type("text").send("Fayzbog realtime server is running."));
app.get("/health", (_req, res) => res.json({ ok: true, service: "fayzbog-realtime", players: players.size }));
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: (origin, cb) => (!origin || allowedOrigins.includes(origin)) ? cb(null, true) : cb(new Error("Origin not allowed")), methods: ["GET", "POST"] },
  transports: ["websocket", "polling"], pingInterval: 25000, pingTimeout: 20000
});
const players = new Map();
const voiceMembers = new Map();
const lastChatAt = new Map();

function cleanText(value, max) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max || 220);
}
function validNumber(n, min, max) {
  return typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
}
function publicPlayer(p) {
  return { id: p.id, name: p.name, role: p.role, icon: p.icon, color: p.color, x: p.x, y: p.y };
}
function nearbyRecipients(sender, radius) {
  const out = [];
  for (const p of players.values()) {
    if (p.id !== sender.id && Math.hypot(p.x - sender.x, p.y - sender.y) <= (radius || 430)) out.push(p.id);
  }
  return out;
}

io.on("connection", socket => {
  let player = null;
  let voiceRoom = null;

  socket.on("garden:join", (data = {}, ack = () => {}) => {
    if (player) return ack({ ok: true, player: publicPlayer(player) });
    const name = cleanText(data.name, 18) || "Mehmon";
    const role = cleanText(data.role, 24) || "Mehmon";
    const icon = cleanText(data.icon, 8) || "🌿";
    const color = /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : "#6b9256";
    const x = validNumber(data.x, 0, WORLD.width) ? data.x : 1030;
    const y = validNumber(data.y, 0, WORLD.height) ? data.y : 680;
    player = { id: socket.id, name, role, icon, color, x, y };
    players.set(socket.id, player);
    socket.join(GARDEN_ROOM);
    socket.emit("garden:players", Array.from(players.values()).filter(p => p.id !== socket.id).map(publicPlayer));
    socket.to(GARDEN_ROOM).emit("garden:player-joined", publicPlayer(player));
    ack({ ok: true, player: publicPlayer(player) });
  });

  socket.on("player:move", pos => {
    if (!player || !pos || !validNumber(pos.x, 0, WORLD.width) || !validNumber(pos.y, 0, WORLD.height)) return;
    if (Math.hypot(pos.x - player.x, pos.y - player.y) > 70) return;
    player.x = pos.x; player.y = pos.y;
    socket.to(GARDEN_ROOM).emit("player:moved", { id: player.id, x: player.x, y: player.y, dir: Number(pos.dir) || 0 });
  });

  socket.on("chat:send", data => {
    if (!player || !data) return;
    const now = Date.now();
    if (now - (lastChatAt.get(socket.id) || 0) < 650) return;
    lastChatAt.set(socket.id, now);
    const text = cleanText(data.text, 220);
    if (!text) return;
    const message = { id: socket.id + "-" + now, from: socket.id, name: player.name, text, time: new Date(now).toISOString() };
    if (data.room === "global") {
      io.to(GARDEN_ROOM).emit("chat:message", { ...message, room: "global" });
    } else if (data.room === "nearby") {
      nearbyRecipients(player).forEach(id => io.to(id).emit("chat:message", { ...message, room: "nearby" }));
      socket.emit("chat:message", { ...message, room: "nearby", mine: true });
    } else if (data.room === "private") {
      const target = cleanText(data.target, 80);
      if (!target || target === socket.id || !players.has(target)) return;
      io.to(target).emit("chat:message", { ...message, room: "private", target: socket.id });
      socket.emit("chat:message", { ...message, room: "private", target, mine: true });
    }
  });

  socket.on("voice:join", room => {
    if (!player || !VOICE_ROOMS.has(room)) return;
    if (voiceRoom) leaveVoice();
    voiceRoom = room;
    const channel = "voice:" + room;
    const peers = Array.from(voiceMembers.get(room) || []).filter(id => id !== socket.id);
    if (!voiceMembers.has(room)) voiceMembers.set(room, new Set());
    voiceMembers.get(room).add(socket.id);
    socket.join(channel);
    socket.emit("voice:peers", peers);
    socket.to(channel).emit("voice:peer-joined", { id: socket.id, name: player.name });
  });

  socket.on("voice:signal", data => {
    if (!player || !voiceRoom || !data || !data.to || !voiceMembers.get(voiceRoom)?.has(data.to)) return;
    io.to(data.to).emit("voice:signal", { from: socket.id, signal: data.signal });
  });

  function leaveVoice() {
    if (!voiceRoom) return;
    const channel = "voice:" + voiceRoom;
    socket.to(channel).emit("voice:peer-left", { id: socket.id });
    socket.leave(channel);
    const members = voiceMembers.get(voiceRoom);
    if (members) {
      members.delete(socket.id);
      if (!members.size) voiceMembers.delete(voiceRoom);
    }
    voiceRoom = null;
  }
  socket.on("voice:leave", leaveVoice);
  socket.on("disconnect", () => {
    leaveVoice();
    if (player) {
      players.delete(socket.id);
      socket.to(GARDEN_ROOM).emit("garden:player-left", { id: socket.id });
    }
    lastChatAt.delete(socket.id);
  });
});
server.listen(PORT, () => console.log("Fayzbog realtime server listening on port " + PORT));
