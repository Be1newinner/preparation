import asyncio
from dataclasses import dataclass
from enum import StrEnum

from messages import AssistantMessage, Message, UserMessage
from model_client import ModelClient
from tools import ToolRegistry


@dataclass(frozen=True)
class AgentLimits:
    max_steps: int  # one step = one model call
    max_tokens: int


class StopReason(StrEnum):
    FINISHED = "finished"
    MAX_STEPS = "max-steps"
    MAX_TOKENS = "max-tokens"


@dataclass(frozen=True)
class AgentResult:
    stop_reason: StopReason
    text: str  # the model's last text; only a real answer when stop_reason is FINISHED
    steps: int
    tokens_used: int
    messages: list[Message]  # the full transcript, for debugging and audit


class Agent:
    def __init__(self, model: ModelClient, tools: ToolRegistry, limits: AgentLimits) -> None:
        self._model = model
        self._tools = tools
        self._limits = limits

    async def run(self, task: str) -> AgentResult:
        """Ask → run the tools it wants → give back the results → repeat until it wants none."""
        messages: list[Message] = [UserMessage(task)]
        text = ""
        tokens_used = 0

        for step in range(1, self._limits.max_steps + 1):
            reply = await self._model.complete(messages, self._tools.descriptions())
            tokens_used += reply.tokens_used
            text = reply.text
            messages.append(AssistantMessage(text, reply.tool_calls))

            if not reply.tool_calls:
                return AgentResult(StopReason.FINISHED, text, step, tokens_used, messages)
            # Checked before running tools: they may have side effects nobody would read about
            if tokens_used >= self._limits.max_tokens:
                return AgentResult(StopReason.MAX_TOKENS, text, step, tokens_used, messages)

            # Every call gets exactly one result. gather runs them together and keeps the order.
            messages.extend(await asyncio.gather(*(self._tools.execute(call) for call in reply.tool_calls)))

        return AgentResult(StopReason.MAX_STEPS, text, self._limits.max_steps, tokens_used, messages)
