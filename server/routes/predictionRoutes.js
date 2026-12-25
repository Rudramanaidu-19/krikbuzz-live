import express from "express";

import {
  submitPrediction,
  getLeaderboard,
} from "../controllers/predictionController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Submit a prediction (logged-in fans only)
router.post("/:id/predictions", protect, submitPrediction);

// View match leaderboard
router.get("/:id/leaderboard", getLeaderboard);

export default router;