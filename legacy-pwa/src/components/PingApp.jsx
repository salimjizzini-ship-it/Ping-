import React, { useState, useEffect, useRef } from 'react';
import PingOverlay from './PingOverlay';

export default function PingApp({ deviceId, defaultProfile, globalUsers, onRegisterUser, showSimulatorToggle }) {
  // ----------------------------------------------------
  // Local State
  // ----------------------------------------------------
  const [profile, setProfile] = useState(() => {
    const saved = localStorage.getItem(`ping_profile_${deviceId}`);
    if (saved) return JSON.parse(saved);
    // If dual device simulation, assign the pre-defined default profiles
    return defaultProfile || null;
  });

  const [activeTab, setActiveTab] = useState('dash'); // 'dash', 'history', 'social', 'settings'
  const [activePing, setActivePing] = useState(null);
  const [selectedVibe, setSelectedVibe] = useState('nudge'); // 'nudge', 'hype', 'siren', 'spark'
  const [statusMessage, setStatusMessage] = useState(profile ? profile.status || 'Available' : 'Available');
  
  // Friend list setup (Prefilled with initial seeds)
  const [friends, setFriends] = useState(() => {
    const saved = localStorage.getItem(`ping_friends_${deviceId}`);
    return saved ? JSON.parse(saved) : [
      { id: 'leo_fox', username: 'leo_fox', nickname: 'Leo 🦊', avatar: '🦊', color: '#06b6d4', status: 'Chilling 🎧' },
      { id: 'zara_uni', username: 'zara_uni', nickname: 'Zara 🦄', avatar: '🦄', color: '#ec4899', status: 'Coding 💻' }
    ];
  });

  // History list
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem(`ping_history_${deviceId}`);
    return saved ? JSON.parse(saved) : [];
  });

  // Custom configuration state
  const [searchQuery, setSearchQuery] = useState('');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [autoPinger, setAutoPinger] = useState(false);

  // Edit profile buffer
  const [usernameInput, setUsernameInput] = useState(profile ? profile.username : '');
  const [nicknameInput, setNicknameInput] = useState(profile ? profile.nickname : '');
  const [avatarSelected, setAvatarSelected] = useState(profile ? profile.avatar : '🦊');
  const [colorSelected, setColorSelected] = useState(profile ? profile.color : '#8b5cf6');

  // Broadcast channel ref for real-time inter-tab & simulator sync
  const channelRef = useRef(null);

  // Available avatars and custom styling colors
  const avatars = ['🦊', '🦄', '⚡', '🌊', '🐼', '👾', '👻', '👑', '🐱', '🍕'];
  const colors = [
    { value: '#8b5cf6', name: 'Violet' },
    { value: '#06b6d4', name: 'Cyan' },
    { value: '#ec4899', name: 'Pink' },
    { value: '#f59e0b', name: 'Amber' },
    { value: '#10b981', name: 'Emerald' },
    { value: '#f43f5e', name: 'Rose' }
  ];

  // ----------------------------------------------------
  // Side Effects
  // ----------------------------------------------------
  useEffect(() => {
    // Initialize BroadcastChannel
    channelRef.current = new BroadcastChannel('ping_network_channel');

    const handleIncomingMessage = (event) => {
      const data = event.data;
      if (!profile) return;

      // Check if this ping is targeted to me
      if (data.type === 'PING' && data.receiverUsername === profile.username) {
        const newPing = {
          id: data.id,
          type: data.pingType,
          sender: data.senderUsername,
          senderName: data.senderName,
          senderAvatar: data.senderAvatar,
          senderColor: data.senderColor,
          timestamp: Date.now()
        };
        
        setActivePing(newPing);
        
        // Add to history
        setHistory((prev) => {
          const updated = [
            { ...newPing, direction: 'incoming' },
            ...prev
          ].slice(0, 50); // cap at 50 logs
          localStorage.setItem(`ping_history_${deviceId}`, JSON.stringify(updated));
          return updated;
        });
      }
    };

    channelRef.current.addEventListener('message', handleIncomingMessage);

    return () => {
      if (channelRef.current) {
        channelRef.current.removeEventListener('message', handleIncomingMessage);
        channelRef.current.close();
      }
    };
  }, [profile, deviceId]);

  // Persist friends change
  useEffect(() => {
    localStorage.setItem(`ping_friends_${deviceId}`, JSON.stringify(friends));
  }, [friends, deviceId]);

  // Persist profile changes and push globally
  useEffect(() => {
    if (profile) {
      localStorage.setItem(`ping_profile_${deviceId}`, JSON.stringify(profile));
      onRegisterUser({
        id: deviceId,
        username: profile.username,
        nickname: profile.nickname,
        avatar: profile.avatar,
        color: profile.color,
        status: statusMessage
      });
    }
  }, [profile, statusMessage, deviceId]);

  // AutoPinger simulation logic: Randomly receive pings from active mock friends
  useEffect(() => {
    if (!autoPinger || !profile) return;

    const mockPingerInterval = setInterval(() => {
      const mockFriends = friends.filter(f => f.id === 'leo_fox' || f.id === 'zara_uni' || f.id === 'jax_bolt');
      if (mockFriends.length === 0) return;

      const randomFriend = mockFriends[Math.floor(Math.random() * mockFriends.length)];
      const pingTypes = ['nudge', 'hype', 'siren', 'spark'];
      const randomType = pingTypes[Math.floor(Math.random() * pingTypes.length)];

      const incomingPing = {
        id: Math.random().toString(36).substr(2, 9),
        type: randomType,
        sender: randomFriend.username,
        senderName: randomFriend.nickname,
        senderAvatar: randomFriend.avatar,
        senderColor: randomFriend.color,
        timestamp: Date.now()
      };

      setActivePing(incomingPing);
      setHistory((prev) => {
        const updated = [
          { ...incomingPing, direction: 'incoming' },
          ...prev
        ].slice(0, 50);
        localStorage.setItem(`ping_history_${deviceId}`, JSON.stringify(updated));
        return updated;
      });
    }, 25000); // Send mock ping every 25s if toggled

    return () => clearInterval(mockPingerInterval);
  }, [autoPinger, friends, profile, deviceId]);

  // Sync statuses of current friends from the global users database
  useEffect(() => {
    if (friends.length === 0) return;
    
    // Find matching items in globalUsers to keep statuses and nick up to date
    const updatedFriends = friends.map(f => {
      const globalVer = globalUsers.find(gu => gu.username === f.username);
      if (globalVer) {
        return {
          ...f,
          nickname: globalVer.nickname,
          avatar: globalVer.avatar,
          color: globalVer.color,
          status: globalVer.status
        };
      }
      return f;
    });

    // Check equality to avoid render infinite loop
    if (JSON.stringify(updatedFriends) !== JSON.stringify(friends)) {
      setFriends(updatedFriends);
    }
  }, [globalUsers]);

  // ----------------------------------------------------
  // Action Handlers
  // ----------------------------------------------------
  const handleOnboardingSubmit = (e) => {
    e.preventDefault();
    if (!usernameInput.trim() || !nicknameInput.trim()) return;

    const formattedUsername = usernameInput.toLowerCase().replace(/\s+/g, '_');
    const newProfile = {
      username: formattedUsername,
      nickname: nicknameInput.trim(),
      avatar: avatarSelected,
      color: colorSelected,
      status: 'Available'
    };

    setProfile(newProfile);
    setStatusMessage('Available');
  };

  const handleSendPing = (friend) => {
    if (!profile) return;

    const pingMessage = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'PING',
      pingType: selectedVibe,
      senderUsername: profile.username,
      senderName: profile.nickname,
      senderAvatar: profile.avatar,
      senderColor: profile.color,
      receiverUsername: friend.username,
      timestamp: Date.now()
    };

    // Broadcast across tabs
    if (channelRef.current) {
      channelRef.current.postMessage(pingMessage);
    }

    // Save to local outgoing history
    const historyRecord = {
      id: pingMessage.id,
      type: selectedVibe,
      sender: friend.username,
      senderName: friend.nickname,
      senderAvatar: friend.avatar,
      senderColor: friend.color,
      timestamp: Date.now(),
      direction: 'outgoing'
    };

    setHistory((prev) => {
      const updated = [historyRecord, ...prev].slice(0, 50);
      localStorage.setItem(`ping_history_${deviceId}`, JSON.stringify(updated));
      return updated;
    });

    // Vibration feedback for the sender
    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
  };

  const handleAddFriend = (userToAdd) => {
    if (friends.some(f => f.username === userToAdd.username)) return;

    const newFriend = {
      id: userToAdd.id || userToAdd.username,
      username: userToAdd.username,
      nickname: userToAdd.nickname,
      avatar: userToAdd.avatar,
      color: userToAdd.color,
      status: userToAdd.status || 'Available'
    };

    setFriends(prev => [...prev, newFriend]);
    setSearchQuery('');
  };

  const handleRemoveFriend = (usernameToRemove) => {
    setFriends(prev => prev.filter(f => f.username !== usernameToRemove));
  };

  const handleStatusChange = (newStatus) => {
    setStatusMessage(newStatus);
    if (profile) {
      setProfile(prev => ({ ...prev, status: newStatus }));
    }
  };

  const handleResetApp = () => {
    localStorage.removeItem(`ping_profile_${deviceId}`);
    localStorage.removeItem(`ping_friends_${deviceId}`);
    localStorage.removeItem(`ping_history_${deviceId}`);
    setProfile(null);
    setFriends([
      { id: 'leo_fox', username: 'leo_fox', nickname: 'Leo 🦊', avatar: '🦊', color: '#06b6d4', status: 'Chilling 🎧' },
      { id: 'zara_uni', username: 'zara_uni', nickname: 'Zara 🦄', avatar: '🦄', color: '#ec4899', status: 'Coding 💻' }
    ]);
    setHistory([]);
    setActiveTab('dash');
    setUsernameInput('');
    setNicknameInput('');
    setAvatarSelected('🦊');
    setColorSelected('#8b5cf6');
  };

  // Format timestamp readable time
  const formatTime = (timestamp) => {
    const diff = Date.now() - timestamp;
    if (diff < 60000) return 'Just now';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  // ----------------------------------------------------
  // Render Helpers
  // ----------------------------------------------------
  if (!profile) {
    return (
      <div className="phone-content" id={deviceId}>
        <div className="onboarding-screen">
          <div className="welcome-info">
            <span className="welcome-logo">⚡</span>
            <h2 className="welcome-title">Ping!</h2>
            <p className="welcome-subtitle">Instantly connect with friends. Nudge them, spark their screen, or start a hype explosion!</p>
          </div>

          <form onSubmit={handleOnboardingSubmit} className="profile-builder">
            <div className="input-group">
              <label className="input-label">Select Avatar</label>
              <div className="avatar-selector">
                {avatars.slice(0, 5).map(av => (
                  <span 
                    key={av} 
                    className={`avatar-option ${avatarSelected === av ? 'selected' : ''}`}
                    onClick={() => setAvatarSelected(av)}
                  >
                    {av}
                  </span>
                ))}
              </div>
              <div className="avatar-selector" style={{ marginTop: '5px' }}>
                {avatars.slice(5, 10).map(av => (
                  <span 
                    key={av} 
                    className={`avatar-option ${avatarSelected === av ? 'selected' : ''}`}
                    onClick={() => setAvatarSelected(av)}
                  >
                    {av}
                  </span>
                ))}
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Nickname</label>
              <input 
                type="text" 
                placeholder="e.g. Alex 🌊" 
                className="styled-input"
                value={nicknameInput}
                onChange={e => {
                  setNicknameInput(e.target.value);
                  if (!usernameInput) {
                    setUsernameInput(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ''));
                  }
                }}
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label">Unique Username</label>
              <input 
                type="text" 
                placeholder="e.g. alex_wave" 
                className="styled-input"
                value={usernameInput}
                onChange={e => setUsernameInput(e.target.value)}
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label">Brand Color</label>
              <div className="theme-color-selector">
                {colors.map(col => (
                  <span 
                    key={col.value}
                    className={`color-dot ${colorSelected === col.value ? 'active' : ''}`}
                    style={{ backgroundColor: col.value }}
                    onClick={() => setColorSelected(col.value)}
                  />
                ))}
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ marginTop: '10px' }}>
              Create Profile ⚡
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="phone-content" id={deviceId}>
      {/* Full Screen Ping Overlay Receiver */}
      <PingOverlay 
        activePing={activePing} 
        onClose={() => setActivePing(null)} 
        deviceId={deviceId}
      />

      {/* Screen Header */}
      <header className="app-header">
        <div className="user-profile-badge" onClick={() => setActiveTab('settings')}>
          <div 
            className="user-avatar" 
            style={{ 
              backgroundColor: `${profile.color}22`,
              border: `2px solid ${profile.color}`,
              boxShadow: `0 0 10px ${profile.color}44`
            }}
          >
            {profile.avatar}
          </div>
          <div className="user-info">
            <span className="user-name">{profile.nickname}</span>
            <span className="user-tag">@{profile.username}</span>
          </div>
        </div>

        {showSimulatorToggle && (
          <button className="action-icon-btn" onClick={showSimulatorToggle} title="Simulator Mode">
            🖥️
          </button>
        )}
      </header>

      {/* Scrollable Screen Body */}
      <div className="screen-scrollable-content">
        
        {/* Tab 1: Dashboard */}
        {activeTab === 'dash' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            
            {/* Vibe Selection Panel */}
            <div className="glass-card" style={{ padding: '14px' }}>
              <span className="input-label" style={{ marginBottom: '8px', display: 'block' }}>Choose Ping Mode</span>
              <div className="grid-two-columns">
                <div 
                  className={`vibe-card ${selectedVibe === 'nudge' ? 'selected' : ''}`}
                  onClick={() => setSelectedVibe('nudge')}
                >
                  <div className="vibe-icon" style={{ backgroundColor: 'rgba(6, 182, 212, 0.15)', color: '#22d3ee' }}>👉</div>
                  <div className="vibe-details">
                    <span className="vibe-title">Nudge</span>
                    <span className="vibe-desc">Subtle buzz</span>
                  </div>
                </div>

                <div 
                  className={`vibe-card ${selectedVibe === 'hype' ? 'selected' : ''}`}
                  onClick={() => setSelectedVibe('hype')}
                >
                  <div className="vibe-icon" style={{ backgroundColor: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' }}>🎉</div>
                  <div className="vibe-details">
                    <span className="vibe-title">Hype</span>
                    <span className="vibe-desc">Confetti blast</span>
                  </div>
                </div>
              </div>

              <div className="grid-two-columns">
                <div 
                  className={`vibe-card ${selectedVibe === 'siren' ? 'selected' : ''}`}
                  onClick={() => setSelectedVibe('siren')}
                >
                  <div className="vibe-icon" style={{ backgroundColor: 'rgba(244, 63, 94, 0.15)', color: '#fb7185' }}>🚨</div>
                  <div className="vibe-details">
                    <span className="vibe-title">SOS</span>
                    <span className="vibe-desc">Alarm flash</span>
                  </div>
                </div>

                <div 
                  className={`vibe-card ${selectedVibe === 'spark' ? 'selected' : ''}`}
                  onClick={() => setSelectedVibe('spark')}
                >
                  <div className="vibe-icon" style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>✨</div>
                  <div className="vibe-details">
                    <span className="vibe-title">Spark</span>
                    <span className="vibe-desc">Mood wave</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Friends Direct Access */}
            <div className="friends-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span className="input-label">My Friends ({friends.length})</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => setActiveTab('social')}>
                  + Add Friend
                </span>
              </div>

              {friends.length === 0 ? (
                <div className="empty-state glass-card">
                  <span className="empty-state-icon">👥</span>
                  <p className="empty-state-text">Your list is empty. Go to the Friends tab to add buddies!</p>
                </div>
              ) : (
                <div className="friends-list">
                  {friends.map((f) => (
                    <div className="friend-item" key={f.username}>
                      <div className="friend-main">
                        <div 
                          className="friend-avatar-circle"
                          style={{ 
                            backgroundColor: `${f.color}15`,
                            border: `1.5px solid ${f.color}`
                          }}
                        >
                          {f.avatar}
                        </div>
                        <div className="friend-info">
                          <span className="friend-name">{f.nickname}</span>
                          <span className="friend-status">{f.status || 'Offline'}</span>
                        </div>
                      </div>

                      <button 
                        className="btn-ping-action"
                        onClick={() => handleSendPing(f)}
                      >
                        Ping ⚡
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: History/Inbox */}
        {activeTab === 'history' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <span className="input-label">Recent Activity</span>
              {history.length > 0 && (
                <span 
                  style={{ fontSize: '0.72rem', color: 'var(--accent)', cursor: 'pointer', fontWeight: '500' }}
                  onClick={() => {
                    setHistory([]);
                    localStorage.removeItem(`ping_history_${deviceId}`);
                  }}
                >
                  Clear All
                </span>
              )}
            </div>

            {history.length === 0 ? (
              <div className="empty-state glass-card" style={{ padding: '60px 20px' }}>
                <span className="empty-state-icon">📥</span>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '700', marginBottom: '4px' }}>Inbox is clean</h3>
                <p className="empty-state-text">Send or receive some vibes to populate this list.</p>
              </div>
            ) : (
              <div className="history-list">
                {history.map((item) => (
                  <div key={item.id} className={`history-item ${item.direction}`}>
                    <div className="history-details">
                      <div className="history-icon-wrapper">
                        {item.senderAvatar}
                      </div>
                      <div className="history-text">
                        <span className="history-title">
                          {item.direction === 'incoming' 
                            ? `${item.senderName} pinged you`
                            : `You pinged ${item.senderName}`
                          }
                        </span>
                        <span className="history-time">{formatTime(item.timestamp)}</span>
                      </div>
                    </div>

                    <div className="history-action-area">
                      <span className={`history-ping-type ${item.type}`}>
                        {item.type}
                      </span>
                      {item.direction === 'incoming' && (
                        <button 
                          className="history-btn-quick-reply"
                          onClick={() => {
                            // Quick ping back
                            handleSendPing(item);
                          }}
                        >
                          ↩️ Ping
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Friends Management */}
        {activeTab === 'social' && (
          <div>
            <span className="input-label" style={{ marginBottom: '10px', display: 'block' }}>Search & Add Friends</span>
            
            <div className="add-friend-wrapper">
              <input 
                type="text" 
                placeholder="Search @username..." 
                className="styled-input" 
                style={{ flex: 1, padding: '10px 14px', fontSize: '0.9rem' }}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>

            {searchQuery.trim() ? (
              <div className="friends-list" style={{ marginTop: '10px' }}>
                {globalUsers
                  .filter(u => 
                    u.username !== profile.username && // Not myself
                    (u.username.includes(searchQuery.toLowerCase()) || 
                     u.nickname.toLowerCase().includes(searchQuery.toLowerCase()))
                  )
                  .map(user => {
                    const isAdded = friends.some(f => f.username === user.username);
                    return (
                      <div className="friend-item" key={user.username} style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
                        <div className="friend-main">
                          <div 
                            className="friend-avatar-circle" 
                            style={{ 
                              backgroundColor: `${user.color}15`, 
                              border: `1.5px solid ${user.color}` 
                            }}
                          >
                            {user.avatar}
                          </div>
                          <div className="friend-info">
                            <span className="friend-name">{user.nickname}</span>
                            <span className="friend-status">@{user.username}</span>
                          </div>
                        </div>

                        {isAdded ? (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', padding: '6px 10px' }}>
                            ✓ Added
                          </span>
                        ) : (
                          <button 
                            className="btn-ping-action" 
                            style={{ background: 'var(--primary)', color: 'white', borderColor: 'var(--primary)' }}
                            onClick={() => handleAddFriend(user)}
                          >
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                {globalUsers.filter(u => 
                  u.username !== profile.username && 
                  (u.username.includes(searchQuery.toLowerCase()) || 
                   u.nickname.toLowerCase().includes(searchQuery.toLowerCase()))
                ).length === 0 && (
                  <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '15px' }}>
                    No users matching "{searchQuery}"
                  </p>
                )}
              </div>
            ) : (
              <div style={{ marginTop: '10px' }}>
                <span className="input-label" style={{ marginBottom: '10px', display: 'block' }}>Directory / Online</span>
                <div className="friends-list">
                  {globalUsers
                    .filter(u => u.username !== profile.username && !friends.some(f => f.username === u.username))
                    .map(user => (
                      <div className="friend-item" key={user.username}>
                        <div className="friend-main">
                          <div 
                            className="friend-avatar-circle" 
                            style={{ 
                              backgroundColor: `${user.color}15`, 
                              border: `1.5px solid ${user.color}` 
                            }}
                          >
                            {user.avatar}
                          </div>
                          <div className="friend-info">
                            <span className="friend-name">{user.nickname}</span>
                            <span className="friend-status">{user.status || 'Offline'}</span>
                          </div>
                        </div>

                        <button 
                          className="btn-ping-action" 
                          onClick={() => handleAddFriend(user)}
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Managed Connections */}
            {friends.length > 0 && (
              <div style={{ marginTop: '24px' }}>
                <span className="input-label" style={{ marginBottom: '10px', display: 'block' }}>Manage Connections</span>
                <div className="friends-list">
                  {friends.map(f => (
                    <div className="friend-item" key={f.username} style={{ padding: '8px 12px', background: 'rgba(244, 63, 94, 0.02)', borderColor: 'rgba(244, 63, 94, 0.08)' }}>
                      <div className="friend-main">
                        <span style={{ fontSize: '1.1rem' }}>{f.avatar}</span>
                        <div className="friend-info">
                          <span className="friend-name" style={{ fontSize: '0.8rem' }}>{f.nickname}</span>
                          <span className="friend-status" style={{ fontSize: '0.65rem' }}>@{f.username}</span>
                        </div>
                      </div>
                      <span 
                        style={{ fontSize: '0.72rem', color: 'var(--accent)', cursor: 'pointer', padding: '6px' }}
                        onClick={() => handleRemoveFriend(f.username)}
                      >
                        Remove
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Settings & About */}
        {activeTab === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <span className="input-label">Profile Settings</span>
            
            {/* Status Editing Card */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span className="input-label" style={{ fontSize: '0.72rem' }}>My Status Message</span>
              <input 
                type="text" 
                className="styled-input" 
                style={{ padding: '10px 14px', fontSize: '0.85rem' }}
                value={statusMessage} 
                onChange={e => handleStatusChange(e.target.value)}
                maxLength={30}
              />
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['Available', 'Vibing', 'Busy 🤫', 'Gym mode 🏋️', 'Coding 💻', 'On a trip ✈️'].map(st => (
                  <span 
                    key={st}
                    style={{ 
                      fontSize: '0.68rem', 
                      background: 'rgba(255, 255, 255, 0.05)', 
                      padding: '4px 8px', 
                      borderRadius: '99px',
                      cursor: 'pointer',
                      border: statusMessage === st ? '1px solid var(--primary)' : '1px solid transparent'
                    }}
                    onClick={() => handleStatusChange(st)}
                  >
                    {st}
                  </span>
                ))}
              </div>
            </div>

            {/* Custom Interactive Settings */}
            <span className="input-label">App Options</span>
            <div>
              <div className="profile-setting-card">
                <div className="profile-setting-left">
                  <span>🔊</span>
                  <div className="profile-setting-right">
                    <div className="profile-setting-title">Dynamic Synthesized Audio</div>
                    <div className="profile-setting-desc">Generate sounds in browser real-time</div>
                  </div>
                </div>
                <label className="toggle-switch">
                  <input 
                    type="checkbox" 
                    checked={audioEnabled} 
                    onChange={e => setAudioEnabled(e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </div>

              <div className="profile-setting-card">
                <div className="profile-setting-left">
                  <span>🤖</span>
                  <div className="profile-setting-right">
                    <div className="profile-setting-title">AutoPinger Demo Mode</div>
                    <div className="profile-setting-desc">Mock friends randomly ping you to test</div>
                  </div>
                </div>
                <label className="toggle-switch">
                  <input 
                    type="checkbox" 
                    checked={autoPinger} 
                    onChange={e => setAutoPinger(e.target.checked)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
            </div>

            {/* How to Install as App */}
            <span className="input-label">Add to Home Screen</span>
            <div className="glass-card" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
              <p style={{ marginBottom: '8px', color: 'var(--text-primary)', fontWeight: '600' }}>
                📦 Run as Native Application
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div>
                  <span style={{ color: 'white', fontWeight: '500' }}>iOS (Safari):</span> Tap the <strong style={{ color: 'var(--secondary)' }}>Share button (📤)</strong> at the bottom of Safari, scroll down, and select <strong style={{ color: 'var(--secondary)' }}>"Add to Home Screen"</strong>.
                </div>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '8px' }}>
                  <span style={{ color: 'white', fontWeight: '500' }}>Android (Chrome):</span> Tap the <strong style={{ color: 'var(--secondary)' }}>Menu icon (3 dots)</strong> on the top-right of Chrome, and tap <strong style={{ color: 'var(--secondary)' }}>"Add to Home screen"</strong>.
                </div>
              </div>
            </div>

            <button 
              className="btn-primary" 
              style={{ background: 'none', border: '1px solid var(--accent)', color: 'var(--accent)', boxShadow: 'none', padding: '12px' }}
              onClick={handleResetApp}
            >
              Reset All Profile Data
            </button>
          </div>
        )}

      </div>

      {/* Nav Tab Bar at bottom */}
      <nav className="tab-bar">
        <button 
          className={`tab-btn ${activeTab === 'dash' ? 'active' : ''}`}
          onClick={() => setActiveTab('dash')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
          </svg>
          Home
        </button>

        <button 
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
            <polyline points="22,6 12,13 2,6"></polyline>
          </svg>
          Activity
        </button>

        <button 
          className={`tab-btn ${activeTab === 'social' ? 'active' : ''}`}
          onClick={() => setActiveTab('social')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          Friends
        </button>

        <button 
          className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
          Settings
        </button>
      </nav>

    </div>
  );
}
