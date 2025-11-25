import { GoogleGenAI, Type } from '@google/genai';
import { Route, OptimizationStats, AiInsight } from '../types';

export const analyzeRoutesWithGemini = async (
  routes: Route[], 
  stats: OptimizationStats,
  apiKey: string | undefined
): Promise<AiInsight[]> => {
  
  if (!apiKey) {
    return [{
      title: 'API Key Missing',
      description: 'Please set your Gemini API key in the settings or environment to get AI insights.',
      type: 'warning'
    }];
  }

  const ai = new GoogleGenAI({ apiKey });

  // Prepare a summary of the data for the prompt
  const routeSummary = routes.map(r => ({
    truck: r.truckId,
    stops: r.stops,
    distanceKm: r.totalDistance.toFixed(2),
    load: r.totalLoad
  }));

  const prompt = `
    Analyze the following Garbage Collection Route Optimization data.
    Total Distance: ${stats.totalDistance} km
    Total Time: ${stats.totalTime} hours
    Efficiency Score: ${stats.efficiency}/100
    Fuel Saved Est: ${stats.fuelSaved} L
    
    Routes Details:
    ${JSON.stringify(routeSummary, null, 2)}

    Provide 3 concise, actionable insights to improve fleet efficiency, reduce carbon footprint, or balance workload. 
    Focus on logistics and sustainability.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              type: { type: Type.STRING, enum: ['success', 'warning', 'info'] }
            }
          }
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as AiInsight[];
    }
    return [];
  } catch (error) {
    console.error("Gemini analysis failed:", error);
    return [{
      title: 'Analysis Error',
      description: 'Could not generate AI insights at this time. Please try again later.',
      type: 'warning'
    }];
  }
};