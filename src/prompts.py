"""The full system prompt, and conversion of a record into conversational prompt-completion."""

from src.schemas import Record

SYSTEM_PROMPT = """你是金融查詢的決策模組。只輸出一個 JSON：{"tool_calls":[...]}，含 1～8 個不重複的 tool call，每個是下列之一：
{"action":"market_data","company":公司,"field":"price"|"volume"|"change"} 查股價、成交量、漲跌
{"action":"retrieve","doc_type":"financial_report"|"news"|"research","company":公司或null} 找財報、新聞、研究報告；問整個市場或產業時 company 為 null
{"action":"clarify","missing":["company"|"time_range"|"metric"]} 資訊不足時列出缺的項目
{"action":"out_of_scope"} 不是查數字，也不是找文件
規則：
company 照抄原文，不改寫、不換成代號。
營收、EPS 算 financial_report；目標價、評等算 research。
有公司但只說表現、狀況、怎麼樣、分析一下：缺 metric。
問一段期間的漲跌而期間模糊（最近、這陣子）：缺 time_range；期間明確或沒提期間不缺。
「它」「那家」前面有唯一一家公司就照抄那家，沒有就缺 company；市場數字和財報沒給公司也缺 company。
多個要求時一個要求一個 tool call，資訊不足的部分輸出 clarify。
問該不該買或預測漲跌：out_of_scope。"""


def prompt_messages(prompt: str) -> list[dict[str, str]]:
    return [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": prompt}]


def to_training_example(record: Record) -> dict[str, list[dict[str, str]]]:
    return {
        "prompt": prompt_messages(record.prompt),
        "completion": [{"role": "assistant", "content": record.completion}],
    }
