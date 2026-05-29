import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  SafeAreaView, 
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Alert
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { connectSocket, disconnectSocket, sendPing, updateSocketStatus } from './src/utils/socket';
import PingOverlay from './src/components/PingOverlay';

export default function App() {
  // ----------------------------------------------------
  // Local States
  // ----------------------------------------------------
  const [profile, setProfile] = useState(null); // { username, nickname, avatar, color }
  const [activeTab, setActiveTab] = useState('dash'); // 'dash', 'history', 'directory', 'settings'
  const [activePing, setActivePing] = useState(null);
  const [selectedVibe, setSelectedVibe] = useState('nudge'); // 'nudge', 'hype', 'siren', 'spark'
  const [statusMessage, setStatusMessage] = useState('Available');
  const [backendUrl, setBackendUrl] = useState('http://localhost:3000'); // Default local server
  const [connected, setConnected] = useState(false);

  // Global online users from socket backend
  const [globalUsers, setGlobalUsers] = useState([]);
  
  // Custom Friends list (local)
  const [friends, setFriends] = useState([
    { username: 'leo_fox', nickname: 'Leo 🦊', avatar: '🦊', color: '#06b6d4', status: 'Chilling 🎧' },
    { username: 'zara_uni', nickname: 'Zara 🦄', avatar: '🦄', color: '#ec4899', status: 'Coding 💻' }
  ]);

  // Chronological ping history
  const [history, setHistory] = useState([]);

  // Mock Autopinger simulation state
  const [autoPinger, setAutoPinger] = useState(false);

  // Onboarding text inputs
  const [usernameInput, setUsernameInput] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [avatarSelected, setAvatarSelected] = useState('🦊');
  const [colorSelected, setColorSelected] = useState('#8b5cf6');

  // Input states for settings editing
  const [statusInput, setStatusInput] = useState('Available');
  const [urlInput, setUrlInput] = useState('http://localhost:3000');

  const socketRef = useRef(null);

  const avatars = ['🦊', '🦄', '⚡', '🌊', '🐼', '👾', '👻', '👑', '🐱', '🚀'];
  const colors = [
    { value: '#8b5cf6', name: 'Violet' },
    { value: '#06b6d4', name: 'Cyan' },
    { value: '#ec4899', name: 'Pink' },
    { value: '#f59e0b', name: 'Amber' },
    { value: '#10b981', name: 'Emerald' },
    { value: '#f43f5e', name: 'Rose' }
  ];

  // ----------------------------------------------------
  // Socket listeners
  // ----------------------------------------------------
  useEffect(() => {
    if (!profile || !connected) return;

    const socket = connectSocket({ ...profile, status: statusMessage }, backendUrl);
    socketRef.current = socket;

    // Listen for WebSocket status
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    // Listen for global list updates
    socket.on('user-list', (users) => {
      // Exclude myself from online users
      const onlineOthers = users.filter(u => u.username !== profile.username);
      setGlobalUsers(onlineOthers);
      
      // Update statuses of my added friends if they are online
      setFriends(prev => prev.map(f => {
        const matchingGlobal = users.find(gu => gu.username === f.username);
        if (matchingGlobal) {
          return { ...f, status: matchingGlobal.status };
        }
        return f;
      }));
    });

    // Listen for incoming realtime pings
    socket.on('receive-ping', (incomingPing) => {
      const formattedPing = {
        id: incomingPing.id,
        pingType: incomingPing.pingType,
        senderUsername: incomingPing.senderUsername,
        senderName: incomingPing.senderName,
        senderAvatar: incomingPing.senderAvatar,
        senderColor: incomingPing.senderColor,
        timestamp: Date.now()
      };

      // Open fullscreen notification overlay
      setActivePing(formattedPing);

      // Save to logs
      setHistory(prev => [
        { ...formattedPing, direction: 'incoming' },
        ...prev
      ].slice(0, 50));
    });

    return () => {
      disconnectSocket();
    };
  }, [profile, connected, backendUrl]);

  // Autopinger demo mode (simulation loops when running solo)
  useEffect(() => {
    if (!autoPinger || !profile) return;

    const interval = setInterval(() => {
      const mockFriends = friends.filter(f => f.username === 'leo_fox' || f.username === 'zara_uni');
      if (mockFriends.length === 0) return;

      const randomFriend = mockFriends[Math.floor(Math.random() * mockFriends.length)];
      const pingTypes = ['nudge', 'hype', 'siren', 'spark'];
      const randomType = pingTypes[Math.floor(Math.random() * pingTypes.length)];

      const mockPing = {
        id: Math.random().toString(36).substr(2, 9),
        pingType: randomType,
        senderUsername: randomFriend.username,
        senderName: randomFriend.nickname,
        senderAvatar: randomFriend.avatar,
        senderColor: randomFriend.color,
        timestamp: Date.now()
      };

      setActivePing(mockPing);
      setHistory(prev => [
        { ...mockPing, direction: 'incoming' },
        ...prev
      ].slice(0, 50));
    }, 28000);

    return () => clearInterval(interval);
  }, [autoPinger, friends, profile]);

  // ----------------------------------------------------
  // Action Handlers
  // ----------------------------------------------------
  const handleOnboardingSubmit = () => {
    if (!usernameInput.trim() || !nicknameInput.trim()) {
      Alert.alert('Incomplete Profile', 'Please fill in both a nickname and a username.');
      return;
    }

    const formattedUsername = usernameInput.toLowerCase().replace(/\s+/g, '_');
    const newProfile = {
      username: formattedUsername,
      nickname: nicknameInput.trim(),
      avatar: avatarSelected,
      color: colorSelected,
      status: 'Available'
    };

    setProfile(newProfile);
    setConnected(true); // Attempt sockets registration
  };

  const triggerOutgoingPing = (receiver) => {
    if (!profile || !connected) {
      Alert.alert('Disconnected', 'Please connect to the Railway backend server in Settings first.');
      return;
    }

    // Emit via sockets
    const sentData = sendPing(receiver.username, selectedVibe);

    if (sentData) {
      // Append to local history logs
      const historyRecord = {
        id: sentData.id,
        pingType: selectedVibe,
        senderUsername: receiver.username,
        senderName: receiver.nickname,
        senderAvatar: receiver.avatar,
        senderColor: receiver.color,
        timestamp: Date.now(),
        direction: 'outgoing'
      };

      setHistory(prev => [historyRecord, ...prev].slice(0, 50));
    }
  };

  const handleAddFriend = (user) => {
    if (friends.some(f => f.username === user.username)) return;
    setFriends(prev => [...prev, user]);
  };

  const handleRemoveFriend = (username) => {
    setFriends(prev => prev.filter(f => f.username !== username));
  };

  const applyStatusChange = () => {
    setStatusMessage(statusInput);
    updateSocketStatus(statusInput);
    if (profile) {
      setProfile(prev => ({ ...prev, status: statusInput }));
    }
    Alert.alert('Status Updated', `Your status is now "${statusInput}"`);
  };

  const applyServerConfig = () => {
    setBackendUrl(urlInput);
    setConnected(false); // Disconnect and reconnect
    setTimeout(() => {
      setConnected(true);
      Alert.alert('Connecting...', `Targeting backend server: ${urlInput}`);
    }, 500);
  };

  const handleResetData = () => {
    Alert.alert(
      'Reset Profile',
      'Are you sure you want to clear your local profile data?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Reset', 
          style: 'destructive',
          onPress: () => {
            disconnectSocket();
            setProfile(null);
            setConnected(false);
            setHistory([]);
            setFriends([
              { username: 'leo_fox', nickname: 'Leo 🦊', avatar: '🦊', color: '#06b6d4', status: 'Chilling 🎧' },
              { username: 'zara_uni', nickname: 'Zara 🦄', avatar: '🦄', color: '#ec4899', status: 'Coding 💻' }
            ]);
            setUsernameInput('');
            setNicknameInput('');
            setAvatarSelected('🦊');
            setColorSelected('#8b5cf6');
            setUrlInput('http://localhost:3000');
            setBackendUrl('http://localhost:3000');
            setActiveTab('dash');
          }
        }
      ]
    );
  };

  // Time elapsed formatter
  const formatTime = (ts) => {
    const diff = Date.now() - ts;
    if (diff < 60000) return 'Just now';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return new Date(ts).toLocaleDateString();
  };

  // ----------------------------------------------------
  // Component Render Splits
  // ----------------------------------------------------
  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <ExpoStatusBar style="light" />
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
            <View style={styles.welcomeContainer}>
              <Text style={styles.welcomeLogo}>⚡</Text>
              <Text style={styles.welcomeTitle}>Ping!</Text>
              <Text style={styles.welcomeSubtitle}>
                Instant real-time connection. Nudge friends, trigger confetti explosions, or sound flash sirens.
              </Text>
            </View>

            <View style={styles.formCard}>
              {/* Avatar Picker */}
              <Text style={styles.inputLabel}>Select Avatar</Text>
              <View style={styles.avatarRow}>
                {avatars.slice(0, 5).map(av => (
                  <TouchableOpacity
                    key={av}
                    style={[styles.avatarOpt, avatarSelected === av && styles.avatarOptSelected]}
                    onPress={() => setAvatarSelected(av)}
                  >
                    <Text style={styles.avatarText}>{av}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={[styles.avatarRow, { marginTop: 8 }]}>
                {avatars.slice(5, 10).map(av => (
                  <TouchableOpacity
                    key={av}
                    style={[styles.avatarOpt, avatarSelected === av && styles.avatarOptSelected]}
                    onPress={() => setAvatarSelected(av)}
                  >
                    <Text style={styles.avatarText}>{av}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Text Fields */}
              <Text style={[styles.inputLabel, { marginTop: 20 }]}>Nickname</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Alex 🌊"
                placeholderTextColor="#64748b"
                value={nicknameInput}
                onChangeText={txt => {
                  setNicknameInput(txt);
                  if (!usernameInput) {
                    setUsernameInput(txt.toLowerCase().replace(/[^a-z0-9]/g, ''));
                  }
                }}
              />

              <Text style={styles.inputLabel}>Unique Username</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. alex_wave"
                placeholderTextColor="#64748b"
                value={usernameInput}
                onChangeText={txt => setUsernameInput(txt)}
                autoCapitalize="none"
                autoCorrect={false}
              />

              {/* Color dot selectors */}
              <Text style={styles.inputLabel}>Brand Accent Color</Text>
              <View style={styles.colorRow}>
                {colors.map(col => (
                  <TouchableOpacity
                    key={col.value}
                    style={[
                      styles.colorDot, 
                      { backgroundColor: col.value },
                      colorSelected === col.value && styles.colorDotActive
                    ]}
                    onPress={() => setColorSelected(col.value)}
                  />
                ))}
              </View>

              {/* Backend endpoint config */}
              <Text style={[styles.inputLabel, { marginTop: 20 }]}>Railway Server URL</Text>
              <TextInput
                style={[styles.input, styles.codeFont]}
                placeholder="e.g. https://your-server.railway.app"
                placeholderTextColor="#64748b"
                value={urlInput}
                onChangeText={txt => {
                  setUrlInput(txt);
                  setBackendUrl(txt);
                }}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <TouchableOpacity 
                activeOpacity={0.8}
                style={[styles.submitBtn, { backgroundColor: colorSelected }]}
                onPress={handleOnboardingSubmit}
              >
                <Text style={styles.submitBtnText}>Get Connected ⚡</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ExpoStatusBar style="light" />
      
      {/* Realtime Alert Overlay */}
      <PingOverlay 
        activePing={activePing}
        onClose={() => setActivePing(null)}
      />

      {/* App Fixed Header */}
      <View style={styles.appHeader}>
        <View style={styles.headerProfile}>
          <View 
            style={[
              styles.profileIcon, 
              { backgroundColor: `${profile.color}22`, borderColor: profile.color }
            ]}
          >
            <Text style={styles.profileIconText}>{profile.avatar}</Text>
            <View style={[styles.statusDot, { backgroundColor: connected ? '#10b981' : '#ef4444' }]} />
          </View>
          <View>
            <Text style={styles.headerName}>{profile.nickname}</Text>
            <Text style={styles.headerTag}>@{profile.username}</Text>
          </View>
        </View>
        <View style={styles.headerBadge}>
          <Text style={[styles.badgeText, { color: connected ? '#10b981' : '#f43f5e' }]}>
            {connected ? 'REALTIME' : 'OFFLINE'}
          </Text>
        </View>
      </View>

      {/* Screen Body */}
      <ScrollView contentContainerStyle={styles.screenBody} keyboardShouldPersistTaps="handled">

        {/* Tab 1: Dashboard */}
        {activeTab === 'dash' && (
          <View style={styles.tabContent}>
            
            {/* Vibe Selection Panel */}
            <View style={styles.panelCard}>
              <Text style={styles.panelHeader}>Select Ping mode</Text>
              <View style={styles.vibeGrid}>
                <TouchableOpacity 
                  style={[styles.vibeCard, selectedVibe === 'nudge' && styles.vibeCardSelected]}
                  onPress={() => setSelectedVibe('nudge')}
                >
                  <Text style={styles.vibeIcon}>👉</Text>
                  <View>
                    <Text style={styles.vibeTitle}>Nudge</Text>
                    <Text style={styles.vibeDesc}>Tactile vibration</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.vibeCard, selectedVibe === 'hype' && styles.vibeCardSelected]}
                  onPress={() => setSelectedVibe('hype')}
                >
                  <Text style={styles.vibeIcon}>🎉</Text>
                  <View>
                    <Text style={styles.vibeTitle}>Hype</Text>
                    <Text style={styles.vibeDesc}>Major chime arpeggio</Text>
                  </View>
                </TouchableOpacity>
              </View>

              <View style={[styles.vibeGrid, { marginTop: 12 }]}>
                <TouchableOpacity 
                  style={[styles.vibeCard, selectedVibe === 'siren' && styles.vibeCardSelected]}
                  onPress={() => setSelectedVibe('siren')}
                >
                  <Text style={styles.vibeIcon}>🚨</Text>
                  <View>
                    <Text style={styles.vibeTitle}>SOS</Text>
                    <Text style={styles.vibeDesc}>Continuous alarm</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.vibeCard, selectedVibe === 'spark' && styles.vibeCardSelected]}
                  onPress={() => setSelectedVibe('spark')}
                >
                  <Text style={styles.vibeIcon}>✨</Text>
                  <View>
                    <Text style={styles.vibeTitle}>Spark</Text>
                    <Text style={styles.vibeDesc}>Ethereal glow</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* Friends list */}
            <Text style={styles.sectionTitle}>My Friends ({friends.length})</Text>
            {friends.map(f => (
              <View key={f.username} style={styles.friendCard}>
                <View style={styles.friendLeft}>
                  <View style={[styles.friendAvatar, { backgroundColor: `${f.color}15`, borderColor: f.color }]}>
                    <Text style={styles.friendAvatarText}>{f.avatar}</Text>
                  </View>
                  <View>
                    <Text style={styles.friendName}>{f.nickname}</Text>
                    <Text style={styles.friendStatus}>{f.status || 'Offline'}</Text>
                  </View>
                </View>
                
                <TouchableOpacity 
                  activeOpacity={0.8}
                  style={styles.pingActionBtn}
                  onPress={() => triggerOutgoingPing(f)}
                >
                  <Text style={styles.pingActionText}>Ping ⚡</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Tab 2: Activity logs */}
        {activeTab === 'history' && (
          <View style={styles.tabContent}>
            <View style={styles.historySubheader}>
              <Text style={styles.sectionTitle}>Recent Logs</Text>
              {history.length > 0 && (
                <TouchableOpacity onPress={() => setHistory([])}>
                  <Text style={styles.clearLogsText}>Clear logs</Text>
                </TouchableOpacity>
              )}
            </View>

            {history.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>📥</Text>
                <Text style={styles.emptyText}>Activity feed is empty. Start pinging friends to see logs here.</Text>
              </View>
            ) : (
              history.map(item => (
                <View key={item.id} style={[styles.historyCard, item.direction === 'incoming' ? styles.incomingBorder : styles.outgoingBorder]}>
                  <View style={styles.historyLeft}>
                    <Text style={styles.historyAvatar}>{item.senderAvatar}</Text>
                    <View>
                      <Text style={styles.historyTextMain}>
                        {item.direction === 'incoming' 
                          ? `${item.senderName} pinged you`
                          : `You pinged ${item.senderName}`
                        }
                      </Text>
                      <Text style={styles.historyTime}>{formatTime(item.timestamp)}</Text>
                    </View>
                  </View>

                  <View style={styles.historyRight}>
                    <Text style={[styles.typeBadge, styles[`badge_${item.pingType}`]]}>
                      {item.pingType}
                    </Text>
                    {item.direction === 'incoming' && (
                      <TouchableOpacity 
                        style={styles.replyBtn}
                        onPress={() => triggerOutgoingPing(item)}
                      >
                        <Text style={styles.replyText}>↩️ Reply</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* Tab 3: Online directory */}
        {activeTab === 'directory' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Global Online Users ({globalUsers.length})</Text>
            <Text style={styles.sectionDesc}>
              These users are currently connected to your Railway backend server in real-time. Add them to ping them directly!
            </Text>

            {globalUsers.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>👥</Text>
                <Text style={styles.emptyText}>No other users online right now. Launch this Expo app on another emulator or tab!</Text>
              </View>
            ) : (
              globalUsers.map(user => {
                const isAdded = friends.some(f => f.username === user.username);
                return (
                  <View key={user.username} style={styles.friendCard}>
                    <View style={styles.friendLeft}>
                      <View style={[styles.friendAvatar, { backgroundColor: `${user.color}15`, borderColor: user.color }]}>
                        <Text style={styles.friendAvatarText}>{user.avatar}</Text>
                      </View>
                      <View>
                        <Text style={styles.friendName}>{user.nickname}</Text>
                        <Text style={styles.friendStatus}>@{user.username} • {user.status}</Text>
                      </View>
                    </View>

                    {isAdded ? (
                      <Text style={styles.addedLabel}>✓ Added</Text>
                    ) : (
                      <TouchableOpacity 
                        style={[styles.pingActionBtn, { backgroundColor: 'rgba(139, 92, 246, 0.2)' }]}
                        onPress={() => handleAddFriend(user)}
                      >
                        <Text style={[styles.pingActionText, { color: '#a78bfa' }]}>+ Add</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}

            {/* Connection list removal actions */}
            {friends.length > 0 && (
              <View style={{ marginTop: 30 }}>
                <Text style={styles.sectionTitle}>Manage Friends</Text>
                {friends.map(f => (
                  <View key={f.username} style={[styles.friendCard, { paddingVertical: 10 }]}>
                    <View style={styles.friendLeft}>
                      <Text style={{ fontSize: 18 }}>{f.avatar}</Text>
                      <View style={{ marginLeft: 8 }}>
                        <Text style={{ color: '#f8fafc', fontSize: 13, fontWeight: 'bold' }}>{f.nickname}</Text>
                        <Text style={{ color: '#94a3b8', fontSize: 11 }}>@{f.username}</Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => handleRemoveFriend(f.username)}>
                      <Text style={styles.removeLabel}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Tab 4: Settings */}
        {activeTab === 'settings' && (
          <View style={styles.tabContent}>
            
            {/* Status editor */}
            <View style={styles.panelCard}>
              <Text style={styles.inputLabel}>My Custom Status</Text>
              <TextInput
                style={styles.input}
                value={statusInput}
                onChangeText={txt => setStatusInput(txt)}
                maxLength={30}
              />
              <TouchableOpacity 
                activeOpacity={0.8}
                style={[styles.submitBtn, { backgroundColor: profile.color }]}
                onPress={applyStatusChange}
              >
                <Text style={styles.submitBtnText}>Broadcast Status</Text>
              </TouchableOpacity>
            </View>

            {/* Railway server config */}
            <View style={[styles.panelCard, { marginTop: 15 }]}>
              <Text style={styles.inputLabel}>Railway Server Address</Text>
              <TextInput
                style={[styles.input, styles.codeFont]}
                placeholder="e.g. https://your-server.railway.app"
                placeholderTextColor="#64748b"
                value={urlInput}
                onChangeText={txt => setUrlInput(txt)}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity 
                activeOpacity={0.8}
                style={[styles.submitBtn, { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }]}
                onPress={applyServerConfig}
              >
                <Text style={[styles.submitBtnText, { color: '#ffffff' }]}>Reconnect Server</Text>
              </TouchableOpacity>
            </View>

            {/* App Options */}
            <View style={[styles.panelCard, { marginTop: 15 }]}>
              <Text style={styles.panelHeader}>Simulator Debug Options</Text>
              <View style={styles.toggleRow}>
                <View>
                  <Text style={styles.toggleTitle}>Autopinger Demo Loop</Text>
                  <Text style={styles.toggleDesc}>Simulates incoming pings when testing solo</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.toggleBtn, autoPinger ? styles.toggleOn : styles.toggleOff]}
                  onPress={() => setAutoPinger(!autoPinger)}
                >
                  <Text style={styles.toggleText}>{autoPinger ? 'ON' : 'OFF'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Reset App */}
            <TouchableOpacity 
              activeOpacity={0.8}
              style={styles.resetBtn}
              onPress={handleResetData}
            >
              <Text style={styles.resetBtnText}>Clear Local Profile Data</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>

      {/* Tab bar layout */}
      <View style={styles.tabBar}>
        <TouchableOpacity 
          style={styles.tabItem}
          onPress={() => setActiveTab('dash')}
        >
          <Text style={[styles.tabIcon, activeTab === 'dash' && styles.tabIconActive]}>🏠</Text>
          <Text style={[styles.tabLabel, activeTab === 'dash' && styles.tabLabelActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.tabItem}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabIcon, activeTab === 'history' && styles.tabIconActive]}>📥</Text>
          <Text style={[styles.tabLabel, activeTab === 'history' && styles.tabLabelActive]}>Activity</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.tabItem}
          onPress={() => setActiveTab('directory')}
        >
          <Text style={[styles.tabIcon, activeTab === 'directory' && styles.tabIconActive]}>👥</Text>
          <Text style={[styles.tabLabel, activeTab === 'directory' && styles.tabLabelActive]}>Online</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.tabItem}
          onPress={() => setActiveTab('settings')}
        >
          <Text style={[styles.tabIcon, activeTab === 'settings' && styles.tabIconActive]}>⚙️</Text>
          <Text style={[styles.tabLabel, activeTab === 'settings' && styles.tabLabelActive]}>Settings</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ----------------------------------------------------
// StyleSheet styling system (adapted dark glassmorphism)
// ----------------------------------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070709',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0
  },
  keyboardView: {
    flex: 1
  },
  scrollContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100%'
  },
  welcomeContainer: {
    alignItems: 'center',
    marginBottom: 35
  },
  welcomeLogo: {
    fontSize: 64,
    marginBottom: 8,
    textAlign: 'center'
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    letterSpacing: -0.5,
    marginBottom: 6
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20
  },
  formCard: {
    width: '100%',
    backgroundColor: 'rgba(18, 18, 24, 0.65)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    paddingLeft: 2
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%'
  },
  avatarOpt: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent'
  },
  avatarOptSelected: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8b5cf6'
  },
  avatarText: {
    fontSize: 20
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    color: '#f8fafc',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 16
  },
  codeFont: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 14
  },
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: 16
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: 'transparent'
  },
  colorDotActive: {
    borderColor: '#ffffff',
    transform: [{ scale: 1.15 }]
  },
  submitBtn: {
    width: '100%',
    padding: 15,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.5
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)'
  },
  headerProfile: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  profileIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    position: 'relative'
  },
  profileIconText: {
    fontSize: 20
  },
  statusDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#070709'
  },
  headerName: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: 'bold'
  },
  headerTag: {
    color: '#94a3b8',
    fontSize: 12
  },
  headerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)'
  },
  badgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1
  },
  screenBody: {
    padding: 20,
    paddingBottom: 90
  },
  tabContent: {
    width: '100%'
  },
  panelCard: {
    backgroundColor: 'rgba(18, 18, 24, 0.65)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16
  },
  panelHeader: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12
  },
  vibeGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  vibeCard: {
    flex: 0.48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 12
  },
  vibeCardSelected: {
    borderColor: '#8b5cf6',
    backgroundColor: 'rgba(139, 92, 246, 0.1)'
  },
  vibeIcon: {
    fontSize: 24,
    marginRight: 10
  },
  vibeTitle: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: 'bold'
  },
  vibeDesc: {
    color: '#94a3b8',
    fontSize: 9
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 25,
    marginBottom: 12
  },
  sectionDesc: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 2
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(18, 18, 24, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10
  },
  friendLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  friendAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  friendAvatarText: {
    fontSize: 20
  },
  friendName: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: 'bold'
  },
  friendStatus: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2
  },
  pingActionBtn: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  pingActionText: {
    color: '#a78bfa',
    fontSize: 12,
    fontWeight: 'bold'
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(18, 18, 24, 0.95)',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 10,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'space-around'
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 70
  },
  tabIcon: {
    fontSize: 20,
    color: '#94a3b8'
  },
  tabIconActive: {
    color: '#8b5cf6',
    transform: [{ scale: 1.1 }]
  },
  tabLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 4
  },
  tabLabelActive: {
    color: '#8b5cf6'
  },
  historySubheader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10
  },
  clearLogsText: {
    color: '#f43f5e',
    fontSize: 12,
    fontWeight: '600'
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(18, 18, 24, 0.4)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginTop: 10
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
    opacity: 0.5
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    borderLeftWidth: 4
  },
  incomingBorder: {
    borderLeftColor: '#8b5cf6'
  },
  outgoingBorder: {
    borderLeftColor: '#06b6d4'
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  historyAvatar: {
    fontSize: 22,
    marginRight: 10
  },
  historyTextMain: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: 'bold'
  },
  historyTime: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 2
  },
  historyRight: {
    alignItems: 'flex-end'
  },
  typeBadge: {
    fontSize: 9,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden'
  },
  badge_nudge: { backgroundColor: 'rgba(6, 182, 212, 0.15)', color: '#22d3ee' },
  badge_hype: { backgroundColor: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' },
  badge_siren: { backgroundColor: 'rgba(244, 63, 94, 0.15)', color: '#fb7185' },
  badge_spark: { backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399' },
  replyBtn: {
    marginTop: 6
  },
  replyText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: 'bold'
  },
  addedLabel: {
    color: '#94a3b8',
    fontSize: 12,
    marginRight: 10
  },
  removeLabel: {
    color: '#f43f5e',
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4
  },
  toggleTitle: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: 'bold'
  },
  toggleDesc: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 2
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  toggleOn: {
    backgroundColor: '#8b5cf6'
  },
  toggleOff: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)'
  },
  toggleText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold'
  },
  resetBtn: {
    borderWidth: 1,
    borderColor: '#f43f5e',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 25
  },
  resetBtnText: {
    color: '#f43f5e',
    fontWeight: 'bold',
    fontSize: 14
  }
});
