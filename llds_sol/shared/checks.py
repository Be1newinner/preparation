"""One printed line per done-when check. A failed check raises, so the demo exits with 1."""

from collections.abc import Awaitable, Callable


def check(label: str, actual: object, expected: object) -> None:
    if actual != expected:
        raise AssertionError(f"{label}\n  expected: {expected!r}\n  actual:   {actual!r}")
    print(f"✓ {label}")


def check_raises(label: str, action: Callable[[], object], error_type: type[BaseException], text: str = "") -> None:
    try:
        action()
    except error_type as error:
        _check_text(label, error, text)
    else:
        raise AssertionError(f"{label}: nothing was raised")


async def check_raises_async(
    label: str, awaitable: Awaitable[object], error_type: type[BaseException], text: str = ""
) -> None:
    try:
        await awaitable
    except error_type as error:
        _check_text(label, error, text)
    else:
        raise AssertionError(f"{label}: nothing was raised")


def _check_text(label: str, error: BaseException, text: str) -> None:
    if text not in str(error):
        raise AssertionError(f"{label}: {text!r} is not in {str(error)!r}") from error
    print(f"✓ {label}")
