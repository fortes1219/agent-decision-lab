"""Talk to the agent in the terminal. Conversations are kept in SQLite, one per --thread.

    uv run python -m src.agent.cli --thread demo
    uv run python -m src.agent.cli --thread demo --model --adapter results/train-s17/adapter

Without --model, a keyword demo decides instead of the model. Tools return made-up data.
An empty line or end of input quits; run again with the same --thread to carry on.
"""

import argparse
import sqlite3
from pathlib import Path

from langgraph.checkpoint.sqlite import SqliteSaver

from src.agent.deciders import ModelDecider, RuleDecider
from src.agent.graph import build_graph, send
from src.agent.tools import FakeTools

DEFAULT_DB = Path("results/agent.sqlite")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--thread", default="demo")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--model", action="store_true", help="decide with the model in src.infer (needs a GPU)")
    parser.add_argument("--config", type=Path, default=Path("configs/lora-0.5b.yaml"))
    parser.add_argument("--adapter", type=Path)
    args = parser.parse_args(argv)

    decider = ModelDecider(args.config, args.adapter) if args.model else RuleDecider()
    print("決策：模型" if args.model else "決策：關鍵字規則示範（不是模型）")
    args.db.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(args.db, check_same_thread=False) as connection:
        graph = build_graph(decider, FakeTools(), SqliteSaver(connection))
        while line := read_line():
            answer = send(graph, args.thread, line)
            print(f"（{' → '.join(answer.steps)}）")
            print(answer.text)
    connection.close()


def read_line() -> str:
    try:
        return input("> ").strip()
    except EOFError:
        return ""


if __name__ == "__main__":
    main()
