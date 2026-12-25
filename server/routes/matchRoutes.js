
import express from "express";

import {
  getMatches,
  getMatchById,
  getMatchBalls,
  simulateMatch,
} from "../controllers/matchController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// GET ALL MATCHES
router.get("/", getMatches);

// GET BALL-BY-BALL FEED
router.get("/:id/balls", getMatchBalls);

// ADMIN ONLY: SIMULATE MATCH
router.post("/:id/simulate", protect, adminOnly, simulateMatch);

// GET MATCH DETAILS
router.get("/:id", getMatchById);

export default router;
