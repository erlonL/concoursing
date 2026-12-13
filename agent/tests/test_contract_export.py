import importlib.util
from pathlib import Path

SCRIPT = Path(__file__).parent.parent / "scripts" / "export_contract.py"


def load():
    spec = importlib.util.spec_from_file_location("export_contract", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_committed_contract_is_up_to_date():
    module = load()
    assert module.TARGET.read_text() == module.render(), (
        "contract/openapi.json is stale; run: uv run python scripts/export_contract.py"
    )
