# Quickstart：查核資料、評測程式與 Colab notebook

第 1～3 節在本機的 repo 根目錄執行，不需要 GPU，也不會安裝 torch。第 4 節在 Colab 上執行。「實際輸出」是寫這份文件時跑出來的結果，耗時每次都會不同。

需要：uv（0.13 以上）、git。

## 1. 安裝與跑全部測試

```
uv sync
uv lock --check
uv run pytest -q
uv run python -c "import importlib.util as u; print(u.find_spec('torch'))"
```

應該看到：

- `uv lock --check` 印出 `Resolved 143 packages`，沒有錯誤。
- `uv run pytest -q` 最後一行是 `184 passed, 3 skipped`。被跳過的 3 個是 `tests/gpu/` 的兩個檔案（需要 torch 與 CUDA GPU），以及 `tests/test_deepeval_metrics.py`（需要 deepeval）。
- 最後一行印出 `None`：本機的環境沒有安裝 torch。torch、transformers、trl、peft、datasets、outlines、deepeval 都在 `train` 這個 optional 群組裡，只有 Colab 會安裝。

實際輸出：

```
$ uv sync
Resolved 143 packages in 0.99ms
Checked 12 packages in 0.54ms
$ uv lock --check
Resolved 143 packages in 1ms
$ uv run pytest -q
184 passed, 3 skipped in 0.96s
$ uv run python -c "import importlib.util as u; print(u.find_spec('torch'))"
None
```

有問題的情況：出現任何 `failed` 或 `error`；被跳過的不是上面那 3 個；最後一行印出的不是 `None`。

## 2. 重新產生 train 與 validation，確認逐位元組相同

```
uv run python -m src.build_dataset
git status --short datasets/train.jsonl datasets/validation.jsonl
```

應該看到：`git status` 沒有任何輸出，代表重新產生的兩個檔和 repo 裡的完全相同。也可以比對 SHA-256：

```
train.jsonl       9cccfc64d4c8c3cfadb123e570cbdd759b572ba5e186c231326353a7de53db8e
validation.jsonl  40602301e6a62990801bd31be0f50345ecafe7850c8e07ee3b296c807072a75d
```

有問題的情況：`git status` 列出這兩個檔，代表模板、公司清單或產生程式和 repo 裡的資料對不上。`.gitattributes` 讓 JSONL 在任何平台都以 LF 換行；如果 clone 之後雜湊不同，先檢查 git 有沒有把換行改成 CRLF。

## 3. 親手改壞，確認測試會紅

打開 `src/split.py`，把 `read_split` 裡這一行：

```
        verify_hash(name, directory)
```

改成：

```
        pass  # verify_hash(name, directory)
```

存檔後再跑 `uv run pytest -q`，應該看到 3 個測試失敗，都是「test 的雜湊不符或沒有雜湊檔時必須中止」：

```
FAILED tests/test_evaluate.py::test_test_split_needs_matching_hash
FAILED tests/test_split.py::test_refuses_test_when_hash_differs
FAILED tests/test_split.py::test_refuses_test_without_hash_file
3 failed, 181 passed, 3 skipped in 1.05s
```

改回原本那一行，再跑一次，最後一行要回到 `184 passed, 3 skipped`。

有問題的情況：拿掉雜湊比對後仍然全部通過，代表測試沒有擋住「test 只能在雜湊相符時讀取」這條規則。

## 4. 在 Colab 執行

依序做：

1. 把這個分支 push 到 GitHub。notebook 會 clone `dev/rc-0.1.0` 分支；分支合併到 master 之後，要把 notebook 設定格裡的 `BRANCH` 改成 `"master"`。
2. 打開 notebook：`https://colab.research.google.com/github/<GitHub 帳號>/agent-decision-lab/blob/dev/rc-0.1.0/notebooks/train.ipynb`。
3. Runtime > Change runtime type，選 T4 GPU。
4. repo 是私有的話：在 Colab 左側的鑰匙圖示新增一個名為 `GITHUB_TOKEN` 的 secret，內容是有這個 repo 讀取權限的 GitHub token，並把設定格的 `PRIVATE_REPO` 改成 `True`。token 不會印出來，clone 之後也會從 remote 網址移除。公開的 repo 不需要這一步。
5. 決定要不要掛 Google Drive：不掛的話，結果放在 Colab 機器上，runtime 被回收就會消失；要在斷線後接續，就取消設定格裡 Drive 那三行的註解。掛了 Drive 之後，重新執行整份 notebook，已完成的訓練與推論會跳過，未完成的訓練會從最後一個 checkpoint 接續。
6. Runtime > Run all。任何一個指令失敗都會拋出錯誤並停在那一格，後面的步驟不會執行。

每一格應該看到：

| 步驟 | 應該看到 |
| --- | --- |
| clone | 印出這個分支最新的 commit |
| 安裝 | 從 `uv.lock` 匯出的 142 列中，排除 torch、triton、cuda-* 與 nvidia-* 開頭的 20 列，改用 Colab 自帶的版本；其餘 122 列依平台條件安裝，沒有錯誤 |
| 測試 | 全部通過，沒有 skipped；`test_constrained_output` 會印出 valid、duplicate、truncated 各幾筆 |
| 快速試跑 | 訓練 30 步，在 validation 上推論並印出 7 個指標；train 會先印出 `max_length` 與被截斷的筆數 |
| E1 訓練 | 3 個 seed，每個 189 步（500 筆、等效 batch 8、3 個 epoch）；`train-s<seed>/env.json` 記錄最佳 checkpoint 與它的 validation loss |
| E1 推論 | 8 個 run：`e1-a`、`e1-b`、`e1-c-s<seed>`、`e1-d-s<seed>` |
| 評分與報表 | 8 個 `metrics.json`；`e1/report.md` 有四格表與 5 組配對 bootstrap |

在 T4 上的時間（估計，未實測）：設定加測試約 10 分鐘，快速試跑約 10 分鐘，訓練每個 seed 15～25 分鐘，推論 8 個 run 共 30～60 分鐘，總計約 2～3 小時。

## 本機沒有驗證過的項目

下面這些只能在 Colab 的 GPU 上驗證，寫這份文件時還沒有實際跑過：

- `tests/gpu/` 的全部內容：label 遮罩只涵蓋 completion 與結尾 token；推論送進模型的 prompt 和訓練時相同；LoRA 的可訓練參數是 float32；CD 關和開兩條路都用 greedy、沒有 repetition penalty，輸出和直接呼叫 `model.generate` 相同；同一個輸入跑兩次結果相同；constrained decoding 的輸出符合 schema。
- `src/train.py` 與 `src/infer.py` 的實際執行：訓練、存下 validation loss 最低的 adapter、中斷後接續、推論與 peak VRAM 紀錄。
- Outlines 1.3.3 和 transformers 5.27.1 搭配使用是否相容。
- Colab 自帶的 torch 能否搭配 `uv.lock` 裡的 transformers、accelerate、peft。這幾個套件宣告的 torch 下限是 2.6。
- 上面列的時間。
- `tests/test_deepeval_metrics.py` 在本機的預設環境會跳過；寫這份文件時另外用 `uv run --with deepeval==2.9.3 pytest tests/test_deepeval_metrics.py` 跑過，23 個都通過。
