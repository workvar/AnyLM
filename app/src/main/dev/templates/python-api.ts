import type { Template } from "./types";

const pythonApi: Template = {
  id: "python-api",
  name: "Python API",
  description: "FastAPI with tests",
  files: {
    "requirements.txt": `fastapi>=0.170
uvicorn>=0.58
httpx2>=2.18
pytest>=9.2
`,
    "app/__init__.py": "",
    "app/main.py": `from fastapi import FastAPI

from app.greet import greet

app = FastAPI(title="{{name}}")


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.get("/hello/{name}")
def hello(name: str) -> dict[str, str]:
    return {"message": greet(name)}
`,
    "app/greet.py": `def greet(name: str) -> str:
    return f"Hello, {name}!"
`,
    "tests/test_main.py": `from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_hello() -> None:
    response = client.get("/hello/Ada")
    assert response.status_code == 200
    assert response.json() == {"message": "Hello, Ada!"}
`,
    "pytest.ini": `[pytest]
pythonpath = .
`,
    ".gitignore": ".venv/\n__pycache__/\n.pytest_cache/\n.coverage\ncoverage.xml\n.env\n",
  },
};

export { pythonApi };
