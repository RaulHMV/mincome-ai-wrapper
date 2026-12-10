import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatOpenAI } from '@langchain/openai';
import type { AppConfigService } from '../config/app-config.type';

export const CHAT_MODEL = Symbol('CHAT_MODEL');

export function createChatModel(config: AppConfigService): ChatOpenAI {
  return new ChatOpenAI({
    apiKey: config.get('OPENAI_API_KEY', { infer: true }),
    model: config.get('OPENAI_MODEL', { infer: true }),
    temperature: config.get('OPENAI_TEMPERATURE', { infer: true }),
    maxTokens: config.get('OPENAI_MAX_OUTPUT_TOKENS', { infer: true }),
    // gpt-6-luna only calls tools on Chat Completions with reasoning off.
    // LangChain sends this to OpenAI's reasoning models only.
    reasoning: { effort: 'none' },
    timeout: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
    configuration: { baseURL: config.get('OPENAI_BASE_URL', { infer: true }) },
    // One retry keeps both calls inside the ~22 s budget the backend allows.
    maxRetries: 1,
  });
}

/** Singleton model client shared by every request (design pattern: Singleton). */
export const chatModelProvider: Provider = {
  provide: CHAT_MODEL,
  inject: [ConfigService],
  useFactory: createChatModel,
};
