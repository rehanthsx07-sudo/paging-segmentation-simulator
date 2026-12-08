# Paging & Segmentation Simulator

An OS mini project that shows how logical addresses are translated to physical addresses.

## Features
- **Paging:** configurable memory, page and process sizes; random frame allocation; page table; step-by-step address translation; internal fragmentation.
- **Segmentation:** editable segment table (base, limit); memory map; limit check with segmentation fault; external fragmentation (holes).

## Run
Open `index.html` in a browser, or use the VS Code "Live Server" extension (right-click `index.html` > Open with Live Server). No installation needed.

## Files
- `index.html`: page structure
- `style.css`: styling (light and dark mode)
- `script.js`: simulation logic

## Formulas
- Paging: page = floor(address / page size); offset = address mod page size; physical = frame x page size + offset
- Segmentation: if offset < limit then physical = base + offset, else trap
