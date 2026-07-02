#!/usr/bin/env python3
"""Remove unused imports from view files.

For each (file, identifier) pair in UNUSED_IMPORTS, verify the identifier
appears ONLY in import statements (not in the file body), then remove it
from the import list. If removing makes an import line empty, remove the
whole line. If it makes a multi-import line have only one identifier, keep
that one.
"""

import re
from pathlib import Path

# (file, identifier-to-remove)
UNUSED = [
    ("src/components/views/AchievementsView.tsx", "AnimatePresence"),
    ("src/components/views/AchievementsView.tsx", "formatCurrency"),
    ("src/components/views/AdminDashboardView.tsx", "getLiveTournamentStatus"),
    ("src/components/views/AdminMatchPricingView.tsx", "formatCurrency"),
    ("src/components/views/AuthView.tsx", "ChevronRight"),
    ("src/components/views/DailyChallengesView.tsx", "formatCurrency"),
    ("src/components/views/GameDetailView.tsx", "motion"),
    ("src/components/views/GameDetailView.tsx", "ChevronRight"),
    ("src/components/views/GameMatchesView.tsx", "formatCurrencyCompact"),
    ("src/components/views/GameModesView.tsx", "cn"),
    ("src/components/views/GameModesView.tsx", "formatCurrencyCompact"),
    ("src/components/views/GamingAddaView.tsx", "GAMING_ADDA_CARDS"),
    ("src/components/views/GamingAddaView.tsx", "formatCurrency"),
    ("src/components/views/LeaderboardView.tsx", "Crown"),
    ("src/components/views/MatchResultsView.tsx", "initials"),
    ("src/components/views/MyMatchesView.tsx", "formatCurrency"),
    ("src/components/views/PaymentSuccessView.tsx", "CheckCircle2"),
    ("src/components/views/ProfileCustomizeView.tsx", "motion"),
    ("src/components/views/ProfileView.tsx", "cn"),
    ("src/components/views/QRPaymentView.tsx", "XCircle"),
    ("src/components/views/WithdrawView.tsx", "ChevronLeft"),
    ("src/components/views/WithdrawView.tsx", "CheckCircle2"),
]

BASE = Path("/home/z/my-project")

def count_body_occurrences(text: str, ident: str) -> int:
    """Count occurrences of `ident` that are NOT in import lines."""
    lines = text.splitlines()
    count = 0
    in_import = False
    for line in lines:
        s = line.strip()
        # Detect import lines (single-line or start of multi-line)
        if s.startswith("import "):
            in_import = not s.endswith(";") and not ("}" in s and ";" in s)
            # Single-line import like: import { a, b } from "x";
            if s.endswith(";"):
                in_import = False
            # Check the line itself
            if ident in line:
                continue  # don't count
            continue
        if in_import:
            if ident in line:
                continue  # don't count
            if ";" in line or ("}" in line and "from" in line):
                in_import = False
            continue
        # Body line
        # Use word boundary to avoid counting substring matches
        count += len(re.findall(r"\b" + re.escape(ident) + r"\b", line))
    return count

def remove_identifier_from_import(text: str, ident: str) -> str:
    """Remove `ident` from any import statement in `text`."""
    lines = text.splitlines(keepends=True)
    out = []
    in_import = False
    for line in lines:
        s = line.strip()
        if s.startswith("import "):
            in_import = not s.endswith(";") and not ("}" in s and ";" in s)
            if s.endswith(";"):
                in_import = False
        elif in_import:
            if ";" in s or ("}" in s and "from" in s):
                in_import = False
        else:
            out.append(line)
            continue

        # We're in an import line — try to remove ident
        # Case 1: single-line `import { a, b, ident } from "x";`
        # Case 2: multi-line where ident is on its own line: `  ident,`
        # Case 3: multi-line where ident is with others: `  a, ident, b,`

        # Use regex to remove `ident` as a whole word, then clean up dangling commas
        new_line = re.sub(r"\b" + re.escape(ident) + r"\b", "", line)
        # Clean up: remove " ," or ", " or ",," patterns left behind
        # Remove empty groups like `{ , }` or `{ ,` etc.
        # Repeatedly normalize commas
        prev = None
        while prev != new_line:
            prev = new_line
            new_line = re.sub(r",\s*,", ",", new_line)
            new_line = re.sub(r"\{\s*,", "{", new_line)
            new_line = re.sub(r",\s*\}", "}", new_line)
            new_line = re.sub(r"\(\s*,", "(", new_line)
            new_line = re.sub(r",\s*\)", ")", new_line)

        # If the line is now just whitespace + comma, drop it
        if re.match(r"^\s*,?\s*$", new_line) and not s.startswith("import "):
            continue
        # If the entire import becomes `import { } from "x";` — drop it
        if re.match(r'^\s*import\s*\{\s*\}\s*from\s*["\'][^"\']+["\'];?\s*$', new_line):
            continue
        out.append(new_line)
    return "".join(out)

changed = 0
skipped = 0
for rel, ident in UNUSED:
    f = BASE / rel
    if not f.exists():
        print(f"SKIP (missing): {rel}")
        skipped += 1
        continue
    text = f.read_text()
    # Verify it's actually unused in the body
    body_count = count_body_occurrences(text, ident)
    if body_count > 0:
        print(f"SKIP (used {body_count}x in body): {rel} :: {ident}")
        skipped += 1
        continue
    new_text = remove_identifier_from_import(text, ident)
    if new_text != text:
        f.write_text(new_text)
        print(f"  removed {ident:25s} from {rel}")
        changed += 1
    else:
        print(f"  no-change {ident:25s} from {rel}")
        skipped += 1

print(f"\nDone. Changed {changed} imports, skipped {skipped}.")
