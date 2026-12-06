#!/usr/bin/env python3

import argparse
import os
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile


TITLE = "A" * 52
NORMALIZED_TITLE = TITLE.lower()
SHORT_TITLE = "bb"
ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "makehelp.c"
TIMEOUT_SECONDS = 30


class SetupFailure(Exception):
    pass


def parse_args():
    parser = argparse.ArgumentParser(
        description="Run the makehelp fixed-buffer ASan fixture."
    )
    parser.add_argument(
        "--expect",
        choices=("clean", "overflow"),
        default="clean",
        help="expect clean behavior or reproduce the original ASan overflow",
    )
    return parser.parse_args()


def print_report(command, status, stdout, stderr, report_paths):
    print("command:", shlex.join(command))
    print("status:", status)
    print("stdout:", stdout)
    print("stderr:", stderr)
    print("asan_report_paths:")
    if report_paths:
        for report_path in report_paths:
            print("  " + str(report_path))
    else:
        print("  none")


def compile_makehelp(build_dir):
    executable = build_dir / "makehelp"
    command = [
        "cc",
        "-O1",
        "-g3",
        "-fsanitize=address",
        "-fno-omit-frame-pointer",
        "-o",
        str(executable),
        str(SOURCE),
    ]
    environment = os.environ.copy()
    environment["CFLAGS"] = "-O1 -g3 -fsanitize=address"
    try:
        result = subprocess.run(
            command,
            cwd=str(ROOT),
            env=environment,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=TIMEOUT_SECONDS,
            check=False,
        )
    except FileNotFoundError as error:
        raise SetupFailure("C compiler 'cc' was not found") from error
    except subprocess.TimeoutExpired as error:
        raise SetupFailure("makehelp ASan compilation timed out") from error
    return executable, command, result


def create_fixture(fixture_dir):
    helpfiles_dir = fixture_dir / "helpfiles"
    helpfiles_dir.mkdir()
    usermanual = fixture_dir / "usermanual"
    fixture = (
        "-\n"
        + "BB     First title\n"
        + "BB section\n"
        + "\tBB body\n"
        + "-\n"
        + TITLE
        + "     Overlong title\n"
        + "A section\n"
        + "\tA body\n"
        + "-\n"
    )
    usermanual.write_text(fixture, encoding="ascii")


def run_makehelp(executable, fixture_dir, report_base):
    command = [str(executable)]
    environment = os.environ.copy()
    environment["ASAN_OPTIONS"] = (
        "detect_leaks=0:abort_on_error=1:log_path="
        + str(report_base)
    )
    try:
        return subprocess.run(
            command,
            cwd=str(fixture_dir),
            env=environment,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=TIMEOUT_SECONDS,
            check=False,
        )
    except subprocess.TimeoutExpired as error:
        raise SetupFailure("makehelp ASan fixture timed out") from error


def find_report_paths(report_base):
    return sorted(report_base.parent.glob(report_base.name + ".*"))


def read_report_text(report_paths):
    report_text = []
    for report_path in report_paths:
        report_text.append(
            report_path.read_text(encoding="utf-8", errors="replace")
        )
    return "\n".join(report_text)


def append_sorted_help_index(fixture_dir):
    helptemp_path = fixture_dir / "helptemp"
    contents_path = fixture_dir / "helpfiles" / "HELPCONTENTS"
    environment = os.environ.copy()
    environment["LC_ALL"] = "C"
    try:
        helptemp_text = helptemp_path.read_text(
            encoding="ascii",
            errors="replace",
        )
        sort_result = subprocess.run(
            ["sort"],
            cwd=str(fixture_dir),
            env=environment,
            input=helptemp_text,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=TIMEOUT_SECONDS,
            check=False,
        )
    except FileNotFoundError as error:
        raise SetupFailure("sort command was not found") from error
    except subprocess.TimeoutExpired as error:
        raise SetupFailure("help index sort timed out") from error

    if sort_result.returncode != 0:
        raise SetupFailure(
            "help index sort failed: " + sort_result.stderr
        )

    with contents_path.open("a", encoding="ascii") as contents:
        contents.write(sort_result.stdout)
    return sort_result.stdout


def main():
    args = parse_args()
    with tempfile.TemporaryDirectory(
        prefix="ucblogo-makehelp-asan-"
    ) as temporary_name:
        build_dir = Path(temporary_name)
        try:
            executable, compile_command, compile_result = compile_makehelp(
                build_dir
            )
        except SetupFailure as error:
            print("setup_failure:", str(error))
            print("status: unavailable")
            print("command: unavailable")
            print("stdout: ")
            print("stderr: ")
            print("asan_report_paths:")
            print("  none")
            return 2

        if compile_result.returncode != 0:
            print("setup_failure: makehelp ASan compilation failed")
            print_report(
                compile_command,
                compile_result.returncode,
                compile_result.stdout,
                compile_result.stderr,
                [],
            )
            return 2

        fixture_dir = build_dir / "fixture"
        fixture_dir.mkdir()
        try:
            create_fixture(fixture_dir)
        except OSError as error:
            print("setup_failure:", str(error))
            return 2

        report_base = build_dir / "makehelp-asan.log"
        try:
            run_result = run_makehelp(
                executable,
                fixture_dir,
                report_base,
            )
        except SetupFailure as error:
            print("setup_failure:", str(error))
            print("status: unavailable")
            print("command:", shlex.join([str(executable)]))
            print("stdout: ")
            print("stderr: ")
            print("asan_report_paths:")
            print("  none")
            return 2

        report_paths = find_report_paths(report_base)
        report_text = read_report_text(report_paths)
        combined = (
            run_result.stdout
            + "\n"
            + run_result.stderr
            + "\n"
            + report_text
        )
        print_report(
            [str(executable)],
            run_result.returncode,
            run_result.stdout,
            run_result.stderr,
            report_paths,
        )

        if args.expect == "overflow":
            if run_result.returncode == 0:
                print(
                    "failure: makehelp exited 0; "
                    "the original overflow was not reproduced"
                )
                return 1
            if (
                "AddressSanitizer" not in combined
                or "global-buffer-overflow" not in combined
                or "makehelp.c" not in combined
            ):
                print(
                    "setup_failure: no makehelp.c "
                    "global-buffer-overflow ASan report"
                )
                return 2
            print("pass: original makehelp global-buffer-overflow reproduced")
            return 0

        if run_result.returncode != 0:
            print(
                "failure: fixed makehelp must exit 0; "
                "return status was " + str(run_result.returncode)
            )
            return 1
        if "AddressSanitizer" in combined:
            print("failure: makehelp emitted an AddressSanitizer report")
            return 1

        required_paths = [
            fixture_dir / "helptemp",
            fixture_dir / "helpfiles" / "HELPCONTENTS",
            fixture_dir / "helpfiles" / "ALL_NAMES",
        ]
        missing_paths = [
            str(path) for path in required_paths if not path.is_file()
        ]
        if missing_paths:
            print(
                "failure: missing required output:",
                ", ".join(missing_paths),
            )
            return 1

        try:
            sorted_output = append_sorted_help_index(fixture_dir)
        except SetupFailure as error:
            print("setup_failure:", str(error))
            return 2

        sorted_lines = sorted_output.splitlines()
        if (
            NORMALIZED_TITLE not in sorted_lines
            or SHORT_TITLE not in sorted_lines
        ):
            print("failure: sorted help index is missing expected titles")
            print("sorted_output:")
            print(sorted_output)
            return 1
        if (
            sorted_lines.index(NORMALIZED_TITLE)
            >= sorted_lines.index(SHORT_TITLE)
        ):
            print("failure: sorted help index is not in C locale order")
            return 1

        title_misses = []
        for output_path in required_paths:
            if not output_path.is_file():
                continue
            output_text = output_path.read_text(
                encoding="utf-8",
                errors="replace",
            )
            if NORMALIZED_TITLE not in output_text:
                title_misses.append(str(output_path))
        if title_misses:
            print(
                "failure: overlong title missing or truncated:",
                ", ".join(title_misses),
            )
            return 1

        print("pass: makehelp generated complete, clean help indexes")
        return 0


if __name__ == "__main__":
    sys.exit(main())
