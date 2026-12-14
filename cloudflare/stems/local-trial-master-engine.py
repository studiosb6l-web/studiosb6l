"""Loopback-only Mesa mastering pilot. No production service, cloud storage or stems model."""
import hashlib
import hmac
import json
import os
import re
import secrets
import struct
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

MAX_BYTES = 50_000_000
MAX_SECONDS = 300
TTL_SECONDS = 48 * 3600
SAFE_ACCOUNT = re.compile(r"[A-Za-z0-9_-]{1,128}\Z")
HANDLE = re.compile(r"[A-Za-z0-9_-]{32,64}\Z")
CHUNK_LINE = re.compile(rb"[0-9a-fA-F]{1,8}\r\n\Z")
AUDIO_FILTER = "acompressor=threshold=0.20:ratio=2:attack=12:release=110,volume=1.2,alimiter=limit=0.79:level=false:latency=true"


def inspect_wav(data):
    if len(data) < 46 or len(data) > MAX_BYTES:
        raise ValueError("invalid WAV size")
    riff, size, wave, fmt, flen, mode, channels, hz, bps, frame, bits, tag, length = struct.unpack_from(
        "<4sI4s4sIHHIIHH4sI", data
    )
    if (riff, wave, fmt, flen, mode, tag) != (b"RIFF", b"WAVE", b"fmt ", 16, 1, b"data"):
        raise ValueError("unsupported WAV layout")
    if channels not in (1, 2) or not 8000 <= hz <= 48000 or bits not in (16, 24):
        raise ValueError("unsupported WAV format")
    pad = length & 1
    if (frame != channels * bits // 8 or bps != hz * frame or length <= 0 or length % frame
            or len(data) != 44 + length + pad or size != len(data) - 8
            or pad and data[-1] != 0 or length > MAX_SECONDS * bps):
        raise ValueError("invalid WAV duration")
    return length / bps


def preview_wav(pcm):
    if not pcm or len(pcm) % 2 or len(pcm) > 16000 * 2 * MAX_SECONDS:
        raise ValueError("invalid preview")
    return struct.pack("<4sI4s4sIHHIIHH4sI", b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ", 16,
                       1, 1, 16000, 32000, 2, 16, b"data", len(pcm)) + pcm


class Pilot(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, port, key, store):
        super().__init__(("127.0.0.1", port), Handler)
        self.key = key
        self.store = Path(store)
        self.running = threading.BoundedSemaphore(1)

    def owner_digest(self, account, handle):
        return hmac.new(self.key.encode(), (account + ":" + handle).encode(), hashlib.sha256).hexdigest()

    def clean(self):
        for f in self.store.glob("*.wav"):
            try:
                if f.stat().st_mtime < time.time() - TTL_SECONDS:
                    f.unlink(missing_ok=True)
            except FileNotFoundError:
                continue


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(12)

    def log_message(self, *_):
        # Never log the handle, account, filename, waveform or audio data.
        pass

    def reply(self, status, body=b"", content_type="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if body:
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def account(self):
        account = self.headers.get("X-B6L-Account", "")
        supplied = self.headers.get("X-B6L-Trial-Key", "")
        return account if SAFE_ACCOUNT.fullmatch(account) and hmac.compare_digest(supplied.encode(), self.server.key.encode()) else None

    def read_audio(self):
        enc = self.headers.get("Transfer-Encoding")
        lengths = self.headers.get_all("Content-Length", [])
        if enc:
            if enc.lower() != "chunked" or lengths:
                raise ValueError("invalid framing")
            data = bytearray()
            while True:
                line = self.rfile.readline(11)
                if not CHUNK_LINE.fullmatch(line):
                    raise ValueError("invalid chunk size")
                n = int(line[:-2], 16)
                if not n:
                    if self.rfile.read(2) != b"\r\n":
                        raise ValueError("invalid trailer")
                    return bytes(data)
                if len(data) + n > MAX_BYTES:
                    raise OverflowError()
                raw = self.rfile.read(n)
                if len(raw) != n or self.rfile.read(2) != b"\r\n":
                    raise ValueError("short body")
                data.extend(raw)
        if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,9}", lengths[0]):
            raise ValueError("invalid content length")
        n = int(lengths[0])
        if n > MAX_BYTES:
            raise OverflowError()
        data = self.rfile.read(n)
        if len(data) != n:
            raise ValueError("short body")
        return data

    def do_POST(self):
        account = self.account()
        if account is None or self.path != "/v1/trial/process":
            self.reply(404)
            return
        op = self.headers.get("X-B6L-Trial-Operation", "")
        if self.headers.get("Content-Type") != "audio/wav" or not SAFE_ACCOUNT.fullmatch(op):
            self.reply(415)
            return
        if not self.server.running.acquire(blocking=False):
            self.reply(429)
            return
        try:
            data = self.read_audio()
            duration = inspect_wav(data)
            # Actual audio mastering, not a model-backed stem separation. No file arguments,
            # network protocols, metadata or full-resolution output are exposed to callers.
            audio = subprocess.run(
                ["ffmpeg", "-nostdin", "-v", "error", "-f", "wav", "-i", "pipe:0",
                 "-map", "0:a:0", "-map_metadata", "-1", "-af", AUDIO_FILTER,
                 "-ac", "1", "-ar", "16000", "-t", "300", "-f", "s16le", "pipe:1"],
                input=data, capture_output=True, check=True, timeout=90
            ).stdout
            content = preview_wav(audio)
            handle = secrets.token_urlsafe(27)
            self.server.clean()
            dest = self.server.store / (self.server.owner_digest(account, handle) + ".wav")
            with dest.open("xb") as file:
                file.write(content)
            self.reply(200, json.dumps({"preview_handle":handle, "input_bytes":len(data),
                                      "duration_seconds":duration, "preview_profile":"pcm16-mono-16000"}).encode())
        except OverflowError:
            self.reply(413)
        except (ValueError, TimeoutError):
            self.reply(400)
        except (OSError, subprocess.SubprocessError):
            self.reply(503)
        finally:
            self.server.running.release()

    def do_GET(self):
        account = self.account()
        prefix = "/v1/trial/preview/"
        handle = self.path[len(prefix):] if self.path.startswith(prefix) else ""
        if account is None or not HANDLE.fullmatch(handle):
            self.reply(404)
            return
        dest = self.server.store / (self.server.owner_digest(account, handle) + ".wav")
        try:
            self.server.clean()
            self.reply(200, dest.read_bytes(), "audio/wav")
        except FileNotFoundError:
            self.reply(404)


if __name__ == "__main__":
    key = os.environ.get("STEMS_TRIAL_ENGINE_KEY", "")
    if len(key) < 32:
        raise SystemExit("Set an isolated pilot key of at least 32 characters.")
    with tempfile.TemporaryDirectory(prefix="mesa-trial-preview-") as directory:
        with Pilot(int(os.environ.get("STEMS_TRIAL_ENGINE_PORT", "18765")), key, directory) as server:
            server.serve_forever()
