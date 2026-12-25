
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  LayoutDashboard,
  Radio,
  Trophy,
  Target,
  MessageCircle,
  Sparkles,
  ChevronRight,
  Zap,
  CircleDot,
  Menu,
  X,
  ArrowUpRight,
  ShieldCheck,
  Send,
  LogIn,
  LogOut,
  RefreshCw,
} from "lucide-react";

// Prefer the new Vercel environment variable.
// Remove any trailing slash to prevent double slashes in API requests.
const API = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

const WS = API.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");

const MATCH_ID = "demo";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Live Matches", icon: Radio },
  { name: "Predictions", icon: Target },
  { name: "Leaderboard", icon: Trophy },
  { name: "Fan Chat", icon: MessageCircle },
  { name: "Ask AI", icon: Sparkles },
];

// Common API request helper
async function request(path, options = {}) {
  const token = localStorage.getItem("krikbuzz_token");

  let response;

  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    console.error("API connection error:", error);

    throw new Error(
      "Cannot connect to the backend. Please check the API URL and Render service status."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed (${response.status})`
    );
  }

  return data;
}

function App() {
  const [active, setActive] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("krikbuzz_user"));
    } catch {
      return null;
    }
  });

  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [messages, setMessages] = useState([]);

  const [bucket, setBucket] = useState("0-5");
  const [chatText, setChatText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const lastSeqRef = useRef(0);

  const legalBalls = Number(match?.legalBalls || 0);
  const currentOver = Math.floor(legalBalls / 6);

  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

  const runRate = legalBalls
    ? ((Number(match?.runs || 0) * 6) / legalBalls).toFixed(2)
    : "0.00";

  // LOAD MATCH
  const loadMatch = useCallback(async () => {
    try {
      const data = await request("/api/matches");

      const matches = Array.isArray(data) ? data : data.matches || [];

      const demo = matches.find(
        (item) => item.matchId === MATCH_ID || item._id === MATCH_ID
      );

      if (demo) {
        setMatch(demo);
      } else {
        const single = await request(`/api/matches/${MATCH_ID}`);
        setMatch(single.match || single);
      }

      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // LOAD BALLS
  const loadBalls = useCallback(async () => {
    try {
      const data = await request(
        `/api/matches/${MATCH_ID}/balls?since=0`
      );

      const receivedBalls = data.balls || [];

      setBalls(receivedBalls);

      lastSeqRef.current = receivedBalls.reduce(
        (max, ball) => Math.max(max, Number(ball.seq || 0)),
        0
      );
    } catch (err) {
      setError(err.message);
    }
  }, []);

  // LOAD LEADERBOARD
  const loadLeaderboard = useCallback(async () => {
    try {
      const data = await request(
        `/api/matches/${MATCH_ID}/leaderboard`
      );

      setLeaderboard(
        Array.isArray(data) ? data : data.leaderboard || []
      );
    } catch (err) {
      console.error("Leaderboard:", err.message);
    }
  }, []);

  // LOAD CHAT MESSAGES
  const loadMessages = useCallback(async () => {
    try {
      const data = await request(`/api/matches/${MATCH_ID}/chat`);

      setMessages(data.messages || data.chats || []);
    } catch (err) {
      console.error("Chat:", err.message);
    }
  }, []);

  // INITIAL DATA AND PERIODIC REFRESH
  useEffect(() => {
    loadMatch();
    loadBalls();
    loadLeaderboard();
    loadMessages();

    const timer = setInterval(() => {
      loadMatch();
      loadLeaderboard();
    }, 10000);

    return () => clearInterval(timer);
  }, [loadMatch, loadBalls, loadLeaderboard, loadMessages]);

  // WEBSOCKET CONNECTION WITH MISSED-BALL RECOVERY
  useEffect(() => {
    let socket;
    let reconnectTimer;
    let stopped = false;

    const connect = () => {
      if (stopped) return;

      try {
        socket = new WebSocket(
          `${WS}/ws?matchId=${MATCH_ID}&since=${lastSeqRef.current}`
        );

        socket.onopen = () => {
          console.log("Krikbuzz WebSocket connected.");
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.type === "ball") {
              setBalls((previous) => {
                const sequence = Number(data.seq);

                if (
                  previous.some(
                    (item) => Number(item.seq) === sequence
                  )
                ) {
                  return previous;
                }

                lastSeqRef.current = Math.max(
                  lastSeqRef.current,
                  sequence
                );

                return [...previous, data]
                  .sort(
                    (a, b) => Number(a.seq) - Number(b.seq)
                  )
                  .slice(-100);
              });

              loadMatch();
            }

            if (data.type === "commentary") {
              setBalls((previous) =>
                previous.map((ball) =>
                  Number(ball.seq) === Number(data.seq)
                    ? {
                        ...ball,
                        commentary:
                          data.commentary ||
                          data.ball?.commentary ||
                          "",
                      }
                    : ball
                )
              );
            }

            if (data.type === "chat" && data.chat) {
              setMessages((previous) => {
                const incomingId = data.chat._id;

                if (
                  incomingId &&
                  previous.some(
                    (item) => item._id === incomingId
                  )
                ) {
                  return previous;
                }

                return [...previous, data.chat].slice(-100);
              });
            }
          } catch (err) {
            console.error("WebSocket message error:", err);
          }
        };

        socket.onclose = () => {
          if (!stopped) {
            console.log("WebSocket disconnected. Reconnecting...");

            reconnectTimer = setTimeout(connect, 3000);
          }
        };

        socket.onerror = () => {
          socket?.close();
        };
      } catch (err) {
        console.error("WebSocket connection error:", err);

        if (!stopped) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      }
    };

    connect();

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [loadMatch]);

  // LOGIN AND SIGNUP
  async function handleAuth(event) {
    event.preventDefault();

    setAuthLoading(true);
    setError("");
    setNotice("");

    try {
      const endpoint =
        authMode === "signup"
          ? "/api/auth/signup"
          : "/api/auth/login";

      const data = await request(endpoint, {
        method: "POST",
        body: JSON.stringify(authForm),
      });

      localStorage.setItem("krikbuzz_token", data.token);
      localStorage.setItem(
        "krikbuzz_user",
        JSON.stringify(data.user)
      );

      setUser(data.user);

      setNotice(
        authMode === "signup"
          ? "Account created successfully!"
          : "Successfully logged in!"
      );

      setActive("Dashboard");

      setAuthForm({
        name: "",
        email: "",
        password: "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  // LOGOUT
  function logout() {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");

    setUser(null);
    setActive("Dashboard");
    setNotice("You have logged out.");
  }

  // PREDICTIONS
  async function submitPrediction(event) {
    event.preventDefault();

    setError("");
    setNotice("");

    if (!user) {
      setError("Please log in to submit a prediction.");
      setActive("Login");
      return;
    }

    try {
      await request(
        `/api/matches/${MATCH_ID}/predictions`,
        {
          method: "POST",
          body: JSON.stringify({
            innings: match?.innings || 1,
            over: currentOver + 1,
            bucket,
          }),
        }
      );

      setNotice("Your prediction was submitted!");

      loadLeaderboard();
    } catch (err) {
      setError(err.message);
    }
  }

  // FAN CHAT
  async function sendChat(event) {
    event.preventDefault();

    if (!user) {
      setError("Please log in to use fan chat.");
      setActive("Login");
      return;
    }

    if (!chatText.trim()) return;

    try {
      await request(`/api/matches/${MATCH_ID}/chat`, {
        method: "POST",
        body: JSON.stringify({
          text: chatText.trim(),
        }),
      });

      setChatText("");
      loadMessages();
    } catch (err) {
      setError(err.message);
    }
  }

  // ASK MATCH
  async function askMatch(event) {
    event.preventDefault();

    if (!question.trim()) return;

    setAnswer("");
    setError("");

    try {
      const data = await request(
        `/api/matches/${MATCH_ID}/ask`,
        {
          method: "POST",
          body: JSON.stringify({
            question: question.trim(),
          }),
        }
      );

      setAnswer(data.answer || "No answer available.");
    } catch (err) {
      setError(err.message);
    }
  }

  const latestBalls = [...balls].reverse().slice(0, 12);

  return (
    <div className="min-h-screen bg-[#080B16] text-slate-100">
      <div className="flex min-h-screen">

        {/* SIDEBAR */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-white/5 bg-[#0D1222] p-5 transition-transform lg:static lg:translate-x-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-12 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 shadow-lg shadow-violet-500/20">
                <Activity size={25} />
              </div>

              <div>
                <h1 className="text-xl font-black tracking-tight">
                  KRIK<span className="text-violet-400">BUZZ</span>
                </h1>

                <p className="text-[10px] tracking-[3px] text-slate-500">
                  LIVE CRICKET CENTRE
                </p>
              </div>
            </div>

            <button
              className="lg:hidden"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            >
              <X size={21} />
            </button>
          </div>

          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
            Main Menu
          </p>

          <nav className="space-y-2">
            {navigation.map(({ name, icon: Icon }) => (
              <button
                key={name}
                onClick={() => {
                  setActive(name);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                  active === name
                    ? "border border-violet-400/20 bg-gradient-to-r from-violet-500/20 to-cyan-500/10 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={19} />

                {name}

                {name === "Live Matches" && (
                  <span className="ml-auto h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
                )}
              </button>
            ))}
          </nav>

          <div className="mt-12 rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-500/15 to-cyan-500/5 p-4">
            <Sparkles className="mb-3 text-violet-400" size={24} />

            <h3 className="font-bold">Krik AI Assistant</h3>

            <p className="mt-2 text-xs leading-5 text-slate-400">
              Your intelligent cricket companion.
            </p>

            <button
              onClick={() => setActive("Ask AI")}
              className="mt-4 flex items-center gap-2 text-xs font-bold text-cyan-300"
            >
              Explore AI <ArrowUpRight size={15} />
            </button>
          </div>

          <div className="absolute bottom-5 left-5 right-5 hidden items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3 lg:flex">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/20 text-violet-300">
              <ShieldCheck size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">
                {user?.name || "Guest Account"}
              </p>

              <p className="text-[10px] text-slate-500">
                {user?.role || "Please log in"}
              </p>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-white/5 bg-[#080B16]/90 px-5 backdrop-blur-xl md:px-8">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu size={23} />
              </button>

              <div>
                <p className="text-xs text-slate-500">
                  Krikbuzz / Overview
                </p>

                <h2 className="text-lg font-bold">{active}</h2>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  loadMatch();
                  loadBalls();
                  loadLeaderboard();
                  loadMessages();
                }}
                className="rounded-xl border border-white/10 p-3 text-slate-400 hover:text-white"
                title="Refresh data"
                aria-label="Refresh data"
              >
                <RefreshCw size={17} />
              </button>

              {user ? (
                <button
                  onClick={logout}
                  className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:text-white"
                >
                  <LogOut size={16} /> Logout
                </button>
              ) : (
                <button
                  onClick={() => setActive("Login")}
                  className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold"
                >
                  <LogIn size={16} /> Login
                </button>
              )}
            </div>
          </header>

          <div className="mx-auto max-w-[1600px] space-y-8 p-5 md:p-8">

            {/* ERROR MESSAGE */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-300"
              >
                {error}

                <button
                  onClick={() => setError("")}
                  className="float-right"
                  aria-label="Dismiss error"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* SUCCESS MESSAGE */}
            {notice && (
              <div
                role="status"
                className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-4 text-sm text-cyan-300"
              >
                {notice}

                <button
                  onClick={() => setNotice("")}
                  className="float-right"
                  aria-label="Dismiss notification"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* DASHBOARD */}
            {active === "Dashboard" && (
              <>
                <motion.section
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#171631] via-[#11182E] to-[#101D35] p-7 md:p-10"
                >
                  <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-violet-500/20 blur-[100px]" />

                  <div className="relative z-10 max-w-2xl">
                    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-1.5 text-xs text-violet-300">
                      <Zap size={14} /> THE FUTURE OF CRICKET
                    </div>

                    <h1 className="text-3xl font-black leading-tight md:text-5xl">
                      Every Ball.<br />
                      Every Moment.<br />
                      <span className="gradient-text">
                        Every Emotion.
                      </span>
                    </h1>

                    <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400">
                      Experience cricket with real-time match updates,
                      intelligent predictions and match insights.
                    </p>

                    <button
                      onClick={() => setActive("Live Matches")}
                      className="mt-7 flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 px-6 py-3 text-sm font-bold"
                    >
                      Explore Match Centre <ChevronRight size={18} />
                    </button>
                  </div>
                </motion.section>

                <MatchCard
                  match={match}
                  overs={overs}
                  runRate={runRate}
                  loading={loading}
                />

                <FeatureCards setActive={setActive} />
              </>
            )}

            {/* LIVE MATCHES */}
            {active === "Live Matches" && (
              <>
                <MatchCard
                  match={match}
                  overs={overs}
                  runRate={runRate}
                  loading={loading}
                />

                <section className="glass-card p-6">
                  <h2 className="mb-5 text-xl font-bold">
                    Ball-by-ball feed
                  </h2>

                  <div className="space-y-3">
                    {latestBalls.length === 0 && (
                      <p className="text-sm text-slate-500">
                        No ball updates available yet.
                      </p>
                    )}

                    {latestBalls.map((ball) => (
                      <div
                        key={ball.seq}
                        className="rounded-xl border border-white/5 bg-white/[0.03] p-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">
                            Innings {ball.innings} · Over{" "}
                            {Number(ball.over) + 1}.{ball.ball}
                          </span>

                          <span className="rounded-lg bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-300">
                            {ball.isWicket
                              ? "WICKET"
                              : `${ball.totalRuns} RUNS`}
                          </span>
                        </div>

                        <p className="mt-2 text-sm">
                          {ball.batter || "Batter"} ·{" "}
                          {ball.bowler || "Bowler"}
                        </p>

                        <p className="mt-2 text-xs leading-5 text-cyan-300">
                          {ball.commentary || "Commentary pending..."}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* PREDICTIONS */}
            {active === "Predictions" && (
              <section className="glass-card p-6 md:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <Target className="text-violet-400" size={25} />

                  <div>
                    <h2 className="text-xl font-bold">
                      Predict the next over
                    </h2>

                    <p className="text-xs text-slate-500">
                      Select the expected total runs for the next over.
                    </p>
                  </div>
                </div>

                <p className="mb-5 text-sm text-slate-400">
                  Current innings: {match?.innings || 1} · Next over:{" "}
                  {currentOver + 1}
                </p>

                <form onSubmit={submitPrediction}>
                  <div className="grid grid-cols-3 gap-3">
                    {["0-5", "6-10", "11+"].map((value) => (
                      <button
                        type="button"
                        key={value}
                        onClick={() => setBucket(value)}
                        className={`rounded-xl border p-5 text-center text-lg font-black transition ${
                          bucket === value
                            ? "border-violet-400 bg-violet-500/20 text-violet-200"
                            : "border-white/10 bg-white/[0.03] text-slate-400"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="mt-6 w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 p-4 text-sm font-bold"
                  >
                    Submit Prediction
                  </button>
                </form>

                <p className="mt-3 text-xs text-slate-500">
                  Correct prediction: 10 points. Adjacent prediction: 3 points.
                </p>
              </section>
            )}

            {/* LEADERBOARD */}
            {active === "Leaderboard" && (
              <section className="glass-card p-6">
                <h2 className="mb-6 flex items-center gap-3 text-xl font-bold">
                  <Trophy className="text-amber-400" />
                  Fan leaderboard
                </h2>

                {leaderboard.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No leaderboard points yet. Submit a prediction to participate.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {leaderboard.map((item, index) => (
                      <div
                        key={item._id || item.userId || index}
                        className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] p-4"
                      >
                        <div className="flex items-center gap-4">
                          <span className="font-black text-violet-300">
                            #{index + 1}
                          </span>

                          <span className="text-sm font-semibold">
                            {item.name || item.username || "Fan"}
                          </span>
                        </div>

                        <span className="font-bold text-cyan-300">
                          {item.points || 0} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* FAN CHAT */}
            {active === "Fan Chat" && (
              <section className="glass-card flex min-h-[500px] flex-col p-5 md:p-7">
                <h2 className="mb-5 flex items-center gap-3 text-xl font-bold">
                  <MessageCircle className="text-cyan-400" />
                  Fan chat
                </h2>

                <div className="mb-5 flex-1 space-y-3 overflow-y-auto">
                  {messages.length === 0 && (
                    <p className="text-sm text-slate-500">
                      No messages yet. Start the conversation!
                    </p>
                  )}

                  {messages.map((message, index) => (
                    <div
                      key={message._id || index}
                      className="rounded-xl border border-white/5 bg-white/[0.03] p-3"
                    >
                      <p className="text-xs font-bold text-violet-300">
                        {message.username || message.user?.name || "Fan"}
                      </p>

                      <p className="mt-1 break-words text-sm text-slate-300">
                        {message.text}
                      </p>
                    </div>
                  ))}
                </div>

                <form onSubmit={sendChat} className="flex gap-2">
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Share your thoughts..."
                    maxLength={500}
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-violet-400"
                  />

                  <button
                    type="submit"
                    aria-label="Send chat message"
                    className="rounded-xl bg-violet-600 px-5 text-white"
                  >
                    <Send size={18} />
                  </button>
                </form>
              </section>
            )}

            {/* ASK AI */}
            {active === "Ask AI" && (
              <section className="glass-card p-6 md:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <Sparkles className="text-violet-400" size={26} />

                  <div>
                    <h2 className="text-xl font-bold">Ask the match</h2>

                    <p className="text-xs text-slate-500">
                      Ask questions about statistics stored for this match.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={askMatch}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Who is the top scorer?"
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-4 text-sm outline-none focus:border-violet-400"
                  />

                  <button
                    type="submit"
                    className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 px-6 py-4 text-sm font-bold"
                  >
                    Ask <Sparkles size={16} />
                  </button>
                </form>

                {answer && (
                  <div className="mt-6 rounded-xl border border-violet-400/20 bg-violet-500/10 p-5">
                    <p className="mb-2 text-xs font-bold text-violet-300">
                      MATCH ANSWER
                    </p>

                    <p className="text-sm leading-7 text-slate-200">
                      {answer}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* LOGIN / SIGNUP */}
            {active === "Login" && (
              <section className="glass-card mx-auto max-w-lg p-6 md:p-8">
                <h2 className="text-2xl font-black">
                  {authMode === "login"
                    ? "Welcome back"
                    : "Create your account"}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Join the Krikbuzz fan community.
                </p>

                <form onSubmit={handleAuth} className="mt-6 space-y-4">
                  {authMode === "signup" && (
                    <input
                      required
                      value={authForm.name}
                      onChange={(e) =>
                        setAuthForm({
                          ...authForm,
                          name: e.target.value,
                        })
                      }
                      placeholder="Your name"
                      className="w-full rounded-xl border border-white/10 bg-white/5 p-4 text-sm outline-none"
                    />
                  )}

                  <input
                    required
                    type="email"
                    value={authForm.email}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        email: e.target.value,
                      })
                    }
                    placeholder="Email address"
                    className="w-full rounded-xl border border-white/10 bg-white/5 p-4 text-sm outline-none"
                  />

                  <input
                    required
                    type="password"
                    minLength={6}
                    value={authForm.password}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        password: e.target.value,
                      })
                    }
                    placeholder="Password (minimum 6 characters)"
                    className="w-full rounded-xl border border-white/10 bg-white/5 p-4 text-sm outline-none"
                  />

                  <button
                    disabled={authLoading}
                    className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 p-4 text-sm font-bold disabled:opacity-50"
                  >
                    {authLoading
                      ? "Please wait..."
                      : authMode === "login"
                        ? "Login"
                        : "Create account"}
                  </button>
                </form>

                <button
                  onClick={() =>
                    setAuthMode(
                      authMode === "login" ? "signup" : "login"
                    )
                  }
                  className="mt-5 text-sm text-cyan-300"
                >
                  {authMode === "login"
                    ? "New here? Create an account"
                    : "Already registered? Login"}
                </button>
              </section>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 py-5 text-xs text-slate-600">
              <p>© 2026 Krikbuzz Live. Built for cricket fans.</p>

              <p className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-violet-400" />
                Live match centre
              </p>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}

// MATCH SCORECARD
function MatchCard({ match, overs, runRate, loading }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card glow-border overflow-hidden p-5 md:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
          <CircleDot size={15} className="text-violet-400" />
          KRIKBUZZ DEMO MATCH
        </div>

        <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[10px] font-bold tracking-wider text-cyan-300">
          LIVE SIMULATION
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 items-center gap-6 sm:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/20 text-2xl font-black text-blue-300">
            IND
          </div>

          <div>
            <h3 className="text-lg font-bold">
              {match?.teamA?.name || "India"}
            </h3>

            <p className="text-xs text-slate-500">Home team</p>

            <p className="mt-2 text-xl font-black">
              {loading
                ? "..."
                : `${match?.runs ?? 0}/${match?.wickets ?? 0}`}
            </p>
          </div>
        </div>

        <div className="text-center">
          <p className="text-2xl font-black text-slate-500">VS</p>

          <p className="mt-2 text-[10px] tracking-widest text-slate-500">
            INNINGS {match?.innings || 1}
          </p>
        </div>

        <div className="flex items-center justify-start gap-4 sm:justify-end">
          <div className="text-left sm:text-right">
            <h3 className="text-lg font-bold">
              {match?.teamB?.name || "Australia"}
            </h3>

            <p className="text-xs text-slate-500">Away team</p>

            <p className="mt-2 text-xl font-black">
              {match?.target ? `Target ${match.target}` : ""}
            </p>
          </div>

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-2xl font-black text-amber-300">
            AUS
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 border-t border-white/5 pt-5 sm:grid-cols-4">
        <Stat label="OVERS" value={overs} />
        <Stat label="RUN RATE" value={runRate} />
        <Stat label="STATUS" value={match?.status || "Loading"} />
        <Stat label="LAST BALL" value={match?.lastSequence || 0} />
      </div>
    </motion.section>
  );
}

// SCORECARD STAT
function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-white/[0.03] p-3">
      <p className="text-[10px] font-bold tracking-widest text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-lg font-black text-cyan-300">
        {value}
      </p>
    </div>
  );
}

// DASHBOARD FEATURE CARDS
function FeatureCards({ setActive }) {
  const cards = [
    {
      title: "Live Updates",
      subtitle: "Real-time ball feed",
      icon: Radio,
      color: "text-cyan-400",
      bg: "bg-cyan-400/10",
      page: "Live Matches",
    },
    {
      title: "Predictions",
      subtitle: "Predict the next over",
      icon: Target,
      color: "text-violet-400",
      bg: "bg-violet-400/10",
      page: "Predictions",
    },
    {
      title: "Leaderboard",
      subtitle: "Compete with fans",
      icon: Trophy,
      color: "text-amber-400",
      bg: "bg-amber-400/10",
      page: "Leaderboard",
    },
    {
      title: "AI Insights",
      subtitle: "Ask match questions",
      icon: Sparkles,
      color: "text-pink-400",
      bg: "bg-pink-400/10",
      page: "Ask AI",
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(
        ({ title, subtitle, icon: Icon, color, bg, page }, index) => (
          <motion.button
            key={title}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08 }}
            onClick={() => setActive(page)}
            className="glass-card p-5 text-left transition duration-300 hover:-translate-y-1 hover:border-violet-400/40"
          >
            <div
              className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${bg} ${color}`}
            >
              <Icon size={21} />
            </div>

            <h3 className="font-bold">{title}</h3>

            <p className="mt-2 text-xs text-slate-500">
              {subtitle}
            </p>

            <ArrowUpRight className="mt-4 text-slate-500" size={17} />
          </motion.button>
        )
      )}
    </section>
  );
}

export default App;
