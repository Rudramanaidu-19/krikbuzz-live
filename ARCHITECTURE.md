
# Krikbuzz Live - System Architecture

## 1. Overview

Krikbuzz Live is a real-time cricket match centre built using React, Node.js, Express, MongoDB, and WebSockets.

The application provides live match updates, fan predictions, leaderboard, fan chat, and AI-powered match assistance.

## 2. High-Level Architecture

```text
                 USER / FAN / ADMIN
                         |
                         v
                REACT FRONTEND
                  (Vite + UI)
                         |
              HTTP REST API + WebSocket
                         |
                         v
                 NODE.JS SERVER
                    (Express)
                         |
       +-----------------+------------------+
       |                 |                  |
       v                 v                  v
 Authentication      Match APIs         WebSocket Hub
       |                 |                  |
       v                 v                  v
   JWT Auth         Ball Simulator      Live Fanout
       |                 |                  |
       +-----------------+------------------+
                         |
                         v
                    MONGODB
       +----------+----------+----------+
       |          |          |          |
      Users      Balls   Predictions   Chat
                         |
                         v
                   AI SERVICES
              Gemini Commentary
              Chat Moderation
              Match Q&A
```

## 3. Frontend Architecture

The React frontend provides:

- Live scoreboard.
- Ball-by-ball match feed.
- Fan predictions.
- Leaderboard.
- Fan chat.
- Ask the Match interface.
- Login and registration.

Axios is used for HTTP API requests.

The native WebSocket client receives real-time match events and updates the interface.

## 4. Backend Architecture

The Express backend is organized into:

### Controllers
Handle authentication, matches, predictions, chat, and match questions.

### Models
Mongoose schemas define:

- User
- Match
- Ball
- Prediction
- Chat

### Routes
Expose REST API endpoints for frontend communication.

### Middleware
JWT authentication and role-based access control protect restricted endpoints.

### Services
Handle WebSocket connections, match simulation, AI commentary, and chat moderation.

## 5. Real-Time Communication

The ball simulator generates match deliveries and stores each delivery in MongoDB with an increasing sequence number.

After storing a ball, the backend broadcasts the event to connected WebSocket clients.

Each event contains:

- Event type
- Match ID
- Sequence number
- Ball details
- Updated match information

## 6. Reconnection and Missed Events

The frontend maintains the last received sequence number.

When a connection is interrupted, the client reconnects with:

```text
/ws?matchId=demo&since=LAST_SEQUENCE
```

The server retrieves all stored balls after that sequence number in ascending order.

It sends missed events before continuing with live updates.

This prevents missed deliveries during temporary disconnections.

## 7. Prediction System

Fans submit predictions for the next over using three run buckets:

- 0-5
- 6-10
- 11+

Predictions are locked when the over starts.

After the over finishes, the backend calculates points:

- Exact bucket: 10 points.
- Adjacent bucket: 3 points.
- Incorrect bucket: 0 points.

The leaderboard displays accumulated scores.

## 8. Fan Chat and Moderation

Fans send messages through the chat API.

The backend:

1. Validates the message.
2. Checks the rate limit.
3. Runs moderation.
4. Stores approved messages in MongoDB.
5. Broadcasts approved messages through WebSockets.

Unsafe messages are rejected.

## 9. AI Integration

### AI Commentary
Generates short commentary using ball information.

### Chat Moderation
Checks messages for abusive content.

### Ask the Match
Answers questions using stored match information to avoid inventing statistics.

## 10. Security

- Passwords are hashed using bcrypt.
- JWT tokens authenticate users.
- Admin-only endpoints use role-based authorization.
- Chat messages have rate limits.
- API keys and database credentials are stored in environment variables.

## 11. Future Improvements

- Redis Pub/Sub for multi-instance WebSocket scaling.
- Distributed rate limiting.
- Push notifications.
- Progressive Web App support.
- More advanced match analytics.
