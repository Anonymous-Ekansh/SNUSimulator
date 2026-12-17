"""Rebuild local review sheets. Cached frames and sources stay out of dist."""
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1] / "research"
CACHE = ROOT / "video-frames"


def extract(source, folder, selector, pattern):
    directory = CACHE / folder
    directory.mkdir(parents=True, exist_ok=True)
    if any(directory.glob("*.jpg")):
        return
    subprocess.run([
        "ffmpeg", "-loglevel", "error", "-i", str(ROOT / source),
        "-vf", f"select='{selector}',scale=640:-2", "-fps_mode", "vfr",
        "-frame_pts", "1", "-enc_time_base", "1:1000", str(directory / pattern)
    ], check=True)


def sheet(i, files):
    width, columns = (150, 8) if i else (340, 3)
    height = int(.6 * width)
    canvas = Image.new("RGB", (columns * width, height * ((len(files)+columns-1)//columns)))
    last, count = None, 0
    for file in files:
        im = Image.open(file).convert("RGB")
        im.thumbnail((width, height))
        if last and im.size == last.size:
            difference = ImageChops.difference(im, last)
            if sum(ImageStat.Stat(difference).mean) < 17:
                continue
        last = im
        x, y = count % columns * width, count // columns * height
        canvas.paste(im, (x, y))
        caption = str(int(file.stem)/1000) if i >= 2 else file.stem
        ImageDraw.Draw(canvas).text((x, y), caption, fill="yellow", stroke_width=1, stroke_fill="black")
        count += 1
    if count:
        canvas.crop((0, 0, columns*width, height*((count+columns-1)//columns))).save(
            CACHE / f"review{i}.jpg", quality=85)


if __name__ == "__main__":
    CACHE.mkdir(exist_ok=True)
    if not list(CACHE.glob("frame-*.jpg")):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(ROOT / "3dwalkthrough.mp4"),
                        "-vf", "fps=1/4:start_time=0,scale=960:-2", str(CACHE / "frame-%03d.jpg")], check=True)
    extract("realrecordedvideo.mp4", "current", "isnan(prev_selected_t)+gte(t-prev_selected_t,3)+gt(scene,0.27)", "%07d.jpg")
    extract("3dwalkthrough.mp4", "cuts", "gt(scene,0.16)", "%07d.jpg")
    for index, pattern in enumerate(["photos/*", "video-frames/frame-*.jpg",
                                     "video-frames/current/*.jpg", "video-frames/cuts/*.jpg"]):
        sheet(index, sorted(p for p in ROOT.glob(pattern) if p.suffix.lower() in {".png", ".jpeg", ".jpg"}))
