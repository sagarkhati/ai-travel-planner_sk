import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
* POST /api/itinerary
* body: { destination, days, budget, interests[], travelDates (optional) }
* returns: structured JSON itinerary
*/
app.post('/api/itinerary', async (req, res) => {
    try {
        const { destination, days, budget, interests = [], travelDates } = req.body;

        const sys = `
You are a precise travel planner. Output valid JSON only.
Schema:
{
  "destination": string,
  "summary": string,
  "best_time_tips": string[],
  "day_by_day": [
    {
      "day": number,
      "morning": string,
      "afternoon": string,
      "evening": string,
      "food": string,
      "notes": string
    }
  ],
  "local_tips": string[],
  "estimated_cost_breakdown": {
    "accommodation": string,
    "food": string,
    "transport": string,
    "activities": string,
    "total_estimate": string
  },
  "packing_list": string[]
}
Keep it concise and practical. Assume traveler is fit and prefers safe, mainstream options unless interests say otherwise. Prices in local currency + brief INR approximation when helpful.
    `.trim();

        const user = `
Plan a ${days}-day itinerary for ${destination}.
Budget: ${budget}.
Interests: ${interests.join(', ') || 'general sightseeing'}.
Dates: ${travelDates || 'not specified'}.
Avoid time-accurate claims (e.g., “today’s weather”).
Include food suggestions each day and one quick local tip list.
Return only JSON per the schema.
    `.trim();

        const resp = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            temperature: 0.3,
            response_format: { type: "json_object" },
            messages: [
                { role: "system", content: sys },
                { role: "user", content: user }
            ]
        });

        const json = resp.choices[0].message.content;
        res.json(JSON.parse(json));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to generate itinerary" });
    }
});

/**
* POST /api/hero-image
* body: { destination, style? }
* returns: { imageUrl }
*/
app.post('/api/hero-image', async (req, res) => {
    try {
        const { destination, style = "cinematic travel poster, wide angle" } = req.body;

        const image = await openai.images.generate({
            model: "gpt-image-1",
            prompt: `A beautiful, photorealistic, inviting hero image of ${destination}, ${style}. No text. High detail.`,
            size: "1024x1024"
        });

        const imageUrl = image.data[0].url;
        res.json({ imageUrl });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to generate image" });
    }
});

const port = process.env.PORT || 5050;
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
