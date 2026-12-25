
import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    innings: {
      type: Number,
      required: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    over: {
      type: Number,
      required: true,
    },
    ball: {
      type: Number,
      required: true,
    },
    battingTeam: String,
    batter: String,
    bowler: String,
    runs: {
      type: Number,
      default: 0,
    },
    extras: {
      type: Number,
      default: 0,
    },
    extraType: {
      type: String,
      enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
      default: "none",
    },
    totalRuns: {
      type: Number,
      default: 0,
    },
    isLegal: {
      type: Boolean,
      default: true,
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      default: null,
    },
    commentary: {
      type: String,
      default: "Commentary pending...",
    },
  },
  { timestamps: true }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

const Ball = mongoose.model("Ball", ballSchema);

export default Ball;
