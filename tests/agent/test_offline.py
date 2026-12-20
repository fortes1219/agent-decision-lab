import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# Every outgoing connection raises before the agent is imported; the run must still finish.
SCRIPT = """
import socket, sqlite3, sys, tempfile
from pathlib import Path

def refuse(*args, **kwargs):
    raise OSError("network blocked in this test")

socket.socket.connect = refuse
socket.socket.connect_ex = refuse
socket.create_connection = refuse
socket.getaddrinfo = refuse

from langgraph.checkpoint.sqlite import SqliteSaver
from src.agent.deciders import RuleDecider
from src.agent.graph import build_graph, send
from src.agent.tools import FakeTools

with tempfile.TemporaryDirectory() as folder:
    connection = sqlite3.connect(Path(folder) / "agent.sqlite", check_same_thread=False)
    graph = build_graph(RuleDecider(), FakeTools(), SqliteSaver(connection), retry_interval=0)
    asked = send(graph, "t", "股價多少")
    answered = send(graph, "t", "台積電")
    connection.close()
assert asked.waiting and not answered.waiting, (asked, answered)
print(answered.text)
"""


def test_a_conversation_finishes_with_the_network_blocked():
    done = subprocess.run(
        [sys.executable, "-c", SCRIPT],
        cwd=ROOT,
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=120,
    )
    assert done.returncode == 0, done.stderr
    assert "台積電 股價：" in done.stdout
