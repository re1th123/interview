"""
Supabase admin client for the audio-service (server-side only).

Uses SUPABASE_SERVICE_ROLE_KEY — never expose this to the browser.
Service role bypasses Row Level Security (Supabase default platform behavior).
"""

from __future__ import annotations

import os
from functools import lru_cache
from typing import Optional

from supabase import Client, create_client

def _load_env_fallback():
    # Try to load env variables from .env in current, parent, or audio-service directory
    possible_paths = [".env", "../.env", "audio-service/.env"]
    for path in possible_paths:
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if not line or line.startswith("#"):
                            continue
                        if "=" in line:
                            k, v = line.split("=", 1)
                            k = k.strip()
                            # Strip quotes
                            v = v.strip().strip("'\"")
                            if k and k not in os.environ:
                                os.environ[k] = v
            except Exception:
                pass

_load_env_fallback()



class SupabaseConfigError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def get_supabase_admin() -> Client:
    url = os.environ.get("SUPABASE_URL")
    service_role_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

    if not url or not service_role_key:
        raise SupabaseConfigError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set for admin operations"
        )

    return create_client(url, service_role_key)


def is_supabase_configured() -> bool:
    return bool(os.environ.get("SUPABASE_URL") and os.environ.get("SUPABASE_SERVICE_ROLE_KEY"))


async def verify_user_jwt(access_token: str) -> Optional[dict]:
    """
    Validate a user JWT and return the auth user payload.
    Uses the service role client — for future route protection only.
    """
    if not access_token:
        return None

    try:
        client = get_supabase_admin()
        response = client.auth.get_user(access_token)
        return response.user.model_dump() if response.user else None
    except Exception:
        return None
