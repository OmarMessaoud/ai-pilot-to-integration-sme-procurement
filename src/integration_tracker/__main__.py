"""Command line: python -m integration_tracker check <folder>
                python -m integration_tracker report <folder> -o report.html
"""
import argparse
import sys

from .loader import load_case
from .report import evaluate, to_html, to_text


def main(argv=None):
    parser = argparse.ArgumentParser(prog="integration_tracker")
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_check = sub.add_parser("check", help="print status, areas and fix-first list")
    p_check.add_argument("folder")
    p_report = sub.add_parser("report", help="write a one-page HTML report")
    p_report.add_argument("folder")
    p_report.add_argument("-o", "--output", required=True)
    args = parser.parse_args(argv)

    try:
        result = evaluate(load_case(args.folder))
    except (OSError, ValueError, KeyError) as err:
        print(f"Input error: {err}", file=sys.stderr)
        return 2

    if args.cmd == "check":
        print(to_text(result))
    else:
        with open(args.output, "w", encoding="utf-8") as fh:
            fh.write(to_html(result))
        print(f"Wrote {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
