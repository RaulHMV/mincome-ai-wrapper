import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ToolCall } from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { ToolException } from '@langchain/mcp-adapters';
import {
  UnauthenticatedError,
  UpstreamError,
} from '../../common/errors/api-error';
import { getErrorMessage } from '../../common/utils/error.utils';
import type { AppConfigService } from '../../config/app-config.type';
import type { ToolErrorPayload } from '../../mcp/mcp-server.factory';
import type { ToolExecutionResult } from '../types/chat.types';
import { stringifyToolOutput, truncate } from '../utils/tool-output.utils';

/**
 * CU-60: runs the selected tool through MCP.
 * - Backend 401: the user's token stopped working → 401.
 * - Backend 5xx or unreachable → 502, the answer would be built on nothing.
 * - Anything else (a 4xx, invalid arguments) goes to the composer as an error
 *   JSON, so the model can explain what it could not look up.
 */
@Injectable()
export class ToolExecutorService {
  private readonly logger = new Logger(ToolExecutorService.name);
  private readonly maxOutputChars: number;

  constructor(@Inject(ConfigService) config: AppConfigService) {
    this.maxOutputChars = config.get('CHAT_MAX_TOOL_OUTPUT_CHARS', {
      infer: true,
    });
  }

  async execute(
    call: ToolCall,
    tools: StructuredToolInterface[],
  ): Promise<ToolExecutionResult> {
    const base = { toolName: call.name, args: call.args };
    const tool = tools.find((candidate) => candidate.name === call.name);

    if (!tool) {
      return { ...base, output: toErrorOutput('unknown_tool'), isError: true };
    }

    try {
      const output: unknown = await tool.invoke(call.args);
      return {
        ...base,
        output: truncate(stringifyToolOutput(output), this.maxOutputChars),
        isError: false,
      };
    } catch (error) {
      const payload = readToolError(error);
      this.logger.warn(
        `Tool ${call.name} failed: ${payload ? JSON.stringify(payload) : getErrorMessage(error)}`,
      );

      if (payload?.error === 'backend_request_failed') {
        if (payload.status === 401) {
          throw new UnauthenticatedError();
        }
        if (payload.status >= 500) {
          throw new UpstreamError();
        }
      }
      if (payload?.error === 'backend_unavailable') {
        throw new UpstreamError();
      }

      return {
        ...base,
        output: payload
          ? JSON.stringify(payload)
          : toErrorOutput('invalid_input'),
        isError: true,
      };
    }
  }
}

/** The JSON our MCP server put in the `isError` result, if that is what failed. */
function readToolError(error: unknown): ToolErrorPayload | null {
  if (!(error instanceof ToolException)) {
    return null;
  }
  const first = error.result?.content?.[0];
  if (first?.type !== 'text') {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(first.text);
    return parsed !== null &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof parsed.error === 'string'
      ? (parsed as ToolErrorPayload)
      : null;
  } catch {
    return null;
  }
}

function toErrorOutput(error: string): string {
  return JSON.stringify({ error });
}
