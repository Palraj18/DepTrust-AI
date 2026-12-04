"""Cheap async progress hooks shared by synchronous and background pipelines."""

from contextvars import ContextVar

observer = ContextVar("job_observer", default=None)


async def progress(stage, *, total=None, increment=0):
    current = observer.get()
    if current is not None:
        current.update(stage, total=total, increment=increment)
