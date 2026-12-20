"""Greedy decoding reaches model.generate on both paths, and constrained output is valid JSON.

Runs only where torch, outlines and a CUDA GPU are available (the Colab notebook).
"""

import json
from collections import Counter
from pathlib import Path

import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("outlines")
if not torch.cuda.is_available():
    pytest.skip("needs a CUDA GPU", allow_module_level=True)

from pydantic import TypeAdapter  # noqa: E402

from src.config import load_train_config  # noqa: E402
from src.infer import chat, generate, generator, greedy_model  # noqa: E402
from src.schemas import MAX_TOOL_CALLS, ToolCall  # noqa: E402
from src.split import read_split  # noqa: E402

CONFIG = load_train_config(Path(__file__).resolve().parents[2] / "configs" / "lora-0.5b.yaml")
PROMPTS = [record.prompt for record in read_split("validation")[:16]]
GREEDY = {"do_sample": False, "num_beams": 1, "repetition_penalty": 1.0, "max_new_tokens": CONFIG.inference.max_new_tokens}
CALL = TypeAdapter(ToolCall)


@pytest.fixture(scope="module")
def loaded():
    return greedy_model(CONFIG, None)


def test_model_generation_config_is_greedy(loaded):
    config = loaded[0].generation_config
    assert (config.do_sample, config.num_beams, config.repetition_penalty) == (False, 1, 1.0)
    assert (config.temperature, config.top_p, config.top_k) == (None, None, None)
    assert config.max_new_tokens == CONFIG.inference.max_new_tokens


@pytest.mark.parametrize("constrained", [False, True])
def test_outlines_matches_plain_greedy_generate(loaded, constrained):
    """Same tokens as calling model.generate with explicit greedy arguments, so nothing from the
    model's shipped sampling settings or repetition penalty is applied on either path."""
    from transformers import LogitsProcessorList

    model, tokenizer = loaded
    run = generator(model, tokenizer, constrained)
    for prompt in PROMPTS[:4]:
        text = run.model.type_adapter.format_input(chat(prompt))
        inputs = tokenizer(text, return_tensors="pt").to(model.device)
        processors = None
        if constrained:
            run.logits_processor.reset()
            processors = LogitsProcessorList([run.logits_processor])
        plain = model.generate(**inputs, **GREEDY, logits_processor=processors)
        expected = tokenizer.decode(plain[0, inputs["input_ids"].shape[1] :], skip_special_tokens=True)
        assert run(chat(prompt)) == expected


def test_lora_path_decodes_like_the_base_model(loaded):
    """A fresh LoRA adapter starts with B = 0, so through PeftModel.generate the greedy outputs must
    equal the base model's; a different decoding setting on the LoRA path would show up here."""
    from peft import LoraConfig, get_peft_model

    model, tokenizer = loaded
    base = generate(generator(model, tokenizer, False), PROMPTS[:4], CONFIG.inference.batch_size)
    fresh, fresh_tokenizer = greedy_model(CONFIG, None)
    wrapped = get_peft_model(fresh, LoraConfig(**CONFIG.lora_kwargs()))
    wrapped.eval()
    assert wrapped.generation_config.repetition_penalty == 1.0 and wrapped.generation_config.do_sample is False
    assert generate(generator(wrapped, fresh_tokenizer, False), PROMPTS[:4], CONFIG.inference.batch_size) == base


@pytest.mark.parametrize("constrained", [False, True])
def test_same_input_gives_same_output(loaded, constrained):
    model, tokenizer = loaded
    run = generator(model, tokenizer, constrained)
    first = generate(run, PROMPTS, CONFIG.inference.batch_size)
    assert generate(run, PROMPTS, CONFIG.inference.batch_size) == first


def classify(output: str, tokenizer) -> str:
    """valid, duplicate (a repeated tool call or a repeated missing item: the decoder does not enforce
    uniqueItems), or truncated. Anything else fails."""
    try:
        decision = json.loads(output)
    except json.JSONDecodeError:
        # Re-tokenizing can give fewer tokens than were generated, so the bound is loose.
        length = len(tokenizer(output, add_special_tokens=False)["input_ids"])
        assert length >= CONFIG.inference.max_new_tokens // 2, f"stopped early without JSON: {output!r}"
        return "truncated"
    assert set(decision) == {"tool_calls"}
    calls = decision["tool_calls"]
    assert 1 <= len(calls) <= MAX_TOOL_CALLS
    repeated = False
    for call in calls:
        missing = call.get("missing")
        if isinstance(missing, list) and len(set(missing)) < len(missing):
            call = call | {"missing": list(dict.fromkeys(missing))}
            repeated = True
        CALL.validate_python(call)
    distinct = {json.dumps(call, sort_keys=True, ensure_ascii=False) for call in calls}
    return "duplicate" if repeated or len(distinct) < len(calls) else "valid"


def test_constrained_output_is_schema_valid_when_it_finishes(loaded):
    model, tokenizer = loaded
    outputs = generate(generator(model, tokenizer, True), PROMPTS, CONFIG.inference.batch_size)
    counts = Counter(classify(output, tokenizer) for output in outputs)
    print(f"constrained decoding on {len(outputs)} prompts: {dict(counts)}")
    assert counts["valid"] + counts["duplicate"] >= 1
