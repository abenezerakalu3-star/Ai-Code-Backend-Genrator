import { GoogleGenAI, Type } from "@google/genai";
import { UploadedFile, BackendConfig, GeneratedFile } from "../types";

// Helper to truncate file content if it's too massive, to save tokens
const MAX_FILE_PREVIEW_LENGTH = 15000;

export const generateBackendCode = async (
  files: UploadedFile[],
  config: BackendConfig
): Promise<GeneratedFile[]> => {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // 1. Prepare context from uploaded files
  // We prioritize package.json, api definitions, and component logic.
  const relevantFiles = files.filter(f => 
    (f.path.endsWith('.json') || 
    f.path.endsWith('.js') || 
    f.path.endsWith('.ts') || 
    f.path.endsWith('.tsx') || 
    f.path.endsWith('.jsx')) && 
    !f.path.includes('node_modules') &&
    !f.path.includes('dist') &&
    !f.path.includes('build')
  );

  // Construct a prompt context
  let fileContext = "Here is the partial source code and structure of the React frontend:\n\n";
  
  // Add file list
  fileContext += "File Structure:\n" + files.map(f => `- ${f.path}`).join('\n') + "\n\n";

  // Add file contents (limit to prevent token overflow)
  let tokenEstimate = 0;
  const maxChars = 200000; // Rough character limit for context

  for (const file of relevantFiles) {
    if (file.content && tokenEstimate < maxChars) {
      const content = file.content.substring(0, MAX_FILE_PREVIEW_LENGTH);
      fileContext += `--- START OF FILE: ${file.path} ---\n${content}\n--- END OF FILE ---\n\n`;
      tokenEstimate += content.length;
    }
  }

  const frameworkName = config.framework === 'express' ? 'Node.js with Express' : (config.framework === 'flask' ? 'Python Flask' : 'Python FastAPI');
  const dbName = config.database === 'none' ? 'In-memory mock data' : config.database;

  const systemInstruction = `
    You are an expert senior backend engineer. 
    Your task is to analyze the provided frontend React source code and generate a fully functional backend API.
    
    Target Stack: ${frameworkName}
    Database: ${dbName}
    
    CRITICAL REQUIREMENTS:
    1. **DIRECTORY STRUCTURE**: Place ALL generated backend files inside a \`server/\` directory. Do not put them in the root. 
       - Example: \`server/index.js\`, \`server/package.json\`, \`server/routes/users.js\`.
    2. **DATABASE**: 
       - If PostgreSQL, use 'pg' or 'sequelize'.
       - If MongoDB, use 'mongoose'.
       - If MySQL, use 'mysql2' and 'sequelize' (or raw queries if simple).
       - Ensure connection strings use environment variables (e.g. process.env.DATABASE_URL).
    3. **DEPENDENCIES**: You MUST generate a \`server/package.json\` that includes ALL necessary libraries (cors, dotenv, framework, db drivers).
    4. **API DESIGN**: Identify endpoints used in the frontend (fetch/axios calls) and implement them.
    5. **CORS**: Ensure CORS is configured to allow requests from the frontend (usually localhost:3000 or 5173).
    6. **SETUP**: Generate a \`server/.env.example\` file.
    7. **README**: Generate a \`server/README.md\` explaining how to run the backend.
    8. **ROOT CONFIG**: 
       - Do NOT overwrite the frontend's \`package.json\`.
       - Instead, generate a file named \`stackblitz-setup.js\` (in the server folder) that helps set up the database if needed.
    
    Return the response strictly as a JSON object containing the list of files.
  `;

  // Define the schema for the output
  const responseSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Relative file path, e.g., 'server/index.js'" },
        code: { type: Type.STRING, description: "The full source code for the file." },
        language: { type: Type.STRING, description: "The programming language." }
      },
      required: ["path", "code", "language"]
    }
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: fileContext,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.2 // Low temperature for precise code generation
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const parsed = JSON.parse(text) as GeneratedFile[];
    return parsed;

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate backend code. Please try again.");
  }
};