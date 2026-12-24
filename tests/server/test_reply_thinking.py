"""Reasoning a model streams as <think>...</think> is neither shown nor spoken."""

from __future__ import annotations

import pytest

pytest.importorskip("fastapi")

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from ultron.server import ultron_brain as b  # noqa: E402


def drop(*items):
    return list(b._without_thinking(iter(items)))


def test_reasoning_is_dropped_even_when_tags_are_split():
    got = drop(
        "<thi", "nk>I should call startupapps", ". Yes.</th", "ink>Here", " they are."
    )
    assert "".join(got) == "Here they are."


def test_text_around_it_and_status_frames_stay():
    frame = {"type": "tool", "name": "look", "phase": "start"}
    got = drop("Sure. ", frame, "<think>hmm</think>", "Done <b>", "now</b>.")
    assert got[1] == frame
    assert "".join(x for x in got if isinstance(x, str)) == "Sure. Done <b>now</b>."


def test_unfinished_reasoning_is_never_spoken():
    assert drop("<think>still thinking when it stopped") == []


def test_the_reply_routes_drop_it(monkeypatch):
    monkeypatch.setattr(
        b, "reply_events", lambda conv, msgs: iter(["<think>plan", "</think>", "Hi."])
    )
    assert "".join(b.reply_stream("t", [])) == "Hi."
    app = FastAPI()
    app.include_router(b.ultron_router)
    client = TestClient(app, base_url="http://127.0.0.1")
    res = client.post(
        "/v1/ultron/reply/stream",
        json={"messages": [{"role": "user", "content": "hi"}]},
    )
    assert res.text.strip() == "Hi."


def test_text_before_the_tag_in_one_chunk_and_a_held_back_end():
    assert "".join(drop("Sure. <think>x</think>ok")) == "Sure. ok"
    assert "".join(drop("3 <", "4 is true <")) == "3 <4 is true <"
