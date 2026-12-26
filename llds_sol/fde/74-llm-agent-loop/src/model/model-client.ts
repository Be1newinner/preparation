import type { Message, ToolCall } from "../entities/messages.ts";

export interface ToolDescription {
  name: string;
  description: string;
  inputSchema: object;
}

export interface ModelReply {
  text: string;
  /** Empty means the model is finished. */
  toolCalls: ToolCall[];
  tokensUsed: number;
}

/** The seam: one adapter per LLM provider, and a scripted one for tests. */
export interface ModelClient {
  complete(messages: readonly Message[], tools: readonly ToolDescription[]): Promise<ModelReply>;
}
