
import { GoogleGenAI } from "@google/genai";

// Инициализация клиента Google GenAI с использованием API ключа из переменных окружения
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Генерирует краткое описание товара с использованием Gemini 3 Flash.
 */
export const generateProductDescription = async (productName: string, language: 'en' | 'ru' | 'az'): Promise<string> => {
  try {
    const prompt = `Write a short, professional product description for "${productName}" in ${language}. Keep it concise and suitable for a commercial offer.`;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    // Исправление: используем ?. и оператор ?? для обработки случая, если текст не пришел
    return response.text?.trim() ?? "Не удалось сгенерировать описание.";
  } catch (error) {
    console.error("AI Generation Error:", error);
    return "Не удалось сгенерировать описание.";
  }
};

/**
 * Генерирует формальное вступление для предложения с использованием Gemini 3 Flash.
 */
export const generateProposalIntro = async (clientName: string, language: 'en' | 'ru' | 'az'): Promise<string> => {
  try {
    const prompt = `Write a professional 2-sentence formal introduction/greeting for a commercial proposal addressed to ${clientName} in ${language}.`;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    // Исправление: используем ?. и пустую строку в качестве запасного варианта
    return response.text?.trim() ?? "";
  } catch (error) {
    console.error("AI Generation Error:", error);
    return "";
  }
};
