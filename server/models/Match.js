
import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      default: "demo",
    },
    teamA: {
      name: { type: String, default: "India" },
      shortName: { type: String, default: "IND" },
    },
    teamB: {
      name: { type: String, default: "Australia" },
      shortName: { type: String, default: "AUS" },
    },
    status: {
      type: String,
      enum: ["upcoming", "live", "completed"],
      default: "live",
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
    innings: {
      type: Number,
      default: 1,
    },
    battingTeam: {
      type: String,
      default: "India",
    },
    bowlingTeam: {
      type: String,
      default: "Australia",
    },
    runs: {
      type: Number,
      default: 0,
    },
    wickets: {
      type: Number,
      default: 0,
    },
    legalBalls: {
      type: Number,
      default: 0,
    },
    target: {
      type: Number,
      default: null,
    },
    lastSequence: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;
