"""Train and evaluate separate food classification, foreground segmentation and portion baselines."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision.models import mobilenet_v3_small, MobileNet_V3_Small_Weights

TASKS = ("classify", "segment", "portion")


def rgb_tensor(path, size):
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError(f"Cannot decode {path}")
    image = cv2.cvtColor(cv2.resize(image, (size, size), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
    value = torch.from_numpy(image.transpose(2, 0, 1).copy()).float() / 255
    return (value - torch.tensor([.485, .456, .406])[:, None, None]) / torch.tensor([.229, .224, .225])[:, None, None]


class Meals(Dataset):
    def __init__(self, root, rows, size, labels, task):
        self.root, self.size, self.labels, self.task = root, size, labels, task
        self.rows = [r for r in rows if task == "classify" or r["mask" if task == "segment" else "grams"] is not None]

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        row = self.rows[index]
        image = rgb_tensor(self.root / row["image"], self.size)
        if self.task == "classify":
            target = torch.tensor(self.labels.index(row["label"]), dtype=torch.long)
        elif self.task == "segment":
            mask = cv2.imread(str(self.root / row["mask"]), cv2.IMREAD_GRAYSCALE)
            if mask is None:
                raise ValueError(f"Cannot decode {row['mask']}")
            target = torch.from_numpy((cv2.resize(mask, (self.size, self.size), interpolation=cv2.INTER_NEAREST) > 0)
                                      .astype(np.float32)).unsqueeze(0)
        else:
            target = torch.tensor(np.log1p(row["grams"]), dtype=torch.float32)
        return image, target


def model_for(task, classes, pretrained=False):
    weights = MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    body = mobilenet_v3_small(weights=weights)
    if task == "segment":
        return nn.Sequential(body.features, nn.Conv2d(576, 32, 3, padding=1), nn.ReLU(),
                             nn.Conv2d(32, 1, 1), nn.Upsample(scale_factor=32, mode="bilinear", align_corners=False))
    width = body.classifier[-1].in_features
    body.classifier[-1] = nn.Linear(width, classes if task == "classify" else 1)
    return body if task == "classify" else nn.Sequential(body, nn.Flatten(start_dim=0))


def score(model, rows, device, task):
    model.eval()
    values = []
    with torch.inference_mode():
        for image, target in rows:
            estimate = model(image.to(device)).cpu()
            if task == "classify":
                values.extend((estimate.argmax(dim=1) == target).float().tolist())
            elif task == "segment":
                predicted, truth = estimate > 0, target > .5
                intersection = (predicted & truth).flatten(1).sum(1)
                union = (predicted | truth).flatten(1).sum(1)
                values.extend(torch.where(union > 0, intersection / union.clamp_min(1), 1.).tolist())
            else:
                values.extend((torch.expm1(estimate).clamp(min=0) - torch.expm1(target)).abs().tolist())
    key = {"classify": "top1_accuracy", "segment": "mean_iou", "portion": "mae_grams"}[task]
    return {"count": len(values), key: float(np.mean(values)) if values else None}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=["train", "evaluate", "export"])
    p.add_argument("task", choices=TASKS)
    p.add_argument("root", type=Path)
    p.add_argument("manifest", type=Path)
    p.add_argument("checkpoint", type=Path)
    p.add_argument("--config", type=Path, default=Path(__file__).with_name("config.json"))
    p.add_argument("--output", type=Path)
    args = p.parse_args()
    split = json.loads(args.manifest.read_text(encoding="utf-8"))
    config = json.loads(args.config.read_text(encoding="utf-8-sig"))
    if args.action != "train":
        checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
        if checkpoint["task"] != args.task:
            p.error("Checkpoint task does not match")
        config, labels = checkpoint["config"], checkpoint["labels"]
    else:
        labels = sorted({r["label"] for r in split["train"]})
        unseen = set(r["label"] for mode in ("validation", "test") for r in split[mode]) - set(labels)
        if unseen and args.task == "classify":
            p.error(f"Classes missing from training data: {sorted(unseen)}")
    if config["size"] % 32:
        p.error("Image size must be a multiple of 32")
    torch.manual_seed(config["seed"])
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = model_for(args.task, len(labels), args.action == "train" and config["pretrained_backbone"]).to(device)
    if args.action != "train":
        model.load_state_dict(checkpoint["weights"])
    load = lambda name, shuffle=False: DataLoader(Meals(args.root, split[name], config["size"], labels, args.task),
                                                 batch_size=config["batch_size"], shuffle=shuffle)
    if args.action == "export":
        if not args.output:
            p.error("--output is required to export")
        sample = torch.zeros(1, 3, config["size"], config["size"])
        torch.jit.trace(model.cpu().eval(), sample).save(str(args.output))
        print({"model": str(args.output), "task": args.task, "labels": labels, "size": config["size"]})
    elif args.action == "evaluate":
        print(score(model, load("test"), device, args.task))
    else:
        training = load("train", True)
        loss = {"classify": nn.CrossEntropyLoss(), "segment": nn.BCEWithLogitsLoss(), "portion": nn.SmoothL1Loss()}[args.task]
        optimizer = torch.optim.AdamW(model.parameters(), lr=config["learning_rate"])
        for epoch in range(config["epochs"]):
            model.train()
            for image, target in training:
                optimizer.zero_grad(set_to_none=True)
                loss(model(image.to(device)), target.to(device)).backward()
                optimizer.step()
            print({"epoch": epoch + 1, "validation": score(model, load("validation"), device, args.task)})
        torch.save({"task": args.task, "labels": labels, "config": config, "weights": model.state_dict()}, args.checkpoint)


if __name__ == "__main__":
    main()
