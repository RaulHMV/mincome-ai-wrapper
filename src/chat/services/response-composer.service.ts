import { Inject, Injectable } from '@nestjs/common';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import {
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import { UpstreamError } from '../../common/errors/api-error';
import { CHAT_MODEL } from '../../llm/chat-model.provider';
import { buildResponseCompositionPrompt } from '../../llm/prompts/response-composition.prompt';
import { extractTokenUsage } from '../../llm/token-usage';
import type { NoDataReason } from '../no-data.tool';
import type {
  ResponseComposition,
  ToolExecutionResult,
} from '../types/chat.types';

export interface ResponseCompositionInput {
  message: string;
  history: BaseMessage[];
  /** Empty when no tool applied. */
  results: ToolExecutionResult[];
  noDataReason: NoDataReason;
  today: string;
  signal?: AbortSignal;
}

/** Step 2 (CU-61): writes the answer using only the JSON returned by the tools. */
@Injectable()
export class ResponseComposerService {
  constructor(@Inject(CHAT_MODEL) private readonly model: BaseChatModel) {}

  async compose({
    message,
    history,
    results,
    noDataReason,
    today,
    signal,
  }: ResponseCompositionInput): Promise<ResponseComposition> {
    const response = await this.model.invoke(
      [
        new SystemMessage(buildResponseCompositionPrompt(today)),
        ...history,
        new HumanMessage(
          [
            `Mensaje del usuario:\n${message}`,
            results.length > 0
              ? `Datos consultados:\n${results.map(describeResult).join('\n\n')}`
              : `No se consultaron datos. Motivo: ${noDataReason}`,
          ].join('\n\n'),
        ),
      ],
      { signal },
    );

    const text = response.text.trim();
    if (!text) {
      // The backend rejects an empty answer; this way it returns the query.
      throw new UpstreamError();
    }
    return { text, usage: extractTokenUsage(response) };
  }
}

function describeResult({
  toolName,
  args,
  output,
}: ToolExecutionResult): string {
  return `${toolName} ${JSON.stringify(args)}:\n${output}`;
}
