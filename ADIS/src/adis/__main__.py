import argparse
import csv
import json
from pathlib import Path
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

def load_csv(path):
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames:
            raise ValueError("CSV must include a header row")
        return reader.fieldnames, list(reader)

def profile(path):
    fields, rows = load_csv(path)
    n = len(rows)
    columns = {}
    for field in fields:
        vals = [r.get(field, "") for r in rows]
        nonempty = [v for v in vals if v is not None and str(v).strip() != ""]
        columns[field] = {
            "non_null": len(nonempty),
            "null_or_empty": n - len(nonempty),
            "unique_nonempty": len(set(nonempty)),
            "sample_values": nonempty[:5],
        }
    serialized = [tuple((r.get(k) or "") for k in fields) for r in rows]
    duplicates = n - len(set(serialized))
    return {
        "file": str(path),
        "rows": n,
        "columns": len(fields),
        "duplicate_rows_exact": duplicates,
        "duplicate_rate_percent": round((duplicates / n * 100), 4) if n else None,
        "column_profile": columns,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
    }

def analyze_transactions(path):
    fields, rows = load_csv(path)
    required = {"transaction_id", "date", "type", "category", "amount"}
    missing = sorted(required - set(fields))
    if missing:
        raise ValueError("Missing required columns: " + ", ".join(missing))
    totals = {"income": Decimal("0"), "expense": Decimal("0")}
    invalid = []
    seen_ids = set()
    category_totals = {}
    for i, row in enumerate(rows, start=2):
        tid = (row.get("transaction_id") or "").strip()
        kind = (row.get("type") or "").strip().lower()
        try:
            amount = Decimal((row.get("amount") or "").strip())
            if not amount.is_finite() or amount < 0:
                raise InvalidOperation()
        except (InvalidOperation, AttributeError):
            invalid.append({"row": i, "reason": "amount must be a finite non-negative decimal"})
            continue
        if not tid:
            invalid.append({"row": i, "reason": "transaction_id is empty"})
            continue
        if tid in seen_ids:
            invalid.append({"row": i, "reason": "duplicate transaction_id"})
            continue
        if kind not in totals:
            invalid.append({"row": i, "reason": "type must be income or expense"})
            continue
        seen_ids.add(tid)
        totals[kind] += amount
        cat = (row.get("category") or "Uncategorized").strip() or "Uncategorized"
        category_totals.setdefault(cat, {"income": Decimal("0"), "expense": Decimal("0")})
        category_totals[cat][kind] += amount
    net = totals["income"] - totals["expense"]
    return {
        "currency": "UNSPECIFIED",
        "valid_transaction_count": len(seen_ids),
        "invalid_rows": invalid,
        "income_total": str(totals["income"]),
        "expense_total": str(totals["expense"]),
        "net_cash_movement_proxy": str(net),
        "category_totals": {k: {t: str(v) for t, v in vals.items()} for k, vals in category_totals.items()},
        "definitions": {
            "income_total": "Sum of valid rows with type=income",
            "expense_total": "Sum of valid rows with type=expense",
            "net_cash_movement_proxy": "income_total - expense_total; not accounting profit unless source definitions support that interpretation"
        },
        "generated_at_utc": datetime.now(timezone.utc).isoformat()
    }

def main():
    parser = argparse.ArgumentParser(prog="adis", description="ADIS data intelligence starter")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("profile")
    p.add_argument("file")
    a = sub.add_parser("analyze")
    a.add_argument("file")
    a.add_argument("--out", default="output")
    args = parser.parse_args()
    if args.command == "profile":
        print(json.dumps(profile(args.file), indent=2, ensure_ascii=False))
    else:
        result = analyze_transactions(args.file)
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=True)
        (out / "transaction_analysis.json").write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
        with (out / "category_totals.csv").open("w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(["category", "income", "expense"])
            for cat, vals in result["category_totals"].items():
                writer.writerow([cat, vals["income"], vals["expense"]])
        print(json.dumps({"status": "written", "output_dir": str(out), "valid_transactions": result["valid_transaction_count"], "invalid_rows": len(result["invalid_rows"])}, indent=2))

if __name__ == "__main__":
    main()
