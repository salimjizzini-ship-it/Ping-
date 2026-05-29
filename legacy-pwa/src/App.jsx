import React, { useState, useEffect } from 'react';
import PingApp from './components/PingApp';
import { initAudio } from './utils/sounds';

function App() {
  const [isSimulator, setIsSimulator] = useState(true);
  const [globalUsers, setGlobalUsers] = useState(() => {
    // Seed some mock global users so the app feels alive instantly
    const saved = localStorage.getItem('ping_global_users');
    return saved ? JSON.parse(saved) : [
      { id: 'leo_fox', username: 'leo_fox', nickname: 'Leo 🦊', avatar: '🦊', color: '#06b6d4', isMock: true, status: 'Chilling 🎧' },
      { id: 'zara_uni', username: 'zara_uni', nickname: 'Zara 🦄', avatar: '🦄', color: '#ec4899', isMock: true, status: 'Coding 💻' },
      { id: 'jax_bolt', username: 'jax_bolt', nickname: 'Jax ⚡', avatar: '⚡', color: '#f59e0b', isMock: true, status: 'Gym mode 🏋️' }
    ];
  });

  useEffect(() => {
    // Listen for global user updates across simulated devices or tabs
    const handleStorageUpdate = () => {
      const saved = localStorage.getItem('ping_global_users');
      if (saved) {
        setGlobalUsers(JSON.parse(saved));
      }
    };
    window.addEventListener('storage', handleStorageUpdate);
    
    // Custom event for same-page multi-device updates
    window.addEventListener('ping_global_users_updated', handleStorageUpdate);

    return () => {
      window.removeEventListener('storage', handleStorageUpdate);
      window.removeEventListener('ping_global_users_updated', handleStorageUpdate);
    };
  }, []);

  const registerGlobalUser = (newUser) => {
    setGlobalUsers((prev) => {
      const filtered = prev.filter(u => u.username !== newUser.username);
      const updated = [...filtered, newUser];
      localStorage.setItem('ping_global_users', JSON.stringify(updated));
      // Dispatch custom event for same-window split screen sync
      window.dispatchEvent(new Event('ping_global_users_updated'));
      return updated;
    });
  };

  const handleUserInteraction = () => {
    initAudio();
  };

  return (
    <div className="app-container" onClick={handleUserInteraction}>
      {isSimulator ? (
        <div className="simulator-layout">
          <div className="simulator-header" style={{ width: '100%' }}>
            <h1>Ping! ⚡</h1>
            <p>Interactive Dual-Device Playground & Realtime Vibe Sync</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button 
                className="simulator-toggle-btn"
                onClick={() => setIsSimulator(false)}
              >
                📱 Switch to Single Device
              </button>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
              Create different profiles on Device A and Device B, add each other as friends, and ping away!
            </p>
          </div>
          
          {/* Device A */}
          <div className="mobile-device-frame">
            <div className="phone-island"></div>
            <PingApp 
              deviceId="dev_a" 
              defaultProfile={{ username: 'alex_wave', nickname: 'Alex 🌊', avatar: '🌊', color: '#8b5cf6', status: 'Available' }}
              globalUsers={globalUsers}
              onRegisterUser={registerGlobalUser}
            />
          </div>

          {/* Device B */}
          <div className="mobile-device-frame">
            <div className="phone-island"></div>
            <PingApp 
              deviceId="dev_b" 
              defaultProfile={{ username: 'bella_star', nickname: 'Bella ⭐', avatar: '⭐', color: '#10b981', status: 'Vibing' }}
              globalUsers={globalUsers}
              onRegisterUser={registerGlobalUser}
            />
          </div>
        </div>
      ) : (
        <div className="single-phone-layout">
          <PingApp 
            deviceId="standalone" 
            globalUsers={globalUsers}
            onRegisterUser={registerGlobalUser}
            showSimulatorToggle={() => setIsSimulator(true)}
          />
        </div>
      )}
    </div>
  );
}

export default App;
