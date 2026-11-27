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
import type { ActionSelection } from '../types/chat.types';

export interface ActionSelectionInput {
  message: string;
  history: BaseMessage[];
  tools: StructuredToolInterface[];
  today: string;
}

/** Step 1 (CU-59): the model picks which MCP tools to run and with which arguments. */
@Injectable()
export class ActionSelectorService {
  constructor(@Inject(CHAT_MODEL) private readonly model: BaseChatModel) {}

  async selectActions({
    message,
    history,
    tools,
    today,
  }: ActionSelectionInput): Promise<ActionSelection> {
    if (!this.model.bindTools) {
      throw new Error(
        'The configured chat model does not support tool calling',
      );
    }

    const response = await this.model
      .bindTools(tools)
      .invoke([
        new SystemMessage(buildActionSelectionPrompt(today)),
        ...history,
        new HumanMessage(message),
      ]);

    return {
      toolCalls: response.tool_calls ?? [],
      usage: extractTokenUsage(response),
    };
  }
}
