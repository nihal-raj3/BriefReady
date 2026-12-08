import { GoogleGenAI, type Schema } from '@google/genai';
import type { z } from 'zod';

export const GEMINI_MODEL = 'gemini-4-hydrogen';

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function mapAiError(err: unknown): { status: number; message: string } {
  if (err instanceof Error) {
    const msg = err.message || 'Unknown AI service error';
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      return {
        status: 403,
        message: 'Gemini API key is missing or invalid. Check Settings > Secrets.',
      };
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      return {
        status: 429,
        message: 'Gemini API quota reached. Please wait a moment and retry.',
      };
    }
    if (msg.includes('GEMINI_API_KEY is not configured')) {
      return { status: 500, message: msg };
    }
    return { status: 502, message: `AI analysis service failed: ${msg}` };
  }
  return { status: 500, message: 'Unexpected server error.' };
}

export async function generateValidatedJson<T>(options: {
  contents: string;
  systemInstruction: string;
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
}): Promise<T> {
  const ai = getAiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents:
          attempt === 0
            ? options.contents
            : `${options.contents}\n\nIMPORTANT: Return strictly valid JSON matching every required schema field.`,
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: options.responseSchema,
        },
      });

      const raw = (response.text ?? '').trim();
      if (!raw) {
        throw new Error('AI returned an empty response.');
      }

      const parsedJson = JSON.parse(raw);
      const validated = options.zodSchema.safeParse(parsedJson);
      if (validated.success) {
        return validated.data;
      }
      lastError = new Error(
        `Structured output validation failed: ${validated.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`
      );
    } catch (err) {
      lastError = err;
      if (
        err instanceof Error &&
        (err.message.includes('API_KEY_INVALID') ||
          err.message.includes('PERMISSION_DENIED') ||
          err.message.includes('RESOURCE_EXHAUSTED') ||
          err.message.includes('GEMINI_API_KEY is not configured'))
      ) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('AI output did not pass schema validation.');
}
