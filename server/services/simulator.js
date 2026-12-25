
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import {
  broadcastBall,
  broadcastCommentary,
} from "./websocket.js";

import { scoreCompletedOvers } from "../controllers/predictionController.js";
import generateCommentary from "./aiCommentary.js";

let simulatorStarted = false;
let simulationBusy = false;

// Gemini quota protection.
let lastCommentaryTime = 0;
let geminiQuotaExhausted = false;

const COMMENTARY_INTERVAL = 20000;

const outcomes = [
  { runs: 0, wicket: false },
  { runs: 1, wicket: false },
  { runs: 2, wicket: false },
  { runs: 3, wicket: false },
  { runs: 4, wicket: false },
  { runs: 6, wicket: false },
  { runs: 0, wicket: true },
];

const startSimulator = async () => {
  if (simulatorStarted) return;

  try {
    let match = await Match.findOne({ matchId: "demo" });

    if (!match) {
      match = await Match.create({
        matchId: "demo",
        status: "live",
        isSimulated: true,
      });
    }

    // Recover the latest sequence from MongoDB.
    const latestBall = await Ball.findOne({ matchId: "demo" })
      .sort({ seq: -1 })
      .lean();

    const latestSequence = latestBall?.seq || 0;

    if (match.lastSequence < latestSequence) {
      match.lastSequence = latestSequence;
      await match.save();
    }

    console.log(`Recovered sequence number: ${match.lastSequence}`);

    simulatorStarted = true;

    console.log("Krikbuzz demo simulator started");

    const simulateBall = async () => {
      if (simulationBusy) return;

      simulationBusy = true;

      try {
        match = await Match.findOne({ matchId: "demo" });

        if (!match || match.status !== "live") return;

        // Check latest stored sequence.
        const latest = await Ball.findOne({ matchId: "demo" })
          .sort({ seq: -1 })
          .select("seq")
          .lean();

        const latestSeq = latest?.seq || 0;

        // Generate the next unique sequence number.
        const seq = Math.max(
          match.lastSequence || 0,
          latestSeq
        ) + 1;

        // Start the next innings without resetting sequence.
        if (match.legalBalls >= 120 || match.wickets >= 10) {
          match.innings = match.innings === 1 ? 2 : 1;
          match.runs = 0;
          match.wickets = 0;
          match.legalBalls = 0;

          match.battingTeam =
            match.innings === 1 ? "India" : "Australia";

          match.bowlingTeam =
            match.innings === 1 ? "Australia" : "India";
        }

        const outcome =
          outcomes[Math.floor(Math.random() * outcomes.length)];

        const over = Math.floor(match.legalBalls / 6);
        const ballNumber = (match.legalBalls % 6) + 1;

        const ballData = {
          matchId: "demo",
          innings: match.innings,
          seq,
          over,
          ball: ballNumber,
          battingTeam: match.battingTeam,
          batter: "Demo Batter",
          bowler: "Demo Bowler",
          runs: outcome.runs,
          extras: 0,
          extraType: "none",
          totalRuns: outcome.runs,
          isLegal: true,
          isWicket: outcome.wicket,
          wicketType: outcome.wicket ? "caught" : null,
        };

        // Save delivery.
        const savedBall = await Ball.create(ballData);

        // Update scoreboard.
        match.runs += savedBall.totalRuns;
        match.legalBalls += 1;

        if (savedBall.isWicket) {
          match.wickets += 1;
        }

        match.lastSequence = seq;

        await match.save();

        // Broadcast ball immediately.
        broadcastBall("demo", savedBall.toObject());

        // Generate AI commentary while quota is available.
        const now = Date.now();

        if (
          !geminiQuotaExhausted &&
          now - lastCommentaryTime >= COMMENTARY_INTERVAL
        ) {
          lastCommentaryTime = now;

          generateCommentary(savedBall.toObject())
            .then(async (commentary) => {
              const updatedBall = await Ball.findOneAndUpdate(
                { matchId: "demo", seq },
                { commentary },
                { new: true }
              ).lean();

              if (updatedBall) {
                broadcastCommentary("demo", updatedBall);

                console.log(
                  `AI commentary for ball ${seq}: ${commentary}`
                );
              }
            })
            .catch((error) => {
              console.error(
                `AI commentary failed for ball ${seq}:`,
                error.message
              );

              if (
                error.message.includes("429") ||
                error.message.includes("RESOURCE_EXHAUSTED")
              ) {
                geminiQuotaExhausted = true;

                console.log(
                  "Gemini daily quota exhausted. AI commentary paused."
                );
              }
            });
        }

        // Score predictions after six legal balls.
        if (match.legalBalls % 6 === 0) {
          await scoreCompletedOvers(
            "demo",
            match.innings,
            over
          );

          console.log(
            `Predictions scored for innings ${match.innings}, over ${over}`
          );
        }

        const overs =
          `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;

        const runRate =
          ((match.runs * 6) / match.legalBalls).toFixed(2);

        console.log(
          `Ball ${seq}: ${match.runs}/${match.wickets} (${overs}) RR ${runRate}`
        );
      } catch (error) {
        console.error("Simulator error:", error.message);

        // Recover sequence if a duplicate occurs.
        if (error.code === 11000) {
          const latest = await Ball.findOne({ matchId: "demo" })
            .sort({ seq: -1 })
            .select("seq")
            .lean();

          if (latest) {
            await Match.updateOne(
              { matchId: "demo" },
              { $max: { lastSequence: latest.seq } }
            );

            console.log(`Sequence recovered to ${latest.seq}`);
          }
        }
      } finally {
        simulationBusy = false;
      }
    };

    setInterval(simulateBall, 3000);
  } catch (error) {
    simulatorStarted = false;
    console.error("Simulator startup failed:", error.message);
  }
};

export default startSimulator;
