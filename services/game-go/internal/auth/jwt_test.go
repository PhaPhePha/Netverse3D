package auth

import (
	"crypto/rand"
	"crypto/rsa"
	"errors"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/golang-jwt/jwt/v5"
)

const testSecret = "netverse3d-unit-test-hs256-secret"

func TestVerifyToken_ValidHS256Claims(t *testing.T) {
	fixedNow := time.Date(2026, 12, 29, 15, 0, 0, 0, time.UTC)
	verifier, err := NewJwtVerifier(testSecret, WithClock(func() time.Time { return fixedNow }))
	if err != nil {
		t.Fatalf("unexpected error creating verifier: %v", err)
	}

	token, err := SignAccessToken(testSecret, contracts.JwtClaims{
		Sub:      "user-uuid-001",
		Username: "hoangpha",
		Role:     "PLAYER",
		AvatarID: "avatar_cyber_02",
	}, time.Hour, fixedNow)
	if err != nil {
		t.Fatalf("unexpected error signing token: %v", err)
	}

	claims, err := verifier.VerifyToken(token)
	if err != nil {
		t.Fatalf("expected valid token, got error: %v", err)
	}

	if claims.Sub != "user-uuid-001" || claims.Username != "hoangpha" || claims.Role != "PLAYER" {
		t.Errorf("unexpected claims: %+v", claims)
	}
	if claims.AvatarID != "avatar_cyber_02" {
		t.Errorf("expected avatar_cyber_02, got %q", claims.AvatarID)
	}
	if claims.Exp != fixedNow.Add(time.Hour).Unix() {
		t.Errorf("unexpected exp: %d", claims.Exp)
	}
}

func TestVerifyToken_ExpiredAndWrongSecret(t *testing.T) {
	issuedAt := time.Date(2026, 12, 29, 13, 0, 0, 0, time.UTC)
	token, err := SignAccessToken(testSecret, contracts.JwtClaims{
		Sub:      "user-uuid-002",
		Username: "hoanganh",
		Role:     "OWNER",
	}, 30*time.Minute, issuedAt)
	if err != nil {
		t.Fatalf("sign failed: %v", err)
	}

	// Kiểm tra quá hạn sau 1 tiếng
	expiredVerifier, _ := NewJwtVerifier(testSecret, WithClock(func() time.Time {
		return issuedAt.Add(time.Hour)
	}))
	if _, err := expiredVerifier.VerifyToken(token); !errors.Is(err, ErrExpiredToken) {
		t.Fatalf("expected ErrExpiredToken, got %v", err)
	}

	// Kiểm tra sai secret key
	wrongSecretVerifier, _ := NewJwtVerifier("wrong-secret-key", WithClock(func() time.Time {
		return issuedAt.Add(5 * time.Minute)
	}))
	if _, err := wrongSecretVerifier.VerifyToken(token); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for wrong secret, got %v", err)
	}
}

func TestVerifyToken_RejectsNoneAndRS256Algorithms(t *testing.T) {
	now := time.Now().UTC()
	verifier, _ := NewJwtVerifier(testSecret, WithClock(func() time.Time { return now }))

	// 1. Tấn công alg=none
	noneToken := jwt.NewWithClaims(jwt.SigningMethodNone, tokenPayload{
		Username: "attacker",
		Role:     "ADMIN",
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "evil-01",
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Hour)),
		},
	})
	rawNone, err := noneToken.SignedString(jwt.UnsafeAllowNoneSignatureType)
	if err != nil {
		t.Fatalf("failed building none token: %v", err)
	}
	if _, err := verifier.VerifyToken(rawNone); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for alg=none, got %v", err)
	}

	// 2. Sai thuật toán RS256
	rsaKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatalf("rsa key gen failed: %v", err)
	}
	rsaToken := jwt.NewWithClaims(jwt.SigningMethodRS256, tokenPayload{
		Username: "rsa_user",
		Role:     "PLAYER",
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "rsa-01",
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Hour)),
		},
	})
	rawRSA, err := rsaToken.SignedString(rsaKey)
	if err != nil {
		t.Fatalf("rsa sign failed: %v", err)
	}
	if _, err := verifier.VerifyToken(rawRSA); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for RS256, got %v", err)
	}
}

func TestVerifyToken_RejectsInvalidRoleOrMissingSub(t *testing.T) {
	now := time.Now().UTC()
	verifier, _ := NewJwtVerifier(testSecret, WithClock(func() time.Time { return now }))

	badRoleToken := jwt.NewWithClaims(jwt.SigningMethodHS256, tokenPayload{
		Username: "guest01",
		Role:     "SUPERUSER",
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "u-100",
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Hour)),
		},
	})
	rawBadRole, _ := badRoleToken.SignedString([]byte(testSecret))
	if _, err := verifier.VerifyToken(rawBadRole); !errors.Is(err, ErrInvalidClaims) {
		t.Fatalf("expected ErrInvalidClaims for unknown role, got %v", err)
	}
}

func TestAuthenticateRequest_QueryAndBearerHeader(t *testing.T) {
	now := time.Now().UTC()
	verifier, _ := NewJwtVerifier(testSecret, WithClock(func() time.Time { return now }))
	token, _ := SignAccessToken(testSecret, contracts.JwtClaims{
		Sub:      "u-ws-01",
		Username: "phaphepha",
		Role:     "ADMIN",
	}, time.Hour, now)

	// Case 1: Browser WebSocket handshake qua query `?token=`
	reqQuery := httptest.NewRequest("GET", "/ws?token="+token, nil)
	claimsQuery, err := verifier.AuthenticateRequest(reqQuery)
	if err != nil {
		t.Fatalf("query token auth failed: %v", err)
	}
	if claimsQuery.Sub != "u-ws-01" || claimsQuery.AvatarID != DefaultAvatarID {
		t.Errorf("unexpected claims from query token: %+v", claimsQuery)
	}

	// Case 2: Go Bot / k6 qua header Authorization: Bearer
	reqHeader := httptest.NewRequest("GET", "/ws", nil)
	reqHeader.Header.Set("Authorization", "Bearer "+token)
	claimsHeader, err := verifier.AuthenticateRequest(reqHeader)
	if err != nil {
		t.Fatalf("bearer header auth failed: %v", err)
	}
	if claimsHeader.Username != "phaphepha" || claimsHeader.Role != "ADMIN" {
		t.Errorf("unexpected claims from header token: %+v", claimsHeader)
	}

	// Case 3: Thiếu token
	reqEmpty := httptest.NewRequest("GET", "/ws", nil)
	if _, err := verifier.AuthenticateRequest(reqEmpty); !errors.Is(err, ErrMissingToken) {
		t.Fatalf("expected ErrMissingToken, got %v", err)
	}
}

func TestVerifyToken_DevMockTokenControlledByOption(t *testing.T) {
	strictVerifier, _ := NewJwtVerifier(testSecret, WithAllowDevMockToken(false))
	if _, err := strictVerifier.VerifyToken("dev-mock-jwt-player"); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected strict verifier to reject dev mock token, got %v", err)
	}

	devVerifier, _ := NewJwtVerifier(testSecret, WithAllowDevMockToken(true))
	claims, err := devVerifier.VerifyToken("dev-mock-jwt-player:tab2")
	if err != nil {
		t.Fatalf("expected dev verifier to accept mock token, got %v", err)
	}
	if claims.Sub != "dev-player-001-tab2" || claims.Role != "PLAYER" {
		t.Errorf("unexpected dev mock claims: %+v", claims)
	}
}
