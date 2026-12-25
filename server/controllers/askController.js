
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

const getAnswer = async (question, match, balls) => {
  const q = question.toLowerCase();

  const totalRuns = balls.reduce(
    (sum, ball) => sum + ball.totalRuns,
    0
  );

  const totalWickets = balls.filter(
    (ball) => ball.isWicket
  ).length;

  const legalBalls = balls.filter(
    (ball) => ball.isLegal
  ).length;

  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

  if (q.includes("score") || q.includes("runs")) {
    return `${match.battingTeam} scored ${match.runs} runs for ${match.wickets} wickets in ${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6} overs.`;
  }

  if (q.includes("wicket")) {
    return `The current innings has ${match.wickets} wickets.`;
  }

  if (q.includes("over")) {
    return `The current innings has completed ${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6} overs.`;
  }

  if (q.includes("run rate")) {
    const rate = match.legalBalls
      ? ((match.runs * 6) / match.legalBalls).toFixed(2)
      : "0.00";

    return `The current run rate is ${rate}.`;
  }

  if (q.includes("top scorer") || q.includes("highest scorer")) {
    const batterRuns = {};

    for (const ball of balls) {
      batterRuns[ball.batter] =
        (batterRuns[ball.batter] || 0) + ball.runs;
    }

    const topScorer = Object.entries(batterRuns)
      .sort((a, b) => b[1] - a[1])[0];

    if (!topScorer) {
      return "There is not enough stored batting data to identify the top scorer.";
    }

    return `${topScorer[0]} is the top scorer in the stored ball records with ${topScorer[1]} runs.`;
  }

  if (q.includes("how many balls")) {
    return `${legalBalls} legal balls are present in the stored records for this innings (${overs} overs).`;
  }

  if (q.includes("total runs")) {
    return `The stored ball records contain ${totalRuns} runs in total for the current innings.`;
  }

  if (q.includes("total wickets")) {
    return `The stored ball records contain ${totalWickets} wickets for the current innings.`;
  }

  return "I don't have enough stored match data to answer that question accurately.";
};

export const askMatch = async (req, res) => {
  try {
    const { question } = req.body;
    const matchId = req.params.id;

    if (
      !question ||
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        message: "Please enter a question.",
      });
    }

    const match = await Match.findOne({ matchId });

    if (!match) {
      return res.status(404).json({
        message: "Match not found.",
      });
    }

    const balls = await Ball.find({
      matchId,
      innings: match.innings,
    })
      .sort({ seq: 1 })
      .lean();

    const answer = await getAnswer(
      question.trim(),
      match,
      balls
    );

    return res.json({ answer });
  } catch (error) {
    console.error("Ask match error:", error.message);

    return res.status(500).json({
      message: "Failed to answer match question.",
    });
  }
};
