import shutil
import sys
import urllib.request
from pathlib import Path

RAW_DIR = Path(__file__).resolve().parent.parent / "_raw"
METRICA_BASE_URL = "https://raw.githubusercontent.com/metrica-sports/sample-data/master/data"
METRICA_CSV_GAMES = ("1", "2")


def metrica_files(game: str) -> dict[str, str]:
    prefix = f"Sample_Game_{game}/Sample_Game_{game}"
    return {
        "home": f"{prefix}_RawTrackingData_Home_Team.csv",
        "away": f"{prefix}_RawTrackingData_Away_Team.csv",
        "events": f"{prefix}_RawEventsData.csv",
    }


def metrica_path(game: str, kind: str) -> Path:
    return RAW_DIR / "metrica" / Path(metrica_files(game)[kind]).name


def download(url: str, destination: Path) -> None:
    if destination.exists():
        print(f"already have {destination.name}")
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    partial = destination.with_suffix(destination.suffix + ".part")
    print(f"downloading {destination.name}")
    with urllib.request.urlopen(url) as response, open(partial, "wb") as out:
        shutil.copyfileobj(response, out)
    partial.rename(destination)


def fetch_metrica(games=METRICA_CSV_GAMES) -> None:
    for game in games:
        for kind, file in metrica_files(game).items():
            download(f"{METRICA_BASE_URL}/{file}", metrica_path(game, kind))


if __name__ == "__main__":
    fetch_metrica(sys.argv[1:] or METRICA_CSV_GAMES)
