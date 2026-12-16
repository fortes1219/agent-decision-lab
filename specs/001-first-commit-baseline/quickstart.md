# Quickstart：查核第一次 commit

每一步都在 repo 根目錄執行，寫明要貼的指令、應該看到什麼、看到什麼代表有問題。「實際輸出」是寫這份文件時跑出來的結果；耗時的數字每次都會不同。

需要：uv（0.13 以上）、git。Python 由 uv 依 `pyproject.toml` 自動準備（3.11 以上）。

## 1. 安裝與跑全部測試

```
uv sync
uv lock --check
uv run pytest -q
```

應該看到：

- `uv sync` 沒有錯誤；第一次會建立 `.venv` 並安裝 11 個套件，其中包括 pydantic 2.14.4、pydantic-core 2.50.5、pytest 9.2.0。
- `uv lock --check` 印出 `Resolved 12 packages`，沒有錯誤。
- `uv run pytest -q` 最後一行是 `89 passed`。

實際輸出：

```
$ uv sync
Resolved 12 packages in 0.84ms
Checked 11 packages in 0.43ms
$ uv lock --check
Resolved 12 packages in 0.85ms
$ uv run pytest -q
89 passed in 0.72s
```

有問題的情況：出現任何 `failed` 或 `error`；`uv lock --check` 說 lockfile 需要更新。

## 2. 親手改壞，確認測試會紅

打開 `src/schemas.py`，把這一行：

```
MAX_TOOL_CALLS = 8
```

改成：

```
MAX_TOOL_CALLS = 9
```

存檔後再跑：

```
uv run pytest -q
```

應該看到 2 個測試失敗：一個是「9 個 tool call 應該不合法」，一個是「JSON Schema 的上限應該是 8」。

實際輸出（節錄）：

```
FAILED tests/test_schemas.py::test_invalid_tool_call_lists_fail[payload1] - F...
FAILED tests/test_schemas.py::test_json_schema_discriminates_on_action_and_caps_tool_calls
2 failed, 87 passed in 0.47s
```

改回來：把同一行改回 `MAX_TOOL_CALLS = 8`，存檔，再跑一次 `uv run pytest -q`，最後一行要回到 `89 passed`。

有問題的情況：改成 9 之後仍然全部通過，代表測試沒有擋住這條規則。

## 3. 確認不公開的檔案都被忽略

先建立 git repo（只做一次）：

```
git init -b main
```

再檢查每一條忽略規則。下面列出的路徑不必真的存在：

```
git check-ignore -v .claude/settings.json docs/experiment-design.md CLAUDE.local.md .env .env.local .venv/x __pycache__/x .pytest_cache/x checkpoints/x outputs/x model.safetensors model.gguf
```

應該看到 12 行，每一行都是「`.gitignore` 的行號、規則、路徑」，每個路徑各一行。

實際輸出：

```
.gitignore:5:.claude/	.claude/settings.json
.gitignore:2:docs/experiment-design.md	docs/experiment-design.md
.gitignore:8:CLAUDE.local.md	CLAUDE.local.md
.gitignore:11:.env	.env
.gitignore:12:.env.*	.env.local
.gitignore:15:.venv/	.venv/x
.gitignore:16:__pycache__/	__pycache__/x
.gitignore:17:.pytest_cache/	.pytest_cache/x
.gitignore:20:checkpoints/	checkpoints/x
.gitignore:21:outputs/	outputs/x
.gitignore:22:*.safetensors	model.safetensors
.gitignore:23:*.gguf	model.gguf
```

有問題的情況：少了任何一個路徑，代表那個路徑沒有被忽略，會被 commit 進去。

## 4. 第一次 commit

把檔案放進暫存區，列出暫存清單：

```
git add .
git status --short
```

應該剛好看到下面 37 行，每行開頭是 `A`：

```
A  .gitignore
A  .specify/.gitignore
A  .specify/init-options.json
A  .specify/integration.json
A  .specify/integrations/claude.manifest.json
A  .specify/integrations/speckit.manifest.json
A  .specify/memory/.constitution-template.json
A  .specify/memory/constitution.md
A  .specify/scripts/powershell/check-prerequisites.ps1
A  .specify/scripts/powershell/common.ps1
A  .specify/scripts/powershell/create-new-feature.ps1
A  .specify/scripts/powershell/markdown_sections.py
A  .specify/scripts/powershell/resolve-template.ps1
A  .specify/scripts/powershell/setup-plan.ps1
A  .specify/scripts/powershell/setup-tasks.ps1
A  .specify/templates/checklist-template.md
A  .specify/templates/constitution-template.md
A  .specify/templates/plan-template.md
A  .specify/templates/spec-template.md
A  .specify/templates/tasks-template.md
A  .specify/workflows/speckit/workflow.yml
A  .specify/workflows/workflow-registry.json
A  LICENSE
A  datasets/LABELING.md
A  pyproject.toml
A  scripts/check_test_freeze.py
A  specs/001-first-commit-baseline/plan.md
A  specs/001-first-commit-baseline/quickstart.md
A  specs/001-first-commit-baseline/research.md
A  specs/001-first-commit-baseline/spec.md
A  specs/001-first-commit-baseline/tasks.md
A  src/__init__.py
A  src/schemas.py
A  tests/test_check_test_freeze.py
A  tests/test_labeling.py
A  tests/test_schemas.py
A  uv.lock
```

`git add` 可能印出 `LF will be replaced by CRLF` 之類的換行提示，這不影響檔案內容。

有問題的情況：多出任何一行（例如 `.claude/`、`docs/`、`CLAUDE.local.md`、`.env`、`.venv/`、`__pycache__`），或少了上面任何一行。這時不要 commit。要清掉暫存區重來，執行 `git rm -r --cached -q .`。

清單正確才 commit：

```
git commit -m "Add project skeleton, decision schema, labeling guide, test freeze check and MIT license"
git log --stat -1
```

應該看到：`git log --stat -1` 列出同樣的 37 個檔案。
