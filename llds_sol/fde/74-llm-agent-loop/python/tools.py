import json
from typing import Any, Protocol, Self

from messages import ToolCall, ToolMessage
from model_client import ToolDescription


class Tool(Protocol):
    @property
    def description(self) -> ToolDescription: ...

    def parse_input(self, raw: object) -> Any:
        """Returns typed input, or raises with a message the model can use to correct itself."""
        ...

    async def run(self, tool_input: Any) -> object:
        """The result must be JSON-serialisable."""
        ...


class ToolRegistry:
    def __init__(self, max_result_chars: int = 4000) -> None:
        self._max_result_chars = max_result_chars
        self._tools: dict[str, Tool] = {}

    def register(self, tool: Tool) -> Self:
        name = tool.description.name
        if name in self._tools:
            raise ValueError(f"Tool {name} is already registered")
        self._tools[name] = tool
        return self

    def descriptions(self) -> list[ToolDescription]:
        return [tool.description for tool in self._tools.values()]

    async def execute(self, call: ToolCall) -> ToolMessage:
        """Never raises an Exception: it goes back to the model as a result, so it can recover.

        Cancellation isn't an Exception, so it still stops the agent.
        """
        try:
            tool = self._tools.get(call.tool_name)
            if tool is None:
                raise LookupError(f"Unknown tool {call.tool_name}. Available: {', '.join(self._tools)}")
            result = await tool.run(tool.parse_input(call.arguments))
            return ToolMessage(call.id, self._cut(json.dumps(result, ensure_ascii=False)), is_error=False)
        except Exception as error:
            # Some errors have no text, for example TimeoutError()
            return ToolMessage(call.id, self._cut(str(error) or type(error).__name__), is_error=True)

    def _cut(self, content: str) -> str:
        if len(content) <= self._max_result_chars:
            return content
        return f"{content[: self._max_result_chars]}… [cut]"
