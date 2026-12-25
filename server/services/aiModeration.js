
let geminiQuotaExhausted = false;

// Basic fallback moderation when Gemini is unavailable.
function fallbackModeration(message) {
  const blockedPatterns = [
    /\bfuck(?:ing|ed|er)?\b/i,
    /\bshit(?:ty)?\b/i,
    /\bbitch(?:es)?\b/i,
    /\basshole\b/i,
    /\bidiot\b/i,
    /\bmoron\b/i,
    /\bkill yourself\b/i,
    /\bgo die\b/i,
  ];

  const unsafe = blockedPatterns.some((pattern) =>
    pattern.test(message)
  );

  return {
    safe: !unsafe,
    reason: unsafe
      ? "Message contains abusive language."
      : "Checked using local fallback moderation.",
  };
}

export default async function moderateMessage(message) {
  const apiKey = process.env.GEMINI_API_KEY;

  // Use fallback if the daily quota was already exhausted.
  if (!apiKey || geminiQuotaExhausted) {
    return fallbackModeration(message);
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Moderate this cricket fan chat message.
Decide whether it contains abuse, harassment, threats, hate speech,
or serious offensive language.

Reply with ONLY one word: SAFE or UNSAFE.

Message: ${message}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 5,
          },
        }),
      }
    );

    if (response.status === 429) {
      geminiQuotaExhausted = true;
      console.warn(
        "Gemini moderation quota exhausted. Using local fallback."
      );
      return fallbackModeration(message);
    }

    if (!response.ok) {
      console.error(
        "Gemini moderation error:",
        response.status
      );
      return fallbackModeration(message);
    }

    const data = await response.json();

    const result = data.candidates?.[0]?.content?.parts?.[0]?.text
      ?.trim()
      .toUpperCase();

    if (result === "SAFE") {
      return { safe: true, reason: "Gemini approved the message." };
    }

    if (result === "UNSAFE") {
      return { safe: false, reason: "Gemini blocked the message." };
    }

    return fallbackModeration(message);
  } catch (error) {
    console.error("Moderation service error:", error.message);
    return fallbackModeration(message);
  }
}
