"""The trainer's labels cover exactly the completion, and inference sends the prompt training saw.

Runs only where torch, trl and a CUDA GPU are available (the Colab notebook).
"""

from pathlib import Path

import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("trl")
pytest.importorskip("outlines")
if not torch.cuda.is_available():
    pytest.skip("needs a CUDA GPU", allow_module_level=True)

from src.config import load_train_config  # noqa: E402
from src.infer import chat  # noqa: E402
from src.train import build_trainer, examples  # noqa: E402

CONFIG = load_train_config(Path(__file__).resolve().parents[2] / "configs" / "lora-0.5b.yaml")
END = "<|im_end|>"


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    rows = examples(["train"], 8)
    trainer = build_trainer(CONFIG, 17, tmp_path_factory.mktemp("mask"), rows, rows[:2], CONFIG.training.max_length_cap)
    return trainer, rows


def prompt_and_completion(trainer, index):
    """input_ids split by the label mask, from the collator training uses."""
    batch = trainer.data_collator([trainer.train_dataset[index]])
    ids, labels = batch["input_ids"][0], batch["labels"][0]
    kept = labels != -100
    assert torch.equal(labels[kept], ids[kept])
    first = int(kept.int().argmax())
    assert not kept[:first].any() and kept[first:].all(), "the mask must be one prompt block, then one completion block"
    return ids[:first].tolist(), ids[first:]


def test_trainable_parameters_are_float32(built):
    trainer, _ = built
    dtypes = {p.dtype for p in trainer.model.parameters() if p.requires_grad}
    assert dtypes == {torch.float32}
    assert trainer.args.fp16 and not trainer.args.bf16


def test_labels_are_the_completion_and_its_end_token(built):
    trainer, rows = built
    tokenizer = trainer.processing_class
    for index, row in enumerate(rows):
        prompt_ids, completion_ids = prompt_and_completion(trainer, index)
        completion = row["completion"][0]["content"]
        assert tokenizer.decode(completion_ids) in (completion + END, completion + END + "\n")
        rendered = tokenizer.apply_chat_template(row["prompt"], add_generation_prompt=True, tokenize=True, return_dict=True)
        assert prompt_ids == list(rendered["input_ids"])


def test_inference_sends_the_prompt_training_saw(built):
    import outlines
    from transformers import AutoTokenizer

    trainer, rows = built
    tokenizer = AutoTokenizer.from_pretrained(CONFIG.model.name, revision=CONFIG.model.revision)
    model = outlines.from_transformers(trainer.model, tokenizer)
    for index, row in enumerate(rows):
        prompt_ids, _ = prompt_and_completion(trainer, index)
        text = model.type_adapter.format_input(chat(row["prompt"][1]["content"]))
        input_ids, _ = model.tokenizer.encode(text)
        assert input_ids[0].tolist() == prompt_ids
