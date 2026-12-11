"""Compare saved provider and baseline predictions on the same held-out meal IDs."""
import argparse
import json
from pathlib import Path
from statistics import mean


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def metrics(truth, predictions):
    labels, grams = [], []
    for key, row in truth.items():
        prediction = predictions.get(key, {})
        if row.get("label"):
            labels.append(row["label"].casefold() == str(prediction.get("label", "")).casefold())
        if row.get("grams") is not None and isinstance(prediction.get("grams"), (int, float)):
            grams.append(abs(row["grams"] - prediction["grams"]))
    return {"accuracy": mean(labels) if labels else None, "portion_mae_grams": mean(grams) if grams else None,
            "label_count": len(labels), "matched_portion_count": len(grams), "coverage": sum(key in predictions for key in truth)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for name in ("truth", "baseline", "provider"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    truth = read(args.truth)
    print(json.dumps({name: metrics(truth, read(getattr(args, name))) for name in ("baseline", "provider")}, indent=2))
