import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ToolCall } from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { getErrorMessage } from '../../common/utils/error.utils';
import type { AppConfigService } from '../../config/app-config.type';
import type { ToolExecutionResult } from '../types/chat.types';
import { stringifyToolOutput, truncate } from '../utils/tool-output.utils';

/** CU-60: runs the selected tools through MCP. A failing tool does not fail the turn. */
@Injectable()
export class ToolExecutorService {
  private readonly logger = new Logger(ToolExecutorService.name);
  private readonly maxToolCalls: number;
  private readonly maxOutputChars: number;

  constructor(@Inject(ConfigService) config: AppConfigService) {
    this.maxToolCalls = config.get('CHAT_MAX_TOOL_CALLS', { infer: true });
    this.maxOutputChars = config.get('CHAT_MAX_TOOL_OUTPUT_CHARS', {
      infer: true,
    });
  }

  execute(
    toolCalls: ToolCall[],
    tools: StructuredToolInterface[],
  ): Promise<ToolExecutionResult[]> {
    const toolsByName = new Map(tools.map((tool) => [tool.name, tool]));

    return Promise.all(
      toolCalls
        .slice(0, this.maxToolCalls)
        .map((call) => this.executeOne(call, toolsByName.get(call.name))),
    );
  }

  private async executeOne(
    call: ToolCall,
    tool: StructuredToolInterface | undefined,
  ): Promise<ToolExecutionResult> {
    const base = { toolName: call.name, args: call.args };

    if (!tool) {
      return { ...base, output: toErrorOutput('unknown_tool'), isError: true };
    }

    try {
      const output = await tool.invoke(call.args);
      return {
        ...base,
        output: truncate(stringifyToolOutput(output), this.maxOutputChars),
        isError: false,
      };
    } catch (error) {
      this.logger.warn(`Tool ${call.name} failed: ${getErrorMessage(error)}`);
      return { ...base, output: toErrorOutput('tool_failed'), isError: true };
    }
  }
}

function toErrorOutput(error: string): string {
  return JSON.stringify({ error });
}
