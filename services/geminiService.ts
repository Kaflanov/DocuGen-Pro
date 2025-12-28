
import { GoogleGenAI } from "@google/genai";

// Initialize the Google GenAI client with the API key from environment variables
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates a concise product description using Gemini 3 Flash.
 */
export const generateProductDescription = async (productName: string, language: 'en' | 'ru' | 'az'): Promise<string> => {
  try {
    const prompt = `Write a short, professional product description for "${productName}" in ${language}. Keep it concise and suitable for a commercial offer.`;
    // Using the recommended model for basic text tasks
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    // Accessing the .text property directly as per guidelines
    return response.text.trim();
  } catch (error) {
    console.error("AI Generation Error:", error);
    return "Could not generate description.";
  }
};

/**
 * Generates a formal introduction for a proposal using Gemini 3 Flash.
 */
export const generateProposalIntro = async (clientName: string, language: 'en' | 'ru' | 'az'): Promise<string> => {
  try {
    const prompt = `Write a professional 2-sentence formal introduction/greeting for a commercial proposal addressed to ${clientName} in ${language}.`;
    // Using the recommended model for basic text tasks
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    // Accessing the .text property directly as per guidelines
    return response.text.trim();
  } catch (error) {
    console.error("AI Generation Error:", error);
    return "";
  }
};