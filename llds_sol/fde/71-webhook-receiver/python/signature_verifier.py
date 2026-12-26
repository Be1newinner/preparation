import hashlib
import hmac

from clock import Clock


def sign(secret: str, timestamp: int, raw_body: bytes) -> str:
    message = f"{timestamp}.".encode() + raw_body
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


class SignatureVerifier:
    def __init__(self, secret: str, tolerance_seconds: float, clock: Clock) -> None:
        self._secret = secret
        self._tolerance_seconds = tolerance_seconds
        self._clock = clock

    def is_valid(self, raw_body: bytes, timestamp: int, signature: str) -> bool:
        """The timestamp is signed too, so an old captured request can't be sent again later."""
        if abs(self._clock.now() - timestamp) > self._tolerance_seconds:
            return False
        expected = sign(self._secret, timestamp, raw_body)
        # == would leak how many characters match. Bytes, because compare_digest raises on non-ASCII text.
        return hmac.compare_digest(expected.encode(), signature.encode())
