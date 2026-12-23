#!/usr/bin/env python3
"""Upload Xmas ornament images to B2 storage."""
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app.storage import upload_file, media_url

ASSET_DIR = Path('/mnt/storage/dad-estate/staging/proggy-investigation/xmas-assets/images')
PREFIX = 'xmas'

CONTENT_TYPES = {
    '.png': 'image/png',
    '.ico': 'image/x-icon',
}


def upload_assets():
    for path in sorted(ASSET_DIR.iterdir()):
        if path.is_file():
            ext = path.suffix.lower()
            key = f"{PREFIX}/{path.name}"
            content_type = CONTENT_TYPES.get(ext, 'application/octet-stream')
            data = path.read_bytes()
            upload_file(data, key, content_type)
            print(f"{path.name} -> {media_url(key)}")


if __name__ == "__main__":
    upload_assets()
