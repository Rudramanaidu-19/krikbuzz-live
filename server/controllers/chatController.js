
import Chat from "../models/Chat.js";
import Match from "../models/Match.js";
import { broadcastChat } from "../services/websocket.js";
import moderateMessage from "../services/aiModeration.js";

const recentMessages = new Map();

// Send a chat message
export const sendMessage = async (req, res) => {
  try {
    const { text } = req.body;
    const matchId = req.params.id;
    const userId = req.user._id.toString();

    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        message: "Message cannot be empty.",
      });
    }

    const cleanText = text.trim();

    if (cleanText.length > 500) {
      return res.status(400).json({
        message: "Message cannot exceed 500 characters.",
      });
    }

    const match = await Match.findOne({ matchId });

    if (!match) {
      return res.status(404).json({
        message: "Match not found.",
      });
    }

    // Rate limit: 5 messages per 10 seconds per user.
    const now = Date.now();

    const timestamps = (recentMessages.get(userId) || [])
      .filter((time) => now - time < 10000);

    if (timestamps.length >= 5) {
      return res.status(429).json({
        message: "Message limit reached. Try again shortly.",
      });
    }

    // Moderate the message.
    let moderation;

    try {
      moderation = await moderateMessage(cleanText);
    } catch (error) {
      console.error("Moderation error:", error.message);

      return res.status(503).json({
        message: "Chat moderation is temporarily unavailable.",
      });
    }

    // IMPORTANT: Check the safe property, not the object itself.
    if (!moderation || moderation.safe !== true) {
      return res.status(422).json({
        message: "Your message was blocked by AI moderation.",
      });
    }

    // Record message rate after approval.
    timestamps.push(now);
    recentMessages.set(userId, timestamps);

    // Save approved message.
    const savedMessage = await Chat.create({
      matchId,
      userId: req.user._id,
      username: req.user.name,
      text: cleanText,
      moderated: true,
    });

    // Broadcast to connected fans.
    broadcastChat(matchId, savedMessage.toObject());

    return res.status(201).json({
      message: "Chat message sent successfully.",
      chat: savedMessage,
    });

  } catch (error) {
    console.error("Chat error:", error.message);

    return res.status(500).json({
      message: "Failed to send chat message.",
    });
  }
};

// Get recent chat messages
export const getMessages = async (req, res) => {
  try {
    const matchId = req.params.id;

    const messages = await Chat.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      messages: messages.reverse(),
    });

  } catch (error) {
    console.error("Get chat error:", error.message);

    return res.status(500).json({
      message: "Failed to fetch chat messages.",
    });
  }
};
