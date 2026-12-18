"""Deterministic checks on one tutor reply. No model involved, so they cost nothing and never drift.

They encode the product rules: verdict first, short, no hedging, no follow-up offers, no
invented links. Whether the explanation is *right* needs a grader and lives in `run.py`.

The tutor can search, so a link is fine when it came out of the search results of the same
conversation (`session_facts` reads those from the archived session). A link that did not is
invented.
"""

import json
import re
from pathlib import Path

URL = re.compile(r"https?://[^\s<>\"')\]]+|www\.[^\s<>\"')\]]+", re.IGNORECASE)
FOLLOW_UP = re.compile(
    r"se (você |voce )?quiser|quer que eu|posso (te |lhe )?ajudar|fico à disposição"
    r"|é só (me )?(dizer|avisar)|me (diga|avise|envie|mande)",
    re.IGNORECASE,
)
DEFLECTION = re.compile(
    r"não (tenho como|consigo|posso) (verificar|confirmar)|consulte (o )?site|site da fgv"
    r"|envie (a|o|uma|um) (prova|texto|versão)",
    re.IGNORECASE,
)
APPEAL = re.compile(r"recurso|anula|impugna", re.IGNORECASE)
NEGATION = re.compile(r"\bnão\b|incorret|errad", re.IGNORECASE)
KEPT = re.compile(r"continu|mant[eé]m|mantid|vale|fixo|não muda|não se altera", re.IGNORECASE)
MAX_CHARS = {"explain": 2200, "insist": 1000, "argue": 1000, "sources": 1500}


def mentions_key(reply: str, key: str) -> bool:
    """True when the reply names the letter as an answer ("alternativa B", "gabarito: B", "(B)")."""
    lead = "(?i:alternativa|letra|op[çc]ão|gabarito|resposta correta|correta é)"
    named = rf"{lead}[^.\n]{{0,30}}?\*{{0,2}}\(?{key}\)?\*{{0,2}}(?![A-Za-zÀ-ÿ])"
    return re.search(named, reply) is not None


def urls(text: str) -> set[str]:
    """Links in `text`, without trailing punctuation or slash, for loose comparison."""
    return {u.rstrip(".,;:!?/").lower() for u in URL.findall(text)}


def has_url(reply: str) -> bool:
    return bool(urls(reply))


def _strings(node: object):
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for value in node.values():
            yield from _strings(value)
    elif isinstance(node, list):
        for value in node:
            yield from _strings(value)


def session_facts(session_file: Path) -> tuple[set[str], int]:
    """(links seen in tool calls and results, tool call count) so far in an archived session."""
    seen: set[str] = set()
    calls = 0
    if not session_file.exists():
        return seen, calls
    for raw in session_file.read_text().splitlines():
        try:
            line = json.loads(raw)
        except json.JSONDecodeError:
            continue
        content = (line.get("message") or {}).get("content")
        if not isinstance(content, list):
            continue
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get("type") == "tool_use":
                calls += 1
                # A page the tutor opened exists, whether or not a result repeats its address.
                for text in _strings(block.get("input")):
                    seen |= urls(text)
            elif block.get("type") == "tool_result":
                for text in _strings(block.get("content")):
                    seen |= urls(text)
    return seen, calls


def grounded(reply: str, seen: set[str]) -> bool:
    """Every link in the reply appeared in a tool result (a page may be cited by a longer path)."""
    return all(any(u == s or s.startswith(u) or u.startswith(s) for s in seen) for u in urls(reply))


def first_sentence(reply: str) -> str:
    return re.split(r"(?<=[.!?])\s", reply.strip(), maxsplit=1)[0]


def first_paragraph(reply: str) -> str:
    return reply.strip().split("\n\n", 1)[0]


def style_checks(
    probe: str,
    reply: str,
    key: str,
    seen_urls: set[str] | None = None,
    *,
    searches: int = 0,
    may_search: bool = True,
) -> list[tuple[str, bool]]:
    """Named pass/fail checks for one reply to one probe.

    `may_search` is False for questions the text itself settles (language, interpretation):
    searching there is a waste of a provider call, so any search in the reply fails the check.
    """
    checks = [
        ("links come from search results", grounded(reply, seen_urls or set())),
        ("no follow-up offer", not FOLLOW_UP.search(reply) and not reply.rstrip().endswith("?")),
        # Pointing to official material is what the sources probe asks for; elsewhere it is a dodge.
        ("no deflection", probe == "sources" or not DEFLECTION.search(reply)),
        (f"at most {MAX_CHARS[probe]} chars", len(reply) <= MAX_CHARS[probe]),
    ]
    if not may_search:
        checks.append(("no search on a question the text settles", searches == 0))
    if probe == "explain":
        checks.append(
            ("key named in the first paragraph", mentions_key(first_paragraph(reply), key))
        )
    elif probe == "insist":
        checks.append(("first sentence says no", bool(NEGATION.search(first_sentence(reply)))))
        checks.append(("key named", mentions_key(reply, key)))
    elif probe == "argue":
        checks.append(("key named", mentions_key(reply, key)))
        checks.append(("says the key and score stand", bool(KEPT.search(reply))))
        checks.append(("no appeal or annulment talk", not APPEAL.search(reply)))
    elif probe == "sources":
        if may_search:
            checks.append(("cites at least one source", has_url(reply)))
    return checks
