# Road Surface Inspector

Load a road photo, use connected-component segmentation to find dark candidate areas, refine the mask with the paint and erase tools, then export a grayscale PNG and a JSON inspection report. The browser pipeline is a configurable signal-processing method. Lighting and shadows can affect its output. Images and annotations stay on the device.

Run `python3 -m http.server 8000 --directory dist` and open localhost port 8000. The static app and sample road work offline. Render can deploy this repository using `render.yaml`.

## YOLOv8 and U-Net

Train on your own authorized detection dataset YAML or paired binary masks. The supplied scripts require Python and dependencies. On supported Mac systems, the U-Net script can use `--device mps` if PyTorch reports MPS available. CPU is the default. The YOLO script downloads starting weights when they are absent. The original training data and weights are unavailable in this package.

```sh
python -m pip install -r vision/requirements.txt
python vision/potholes.py detect dataset.yaml --epochs 50
python vision/potholes.py segment dataset --epochs 50
```

For U-Net arrange paired files under `train/images`, `train/masks`, `val/images` and `val/masks`. Masks use PNG with the matching image stem. Paint and export in the browser to produce binary masks.

## Offline on macOS

Open Terminal in this folder and run `bash Run-on-Mac.command`. Visit
`http://127.0.0.1:8043` in your browser. Press Ctrl+C in Terminal to stop.
Python 3 is the only requirement for the browser app. Install it before
going offline if it is unavailable on your Mac.
