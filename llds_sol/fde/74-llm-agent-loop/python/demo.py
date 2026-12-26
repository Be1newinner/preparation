import asyncio
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py

from collections.abc import Sequence
from dataclasses import replace

from agent import Agent, AgentLimits, StopReason
from checks import check, check_raises, check_raises_async
from messages import Message, ToolCall, ToolMessage
from model_client import ModelReply, ToolDescription
from tools import ToolRegistry


class ScriptedModel:
    """Plays back replies, so the loop is tested without a real LLM. The last reply repeats."""

    def __init__(self, *replies: ModelReply) -> None:
        self._replies = list(replies)

    async def complete(self, messages: Sequence[Message], tools: Sequence[ToolDescription]) -> ModelReply:
        return self._replies.pop(0) if len(self._replies) > 1 else self._replies[0]


class OfflineModel:
    async def complete(self, messages: Sequence[Message], tools: Sequence[ToolDescription]) -> ModelReply:
        raise ConnectionError("LLM is down")


class OrderStatus:
    description = ToolDescription(
        "order_status",
        "Looks up the status of an order",
        {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]},
    )

    def parse_input(self, raw: object) -> str:
        match raw:
            case {"order_id": str(order_id)}:
                return order_id
            case _:
                raise ValueError("order_id must be a string")

    async def run(self, tool_input: str) -> object:
        if tool_input == "slow":
            raise TimeoutError
        if tool_input == "o9":
            raise LookupError("Order o9 not found")
        return {"order_id": tool_input, "status": "shipped"}


def say(text: str) -> ModelReply:
    return ModelReply(text, (), tokens_used=10)


def use(*calls: ToolCall) -> ModelReply:
    return ModelReply("", calls, tokens_used=10)


def ask_status(call_id: str, order_id: str) -> ToolCall:
    return ToolCall(call_id, "order_status", {"order_id": order_id})


async def main() -> None:
    tools = ToolRegistry().register(OrderStatus())
    limits = AgentLimits(max_steps=5, max_tokens=1000)

    direct = await Agent(ScriptedModel(say("Hello")), tools, limits).run("hi")
    check("no tool needed: one step", (direct.stop_reason, direct.text, direct.steps), ("finished", "Hello", 1))

    model = ScriptedModel(
        use(ask_status("1", "o1"), ask_status("2", "o9")),
        use(ToolCall("3", "order_status", {"id": 5}), ToolCall("4", "send_refund", {}), ask_status("5", "slow")),
        say("o1 has shipped"),
    )
    result = await Agent(model, tools, limits).run("Where is o1?")
    check(
        "every call gets one result, in order; errors go back to the model",
        [m for m in result.messages if isinstance(m, ToolMessage)],
        [
            ToolMessage("1", '{"order_id": "o1", "status": "shipped"}', is_error=False),
            ToolMessage("2", "Order o9 not found", is_error=True),
            ToolMessage("3", "order_id must be a string", is_error=True),
            ToolMessage("4", "Unknown tool send_refund. Available: order_status", is_error=True),
            ToolMessage("5", "TimeoutError", is_error=True),
        ],
    )
    check(
        "it finishes with the answer and the total cost",
        (result.text, result.steps, result.tokens_used),
        ("o1 has shipped", 3, 30),
    )

    looping = ScriptedModel(use(ask_status("1", "o1")))
    too_many_steps = await Agent(looping, tools, replace(limits, max_steps=3)).run("loop")
    check(
        "a model that never stops is stopped",
        (too_many_steps.stop_reason, too_many_steps.steps),
        (StopReason.MAX_STEPS, 3),
    )
    too_many_tokens = await Agent(looping, tools, replace(limits, max_tokens=20)).run("loop")
    check(
        "so is one that spends too much",
        (too_many_tokens.stop_reason, too_many_tokens.tokens_used),
        (StopReason.MAX_TOKENS, 20),
    )

    small = ToolRegistry(max_result_chars=10).register(OrderStatus())
    check("a huge tool result is cut", (await small.execute(ask_status("1", "o1"))).content, '{"order_id… [cut]')
    check_raises("two tools can't share a name", lambda: tools.register(OrderStatus()), ValueError, "already registered")
    offline = Agent(OfflineModel(), tools, limits)
    await check_raises_async("a model failure reaches the caller", offline.run("hi"), ConnectionError, "LLM is down")


asyncio.run(main())
