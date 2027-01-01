#!/usr/bin/env python3
"""
Automated packaging script for CineTab.
Produces:
  - dist/cinetab-extension-v{version}.zip  (Chrome Web Store upload ready)
  - dist/site/                             (static companion website + Theme Studio)
"""
import hashlib
import json
import os
import shutil
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT_DIR = os.path.join(ROOT, "extension")
SITE_DIR = os.path.join(ROOT, "site")
DIST_DIR = os.path.join(ROOT, "dist")
DIST_SITE = os.path.join(DIST_DIR, "site")

SKIP_NAMES = {".DS_Store", "Thumbs.db", "__pycache__"}


def build():
    os.makedirs(DIST_DIR, exist_ok=True)

    with open(os.path.join(EXT_DIR, "manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    version = manifest["version"]

    # 1. Package Chrome Extension .zip
    zip_path = os.path.join(DIST_DIR, f"cinetab-extension-v{version}.zip")
    if os.path.exists(zip_path):
        os.remove(zip_path)

    file_count = 0
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for dirpath, dirnames, filenames in os.walk(EXT_DIR):
            dirnames[:] = [d for d in sorted(dirnames) if d not in SKIP_NAMES]
            for fname in sorted(filenames):
                if fname in SKIP_NAMES or fname.endswith(".map"):
                    continue
                full_path = os.path.join(dirpath, fname)
                rel_path = os.path.relpath(full_path, EXT_DIR)
                zf.write(full_path, rel_path)
                file_count += 1

    zip_mb = os.path.getsize(zip_path) / (1024 * 1024)
    sha256 = hashlib.sha256()
    with open(zip_path, "rb") as zf_in:
        for chunk in iter(lambda: zf_in.read(65536), b""):
            sha256.update(chunk)
    digest = sha256.hexdigest()
    sha_path = f"{zip_path}.sha256"
    with open(sha_path, "w", encoding="utf-8") as sf:
        sf.write(f"{digest}  {os.path.basename(zip_path)}\n")

    print(f"[OK] Extension packaged: {zip_path} ({file_count} files, {zip_mb:.2f} MB)")
    print(f"[OK] SHA-256 checksum:   {digest}")

    # 2. Copy static Companion Website + Theme Studio into dist/site/
    if os.path.exists(DIST_SITE):
        shutil.rmtree(DIST_SITE)
    shutil.copytree(
        SITE_DIR,
        DIST_SITE,
        ignore=shutil.ignore_patterns(*SKIP_NAMES),
    )
    print(f"[OK] Companion site staged: {DIST_SITE}")


if __name__ == "__main__":
    build()
