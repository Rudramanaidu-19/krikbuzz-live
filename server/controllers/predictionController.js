import Prediction from "../models/Prediction.js";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

const buckets = ["0-5", "6-10", "11+"];

const getBucket = (runs) => {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
};

// Submit a prediction for the next over
export const submitPrediction = async (req, res) => {
  try {
    const { innings, over, bucket } = req.body;
    const matchId = req.params.id;

    if (
      !Number.isInteger(innings) ||
      !Number.isInteger(over) ||
      !buckets.includes(bucket)
    ) {
      return res.status(400).json({
        message: "Provide valid innings, over and bucket.",
      });
    }

    const match = await Match.findOne({ matchId });

    if (!match || match.status !== "live") {
      return res.status(404).json({
        message: "Live match not found.",
      });
    }

    if (innings !== match.innings) {
      return res.status(400).json({
        message: "Prediction innings does not match the current innings.",
      });
    }

    const currentOver = Math.floor(match.legalBalls / 6);

    // Predictions are allowed only before the selected over starts.
    if (over !== currentOver + 1) {
      return res.status(409).json({
        message: "You can predict only the next over before it starts.",
      });
    }

    const prediction = await Prediction.create({
      matchId,
      userId: req.user._id,
      innings,
      over,
      bucket,
    });

    return res.status(201).json({
      message: "Prediction submitted successfully.",
      prediction,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You have already predicted for this over.",
      });
    }

    console.error("Prediction error:", error.message);
    return res.status(500).json({
      message: "Failed to submit prediction.",
    });
  }
};

// Score predictions after an over is completed
export const scoreCompletedOvers = async (matchId, innings, over) => {
  try {
    const balls = await Ball.find({
      matchId,
      innings,
      over,
    }).sort({ seq: 1 });

    const legalBalls = balls.filter((ball) => ball.isLegal);

    if (legalBalls.length < 6) return;

    const totalRuns = balls.reduce(
      (sum, ball) => sum + ball.totalRuns,
      0
    );

    const actualBucket = getBucket(totalRuns);
    const actualIndex = buckets.indexOf(actualBucket);

    const predictions = await Prediction.find({
      matchId,
      innings,
      over,
      scored: false,
    });

    for (const prediction of predictions) {
      const predictedIndex = buckets.indexOf(prediction.bucket);

      if (predictedIndex === actualIndex) {
        prediction.points = 10;
      } else if (Math.abs(predictedIndex - actualIndex) === 1) {
        prediction.points = 3;
      } else {
        prediction.points = 0;
      }

      prediction.scored = true;
      await prediction.save();
    }
  } catch (error) {
    console.error("Prediction scoring error:", error.message);
  }
};

// Get leaderboard
export const getLeaderboard = async (req, res) => {
  try {
    const leaderboard = await Prediction.aggregate([
      { $match: { matchId: req.params.id } },
      {
        $group: {
          _id: "$userId",
          points: { $sum: "$points" },
          predictions: { $sum: 1 },
        },
      },
      { $sort: { points: -1, predictions: -1 } },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 0,
          name: "$user.name",
          points: 1,
          predictions: 1,
        },
      },
    ]);

    return res.json({ leaderboard });
  } catch (error) {
    console.error("Leaderboard error:", error.message);
    return res.status(500).json({
      message: "Failed to fetch leaderboard.",
    });
  }
};