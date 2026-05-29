import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Modal, Animated, Vibration, Dimensions } from 'react-native';
import { Audio } from 'expo-av';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Standard digital sound alerts (using high-quality royalty-free sound effects hosted globally)
const SOUNDS = {
  nudge: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-84.wav', // Quick pop
  hype: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-84.wav',   // Uplifting chime arpeggio
  siren: 'https://assets.mixkit.co/active_storage/sfx/992/992-84.wav',    // Warning buzz
  spark: 'https://assets.mixkit.co/active_storage/sfx/2013/2013-84.wav'   // Magic sparkles
};

export default function PingOverlay({ activePing, onClose }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const colorPulseAnim = useRef(new Animated.Value(0)).current;
  const soundRef = useRef(null);

  useEffect(() => {
    if (!activePing) {
      cleanup();
      return;
    }

    // Trigger visual fade & zoom transitions
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true
      })
    ]).start();

    // Trigger sound alerts
    playSound(activePing.pingType);

    // Trigger haptic vibration patterns
    triggerVibrations(activePing.pingType);

    // Trigger physical shaking if Nudge or Siren
    if (activePing.pingType === 'nudge' || activePing.pingType === 'siren') {
      triggerShake();
    }

    // Strobing background animation for SOS / Siren
    if (activePing.pingType === 'siren') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(colorPulseAnim, { toValue: 1, duration: 400, useNativeDriver: false }),
          Animated.timing(colorPulseAnim, { toValue: 0, duration: 400, useNativeDriver: false })
        ])
      ).start();
    }

  }, [activePing]);

  const cleanup = () => {
    Vibration.cancel();
    if (soundRef.current) {
      soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
    }
  };

  const playSound = async (type) => {
    try {
      // Ensure audio mode is set correctly for iOS/Android speaker
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        shouldRouteThroughEarpieceAndroid: false
      });

      const soundUrl = SOUNDS[type];
      if (soundUrl) {
        if (soundRef.current) {
          await soundRef.current.unloadAsync();
        }
        const { sound } = await Audio.Sound.createAsync(
          { uri: soundUrl },
          { shouldPlay: true, volume: 1.0 }
        );
        soundRef.current = sound;
      }
    } catch (error) {
      console.warn('[Overlay] Failed playing native sound:', error.message);
    }
  };

  const triggerVibrations = (type) => {
    Vibration.cancel();
    switch (type) {
      case 'nudge':
        Vibration.vibrate(200); // Standard swift nudge
        break;
      case 'hype':
        Vibration.vibrate([0, 100, 80, 100, 80, 200]); // Sync rhythmic pulse
        break;
      case 'siren':
        // Continuous emergency loop until dismissed
        Vibration.vibrate([0, 400, 100, 400, 100, 400, 100], true);
        break;
      case 'spark':
        Vibration.vibrate(100);
        break;
      default:
        Vibration.vibrate(150);
    }
  };

  const triggerShake = () => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -15, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 15, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 12, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true })
    ]).start();
  };

  const getPingTitle = () => {
    if (!activePing) return '';
    switch (activePing.pingType) {
      case 'nudge': return 'Nudged You!';
      case 'hype': return 'Hyped You Up!';
      case 'siren': return 'SOS Alert!';
      case 'spark': return 'Sent You a Vibe!';
      default: return 'Pinged You!';
    }
  };

  const handleDismiss = () => {
    cleanup();
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 0.8, duration: 200, useNativeDriver: true })
    ]).start(() => {
      onClose();
    });
  };

  if (!activePing) return null;

  // Background flashing logic for SOS (red strobing)
  const strobeBgColor = colorPulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(7, 7, 9, 0.95)', 'rgba(244, 63, 94, 0.35)']
  });

  const borderThemeColor = activePing.senderColor || '#8b5cf6';

  return (
    <Modal
      transparent
      animationType="none"
      visible={!!activePing}
      onRequestClose={handleDismiss}
    >
      <Animated.View 
        style={[
          styles.overlayBg, 
          { opacity: fadeAnim },
          activePing.pingType === 'siren' ? { backgroundColor: strobeBgColor } : null
        ]}
      >
        <Animated.View 
          style={[
            styles.alertCard,
            { 
              transform: [{ scale: scaleAnim }, { translateX: shakeAnim }],
              borderTopColor: borderThemeColor
            }
          ]}
        >
          <Text style={styles.emoji}>
            {activePing.pingType === 'nudge' && '👉'}
            {activePing.pingType === 'hype' && '🎉'}
            {activePing.pingType === 'siren' && '🚨'}
            {activePing.pingType === 'spark' && '✨'}
          </Text>

          <Text style={styles.sender}>
            {activePing.senderAvatar} {activePing.senderName}
          </Text>
          
          <Text style={styles.message}>{getPingTitle()}</Text>

          <TouchableOpacity 
            activeOpacity={0.8}
            style={[styles.dismissBtn, { backgroundColor: borderThemeColor }]}
            onPress={handleDismiss}
          >
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayBg: {
    flex: 1,
    backgroundColor: 'rgba(7, 7, 9, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  alertCard: {
    width: '90%',
    maxWidth: 320,
    backgroundColor: '#121218',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderTopWidth: 5,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10
  },
  emoji: {
    fontSize: 60,
    marginBottom: 15
  },
  sender: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 6,
    textAlign: 'center'
  },
  message: {
    fontSize: 15,
    color: '#94a3b8',
    marginBottom: 24,
    textAlign: 'center',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1
  },
  dismissBtn: {
    width: '100%',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dismissText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.5
  }
});
