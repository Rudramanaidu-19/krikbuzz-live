
const generateCommentary = async (ball) => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key is not configured.");
  }

  const prompt = `
You are a professional cricket commentator.

Generate exactly ONE short commentary sentence
based ONLY on the following delivery data.

Do not invent player names, statistics or events.

Innings: ${ball.innings}
Over: ${ball.over}.${ball.ball}
Batting team: ${ball.battingTeam}
Batter: ${ball.batter}
Bowler: ${ball.bowler}
Runs: ${ball.runs}
Extras: ${ball.extras}
Total runs: ${ball.totalRuns}
Wicket: ${ball.isWicket ? "Yes" : "No"}

Return only the commentary sentence.
`;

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
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 60,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorDetails = await response.text();
    throw new Error(
      `Gemini commentary failed (${response.status}): ${errorDetails}`
    );
  }

  const data = await response.json();

  const commentary = data.candidates?.[0]?.content?.parts?.[0]?.text
    ?.trim()
    .replace(/\s+/g, " ");

  if (!commentary) {
    throw new Error("Gemini returned empty commentary.");
  }

  return commentary;
};

export default generateCommentary;
