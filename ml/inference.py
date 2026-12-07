"""Local inference interface for baseline checkpoints. Does not contact a provider."""
import argparse
import json
from pathlib import Path

import cv2
import torch

from train import TASKS, model_for, rgb_tensor


def predict(checkpoint_path, image, mask=None):
    checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
    task, labels, size = checkpoint["task"], checkpoint["labels"], checkpoint["config"]["size"]
    model = model_for(task, len(labels))
    model.load_state_dict(checkpoint["weights"])
    with torch.inference_mode():
        out = model.eval()(rgb_tensor(image, size)[None])
    if task == TASKS[0]:
        scores = out[0].softmax(0)
        index = scores.argmax().item()
        return {"label": labels[index], "confidence": float(scores[index])}
    if task == TASKS[1]:
        if mask:
            if not cv2.imwrite(str(mask), ((out[0, 0] > 0).numpy() * 255).astype("uint8")):
                raise ValueError("Mask could not be saved")
        return {"mask": str(mask) if mask else None, "foreground_fraction": float((out > 0).float().mean())}
    return {"grams": float(out.expm1().clamp(min=0)[0])}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("image", type=Path)
    parser.add_argument("--mask", type=Path)
    args = parser.parse_args()
    print(json.dumps(predict(args.checkpoint, args.image, args.mask)))
