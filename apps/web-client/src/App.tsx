import { Link, Route, Routes } from 'react-router-dom';
import { RoomChatAndSyncPanel } from './modules/mod1-multiplayer-chat';
import { CafeWorld3DCanvas } from './modules/mod2-world3d-builder';
import { CafeDiscoveryAndVirtualPcPage } from './modules/mod3-cafe-social-virtualpc';
import { AuthAndAdminPortalPage } from './modules/mod4-auth-admin';
import { PayOsCheckoutModalDemo } from './modules/mod5-payment-ops';
import { VietnameseAiAssistantWidget } from './modules/mod6-ai-assistant';

export function App() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: '12px 20px', background: '#16335B', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong style={{ color: '#fff', marginRight: 12 }}>NETVERSE3D</strong>
        <Link to="/" style={{ color: '#A8CCFF' }}>Khám phá Tiệm & Máy ảo (Mod 3)</Link>
        <Link to="/room/demo" style={{ color: '#A8CCFF' }}>Phòng 3D & Builder (Mod 1+2)</Link>
        <Link to="/auth-admin" style={{ color: '#A8CCFF' }}>Auth & Admin (Mod 4)</Link>
        <Link to="/payments" style={{ color: '#A8CCFF' }}>PayOS & Đối soát (Mod 5)</Link>
        <Link to="/ai-assistant" style={{ color: '#A8CCFF' }}>AI Tiếng Việt & TTS (Mod 6)</Link>
      </header>

      <main style={{ flex: 1, padding: 20 }}>
        <Routes>
          <Route path="/" element={<CafeDiscoveryAndVirtualPcPage />} />
          <Route
            path="/room/:cafeId"
            element={
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
                <CafeWorld3DCanvas />
                <RoomChatAndSyncPanel />
              </div>
            }
          />
          <Route path="/auth-admin" element={<AuthAndAdminPortalPage />} />
          <Route path="/payments" element={<PayOsCheckoutModalDemo />} />
          <Route path="/ai-assistant" element={<VietnameseAiAssistantWidget />} />
        </Routes>
      </main>
    </div>
  );
}
