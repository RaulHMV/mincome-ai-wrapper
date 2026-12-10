import { Inject, Injectable } from '@nestjs/common';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import {
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import type { CategoryDto } from '../../finance/finance.types';
import { CHAT_MODEL } from '../../llm/chat-model.provider';
import { buildActionSelectionPrompt } from '../../llm/prompts/action-selection.prompt';
import { extractTokenUsage } from '../../llm/token-usage';
import {
  NO_DATA_TOOL_NAME,
  noDataTool,
  readNoDataReason,
} from '../no-data.tool';
import type { ActionSelection } from '../types/chat.types';

export const MAX_TOOL_CALLS = 4;

export interface ActionSelectionInput {
  message: string;
  history: BaseMessage[];
  tools: StructuredToolInterface[];
  categories: CategoryDto[];
  today: string;
  signal?: AbortSignal;
}

/** Step 1 (CU-59): the model picks up to four MCP tools, or says why none applies. */
@Injectable()
export class ActionSelectorService {
  constructor(@Inject(CHAT_MODEL) private readonly model: BaseChatModel) {}

  async selectActions({
    message,
    history,
    tools,
    categories,
    today,
    signal,
  }: ActionSelectionInput): Promise<ActionSelection> {
    if (!this.model.bindTools) {
      throw new Error(
        'The configured chat model does not support tool calling',
      );
    }

    const response = await this.model
      // Required: the model never answers with free text in this step.
      .bindTools([...tools, noDataTool], { tool_choice: 'required' })
      .invoke(
        [
          new SystemMessage(buildActionSelectionPrompt(today, categories)),
          ...history,
          new HumanMessage(message),
        ],
        { signal },
      );

    const calls = response.tool_calls ?? [];
    const noData = calls.find((call) => call.name === NO_DATA_TOOL_NAME);
    return {
      toolCalls: calls
        .filter((call) => call.name !== NO_DATA_TOOL_NAME)
        .slice(0, MAX_TOOL_CALLS),
      noDataReason: readNoDataReason(noData?.args ?? {}),
      usage: extractTokenUsage(response),
    };
  }
}
