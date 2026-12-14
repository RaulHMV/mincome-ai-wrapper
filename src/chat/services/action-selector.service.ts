import { Inject, Injectable } from '@nestjs/common';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import {
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { CHAT_MODEL } from '../../llm/chat-model.provider';
import { buildActionSelectionPrompt } from '../../llm/prompts/action-selection.prompt';
import { extractTokenUsage } from '../../llm/token-usage';
import type { ChatLanguage } from '../dto/chat-request.dto';
import type { ActionSelection } from '../types/chat.types';

export interface ActionSelectionInput {
  message: string;
  history: BaseMessage[];
  tools: StructuredToolInterface[];
  today: string;
  language: ChatLanguage;
  signal?: AbortSignal;
}

/** Step 1 (CU-59): the model picks one MCP tool and its arguments, or none. */
@Injectable()
export class ActionSelectorService {
  constructor(@Inject(CHAT_MODEL) private readonly model: BaseChatModel) {}

  async selectAction({
    message,
    history,
    tools,
    today,
    language,
    signal,
  }: ActionSelectionInput): Promise<ActionSelection> {
    if (!this.model.bindTools) {
      throw new Error(
        'The configured chat model does not support tool calling',
      );
    }

    const response = await this.model
      .bindTools(tools)
      .invoke(
        [
          new SystemMessage(buildActionSelectionPrompt(today, language)),
          ...history,
          new HumanMessage(message),
        ],
        { signal },
      );

    return {
      // One tool per question: extra parallel calls are ignored.
      toolCall: response.tool_calls?.[0] ?? null,
      usage: extractTokenUsage(response),
    };
  }
}
