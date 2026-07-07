from fastapi import HTTPException, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import httpx

from config import settings
from database import get_db
from models import User, Tenant

security = HTTPBearer()


_jwks_cache = None


async def get_jwks():
    global _jwks_cache
    if _jwks_cache is None:
        url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(url, timeout=5)
                if resp.status_code == 200:
                    _jwks_cache = resp.json()
        except Exception as e:
            print(f"[JWT Debug] Failed to fetch JWKS: {e}")
    return _jwks_cache


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Verify Supabase JWT, load the User + Tenant from DB.
    Every protected route gets the full user context including tenant_id.
    """
    token = credentials.credentials
    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg")

        if alg == "ES256":
            # Asymmetric key verification using JWKS
            jwks = await get_jwks()
            if not jwks or "keys" not in jwks:
                raise HTTPException(status_code=401, detail="JWKS not available")
            
            # Find matching key
            kid = header.get("kid")
            key = next((k for k in jwks["keys"] if k.get("kid") == kid), None)
            if not key:
                raise HTTPException(status_code=401, detail="Matching key not found in JWKS")
            
            payload = jwt.decode(
                token,
                key,
                algorithms=["ES256"],
                audience="authenticated",
                options={"verify_aud": False},
            )
        else:
            # Fallback to symmetric HS256 verification
            import base64
            try:
                secret = base64.b64decode(settings.SUPABASE_JWT_SECRET)
            except Exception:
                secret = settings.SUPABASE_JWT_SECRET
                
            payload = jwt.decode(
                token,
                secret,
                algorithms=["HS256"],
                audience="authenticated",
                options={"verify_aud": False},
            )

        user_id: str = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=401, detail=f"Invalid or expired token: {str(e)}")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user


async def get_current_tenant(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Tenant:
    result = await db.execute(select(Tenant).where(Tenant.id == user.tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=403, detail="Tenant not found or inactive")
    return tenant


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role not in ("admin", "super_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


async def require_super_admin(user: User = Depends(get_current_user)) -> User:
    """Only you (the platform owner) can access super_admin routes."""
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin access required")
    return user
