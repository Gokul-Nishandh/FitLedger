"""Validate/split measured food photos. Output has paths relative to the dataset root."""
import argparse
import csv
import hashlib
import json
from pathlib import Path


def read_annotations(root, source):
    with source.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            if row.get("consent", "").strip().lower() != "yes":
                continue
            if not row.get("meal_id", "").strip() or not row.get("label", "").strip():
                raise ValueError("Each included photo needs a meal_id and label")
            for field in ("image", "mask"):
                if row.get(field):
                    path = (root / row[field]).resolve()
                    if not path.is_relative_to(root) or not path.is_file():
                        raise ValueError(f"Missing or invalid {field} for {row['meal_id']}")
            if not row.get("image"):
                raise ValueError("An image is required")
            grams = float(row["grams"]) if row.get("grams") else None
            if grams is not None and not 0 < grams <= 10000:
                raise ValueError("Measured grams must be between 0 and 10,000")
            yield {"image": row["image"], "mask": row.get("mask") or None, "label": row["label"],
                   "grams": grams, "meal_id": row["meal_id"]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("root", type=Path)
    p.add_argument("source", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    rows = list(read_annotations(args.root.resolve(), args.source))
    if not rows:
        p.error("No usable consented images")
    groups = {key: [] for key in ("train", "validation", "test")}
    for row in rows:
        value = int(hashlib.sha256(row["meal_id"].encode()).hexdigest()[:8], 16) / 2**32
        groups["train" if value < .75 else "validation" if value < .9 else "test"].append(row)
    args.output.write_text(json.dumps(groups, indent=2), encoding="utf-8")
    print({key: len(value) for key, value in groups.items()})


if __name__ == "__main__":
    main()
