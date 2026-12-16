# agent-decision-lab 憲章

agent-decision-lab 是一個公開的 LLM post-training 與 agent 評測實驗。

## 核心原則

### I. Ecosystem Precedent First

每一項功能需求都必須由一個可安裝、且已有其他開源專案依賴的套件來滿足。本專案的程式負責呼叫套件、把它接到其他部分；不改寫其他專案的內部實作，照著別人的程式碼逐行寫也不算先例。

寫任何程式之前，該 feature 的 `research.md` 必須有一張 `## Packages` 表，每項需求一列，欄位如下：

| Need | Package | Version | License | Size | Dependency declared in | Called in |
|---|---|---|---|---|---|---|

最後兩欄引用一個依賴並呼叫該套件的專案，格式為 `owner/repo@commit:path:line`。不使用 GPL 與 AGPL 授權的套件。沒有套件能滿足需求、或還沒查完時，該列寫 `none`，工作停下來向維護者回報，不自己手寫。表格缺少、不完整、引用沒有 commit 與行號、授權是 GPL 或 AGPL、或有 `none` 列時，repo 的 guard hook 會拒絕修改程式。

每個套件版本與執行環境版本（Python）都不得帶有尚未修補的已知安全公告。選定版本前先查 OSV 資料庫（彙整 GitHub 與 PyPI 的公告），結果連同日期記在該 feature 的 `research.md` 的 `## Advisories` 底下。執行環境維持在仍有安全更新的版本線，並使用該版本線最新的安全版本。每次交付前，再對 `uv.lock` 做一次 OSV 檢查。帶有未修補公告的版本不使用；沒有已修補的版本時，工作停下來向維護者回報。

理由：別人依賴的套件已經被他們的使用者測過；手寫的複製品沒有，而且還帶著原專案的授權。帶有已知缺陷的版本也被測過，結果是不合格。

## 開發流程

- 工作照 Spec Kit 進行：specify、clarify、plan、tasks、analyze、implement、converge。一個 feature 的 `spec.md`、`plan.md`、`tasks.md` 都存在，spec 與 plan 裡沒有 `[NEEDS CLARIFICATION]` 標記，而且 `research.md` 有原則 I 的完整 `## Packages` 表之後，才能修改程式。
- `.specify/` 與 `specs/` 本身隨時可以修改。test 資料集的檔案（`datasets/test.jsonl`、`datasets/test.sha256`、`datasets/generation/test/`）不受上一條限制，由資料隔離的規則管理。
- 維護者在一個 feature 的 spec 與 plan 階段核准一次，之後照任務清單做到完。途中遇到的衝突與模糊之處，決定後連同理由記錄下來，事後再審，不中斷工作，但不得超出下一條的範圍。
- 工作範圍以維護者核准的任務清單為準：
  1. 每一項任務先寫一句它對產品目的有什麼用；寫不出來就不列。
  2. 不自行增加任務。途中想到的優化或延伸調查，在 `tasks.md` 的「之後再說」記一行，不動手。
  3. 驗收通過就算完成，不再加碼。同一項試兩次仍未通過，記下卡點，改做清單上不受影響的下一項；沒有就停。
  4. 清單做完就停，等維護者指示，不自行開始下一件。維護者不在時也一樣。

## 治理

本憲章優先於計畫與任務清單。計畫若偏離某條原則，要嘛修改計畫，要嘛在 Complexity Tracking 記下偏離與理由。修訂由維護者進行，版本採語意化：移除或重新定義原則是 major，新增原則或章節是 minor，文字釐清是 patch。每份計畫的 Constitution Check 與每次審查都要確認符合本憲章。

**Version**: 1.1.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-17
