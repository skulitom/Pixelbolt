"""Compatibility entry for the organic showcase. Use the bundled importer."""
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here if (here/"pixelbolt_paper2d.py").exists() else here.parents[1]/"src"))
import pixelbolt_paper2d as importer


def main(argv):
    return importer.main([*argv, "--sockets"])


if __name__ == "__main__":
    main(sys.argv)
