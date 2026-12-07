"""Reference-look grade: punchy warm colour, soft bloom, gentle vignette, optional dutch tilt."""
from PIL import Image, ImageEnhance, ImageFilter, ImageChops, ImageDraw
import numpy as np
def grade(im, tilt=0.0):
    im = im.convert('RGB')
    if tilt:
        w, h = im.size; z = 1 + abs(tilt) * 0.035
        im = im.rotate(tilt, resample=Image.BICUBIC, expand=False)
        cw, ch = int(w / z), int(h / z); im = im.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2)).resize((w, h), Image.LANCZOS)
    im = ImageEnhance.Color(im).enhance(1.28); im = ImageEnhance.Contrast(im).enhance(1.10)
    a = np.asarray(im).astype(np.float32); a[..., 0] *= 1.04; a[..., 2] *= 0.97      # warm
    glow = np.asarray(im.filter(ImageFilter.GaussianBlur(im.size[0] / 50))).astype(np.float32)
    a = 255 - (255 - a) * (255 - np.clip(glow - 70, 0, 255) * 0.35) / 255               # screen bloom
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w * 0.75)) ** 2 + ((yy - h / 2) / (h * 0.7)) ** 2)
    a *= (1 - 0.28 * np.clip(d - 0.45, 0, 1) ** 1.5)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
