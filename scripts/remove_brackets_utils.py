#!/usr/bin/env python3
"""Remove bracket generators (lines 181-510) from utils.ts."""

from pathlib import Path

FILE = Path("/home/z/my-project/src/lib/utils.ts")
lines = FILE.read_text().splitlines(keepends=True)

# Find the start: line 181 (1-indexed) = index 180 — the comment "/** Generate single-elimination bracket from participant names */"
# Find the end: line 510 (1-indexed) = index 509 — the closing "}" of generateDoubleElimBracket
# Then line 511 (index 510) is the blank line, line 512 (index 511) is the comment "/** Validate UPI ID */", line 513 starts isValidUpiId

# Verify the boundaries
assert "Generate single-elimination bracket" in lines[180], f"Unexpected line 181: {lines[180]!r}"
assert lines[509].strip() == "}", f"Unexpected line 510: {lines[509]!r}"
assert "Validate UPI ID" in lines[511], f"Unexpected line 512: {lines[511]!r}"

# Keep lines 0-179 (up to and including the empty line after getGameIcon), then jump to line 512 onwards (UPI comment + isValidUpiId onwards)
new_lines = lines[:180] + lines[511:]
FILE.write_text("".join(new_lines))
print(f"Removed {511 - 180} lines (bracket generators). New file: {len(new_lines)} lines.")
