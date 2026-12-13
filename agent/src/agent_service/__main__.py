import sys

import uvicorn
from pydantic import ValidationError

from .config import Settings
from .main import create_app


def main() -> None:
    try:
        settings = Settings()
    except ValidationError as error:
        for issue in error.errors():
            field = ".".join(str(p) for p in issue["loc"])
            print(f"agent: invalid setting {field}: {issue['msg']}", file=sys.stderr)
        raise SystemExit(2) from None
    uvicorn.run(create_app(settings), host=settings.host, port=settings.port)


if __name__ == "__main__":
    main()
