import { check, checkRejects, checkThrows } from "../../shared/check.ts";
import { Agent } from "./src/agent.ts";
import type { Message, ToolCall } from "./src/entities/messages.ts";
import type { ModelClient, ModelReply } from "./src/model/model-client.ts";
import type { Tool } from "./src/tools/tool.ts";
import { ToolRegistry } from "./src/tools/tool-registry.ts";

/** Plays back replies, so the loop is tested without a real LLM. The last reply repeats. */
function scriptedModel(...replies: ModelReply[]): ModelClient {
  let next = 0;
  return { complete: async () => replies[Math.min(next++, replies.length - 1)] };
}
const say = (text: string): ModelReply => ({ text, toolCalls: [], tokensUsed: 10 });
const use = (...toolCalls: ToolCall[]): ModelReply => ({ text: "", toolCalls, tokensUsed: 10 });
const call = (id: string, toolName: string, args: unknown): ToolCall => ({ id, toolName, arguments: args });
const toolResults = (messages: Message[]) =>
  messages.flatMap((m) => (m.role === "tool" ? [[m.toolCallId, m.content, m.isError]] : []));

const orderStatus: Tool<{ orderId: string }> = {
  name: "order_status",
  description: "Looks up the status of an order",
  inputSchema: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
  parseInput(raw) {
    const orderId = (raw as { orderId?: unknown } | null)?.orderId;
    if (typeof orderId !== "string") throw new Error("orderId must be a string");
    return { orderId };
  },
  async run({ orderId }) {
    if (orderId === "o9") throw new Error("Order o9 not found");
    return { orderId, status: "shipped" };
  },
};
const tools = new ToolRegistry().register(orderStatus);
const limits = { maxSteps: 5, maxTokens: 1000 };

const direct = await new Agent(scriptedModel(say("Hello")), tools, limits).run("hi");
check("no tool needed: one step", [direct.stopReason, direct.text, direct.steps], ["finished", "Hello", 1]);

const model = scriptedModel(
  use(call("1", "order_status", { orderId: "o1" }), call("2", "order_status", { orderId: "o9" })),
  use(call("3", "order_status", { id: 5 }), call("4", "send_refund", {})),
  say("o1 has shipped"),
);
const result = await new Agent(model, tools, limits).run("Where is o1?");
check("every call gets one result, in order; errors go back to the model", toolResults(result.messages), [
  ["1", '{"orderId":"o1","status":"shipped"}', false],
  ["2", "Order o9 not found", true],
  ["3", "orderId must be a string", true],
  ["4", "Unknown tool send_refund. Available: order_status", true],
]);
check("it finishes with the answer and the total cost", [result.text, result.steps, result.tokensUsed], ["o1 has shipped", 3, 30]);

const looping = () => scriptedModel(use(call("1", "order_status", { orderId: "o1" })));
const tooManySteps = await new Agent(looping(), tools, { ...limits, maxSteps: 3 }).run("loop");
check("a model that never stops is stopped", [tooManySteps.stopReason, tooManySteps.steps], ["max-steps", 3]);
const tooManyTokens = await new Agent(looping(), tools, { ...limits, maxTokens: 20 }).run("loop");
check("so is one that spends too much", [tooManyTokens.stopReason, tooManyTokens.tokensUsed], ["max-tokens", 20]);

const small = new ToolRegistry(10).register(orderStatus);
check("a huge tool result is cut", (await small.execute(call("1", "order_status", { orderId: "o1" }))).content, '{"orderId"… [cut]');
checkThrows("two tools can't share a name", () => tools.register(orderStatus), /already registered/);
const offline: ModelClient = { complete: async () => Promise.reject(new Error("LLM is down")) };
await checkRejects("a model failure reaches the caller", () => new Agent(offline, tools, limits).run("hi"), /LLM is down/);
