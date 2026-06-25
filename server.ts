import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const PORT = 3000;

async function startServer() {
  const app = express();

  // Increase payload limit to support base64 image uploads
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  // Initialize Google GenAI client
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = apiKey
    ? new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      })
    : null;

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", hasApiKey: !!apiKey });
  });

  // Caption generator endpoint
  app.post("/api/generate", async (req, res) => {
    try {
      const { image, mimeType, platform, tone, customPrompt } = req.body;

      if (!image || !mimeType) {
        return res.status(400).json({ error: "Missing image data or mimeType" });
      }

      if (!ai) {
        return res.status(500).json({
          error: "Gemini API client not initialized. Please add GEMINI_API_KEY in the Secrets panel.",
        });
      }

      // Prepare image part for Gemini API
      // Clean up base64 prefix if present
      const base64Data = image.replace(/^data:image\/\w+;base64,/, "");

      const imagePart = {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      };

      // Construct detailed prompt based on user inputs
      let promptString = `Analyze this image carefully. You are an expert social media manager, photographer, and copywriter.
Based on the image's lighting, visual elements, composition, subject matter, and emotional undertone:
1. Describe the lighting (the "light") in detail (e.g., golden hour, high-contrast neon, soft studio lights, dramatic shadows).
2. Describe the scene (the "scene") in detail (what is happening, subjects, key objects, environment, background/foreground).
3. Describe the overall mood/aesthetic (the "vibe") (e.g., cozy minimalist, retro vintage, energetic street style, cinematic moody, professional sleek).
4. Provide exactly 3 distinct caption drafts for each of the following target platforms:
   - Instagram (aesthetic, trendy, engaging hook, spacing, 3-5 highly relevant hashtags, and appropriate emojis).
   - Facebook (friendly, conversational, structured to encourage comments/shares, minimal hashtags).
   - Other/General platforms (punchy, short, clever, perfect for Twitter/X, Threads, or TikTok).
5. Pick the single most outstanding, optimal caption among all drafts as the "perfectRecommendation". Give an explanation explaining why this specific caption represents the absolute best creative match for the photo's unique visual elements, lighting, and mood.

The overall requested writing tone is: "${tone || 'aesthetic'}".
`;

      if (customPrompt) {
        promptString += `\nAdditional user guidelines: "${customPrompt}". Please weave these preferences into the style and details of the captions where relevant.`;
      }

      // Query Gemini with structured JSON output schema (with robust multi-model fallback & retry support for temporary 503/429 load spikes)
      let response;
      let attempts = 0;
      const maxAttempts = 6;
      let delayMs = 1200;
      
      // We list multiple standard models as fallback options to guarantee high availability during load spikes
      const candidateModels = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"];

      while (attempts < maxAttempts) {
        // Choose model based on current attempt to automatically rotate models if rate-limited or high-demand
        const modelToUse = candidateModels[attempts % candidateModels.length];
        try {
          response = await ai.models.generateContent({
            model: modelToUse,
            contents: { parts: [imagePart, { text: promptString }] },
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  light: {
                    type: Type.STRING,
                    description: "Detailed description of the lighting style and qualities (e.g. warm golden hour, dramatic backlighting, neon glow, diffuse overcast).",
                  },
                  scene: {
                    type: Type.STRING,
                    description: "Vivid description of the scene elements, key subjects, setting, and environment.",
                  },
                  vibe: {
                    type: Type.STRING,
                    description: "The aesthetic mood, style, or feeling of the photo (e.g. cozy cottagecore, sleek urban cyberpunk, organic earthy, professional clean).",
                  },
                  perfectRecommendation: {
                    type: Type.OBJECT,
                    properties: {
                      caption: {
                        type: Type.STRING,
                        description: "The complete text of the chosen perfect caption.",
                      },
                      platform: {
                        type: Type.STRING,
                        description: "The platform of this recommended caption (e.g. Instagram, Facebook, or Other).",
                      },
                      explanation: {
                        type: Type.STRING,
                        description: "Explanation of why this caption is a perfect creative match for the specific visual composition.",
                      },
                    },
                    required: ["caption", "platform", "explanation"],
                  },
                  captions: {
                    type: Type.OBJECT,
                    properties: {
                      instagram: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: "3 distinct creative drafts tailored for Instagram.",
                      },
                      facebook: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: "3 distinct creative drafts tailored for Facebook.",
                      },
                      other: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: "3 distinct creative drafts tailored for short-form or general platforms.",
                      },
                    },
                    required: ["instagram", "facebook", "other"],
                  },
                },
                required: ["light", "scene", "vibe", "perfectRecommendation", "captions"],
              },
            },
          });
          break; // Success!
        } catch (apiError: any) {
          attempts++;
          const errorMsg = apiError.toString() || "";
          const isRetryable = 
            errorMsg.includes("503") || 
            errorMsg.includes("429") || 
            errorMsg.includes("UNAVAILABLE") || 
            errorMsg.includes("high demand") || 
            errorMsg.includes("exhausted") ||
            errorMsg.includes("Overloaded") ||
            errorMsg.includes("timeout") ||
            errorMsg.includes("fetch failed");

          if (isRetryable && attempts < maxAttempts) {
            const nextModel = candidateModels[attempts % candidateModels.length];
            console.warn(`[Gemini API load-spike - Attempt ${attempts}/${maxAttempts}] Model '${modelToUse}' busy. Rotating to '${nextModel}' in ${delayMs}ms...`);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            delayMs *= 2.2; // Progressive backoff multiplier
          } else {
            throw apiError;
          }
        }
      }

      if (!response) {
        throw new Error("The AI model is experiencing a temporary load spike at the Google source server. Please wait 5 seconds and click the Analyze button again.");
      }

      const text = response.text;
      if (!text) {
        throw new Error("No response text returned from Gemini API");
      }

      const result = JSON.parse(text);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/generate:", error);
      res.status(500).json({ error: error.message || "Failed to analyze image and generate caption" });
    }
  });

  // Serve static assets and SPA routing
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
