"""Private, bounded local/shared-volume JSON input storage; no executable files."""

import contextlib
import hashlib
import json
import os
import stat
import subprocess
import time
from pathlib import Path
from threading import Lock
from uuid import UUID, uuid4

from ..errors import InputError


def is_link(path):
    try:
        return path.is_symlink() or bool(
            getattr(path.lstat(), "st_file_attributes", 0)
            & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
        )
    except FileNotFoundError:
        return False


class InputStore:
    def __init__(self, root, *, total_bytes=268435456, ttl=3600):
        self.root = Path(root)
        self.total_bytes = total_bytes
        self.ttl = ttl
        self.thread_lock = Lock()
        if is_link(self.root):
            raise InputError("Unsafe temporary storage.", status=503)
        fresh = not self.root.exists()
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        if os.name == "nt" and fresh:
            # Private LOCALAPPDATA directory only; never modifies system paths/ACLs.
            who = (
                subprocess.check_output(
                    ["whoami", "/user", "/fo", "csv", "/nh"],
                    creationflags=subprocess.CREATE_NO_WINDOW,
                )
                .decode()
                .strip()
            )
            import csv

            sid = next(iter(csv.reader([who])))[-1]
            result = subprocess.run(
                [
                    "icacls",
                    str(self.root),
                    "/inheritance:r",
                    "/grant:r",
                    f"*{sid}:(OI)(CI)F",
                    "*S-1-5-18:(OI)(CI)F",
                ],
                capture_output=True,
                check=False,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
            if result.returncode:
                raise InputError(
                    "Private temporary storage permissions unavailable.", status=503
                )
        elif os.name != "nt":
            os.chmod(self.root, 0o700)

    def path(self, user, ref):
        folder = self.root / str(UUID(str(user)))
        if is_link(folder):
            raise InputError("Unsafe temporary storage.", status=503)
        folder.mkdir(mode=0o700, exist_ok=True)
        return folder / (str(UUID(str(ref))) + ".json")

    @contextlib.contextmanager
    def lock(self):
        # CRT blocking locks can hold the GIL while retrying. Serialize local threads,
        # then use bounded nonblocking OS locks for API/worker process coordination.
        if not self.thread_lock.acquire(timeout=2):
            raise InputError(
                "Temporary storage is busy. Retry shortly.",
                code="input_busy",
                status=429,
            )
        try:
            with open(self.root / "quota.lock", "a+b") as handle:
                handle.seek(0, os.SEEK_END)
                if handle.tell() == 0:
                    handle.write(b"0")
                    handle.flush()
                deadline = time.monotonic() + 2
                while True:
                    handle.seek(0)
                    try:
                        if os.name == "nt":
                            import msvcrt

                            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
                        else:
                            import fcntl

                            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
                        break
                    except OSError:
                        if time.monotonic() >= deadline:
                            raise InputError(
                                "Temporary storage is busy. Retry shortly.",
                                code="input_busy",
                                status=429,
                            ) from None
                        time.sleep(0.01)
                try:
                    yield
                finally:
                    handle.seek(0)
                    if os.name == "nt":
                        msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
                    else:
                        fcntl.flock(handle, fcntl.LOCK_UN)
        finally:
            self.thread_lock.release()

    def put(self, user, payload):
        raw = json.dumps(
            payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True
        ).encode()
        if len(raw) > 16 * 1024 * 1024:
            raise InputError("Background input is too large.", status=413)
        ref = str(uuid4())
        path = self.path(user, ref)
        with self.lock():
            current = list(self.root.glob("*/*.json"))
            if len(current) > 1500 or sum(
                p.lstat().st_size for p in current
            ) > self.total_bytes - len(raw):
                raise InputError("Temporary input capacity reached.", status=429)
            if sum(
                p.lstat().st_size for p in path.parent.glob("*.json")
            ) > 64 * 1024 * 1024 - len(raw):
                raise InputError("Your temporary input limit is reached.", status=429)
            flags = (
                os.O_WRONLY
                | os.O_CREAT
                | os.O_EXCL
                | getattr(os, "O_NOFOLLOW", 0)
                | getattr(os, "O_BINARY", 0)
            )
            with os.fdopen(os.open(path, flags, 0o600), "wb") as output:
                output.write(raw)
                output.flush()
                os.fsync(output.fileno())
        return ref, hashlib.sha256(raw).hexdigest()

    def read(self, user, ref, sha):
        path = self.path(user, ref)
        try:
            info = path.lstat()
            if (
                not stat.S_ISREG(info.st_mode)
                or info.st_size > 16 * 1024 * 1024
                or time.time() - info.st_mtime > self.ttl
            ):
                raise ValueError()
            fd = os.open(
                path,
                os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0),
            )
            with os.fdopen(fd, "rb") as stream:
                raw = stream.read(16 * 1024 * 1024 + 1)
            if hashlib.sha256(raw).hexdigest() != sha:
                raise ValueError()
            return json.loads(raw)
        except (OSError, ValueError):
            raise InputError(
                "Temporary input expired or failed integrity checks.",
                code="input_expired",
                status=410,
            ) from None

    def delete(self, user, ref):
        path = self.path(user, ref)
        with self.lock():
            if is_link(path):
                raise InputError("Unsafe temporary storage.", status=503)
            path.unlink(missing_ok=True)

    def exists(self, user, ref):
        path = self.path(user, ref)
        try:
            return (
                path.is_file()
                and not is_link(path)
                and time.time() - path.stat().st_mtime < self.ttl
            )
        except OSError:  # A worker may complete between the two bounded metadata reads.
            return False

    def cleanup_expired(self):
        removed = 0
        with self.lock():
            for folder in self.root.iterdir():
                if is_link(folder) or not folder.is_dir():
                    continue
                try:
                    UUID(folder.name)
                except ValueError:
                    continue
                for path in folder.glob("*.json"):
                    if (
                        not is_link(path)
                        and time.time() - path.stat().st_mtime > self.ttl
                    ):
                        path.unlink()
                        removed += 1
        return removed
