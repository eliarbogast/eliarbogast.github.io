"""Export a stack of 2D grids for the <frame-player> component.

Works with NumPy or JAX arrays (anything np.asarray accepts):

    from _tools.frames import export_frames
    export_frames(frames, "posts/my-post/frames/run.json")

`frames` has shape (T, H, W). Booleans become 0/255; floats are clipped to
[vmin, vmax] and scaled to 0..255, which suits NCA alpha channels or Lenia states.
"""
from __future__ import annotations

import base64
import json
from pathlib import Path

import numpy as np


def to_uint8(frames, vmin: float = 0.0, vmax: float = 1.0) -> np.ndarray:
    a = np.asarray(frames)
    if a.ndim != 3:
        raise ValueError(f"expected shape (T, H, W), got {a.shape}")
    if a.dtype == np.bool_:
        return a.astype(np.uint8) * 255
    if a.dtype == np.uint8:
        return a
    scaled = (np.clip(a.astype(np.float64), vmin, vmax) - vmin) / (vmax - vmin)
    return np.round(scaled * 255).astype(np.uint8)


def export_frames(frames, path: str | Path, vmin: float = 0.0, vmax: float = 1.0) -> Path:
    """Write frames as JSON {t, h, w, data: base64 uint8}. Returns the path."""
    a = to_uint8(frames, vmin, vmax)
    t, h, w = a.shape
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {"t": t, "h": h, "w": w, "data": base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()}
    path.write_text(json.dumps(payload))
    return path
