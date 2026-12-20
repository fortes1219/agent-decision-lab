"""Decision agent built on LangGraph: decide, run each tool call, ask back, respond.

LangSmith tracing is switched off here, before any LangGraph module is imported, so a tracing
variable left in the shell cannot send conversations to an outside service.
"""

import os

for _name in ("LANGSMITH_TRACING_V2", "LANGSMITH_TRACING", "LANGCHAIN_TRACING_V2", "LANGCHAIN_TRACING"):
    os.environ[_name] = "false"
