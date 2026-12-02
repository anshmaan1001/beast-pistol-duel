// BEAST ARENA Supabase client. Only the publishable key belongs in browser code.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

const SUPABASE_URL = "https://hztcubpfjgtzyypfxoei.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_U8JgoK1eGDk6EFtyCHa1Jg_wGlPq9x4";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const statusEl = $("roomStatus");
let user = null, activeRoom = null, roomChannel = null, slot = null, isOnline = false;

function status(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = "room-status " + type;
}
async function ensureUser() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) { user = session.user; return user; }
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  user = data.user;
  return user;
}
function showRoom(roomCode, playerSlot) {
  $("roomInvite").classList.remove("hidden");
  $("roomCodeDisplay").textContent = roomCode;
  $("roomWait").textContent = playerSlot === 1 ? "Waiting for Player 2…" : "Joined as Player 2";
  $("startOnlineBtn").classList.toggle("hidden", playerSlot !== 1);
}
async function connectRoom(roomId, roomCode, playerSlot, hostId) {
  activeRoom = { id: roomId, code: roomCode, hostId };
  slot = playerSlot;
  isOnline = true;
  showRoom(roomCode, playerSlot);
  if (roomChannel) await supabase.removeChannel(roomChannel);
  roomChannel = supabase.channel("beast-room-" + roomId, { config: { broadcast: { self: false } } });
  roomChannel
    .on("broadcast", { event: "game_event" }, ({ payload }) => {
      if (payload?.type === "fire" && payload.player_slot !== slot) {
        window.beastRemoteFire?.(payload.player_slot);
      }
      if (payload?.type === "restart" && payload.player_slot !== slot) {
        window.beastRemoteRestart?.();
      }
      if (payload?.type === "start") {
        launchOnlineGame();
      }
      if (payload?.type === "skin" && payload.player_slot !== slot) {
        window.beastApplySkin?.(payload.player_slot, payload.skin_id);
      }
      if (payload?.type === "win" && payload.winner_slot !== slot) {
        window.beastRemoteWin?.(payload.winner_slot);
      }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "room_players", filter: "room_id=eq." + roomId }, async () => {
      const { data, error } = await supabase.from("room_players").select("player_slot,user_id").eq("room_id", roomId);
      if (!error && data?.length === 2) {
        $("roomWait").textContent = "Both players connected — ready!";
        $("startOnlineBtn").classList.toggle("hidden", slot !== 1);
        status("Your friend joined. Host can start the duel.", "success");
      }
    })
    .subscribe((state) => {
      if (state === "SUBSCRIBED") status("Connected to room " + roomCode + ". Share the code with your friend.", "success");
      else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") status("Realtime connection failed. Refresh and try again.", "error");
    });
}
async function createRoom() {
  try {
    status("Connecting to BEAST ARENA…");
    await ensureUser();
    const { data, error } = await supabase.rpc("create_beast_room", { p_arena: "Neon City" });
    if (error) throw error;
    const room = data?.[0];
    if (!room) throw new Error("Room creation returned no room.");
    await connectRoom(room.room_id, room.room_code, room.player_slot, user.id);
  } catch (e) { status(e.message || "Could not create room.", "error"); }
}
async function joinRoom() {
  try {
    const code = $("roomCodeInput").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("Enter a valid 6-character room code.");
    status("Joining room…");
    await ensureUser();
    const { data, error } = await supabase.rpc("join_beast_room", { p_room_code: code });
    if (error) throw error;
    const room = data?.[0];
    if (!room) throw new Error("Room could not be joined.");
    await connectRoom(room.room_id, room.room_code, room.player_slot, room.host_id);
  } catch (e) { status(e.message || "Could not join room.", "error"); }
}
function launchOnlineGame() {
  $("playPanel").classList.add("hidden");
  $("gameSection").classList.remove("hidden");
  $("gameModeLabel").textContent = "ONLINE PRIVATE DUEL — PLAYER " + slot;
  $("gameNote").textContent = "Online room " + activeRoom.code + " • You are Player " + slot + ". Gun skins are cosmetic only.";
  window.startBeastGame?.(slot);
  const equippedSkin = (() => { try { return localStorage.getItem("beast-gun-skin") || "classic"; } catch { return "classic"; } })();
  roomChannel?.send({type:"broadcast",event:"game_event",payload:{type:"skin",player_slot:slot,skin_id:equippedSkin}});
  $("gameSection").scrollIntoView({ behavior: "smooth" });
}
$("createRoomBtn").addEventListener("click", createRoom);
$("joinRoomBtn").addEventListener("click", joinRoom);
$("roomCodeInput").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0,6); });
$("copyCode").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(activeRoom.code); $("copyCode").textContent = "COPIED!"; }
  catch { status("Copy blocked by browser. Select the room code to copy it.", "error"); }
});
$("startOnlineBtn").addEventListener("click", async () => {
  if (!activeRoom || slot !== 1) return;
  const { data, error } = await supabase.from("room_players").select("user_id").eq("room_id", activeRoom.id);
  if (error) return status(error.message, "error");
  if (data.length !== 2) return status("Waiting for your friend to join first.", "error");
  const { error: updateError } = await supabase.from("rooms").update({ status: "playing" }).eq("id", activeRoom.id);
  if (updateError) return status(updateError.message, "error");
  await roomChannel.send({ type: "broadcast", event: "game_event", payload: { type: "start" } });
  launchOnlineGame();
});
window.addEventListener("beast:restart", async () => {
  if (!isOnline || !roomChannel) return;
  await roomChannel.send({type:"broadcast",event:"game_event",payload:{type:"restart",player_slot:slot}});
  window.beastRemoteRestart?.();
});
window.addEventListener("beast:skin", async (event) => {
  if (!isOnline || !roomChannel) return;
  const skinId=event.detail?.skinId, playerSlot=event.detail?.playerSlot;
  if (playerSlot !== slot || !["classic","ice","toxic","royal","gold","stealth"].includes(skinId)) return;
  await roomChannel.send({type:"broadcast",event:"game_event",payload:{type:"skin",player_slot:slot,skin_id:skinId}});
});
window.addEventListener("beast:win", async (event) => {
  if (!isOnline || !roomChannel) return;
  // Either player may detect the final hit. Both clients simulate locally,
  // so restricting this event to the host drops wins detected by Player 2.
  const winnerSlot = event.detail?.winnerSlot;
  if (winnerSlot !== 1 && winnerSlot !== 2) return;
  const result = await roomChannel.send({
    type: "broadcast",
    event: "game_event",
    payload: { type: "win", winner_slot: winnerSlot, reported_by: slot }
  });
  if (result !== "ok") {
    console.error("BEAST ARENA winner broadcast failed:", result);
    status("Winner detected, but sync failed. Check Realtime connection.", "error");
  }
});
window.addEventListener("beast:fire", async (event) => {
  if (!isOnline || !roomChannel) return;
  const playerSlot = event.detail?.playerSlot;
  if (playerSlot !== slot) return;
  await roomChannel.send({ type: "broadcast", event: "game_event", payload: { type: "fire", player_slot: slot } });
});
window.beastRoomLeave = async () => {
  isOnline = false;
  if (roomChannel) await supabase.removeChannel(roomChannel);
  roomChannel = null; activeRoom = null; slot = null;
};
