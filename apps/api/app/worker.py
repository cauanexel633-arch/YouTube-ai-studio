"""Safe placeholder: the production worker is not enabled until durable handlers are wired.

Do not consume queued YouTube publication jobs here. Publication must remain queued until
OAuth, approved media retrieval, retries, idempotency and audit logging are implemented.
"""
import asyncio

async def run() -> None:
    raise RuntimeError(
        "Background worker is not enabled yet. API preview endpoints run synchronously; "
        "YouTube publication jobs are deliberately left queued until the publishing worker "
        "and OAuth configuration are implemented."
    )

if __name__ == "__main__":
    asyncio.run(run())
