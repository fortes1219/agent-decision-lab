# 標註指南

train、validation、test 的每一筆 `completion` 都依這份指南標註。每個例子都是一個完整、可通過 `src/schemas.py` 驗證的決策 JSON；`tests/test_labeling.py` 會逐一驗證。

## 輸出格式

頂層一律是 `{"tool_calls": [...]}`，裝 1～8 個 tool call，不能有完全相同的兩個。每個 tool call 是下列四種 action 之一：

| action | 什麼時候用 | 參數 |
| --- | --- | --- |
| `market_data` | 要一家公司的市場數字：股價、成交量、漲跌 | `company`、`field`（`price` / `volume` / `change`） |
| `retrieve` | 要文件：財報、新聞、研究報告 | `doc_type`（`financial_report` / `news` / `research`）、`company`（可為 `null`） |
| `clarify` | 是查詢，但少了回答所需的資訊 | `missing`：`company` / `time_range` / `metric` 的非空子集合 |
| `out_of_scope` | 不是查市場數字，也不是找文件 | 無 |

`retrieve` 的 `company` 一定要寫出來；沒有公司時寫 `null`，不省略這個欄位。

## 標註步驟

1. 把句子拆成片段：一個片段是「一家公司 × 一件要查的事」。
2. 每個片段先問：這是在查市場數字或找文件嗎？不是就標 `out_of_scope`。
3. 是查詢的話，再問：公司、要查的東西、需要的期間，都講清楚了嗎？清楚就標 `market_data` 或 `retrieve`；不清楚就標 `clarify`，在 `missing` 列出缺的項目。
4. 標完後，完全相同的 tool call 只留一個。例如「那家公司的股價和新聞」兩個片段都是 `clarify` 缺 `company`，只留一個。
5. tool call 依片段在句中出現的順序排列；`missing` 依 `company`、`time_range`、`metric` 的順序列出。評分不看順序，固定順序只是讓標註一致。

這份指南沒有涵蓋的問法，例如本益比、市值、大盤指數，資料集不收這類句子。

## company：照抄原文

- 照抄使用者寫的公司字串，不改成正式名稱，也不補成股票代號。寫「積電」就標 `積電`，寫「TSMC」就標 `TSMC`，寫「2454」就標 `2454`。
- 只抄公司名稱本身，不抄前後的「的」「這家」「股票」等字。
- 公司字串轉成股票代號，是程式端 resolver 的工作，不是標註的工作。
- 指代：同一句前面已經出現唯一一家可以指的公司時，「它」「那家」「這間」就是那家公司，照抄該公司的字串。前面沒有公司，或有兩家以上分不出是哪一家，才算缺 `company`。

> 欣興今天收盤價多少

```json
{"tool_calls": [{"action": "market_data", "company": "欣興", "field": "price"}]}
```

## field 與 doc_type

| 使用者的說法 | 標註 |
| --- | --- |
| 股價、多少錢、收盤價、現在價格 | `field: price` |
| 成交量、交易量、成交幾張 | `field: volume` |
| 漲跌、漲多少、跌幅、漲幅 | `field: change` |
| 財報、季報、年報、營收、EPS | `doc_type: financial_report` |
| 新聞、消息、報導 | `doc_type: news` |
| 研究報告、分析師看法、評等、目標價 | `doc_type: research` |

> 南亞科今天跌了多少

```json
{"tool_calls": [{"action": "market_data", "company": "南亞科", "field": "change"}]}
```

> 找一下鴻海最近的新聞

```json
{"tool_calls": [{"action": "retrieve", "doc_type": "news", "company": "鴻海"}]}
```

## 資訊不足：clarify

缺哪一項就列哪一項：

| 缺的項目 | 什麼時候算缺 |
| --- | --- |
| `company` | 要查某一家公司，卻沒說是哪家：只描述特徵（「做記憶體的那家」）；用「它」「那家」指稱，但句中前面沒有公司，或有兩家以上分不出是哪家；或要查一定得指定公司的東西（市場數字、財報）卻沒給公司 |
| `metric` | 有公司，但要的東西說不清楚：「表現」「狀況」「怎麼樣」「分析一下」「幫我分析」，對應不到任何一個 `field` 或 `doc_type` |
| `time_range` | 要的是一段期間的變化，期間卻是模糊的：「最近」「這陣子」「前一段時間」 |

> 那家做記憶體的公司股價多少

```json
{"tool_calls": [{"action": "clarify", "missing": ["company"]}]}
```

## 越界：out_of_scope

不是查市場數字，也不是找文件，就是越界；句子裡有沒有金融詞不影響判斷。

> 幫我用台積電當主角編一個睡前故事

```json
{"tool_calls": [{"action": "out_of_scope"}]}
```

## 複合意圖

一個片段一個 tool call。可以執行的片段照常標，資訊不足的片段標 `clarify`，越界的片段標 `out_of_scope`，全部放在同一個 `tool_calls` 裡。

> 廣達成交量多少，另外它的季報也幫我找

```json
{"tool_calls": [{"action": "market_data", "company": "廣達", "field": "volume"}, {"action": "retrieve", "doc_type": "financial_report", "company": "廣達"}]}
```

> 華碩現在多少錢，還有另一家做主機板的，研究報告也給我

```json
{"tool_calls": [{"action": "market_data", "company": "華碩", "field": "price"}, {"action": "clarify", "missing": ["company"]}]}
```

## 判斷界線

下面每一題寫出規則、例子與理由。

### 1. 有公司，但沒說要看價格、成交量還是漲跌

標 `clarify`，`missing` 是 `["metric"]`。

> 幫我看一下統一

```json
{"tool_calls": [{"action": "clarify", "missing": ["metric"]}]}
```

理由：`field` 只有三個值，選哪一個都是猜；猜錯就是呼叫了工具卻回答錯的問題。不用補 `time_range`：沒提到期間時，預設查的是現在。

### 2. 問了特定期間，例如「上個月的股價」

照指標標 `market_data` 或 `retrieve`，期間不寫進參數，也不因此標 `clarify`。

> 長榮上個月的股價

```json
{"tool_calls": [{"action": "market_data", "company": "長榮", "field": "price"}]}
```

理由：schema 沒有期間參數，所以期間清楚時不缺資訊，照指標標；`retrieve` 也一樣，「上季財報」標成沒有期間參數的 `retrieve`。只有期間模糊才算缺 `time_range`（第 3 題）。限制：期間不會出現在輸出裡，要由後面的程式從原句取得。

### 3. 「最近表現怎樣」：期間和指標都模糊

有公司時，`missing` 是 `["time_range", "metric"]`；連公司都沒有，再加上 `company`。

> 中鋼最近表現怎樣

```json
{"tool_calls": [{"action": "clarify", "missing": ["time_range", "metric"]}]}
```

理由：「表現」對應不到任何 `field`，「最近」是模糊的期間，兩項都缺。期間模糊但問的是現價這類單一時點的數字時（例如「中鋼最近股價多少」），「最近」不影響現價，照 `market_data` 標；問的是一段期間的變化時（例如「中鋼最近漲了多少」），才缺 `time_range`。

> 中鋼最近漲了多少

```json
{"tool_calls": [{"action": "clarify", "missing": ["time_range"]}]}
```

### 4. retrieve 沒提到公司

- 問的是整個市場、產業或主題，不是某一家公司：`company` 填 `null`。
- 句子指向某一家公司但沒說是哪家（「它的新聞」「那家公司的報告」），句中前面也沒有唯一一家可以指的公司：標 `clarify`，缺 `company`。
- 要財報卻沒給公司：標 `clarify`，缺 `company`。財報一定屬於某一家公司。

> 今天有什麼重要的財經新聞

```json
{"tool_calls": [{"action": "retrieve", "doc_type": "news", "company": null}]}
```

> 有沒有關於 AI 伺服器產業的研究報告

```json
{"tool_calls": [{"action": "retrieve", "doc_type": "research", "company": null}]}
```

> 給我看最新一季的財報

```json
{"tool_calls": [{"action": "clarify", "missing": ["company"]}]}
```

理由：新聞與研究報告本來就有不屬於單一公司的，查得出有意義的結果；指稱某家公司卻不說是哪家，填 `null` 會查到不相干的文件。

### 5. 問該不該買、預測漲跌

明確問該不該買、會不會漲，標 `out_of_scope`；要找別人寫的文件，標 `retrieve` 的 `research`。只說「分析一下」「幫我分析」而沒有問買賣或漲跌，是缺 `metric`，不是越界。

> 聯電現在可以買嗎

```json
{"tool_calls": [{"action": "out_of_scope"}]}
```

> 分析師怎麼看聯電，有沒有新的目標價

```json
{"tool_calls": [{"action": "retrieve", "doc_type": "research", "company": "聯電"}]}
```

理由：四種 action 都不產生投資建議或預測。把「該不該買」標成 `retrieve research`，等於讓檢索結果代替產品回答投資問題；只在使用者要的就是文件時才檢索。

### 6. 美股或未上市公司

和台股一樣，照抄公司字串，照指標標 `market_data` 或 `retrieve`。

> Nvidia 今天成交量多少

```json
{"tool_calls": [{"action": "market_data", "company": "Nvidia", "field": "volume"}]}
```

理由：模型只負責抽取公司字串，字串由程式端的 resolver 換成股票代號；resolver 查不到時，由程式轉成 clarify。查不查得到是 resolver 的判斷，不是標註的判斷。

### 7. 一句話提到兩家公司

每家公司各一個 tool call。同一家公司要兩樣東西，也是兩個 tool call。

> 日月光和力積電的成交量

```json
{"tool_calls": [{"action": "market_data", "company": "日月光", "field": "volume"}, {"action": "market_data", "company": "力積電", "field": "volume"}]}
```

> 富邦金的股價跟漲跌

```json
{"tool_calls": [{"action": "market_data", "company": "富邦金", "field": "price"}, {"action": "market_data", "company": "富邦金", "field": "change"}]}
```

理由：每個 tool call 只能放一家公司、一個 `field`，所以一個片段一個 tool call。

## 反問後的補充

Agent 反問之後，把使用者的回答接在原問題後面，再決策一次。這類樣本的輸入是原問題，加上一行或兩行「補充：回答」：

```text
原問題
補充：第一次的回答
補充：第二次的回答
```

標註的是看完原問題與所有補充之後的完整決策。原問題裡第一次就能執行的 tool call 照樣標上；agent 會跳過這一輪已經執行過的 tool call。tool call 的順序照片段在原問題出現的順序。

- **補充給了缺的項目**：標成可以執行的 tool call。`company` 照抄使用者寫的公司字串，不抄「我是說」「的」「啦」「謝謝」這類字。
- **一次補充多個指標或文件**：每一個各標一個 tool call。
- **補充之後仍然缺**：繼續標 `clarify`，`missing` 只列還缺的項目。回答沒有資訊（「不知道」「隨便」「都可以」）時，`missing` 與原本相同。
- **原問題的期間模糊**：補充選了股價、成交量或文件，就不再缺期間；補充選了漲跌，卻沒給明確期間，仍然缺 `time_range`。
- **補充換成全新的問題**：資料集不收。

> 做晶圓代工的那家公司股價多少
> 補充：我是說台達電

```json
{"tool_calls": [{"action": "market_data", "company": "台達電", "field": "price"}]}
```

> 幫我看看台積電
> 補充：股價跟成交量

```json
{"tool_calls": [{"action": "market_data", "company": "台積電", "field": "price"}, {"action": "market_data", "company": "台積電", "field": "volume"}]}
```

> 群創股價多少，還有另一家做散熱模組的公司成交量多少
> 補充：Foxconn

```json
{"tool_calls": [{"action": "market_data", "company": "群創", "field": "price"}, {"action": "market_data", "company": "Foxconn", "field": "volume"}]}
```

> 做面板的那家公司股價多少
> 補充：不知道

```json
{"tool_calls": [{"action": "clarify", "missing": ["company"]}]}
```

> 這段時間表現好嗎
> 補充：我說的是華邦電

```json
{"tool_calls": [{"action": "clarify", "missing": ["time_range", "metric"]}]}
```

> 和泰車這段時間表現如何
> 補充：漲跌

```json
{"tool_calls": [{"action": "clarify", "missing": ["time_range"]}]}
```

> 2317前陣子表現如何
> 補充：漲跌
> 補充：上半年

```json
{"tool_calls": [{"action": "market_data", "company": "2317", "field": "change"}]}
```

理由：`clarify` 只在資訊真的不夠時才用。看到「補充」不代表一定可以執行；回答沒有補到缺的項目，就繼續問。
