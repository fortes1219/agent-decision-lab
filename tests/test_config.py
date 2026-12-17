from pathlib import Path

import pytest
from pydantic import ValidationError

from src.config import TrainConfig, load_train_config, max_length_for

CONFIGS = Path(__file__).resolve().parent.parent / "configs"
FULL = CONFIGS / "lora-0.5b.yaml"
SMOKE = CONFIGS / "smoke.yaml"


@pytest.fixture
def full():
    return load_train_config(FULL)


def test_full_config_matches_the_experiment_settings(full):
    assert full.model.name == "Qwen/Qwen2.5-0.5B-Instruct"
    assert full.model.revision == "7ae557604adf67be50417f59c2c2f167def9a775"
    assert (full.lora.r, full.lora.alpha, full.lora.dropout) == (16, 32, 0.05)
    assert set(full.lora.target_modules) == {"q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"}
    t = full.training
    assert (t.epochs, t.learning_rate, t.lr_scheduler, t.warmup_ratio) == (3, 2e-4, "cosine", 0.05)
    assert (t.batch_size, t.grad_accum, t.eval_steps, t.max_length_cap) == (4, 2, 20, 512)
    assert t.fp16 and t.gradient_checkpointing
    assert t.max_steps is None and t.train_limit is None
    assert full.inference.max_new_tokens == 64
    assert full.inference.batch_size >= 1


def test_smoke_overrides_only_what_it_names(full):
    smoke = load_train_config(FULL, SMOKE)
    assert smoke.training.max_steps is not None and smoke.training.max_steps <= 60
    assert smoke.training.train_limit is not None and smoke.training.train_limit <= 100
    assert smoke.training.eval_steps < full.training.eval_steps
    assert smoke.model == full.model and smoke.lora == full.lora
    assert smoke.training.learning_rate == full.training.learning_rate


@pytest.mark.parametrize(
    "path, value",
    [
        (("lora", "rank"), 16),
        (("training", "warmup_steps"), 5),
        (("extra",), 1),
        (("lora", "dropout"), 1.5),
        (("lora", "r"), 0),
        (("training", "learning_rate"), -1.0),
        (("training", "warmup_ratio"), 1.0),
        (("training", "lr_scheduler"), "warmup"),
        (("model", "revision"), "main"),
        (("inference", "max_new_tokens"), 0),
    ],
)
def test_rejects_unknown_fields_and_bad_values(full, path, value):
    data = full.model_dump()
    target = data
    for part in path[:-1]:
        target = target[part]
    target[path[-1]] = value
    with pytest.raises(ValidationError):
        TrainConfig.model_validate(data)


def test_sft_arguments(full, tmp_path):
    args = full.sft_kwargs(output_dir=tmp_path, max_length=392, seed=42)
    assert args["output_dir"] == str(tmp_path)
    assert args["max_length"] == 392 and args["seed"] == 42 and args["data_seed"] == 42
    assert args["num_train_epochs"] == 3 and args["max_steps"] == -1
    assert args["warmup_steps"] == 0.05
    assert (args["per_device_train_batch_size"], args["gradient_accumulation_steps"]) == (4, 2)
    assert (args["fp16"], args["bf16"], args["gradient_checkpointing"]) == (True, False, True)
    assert args["completion_only_loss"] is True and args["packing"] is False
    assert args["eval_strategy"] == args["save_strategy"] == "steps"
    assert args["eval_steps"] == args["save_steps"] == 20
    assert args["load_best_model_at_end"] is True
    assert (args["metric_for_best_model"], args["greater_is_better"]) == ("eval_loss", False)
    assert args["report_to"] == "none"
    smoke = load_train_config(FULL, SMOKE).sft_kwargs(output_dir=tmp_path, max_length=392, seed=17)
    assert smoke["max_steps"] == load_train_config(FULL, SMOKE).training.max_steps


def test_lora_arguments(full):
    assert full.lora_kwargs() == {
        "r": 16,
        "lora_alpha": 32,
        "lora_dropout": 0.05,
        "target_modules": ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        "bias": "none",
        "task_type": "CAUSAL_LM",
    }


def test_generation_is_greedy_without_sampling_or_penalty(full):
    assert full.generation_kwargs() == {"do_sample": False, "num_beams": 1, "repetition_penalty": 1.0, "max_new_tokens": 64}


def test_max_length_is_p99_capped():
    lengths = list(range(1, 101))
    assert max_length_for(lengths, cap=512) == 100
    assert max_length_for([600] * 100, cap=512) == 512
    assert max_length_for([10] * 97 + [300] * 3, cap=512) == 300
    assert max_length_for([10] * 99 + [300], cap=512) == 13


FOLLOWUP = CONFIGS / "lora-0.5b-followup.yaml"


def test_data_defaults_to_the_e1_splits(full):
    assert full.data.train == ["train"] and full.data.validation == ["validation"]


def test_followup_config_differs_from_e1_only_in_data_and_batch(full):
    followup = load_train_config(FOLLOWUP)
    assert followup.data.train == ["train", "train_followup"]
    assert followup.data.validation == ["validation", "validation_followup"]
    t, e1 = followup.training, full.training
    assert (t.batch_size, t.grad_accum, t.eval_batch_size) == (2, 4, 4)
    assert t.batch_size * t.grad_accum == e1.batch_size * e1.grad_accum
    same = {"data": True, "training": {"batch_size": True, "grad_accum": True, "eval_batch_size": True}}
    assert followup.model_dump(exclude=same) == full.model_dump(exclude=same)


@pytest.mark.parametrize("data", [{"train": ["test"]}, {"train": []}, {"validation": ["test_followup"]}])
def test_data_accepts_only_train_and_validation_splits(full, data):
    with pytest.raises(ValidationError):
        TrainConfig.model_validate(full.model_dump() | {"data": data})
