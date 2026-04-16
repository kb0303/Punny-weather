export const runtime = "nodejs";

import { tool, createAgent } from "langchain";
import { ChatOpenAI } from "@langchain/openai";
import * as z from "zod";


// 🌦️ TOOL
const getWeather = tool(
    async ({ city }) => {
        try {
            const res = await fetch(
                `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${process.env.OPENWEATHER_API_KEY}&units=metric`
            );

            const data = await res.json();

            if (res.status !== 200) {
                return `error|${data.message}`;
            }

            const temp = Math.round(data.main.temp);
            const desc = data.weather[0].description;
            const icon = data.weather[0].icon;

            let emoji = "☀️";
            if (desc.includes("rain")) emoji = "🌧️";
            else if (desc.includes("thunder")) emoji = "⛈️";
            else if (desc.includes("cloud")) emoji = "☁️";
            else if (desc.includes("mist") || desc.includes("fog")) emoji = "🌫️";
            else if (desc.includes("snow")) emoji = "❄️";
            else emoji = icon.includes("d") ? "☀️" : "🌙";

            const time = icon.includes("d") ? "Day" : "Night";

            return {
                temp,
                desc,
                emoji,
                time
            };
        } catch {
            return `error|failed`;
        }
    },
    {
        name: "get_weather",
        description: "Get current weather for a city",
        schema: z.object({
            city: z.string()
        })
    }
);


// 🤖 MODEL
const llm = new ChatOpenAI({
    model: "llama-3.1-8b-instant",
    apiKey: process.env.GROQ_API_KEY,
    temperature: 0.7, // 🔥 more creativity
    maxTokens: 100,
    configuration: {
        baseURL: "https://api.groq.com/openai/v1"
    }
});


// 🧠 AGENT FACTORY (dynamic tones)
function createWeatherAgent(tones: string[]) {

    const toneInstruction = tones.length
        ? `Style: ${tones.join(", ")}.`
        : `Style: witty, slightly dark, clever.`;

    const SYSTEM_PROMPT = `
You are a razor-sharp weather poet.

${toneInstruction}

STRICT RULES:
- ALWAYS call get_weather tool first

OUTPUT RULES:
- EXACTLY 2 lines
- Each line ≤ 8 words
- Lines MUST rhyme perfectly
- Add punchline energy (last word hits hard)

HUMOR STYLE:
- Dark, witty, sarcastic, clever
- Use puns, irony, unexpected twists
- Roast the weather if possible

FINAL LINE FORMAT (NO TAGS):
<temp>°C <emoji> <Condition> (<Day/Night>)

TOOL FORMAT:
temp|description|emoji|time

YOU MUST:
- NEVER output placeholders like <temp>
- NEVER skip final line
- Capitalize condition

IF ERROR:
One savage rhyming line + "Weather failed miserably."
`;

    return createAgent({
        model: llm,
        tools: [getWeather],
        systemPrompt: SYSTEM_PROMPT
    });
}


// 🚀 API
export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);

    const city = searchParams.get("city");
    const tonesParam = searchParams.get("tones");

    const tones = tonesParam
        ? tonesParam.split(",").map(t => t.trim())
        : [];

    if (!city) {
        return Response.json({ error: "City required" }, { status: 400 });
    }

    try {
        // 🔥 STEP 1: CALL TOOL DIRECTLY (NO AGENT DRAMA)
        const weather = await getWeather.invoke({ city });

        if (typeof weather === "string" && weather.startsWith("error")) {
            return Response.json({
                city,
                result: "Sky broke bad, forecast went mad.\nWeather failed."
            });
        }

        const { temp, desc, emoji, time } = weather as any;

        // 🎭 STEP 2: CLEAN PROMPT (NO CONFUSION)
        const toneInstruction = tones.length
            ? tones.join(", ")
            : "witty, dark, clever";

        interface WeatherData {
            temp: number;
            desc: string;
            emoji: string;
            time: string;
        }

        interface PromptOptions {
            toneInstruction: string;
            temp: number;
            desc: string;
            emoji: string;
            time: string;
        }

        const formatDescription = (desc: string): string => {
            return desc
                .split(" ")
                .map(w => w[0].toUpperCase() + w.slice(1))
                .join(" ");
        };

        const prompt: string = `
You are a weather poet.

You MUST follow the output format EXACTLY.

────────────────────
WEATHER DATA
────────────────────
Condition: ${desc}
Temperature: ${temp}°C
Time: ${time}
Emoji: ${emoji}

────────────────────
RULES
────────────────────
- Exactly 2 rhyming lines
- Each line max 8 words
- Must rhyme at line end
- Must reference weather condition explicitly
- Must match temperature mood
- Must match time mood

- Use ONE rhyme style only (do NOT mention it):
  dark/sarcastic → AABB
  poetic → ABAB
  funny/chaotic → AAXA (loose internal rhyme allowed)

- Must include at least ONE pun or wordplay
- Must include weather realism (no random unrelated imagery)
- Must NOT explain anything
- Must NOT add notes or comments
- Must NOT add headings or parentheses text except final line

────────────────────
FINAL OUTPUT FORMAT (STRICT)
────────────────────
Line 1
Line 2
${temp}°C ${emoji} ${desc} (${time})

────────────────────
FORBIDDEN
────────────────────
- No extra text
- No explanations
- No meta commentary
- No “I chose rhyme scheme”
- No markdown
- No notes
`;

        // 🤖 STEP 3: PURE LLM (no tool confusion)
        const response = await llm.invoke(prompt);

        return Response.json({
            city,
            tones,
            result: response.content,
            emoji,
            desc,
            time
        });

    } catch (err) {
        console.error(err);
        return Response.json({ error: "Something broke" }, { status: 500 });
    }
}