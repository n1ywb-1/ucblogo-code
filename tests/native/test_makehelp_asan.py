#!/usr/bin/env python3
"""Setup-valid ASan fixture for makehelp fixed-index buffers.

The script distinguishes missing tools and fixture setup from sanitizer
failures and behavioral failures. It can reproduce the original overflow or
validate the fixed source with the identical temporary fixture.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import os
from pathlib import Path
import shlex
import subprocess
import sys
from tempfile import TemporaryDirectory
from typing import Literal, Sequence, cast


TITLE = "A" * 52
NORMALIZED_TITLE = TITLE.lower()
SHORT_TITLE = "bb"
ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "makehelp.c"
TIMEOUT_SECONDS = 30


@dataclass(frozen=True)
class Arguments:
    """Parsed command-line options."""

    expect: Literal["clean", "overflow"]


class SetupFailure(Exception):
    """Raised when tools or fixture setup cannot be verified."""


def parse_args(argv: Sequence[str] | None = None) -> Arguments:
    """Parse command-line arguments."""
    parser = argparse.ArgumentParser(
        description="Run the makehelp fixed-buffer ASan fixture.",
    )
    parser.add_argument(
        "--expect",
        choices=("clean", "overflow"),
        default="clean",
        help="expect clean behavior or reproduce the original ASan overflow",
    )
    namespace = parser.parse_args(argv)
    return Arguments(
        expect=cast(
            Literal["clean", "overflow"],
            namespace.expect,
        ),
    )


def print_report(
    command: Sequence[str],
    status: int,
    stdout: str,
    stderr: str,
    report_paths: Sequence[Path],
) -> None:
    """Print exact command and process/report evidence."""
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


def print_unavailable_report(command: str, reason: str) -> None:
    """Print a setup-failure report with unavailable process fields."""
    print("setup_failure:", reason)
    print("status: unavailable")
    print("command:", command)
    print("stdout: ")
    print("stderr: ")
    print("asan_report_paths:")
    print("  none")


def compile_makehelp(
    build_dir: Path,
) -> tuple[Path, list[str], subprocess.CompletedProcess[str]]:
    """Compile makehelp as a standalone ASan executable."""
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
    try:
        result = subprocess.run(
            command,
            cwd=ROOT,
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


def create_fixture(fixture_dir: Path) -> None:
    """Create the real-parser two-title fixture."""
    helpfiles_dir = fixture_dir / "helpfiles"
    helpfiles_dir.mkdir()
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
    (fixture_dir / "usermanual").write_text(
        fixture,
        encoding="ascii",
    )


def run_makehelp(
    executable: Path,
    fixture_dir: Path,
    report_base: Path,
) -> subprocess.CompletedProcess[str]:
    """Run makehelp in the isolated fixture directory."""
    environment = os.environ.copy()
    environment["ASAN_OPTIONS"] = (
        "detect_leaks=0:abort_on_error=1:log_path="
        + str(report_base)
    )
    try:
        return subprocess.run(
            [str(executable)],
            cwd=fixture_dir,
            env=environment,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=TIMEOUT_SECONDS,
            check=False,
        )
    except subprocess.TimeoutExpired as error:
        raise SetupFailure("makehelp ASan fixture timed out") from error


def find_report_paths(report_base: Path) -> list[Path]:
    """Find ASan log paths created beside the report base."""
    return sorted(report_base.parent.glob(report_base.name + ".*"))


def read_report_text(report_paths: Sequence[Path]) -> str:
    """Read ASan reports as replacement-decoded text."""
    report_text: list[str] = []
    for report_path in report_paths:
        report_text.append(
            report_path.read_text(
                encoding="utf-8",
                errors="replace",
            )
        )
    return "\n".join(report_text)


def append_sorted_help_index(fixture_dir: Path) -> str:
    """Append the Makefile-equivalent C-locale sorted helptemp index."""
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
            cwd=fixture_dir,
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


def required_output_paths(fixture_dir: Path) -> tuple[Path, Path, Path]:
    """Return required generated help files."""
    return (
        fixture_dir / "helptemp",
        fixture_dir / "helpfiles" / "HELPCONTENTS",
        fixture_dir / "helpfiles" / "ALL_NAMES",
    )


def validate_green_output(
    fixture_dir: Path,
) -> tuple[bool, str]:
    """Validate sorted output and required generated files."""
    required_paths = required_output_paths(fixture_dir)
    missing_paths = [
        str(path)
        for path in required_paths
        if not path.is_file()
    ]
    if missing_paths:
        return (
            False,
            "missing required output: " + ", ".join(missing_paths),
        )

    try:
        sorted_output = append_sorted_help_index(fixture_dir)
    except SetupFailure as error:
        return False, "setup_failure: " + str(error)

    sorted_lines = sorted_output.splitlines()
    if (
        NORMALIZED_TITLE not in sorted_lines
        or SHORT_TITLE not in sorted_lines
    ):
        return (
            False,
            "sorted help index is missing expected titles",
        )
    if (
        sorted_lines.index(NORMALIZED_TITLE)
        >= sorted_lines.index(SHORT_TITLE)
    ):
        return (
            False,
            "sorted help index is not in C locale order",
        )

    for output_path in required_paths:
        output_text = output_path.read_text(
            encoding="utf-8",
            errors="replace",
        )
        if NORMALIZED_TITLE not in output_text:
            return (
                False,
                "overlong title missing or truncated: "
                + str(output_path),
            )
    return True, "makehelp generated complete, clean help indexes"


def main(argv: Sequence[str] | None = None) -> int:
    """Run red or green ASan fixture validation."""
    arguments = parse_args(argv)
    with TemporaryDirectory(
        prefix="ucblogo-makehelp-asan-",
    ) as temporary_name:
        build_dir = Path(temporary_name)
        try:
            executable, compile_command, compile_result = compile_makehelp(
                build_dir,
            )
        except SetupFailure as error:
            print_unavailable_report("unavailable", str(error))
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
            print_unavailable_report("unavailable", str(error))
            return 2

        report_base = build_dir / "makehelp-asan.log"
        try:
            run_result = run_makehelp(
                executable,
                fixture_dir,
                report_base,
            )
        except SetupFailure as error:
            print_unavailable_report(
                str(executable),
                str(error),
            )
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

        if arguments.expect == "overflow":
            if run_result.returncode == 0:
                print(
                    "failure: makehelp exited 0; "
                    "the original overflow was not reproduced",
                )
                return 1
            if (
                "AddressSanitizer" not in combined
                or "global-buffer-overflow" not in combined
                or "makehelp.c" not in combined
            ):
                print(
                    "setup_failure: no makehelp.c "
                    "global-buffer-overflow ASan report",
                )
                return 2
            print("pass: original makehelp global-buffer-overflow reproduced")
            return 0

        if run_result.returncode != 0:
            print(
                "failure: fixed makehelp must exit 0; "
                "return status was "
                + str(run_result.returncode),
            )
            return 1
        if "AddressSanitizer" in combined:
            print("failure: makehelp emitted an AddressSanitizer report")
            return 1

        valid_output, message = validate_green_output(fixture_dir)
        if not valid_output:
            if message.startswith("setup_failure:"):
                reason = message.removeprefix("setup_failure:")
                print("setup_failure:", reason.strip())
                return 2
            print("failure:", message)
            return 1
        print("pass:", message)
        return 0


if __name__ == "__main__":
    sys.exit(main())
