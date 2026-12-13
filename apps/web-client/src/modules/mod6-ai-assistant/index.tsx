/**
 * MODULE 6 (Virtual PC Vietnamese AI Chatbot & TTS Audio Widget): Phan Gia Huy - 051206009318
 * Phụ trách: Cửa sổ chat AI tiếng Việt, hiển thị vị trí hàng đợi (Queue), nút Hủy/Timeout & phát âm thanh TTS.
 */
export function VietnameseAiAssistantWidget() {
  return (
    <section style={{ padding: 16, background: '#111C2E', borderRadius: 8 }}>
      <h2>Trợ lý AI Tiếng Việt & Giọng đọc TTS trên Máy ảo (Mod 6)</h2>
      <p style={{ fontSize: 13, opacity: 0.8 }}>
        Chủ sở hữu: Phan Gia Huy — Kết nối vào AI Service (Python FastAPI + Ollama + Piper TTS).
      </p>
    </section>
  );
}
