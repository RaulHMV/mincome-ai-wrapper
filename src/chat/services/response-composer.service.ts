import { Inject, Injectable } from '@nestjs/common';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import {
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import { CHAT_MODEL } from '../../llm/chat-model.provider';
import { buildResponseCompositionPrompt } from '../../llm/prompts/response-composition.prompt';
import { extractTokenUsage } from '../../llm/token-usage';
import type {
  ResponseComposition,
  ToolExecutionResult,
} from '../types/chat.types';

export interface ResponseCompositionInput {
  message: string;
  history: BaseMessage[];
  results: ToolExecutionResult[];
  today: string;
}

/** Step 2 (CU-61): writes the answer using only the JSON returned by the tools. */
@Injectable()
export class ResponseComposerService {
  constructor(@Inject(CHAT_MODEL) private readonly model: BaseChatModel) {}

  async compose({
    message,
    history,
    results,
    today,
  }: ResponseCompositionInput): Promise<ResponseComposition> {
    const response = await this.model.invoke([
      new SystemMessage(buildResponseCompositionPrompt(today)),
      ...history,
      new HumanMessage(buildUserPayload(message, results)),
    ]);

    return { text: response.text.trim(), usage: extractTokenUsage(response) };
  }
}

function buildUserPayload(
  message: string,
  results: ToolExecutionResult[],
): string {
  const toolResults = results.map(({ toolName, args, output }) => ({
    tool: toolName,
    args,
    result: output,
  }));

  return [
    `Pregunta del usuario:\n${message}`,
    `Resultados de las herramientas (JSON):\n${JSON.stringify(toolResults)}`,
  ].join('\n\n');
}
