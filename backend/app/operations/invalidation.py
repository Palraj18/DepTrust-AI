"""PostgreSQL generation fences future scans, including Redis-outage fallbacks."""


def set_generation(app, generation):
    cache = app.state.public_cache
    generation = int(generation)
    if generation < 1:
        raise ValueError("Invalid cache generation")
    from .metrics import CACHE_GENERATION, SERVICE

    CACHE_GENERATION.labels(SERVICE).set(generation)
    if cache.generation != generation:
        cache.generation = generation
        local = app.state.scanner.osv.http.cache
        local.entries.clear()
        local.bytes = 0


async def synchronize(app):
    repo = getattr(app.state, "access_repo", None)
    if repo is not None and getattr(app.state, "public_cache", None) is not None:
        result = await repo.command("cache_generation")
        set_generation(app, result["generation"])
