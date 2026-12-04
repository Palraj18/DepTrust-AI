"""Versioned, bounded inputs shared by pasted source, uploads, ZIP and GitHub."""

from typing import Literal
from uuid import UUID

from pydantic import Field, field_validator

from ..models import Model, ScanName, ScanOptions


class SourceFile(Model):
    path: str = Field(min_length=1, max_length=240)
    content: str = Field(max_length=262144)
    language: Literal["auto", "javascript", "typescript", "python"] = "auto"

    @field_validator("path")
    @classmethod
    def safe_path(cls, value):
        from .safety import path_name

        return path_name(value)


class ProjectRequest(ScanOptions):
    mode: Literal["source", "files", "manifest", "lockfile"] = "files"
    schema_version: Literal[1] = 1
    files: list[SourceFile] = Field(min_length=1, max_length=200)
    aliases: list[str] = Field(default_factory=list, max_length=32)

    @field_validator("aliases")
    @classmethod
    def safe_aliases(cls, value):
        if any(not v or len(v) > 80 or "\n" in v or "://" in v for v in value):
            raise ValueError("Invalid import aliases")
        return value


class RepositoryRequest(ScanOptions):
    url: str = Field(min_length=1, max_length=250)
    ref: str | None = Field(
        None, min_length=1, max_length=100, pattern=r"^[A-Za-z0-9._/\-]+$"
    )


class CompareRequest(Model):
    before: UUID
    after: UUID


class ProjectOptions(Model):
    scan_name: ScanName | None = None
