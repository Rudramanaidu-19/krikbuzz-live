
# Krikbuzz Live 🏏

A real-time cricket match centre with live ball-by-ball updates, fan predictions, leaderboard, fan chat, and AI-powered match assistance.

## Features

- User registration and login with JWT authentication.
- Role-based access control for fans and administrators.
- Live cricket scoreboard with runs, wickets, overs, and run rate.
- Real-time ball-by-ball updates using WebSockets.
- Automatic demo match simulator.
- Fan predictions for the next over.
- Prediction scoring and live leaderboard.
- Fan chat with message moderation and rate limiting.
- Ask the Match API for answers based on stored match data.
- Responsive React frontend.

## Technology Stack

### Frontend
- React.js
- Vite
- Tailwind CSS
- Axios
- Lucide React
- Recharts

### Backend
- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- JWT Authentication
- WebSocket (ws)

### AI
- Google Gemini API for AI commentary and moderation.
- Database-grounded match question answering.

## Project Structure

```text
krikbuzz-live/
├── client/
│   ├── src/
│   └── package.json
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── server.js
│   └── package.json
├── README.md
└── ARCHITECTURE.md
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd krikbuzz-live
```

### 2. Backend setup

```bash
cd server
npm install
```

Create a `.env` file inside the server folder:

```env
PORT=5000
MONGO_URI=YOUR_MONGODB_CONNECTION_STRING
JWT_SECRET=YOUR_SECRET
CLIENT_URL=http://localhost:5173
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Start the backend:

```bash
npm run dev
```

### 3. Frontend setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Open:

http://localhost:5173

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Backend health |
| POST | /api/auth/signup | Register user |
| POST | /api/auth/login | Login |
| GET | /api/matches | Get matches |
| GET | /api/matches/:id | Match details |
| GET | /api/matches/:id/balls | Ball feed |
| POST | /api/matches/:id/simulate | Admin simulation |
| POST | /api/matches/:id/predictions | Submit prediction |
| GET | /api/matches/:id/leaderboard | Get leaderboard |
| POST | /api/matches/:id/chat | Send chat message |
| POST | /api/matches/:id/ask | Ask match question |

## WebSocket

Connect using:

```text
ws://localhost:5000/ws?matchId=demo&since=0
```

The server sends ball events with increasing sequence numbers.

The client can reconnect using its last received sequence number to retrieve missed balls.

## Security

- Password hashing with bcrypt.
- JWT-based authentication.
- Admin-only protected routes.
- Chat rate limiting.
- AI-assisted chat moderation.
- Environment variables for sensitive configuration.

## License

This project was developed as a full-stack cricket application assignment.
