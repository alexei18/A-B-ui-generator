
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GoogleGenAI, Type } from "@google/genai";
import { ComponentData, VisualCritique } from "../types";

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    name: {
      type: Type.STRING,
      description: "A short, descriptive name for this section.",
    },
    reasoning: {
      type: Type.STRING,
      description: "Explain why this section follows naturally from the previous ones.",
    },
    htmlCode: {
      type: Type.STRING,
      description: "The HTML snippet for ONLY this new section.",
    },
  },
  required: ["name", "reasoning", "htmlCode"],
};

const critiqueSchema = {
  type: Type.OBJECT,
  properties: {
    scoreA: { type: Type.NUMBER },
    scoreB: { type: Type.NUMBER },
    critiqueA: { type: Type.STRING },
    critiqueB: { type: Type.STRING },
    verdict: { type: Type.STRING },
    winner: { type: Type.STRING, enum: ["A", "B", "Draw"] }
  },
  required: ["scoreA", "scoreB", "critiqueA", "critiqueB", "verdict", "winner"]
};

const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));

export const extractPageStyle = async (fullHtml: string): Promise<string> => {
  if (!fullHtml || fullHtml.trim() === "") return "Modern, clean, professional UI.";
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this HTML/Tailwind code and summarize its visual identity in 2 sentences. Focus on: color palette and typography. \n\nCODE:\n${fullHtml}`,
    });
    return response.text || "Professional modern UI style.";
  } catch (e) {
    return "Professional modern UI style.";
  }
};

export const generateImage = async (prompt: string): Promise<string | null> => {
  const keywords = prompt.toLowerCase().replace(/[^\w\s]/gi, '').split(' ').slice(0, 3).join(',');
  const seed = Math.floor(Math.random() * 10000);
  return `https://loremflickr.com/1024/1024/${keywords || 'abstract'}?lock=${seed}`;
};

export const generateNextSection = async (
  fullAccumulatedHtml: string,
  onStreamUpdate: (text: string) => void,
  userPrompt: string,
  variantFocus: string,
  onRetry?: (attempt: number) => void
): Promise<ComponentData> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const maxAttempts = 3;
  let lastError: any;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (attempt > 1) {
        onRetry?.(attempt);
        await sleep(1000 * attempt); // Backoff
      }

      const systemInstruction = `
        You are a master UI builder. Generate the NEXT section of a website based on the existing code.
        STRICT RULES:
        1. Return ONLY valid JSON matching the schema.
        2. htmlCode must NOT be empty and must be high-quality Tailwind/HTML.
        3. Variation Goal: ${variantFocus}.
      `;

      const prompt = `Goal: ${userPrompt}\n\nExisting HTML:\n${fullAccumulatedHtml || "Empty"}`;

      const streamResult = await ai.models.generateContentStream({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        },
      });

      let fullText = "";
      for await (const chunk of streamResult) {
        fullText += chunk.text || "";
        onStreamUpdate(fullText);
      }

      const parsed = JSON.parse(fullText);
      
      // Structural validation: Ensure we didn't get empty code
      if (!parsed.htmlCode || parsed.htmlCode.length < 50) {
        throw new Error("Generated code too short or empty.");
      }

      return {
        id: Date.now(),
        name: parsed.name,
        reasoning: parsed.reasoning,
        htmlCode: parsed.htmlCode,
        timestamp: Date.now(),
      };
    } catch (error) {
      console.warn(`Attempt ${attempt} failed:`, error);
      lastError = error;
    }
  }

  throw lastError || new Error("Failed after multiple retries");
};

export const analyzeVariants = async (imgA: string, imgB: string): Promise<VisualCritique> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const dataA = imgA.split('base64,')[1];
  const dataB = imgB.split('base64,')[1];
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          { text: "Critique these two UI variants. Return scores as integers." },
          { inlineData: { mimeType: "image/png", data: dataA } },
          { inlineData: { mimeType: "image/png", data: dataB } }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: critiqueSchema
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (error) {
    throw error;
  }
};
