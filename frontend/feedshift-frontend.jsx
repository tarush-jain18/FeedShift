import React, { useState, createContext, useContext, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

// Turns an axios error into the backend's {"error": "..."} message when available.
const apiErrorMessage = (err) =>
  (err && err.response && err.response.data && err.response.data.error) ||
  (err && err.message) ||
  'Request failed';
import {
  Brain, LogOut, Home, Zap, TrendingUp, Target, Search, Share2, Eye, Flag,
  ChevronRight, Menu, X, Play, Clock, Award, User, Settings, AlertCircle,
  CheckCircle2, XCircle, HelpCircle, Lock, Mail, ArrowRight, Bell,
  Flame, BarChart2, Shield, Star, Puzzle, ImageIcon,
  ChevronDown, Filter, SlidersHorizontal, Save, Camera, Edit3, BookOpen, Crosshair
} from 'lucide-react';

// ============================================================================
// RANK SYSTEM
// ============================================================================
const RANKS = [
  { title: 'Rookie Detective',    minXp: 0,     maxXp: 500,   color: '#9CA3AF', badge: '🔍' },
  { title: 'Field Investigator',  minXp: 500,   maxXp: 1500,  color: '#3B82F6', badge: '🕵️' },
  { title: 'Senior Analyst',      minXp: 1500,  maxXp: 3000,  color: '#10B981', badge: '📊' },
  { title: 'Lead Detective',      minXp: 3000,  maxXp: 6000,  color: '#F59E0B', badge: '⚡' },
  { title: 'Master Investigator', minXp: 6000,  maxXp: 12000, color: '#8B5CF6', badge: '🏆' },
  { title: 'Truth Seeker',        minXp: 12000, maxXp: 25000, color: '#EC4899', badge: '💎' },
  { title: 'Legendary Oracle',    minXp: 25000, maxXp: Infinity, color: '#6366F1', badge: '👑' },
];

const getRankForXp = (xp = 0) => {
  return RANKS.find(r => xp >= r.minXp && xp < r.maxXp) || RANKS[RANKS.length - 1];
};

const getLevelForXp = (xp = 0) => {
  return RANKS.findIndex(r => xp >= r.minXp && xp < r.maxXp) + 1;
};

const getXpProgress = (xp = 0) => {
  const rank = getRankForXp(xp);
  if (rank.maxXp === Infinity) return 100;
  const progress = xp - rank.minXp;
  const range = rank.maxXp - rank.minXp;
  return Math.round((progress / range) * 100);
};

// ============================================================================
// STREAK UTILS (localStorage-based, date-aware)
// ============================================================================
const STREAK_KEY = 'fs_streak';

const getTodayStr = () => new Date().toISOString().slice(0, 10);

const loadStreak = () => {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) return { count: 0, lastDate: null, weekActivity: [] };
    return JSON.parse(raw);
  } catch { return { count: 0, lastDate: null, weekActivity: [] }; }
};

const saveStreak = (data) => {
  localStorage.setItem(STREAK_KEY, JSON.stringify(data));
};

const updateStreakOnActivity = () => {
  const today = getTodayStr();
  const streak = loadStreak();
  if (streak.lastDate === today) return streak; // already counted today

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().slice(0, 10);

  const newCount = streak.lastDate === yStr ? streak.count + 1 : 1;

  // Build week activity: last 7 days
  const weekActivity = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    weekActivity.push(d.toISOString().slice(0, 10));
  }

  const existing = streak.activityDates || [];
  if (!existing.includes(today)) existing.push(today);
  // Keep only last 30 days
  const trimmed = existing.filter(d => d >= weekActivity[0]);

  const updated = { count: newCount, lastDate: today, activityDates: trimmed, weekActivity };
  saveStreak(updated);
  return updated;
};

const getWeekActivity = () => {
  const streak = loadStreak();
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dStr = d.toISOString().slice(0, 10);
    result.push((streak.activityDates || []).includes(dStr));
  }
  return result;
};

// ============================================================================
// AUTH CONTEXT
// ============================================================================
const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('fs_user');
    return stored ? JSON.parse(stored) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('fs_token'));
  const [loading, setLoading] = useState(false);

  const buildUserFromProfile = (profile, userId, email, username, accessToken) => {
    const xp = profile.xp || 0;
    const rank = getRankForXp(xp);
    const streakData = loadStreak();
    return {
      id: userId,
      email,
      name: username || profile.username || 'Detective',
      level: getLevelForXp(xp),
      xp,
      nextXp: rank.maxXp === Infinity ? xp + 1000 : rank.maxXp,
      score: profile.score || 0,
      casesCompleted: profile.cases_completed || 0,
      accuracy: profile.accuracy || 0,
      streak: streakData.count || 0,
      rank: rank.title,
      rankColor: rank.color,
      rankBadge: rank.badge,
      avatar: (username || 'D').slice(0, 2).toUpperCase()
    };
  };

  const login = async (email, password) => {
    setLoading(true);
    try {
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);

      let response;
      try {
        response = await axios.post(`${API_BASE}/auth/login`, formData, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });
      } catch (err) {
        throw new Error(apiErrorMessage(err));
      }

      const { access_token, user_id, username } = response.data;
      localStorage.setItem('fs_token', access_token);
      setToken(access_token);

      const profileResponse = await axios.get(`${API_BASE}/profile/`, {
        headers: { Authorization: `Bearer ${access_token}` }
      });

      const realUser = buildUserFromProfile(profileResponse.data, user_id, email, username, access_token);
      setUser(realUser);
      localStorage.setItem('fs_user', JSON.stringify(realUser));
      return realUser;
    } finally {
      setLoading(false);
    }
  };

  const register = async (email, password, name) => {
    setLoading(true);
    try {
      // Credentials go in the JSON body, never in the URL.
      try {
        await axios.post(`${API_BASE}/auth/register`, { username: name, email, password });
      } catch (err) {
        throw new Error(apiErrorMessage(err));
      }
      return await login(email, password);
    } finally {
      setLoading(false);
    }
  };

  const refreshUser = async () => {
    const t = localStorage.getItem('fs_token');
    if (!t) return;
    try {
      const res = await axios.get(`${API_BASE}/profile/`, {
        headers: { Authorization: `Bearer ${t}` }
      });
      const stored = JSON.parse(localStorage.getItem('fs_user') || '{}');
      const updated = buildUserFromProfile(res.data, stored.id, stored.email, res.data.username, t);
      setUser(updated);
      localStorage.setItem('fs_user', JSON.stringify(updated));
    } catch {}
  };

  const logout = () => {
    setUser(null); setToken(null);
    localStorage.removeItem('fs_user');
    localStorage.removeItem('fs_token');
  };

  return (
    <AuthContext.Provider value={{ user, setUser, token, login, register, logout, loading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => useContext(AuthContext);

// ============================================================================
// API CONFIG & ADAPTERS
// ============================================================================
const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const CATEGORY_STYLES = {
  Science:    { color: '#3B82F6', image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&h=300&fit=crop' },
  Politics:   { color: '#EF4444', image: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=400&h=300&fit=crop' },
  Health:     { color: '#10B981', image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400&h=300&fit=crop' },
  Finance:    { color: '#F59E0B', image: 'https://images.unsplash.com/photo-1591696205602-2f950c417cb9?w=400&h=300&fit=crop' },
  Technology: { color: '#8B5CF6', image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400&h=300&fit=crop' },
  Social:     { color: '#EC4899', image: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=400&h=300&fit=crop' },
};
const DEFAULT_CATEGORY_STYLE = { color: '#6366F1', image: 'https://images.unsplash.com/photo-1495020689067-958852a7765e?w=400&h=300&fit=crop' };
const getCategoryStyle = (cat) => CATEGORY_STYLES[cat] || DEFAULT_CATEGORY_STYLE;
const DIFFICULTY_LEVEL = { Easy: 1, Medium: 2, Hard: 3 };
const difficultyToLevel = (d) => DIFFICULTY_LEVEL[d] ?? 2;
const makeSubtitle = (text, max = 70) => !text ? '' : text.length > max ? `${text.slice(0, max).trim()}...` : text;

const adaptCaseSummary = (c) => {
  const style = getCategoryStyle(c.category);
  return { ...c, image: style.image, categoryColor: style.color, subtitle: makeSubtitle(c.content || c.category), difficulty: difficultyToLevel(c.difficulty) };
};

const adaptCaseDetail = (c) => {
  const style = getCategoryStyle(c.category);
  return { ...c, categoryColor: style.color, difficultyLabel: c.difficulty, difficulty: difficultyToLevel(c.difficulty), virality: c.virality ?? 92 };
};

const initials = (name) => (name || 'D').slice(0, 2).toUpperCase();

const adaptLeaderboard = (rows) => {
  const currentUsername = (() => {
    try { const s = localStorage.getItem('fs_user'); return s ? JSON.parse(s).name : null; } catch { return null; }
  })();
  return (rows || []).map((row) => ({
    ...row,
    name: row.username,
    avatar: initials(row.username),
    level: getLevelForXp(row.xp || 0),
    rank: getRankForXp(row.xp || 0).title,
    accuracy: row.cases_completed ? Math.round((row.score / (row.cases_completed * 500)) * 100) : 0,
    isYou: currentUsername != null && row.username === currentUsername,
  }));
};

const apiService = {
  getCases: async () => {
    const token = localStorage.getItem('fs_token');
    const res = await axios.get(`${API_BASE}/cases/`, { headers: { Authorization: `Bearer ${token}` } });
    return (res.data || []).map(adaptCaseSummary);
  },
  getCase: async (id) => {
    const token = localStorage.getItem('fs_token');
    const res = await axios.get(`${API_BASE}/cases/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    return adaptCaseDetail(res.data);
  },
  getLeaderboard: async () => {
    const token = localStorage.getItem('fs_token');
    const res = await axios.get(`${API_BASE}/leaderboard/`, { headers: { Authorization: `Bearer ${token}` } });
    return adaptLeaderboard(res.data);
  },
  getProfile: async () => {
    const token = localStorage.getItem('fs_token');
    const res = await axios.get(`${API_BASE}/profile/`, { headers: { Authorization: `Bearer ${token}` } });
    return res.data;
  },
  startInvestigation: async (caseId) => {
    const token = localStorage.getItem('fs_token');
    try {
      const res = await axios.post(`${API_BASE}/investigation/start`, null, {
        params: { case_id: Number(caseId) }, headers: { Authorization: `Bearer ${token}` }
      });
      return res.data;
    } catch (err) {
      // 409: this case was already solved; return its investigation so the UI can show it.
      if (err.response && err.response.status === 409) {
        return { ...err.response.data, status: 'completed' };
      }
      throw err;
    }
  },
  investigationAction: async (investigationId, actionType, evidenceId) => {
    const token = localStorage.getItem('fs_token');
    const res = await axios.post(`${API_BASE}/investigation/action`, null, {
      params: { investigation_id: Number(investigationId), action_type: actionType, evidence_id: Number(evidenceId) },
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  },
  submitVerdict: async (investigationId, verdict) => {
    const token = localStorage.getItem('fs_token');
    const res = await axios.post(`${API_BASE}/investigation/${investigationId}/verdict`, null, {
      params: { verdict }, headers: { Authorization: `Bearer ${token}` }
    });
    return res.data;
  }
};

// ============================================================================
// DIFFICULTY DOTS
// ============================================================================
const DifficultyDots = ({ level, color = '#EF4444' }) => (
  <div style={{ display: 'flex', gap: 3 }}>
    {[1, 2, 3].map(i => (
      <div key={i} style={{ width: 8, height: 8, borderRadius: 99, background: i <= level ? color : '#E5E7EB' }} />
    ))}
  </div>
);

// ============================================================================
// SIDEBAR
// ============================================================================
const Sidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState(() => {
    const path = window.location.pathname;
    if (path.includes('leaderboard')) return 'leaderboard';
    if (path.includes('profile')) return 'profile';
    if (path.includes('settings')) return 'settings';
    if (path.includes('investigate')) return 'investigate';
    return 'dashboard';
  });

  if (!user) return null;

  const navItems = [
    { id: 'dashboard',   label: 'Dashboard',      icon: Home,    path: '/dashboard' },
    { id: 'investigate', label: 'Investigations',  icon: Search,  path: '/investigate' },
    { id: 'leaderboard', label: 'Leaderboard',     icon: Award,   path: '/leaderboard' },
    { id: 'profile',     label: 'Profile',         icon: User,    path: '/profile' },
    { id: 'settings',    label: 'Settings',        icon: Settings, path: '/settings' },
  ];

  return (
    <div style={{
      width: 220, minHeight: '100vh', background: '#fff',
      borderRight: '1px solid #E5E7EB', display: 'flex',
      flexDirection: 'column', position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 40,
      fontFamily: 'Inter, system-ui, sans-serif'
    }}>
      <div style={{ padding: '24px 20px 16px', borderBottom: '1px solid #F3F4F6' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>
            <span style={{ color: '#111' }}>FEED</span>
            <span style={{ color: '#6366F1' }}>SHIFT</span>
          </span>
        </div>
        <p style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 500 }}>See Beyond. Think Deep.</p>
      </div>

      <nav style={{ flex: 1, padding: '12px 10px', overflowY: 'auto' }}>
        {navItems.map(item => {
          const isActive = active === item.id;
          return (
            <button key={item.id}
              onClick={() => { setActive(item.id); navigate(item.path); }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 12px', borderRadius: 10, marginBottom: 2, border: 'none',
                background: isActive ? '#EEF2FF' : 'transparent',
                color: isActive ? '#4F46E5' : '#6B7280',
                fontWeight: isActive ? 600 : 400, fontSize: 14,
                cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s'
              }}>
              <item.icon size={18} />{item.label}
            </button>
          );
        })}
      </nav>

      {/* Rank card */}
      <div style={{
        margin: '8px 12px 12px', borderRadius: 12, background: '#F5F3FF',
        padding: '14px 12px', position: 'relative', overflow: 'hidden'
      }}>
        <div style={{ fontSize: 28, marginBottom: 6 }}>{user.rankBadge}</div>
        <p style={{ fontSize: 13, fontWeight: 700, color: '#4F46E5', marginBottom: 2 }}>{user.rank}</p>
        <p style={{ fontSize: 11, color: '#7C3AED', fontWeight: 500 }}>Level {user.level} · {user.xp.toLocaleString()} XP</p>
        <div style={{ marginTop: 8, background: '#DDD6FE', borderRadius: 99, height: 4 }}>
          <div style={{ width: `${getXpProgress(user.xp)}%`, height: '100%', background: '#6366F1', borderRadius: 99, transition: 'width 0.4s ease' }} />
        </div>
      </div>

      {/* Logout */}
      <button onClick={logout} style={{
        margin: '0 12px 16px', display: 'flex', alignItems: 'center', gap: 8,
        padding: '9px 12px', borderRadius: 10, border: 'none', background: 'transparent',
        color: '#9CA3AF', fontSize: 13, fontWeight: 500, cursor: 'pointer'
      }}>
        <LogOut size={16} /> Log out
      </button>
    </div>
  );
};

// ============================================================================
// TOP BAR
// ============================================================================
const TopBar = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 220, right: 0, height: 60,
      background: '#fff', borderBottom: '1px solid #E5E7EB',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 28px', zIndex: 30, fontFamily: 'Inter, system-ui, sans-serif'
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: '#F9FAFB', border: '1px solid #E5E7EB',
        borderRadius: 10, padding: '8px 14px', width: 340
      }}>
        <Search size={15} color="#9CA3AF" />
        <span style={{ fontSize: 14, color: '#9CA3AF' }}>Search cases, topics, evidence...</span>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: '#D1D5DB', background: '#F3F4F6', padding: '2px 6px', borderRadius: 4 }}>⌘K</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#FFF7ED', borderRadius: 8, padding: '5px 10px' }}>
          <span style={{ fontSize: 14 }}>🔥</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#EA580C' }}>{user.streak}</span>
        </div>
        <div style={{ position: 'relative', cursor: 'pointer' }}>
          <Bell size={20} color="#6B7280" />
          <div style={{
            position: 'absolute', top: -4, right: -4, width: 16, height: 16,
            background: '#EF4444', borderRadius: 99, display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <span style={{ color: '#fff', fontSize: 9, fontWeight: 700 }}>1</span>
          </div>
        </div>
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
          onClick={() => navigate('/profile')}
        >
          <div style={{
            width: 34, height: 34, borderRadius: 99, background: '#E0E7FF',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 700, color: '#4F46E5'
          }}>
            {user.avatar}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#111', lineHeight: 1.2 }}>{user.name}</div>
            <div style={{ fontSize: 11, color: user.rankColor, fontWeight: 600 }}>{user.rank}</div>
          </div>
          <ChevronDown size={14} color="#9CA3AF" />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SKILL MODAL
// ============================================================================
const SKILLS_DATA = [
  {
    id: 'spot-bias',
    label: 'Spot Bias',
    icon: '👁',
    bg: '#EFF6FF', iconBg: '#DBEAFE', color: '#3B82F6',
    description: 'Learn to identify confirmation bias, framing effects, and selective reporting in news articles.',
    tips: ['Look for emotionally charged language', 'Check what information is omitted', 'Consider the headline vs body mismatch'],
    cases: 'Best for: Politics, Social Media'
  },
  {
    id: 'check-source',
    label: 'Check Source',
    icon: '🛡',
    bg: '#F0FDF4', iconBg: '#DCFCE7', color: '#16A34A',
    description: 'Master the art of verifying sources — from domain credibility to author expertise and funding transparency.',
    tips: ['Cross-reference with 3+ independent sources', 'Check the "About" page of publishers', 'Look for peer-reviewed backing'],
    cases: 'Best for: Science, Health'
  },
  {
    id: 'context',
    label: 'Understand Context',
    icon: '🧩',
    bg: '#FFF7ED', iconBg: '#FED7AA', color: '#EA580C',
    description: 'Develop the ability to situate information within its historical, cultural, and political context.',
    tips: ['Ask "what else was happening at the time?"', 'Identify who benefits from this narrative', 'Search for the original source of a statistic'],
    cases: 'Best for: Finance, Politics'
  },
  {
    id: 'verify-media',
    label: 'Verify Media',
    icon: '🖼',
    bg: '#F5F3FF', iconBg: '#EDE9FE', color: '#7C3AED',
    description: 'Spot manipulated images, out-of-context videos, and deepfakes using reverse search and metadata analysis.',
    tips: ['Run reverse image search (Google/TinEye)', 'Check EXIF data on images', 'Look for compression artifacts and lighting inconsistencies'],
    cases: 'Best for: Social Media, Technology'
  },
];

const SkillModal = ({ skill, onClose }) => {
  if (!skill) return null;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 100, padding: 24
      }}
    >
      <motion.div
        initial={{ scale: 0.94, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 20 }}
        onClick={e => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 20, padding: 32, maxWidth: 440,
          width: '100%', boxShadow: '0 20px 60px rgba(0,0,0,0.15)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14, background: skill.iconBg,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, flexShrink: 0
          }}>{skill.icon}</div>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#111', marginBottom: 4 }}>{skill.label}</h2>
            <span style={{ fontSize: 12, color: skill.color, fontWeight: 600, background: skill.iconBg, padding: '3px 8px', borderRadius: 99 }}>
              {skill.cases}
            </span>
          </div>
        </div>

        <p style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.7, marginBottom: 20 }}>{skill.description}</p>

        <div style={{ background: '#F9FAFB', borderRadius: 12, padding: 16, marginBottom: 24 }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>Key Techniques</p>
          {skill.tips.map((tip, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 6, height: 6, borderRadius: 99, background: skill.color, marginTop: 6, flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: '#374151', lineHeight: 1.5 }}>{tip}</span>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1, padding: '12px', background: skill.color, color: '#fff',
              border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer'
            }}
          >
            Practice This Skill →
          </button>
          <button
            onClick={onClose}
            style={{
              padding: '12px 16px', background: '#F3F4F6', color: '#6B7280',
              border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer'
            }}
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ============================================================================
// DASHBOARD
// ============================================================================
const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cases, setCases] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSkill, setActiveSkill] = useState(null);

  useEffect(() => {
    Promise.all([apiService.getCases(), apiService.getLeaderboard()]).then(([c, l]) => {
      setCases(c); setLeaderboard(l); setLoading(false);
    });
  }, []);

  const xpPct = getXpProgress(user.xp);
  const weekDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const weekActivity = getWeekActivity();

  return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', background: '#F9FAFB', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <AnimatePresence>
        {activeSkill && <SkillModal skill={activeSkill} onClose={() => setActiveSkill(null)} />}
      </AnimatePresence>

      <div style={{ display: 'flex', gap: 0 }}>
        {/* MAIN CONTENT */}
        <div style={{ flex: 1, padding: '28px 24px', maxWidth: 'calc(100% - 300px)' }}>
          {/* HERO BANNER */}
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            style={{
              background: '#FFF8F0', borderRadius: 16, padding: '32px 36px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: 28, position: 'relative', overflow: 'hidden', border: '1px solid #FDE8CC'
            }}
          >
            <div style={{ zIndex: 1 }}>
              <h1 style={{ fontSize: 32, fontWeight: 800, color: '#111', lineHeight: 1.2, marginBottom: 12 }}>
                The Truth is<br />Your Best Weapon.
              </h1>
              <div style={{ width: 60, height: 3, background: '#6366F1', borderRadius: 2, marginBottom: 14 }} />
              <p style={{ fontSize: 15, color: '#6B7280', marginBottom: 24, maxWidth: 340 }}>
                Investigate real-world cases. Question more. Believe less.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <button onClick={() => navigate('/investigate')} style={{
                  background: '#111', color: '#fff', border: 'none', borderRadius: 10,
                  padding: '11px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 8
                }}>
                  Start New Case <ArrowRight size={16} />
                </button>
              </div>
            </div>
            <div style={{ width: 200, height: 160, position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{
                background: '#FEF3C7', borderRadius: 12, padding: '14px 18px',
                transform: 'rotate(-3deg)', position: 'absolute', top: 20, right: 10,
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)', zIndex: 2
              }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111', textAlign: 'center', lineHeight: 1.3 }}>VIRAL POST<br />OR REAL?</div>
                <div style={{ marginTop: 6, fontSize: 13, fontWeight: 700, color: '#111', textAlign: 'center', lineHeight: 1.3 }}>Fact?<br />Or Fake?</div>
              </div>
              <div style={{ fontSize: 28, position: 'absolute', top: 60, left: 20 }}>📰</div>
              <div style={{ background: '#fff', borderRadius: 8, padding: 10, position: 'absolute', bottom: 10, left: 30, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                <div style={{ fontSize: 22 }}>🔍</div>
              </div>
            </div>
          </motion.div>

          {/* FEATURED INVESTIGATIONS */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#111', display: 'flex', alignItems: 'center', gap: 8 }}>
                Featured Investigations 🕵️
              </h2>
              <button style={{
                background: 'none', border: 'none', fontSize: 14, color: '#6B7280',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 500
              }}>
                View All <ArrowRight size={14} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
              {loading
                ? [1,2,3,4].map(i => (
                    <div key={i} style={{ height: 220, background: '#E5E7EB', borderRadius: 12 }} />
                  ))
                : cases.map((c, i) => (
                    <motion.div key={c.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.07 }} onClick={() => navigate(`/investigate/${c.id}`)}
                      style={{
                        background: '#fff', borderRadius: 14, overflow: 'hidden',
                        border: '1px solid #E5E7EB', cursor: 'pointer',
                        transition: 'all 0.15s', boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
                      }}
                      whileHover={{ y: -3, boxShadow: '0 6px 20px rgba(0,0,0,0.1)' }}
                    >
                      <div style={{ position: 'relative', height: 120, overflow: 'hidden' }}>
                        <img src={c.image} alt={c.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.4) 0%, transparent 60%)' }} />
                        <span style={{
                          position: 'absolute', top: 8, left: 8, background: c.categoryColor,
                          color: '#fff', fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 99
                        }}>{c.category}</span>
                      </div>
                      <div style={{ padding: '12px 14px' }}>
                        <p style={{ fontSize: 13, fontWeight: 700, color: '#111', marginBottom: 3, lineHeight: 1.3 }}>{c.title}</p>
                        <p style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 10 }}>{c.subtitle}</p>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, color: '#9CA3AF' }}>Difficulty</span>
                            <DifficultyDots level={c.difficulty} color={c.categoryColor} />
                          </div>
                          <button style={{
                            width: 28, height: 28, borderRadius: 99, border: '1.5px solid ' + c.categoryColor,
                            background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                          }}>
                            <ArrowRight size={13} color={c.categoryColor} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))
              }
            </div>
          </div>

          {/* SKILLS TO SHARPEN */}
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#111', marginBottom: 6 }}>Pick a Skill to Sharpen</h2>
            <p style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 16 }}>Click any skill to learn techniques and practice strategies.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {SKILLS_DATA.map((skill, i) => (
                <motion.div
                  key={skill.id}
                  whileHover={{ y: -2, boxShadow: '0 6px 20px rgba(0,0,0,0.08)' }}
                  onClick={() => setActiveSkill(skill)}
                  style={{
                    background: skill.bg, borderRadius: 12, padding: '16px 14px',
                    display: 'flex', alignItems: 'center', gap: 12,
                    cursor: 'pointer', border: `1px solid transparent`,
                    transition: 'all 0.15s'
                  }}
                >
                  <div style={{
                    width: 36, height: 36, borderRadius: 10, background: skill.iconBg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18
                  }}>{skill.icon}</div>
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#111', display: 'block' }}>{skill.label}</span>
                    <span style={{ fontSize: 11, color: skill.color, fontWeight: 500 }}>Tap to learn →</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div style={{
          width: 300, background: '#fff', borderLeft: '1px solid #E5E7EB',
          position: 'fixed', right: 0, top: 60, bottom: 0,
          padding: '24px 20px', overflowY: 'auto'
        }}>
          {/* YOUR IMPACT */}
          <div style={{ marginBottom: 24 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#111', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              <TrendingUp size={14} /> Your Impact
            </p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <div>
                <span style={{ fontSize: 26, fontWeight: 800, color: '#111' }}>{user.xp.toLocaleString()} </span>
                <span style={{ fontSize: 14, color: '#6B7280', fontWeight: 500 }}>XP</span>
                <p style={{ fontSize: 12, fontWeight: 600, marginTop: 2, color: user.rankColor }}>{user.rank}</p>
              </div>
              <div style={{
                width: 44, height: 44, borderRadius: 99, background: '#FEF3C7',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22
              }}>{user.rankBadge}</div>
            </div>
            <div style={{ background: '#F3F4F6', borderRadius: 99, height: 8, marginBottom: 6 }}>
              <div style={{
                width: `${xpPct}%`, height: '100%', borderRadius: 99,
                background: `linear-gradient(90deg, ${user.rankColor}, #8B5CF6)`,
                transition: 'width 0.4s ease'
              }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, color: '#9CA3AF' }}>Level {user.level}</span>
              <span style={{ fontSize: 12, color: '#9CA3AF' }}>
                {user.nextXp === Infinity ? 'Max Level' : `Next: ${user.nextXp.toLocaleString()} XP`}
              </span>
            </div>

            {/* Rank progression */}
            <div style={{ marginTop: 16, padding: '12px 14px', background: '#F9FAFB', borderRadius: 10, border: '1px solid #E5E7EB' }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>Rank Ladder</p>
              {RANKS.slice(0, 5).map((r, i) => {
                const current = user.xp >= r.minXp && user.xp < r.maxXp;
                const achieved = user.xp >= r.minXp;
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 14 }}>{r.badge}</span>
                    <span style={{
                      fontSize: 12, fontWeight: current ? 700 : 400,
                      color: current ? r.color : achieved ? '#374151' : '#D1D5DB'
                    }}>{r.title}</span>
                    {current && (
                      <span style={{
                        marginLeft: 'auto', fontSize: 10, fontWeight: 700,
                        color: r.color, background: r.color + '18', padding: '2px 6px', borderRadius: 99
                      }}>YOU</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Stats */}
            <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                { label: 'Score', value: user.score.toLocaleString(), icon: '⭐' },
                { label: 'Cases Done', value: user.casesCompleted, icon: '📋' },
              ].map(stat => (
                <div key={stat.label} style={{ background: '#F9FAFB', borderRadius: 10, padding: '10px 12px', border: '1px solid #E5E7EB', textAlign: 'center' }}>
                  <div style={{ fontSize: 16, marginBottom: 4 }}>{stat.icon}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#111' }}>{stat.value}</div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* STREAK */}
          <div style={{ background: '#FFF7ED', borderRadius: 12, padding: '14px 16px', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 18 }}>🔥</span>
              <span style={{ fontSize: 24, fontWeight: 800, color: '#111' }}>{user.streak}</span>
              <span style={{ fontSize: 13, color: '#6B7280', fontWeight: 500 }}>Day Streak</span>
              {user.streak > 0 && (
                <span style={{ marginLeft: 'auto', fontSize: 10, fontWeight: 700, color: '#EA580C', background: '#FED7AA', padding: '2px 6px', borderRadius: 99 }}>
                  🔥 Active
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {weekDays.map((d, i) => (
                <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>{d}</div>
                  <div style={{
                    width: '100%', height: 22, borderRadius: 99,
                    background: weekActivity[i] ? '#6366F1' : '#E5E7EB',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    {weekActivity[i] && <CheckCircle2 size={12} color="#fff" />}
                  </div>
                </div>
              ))}
            </div>
            {user.streak === 0 && (
              <p style={{ fontSize: 12, color: '#EA580C', marginTop: 10, fontWeight: 500 }}>
                Complete a case today to start your streak! 💪
              </p>
            )}
          </div>

          {/* TOP INVESTIGATORS */}
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#111', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              🏆 Top Investigators
            </p>
            {leaderboard.slice(0, 3).map((p, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: '#9CA3AF', width: 14 }}>{p.rank}</span>
                <div style={{
                  width: 30, height: 30, borderRadius: 99, background: p.isYou ? '#EEF2FF' : '#F3F4F6',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700, color: p.isYou ? '#4F46E5' : '#374151'
                }}>{p.avatar}</div>
                <span style={{ flex: 1, fontSize: 13, fontWeight: p.isYou ? 700 : 500, color: p.isYou ? '#4F46E5' : '#111' }}>
                  {p.isYou ? 'You' : p.name}
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#6B7280' }}>{p.score.toLocaleString()} XP</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PROFILE PAGE
// ============================================================================
const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const weekActivity = getWeekActivity();
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  useEffect(() => {
    apiService.getProfile().then(p => { setProfile(p); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const xpPct = getXpProgress(user.xp);
  const rank = getRankForXp(user.xp);
  const nextRankIdx = RANKS.findIndex(r => user.xp >= r.minXp && user.xp < r.maxXp) + 1;
  const nextRank = RANKS[nextRankIdx];

  return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', background: '#F9FAFB', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '32px 24px' }}>
        <button onClick={() => navigate('/dashboard')} style={{
          background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 500, marginBottom: 24, padding: 0
        }}>
          <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back to Dashboard
        </button>

        {/* Profile Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          style={{
            background: '#fff', borderRadius: 20, padding: 32, marginBottom: 20,
            border: '1px solid #E5E7EB', boxShadow: '0 2px 12px rgba(0,0,0,0.04)'
          }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
            {/* Avatar */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div style={{
                width: 80, height: 80, borderRadius: 99, background: '#E0E7FF',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 28, fontWeight: 800, color: '#4F46E5',
                border: '3px solid #C7D2FE'
              }}>
                {user.avatar}
              </div>
              <div style={{
                position: 'absolute', bottom: 0, right: 0, width: 24, height: 24, borderRadius: 99,
                background: rank.color, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, border: '2px solid #fff'
              }}>
                {rank.badge}
              </div>
            </div>

            {/* Info */}
            <div style={{ flex: 1 }}>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111', marginBottom: 4 }}>{user.name}</h1>
              <p style={{ fontSize: 14, color: '#6B7280', marginBottom: 8 }}>{profile?.email || user.email}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{
                  fontSize: 13, fontWeight: 700, color: rank.color,
                  background: rank.color + '18', padding: '4px 12px', borderRadius: 99
                }}>{rank.badge} {user.rank}</span>
                <span style={{
                  fontSize: 13, color: '#6B7280', background: '#F3F4F6',
                  padding: '4px 12px', borderRadius: 99
                }}>Level {user.level}</span>
              </div>
            </div>

            <button
              onClick={() => navigate('/settings')}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10,
                fontSize: 13, fontWeight: 500, color: '#374151', cursor: 'pointer'
              }}
            >
              <Edit3 size={14} /> Edit Profile
            </button>
          </div>

          {/* XP Bar */}
          <div style={{ marginTop: 24, padding: '16px 20px', background: '#F9FAFB', borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>XP Progress</span>
              <span style={{ fontSize: 13, color: '#6B7280' }}>{user.xp.toLocaleString()} / {rank.maxXp === Infinity ? '∞' : rank.maxXp.toLocaleString()} XP</span>
            </div>
            <div style={{ background: '#E5E7EB', borderRadius: 99, height: 10, marginBottom: 8 }}>
              <motion.div
                initial={{ width: 0 }} animate={{ width: `${xpPct}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                style={{ height: '100%', borderRadius: 99, background: `linear-gradient(90deg, ${rank.color}, #8B5CF6)` }}
              />
            </div>
            {nextRank && (
              <p style={{ fontSize: 12, color: '#9CA3AF' }}>
                {(nextRank.minXp - user.xp).toLocaleString()} XP to <span style={{ color: rank.color, fontWeight: 600 }}>{nextRank.title}</span>
              </p>
            )}
          </div>
        </motion.div>

        {/* Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
          {[
            { label: 'Total Score', value: user.score.toLocaleString(), icon: '⭐', color: '#F59E0B', bg: '#FFFBEB' },
            { label: 'Cases Done', value: user.casesCompleted, icon: '📋', color: '#3B82F6', bg: '#EFF6FF' },
            { label: 'Day Streak', value: user.streak, icon: '🔥', color: '#EA580C', bg: '#FFF7ED' },
            { label: 'Total XP', value: user.xp.toLocaleString(), icon: '⚡', color: '#8B5CF6', bg: '#F5F3FF' },
          ].map(stat => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              style={{
                background: '#fff', borderRadius: 14, padding: '18px 16px',
                border: '1px solid #E5E7EB', boxShadow: '0 1px 4px rgba(0,0,0,0.03)', textAlign: 'center'
              }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12, background: stat.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 20, margin: '0 auto 12px'
              }}>{stat.icon}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#111', marginBottom: 4 }}>{stat.value}</div>
              <div style={{ fontSize: 12, color: '#9CA3AF', fontWeight: 500 }}>{stat.label}</div>
            </motion.div>
          ))}
        </div>

        {/* Weekly Activity */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          style={{
            background: '#fff', borderRadius: 20, padding: 24, marginBottom: 20,
            border: '1px solid #E5E7EB'
          }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            🔥 This Week's Activity
          </h2>
          <div style={{ display: 'flex', gap: 8 }}>
            {weekDays.map((d, i) => (
              <div key={i} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{
                  height: 48, borderRadius: 10, marginBottom: 8,
                  background: weekActivity[i] ? '#6366F1' : '#F3F4F6',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: `1.5px solid ${weekActivity[i] ? '#A5B4FC' : '#E5E7EB'}`,
                  transition: 'all 0.2s'
                }}>
                  {weekActivity[i] ? <CheckCircle2 size={18} color="#fff" /> : <div style={{ width: 8, height: 8, borderRadius: 99, background: '#D1D5DB' }} />}
                </div>
                <div style={{ fontSize: 11, color: weekActivity[i] ? '#4F46E5' : '#9CA3AF', fontWeight: weekActivity[i] ? 600 : 400 }}>{d}</div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Rank Journey */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          style={{ background: '#fff', borderRadius: 20, padding: 24, border: '1px solid #E5E7EB' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111', marginBottom: 16 }}>🏆 Rank Journey</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {RANKS.map((r, i) => {
              const achieved = user.xp >= r.minXp;
              const current = user.xp >= r.minXp && user.xp < r.maxXp;
              return (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px',
                  borderRadius: 12, border: `1.5px solid ${current ? r.color : achieved ? '#E5E7EB' : '#F3F4F6'}`,
                  background: current ? r.color + '0C' : 'transparent'
                }}>
                  <span style={{ fontSize: 20 }}>{r.badge}</span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 13, fontWeight: current ? 700 : 500, color: current ? r.color : achieved ? '#374151' : '#9CA3AF' }}>
                      {r.title}
                    </p>
                    <p style={{ fontSize: 11, color: '#9CA3AF' }}>
                      {r.minXp.toLocaleString()} – {r.maxXp === Infinity ? '∞' : r.maxXp.toLocaleString()} XP
                    </p>
                  </div>
                  {achieved && !current && <CheckCircle2 size={18} color="#10B981" />}
                  {current && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: r.color, background: r.color + '18', padding: '3px 8px', borderRadius: 99 }}>
                      Current
                    </span>
                  )}
                  {!achieved && <Lock size={16} color="#D1D5DB" />}
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

// ============================================================================
// SETTINGS PAGE
// ============================================================================
const SettingsPage = () => {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [notifCases, setNotifCases] = useState(true);
  const [notifStreak, setNotifStreak] = useState(true);
  const [notifLeaderboard, setNotifLeaderboard] = useState(false);
  const [theme, setTheme] = useState('light');
  const [saved, setSaved] = useState(false);

  const handleSaveProfile = () => {
    if (!displayName.trim()) return;
    const stored = JSON.parse(localStorage.getItem('fs_user') || '{}');
    const updated = { ...stored, name: displayName.trim() };
    localStorage.setItem('fs_user', JSON.stringify(updated));
    setUser(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const Toggle = ({ value, onChange }) => (
    <button
      onClick={() => onChange(!value)}
      style={{
        width: 44, height: 24, borderRadius: 99, border: 'none', cursor: 'pointer',
        background: value ? '#6366F1' : '#E5E7EB', position: 'relative', transition: 'all 0.2s', flexShrink: 0
      }}
    >
      <div style={{
        position: 'absolute', top: 2, left: value ? 22 : 2, width: 20, height: 20,
        borderRadius: 99, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
        transition: 'left 0.2s'
      }} />
    </button>
  );

  const Section = ({ title, children }) => (
    <div style={{ background: '#fff', borderRadius: 16, padding: 24, marginBottom: 20, border: '1px solid #E5E7EB' }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: '#111', marginBottom: 16 }}>{title}</h2>
      {children}
    </div>
  );

  const SettingRow = ({ label, sublabel, right }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #F3F4F6' }}>
      <div>
        <p style={{ fontSize: 14, fontWeight: 500, color: '#111' }}>{label}</p>
        {sublabel && <p style={{ fontSize: 12, color: '#9CA3AF' }}>{sublabel}</p>}
      </div>
      {right}
    </div>
  );

  return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', background: '#F9FAFB', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '32px 24px' }}>
        <button onClick={() => navigate('/dashboard')} style={{
          background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 500, marginBottom: 24, padding: 0
        }}>
          <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back
        </button>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#111', marginBottom: 4 }}>⚙️ Settings</h1>
        <p style={{ fontSize: 14, color: '#9CA3AF', marginBottom: 28 }}>Manage your detective profile and preferences.</p>

        {/* Profile */}
        <Section title="👤 Profile">
          <div style={{ marginBottom: 16 }}>
            {/* Avatar display */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
              <div style={{
                width: 64, height: 64, borderRadius: 99, background: '#E0E7FF',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 22, fontWeight: 800, color: '#4F46E5', border: '3px solid #C7D2FE'
              }}>
                {displayName.slice(0, 2).toUpperCase() || user.avatar}
              </div>
              <div>
                <p style={{ fontSize: 14, fontWeight: 600, color: '#111' }}>{user.rank}</p>
                <p style={{ fontSize: 12, color: '#9CA3AF' }}>Level {user.level} · {user.xp.toLocaleString()} XP</p>
              </div>
            </div>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Display Name</label>
            <input
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              style={{
                width: '100%', padding: '10px 14px', border: '1.5px solid #E5E7EB',
                borderRadius: 10, fontSize: 14, color: '#111', background: '#FAFAFA',
                boxSizing: 'border-box', outline: 'none', marginBottom: 12
              }}
            />
            <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Email</label>
            <input
              value={user.email}
              readOnly
              style={{
                width: '100%', padding: '10px 14px', border: '1.5px solid #E5E7EB',
                borderRadius: 10, fontSize: 14, color: '#9CA3AF', background: '#F3F4F6',
                boxSizing: 'border-box', outline: 'none', marginBottom: 16
              }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={handleSaveProfile} style={{
                padding: '10px 20px', background: '#6366F1', color: '#fff', border: 'none',
                borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 6
              }}>
                <Save size={14} /> {saved ? 'Saved ✓' : 'Save Changes'}
              </button>
            </div>
          </div>
        </Section>

        {/* Notifications */}
        <Section title="🔔 Notifications">
          <SettingRow
            label="New Cases Available"
            sublabel="Get notified when new investigation cases drop"
            right={<Toggle value={notifCases} onChange={setNotifCases} />}
          />
          <SettingRow
            label="Streak Reminders"
            sublabel="Daily reminder to keep your streak alive"
            right={<Toggle value={notifStreak} onChange={setNotifStreak} />}
          />
          <SettingRow
            label="Leaderboard Updates"
            sublabel="Know when your rank changes"
            right={<Toggle value={notifLeaderboard} onChange={setNotifLeaderboard} />}
          />
        </Section>

        {/* Appearance */}
        <Section title="🎨 Appearance">
          <SettingRow
            label="Theme"
            sublabel="Choose your interface theme"
            right={
              <div style={{ display: 'flex', gap: 8 }}>
                {['light', 'dark'].map(t => (
                  <button key={t} onClick={() => setTheme(t)} style={{
                    padding: '6px 14px', borderRadius: 8, border: '1.5px solid',
                    borderColor: theme === t ? '#6366F1' : '#E5E7EB',
                    background: theme === t ? '#EEF2FF' : '#fff',
                    color: theme === t ? '#4F46E5' : '#6B7280',
                    fontSize: 13, fontWeight: theme === t ? 600 : 400, cursor: 'pointer', textTransform: 'capitalize'
                  }}>{t}</button>
                ))}
              </div>
            }
          />
        </Section>

        {/* Account */}
        <Section title="🔐 Account">
          <SettingRow
            label="Change Password"
            sublabel="Update your login password"
            right={
              <button style={{
                padding: '7px 14px', background: '#F3F4F6', border: 'none',
                borderRadius: 8, fontSize: 13, fontWeight: 500, color: '#374151', cursor: 'pointer'
              }}>Update</button>
            }
          />
          <SettingRow
            label="Export My Data"
            sublabel="Download all your investigation history"
            right={
              <button style={{
                padding: '7px 14px', background: '#F3F4F6', border: 'none',
                borderRadius: 8, fontSize: 13, fontWeight: 500, color: '#374151', cursor: 'pointer'
              }}>Export</button>
            }
          />
          <div style={{ padding: '12px 0' }}>
            <button onClick={logout} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px',
              background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10,
              color: '#DC2626', fontSize: 14, fontWeight: 600, cursor: 'pointer'
            }}>
              <LogOut size={16} /> Log out of FeedShift
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
};

// ============================================================================
// AUTH PAGES
// ============================================================================
const LoginPage = () => {
  const [email, setEmail] = useState('detective@feedshift.com');
  const [password, setPassword] = useState('password');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try { await login(email, password); navigate('/dashboard'); }
    catch { setError('Login failed. Please try again.'); }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F5F5F5', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ background: '#fff', borderRadius: 20, padding: 36, boxShadow: '0 4px 24px rgba(0,0,0,0.08)', border: '1px solid #E5E7EB' }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -1, marginBottom: 4 }}>
              <span style={{ color: '#111' }}>FEED</span><span style={{ color: '#6366F1' }}>SHIFT</span>
            </div>
            <p style={{ fontSize: 13, color: '#9CA3AF' }}>See Beyond. Think Deep.</p>
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111', marginBottom: 4 }}>Welcome back</h2>
          <p style={{ fontSize: 14, color: '#9CA3AF', marginBottom: 24 }}>Sign in to continue your investigation.</p>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', border: '1.5px solid #E5E7EB', borderRadius: 10, fontSize: 14, color: '#111', background: '#FAFAFA', boxSizing: 'border-box', outline: 'none' }}
                placeholder="your@email.com" />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', border: '1.5px solid #E5E7EB', borderRadius: 10, fontSize: 14, color: '#111', background: '#FAFAFA', boxSizing: 'border-box', outline: 'none' }}
                placeholder="••••••••" />
            </div>
            {error && (
              <div style={{ padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, color: '#DC2626', fontSize: 13, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={14} />{error}
              </div>
            )}
            <button type="submit" disabled={loading} style={{ width: '100%', padding: '12px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
          <p style={{ textAlign: 'center', fontSize: 13, color: '#9CA3AF', marginTop: 20 }}>
            New detective?{' '}
            <button onClick={() => navigate('/register')} style={{ background: 'none', border: 'none', color: '#6366F1', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}>Create account</button>
          </p>
          <div style={{ marginTop: 16, padding: '10px 14px', background: '#F5F3FF', borderRadius: 8, fontSize: 12, color: '#7C3AED' }}>
            <strong>Demo:</strong> Defaults pre-filled.
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const RegisterPage = () => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try { await register(formData.email, formData.password, formData.name); navigate('/dashboard'); }
    catch { setError('Registration failed. Please try again.'); }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F5F5F5', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ background: '#fff', borderRadius: 20, padding: 36, boxShadow: '0 4px 24px rgba(0,0,0,0.08)', border: '1px solid #E5E7EB' }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -1, marginBottom: 4 }}>
              <span style={{ color: '#111' }}>FEED</span><span style={{ color: '#6366F1' }}>SHIFT</span>
            </div>
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111', marginBottom: 4 }}>Join as a detective</h2>
          <p style={{ fontSize: 14, color: '#9CA3AF', marginBottom: 24 }}>Start your investigation journey.</p>
          <form onSubmit={handleSubmit}>
            {['name', 'email', 'password'].map(field => (
              <div key={field} style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6, textTransform: 'capitalize' }}>{field === 'name' ? 'Detective Name' : field}</label>
                <input
                  type={field === 'password' ? 'password' : field === 'email' ? 'email' : 'text'}
                  value={formData[field]} onChange={e => setFormData({ ...formData, [field]: e.target.value })}
                  style={{ width: '100%', padding: '10px 14px', border: '1.5px solid #E5E7EB', borderRadius: 10, fontSize: 14, color: '#111', background: '#FAFAFA', boxSizing: 'border-box', outline: 'none' }}
                  placeholder={field === 'name' ? 'e.g. AlphaDetective' : field === 'email' ? 'your@email.com' : '••••••••'}
                />
              </div>
            ))}
            {error && <div style={{ padding: '10px', background: '#FEF2F2', borderRadius: 8, color: '#DC2626', fontSize: 13, marginBottom: 14 }}>{error}</div>}
            <button type="submit" disabled={loading} style={{ width: '100%', padding: '12px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 6 }}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
          <p style={{ textAlign: 'center', fontSize: 13, color: '#9CA3AF', marginTop: 20 }}>
            Already a detective?{' '}
            <button onClick={() => navigate('/login')} style={{ background: 'none', border: 'none', color: '#6366F1', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}>Sign in</button>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

// ============================================================================
// INVESTIGATION
// ============================================================================
const Investigation = () => {
  const { caseId } = useParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [caseData, setCaseData] = useState(null);
  const [activeTab, setActiveTab] = useState('case');
  const [investigationId, setInvestigationId] = useState(null);
  const [evidenceChecked, setEvidenceChecked] = useState(new Set());
  const [verdict, setVerdict] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInvestigation = async () => {
      try {
        setLoading(true);
        const data = await apiService.getCase(caseId || 1);
        setCaseData(data);
        const investigation = await apiService.startInvestigation(data.id);
        setInvestigationId(investigation.investigation_id || investigation.id);
        setLoading(false);
      } catch (error) {
        console.error('Failed to start investigation:', error);
        setLoading(false);
      }
    };
    loadInvestigation();
  }, [caseId]);

  const toggleEvidence = async (item) => {
    if (!investigationId) return;
    const alreadyChecked = evidenceChecked.has(item.id);
    const s = new Set(evidenceChecked);
    if (alreadyChecked) { s.delete(item.id); }
    else {
      s.add(item.id);
      try { await apiService.investigationAction(investigationId, 'OPEN_EVIDENCE', item.id); }
      catch (error) { console.error('Evidence action failed:', error); return; }
    }
    setEvidenceChecked(s);
  };

  const submitVerdictHandler = async () => {
    if (!verdict || !investigationId) return;
    try {
      setLoading(true);
      const res = await apiService.submitVerdict(investigationId, verdict);
      // Update streak on case completion
      updateStreakOnActivity();
      await refreshUser();
      setResult(res);
      setSubmitted(true);
    } catch (error) {
      console.error('Verdict submission failed:', error);
      alert('Could not submit verdict.');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !caseData) return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F9FAFB' }}>
      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2 }}>
        <div style={{ fontSize: 40 }}>🔍</div>
      </motion.div>
    </div>
  );

  if (submitted && result) return <ResultsPage result={result} caseData={caseData} />;

  return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', background: '#F9FAFB', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px' }}>
        <button onClick={() => navigate('/dashboard')} style={{
          background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 500, marginBottom: 24, padding: 0
        }}>
          <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back to Dashboard
        </button>

        <div style={{ background: '#fff', borderRadius: 16, overflow: 'hidden', border: '1px solid #E5E7EB' }}>
          <div style={{ position: 'relative', height: 240 }}>
            <img src="https://images.unsplash.com/photo-1614728263952-84ea256f9679?auto=format&fit=crop&w=1200&q=80"
              alt={caseData?.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 50%)' }} />
            <span style={{
              position: 'absolute', top: 16, left: 16, background: caseData?.categoryColor || '#EF4444',
              color: '#fff', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 99
            }}>{caseData?.category}</span>
            <div style={{ position: 'absolute', bottom: 16, left: 20, right: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: '#fff', maxWidth: '70%', lineHeight: 1.3 }}>{caseData?.title}</h1>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)' }}>Virality</p>
                <p style={{ fontSize: 22, fontWeight: 800, color: '#FBBF24' }}>92%</p>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', borderBottom: '1px solid #E5E7EB', padding: '0 20px' }}>
            {[
              { id: 'case', label: 'Case Overview', icon: AlertCircle },
              { id: 'evidence', label: 'Evidence', icon: Search },
              { id: 'verdict', label: 'Your Verdict', icon: Flag }
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
                padding: '14px 16px', border: 'none', background: 'none',
                borderBottom: `2px solid ${activeTab === tab.id ? '#6366F1' : 'transparent'}`,
                color: activeTab === tab.id ? '#6366F1' : '#9CA3AF',
                fontWeight: activeTab === tab.id ? 700 : 500, fontSize: 14, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 6, marginBottom: -1
              }}>
                <tab.icon size={15} />{tab.label}
              </button>
            ))}
          </div>

          <div style={{ padding: 24 }}>
            <AnimatePresence mode="wait">
              {activeTab === 'case' && (
                <motion.div key="case" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div style={{ background: '#F9FAFB', borderRadius: 12, padding: 20, marginBottom: 20 }}>
                    <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111', marginBottom: 8 }}>Case Overview</h2>
                    <p style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.6 }}>
                      {caseData?.content || 'This post is going viral. Before you react, investigate the facts and determine if this is TRUE, FALSE, MISLEADING, or UNVERIFIED.'}
                    </p>
                  </div>
                  <button onClick={() => setActiveTab('evidence')} style={{
                    width: '100%', padding: '13px', background: '#6366F1', color: '#fff',
                    border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}>
                    Start Investigating <ArrowRight size={16} />
                  </button>
                </motion.div>
              )}

              {activeTab === 'evidence' && (
                <motion.div key="evidence" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                    {caseData?.evidence?.map((item, i) => (
                      <motion.div key={item.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.07 }} onClick={() => toggleEvidence(item)}
                        style={{
                          background: evidenceChecked.has(item.id) ? '#F5F3FF' : '#F9FAFB',
                          border: `1.5px solid ${evidenceChecked.has(item.id) ? '#A5B4FC' : '#E5E7EB'}`,
                          borderRadius: 12, padding: '14px 16px', cursor: 'pointer',
                          display: 'flex', gap: 14, alignItems: 'flex-start', transition: 'all 0.15s'
                        }}>
                        <div style={{
                          width: 22, height: 22, borderRadius: 6, border: `2px solid ${evidenceChecked.has(item.id) ? '#6366F1' : '#D1D5DB'}`,
                          background: evidenceChecked.has(item.id) ? '#6366F1' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1
                        }}>
                          {evidenceChecked.has(item.id) && <CheckCircle2 size={13} color="#fff" />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 13, fontWeight: 700, color: '#111', marginBottom: 3 }}>{item.title}</p>
                          <p style={{ fontSize: 11, color: '#9CA3AF', marginBottom: 5 }}>{item.source}</p>
                          <p style={{ fontSize: 13, color: '#6B7280' }}>{item.content}</p>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8, fontSize: 11, fontWeight: 600,
                            color: item.credibility >= 70 ? '#059669' : item.credibility >= 40 ? '#D97706' : '#DC2626',
                            background: item.credibility >= 70 ? '#ECFDF5' : item.credibility >= 40 ? '#FFFBEB' : '#FEF2F2',
                            padding: '3px 8px', borderRadius: 99
                          }}>
                            {item.credibility >= 70 ? <CheckCircle2 size={10} /> : <AlertCircle size={10} />}
                            {item.credibility >= 70 ? `High · ${item.credibility}%` : item.credibility >= 40 ? `Moderate · ${item.credibility}%` : `Low · ${item.credibility}%`}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                  <button onClick={() => setActiveTab('verdict')} style={{
                    width: '100%', padding: '13px', background: '#6366F1', color: '#fff',
                    border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}>
                    Make Your Verdict <ArrowRight size={16} />
                  </button>
                </motion.div>
              )}

              {activeTab === 'verdict' && (
                <motion.div key="verdict" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p style={{ fontSize: 16, fontWeight: 700, color: '#111', marginBottom: 16 }}>What's your verdict?</p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                    {[
                      { value: 'TRUE', label: 'TRUE', icon: CheckCircle2, bg: '#ECFDF5', active: '#059669', text: '#065F46' },
                      { value: 'FALSE', label: 'FALSE', icon: XCircle, bg: '#FEF2F2', active: '#EF4444', text: '#7F1D1D' },
                      { value: 'MISLEADING', label: 'MISLEADING', icon: AlertCircle, bg: '#FFFBEB', active: '#F59E0B', text: '#78350F' },
                      { value: 'UNVERIFIED', label: 'UNVERIFIED', icon: HelpCircle, bg: '#F9FAFB', active: '#6B7280', text: '#374151' },
                    ].map(v => (
                      <button key={v.value} onClick={() => setVerdict(v.value)} style={{
                        padding: '18px 16px', borderRadius: 12, cursor: 'pointer',
                        border: `2px solid ${verdict === v.value ? v.active : '#E5E7EB'}`,
                        background: verdict === v.value ? v.bg : '#fff',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, transition: 'all 0.15s'
                      }}>
                        <v.icon size={24} color={verdict === v.value ? v.active : '#9CA3AF'} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: verdict === v.value ? v.text : '#6B7280' }}>{v.label}</span>
                      </button>
                    ))}
                  </div>
                  <button onClick={submitVerdictHandler} disabled={!verdict || loading} style={{
                    width: '100%', padding: '13px', background: verdict ? '#6366F1' : '#E5E7EB',
                    color: verdict ? '#fff' : '#9CA3AF', border: 'none', borderRadius: 10,
                    fontSize: 14, fontWeight: 600, cursor: verdict ? 'pointer' : 'not-allowed', transition: 'all 0.2s'
                  }}>
                    {loading ? 'Submitting...' : 'Submit Verdict'}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// RESULTS PAGE
// ============================================================================
const ResultsPage = ({ result, caseData }) => {
  const navigate = useNavigate();
  const [xpAnimated, setXpAnimated] = useState(0);
  useEffect(() => { setTimeout(() => setXpAnimated(result.xp_earned || 0), 100); }, [result.xpGained]);

  return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', background: '#F9FAFB', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 24px', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        style={{ background: '#fff', borderRadius: 20, padding: 40, maxWidth: 420, width: '100%', textAlign: 'center', border: '1px solid #E5E7EB', boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring' }}
          style={{
            width: 80, height: 80, borderRadius: 99, margin: '0 auto 20px',
            background: result.correct ? '#ECFDF5' : '#FEF2F2',
            border: `2px solid ${result.correct ? '#6EE7B7' : '#FECACA'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
          {result.correct ? <CheckCircle2 size={40} color="#059669" /> : <XCircle size={40} color="#EF4444" />}
        </motion.div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111', marginBottom: 8 }}>
          {result.correct ? '🎉 Correct!' : 'Not quite right'}
        </h1>
        <p style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.6, marginBottom: 24 }}>
          {result.explanation || caseData?.explanation}
        </p>
        <div style={{ background: '#F5F3FF', borderRadius: 12, padding: '16px 20px', marginBottom: 16, border: '1px solid #DDD6FE' }}>
          <p style={{ fontSize: 12, color: '#7C3AED', marginBottom: 4, fontWeight: 600 }}>XP Gained</p>
          <motion.p style={{ fontSize: 36, fontWeight: 800, color: '#6366F1' }}>+{xpAnimated}</motion.p>
        </div>
        {result.correct && (
          <div style={{ background: '#FFF7ED', borderRadius: 12, padding: '12px 16px', marginBottom: 24, border: '1px solid #FED7AA' }}>
            <p style={{ fontSize: 13, color: '#EA580C', fontWeight: 600 }}>🔥 Streak updated! Keep it going.</p>
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button onClick={() => navigate('/dashboard')} style={{ padding: '12px', background: '#6366F1', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Next Case</button>
          <button onClick={() => navigate('/leaderboard')} style={{ padding: '12px', background: '#F9FAFB', color: '#374151', border: '1px solid #E5E7EB', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>View Leaderboard</button>
        </div>
      </motion.div>
    </div>
  );
};

// ============================================================================
// LEADERBOARD
// ============================================================================
const Leaderboard = () => {
  const navigate = useNavigate();
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const medalColors = ['#F59E0B', '#9CA3AF', '#CD7C2F'];

  useEffect(() => {
    apiService.getLeaderboard().then(data => { setLeaderboard(data); setLoading(false); });
  }, []);

  return (
    <div style={{ marginLeft: 220, paddingTop: 60, minHeight: '100vh', background: '#F9FAFB', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '32px 24px' }}>
        <button onClick={() => navigate('/dashboard')} style={{
          background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 500, marginBottom: 24, padding: 0
        }}>
          <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back
        </button>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#111', marginBottom: 4 }}>🏆 Leaderboard</h1>
        <p style={{ fontSize: 14, color: '#9CA3AF', marginBottom: 24 }}>Top fact-checking detectives worldwide</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {leaderboard.map((player, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              style={{
                background: player.isYou ? '#EEF2FF' : '#fff',
                border: `1.5px solid ${player.isYou ? '#A5B4FC' : '#E5E7EB'}`,
                borderRadius: 14, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14
              }}>
              <div style={{
                width: 36, height: 36, borderRadius: 99, flexShrink: 0,
                background: i < 3 ? medalColors[i] + '22' : '#F3F4F6',
                border: `2px solid ${i < 3 ? medalColors[i] : '#E5E7EB'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 15, fontWeight: 800, color: i < 3 ? medalColors[i] : '#6B7280'
              }}>
                {i < 3 ? ['🥇', '🥈', '🥉'][i] : player.rank}
              </div>
              <div style={{
                width: 38, height: 38, borderRadius: 99, flexShrink: 0,
                background: player.isYou ? '#C7D2FE' : '#F3F4F6',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 700, color: player.isYou ? '#3730A3' : '#374151'
              }}>
                {player.avatar}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 15, fontWeight: player.isYou ? 700 : 600, color: '#111' }}>
                  {player.isYou ? 'You' : player.name}
                </p>
                <p style={{ fontSize: 12, color: '#9CA3AF' }}>{getRankForXp(player.xp || 0).title} · {player.cases_completed || 0} cases</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: 18, fontWeight: 800, color: '#111' }}>{player.score.toLocaleString()}</p>
                <p style={{ fontSize: 11, color: '#9CA3AF' }}>Score</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PROTECTED ROUTE & APP
// ============================================================================
const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" />;
};

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Sidebar />
        <TopBar />
        <Routes>
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard"  element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/investigate/:caseId" element={<ProtectedRoute><Investigation /></ProtectedRoute>} />
          <Route path="/investigate" element={<ProtectedRoute><Investigation caseId={1} /></ProtectedRoute>} />
          <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
          <Route path="/profile"  element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/" element={<Navigate to="/dashboard" />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}