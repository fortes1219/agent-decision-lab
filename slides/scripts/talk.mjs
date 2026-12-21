// One script supplies the Slidev presenter and the printable rehearsal notes.
export function script({
  first,
  regression,
  training: t,
  b,
  main: m,
  grid: g,
  seeds,
  follow: f,
  quant: q,
  speed: s,
  sd,
  format,
  schema,
  risk,
  mistaken,
  quantChange,
  metrics,
  traces,
}) {
  const hits = seeds.map((v) => v.hits).join('、')
  const [a] = seeds
  const test = 'cases/test/' + first.id + '.json → prompt、runs.*.output、schema_ok'
  const e1 = 'experiments.json → experiments[e1].cells'
  const followSource = 'results/followup/report.md；cases/index.json → subsets[still-missing]'
  const retraining = 'configs/lora-0.5b-followup.yaml；training.json → tabs[retrain]'
  return [
    [
      'Agent Decision Lab',
      20,
      '工具選擇要同時量答對多少，以及不該查時有沒有停。',
      '同事傳來一句「它今天漲了多少？」你會直接查股價嗎？我是 Fortes。我想知道，當小模型已經會輸出 JSON，用 LoRA 教它什麼時候該先問，能少犯多少錯？',
      '停兩秒讓觀眾作答。從裝好橘環的全景切回原始模型。',
      test,
      '指出一顆球代表一次提問。',
    ],
    [
      first.prompt + '？',
      35,
      '原始模型選對了漲跌欄位，卻把代名詞當成公司。',
      '先看一次實際預測。球是這句話，中央轉盤選下一步。左邊查行情，右邊先追問。現在原始模型走左邊。它看懂了「漲多少」，卻把公司填成「' +
        first.before[0].company +
        '」。這個欄位確實是一段字串，所以程式收得到，也讀得懂。但你要查哪家公司？我把這兩件事分成兩個分數。',
      '等球到行情出口，指向 company，切到判分。',
      test,
      '指出左邊的公司欄位。',
    ],
    [
      '同一份輸出，兩道檢查',
      45,
      '一次檢查能不能解析，另一次檢查整題有沒有做對。',
      '我把每個原始輸出按題號對回標準答案。缺一題、重複一題，都先停下來。第一步交給 Pydantic 驗證格式。第二步用程式比對整題，動作、參數和次數都要對，順序可以換。無效輸出算錯，分母不變。這題標準答案要追問公司，模型卻查行情，所以第一關過，第二關零分。原始模型在 ' +
        b.total +
        ' 題裡有 ' +
        b.valid +
        ' 題過格式，只有 ' +
        b.exact +
        ' 題全對。這個落差讓我想測，教它判斷會改善多少。',
      '先讀左側的模型與標準答案，再比較兩個分子。',
      'src/evaluate.py → load_pairs；src/metrics.py → Sample.from_texts、tool_call_set_exact_match；' +
        e1 +
        '[B].counts；' +
        test,
      '對照公司參數與標準答案要求的追問。',
    ],
    [
      '為什麼用 LoRA？',
      55,
      '固定模型底座，只讓低秩增量學習動作與參數的映射。',
      '我選了 ' +
        t.model +
        '。這個任務反覆出現的判斷很具體。資訊齊了就選工具，缺了就指出缺什麼。我想保留同一個底座，比較教過和沒教過的差別。底座代表凍結的權重，橘環代表另外學的低秩增量。實作上是在注意力和前饋網路的投影層加上兩個小矩陣，這次 rank 是 ' +
        t.lora.r +
        '。算 loss 時遮住提示詞，只看模型應該產生的輸出。這樣我能獨立保存每次學到的改變。至於多給幾個提示範例能不能做到同樣的事，這次還沒比過。',
      '上蓋抬起，指向固定座與橘環。實際計算跨多層，機構僅供比喻。',
      'configs/lora-0.5b.yaml → lora；src/train.py → build_trainer',
      '以橘環區分可訓練參數與底座。',
    ],
    [
      t.count + ' 道教材教了什麼？',
      45,
      '訓練、選模型和最後評分分開做。',
      '查股價、找財報、追問和超出範圍，各有一個真實標註。第三題只說做自行車的公司，要先問。這批合成教材有 ' +
        t.count +
        ' 題，其中 ' +
        t.multi +
        ' 題有多個要求，總共 ' +
        t.actions +
        ' 個標準動作。我用三個隨機種子各訓練一次，每版都用另外 ' +
        t.validation +
        ' 題選驗證 loss 最低的 checkpoint。最後才拿獨立的 ' +
        b.total +
        ' 題測試。這個設計讓我能檢查，模型換個問法還會不會先問。',
      '橘環嵌合。停在 tr-0241，再切回 te-0121。',
      'training-examples.json → items、multi_action、action_counts；training.json → tabs[e1]；src/train.py',
      '指出四類標註與三個資料集的用途。',
    ],
    [
      '同一題，先追問',
      30,
      '只看不該執行工具的題目，量模型誤選查詢的比例。',
      '同一題，三版都先問公司。再看所有標準答案只要求追問或拒絕的 ' +
        risk.denominator[0] +
        ' 題。只要選了行情或文件就算一次誤查。原始模型有 ' +
        mistaken[0] +
        ' 題，微調後三版各 ' +
        mistaken.slice(1).join('、') +
        ' 題。這裡量的是選錯工具。模型會不會變得凡事都先問，還要看整批題目。',
      '球抵達右側，讀出限定分母，再進入完整對照。',
      test + '；src/metrics.py → false_tool_call_rate；cases/index.json → runs.*.false_call',
      '讀原始次數和三版次數。',
    ],
    [
      '怎麼分開格式與微調的效果？',
      55,
      '固定同一欄看微調，固定同一列看格式限制。',
      '我用兩個開關做了四組實驗。上下決定有沒有掛 LoRA，左右決定解碼時是否限制 JSON。四組用同一份零樣本提示詞、同一批題目，都是 Transformers、FP16、貪婪解碼，最多 ' +
        t.max +
        ' 個 token。看右欄 B 和 D，這樣能回答限制好格式之後，微調還增加多少。再看下排 C 和 D，這次只切換格式限制。每個微調版本都在兩種解碼方式下測過。單輪題是合成的，評測後我一人逐題複核，沒有改標註。能否推到真實流量還得另外測。',
      '先沿右欄，再沿下排，讓觀眾記住兩個比較方向。',
      e1 + '；results/e1/report.md；datasets/generation/test/REVIEW.md',
      '讀出右欄的原始與微調結果。',
    ],
    [
      g.B + '% → ' + g.D + '%',
      60,
      '逐題配對能看見改善與退步，也能估計換一批題目的變異。',
      '每顆燈固定對應一題。甲版有 ' +
        a.improved +
        ' 題從錯到對，也有 ' +
        a.lost +
        ' 題反過來。換乙版，題號不動，結果卻會變。原始答對 ' +
        b.exact +
        ' 題，三版分別 ' +
        hits +
        ' 題。先算各版命中率再平均，和原始相減，觀測差是 ' +
        m.gain +
        ' 個百分點。怎麼知道換一批題目會差多少？每輪有放回地抽 ' +
        b.total +
        ' 個題號，讓所有版本共用，再算一次差值。做 ' +
        m.draws +
        ' 次，取中間百分之九十五，約從 ' +
        m.low +
        ' 到 ' +
        m.high +
        ' 個百分點。這只反映換題的變異。換訓練種子的標準差另列。再往下問，如果使用者真的回答了，模型接得住嗎？',
      '選甲、乙，方向鍵可逐題檢查，Esc 回到翻頁。需要反例時到下一頁開啟單輪退化。',
      'src/metrics.py → bootstrap；src/report.py → summary；experiments.json → comparisons[e1-B..e1-D].metrics → observed_diff、low、high；cases/index.json',
      '讀甲版圖例及三次訓練的命中數。',
    ],
    [
      '補充後能接著做，卻更常搶答',
      55,
      '加入補充問答重訓，整體改善與小群退化同時發生。',
      '使用者補了「我是說健鼎」，原本三版還在問公司。我加入 ' +
        (f.train - t.count) +
        ' 題補充問答重訓，三版都改查健鼎成交量。另測 ' +
        f.count +
        ' 題，平均命中率從 ' +
        f.rates[0] +
        '% 到 ' +
        f.rates[1] +
        '%。但右邊這 ' +
        f.size +
        ' 題，使用者回話了，資料卻還沒給齊。原本沒有誤查，重訓後三版各誤查 ' +
        f.wrongTool.join('、') +
        ' 題。驗證集和批次也一起變過，還不能把改善全算在新增教材上。下一輪我會固定其他條件，只改這種反例的比例，檢查能不能少誤查，又保住該接續的題目。',
      '先讀健鼎，再讀仍缺資訊的子集。問答時選「看單輪退化」，比較 ' +
        regression.id +
        ' 第二個動作，甲多問時間，乙丙正確。',
      followSource +
        '；' +
        retraining +
        '；cases/test_followup/te-0302.json；cases/test_followup/te-0362.json；cases/test/te-0243.json',
      '左右兩欄分母不同。仍需追問子集的整題答對數從每版 ' +
        f.before[0] +
        ' 題降至 ' +
        f.after.join('、') +
        ' 題。',
    ],
    [
      '模型縮小後，答對幾題？',
      50,
      '用同一個重訓版本比較量化，分開測檔案大小、命中與單次延遲。',
      '接下來只看重訓後的 seed ' +
        a.seed +
        '。固定 llama.cpp，從 F16 換到 Q4，檔案從 ' +
        q[0].mib +
        ' 縮到 ' +
        q[1].mib +
        ' MiB。重跑原本單輪題，答對 ' +
        q[0].hits +
        ' 和 ' +
        q[1].hits +
        ' 題。差值區間跨零，不能宣稱等效。延遲另外量。我在筆電依序送出前 ' +
        s.count +
        ' 題驗證題，計時從送出請求到收到回覆。首題約 ' +
        s.first +
        ' 秒，後面重用提示詞快取。把首題也算進去，P95 是 ' +
        s.p95 +
        ' 秒。這個數字沒有包含多人排隊，上線前還得量 Gateway 到回覆的尖峰延遲。',
      '先比較同一後端的兩種精度，再讀另一組 CPU 測量。',
      'resources.json → batch、speed；src/infer_llama.py → decide、speed_of；results/e6a/report.md；results/q-speed/speed.md',
      '讀單一版本的差值區間 [' + quantChange.low + ', ' + quantChange.high + ']。',
    ],
    [
      '流程跑完，工具選對了嗎？',
      60,
      '流程接續成功，仍應另驗證實際選用的工具。',
      '請看這段預錄。使用者要台積電股價，還要他關注那家公司的財報。系統先查台積電，存下已做過的動作，然後暫停。使用者補了聯發科。模型重複選了台積電，但系統記得這輪已經做過，所以略過。接著它去查聯發科的股價。原本要的是財報，這一步選錯了。只數流程有沒有跑完，這種錯誤就會漏掉。下一輪我會把每段預期的工具和參數也放進回歸測試，分開檢查有沒有重做和有沒有選對。這四段都是挑選過的紀錄，工具用測試替身，部分錯誤和延遲有安排，無法估成功率。',
      '按播放，在略過和第二次執行之間停頓，指出原始要求的文件類型。',
      'traces/' + traces[0].id + '.json → events[].data.calls、call、reason；src/agent/graph.py',
      '對照「財報」、略過與最後的查行情。',
    ],
    [
      '什麼時候不該出手？',
      40,
      '補充資訊要能消除歧義，才能繼續查詢。',
      '最後換你選。使用者問「它現在多少錢？」你問哪家公司，他說「我也忘了」。這時候要查，還是再問？三個重訓版本都去查了「它」。這就是平均進步，卻還不能直接放行的原因。我會把能驗證、錯了能攔下的例行判斷交給小模型。缺資料就先問，高風險由人確認。謝謝，歡迎提問。',
      '球停住後，點行情出口看實測錯誤，再點追問出口對照標準答案。主講在此結束，有問題才開技術問答。',
      'cases/test_followup/te-0362.json → gold、runs.*.output；' + followSource,
      '三次重訓都把「它」當成公司。標準答案仍要追問公司。',
    ],
    [
      '一題兩個動作，怎麼給分？',
      0,
      '整題命中、動作正確和參數正確使用不同分母。',
      '公司名稱先做 NFKC 正規化、移除空白，缺少欄位排序。整題比較保留次數，順序不影響結果。診斷錯誤時，先配對動作與公司相同的項目，再找相同動作、相同公司，最後依位置配對。動作分母逐題取兩邊較大的數量再相加。參數只看動作配對正確的項目。例如年報正確，行情變追問，動作對一半，配對正確的參數全對，整題仍然零分。',
      '比較動作與參數兩列。誤查只看標準答案全屬追問或超出範圍的題目。',
      'src/metrics.py → key、pairing、action_accuracy、argument_exact_match、false_tool_call_rate；cases/test/te-0243.json；' +
        e1,
      '依序讀出各列分母。',
    ],
    [
      '重訓後，哪裡還要改？',
      0,
      '固定訓練條件改變資料配比，回測原題，另留獨立題確認誤查風險。',
      '補充問答平均增加 ' +
        f.gain.gain +
        ' 個百分點。但仍缺資訊的小群，誤查率也增加 ' +
        f.harm.gain +
        ' 個百分點。回測原來的 ' +
        b.total +
        ' 題，變化是 ' +
        f.retest.gain +
        ' 個百分點，區間跨零。這批反例已經看過，下一輪只拿來做回歸檢查。固定模型、訓練總數、批次、驗證集和三個種子，把一部分教材換成成對的例子。一組真的給了公司，另一組只有回話。另收一批未看過的題目，檢查誤查能否下降，以及補齊後接續和單輪命中有沒有退步。',
      '逐列讀分母與區間。按「看訓練設定」核對兩輪選用的步數。這是待測方案，尚未跑資料配比實驗。',
      followSource +
        '；results/followup-regression/report.md；' +
        retraining +
        '；experiments.json → not_run',
      '三列依序是補充問答、仍需追問的子集與原單輪題。',
    ],
    [
      '用 LoRA 改善判斷，用 JSON 管格式',
      0,
      '固定格式，LoRA 提升整題命中。固定 LoRA，格式限制改善合規，整題增益未確認。',
      '看右欄的比較，LoRA 讓整題命中增加 ' +
        m.gain +
        ' 個百分點。換個問題，微調後還要不要限制 JSON？我會留著。合規率增加 ' +
        schema.gain +
        ' 個百分點，區間高於零，對需要解析的下游有幫助。但整題只增加 ' +
        format.gain +
        ' 個百分點，區間碰到零，不能宣稱改善或等效。接下來我會優先驗證缺資訊時的誤查。謝謝。',
      '最後讀出保留 JSON 的理由。問答結束可回到第 12 頁。',
      'results/e1/report.md；experiments.json → comparisons[e1-B..e1-D、e1-C..e1-D] → observed_diff、low、high；src/metrics.py → bootstrap',
      '保留表中三個比較，區別格式合規與決策正確。',
    ],
  ]
}
