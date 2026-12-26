from dataclasses import dataclass


@dataclass(frozen=True)
class ToolCall:
    id: str
    tool_name: str
    arguments: object  # written by the model, so never trusted until validated


@dataclass(frozen=True)
class UserMessage:
    text: str


@dataclass(frozen=True)
class AssistantMessage:
    text: str
    tool_calls: tuple[ToolCall, ...]


@dataclass(frozen=True)
class ToolMessage:
    tool_call_id: str
    content: str
    is_error: bool


Message = UserMessage | AssistantMessage | ToolMessage
