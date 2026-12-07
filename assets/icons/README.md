# Original Habits icons

`habits.json` preserves all 84 original IDs, names and vector command strings
from Habits commit `546abd2e4f7fa6889cceedcc75d09bed83285d04`.
`habits.png` is a lossless white alpha atlas with 64×64 cells derived from those
paths, preserving multipart shapes, even-odd fill, stroke widths, caps and joins.
The host tints the alpha mask with the habit's selected color.

CairoSVG was used once to convert the paths during development; Cairo is not
shipped or linked. Current hosts render the PNG through optional image modules.
The retained vector commands permit direct vector rendering later; enlarging
the current atlas beyond its source resolution has the usual raster limit.
