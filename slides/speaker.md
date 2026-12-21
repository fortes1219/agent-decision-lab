# Agent Decision Lab · Fortes Huang

資料匯出 af93200。主線 9 分 10 秒，另留 50 秒操作。

## 1　Agent Decision Lab

0:00–0:20　這個實驗從一次該不該查詢的判斷開始。

假設同事傳來一句「它今天漲了多少？」你不知道對方指的是哪家公司，會直接去查股價嗎？我是 Fortes，今天想用這顆球，帶大家看一個小模型在這個路口做了什麼決定。

操作與轉場｜成品待機。停兩秒讓觀眾想答案，翻頁回到原始模型。

證據｜[cases/test/te-0121.json](../dashboard/public/data/cases/test/te-0121.json) → prompt、runs.*.output、schema_ok

靜態版｜指向球、轉盤與兩個出口。

## 2　它今天漲了多少？

0:20–0:55　代名詞被當成公司名稱。

球代表這句提問，中央轉盤負責決定下一步。現在先拿掉橘環，看原始模型怎麼選。左邊是查行情，右邊是先問清楚。球往左走。它看懂了要查漲跌，卻把公司名稱填成「它」。如果下游只檢查欄位有沒有填，這個要求就會通過。哪裡出了問題？

操作與轉場｜從入口跟拍，球停後才讀公司欄位。翻頁放大輸出。

證據｜[cases/test/te-0121.json](../dashboard/public/data/cases/test/te-0121.json) → prompt、runs.*.output、schema_ok

靜態版｜對照左出口和 company 值。

## 3　格式正確，為什麼還會錯？

0:55–1:40　結構合規只代表程式能接收這個答案。

先看原始輸出。動作是查行情，公司是一段字串，漲跌也在允許的欄位裡。格式檢查能確認這些事，卻不知道「它」指的是誰。我把同樣的檢查套到 300 題。原始模型在限制 JSON 時，有 287 題合規。再把動作和參數逐一對照標準答案，只剩 55 題完全正確。中間這 232 題，才是我想搞清楚的差距。固定輸出格式之後，再教模型怎麼判斷，有多少幫助？

操作與轉場｜從 company 移到兩條橫線，讀出落差，再切回轉盤。

證據｜[experiments.json](../dashboard/public/data/experiments.json) → experiments[e1].cells[B].counts、[cases/test/te-0121.json](../dashboard/public/data/cases/test/te-0121.json) → prompt、runs.*.output、schema_ok

靜態版｜依序指出合規和整題命中的分母。

## 4　為什麼用 LoRA？

1:40–2:35　保留原本權重，另學一組小型參數來調整判斷。

我選了 Qwen2.5-0.5B-Instruct。我要測的是幾種反覆出現、有明確標準答案的判斷，例如資訊缺到什麼程度就該先問。看這個拆開的轉盤。底座代表原本的模型，訓練時權重固定。橘環代表 LoRA，訓練時只更新一組小矩陣，讓它們的乘積去調整原本的投影。這樣可以共用同一個底座，分開保存每次學到的改變。這是個比喻，實際上改變會出現在好幾層。這次沒有把成本和商業 API、加幾個提示範例或完整微調逐一相比，所以我能回答的，是這組設定下，學到的改變有沒有用。

操作與轉場｜底座固定，上蓋抬起，待橘環對準後翻頁。

證據｜[configs/lora-0.5b.yaml](../configs/lora-0.5b.yaml) → model、lora；[src/train.py](../src/train.py)

靜態版｜指出上蓋、固定座與橘色增量。

## 5　500 道教材教了什麼？

2:35–3:20　同一題可以有多個標準動作。

看左邊這四題。世芯的股價可以直接查，遠傳的財報得找文件。第三題只說做自行車的那家公司，有好幾種可能，要先問公司。最後，請假信超出這個助理的範圍。這批合成教材有 500 題，其中 90 題一次要求好幾件事，加起來有 595 個標準動作。第三題和開場都缺公司，但用字不同。這能說明我們想教的規則，不能把結果歸功於某一道教材。

操作與轉場｜橘環落座。由上往下讀，停在第三列，再翻回測試題。

證據｜[guide.json](../dashboard/public/data/guide.json) → examples；[training-examples.json](../dashboard/public/data/training-examples.json) → items[].gold、action_counts、multi_action

靜態版｜指認四個題號與追問標註。

## 6　同一題，先追問

3:20–3:50　三次獨立訓練都先問缺少的公司。

回到剛才那句話，輸入沒改，格式限制也相同。這次球往右走，模型選了 clarify，缺少的欄位是公司。三個獨立訓練的版本都做出同樣的判斷。看到這裡，我們只知道這一題改善了。如果我挑到的剛好是特例呢？

操作與轉場｜等球到達對話出口，再切到完整實驗。

證據｜[cases/test/te-0121.json](../dashboard/public/data/cases/test/te-0121.json) → prompt、runs.*.output、schema_ok

靜態版｜讀出 missing 和三版一致的結果。

## 7　怎麼分開格式與微調效果？

3:50–4:45　固定右欄的 JSON 限制，沿著 B 到 D 看微調效果。

這張表，上下換模型，左右換解碼限制。每格都用相同的零樣本提示詞、相同的 300 道單輪測試題，採用貪婪解碼。先看上排，限制格式確實有幫助。現在固定右欄，比較 B 跟 D。每一題都要選對動作、填對參數，呼叫次數也要吻合。順序可以交換，多做或少做都算錯，無效輸出也留在分母裡。微調跑了三次，各自用驗證集選 checkpoint。下排是三次的平均。這些題目是合成的，我在評測後一個人逐題複核，沒有更動標註。真實客戶的問題還要另外測。

操作與轉場｜沿上排看 A、B，接著固定右欄，翻頁拆成逐題結果。

證據｜[experiments.json](../dashboard/public/data/experiments.json) → experiments[e1].cells → metrics.tool_call_set_exact_match；[src/metrics.py](../src/metrics.py)；[datasets/generation/test/REVIEW.md](../datasets/generation/test/REVIEW.md)

靜態版｜以右欄的 B、D 為主。

## 8　18.33% → 81.89%

4:45–5:45　每塊燈板只代表一次訓練，平均另算。

每顆燈固定對應一題。先看甲版，原本答錯、現在答對的有 189 題，反方向有 2 題。切到乙版，題號不動，但有些燈換了顏色。原始模型答對 55 題，三次微調分別答對 242、253、242 題。用未四捨五入的命中率平均，從 18.33% 到 81.89%，差 63.56 個百分點。這是同一批題目，所以重抽樣時，所有版本都抽到相同的題號。百分之九十五信賴區間約從 59.00 到 68.78 個百分點。這個區間只看抽到不同題目的影響。跨訓練版本的標準差另外算。回來看看那幾題退步的。

操作與轉場｜先讀甲，按乙再按甲。燈板聚焦後用方向鍵選題，Esc 離開。翻頁看退化。

證據｜[experiments.json](../dashboard/public/data/experiments.json) → experiments[e1].cells[D].counts、comparisons[e1-B..e1-D].metrics → observed_diff、low、high；[cases/index.json](../dashboard/public/data/cases/index.json) → runs.*.exact

靜態版｜讀甲版圖例，再讀左下三版命中題數。

## 9　哪些題反而退步？

5:45–6:40　甲版多問時間，乙、丙保留正確動作。

這位使用者要中保科年報，還要新保現在的股價。原始模型兩件都做對。甲版第一步沒問題，第二步卻追問時間。使用者明明說了現在。換成乙和丙，這一步又對了。是不是因為模型太常學到該追問？光憑這一題沒辦法判斷。另一組補充問答也有類似警訊。在 76 題上重訓後平均提高，但其中 9 題還需要再問，答對題數反而下降。訓練集、驗證集和批次一起改過，還要拆開測。這讓我決定把這一小群題目獨立列出來。

操作與轉場｜讀第二步，切換乙、丙。最後指出仍需追問子集，從此頁末改談重訓模型。

證據｜[cases/test/te-0243.json](../dashboard/public/data/cases/test/te-0243.json) → runs.*.output；[cases/index.json](../dashboard/public/data/cases/index.json) → subsets[still-missing]；[experiments.json](../dashboard/public/data/experiments.json) → followup

靜態版｜比較原始與甲的第二步，讀出乙丙結果。

## 10　從訓練到本地推論

6:40–7:30　量化只量到一個重訓版本。

這裡已經換成補充問答重訓後的 seed 17。在 llama.cpp 上，F16 的模型檔約 948 MiB，壓到 Q4 後剩 379 MiB。跑同一批單輪題，分別答對 236 和 235 題。總數差一題，不代表只有一題的答案改變。另一個筆電 CPU 測試依序送出 50 次請求，中位延遲約 0.456 秒。線上試玩拿兩個量化模型比較，前面由 Rust Gateway 管邀請、額度和排隊。單機循序測量沒辦法推估多人併發成本，也不能沿用前面 E1 的平均分數。

操作與轉場｜先指重訓版本，再比較檔案長度與答對題數。翻頁進入本地預錄。

證據｜[resources.json](../dashboard/public/data/resources.json) → batch、speed.models；gateway/

靜態版｜讀兩個大小和 CPU 測量條件。

## 11　Agent 怎麼接續工作？

7:30–8:30　流程能接續，模型仍可能選錯工具。

這段預錄問了兩件事，台積電的股價，還有我關注那家公司的財報。先查得到的，然後暫停。使用者補了聯發科。請看這裡，模型又選了一次台積電，但系統記得這輪已經查過，會跳過。接下來有個容易漏看的錯誤。使用者要財報，模型卻去查聯發科的行情。工作流確實恢復了，最後一步的工具還是錯的。所以我分開驗證流程和決策。這裡還可以看平行查詢、暫時失敗後重試和追問達上限。工具都是測試替身，部分錯誤和延遲有安排。挑出來的片段只能解釋流程，不能拿來估成功率。

操作與轉場｜按播放。補充後看略過和下一次執行。留在接續案例，翻頁回到分岔。

證據｜[traces/clarify-resume.json](../dashboard/public/data/traces/clarify-resume.json) → events[].data.calls、call、reason；[src/agent/graph.py](../src/agent/graph.py)

靜態版｜直接讀事件列的補充、略過和最後一次查行情。

## 12　什麼時候不該出手？

8:30–9:10　能驗證的例行判斷可以先試，資訊不足要停。

回到這顆球。哪些工作值得交給小模型？我會先挑每天重複、可以明確驗證、做錯也能攔下的判斷。缺公司就追問，超出能力就停，高風險的動作留給人確認。這次量到的是合成題上的工具選擇和參數。下一步，我會拿真實提問檢查退化，再量尖峰延遲、成本和最後回覆的品質。面對「它今天漲了多少」，我最希望模型學會的第一件事，就是先問是哪家公司。謝謝。

操作與轉場｜球回到入口，停在結尾。問答時才往後翻。

證據｜[experiments.json](../dashboard/public/data/experiments.json) → experiments[e1]；[traces/clarify-resume.json](../dashboard/public/data/traces/clarify-resume.json)

靜態版｜停留在分岔全景。

## 13　不同指標的分母

附錄　先確認分母，再比較百分比。

動作正確率計入多做和漏做。參數只看動作配對正確的項目。誤選工具只看應追問或超出範圍的 102 題，越低越好。選了工具不表示執行交易或產生成本。

操作與轉場｜先讀分母 B、甲、乙、丙，再看兩組百分比。

證據｜[experiments.json](../dashboard/public/data/experiments.json) → experiments[e1].cells → metrics.*.runs[].denominator；[src/metrics.py](../src/metrics.py)

靜態版｜逐列比較。

## 14　如何選擇 checkpoint？

附錄　用驗證集選步數，保留獨立測試。

只讓模型應輸出的部分參與 loss。以驗證 loss 最低的 checkpoint 評測。單輪測試題於評測後由我一人複核。訓練、驗證、補充問答與示範題均未經人工複核。

操作與轉場｜讀三次訓練的差別，對照固定的 LoRA 設定。

證據｜[training.json](../dashboard/public/data/training.json) → tabs[e1].runs[].best_step；[configs/lora-0.5b.yaml](../configs/lora-0.5b.yaml)；[src/train.py](../src/train.py)

靜態版｜讀出 seed 與步數。

## 15　加上格式限制還有幫助嗎？

附錄　區間碰零，無法確認差異，也不能宣稱等效。

比較 C 和 D，觀測差值是 0.33 個百分點。這裡以題目為單位做配對重抽樣。報表中的重抽樣平均差與原始觀測差是兩個數字。D 的跨版本標準差是 2.12 個百分點。

操作與轉場｜對照兩條區間與零線，結束後回到第 12 頁。

證據｜[experiments.json](../dashboard/public/data/experiments.json) → comparisons[].metrics → observed_diff、bootstrap_mean_diff、low、high

靜態版｜讀出兩組上下界。
