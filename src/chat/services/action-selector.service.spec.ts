import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { AIMessage, type ToolCall } from '@langchain/core/messages';
import { ActionSelectorService } from './action-selector.service';

async function select(toolCalls: ToolCall[]) {
  const invoke = jest
    .fn()
    .mockResolvedValue(new AIMessage({ content: '', tool_calls: toolCalls }));
  const bindTools = jest.fn().mockReturnValue({ invoke });
  const service = new ActionSelectorService({
    bindTools,
  } as unknown as BaseChatModel);

  const selection = await service.selectActions({
    message: 'hola',
    history: [],
    tools: [],
    categories: [],
    today: '2026-03-10',
  });
  return { selection, bindTools };
}

describe('ActionSelectorService', () => {
  it('never lets the model answer with free text', async () => {
    const { bindTools } = await select([]);

    expect(bindTools).toHaveBeenCalledWith(
      [expect.objectContaining({ name: 'respond_without_data' })],
      { tool_choice: 'required' },
    );
  });

  it('reads why no tool applies', async () => {
    const { selection } = await select([
      { name: 'respond_without_data', args: { reason: 'conversation' } },
    ]);

    expect(selection).toMatchObject({
      toolCalls: [],
      noDataReason: 'conversation',
    });
  });

  it.each([
    ['no call at all', []],
    [
      'an unknown reason',
      [{ name: 'respond_without_data', args: { reason: 'poema' } }],
    ],
  ])('treats %s as out of scope', async (_case, calls) => {
    const { selection } = await select(calls);

    expect(selection).toMatchObject({
      toolCalls: [],
      noDataReason: 'out_of_scope',
    });
  });

  it('keeps at most four tools', async () => {
    const { selection } = await select(
      Array.from({ length: 6 }, () => ({ name: 'get_balance', args: {} })),
    );

    expect(selection.toolCalls).toHaveLength(4);
  });
});
