const GATEWAY = "https://ai.gateway.lovable.dev/v1";
export const CHAT_MODEL = "openai/gpt-5.6-sol";

/** Tried in order when falling back to Lovable Gateway */
const MODEL_CHAIN = [
  CHAT_MODEL,
  "openai/gpt-5.6-terra",
  "openai/gpt-5.6-luna",
  "google/gemini-3.5-flash",
];

function getGeminiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GEMINI_API_KRY;
}

function lovableKey(): string {
  const k = process.env.LOVABLE_API_KEY;
  if (!k) throw new Error("AI is not configured for this project.");
  return k;
}

type Content = string | Array<Record<string, unknown>>;

/**
 * Calls Google Gemini's native API directly with support for text, batch photos, and PDFs.
 * Bypasses Lovable Gateway and workspace credits entirely.
 */
async function callDirectGemini(messages: { role: string; content: Content }[], apiKey: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  let systemPrompt = "";
  const userParts: Array<Record<string, unknown>> = [];

  for (const msg of messages) {
    if (msg.role === "system") {
      systemPrompt += (typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content)) + "\n";
      continue;
    }

    if (typeof msg.content === "string") {
      userParts.push({ text: msg.content });
      continue;
    }

    if (Array.isArray(msg.content)) {
      for (const part of msg.content) {
        if (typeof part === "string") {
          userParts.push({ text: part });
          continue;
        }

        // 1. Text part
        if (part.type === "text" && typeof part.text === "string") {
          userParts.push({ text: part.text });
        }

        // 2. Snapped image part (data URL)
        else if (part.type === "image_url") {
          const imgUrl = (part.image_url as { url?: string })?.url || (part.url as string) || "";
          const match = imgUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            userParts.push({
              inlineData: {
                mimeType: match[1],
                data: match[2],
              },
            });
          }
        }

        // 3. Document / PDF file part
        else if (part.type === "file") {
          const fileObj = part.file as { file_data?: string; filename?: string };
          const fileData = fileObj?.file_data || "";
          const match = fileData.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            userParts.push({
              inlineData: {
                mimeType: match[1],
                data: match[2],
              },
            });
          }
        }
      }
    }
  }

  const payload: Record<string, unknown> = {
    contents: [{ role: "user", parts: userParts }],
    generationConfig: {
      responseMimeType: "application/json",
    },
  };

  if (systemPrompt.trim()) {
    payload.systemInstruction = {
      parts: [{ text: systemPrompt.trim() }],
    };
  }

  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function callGatewayModel(model: string, messages: { role: string; content: Content }[]) {
  const body: Record<string, unknown> = {
    model,
    response_format: { type: "json_object" },
    messages,
  };
  if (model.startsWith("openai/gpt-5.6")) body["reasoning_effort"] = "none";

  return fetch(`${GATEWAY}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

export async function chatJSON<T>(messages: { role: string; content: Content }[]): Promise<T> {
  const geminiKey = getGeminiKey();

  // 1. Direct free Gemini call (Bypasses workspace credits)
  if (geminiKey) {
    try {
      const res = await callDirectGemini(messages, geminiKey);
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        try {
          return JSON.parse(text) as T;
        } catch {
          const match = text.match(/\{[\s\S]*\}/);
          if (match) return JSON.parse(match[0]) as T;
        }
      } else {
        const errorText = await res.text().catch(() => "");
        console.warn("Direct Gemini call returned status:", res.status, errorText.slice(0, 300));
      }
    } catch (e) {
      console.warn("Direct Gemini request failed, trying gateway fallback:", e);
    }
  }

  // 2. Fallback to Lovable Gateway chain
  let lastDetail = "";
  let lastStatus = 0;

  for (const model of MODEL_CHAIN) {
    try {
      const res = await callGatewayModel(model, messages);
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
      if (res.status === 402 || res.status === 429 || res.status >= 500) continue;
      break;
    } catch {
      continue;
    }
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
      Authorization: `Bearer ${lovableKey()}`,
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
  }).catch(() => null);

  if (!res || !res.ok) {
    return "";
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
 */
export async function illustrate(caption: string, say: string, topic?: string): Promise<string> {
  const res = await fetch(`${GATEWAY}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey()}`,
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
  }).catch(() => null);

  if (!res || !res.ok) {
    return "";
  }

  const data = (await res.json()) as {
    choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[];
  };
  return data.choices?.[0]?.message?.images?.[0]?.image_url?.url ?? "";
                }
