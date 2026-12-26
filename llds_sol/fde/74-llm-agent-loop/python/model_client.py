from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Protocol

from messages import Message, ToolCall


@dataclass(frozen=True)
class ToolDescription:
    name: str
    description: str
    input_schema: dict[str, Any]


@dataclass(frozen=True)
class ModelReply:
    text: str
    tool_calls: tuple[ToolCall, ...]  # empty means the model is finished
    tokens_used: int


class ModelClient(Protocol):
    """The seam: one adapter per LLM provider, and a scripted one for tests."""

    async def complete(self, messages: Sequence[Message], tools: Sequence[ToolDescription]) -> ModelReply: ...
