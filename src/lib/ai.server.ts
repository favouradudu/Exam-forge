const GATEWAY = "https://ai.gateway.lovable.dev/v1";
export const CHAT_MODEL = "openai/gpt-5.6-sol";

/** Tried in order — if one model is unavailable the next takes over automatically. */
const MODEL_CHAIN = [
  CHAT_MODEL,
  "openai/gpt-5.6-terra",
  "openai/gpt-5.6-luna",
  "google/gemini-3.5-flash",
];

function key() {
  const k = process.env.LOVABLE_API_KEY;
  if (!k) throw new Error("AI is not configured for this project.");
  return k;
}

type Content = string | Array<Record<string, unknown>>;

async function callModel(model: string, messages: { role: string; content: Content }[]) {
  const body: Record<string, unknown> = {
    model,
    response_format: { type: "json_object" },
    messages,
  };
  if (model.startsWith("openai/gpt-5.6")) body["reasoning_effort"] = "none";

  return fetch(`${GATEWAY}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

export async function chatJSON<T>(messages: { role: string; content: Content }[]): Promise<T> {
  let lastDetail = "";
  let lastStatus = 0;

  for (const model of MODEL_CHAIN) {
    const res = await callModel(model, messages);

    if (res.ok) {
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content ?? "";
      try {
        return JSON.parse(text) as T;
      } catch {
        const match = text.match(/\{[\s\S]*\}/);
        if (match) return JSON.parse(match[0]) as T;
        throw new Error("The AI returned an unreadable response. Please retry.");
      }
    }

    lastStatus = res.status;
    lastDetail = await res.text().catch(() => "");

    // Availability / capacity problems: fall through to the next model.
    if (res.status === 402 || res.status === 429 || res.status >= 500) continue;
    break;
  }

  if (lastStatus === 429) throw new Error("The AI service is busy right now. Please retry in a moment.");
  if (lastStatus === 402)
    throw new Error("The AI service is temporarily unavailable for this workspace. Please retry shortly.");
  throw new Error(`AI request failed (${lastStatus}). ${lastDetail.slice(0, 300)}`);
}


/** How the narrator should sound — a warm, encouraging classroom teacher. */
export const TEACHER_VOICE = "coral";
export const TEACHER_STYLE =
  "Speak like a warm, friendly university teacher talking to one student you like. Natural, encouraging and unhurried, with clear articulation, gentle enthusiasm and real pauses at commas and full stops. Lift your tone slightly on key terms, soften on asides, and never sound robotic or rushed.";

export async function speech(text: string, voice: string, instructions?: string): Promise<string> {
  const res = await fetch(`${GATEWAY}/audio/speech`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini-tts",
      input: text.slice(0, 4000),
      voice: voice || TEACHER_VOICE,
      instructions: instructions || TEACHER_STYLE,
      speed: 0.96,
      response_format: "mp3",
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Read-aloud failed (${res.status}). ${detail.slice(0, 200)}`);
  }

  const buffer = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < buffer.length; i += chunk) {
    binary += String.fromCharCode(...buffer.subarray(i, i + chunk));
  }
  return `data:audio/mpeg;base64,${btoa(binary)}`;
}

/**
 * Draws the illustration for one lesson scene — a chalkboard-style visual
 * the teacher "points at" while narrating.
 */
export async function illustrate(caption: string, say: string, topic?: string): Promise<string> {
  const res = await fetch(`${GATEWAY}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash-image",
      modalities: ["image", "text"],
      messages: [
        {
          role: "user",
          content: `Create a single wide 16:9 educational whiteboard illustration for an online class slide${
            topic ? ` about ${topic}` : ""
          }.
Slide heading idea: "${caption}".
What the teacher is saying: ${say.slice(0, 600)}
Style: clean hand-drawn marker diagram on a dark slate board, glowing cyan and violet neon accent strokes, simple labelled shapes, arrows and icons, generous empty space, friendly and modern. Only a few short hand-lettered labels, spelled correctly. No paragraphs of text, no watermark, no borders, no portrait close-ups.`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Scene art failed (${res.status}). ${detail.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[];
  };
  const url = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) throw new Error("No scene art was returned.");
  return url;
}
