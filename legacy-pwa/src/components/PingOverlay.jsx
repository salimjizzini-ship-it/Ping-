import React, { useEffect, useRef, useState } from 'react';
import { playPingSound } from '../utils/sounds';

export default function PingOverlay({ activePing, onClose, deviceId }) {
  const canvasRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [sparkEmojis, setSparkEmojis] = useState([]);

  useEffect(() => {
    if (!activePing) {
      setVisible(false);
      return;
    }

    setVisible(true);
    
    // Play synthesized sound matching the ping type
    playPingSound(activePing.type);

    // Mobile hardware haptic trigger
    if (activePing.type === 'nudge' && navigator.vibrate) {
      navigator.vibrate([100, 50, 100]);
    } else if (activePing.type === 'siren' && navigator.vibrate) {
      navigator.vibrate([300, 100, 300, 100, 300]);
    } else if (navigator.vibrate) {
      navigator.vibrate(80);
    }

    // Apply native-like CSS shake animation to the parent device frame
    const phoneFrame = document.querySelector(`.mobile-device-frame:has(#${deviceId})`) || 
                       document.getElementById(deviceId);
    if (phoneFrame) {
      phoneFrame.classList.add('shake-animation');
      const timer = setTimeout(() => {
        phoneFrame.classList.remove('shake-animation');
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [activePing, deviceId]);

  // Hype Confetti Particle System
  useEffect(() => {
    if (!activePing || activePing.type !== 'hype' || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    // Set canvas dimensions
    const resizeCanvas = () => {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    };
    resizeCanvas();

    // Color particles matching the sender's color or dynamic palette
    const colors = [activePing.senderColor || '#8b5cf6', '#06b6d4', '#ec4899', '#f59e0b', '#10b981', '#ffffff'];
    const particles = [];

    // Initialize 80 confetti particles at the center-bottom of screen (exploding upwards)
    for (let i = 0; i < 80; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height - 20,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        speedX: (Math.random() - 0.5) * 12,
        speedY: -Math.random() * 15 - 8,
        gravity: 0.4,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10
      });
    }

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let activeCount = 0;
      particles.forEach((p) => {
        p.x += p.speedX;
        p.y += p.speedY;
        p.speedY += p.gravity;
        p.rotation += p.rotationSpeed;

        // Draw particle
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        
        // Random shape: rectangle or circle
        if (p.size % 2 === 0) {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.5);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Keep updating as long as particles are within the viewport
        if (p.y < canvas.height + 50) {
          activeCount++;
        }
      });

      if (activeCount > 0) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [activePing]);

  // Spark Emoji Floater System
  useEffect(() => {
    if (!activePing || activePing.type !== 'spark') return;

    const emojis = [activePing.senderAvatar || '✨', '✨', '💖', '🔥', '⚡', '🎉', '🌟'];
    const floaters = [];
    
    for (let i = 0; i < 15; i++) {
      floaters.push({
        id: i,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        left: Math.random() * 80 + 10, // 10% to 90%
        delay: Math.random() * 1.2,
        duration: Math.random() * 1.5 + 1.5,
        fontSize: Math.random() * 1.5 + 1.2
      });
    }
    setSparkEmojis(floaters);
  }, [activePing]);

  if (!activePing || !visible) return null;

  // Compute text styling based on type
  const getPingTitle = () => {
    switch (activePing.type) {
      case 'nudge': return 'Nudged You!';
      case 'hype': return 'Hyped You Up!';
      case 'siren': return 'SOS Alert!';
      case 'spark': return 'Sent You a Vibe!';
      default: return 'Pinged You!';
    }
  };

  const getOverlayStyles = () => {
    if (activePing.type === 'spark') {
      return {
        background: `radial-gradient(circle at center, rgba(18, 18, 24, 0.9) 30%, ${activePing.senderColor || 'var(--primary)'}44 100%)`
      };
    }
    return {};
  };

  return (
    <div 
      className="ping-fullscreen-overlay" 
      style={getOverlayStyles()}
      onClick={onClose}
    >
      {/* Dynamic Background Overlays */}
      {activePing.type === 'siren' && <div className="sos-overlay-background" />}
      
      {activePing.type === 'hype' && (
        <canvas ref={canvasRef} className="confetti-canvas" />
      )}

      {activePing.type === 'spark' && (
        <div className="spark-overlay-background">
          {sparkEmojis.map((f) => (
            <span
              key={f.id}
              style={{
                position: 'absolute',
                left: `${f.left}%`,
                bottom: '-50px',
                fontSize: `${f.fontSize}rem`,
                animation: `floatUp ${f.duration}s cubic-bezier(0.1, 0.8, 0.3, 1) forwards`,
                animationDelay: `${f.delay}s`,
                opacity: 0,
                pointerEvents: 'none'
              }}
            >
              {f.emoji}
            </span>
          ))}
          <style>{`
            @keyframes floatUp {
              0% { transform: translateY(0) scale(0.5); opacity: 0; }
              20% { opacity: 0.9; }
              100% { transform: translateY(-500px) rotate(${Math.random() * 90 - 45}deg) scale(1.2); opacity: 0; }
            }
          `}</style>
        </div>
      )}

      {/* Main Alert Card */}
      <div 
        className="ping-overlay-card" 
        style={{ borderTop: `5px solid ${activePing.senderColor || 'var(--primary)'}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="ping-overlay-icon">
          {activePing.type === 'nudge' && '👉'}
          {activePing.type === 'hype' && '🎉'}
          {activePing.type === 'siren' && '🚨'}
          {activePing.type === 'spark' && '✨'}
        </span>
        
        <h2 className="ping-overlay-sender">
          {activePing.senderAvatar} {activePing.senderName}
        </h2>
        <p className="ping-overlay-message">{getPingTitle()}</p>
        
        <button 
          className="btn-primary" 
          style={{ 
            background: `linear-gradient(135deg, ${activePing.senderColor || 'var(--primary)'} 0%, #1e1b4b 120%)`,
            boxShadow: `0 8px 20px ${(activePing.senderColor || 'var(--primary)')}44`,
            width: '100%'
          }}
          onClick={onClose}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
