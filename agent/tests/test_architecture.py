"""Hexagonal boundary: the domain and ports know no framework or adapter."""

import ast
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent / "src" / "agent_service"
FORBIDDEN = {
    "fastapi",
    "starlette",
    "uvicorn",
    "subprocess",
    "shutil",
    "sqlite3",
    "asyncio.subprocess",
    "agent_service.adapters",
}


def imported_modules(path: Path) -> set[str]:
    names: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.Import):
            names.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            if node.level:
                base = ".".join(path.relative_to(ROOT).parent.parts[: -node.level + 1 or None])
                module = f"agent_service.{base}.{module}".replace("..", ".").strip(".")
            names.add(module)
    return names


def violations(package: str) -> list[str]:
    found = []
    for path in sorted((ROOT / package).rglob("*.py")):
        for module in imported_modules(path):
            if any(module == bad or module.startswith(bad + ".") for bad in FORBIDDEN):
                found.append(f"{path.relative_to(ROOT)} imports {module}")
    return found


@pytest.mark.parametrize("package", ["domain", "ports", "application"])
def test_inner_layers_import_no_framework_or_adapter(package):
    assert violations(package) == []


def test_application_does_not_import_a_composition_root():
    for path in (ROOT / "application").rglob("*.py"):
        roots = {"agent_service.main", "agent_service.config"}
        assert not roots & imported_modules(path)


def test_domain_does_not_import_ports():
    for path in (ROOT / "domain").rglob("*.py"):
        assert not any(m.startswith("agent_service.ports") for m in imported_modules(path))
