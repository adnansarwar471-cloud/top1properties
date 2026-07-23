import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Lazy initializer for Gemini
function getGeminiAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.includes("MY_GEMINI")) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// AI House Planner API Endpoint
app.post("/api/ai-house-planner", async (req, res) => {
  try {
    const {
      plotWidth,
      plotLength,
      roadWidth,
      roadDirection,
      facing,
      cornerPlot,
      floors,
      bedrooms,
      bathrooms,
      kitchen,
      tvLounge,
      drawingRoom,
      dining,
      garage,
      garden,
      store,
      servantRoom,
      prayerRoom,
      budget,
      constructionType,
      architecturalStyle,
    } = req.body;

    const plotArea = (Number(plotWidth) || 30) * (Number(plotLength) || 60);
    const marla = (plotArea / 225).toFixed(1);

    const ai = getGeminiAI();
    let aiTextAdvice = "";

    if (ai) {
      const prompt = `You are an expert Principal Architect and Structural Engineer for TOP1PROPERTIES.
Generate a comprehensive, highly detailed architectural planning advice for a plot with the following details:
- Plot Dimensions: ${plotWidth} ft width x ${plotLength} ft length (${plotArea} sq ft, approx ${marla} Marla)
- Facing: ${facing}, Road Direction: ${roadDirection}, Road Width: ${roadWidth} ft, Corner Plot: ${cornerPlot ? "Yes" : "No"}
- Number of Floors: ${floors}
- Requirements: Bedrooms: ${bedrooms}, Bathrooms: ${bathrooms}, Kitchen: ${kitchen}, TV Lounge: ${tvLounge ? "Yes" : "No"}, Drawing Room: ${drawingRoom ? "Yes" : "No"}, Dining: ${dining ? "Yes" : "No"}, Garage: ${garage ? "Yes" : "No"}, Garden: ${garden ? "Yes" : "No"}, Store: ${store ? "Yes" : "No"}, Servant Room: ${servantRoom ? "Yes" : "No"}, Prayer Room: ${prayerRoom ? "Yes" : "No"}
- Budget Level: $${budget} / PKR, Construction Type: ${constructionType}, Architectural Style: ${architecturalStyle}

Provide a structured JSON output strictly matching these fields:
1. "ventilationAdvice": "3-4 detailed sentences on wind vectoring, cross-ventilation, window placements based on ${facing} facing"
2. "lightingAdvice": "3-4 detailed sentences on natural light orientation, skylights, morning vs afternoon sun optimization"
3. "stairPlacement": "Specific location for stair core (e.g. Near main lobby, side passage, or central spine) for vertical circulation"
4. "parkingSuggestion": "Garage & driveway dimensions and entry angle from ${roadDirection} road"
5. "structuralSuggestions": ["4 actionable civil engineering/structural bullet points"]
6. "budgetSuggestions": ["4 cost optimization and material selection bullet points"]
7. "warnings": ["3 critical warnings regarding local setbacks, structural load bearing, or water drainage"]
8. "recommendations": ["4 architectural enhancement recommendations for ${architecturalStyle} style"]

Return valid JSON without markdown formatting around it.`;

      try {
        const response = await ai.models.generateContent({
          model: "gemini-3.6-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        });
        aiTextAdvice = response.text || "";
      } catch (geminiError) {
        console.warn("Gemini API error, proceeding with intelligent fallback engine:", geminiError);
      }
    }

    let parsedAdvice = null;
    if (aiTextAdvice) {
      try {
        parsedAdvice = JSON.parse(aiTextAdvice);
      } catch (e) {
        console.warn("Could not parse JSON from Gemini text output, using structured fallback");
      }
    }

    res.json({
      success: true,
      aiGenerated: !!parsedAdvice,
      advice: parsedAdvice,
    });
  } catch (err: any) {
    console.error("AI Planner endpoint error:", err);
    res.status(500).json({ success: false, error: err.message || "Failed to generate AI plan" });
  }
});

// Health check route
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "TOP1PROPERTIES", timestamp: new Date().toISOString() });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TOP1PROPERTIES server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
