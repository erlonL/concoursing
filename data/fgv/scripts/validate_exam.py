#!/usr/bin/env python3
"""Validate the structured exam JSON against the source PDF text."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from parse_exam import (  # noqa: E402
    build_document,
    extract_objective_layout,
    question_start_matches as layout_question_start_matches,
)


OPTION_RE = re.compile(r"^\s*\(([A-E])\)\s*(.*)$")
QUESTION_START_RE = re.compile(r"(?m)^\s*(\d{1,2})\s*$")
CODE_LINE_RE = re.compile(r"^\s*(\d{1,2})(?:\s(.*))?$")


def source_text(pdf_path: Path) -> str:
    return subprocess.run(
        ["pdftotext", "-enc", "UTF-8", "-nopgbrk", str(pdf_path), "-"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout


def assert_equal(actual, expected, message: str) -> None:
    if actual != expected:
        raise AssertionError(f"{message}: expected {expected!r}, got {actual!r}")


def question_start_matches(text: str) -> list[re.Match[str]]:
    matches: list[re.Match[str]] = []
    for match in QUESTION_START_RE.finditer(text):
        number = int(match.group(1))
        if not 1 <= number <= 70:
            continue
        remainder = text[match.end() :]
        previous_nonempty = next(
            (line.strip() for line in reversed(text[: match.start()].splitlines()) if line.strip()),
            "",
        )
        nonempty_after = [line.strip() for line in remainder.splitlines() if line.strip()]
        next_nonempty = nonempty_after[0] if nonempty_after else ""
        if next_nonempty.startswith(("∑", "𝑖", "𝑛", "(A)", "(B)", "(C)", "(D)", "(E)")):
            continue
        if number == 1 and (
            previous_nonempty in {"𝑛", "𝑖"}
            or next_nonempty.startswith("Erro =")
            or "∑" in " ".join(nonempty_after[:3])
        ):
            continue
        matches.append(match)
    return matches


def validate_question_starts(objective: str) -> list[int]:
    numbers = [int(match.group(1)) for match in layout_question_start_matches(objective)]
    assert_equal(len(numbers), 70, "source objective question-start count")
    assert_equal(sorted(numbers), list(range(1, 71)), "source objective question numbers")
    return numbers


def validate_questions(document: dict, objective: str) -> list[str]:
    errors: list[str] = []
    questions = document.get("questions")
    if not isinstance(questions, list):
        return ["questions is not a list"]
    assert_equal(len(questions), 70, "JSON objective question count")
    assert_equal(
        [question.get("number") for question in questions],
        list(range(1, 71)),
        "JSON objective question numbering",
    )

    for expected_number, question in enumerate(questions, start=1):
        prefix = f"Question {expected_number}"
        if question.get("number") != expected_number:
            errors.append(f"{prefix}: incorrect number")
        if not question.get("text", "").strip():
            errors.append(f"{prefix}: empty stem")
        alternatives = question.get("alternatives")
        if not isinstance(alternatives, dict):
            errors.append(f"{prefix}: alternatives is not an object")
            continue
        if list(alternatives) != list("ABCDE"):
            errors.append(f"{prefix}: alternatives are {list(alternatives)}")
        for label in "ABCDE":
            if not alternatives.get(label, "").strip():
                errors.append(f"{prefix}: alternative {label} is empty")
        combined = " ".join(
            [question.get("text", ""), *[alternatives.get(label, "") for label in "ABCDE"]]
        )
        for artifact in ("FGV Conhecimento", "Tipo 1 – Branca", "RASCUNHO"):
            if artifact in combined:
                errors.append(f"{prefix}: contains PDF artifact {artifact!r}")

    # Independently confirm every source block contains exactly five A-E markers.
    starts = layout_question_start_matches(objective)
    for index, match in enumerate(starts):
        number = int(match.group(1))
        if not 1 <= number <= 70:
            continue
        end = starts[index + 1].start() if index + 1 < len(starts) else len(objective)
        block = objective[match.end() : end]
        labels = [option.group(1) for option in map(OPTION_RE.match, block.splitlines()) if option]
        if labels != list("ABCDE"):
            errors.append(f"Source question {number}: alternative labels are {labels}")
    return errors


def validate_discursive(document: dict, raw_text: str) -> list[str]:
    errors: list[str] = []
    discursive = document.get("discursive_question", {})
    assert_equal(discursive.get("title"), "PROVA DISCURSIVA", "discursive title")
    assert_equal(discursive.get("score_points"), 20, "discursive score")
    assert_equal(discursive.get("maximum_lines"), 30, "discursive maximum lines")
    assert_equal(len(discursive.get("code", [])), 30, "discursive code line count")
    assert_equal(
        [line.get("line") for line in discursive.get("code", [])],
        list(range(1, 31)),
        "discursive code line numbers",
    )
    if "Pede-se:" not in discursive.get("instructions", ""):
        errors.append("Discursive question: missing Pede-se instructions")
    if "search_kwargs={\"k\": 15}" not in discursive.get("instructions", ""):
        errors.append("Discursive question: missing search_kwargs instruction context")
    discursive_start = raw_text.rindex("PROVA DISCURSIVA")
    source_discursive = raw_text[discursive_start : raw_text.index("RASCUNHO", discursive_start)]
    for required in ("Maria é analista de IA", "Valor: 20 pontos", "Máximo de 30 linhas"):
        if required not in source_discursive:
            errors.append(f"Source discursive text: missing {required!r}")
    return errors


def validate_bank(
    extraction: dict, bank_path: Path, key_path: Path, audit_path: Path,
    manifest_path: Path, pdf_path: Path, extraction_path: Path,
) -> list[str]:
    """Check the frozen bank, source identity, marks, audit, and every key join."""
    errors: list[str] = []
    bank = json.loads(bank_path.read_text(encoding="utf-8"))
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    revision = "tjrj-analista-ia-t1-2026-r1"
    if bank.get("revision") != revision or manifest.get("revision") != revision:
        errors.append("bank or manifest revision differs from frozen r1")
    questions = bank.get("questions", [])
    if not isinstance(questions, list) or len(questions) != 70:
        return [*errors, "curated bank must contain exactly 70 questions"]

    saved_keys = {}
    for line in key_path.read_text(encoding="utf-8").splitlines():
        match = re.fullmatch(r"(\d+)-([A-E*])", line)
        if not match:
            errors.append(f"invalid key line: {line!r}")
            continue
        number = int(match.group(1))
        if number in saved_keys:
            errors.append(f"duplicate key: {number}")
        saved_keys[number] = match.group(2)
    if set(saved_keys) != set(range(1, 71)):
        errors.append("saved key must map questions 1-70 exactly")

    def normalized(value: str) -> str:
        return " ".join(value.split())

    categories = {"portugues": 0, "legislacao-etica": 0, "especificos": 0}
    page_ranges = {
        3: range(1, 7), 4: range(7, 11), 5: range(11, 18),
        6: range(18, 22), 7: range(22, 25), 8: range(25, 31),
        9: range(31, 34), 10: range(34, 38), 11: range(38, 40),
        12: range(40, 43), 13: range(43, 46), 14: range(46, 48),
        15: range(48, 52), 16: range(52, 54), 17: range(54, 60),
        18: range(60, 64), 19: range(64, 69), 20: range(69, 71),
    }
    expected_pages = {n: page for page, numbers in page_ranges.items() for n in numbers}
    scored = 0
    mark_counts = {}
    for number, (source, question) in enumerate(zip(extraction["questions"], questions), 1):
        prefix = f"Bank question {number}"
        expected_id = f"tjrj-analista-ia-t1-2026-q{number:02d}"
        if question.get("number") != number or question.get("id") != expected_id:
            errors.append(f"{prefix}: unstable number or ID")
        if question.get("revision") != revision:
            errors.append(f"{prefix}: wrong revision")
        expected_category = (
            "portugues" if number <= 20 else
            "legislacao-etica" if number <= 30 else "especificos"
        )
        category = question.get("category")
        if category != expected_category:
            errors.append(f"{prefix}: wrong category")
        elif category in categories:
            categories[category] += 1
        page = question.get("page")
        if page != expected_pages[number]:
            errors.append(f"{prefix}: invalid PDF page")
        if normalized(question.get("stem", "")) != normalized(source["text"]):
            errors.append(f"{prefix}: stem differs from extraction")
        options = question.get("options", {})
        if not isinstance(options, dict) or list(options) != list("ABCDE"):
            errors.append(f"{prefix}: must contain options A-E in order")
            continue
        for label in "ABCDE":
            expected = source["alternatives"][label]
            if number == 51 and label == "C":
                expected = expected.replace("1/(1+𝑒 −𝑧)", "1/(1+e⁻ᶻ)")
            if normalized(options[label]) != normalized(expected):
                errors.append(f"{prefix}: option {label} differs from extraction")
        key = saved_keys.get(number)
        status = "annulled" if key == "*" else "scored"
        if question.get("keyStatus") != status or question.get("key") != (None if key == "*" else key):
            errors.append(f"{prefix}: key/status differs from saved definitive key")
        if status == "scored":
            scored += 1
        marks = question.get("marks", {})
        if not isinstance(marks, dict) or set(marks) - set("ABCDE") - {"stem"}:
            errors.append(f"{prefix}: invalid mark field")
            continue
        count = 0
        for field, spans in marks.items():
            value = question["stem"] if field == "stem" else options[field]
            end = 0
            if not isinstance(spans, list):
                errors.append(f"{prefix}: mark list invalid")
                continue
            for span in spans:
                start, stop, kind = span.get("start"), span.get("end"), span.get("kind")
                if (
                    not isinstance(start, int) or not isinstance(stop, int)
                    or not end <= start < stop <= len(value)
                    or kind not in {"underline", "italic"}
                ):
                    errors.append(f"{prefix}: invalid or overlapping {field} mark")
                    continue
                end = stop
                count += 1
        mark_counts[number] = count
        if 4 <= number <= 7 or 11 <= number <= 14 or number == 17:
            if not all(marks.get(label) for label in "ABCDE"):
                errors.append(f"{prefix}: missing PDF underlines on an option")
        for value in [question.get("stem", ""), *options.values()]:
            if "<script" in value.lower() or "javascript:" in value.lower():
                errors.append(f"{prefix}: executable content in text")

    if categories != {"portugues": 20, "legislacao-etica": 10, "especificos": 40}:
        errors.append(f"category totals invalid: {categories}")
    if scored != 69 or saved_keys.get(30) != "*":
        errors.append("expected 69 scored keys and annulled question 30")
    if manifest.get("questionCount") != 70 or manifest.get("scorableCount") != 69:
        errors.append("manifest counts differ from bank")
    if manifest.get("categoryCounts") != categories:
        errors.append("manifest category counts differ from bank")
    if manifest.get("annulledQuestions") != [30]:
        errors.append("manifest annulment differs from bank")

    def digest(path: Path) -> str:
        return hashlib.sha256(path.read_bytes()).hexdigest()

    sources = manifest.get("sources", {})
    for name, path in {
        "examPdf": pdf_path, "extraction": extraction_path,
        "savedKeyText": key_path,
        "savedKeyImage": key_path.with_suffix(".png"),
    }.items():
        if sources.get(name, {}).get("sha256") != digest(path):
            errors.append(f"manifest {name} hash differs from local source")
    if manifest.get("bankSha256") != digest(bank_path):
        errors.append("manifest bank hash differs from frozen bank")
    provenance = sources.get("fgvDefinitiveKey", {})
    if provenance.get("page") != 16 or provenance.get("annulmentLegend") != "* Questão anulada":
        errors.append("FGV definitive key provenance/annulment legend missing")

    audit = audit_path.read_text(encoding="utf-8")
    rows = re.findall(r"(?m)^\| (\d+) \| (\d+) \| 5 \| ([A-E]|annulled) \| reviewed \| (\d+) \|$", audit)
    if len(rows) != 70:
        errors.append("audit must contain 70 reviewed question rows")
    else:
        for number, page, key, count in rows:
            n = int(number)
            if not 1 <= n <= 70:
                errors.append("audit question outside range")
                continue
            q = questions[n - 1]
            if q["number"] != n or q["page"] != int(page) or key != (saved_keys[n] if n != 30 else "annulled") or int(count) != mark_counts.get(n):
                errors.append(f"audit row {n} differs from curated bank")
    return errors


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("json_file", type=Path)
    parser.add_argument("--bank", type=Path, default=Path("app/src/data/exam-r1.json"))
    parser.add_argument("--manifest", type=Path, default=Path("app/src/data/exam-r1.manifest.json"))
    parser.add_argument("--key", type=Path, default=Path("data/fgv/gabarito-fgv-inteligencia-artificial.txt"))
    parser.add_argument("--audit", type=Path, default=Path("data/fgv/audit.md"))
    args = parser.parse_args()

    document = json.loads(args.json_file.read_text(encoding="utf-8"))
    raw_text = source_text(args.pdf)
    objective = extract_objective_layout(args.pdf)
    validate_question_starts(objective)
    errors = validate_questions(document, objective)
    errors.extend(validate_discursive(document, raw_text))
    if document != build_document(args.pdf):
        errors.append("saved extraction differs from current PDF parser output")
    errors.extend(validate_bank(document, args.bank, args.key, args.audit, args.manifest, args.pdf, args.json_file))
    if errors:
        for error in errors:
            print(f"ERROR: {error}")
        raise SystemExit(1)

    print("Validated objective questions: 70/70")
    print("Validated alternatives: 350/350")
    print("Validated curated bank: 70 IDs, 69 scored keys, question 30 annulled, audit 70/70")
    print("Validated discursive question: code lines 1-30, score, and line limit")


if __name__ == "__main__":
    main()
