
import { WebSocketServer, WebSocket } from "ws";
import Ball from "../models/Ball.js";

const clients = new Map();

export const setupWebSocket = (server) => {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url, "http://localhost");

    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  });

  wss.on("connection", async (ws, request) => {
    const url = new URL(request.url, "http://localhost");

    const matchId = url.searchParams.get("matchId") || "demo";

    const since = Math.max(
      0,
      Number.parseInt(url.searchParams.get("since") || "0", 10) || 0
    );

    const state = {
      ws,
      replaying: true,
      lastSeq: since,
      queue: [],
    };

    if (!clients.has(matchId)) {
      clients.set(matchId, new Set());
    }

    // Subscribe before reading history.
    clients.get(matchId).add(state);

    const sendBall = (ball) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      if (ball.seq <= state.lastSeq) return;

      ws.send(
        JSON.stringify({
          type: "ball",
          ...ball,
        })
      );

      state.lastSeq = ball.seq;
    };

    try {
      // Replay all missed balls.
      const missedBalls = await Ball.find({
        matchId,
        seq: { $gt: since },
      })
        .sort({ seq: 1 })
        .lean();

      for (const ball of missedBalls) {
        sendBall(ball);
      }

      // Deliver balls received during replay.
      state.queue.sort((a, b) => a.seq - b.seq);

      for (const ball of state.queue) {
        sendBall(ball);
      }

      state.queue = [];
      state.replaying = false;

      ws.send(
        JSON.stringify({
          type: "replay_complete",
          lastSeq: state.lastSeq,
        })
      );
    } catch (error) {
      console.error("WebSocket replay error:", error.message);
      ws.close(1011, "Replay failed");
    }

    ws.on("close", () => {
      clients.get(matchId)?.delete(state);

      if (clients.get(matchId)?.size === 0) {
        clients.delete(matchId);
      }
    });
  });

  return wss;
};

// Broadcast saved cricket balls.
export const broadcastBall = (matchId, ball) => {
  const matchClients = clients.get(matchId);

  if (!matchClients) return;

  for (const state of matchClients) {
    if (state.ws.readyState !== WebSocket.OPEN) continue;

    if (state.replaying) {
      state.queue.push(ball);
    } else if (ball.seq > state.lastSeq) {
      state.ws.send(
        JSON.stringify({
          type: "ball",
          ...ball,
        })
      );

      state.lastSeq = ball.seq;
    }
  }
};

// Broadcast chat messages to connected fans.
export const broadcastChat = (matchId, chat) => {
  const matchClients = clients.get(matchId);

  if (!matchClients) return;

  for (const state of matchClients) {
    if (state.ws.readyState !== WebSocket.OPEN) continue;

    state.ws.send(
      JSON.stringify({
        type: "chat",
        chat,
      })
    );
  }
};

// Broadcast AI commentary to connected fans.
export const broadcastCommentary = (matchId, ball) => {
  const matchClients = clients.get(matchId);

  if (!matchClients) return;

  for (const state of matchClients) {
    if (state.ws.readyState !== WebSocket.OPEN) continue;

    state.ws.send(
      JSON.stringify({
        type: "commentary",
        seq: ball.seq,
        commentary: ball.commentary,
      })
    );
  }
};
