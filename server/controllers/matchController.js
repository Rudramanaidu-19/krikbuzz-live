
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

// GET ALL MATCHES
export const getMatches = async (req, res) => {
  try {
    const matches = await Match.find().sort({ updatedAt: -1 });

    res.json(matches);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch matches" });
  }
};

// GET MATCH DETAILS
export const getMatchById = async (req, res) => {
  try {
    const match = await Match.findOne({ matchId: req.params.id });

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    res.json(match);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch match" });
  }
};

// GET BALL-BY-BALL FEED
export const getMatchBalls = async (req, res) => {
  try {
    const since = Math.max(
      0,
      Number.parseInt(req.query.since || "0", 10) || 0
    );

    const balls = await Ball.find({
      matchId: req.params.id,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .lean();

    res.json({ balls });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch ball feed" });
  }
};

// ADMIN: ENABLE MATCH SIMULATION
export const simulateMatch = async (req, res) => {
  try {
    const match = await Match.findOne({
      matchId: req.params.id,
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    match.status = "live";
    match.isSimulated = true;

    await match.save();

    return res.status(200).json({
      message: "Match simulation enabled successfully",
      match,
    });
  } catch (error) {
    console.error("Simulation error:", error.message);

    return res.status(500).json({
      message: "Failed to enable match simulation",
    });
  }
};
