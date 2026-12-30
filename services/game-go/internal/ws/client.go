package ws

import (
	"sync"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/gorilla/websocket"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 4096 // Gói tọa độ/lệnh WS chỉ vài trăm bytes; giới hạn 4KB chống spam payload lớn
	sendBufferSize = 64
)

// Client đại diện cho 1 kết nối WebSocket đã xác thực JWT với Game Service.
// Tách biệt hoàn toàn goroutine đọc (readPump) và ghi (writePump) để đảm bảo thread-safety trên gorilla/websocket.
type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	claims contracts.JwtClaims

	send      chan []byte
	done      chan struct{}
	closeOnce sync.Once

	mu            sync.RWMutex
	currentCafeID string
}

func newClient(hub *Hub, conn *websocket.Conn, claims contracts.JwtClaims) *Client {
	return &Client{
		hub:    hub,
		conn:   conn,
		claims: claims,
		send:   make(chan []byte, sendBufferSize),
		done:   make(chan struct{}),
	}
}

func (c *Client) UserID() string {
	return c.claims.Sub
}

func (c *Client) Claims() contracts.JwtClaims {
	return c.claims
}

func (c *Client) CurrentCafeID() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.currentCafeID
}

func (c *Client) setCurrentCafeID(cafeID string) {
	c.mu.Lock()
	c.currentCafeID = cafeID
	c.mu.Unlock()
}

// SendControl gửi các gói điều khiển quan trọng (ROOM_JOINED, WS_ERROR, PLAYER_JOINED/LEFT, PONG).
// Nếu hàng đợi của client bị nghẽn hoàn toàn, đóng kết nối để tránh treo goroutine của phòng.
func (c *Client) SendControl(raw []byte) bool {
	select {
	case <-c.done:
		return false
	default:
	}

	select {
	case c.send <- raw:
		return true
	case <-c.done:
		return false
	case <-time.After(250 * time.Millisecond):
		c.Close()
		return false
	}
}

// TrySendTick gửi gói đồng bộ tọa độ STATE_TICK 20Hz theo cơ chế non-blocking:
// nếu 1 tab trình duyệt bị treo không đọc kịp, chỉ bỏ qua frame hiện tại của riêng client đó
// mà không làm trễ 99 người chơi còn lại trong phòng 100 CCU.
func (c *Client) TrySendTick(raw []byte) bool {
	select {
	case <-c.done:
		return false
	default:
	}

	select {
	case c.send <- raw:
		return true
	case <-c.done:
		return false
	default:
		return false
	}
}

// Close đóng kết nối WebSocket an toàn đúng 1 lần duy nhất (không đóng channel send để tránh panic khi fan-out).
func (c *Client) Close() {
	c.closeOnce.Do(func() {
		close(c.done)
		_ = c.conn.Close()
	})
}

func (c *Client) readPump() {
	defer func() {
		c.hub.handleClientDisconnect(c)
		c.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		c.hub.handleClientMessage(c, message)
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.Close()
	}()

	for {
		select {
		case <-c.done:
			return

		case msg, ok := <-c.send:
			if !ok {
				return
			}
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}

		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
