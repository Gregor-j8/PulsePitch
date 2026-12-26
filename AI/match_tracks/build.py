from pathlib import Path

from .sources import metrica
from .sources.fetch import METRICA_CSV_GAMES, fetch_metrica
from .tracks import MatchTracks

TRACKS_DIR = Path(__file__).resolve().parent / "_processed" / "tracks"


def build_metrica_tracks(rebuild: bool = False) -> list[Path]:
    fetch_metrica()
    paths = []
    for game in METRICA_CSV_GAMES:
        path = TRACKS_DIR / f"{metrica.SOURCE}_{game}.npz"
        if rebuild or not path.exists():
            metrica.load_match(game).save(path)
            print(f"built {path.name}")
        paths.append(path)
    return paths


def load_all_tracks(directories: list[Path] = (TRACKS_DIR,)) -> list[MatchTracks]:
    return [MatchTracks.load(path) for directory in directories for path in sorted(Path(directory).glob("*.npz"))]


if __name__ == "__main__":
    import sys
    build_metrica_tracks(rebuild="--rebuild" in sys.argv)
