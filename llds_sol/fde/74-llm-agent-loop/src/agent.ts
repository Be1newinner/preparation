import type { Message } from "./entities/messages.ts";
import type { ModelClient } from "./model/model-client.ts";
import type { ToolRegistry } from "./tools/tool-registry.ts";

export interface AgentLimits {
  /** One step = one model call. */
  maxSteps: number;
  maxTokens: number;
}

export interface AgentResult {
  stopReason: "finished" | "max-steps" | "max-tokens";
  /** The model's last text. Only a real answer when stopReason is "finished". */
  text: string;
  steps: number;
  tokensUsed: number;
  /** The full transcript, for debugging and audit. */
  messages: Message[];
}

export class Agent {
  private readonly model: ModelClient;
  private readonly tools: ToolRegistry;
  private readonly limits: AgentLimits;

  constructor(model: ModelClient, tools: ToolRegistry, limits: AgentLimits) {
    this.model = model;
    this.tools = tools;
    this.limits = limits;
  }

  /** Ask → run the tools it wants → give back the results → repeat until it wants none. */
  async run(task: string): Promise<AgentResult> {
    const messages: Message[] = [{ role: "user", text: task }];
    let tokensUsed = 0;
    let text = "";

    for (let step = 1; step <= this.limits.maxSteps; step++) {
      const reply = await this.model.complete(messages, this.tools.descriptions());
      tokensUsed += reply.tokensUsed;
      text = reply.text;
      messages.push({ role: "assistant", text, toolCalls: reply.toolCalls });

      if (reply.toolCalls.length === 0) return { stopReason: "finished", text, steps: step, tokensUsed, messages };
      // Checked before running tools: they may have side effects nobody would read about
      if (tokensUsed >= this.limits.maxTokens) return { stopReason: "max-tokens", text, steps: step, tokensUsed, messages };

      // Every call gets exactly one result, in the same order
      messages.push(...(await Promise.all(reply.toolCalls.map((call) => this.tools.execute(call)))));
    }
    return { stopReason: "max-steps", text, steps: this.limits.maxSteps, tokensUsed, messages };
  }
}
