"""Inspect computer tools only. Never discover, connect to, or modify a TV."""

import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone

# Requirements of the audited upstream launcher, not every Android project.
SDK_PLATFORM = "34"
BUILD_TOOLS = "34.0.0"
SOURCE = Path(__file__).resolve().parents[2]


def result(tool, status, message, version=None, location=None):
    return {"id": tool, "status": status, "message": message,
            "version": version, "location": str(location) if location else None}


def version_output(executable, argument):
    completed = subprocess.run(
        [str(executable), argument], capture_output=True, text=True,
        errors="replace", timeout=5, check=False,
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
    )
    output = (completed.stdout + completed.stderr).strip()[:2000]
    if completed.returncode:
        raise RuntimeError(output or "The tool returned an error.")
    return output


def sdk_roots():
    candidates = [os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT")]
    properties = SOURCE / "launcher" / "local.properties"
    if properties.is_file():
        for line in properties.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("sdk.dir="):
                candidates.append(line.split("=", 1)[1].replace("\\:", ":").replace("\\\\", "\\"))
    local = os.environ.get("LOCALAPPDATA")
    if local:
        candidates.append(str(Path(local) / "Android" / "Sdk"))
    return list(dict.fromkeys(Path(value).expanduser() for value in candidates if value))


def check_adb(roots):
    name = "adb.exe" if os.name == "nt" else "adb"
    candidates = [root / "platform-tools" / name for root in roots]
    found = shutil.which("adb")
    if found:
        candidates.append(Path(found))
    errors = []
    for executable in dict.fromkeys(candidates):
        if not executable.is_file():
            continue
        try:
            output = version_output(executable, "version")
            match = re.search(r"Android Debug Bridge version\s+(\S+)", output)
            if not match:
                raise RuntimeError("The executable did not report an ADB version.")
            return result("adb", "passed", "ADB is available. No TV connection was attempted.", match[1], executable)
        except (OSError, RuntimeError, subprocess.TimeoutExpired) as error:
            errors.append(str(error))
    return result("adb", "error" if errors else "missing",
                  "ADB was found but could not report its version. " + errors[0] if errors
                  else "Android Platform Tools were not found in PATH or the configured Android SDK.")


def java_homes():
    candidates = []
    if os.environ.get("JAVA_HOME"):
        candidates.append(Path(os.environ["JAVA_HOME"]))
    found = shutil.which("java")
    if found:
        candidates.append(Path(found).resolve().parent.parent)
    # Check common installer locations without scanning the user's disk recursively.
    for variable, folder in (("ProgramFiles", "Java"), ("ProgramFiles", "Eclipse Adoptium"),
                             ("ProgramFiles", "Microsoft"), ("LOCALAPPDATA", "Programs/Eclipse Adoptium")):
        if not os.environ.get(variable):
            continue
        root = Path(os.environ[variable]) / folder
        if root.is_dir():
            candidates.extend(sorted(root.glob("*jdk*"))[:30])
            if folder == "Java":
                candidates.extend(sorted(root.glob("jdk*"))[:30])
    return list(dict.fromkeys(candidates))


def check_java():
    other_versions, errors = [], []
    suffix = ".exe" if os.name == "nt" else ""
    for home in java_homes():
        java, javac = home / "bin" / ("java" + suffix), home / "bin" / ("javac" + suffix)
        if not java.is_file():
            continue
        try:
            runtime = version_output(java, "--version")
            match = re.search(r"(?:openjdk|java)\s+(\d+(?:\.\d+)*)", runtime, re.I)
            if not match:
                raise RuntimeError("Java did not report a readable version.")
            version = match[1]
            if version.split(".")[0] != "17" or not javac.is_file():
                other_versions.append(version + (" (compiler missing)" if not javac.is_file() else ""))
                continue
            compiler = version_output(javac, "--version")
            if not re.search(r"javac\s+17(?:\.|\s|$)", compiler):
                raise RuntimeError("The Java compiler does not match JDK 17.")
            return result("java", "passed", "JDK 17 and its compiler are available for the launcher build.", version, home)
        except (OSError, RuntimeError, subprocess.TimeoutExpired) as error:
            errors.append(str(error))
    if other_versions:
        return result("java", "incompatible", "Java was found, but a complete JDK 17 is required. Found: " + ", ".join(other_versions))
    return result("java", "error" if errors else "missing", errors[0] if errors else "A complete JDK 17 was not found.")


def check_sdk(roots):
    suffix = ".exe" if os.name == "nt" else ""
    batch = ".bat" if os.name == "nt" else ""
    incomplete = []
    for root in roots:
        if not root.is_dir():
            continue
        expected = {
            "Android SDK Platform " + SDK_PLATFORM: root / "platforms" / ("android-" + SDK_PLATFORM) / "android.jar",
            "aapt2": root / "build-tools" / BUILD_TOOLS / ("aapt2" + suffix),
            "apksigner": root / "build-tools" / BUILD_TOOLS / ("apksigner" + batch),
            "d8": root / "build-tools" / BUILD_TOOLS / ("d8" + batch),
        }
        missing = [name for name, path in expected.items() if not path.is_file()]
        if not missing:
            return result("sdk", "passed", "Required platform and build-tool files are present; a launcher build has not been run.",
                          "Platform " + SDK_PLATFORM + "; Build Tools " + BUILD_TOOLS, root)
        incomplete.append((root, missing))
    if incomplete:
        root, missing = incomplete[0]
        return result("sdk", "incompatible", "SDK found. Install Platform " + SDK_PLATFORM + " and Build Tools " + BUILD_TOOLS +
                      ". Missing: " + ", ".join(missing), location=root)
    return result("sdk", "missing", "Android SDK was not found in its configured or standard location.")


def check_python():
    if not getattr(sys, "frozen", False):
        return result("python", "passed" if sys.version_info >= (3, 11) else "incompatible",
                      "This Python installation runs the local service.", sys.version.split()[0], sys.executable)

    # A frozen executable contains Python but is not a usable Python installation.
    executable = shutil.which("python") or shutil.which("python3")
    if not executable:
        return result("python", "missing", "No separate Python installation was found on PATH. The app's bundled runtime cannot run external Python scripts.")
    try:
        output = version_output(executable, "--version")
        match = re.search(r"Python\s+(\d+)\.(\d+)(?:\.\d+)?", output)
        if not match:
            raise RuntimeError("Python did not report a readable version.")
        compatible = (int(match[1]), int(match[2])) >= (3, 11)
        return result("python", "passed" if compatible else "incompatible",
                      "Python was found on PATH. Gathin's tools may still need a separate project environment.",
                      match.group(0).split()[1], executable)
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as error:
        return result("python", "error", "Python was found but could not report its version. " + str(error), location=executable)


def inspect_computer(route):
    if route not in ("new", "existing"):
        raise ValueError("Unknown setup route.")
    roots = sdk_roots()
    checks = [check_python(), check_adb(roots)]
    if route == "new":
        checks.extend([check_java(), check_sdk(roots)])
    return {"checks": checks, "ready": all(check["status"] == "passed" for check in checks),
            "checkedAt": datetime.now(timezone.utc).isoformat()}
