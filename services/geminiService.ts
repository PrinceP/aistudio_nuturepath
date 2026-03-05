
import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, ActionPlan, ChildAgeGroup, VoiceLog } from "../types";

// Fallback plan in case the API fails to return valid JSON (e.g., due to tool interference)
const DEFAULT_PLAN: ActionPlan = {
  createdAt: Date.now(),
  dailyQuote: "Parenting is a journey, not a destination.",
  childActions: [
    { title: "Quiet Time", description: "Read a book together.", category: "Bonding", duration: "15m", target: "Child" },
    { title: "Safe Play", description: "Ensure play area is clear.", category: "Safety", duration: "5m", target: "Child" }
  ],
  parentActions: [
    { title: "Hydrate", description: "Drink a glass of water.", category: "Health", duration: "1m", target: "Mother" }
  ],
  partnerActions: [],
  coupleActions: [],
  communityEvents: [],
  babyProofing: [],
  milestones: [],
  nutritionTips: ["Eat more greens"],
  remedies: []
};

export const generateParentingPlan = async (profile: UserProfile): Promise<ActionPlan> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = "gemini-2.5-flash"; // Switching to 2.5 Flash for Maps support
  const parent = profile.parent;
  const partner = profile.secondaryParent;
  
  // Create a summary string for all children
  const childrenInfo = profile.children.map(c => `${c.name} (${c.ageGroup})`).join(', ');
  const partnerInfo = partner ? `Partner: ${partner.name} (${partner.role})` : '';

  const prompt = `
    You are an AI Parenting Assistant. Generate a personalized JSON plan for TODAY (${new Date().toDateString()}).
    
    User: ${parent.name} (${parent.role}, Age ${parent.age}).
    ${partnerInfo}
    Children: ${childrenInfo}.
    Location: ${profile.location ? `Lat: ${profile.location.lat}, Lng: ${profile.location.lng}` : "Not provided"}.

    Task:
    1. If location is provided, use the 'googleMaps' tool to find 2 real local family-friendly events/parks. 
    2. IMPORTANT: Incorporate the results from the googleMaps tool DIRECTLY into the 'communityEvents' array in the JSON response.
    3. Generate specific "Focus" actions for:
       - **Child Actions**: Development, Play, Health.
       - **Parent Actions (Focus for You)**: Nutrition, Health, Exercise, Medication/Supplements, Food/Diet.
       - **Partner Actions (Focus for Partner)**: ${partner ? "Health, Exercise, Work-Life balance, Nutrition" : "Return empty array"}.
       - **Couple Actions**: Bonding.
    4. For all actions, consider topics like: Nutrition (Recipes/Diet), Health Checkups, Exercise/Yoga, Medication/Remedies (e.g. natural remedies for common issues like cold or vomit if relevant), and Safety.
    5. Generate a Baby Proofing checklist.

    Output MUST be valid JSON matching this schema:
    {
      "dailyQuote": "string",
      "childActions": [{ "title": "string", "description": "string", "category": "string", "duration": "string", "target": "string" }],
      "parentActions": [{ "title": "string", "description": "string", "category": "string", "duration": "string", "target": "string" }],
      "partnerActions": [{ "title": "string", "description": "string", "category": "string", "duration": "string", "target": "string" }],
      "coupleActions": [{ "title": "string", "description": "string", "category": "string", "duration": "string", "target": "string" }],
      "communityEvents": [{ "title": "string", "description": "string", "category": "string", "locationUrl": "string (optional)" }],
      "babyProofing": [{ "title": "string", "description": "string", "checklist": ["string"] }],
      "milestones": [{ "title": "string", "description": "string", "category": "string" }],
      "nutritionTips": ["string"],
      "remedies": [{ "symptom": "string", "advice": "string" }]
    }

    DO NOT output conversational text. ONLY output the JSON object.
  `;

  const config: any = {};

  if (profile.location) {
    // Maps Grounding Rule: DO NOT set responseMimeType or responseSchema when using googleMaps
    config.tools = [{ googleMaps: {} }];
    config.toolConfig = {
        retrievalConfig: {
            latLng: {
                latitude: profile.location.lat,
                longitude: profile.location.lng
            }
        }
    };
  } else {
    // When NOT using Maps, we can use strict JSON mode for better reliability
    config.responseMimeType = "application/json";
    config.responseSchema = {
        type: Type.OBJECT,
        properties: {
          dailyQuote: { type: Type.STRING },
          childActions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, category: { type: Type.STRING }, duration: { type: Type.STRING }, target: { type: Type.STRING } } } },
          parentActions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, category: { type: Type.STRING }, duration: { type: Type.STRING }, target: { type: Type.STRING } } } },
          partnerActions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, category: { type: Type.STRING }, duration: { type: Type.STRING }, target: { type: Type.STRING } } } },
          coupleActions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, category: { type: Type.STRING }, duration: { type: Type.STRING }, target: { type: Type.STRING } } } },
          communityEvents: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, category: { type: Type.STRING }, locationUrl: { type: Type.STRING } } } },
          babyProofing: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, checklist: { type: Type.ARRAY, items: { type: Type.STRING } } } } },
          milestones: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, description: { type: Type.STRING }, category: { type: Type.STRING } } } },
          nutritionTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          remedies: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { symptom: { type: Type.STRING }, advice: { type: Type.STRING } } } }
        }
    };
  }

  try {
    const response = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
        config: config
    });

    let text = response.text || "";
    
    // Aggressive JSON cleaning
    text = text.trim();
    if (text.startsWith("```")) {
        text = text.replace(/^```(json)?/, "").replace(/```$/, "");
    }
    
    if (!text || text.trim() === "") {
        return DEFAULT_PLAN;
    }

    const plan = JSON.parse(text) as ActionPlan;
    return { ...plan, createdAt: Date.now() };

  } catch (e) {
      console.error("Failed to generate/parse plan", e);
      return DEFAULT_PLAN;
  }
};

export const createMemoryFromPhotos = async (images: string[]): Promise<{ title: string, description: string, safetyNote: string }> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = "gemini-2.5-flash"; 
  
  // Construct parts for the model
  const parts: any[] = images.map(img => ({ inlineData: { data: img, mimeType: 'image/jpeg' } }));
  
  parts.push({ text: `
    You are a loving family memory keeper. 
    Analyze these photos of a family/child. 
    1. Generate a heartwarming, short title for a memory journal (max 5 words, e.g., "Park Adventures").
    2. Write a 2-sentence summary of what is happening in a warm tone.
    3. Identify any safety hazards if present, otherwise say "Safe & Sound".
    
    Output STRICT JSON matching this schema:
    { "title": "string", "description": "string", "safetyNote": "string" }
    
    Do not include markdown or explanations.
  `});

  try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: { parts: parts },
        config: { responseMimeType: "application/json" }
      });

      let text = response.text || "";
      if (text.startsWith("```")) {
        text = text.replace(/^```(json)?/, "").replace(/```$/, "");
      }
      return JSON.parse(text);
  } catch (e) {
      console.error("Memory generation failed", e);
      return {
          title: "A Lovely Moment",
          description: "A captured memory of your family journey.",
          safetyNote: "No specific data available."
      };
  }
};

export const generateConversationSummary = async (transcript: string): Promise<VoiceLog> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = "gemini-3-flash-preview";
  const prompt = `
    Analyze this transcript of a conversation between a parent and an AI assistant:
    "${transcript}"

    1. Summarize the parent's current "State of Mind" or main concern in 1 brief sentence.
    2. Identify 1-2 "wins" or positive things mentioned.
    3. List 1-2 "learnings" or advice given by the AI.
    4. Detect the overall mood (e.g., "Anxious", "Joyful", "Tired").

    Output valid JSON:
    { "summary": "string", "wins": ["string"], "learnings": ["string"], "mood": "string" }
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });

    let text = response.text || "";
    if (text.startsWith("```")) {
      text = text.replace(/^```(json)?/, "").replace(/```$/, "");
    }
    const data = JSON.parse(text);
    return {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      ...data
    };
  } catch (e) {
    console.error("Summary failed", e);
    return {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      summary: "A heartfelt conversation.",
      wins: ["Taking time to reflect"],
      learnings: ["You are doing great"],
      mood: "Reflective"
    };
  }
};

export const animatePhotoWithVeo = async (base64Image: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        image: {
            imageBytes: base64Image,
            mimeType: 'image/jpeg', 
        },
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '9:16'
        }
    });

    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({operation: operation});
    }

    if (operation.response?.generatedVideos?.[0]?.video?.uri) {
        return `${operation.response.generatedVideos[0].video.uri}&key=${process.env.API_KEY}`;
    }
    
    throw new Error("Video generation failed");
};

export const analyzeMedia = async (base64Data: string, mimeType: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelId = "gemini-3-flash-preview";
  const prompt = "Look at this family photo/video frame. Identify if the child or parent looks healthy, suggest one fun bonding activity based on the environment shown, and give a brief encouraging tip.";
  
  const response = await ai.models.generateContent({
    model: modelId,
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType } },
        { text: prompt }
      ]
    }
  });
  return response.text || "Could not analyze image.";
};

export const decodeAudioData = async (
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
  ): Promise<AudioBuffer> => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  
    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  }
  
export const base64ToArrayBuffer = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }
