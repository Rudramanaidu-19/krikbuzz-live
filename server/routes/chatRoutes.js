
import express from "express";

import {
  sendMessage,
  getMessages,
} from "../controllers/chatController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Send a message (logged-in fans only)
router.post("/:id/chat", protect, sendMessage);

// Get recent messages
router.get("/:id/chat", getMessages);

export default router;
