import type { Message, ToolCall } from "../entities/messages.ts";
import type { ToolDescription } from "../model/model-client.ts";
import type { Tool } from "./tool.ts";

type ToolMessage = Extract<Message, { role: "tool" }>;

export class ToolRegistry {
  private readonly tools = new Map<string, Tool>();
  private readonly maxResultChars: number;

  constructor(maxResultChars = 4000) {
    this.maxResultChars = maxResultChars;
  }

  register<Input>(tool: Tool<Input>): this {
    if (this.tools.has(tool.name)) throw new Error(`Tool ${tool.name} is already registered`);
    this.tools.set(tool.name, tool as Tool);
    return this;
  }

  descriptions(): ToolDescription[] {
    return [...this.tools.values()].map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  }

  /** Never throws: an error goes back to the model as a result, so it can recover. */
  async execute(call: ToolCall): Promise<ToolMessage> {
    try {
      const tool = this.tools.get(call.toolName);
      if (!tool) throw new Error(`Unknown tool ${call.toolName}. Available: ${[...this.tools.keys()].join(", ")}`);
      const result = await tool.run(tool.parseInput(call.arguments));
      return this.toMessage(call, JSON.stringify(result ?? null), false);
    } catch (error) {
      return this.toMessage(call, error instanceof Error ? error.message : String(error), true);
    }
  }

  private toMessage(call: ToolCall, content: string, isError: boolean): ToolMessage {
    const isTooLong = content.length > this.maxResultChars;
    const shown = isTooLong ? `${content.slice(0, this.maxResultChars)}… [cut]` : content;
    return { role: "tool", toolCallId: call.id, content: shown, isError };
  }
}
