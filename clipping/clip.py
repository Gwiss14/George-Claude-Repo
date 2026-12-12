#!/usr/bin/env python3
"""Entry point: python3 clipping/clip.py <command>. See clipping/README.md."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clipper.cli import main  # noqa: E402

main()
