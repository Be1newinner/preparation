export interface ToolCall {
  id: string;
  toolName: string;
  /** Written by the model, so never trusted until validated. */
  arguments: unknown;
}

export type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; toolCalls: ToolCall[] }
  | { role: "tool"; toolCallId: string; content: string; isError: boolean };
