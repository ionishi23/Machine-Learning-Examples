import {
  GoogleGenerativeAI,
  Content,
  Part,
  HarmCategory,
  HarmBlockThreshold,
} from '@google/generative-ai';

const API_KEY = process.env.GEMINI_API_KEY || '';
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-1.5-pro-latest';

const genAI = new GoogleGenerativeAI(API_KEY);

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface ChatRequest {
  userMessage: string;
  pageText: string;
  pageScreenshotBase64: string | null;
  adminKnowledge: string;
  history: ChatMessage[];
}

export interface ChatResponse {
  text: string;
}

function buildHistoryContent(messages: ChatMessage[]): Content[] {
  return messages.map((msg) => ({
    role: msg.role,
    parts: [{ text: msg.content }],
  }));
}

export async function sendChatMessage(req: ChatRequest): Promise<ChatResponse> {
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: req.adminKnowledge
      ? req.adminKnowledge
      : undefined,
    safetySettings: [
      {
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
    ],
  });

  // Build history (exclude the last message which will be sent now)
  const history = buildHistoryContent(req.history);

  const chat = model.startChat({ history });

  // Build the current user message parts
  const parts: Part[] = [];

  // Inject current page context as first part of user message
  if (req.pageText || req.pageScreenshotBase64) {
    let contextText = '--- 現在解析中のページ情報 ---\n';
    if (req.pageText) {
      contextText += `[ページテキスト]\n${req.pageText.slice(0, 8000)}\n\n`;
    }
    parts.push({ text: contextText });

    if (req.pageScreenshotBase64) {
      parts.push({
        inlineData: {
          mimeType: 'image/png',
          data: req.pageScreenshotBase64,
        },
      });
    }
    parts.push({ text: '--- ページ情報ここまで ---\n\n' });
  }

  // Add the actual user message
  parts.push({ text: req.userMessage });

  const result = await chat.sendMessage(parts);
  const response = result.response;
  const text = response.text();

  return { text };
}
