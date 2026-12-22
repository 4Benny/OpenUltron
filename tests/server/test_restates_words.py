"""A yes that restates the pending action: words in any script count whole (#146)."""

from __future__ import annotations

import pytest

pytest.importorskip("fastapi")

from ultron.server.ultron_brain import _restates  # noqa: E402

CLOSE = "I'm about to close CalculatorApp (1 process). Say yes to close it, or cancel."


@pytest.mark.parametrize(
    "said, asked",
    [
        ("ok नहीं", CLOSE),  # "ok, no" in Hindi: no a-z words left used to mean yes
        ("ok, não", "Should I click Não salvar?"),  # "não" split into n + o
        ("yes, nao", "Should I click Nao salvar?"),
        ("haan, mat karo", CLOSE),
        ("yes, don't", CLOSE),
        ("yes, close notepad", CLOSE),
    ],
)
def test_a_no_in_any_language_is_not_a_yes(said, asked):
    assert not _restates(said, asked)


@pytest.mark.parametrize(
    "said, asked",
    [
        ("Yes, close the calculator.", CLOSE),
        ("okay, close calculator", CLOSE),
        ("yes, click salvar", "Should I click Salvar?"),
        ("yes, click Café", "Should I click Café?"),  # accented words still match
    ],
)
def test_restating_the_action_is_still_a_yes(said, asked):
    assert _restates(said, asked)
