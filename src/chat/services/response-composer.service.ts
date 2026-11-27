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
  result: ToolExecutionResult;
  today: string;
  signal?: AbortSignal;
}

/** Step 2 (CU-61): writes the answer using only the JSON returned by the tool. */
@Injectable()
export class ResponseComposerService {
  constructor(@Inject(CHAT_MODEL) private readonly model: BaseChatModel) {}

  async compose({
    message,
    history,
    result,
    today,
    signal,
  }: ResponseCompositionInput): Promise<ResponseComposition> {
    const response = await this.model.invoke(
      [
        new SystemMessage(buildResponseCompositionPrompt(today)),
        ...history,
        new HumanMessage(buildUserPayload(message, result)),
      ],
      { signal },
    );

    return { text: response.text.trim(), usage: extractTokenUsage(response) };
  }
}

function buildUserPayload(
  message: string,
  { toolName, args, output }: ToolExecutionResult,
): string {
  return [
    `Pregunta del usuario:\n${message}`,
    `Resultado de la herramienta (JSON):\n${JSON.stringify({ tool: toolName, args, result: output })}`,
  ].join('\n\n');
}
