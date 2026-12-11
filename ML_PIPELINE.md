# Food recognition research

This optional Python project is independent of the production meal scanner. It supports a MobileNet classifier, a lightweight foreground segmentation baseline, and a single-image portion regressor. The portion regressor learns dataset-specific scale and cannot establish size from an uncalibrated image. For a stronger experiment, collect multiple views and measured plate dimensions.

## Dataset

Provide a UTF-8 CSV with `meal_id,image,mask,label,grams,consent`. Paths are relative to the dataset directory. The mask is an optional grayscale image with foreground pixels greater than zero. Grams are optional except for portion training. Only explicitly consented rows are included. Reuse the same meal ID for all photos of one meal; use a shared group ID for tightly related source images where leakage is possible. Verify source licensing and redistribution terms before using public datasets. [Food-101](https://data.vision.ee.ethz.ch/cvl/datasets_extra/food-101/) · [Nutrition5k](https://github.com/google-research-datasets/Nutrition5k) · [FoodSeg103](https://github.com/LARC-CMU-SMU/FoodSeg103)

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r ml/requirements.txt
.venv\Scripts\python.exe ml/prepare.py data annotations.csv manifest.json
.venv\Scripts\python.exe ml/train.py train classify data manifest.json classifier.pt
.venv\Scripts\python.exe ml/train.py evaluate classify data manifest.json classifier.pt
.venv\Scripts\python.exe ml/train.py export classify data manifest.json classifier.pt --output classifier.torchscript
.venv\Scripts\python.exe ml/inference.py classifier.pt data/example.jpg
```

Use `segment` and `portion` as the task to train their condition-specific checkpoints. Compare top-1 accuracy, mean intersection over union and mean absolute error in grams on held-out images. For provider comparisons, use `python ml/compare.py truth.json baseline.json provider.json`. Each input is a JSON object keyed by the same held-out IDs, with `label` and `grams` as available. Gather provider predictions separately with consent. The evaluator reports matching and coverage. No trained weights or dataset performance metrics are included.
