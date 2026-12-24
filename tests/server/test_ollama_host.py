"""An OLLAMA_HOST like "0.0.0.0" or "host:port" still gives a URL to call (#221)."""

import os
import subprocess
import sys

import pytest

from ultron.server import cloud_router


@pytest.mark.parametrize(
    ("value", "url"),
    [
        ("0.0.0.0", "http://localhost:11434"),
        ("0.0.0.0:11500", "http://localhost:11500"),
        ("http://192.168.1.20:11434/", "http://192.168.1.20:11434"),
    ],
)
def test_the_cloud_router_calls_a_full_url(monkeypatch, value, url):
    monkeypatch.setenv("OLLAMA_HOST", value)
    assert cloud_router._ollama_host() == url


def test_the_brain_and_its_tools_call_a_full_url():
    # LOCAL_URL is read at import: check it in a fresh interpreter, not by reloading.
    code = (
        "from ultron.server import assistant_tools, ultron_brain;"
        "print(ultron_brain.LOCAL_URL, assistant_tools.LOCAL_URL)"
    )
    env = {**os.environ, "OLLAMA_HOST": "0.0.0.0"}
    out = subprocess.run(
        [sys.executable, "-c", code],
        env=env,
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert out.stdout.split() == ["http://localhost:11434", "http://localhost:11434"]
