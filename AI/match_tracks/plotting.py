from .settings import STANDARD_PITCH_LENGTH_M, STANDARD_PITCH_WIDTH_M


def draw_pitch(ax, length_m: float = STANDARD_PITCH_LENGTH_M, width_m: float = STANDARD_PITCH_WIDTH_M) -> None:
    ax.plot([0, length_m, length_m, 0, 0], [0, 0, width_m, width_m, 0], color="grey", lw=1)
    ax.plot([length_m / 2, length_m / 2], [0, width_m], color="grey", lw=1)
    ax.set_xlim(-3, length_m + 3)
    ax.set_ylim(width_m + 3, -3)
    ax.set_aspect("equal")
    ax.set_xticks([])
    ax.set_yticks([])
