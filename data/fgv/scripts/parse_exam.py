#!/usr/bin/env python3
"""Extract the FGV exam PDF into a structured JSON document.

The source PDF uses two text columns.  ``pdftotext`` therefore emits some
questions out of numeric order (for example 21, 22, 23, 24, 25, 26, 29,
30, 27, 28).  This parser identifies each numbered question block first and
sorts the completed records afterwards.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path
from typing import Iterable


QUESTION_START_RE = re.compile(r"(?m)^\s*(\d{1,2})\s*$")
OPTION_RE = re.compile(r"^\s*\(([A-E])\)\s*(.*)$")
CODE_LINE_RE = re.compile(r"^\s*(\d{1,2})(?:\s(.*))?$")

OBJECTIVE_SECTION = "Conhecimentos Gerais"
OBJECTIVE_SPECIFIC_SECTION = "Conhecimentos Específicos"
PORTUGUESE_CATEGORY = "Língua Portuguesa"
GENERAL_CATEGORY = (
    "Legislação Especial, Noções dos Direitos das Pessoas com Deficiência "
    "e Ética no Serviço Público"
)

PAGE_ARTIFACT_RE = re.compile(
    r"^(?:"
    r"Tribunal de Justiça do Estado do Rio de Janeiro|"
    r"FGV Conhecimento|"
    r"Analista Jud - Tecnologia da Informação - Analista de Inteligência Artificial|"
    r"|"
    r"Tipo 1\s*[–-]\s*Branca(?:\s*[–-]\s*Página\s*\d+)?|"
    r"CONHECIMENTOS GERAIS|"
    r"Língua Portuguesa|"
    r"CONHECIMENTOS ESPECÍFICOS"
    r")$"
)


def extract_pdf_text(pdf_path: Path) -> str:
    result = subprocess.run(
        ["pdftotext", "-enc", "UTF-8", "-nopgbrk", str(pdf_path), "-"],
        check=True,
        capture_output=True,
        text=True,
    )
    return result.stdout


def extract_objective_layout(pdf_path: Path) -> str:
    """Rebuild objective text in column order, page by page.

    A normal extraction places both column headers before the first column's
    body.  Splitting the fixed-width layout at the column gutter keeps each
    question's body with its own number before the blocks are parsed.
    """

    pages: list[str] = []
    for page in range(3, 21):
        result = subprocess.run(
            [
                "pdftotext",
                "-layout",
                "-f",
                str(page),
                "-l",
                str(page),
                "-enc",
                "UTF-8",
                str(pdf_path),
                "-",
            ],
            check=True,
            capture_output=True,
            text=True,
        )
        left: list[str] = []
        right: list[str] = []
        for raw_line in result.stdout.splitlines():
            left_line = raw_line[:80].rstrip()
            right_line = raw_line[80:].strip()
            if left_line:
                left.append(left_line)
            if right_line:
                right.append(right_line)
        pages.append("\n".join(left + [""] + right))

    return "\n".join(
        ["CONHECIMENTOS GERAIS", "Língua Portuguesa", *pages]
    )


def extract_discursive_layout(pdf_path: Path) -> str:
    result = subprocess.run(
        [
            "pdftotext",
            "-layout",
            "-f",
            "21",
            "-l",
            "21",
            "-enc",
            "UTF-8",
            str(pdf_path),
            "-",
        ],
        check=True,
        capture_output=True,
        text=True,
    )
    return result.stdout


def clean_lines(text: str) -> list[str]:
    """Remove PDF headers/footers while keeping meaningful blank lines."""

    cleaned: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if (
            PAGE_ARTIFACT_RE.match(line)
            or line.startswith("FGV Conhecimento")
            or line.startswith("Analista Jud - Tecnologia da Informação")
            or line.startswith("Tipo 1 – Branca")
            or line.startswith("Tipo 1 - Branca")
            or line.startswith("")
            or "Analista Jud - Tecnologia da Informação" in line
            or "Tipo 1 – Branca – Página" in line
            or "Tipo 1 - Branca - Página" in line
        ):
            continue
        cleaned.append(line)
    return cleaned


def question_start_matches(text: str) -> list[re.Match[str]]:
    """Return numbered-question lines, excluding standalone math numerators."""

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
        # pdftotext emits the numerator in q48's MAE formula and the
        # numerator in q51's sigmoid formula as standalone "1" lines.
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


def fold_lines(lines: Iterable[str]) -> str:
    """Join PDF line wraps without destroying list-like paragraphs."""

    paragraphs: list[str] = []
    current: list[str] = []

    def flush() -> None:
        if current:
            paragraphs.append(" ".join(current))
            current.clear()

    for raw_line in lines:
        line = re.sub(r"\s+", " ", raw_line.strip())
        if not line:
            flush()
            continue

        # These are genuine list entries in the question stem rather than
        # continuation lines.  Keep them as separate paragraphs in JSON.
        starts_list_item = bool(
            re.match(r"^(?:•|\u2022|[-–])\s+", line)
            or re.match(r"^\(?\d+\)?[.)]\s+", line)
            or re.match(r"^[IVX]+\.\s+", line)
            or re.match(r"^\([a-z]\)\s+", line)
        )
        if starts_list_item and current:
            flush()
        current.append(line)

    flush()
    return "\n".join(paragraphs)


def locate_question_blocks(objective_text: str) -> dict[int, str]:
    starts = [
        (int(match.group(1)), match.start(), match.end())
        for match in question_start_matches(objective_text)
    ]
    if len(starts) != 70:
        numbers = [number for number, _, _ in starts]
        raise ValueError(
            f"Expected 70 objective question starts, found {len(starts)}: {numbers}"
        )

    blocks: dict[int, str] = {}
    for index, (number, _, end) in enumerate(starts):
        next_start = starts[index + 1][1] if index + 1 < len(starts) else len(objective_text)
        if number in blocks:
            raise ValueError(f"Duplicate objective question start: {number}")
        blocks[number] = objective_text[end:next_start]
    return blocks


def category_for_question(number: int) -> tuple[str, str]:
    if 1 <= number <= 20:
        return OBJECTIVE_SECTION, PORTUGUESE_CATEGORY
    if 21 <= number <= 30:
        return OBJECTIVE_SECTION, GENERAL_CATEGORY
    if 31 <= number <= 70:
        # The PDF prints no narrower subheading within this block.
        return OBJECTIVE_SPECIFIC_SECTION, OBJECTIVE_SPECIFIC_SECTION
    raise ValueError(f"Unsupported question number: {number}")


def parse_question(number: int, block: str) -> dict:
    lines = clean_lines(block)
    option_indexes: list[tuple[int, str, str]] = []
    for index, line in enumerate(lines):
        match = OPTION_RE.match(line)
        if match:
            option_indexes.append((index, match.group(1), match.group(2)))

    if len(option_indexes) != 5:
        raise ValueError(
            f"Question {number}: expected 5 alternatives, found {len(option_indexes)}"
        )
    labels = [label for _, label, _ in option_indexes]
    if labels != list("ABCDE"):
        raise ValueError(f"Question {number}: unexpected alternative labels {labels}")

    section, category = category_for_question(number)
    stem = fold_lines(lines[: option_indexes[0][0]])
    if number == 48 and "ou:" in stem and "obtendo Erro =" in stem:
        prefix, remainder = stem.split("ou:", 1)
        _, suffix = remainder.split("obtendo Erro =", 1)
        stem = (
            f"{prefix}ou:\nErro = (1/n) Σᵢ₌₁ⁿ |yᵢ − ŷᵢ|\n"
            f"obtendo Erro ={suffix}"
        )
    alternatives: dict[str, str] = {}
    for position, (start_index, label, first_line) in enumerate(option_indexes):
        end_index = (
            option_indexes[position + 1][0]
            if position + 1 < len(option_indexes)
            else len(lines)
        )
        alternative_lines = [first_line, *lines[start_index + 1 : end_index]]
        alternatives[label] = fold_lines(alternative_lines)

    # The PDF's mathematical fraction in q51 is positioned vertically.  In
    # the extracted text the numerator is emitted after option B and the
    # denominator after option C, so restore the formula to the alternative
    # where it is printed.
    if number == 51:
        alternatives["B"] = re.sub(r"\s+1$", "", alternatives["B"])
        alternatives["C"] = (
            "função sigmoide logística, dada por 𝑓(𝑧) = 1/(1+𝑒 −𝑧);"
        )

    return {
        "number": number,
        "type": "multiple_choice",
        "section": section,
        "category": category,
        "text": stem,
        "alternatives": alternatives,
    }


def parse_discursive(raw_text: str) -> dict:
    marker = "PROVA DISCURSIVA"
    start = raw_text.rindex(marker) + len(marker)
    end = raw_text.index("RASCUNHO", start)
    lines = clean_lines(raw_text[start:end])

    code_start = next(
        index for index, line in enumerate(lines) if line.startswith("1 from ")
    )
    code_end = next(
        index for index in range(code_start, len(lines))
        if lines[index].startswith("Durante os testes,")
    )
    code_lines: list[dict[str, object]] = []
    for line in lines[code_start:code_end]:
        if not line:
            continue
        match = CODE_LINE_RE.match(line)
        if not match:
            raise ValueError(f"Unexpected discursive code line: {line!r}")
        code_lines.append(
            {
                "line": int(match.group(1)),
                "code": match.group(2) or "",
            }
        )

    scenario = fold_lines(lines[:code_start])
    after_code_lines: list[str] = []
    for line in lines[code_end:]:
        after_code_lines.append(line)
        if line == "Máximo de 30 linhas.":
            break
    after_code = fold_lines(after_code_lines)
    return {
        "title": marker,
        "section": "Prova Discursiva",
        "scenario": scenario,
        "code_language": "Python",
        "code_framework": "LangChain",
        "code": code_lines,
        "instructions": after_code,
        "score_points": 20,
        "maximum_lines": 30,
    }


def build_document(pdf_path: Path) -> dict:
    raw_text = extract_pdf_text(pdf_path)
    objective_text = extract_objective_layout(pdf_path)
    blocks = locate_question_blocks(objective_text)
    questions = [parse_question(number, blocks[number]) for number in sorted(blocks)]

    return {
        "source": {
            "file": pdf_path.name,
            "format": "PDF",
            "extraction_tool": "pdftotext",
        },
        "concourse": {
            "organizer": "FGV Conhecimento",
            "institution": "Tribunal de Justiça do Estado do Rio de Janeiro",
            "position": "Analista Judiciário - Tecnologia da Informação - Analista de Inteligência Artificial",
            "exam_title": "Prova Objetiva e Prova Discursiva - Nível Superior",
            "type": "1",
            "color": "Branca",
            "session": "Tarde",
            "duration_hours": 5,
            "objective_question_count": 70,
            "discursive_question_count": 1,
        },
        "sections": [
            {
                "name": OBJECTIVE_SECTION,
                "categories": [
                    {
                        "name": PORTUGUESE_CATEGORY,
                        "question_numbers": list(range(1, 21)),
                    },
                    {
                        "name": GENERAL_CATEGORY,
                        "question_numbers": list(range(21, 31)),
                    },
                ],
            },
            {
                "name": OBJECTIVE_SPECIFIC_SECTION,
                "categories": [
                    {
                        "name": OBJECTIVE_SPECIFIC_SECTION,
                        "question_numbers": list(range(31, 71)),
                        "note": "No narrower printed subheading appears in the PDF.",
                    }
                ],
            },
            {
                "name": "Prova Discursiva",
                "categories": [
                    {
                        "name": "Questão discursiva",
                        "question_numbers": [],
                    }
                ],
            },
        ],
        "questions": questions,
        "discursive_question": parse_discursive(extract_discursive_layout(pdf_path)),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    document = build_document(args.pdf)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(document, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {args.output} with {len(document['questions'])} objective questions")


if __name__ == "__main__":
    main()
