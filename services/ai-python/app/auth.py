"""Xác thực Bearer JWT HS256 dùng chung với Business/Game/Payment/Admin Service."""

from typing import Optional
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from jwt.exceptions import PyJWTError
from pydantic import AliasChoices, BaseModel, ConfigDict, Field, ValidationError

from app.schemas import AiApiException, UserRole

bearer_scheme = HTTPBearer(auto_error=False)


class JwtClaims(BaseModel):
    """JWT Claims chuẩn khớp `packages/contracts/ws/ws-protocol.ts`."""

    model_config = ConfigDict(populate_by_name=True)

    sub: str = Field(..., min_length=1)
    username: str = Field(..., min_length=1)
    role: UserRole
    avatar_id: Optional[str] = Field(
        default=None,
        validation_alias=AliasChoices("avatarId", "avatar_id"),
    )


def verify_jwt_token(token: str, secret: str) -> JwtClaims:
    """Giải mã và kiểm tra chữ ký HS256 cùng hạn sử dụng của JWT."""
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
        return JwtClaims.model_validate(payload)
    except (PyJWTError, ValidationError) as exc:
        raise AiApiException(
            status_code=401,
            code="UNAUTHORIZED",
            message="Token xác thực không hợp lệ hoặc đã hết hạn.",
        ) from exc


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> JwtClaims:
    """Dependency xác thực Bearer access token cho các endpoint cần đăng nhập."""
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials
    ):
        raise AiApiException(
            status_code=401,
            code="UNAUTHORIZED",
            message="Thiếu Bearer access token.",
        )

    secret: str = request.app.state.config.jwt_secret
    return verify_jwt_token(credentials.credentials, secret)
