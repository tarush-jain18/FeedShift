# FEEDSHIFT Frontend Architecture

## 🗂️ Component Hierarchy

```
<App>
  └─ <Router>
     └─ <AuthProvider>
        ├─ <Navigation />
        └─ <Routes>
           ├─ /login → <LoginPage />
           ├─ /register → <RegisterPage />
           ├─ /dashboard → <ProtectedRoute>
           │                 └─ <Dashboard />
           ├─ /investigate → <ProtectedRoute>
           │                 └─ <Investigation />
           ├─ /investigate/:caseId → <ProtectedRoute>
           │                          └─ <Investigation caseId={:caseId} />
           ├─ /leaderboard → <ProtectedRoute>
           │                 └─ <Leaderboard />
           └─ / → <Navigate to="/dashboard" />
```

---

## 🔐 Authentication System

### **AuthContext**
Manages global auth state:
- `user` - Current user object
- `token` - JWT token
- `loading` - Auth operation state
- `login(email, password)` - Authenticate user
- `register(email, password, name)` - Create new account
- `logout()` - Clear auth state

### **Storage**
- User data: `localStorage.user`
- Token: `localStorage.token`
- Persists across page refreshes

### **Protected Routes**
```javascript
<ProtectedRoute>
  <Dashboard />
</ProtectedRoute>
```
Redirects to `/login` if `user` is null.

---

## 📱 Page Components

### **LoginPage**
**Route:** `/login`
**Features:**
- Email/password form
- Error handling
- Link to register
- Demo credentials pre-filled
- Loading state on submit

**Key Elements:**
- Gradient background
- Framer Motion entrance animation
- Form validation on client-side

---

### **RegisterPage**
**Route:** `/register`
**Features:**
- Name, email, password fields
- Auto-login after registration
- Link to login
- Same styling as login

---

### **Dashboard**
**Route:** `/dashboard`
**Features:**
- **Header Section**
  - User greeting
  - Level/XP display
  - Quick links (Leaderboard, Home)

- **Stats Cards Grid** (4 columns)
  - Level (Zap icon, yellow)
  - XP (TrendingUp icon, green)
  - Cases Completed (Target icon, blue)
  - Accuracy % (Award icon, purple)

- **Call-to-Action Banner**
  - "Ready for an Investigation?" button
  - Navigates to `/investigate`

- **Cases Grid** (3 columns, responsive)
  - Case cards with image
  - Virality meter (top-right)
  - Category badge (top-left, red)
  - "Investigate" button

**Props:**
- None (uses `useAuth()` hook)

**State:**
- `cases` - Array of case objects
- `loading` - Fetch state

---

### **Investigation (Game Flow)**
**Route:** `/investigate/:caseId`
**Features:**

#### **Three-Tab Interface**

1. **Case Tab**
   - Large case image
   - Category badge
   - Virality percentage
   - Overview text
   - "Start Investigating" button → Case Evidence

2. **Evidence Tab**
   - Checklist of evidence items
   - Each item shows:
     - Evidence type (Source, Date, Author, Context)
     - Content description
     - Verification status (verified/unverified badge)
   - Click to toggle check
   - "Make Your Verdict" button → Verdict Tab

3. **Verdict Tab**
   - 4 verdict buttons (grid layout)
     - **TRUE** (Green, CheckCircle2 icon)
     - **FALSE** (Red, XCircle icon)
     - **MISLEADING** (Yellow, AlertCircle icon)
     - **UNVERIFIED** (Gray, HelpCircle icon)
   - Selected verdict highlighted
   - "Submit Verdict" button
   - Loading state during submission

**Props:**
- `caseId` - ID of investigation case

**State:**
- `caseData` - Case object with evidence
- `activeTab` - Current tab ('case'/'evidence'/'verdict')
- `evidenceChecked` - Set of checked evidence IDs
- `verdict` - User's selected verdict
- `submitted` - Boolean (submitted verdict?)
- `result` - API response object
- `loading` - Fetch/submit state

**Logic Flow:**
1. Load case data on mount
2. User navigates through tabs
3. Check evidence items (optional)
4. Select verdict
5. Submit → Results page

---

### **ResultsPage**
**Route:** (Internal, after verdict submitted)
**Features:**
- **Result Icon** (animated)
  - ✅ CheckCircle2 (green) if correct
  - ❌ XCircle (red) if incorrect
- **Result Text**
  - "Correct!" or "Not Quite Right"
- **Explanation**
  - From `caseData.explanation`
- **XP Gained Counter**
  - Animated from 0 to value
  - Purple color, large font
- **Action Buttons**
  - "Next Case" → `/dashboard`
  - "View Leaderboard" → `/leaderboard`

**Props:**
- `result` - { correct: bool, xpGained: number }
- `caseId` - Current case ID
- `explanation` - Text explanation

**State:**
- `xpAnimated` - Animated XP value (0 → result.xpGained)

---

### **Leaderboard**
**Route:** `/leaderboard`
**Features:**
- Ranked player list (top 5)
- Each player row shows:
  - Rank number (1-5)
  - Player name
  - Level badge
  - Score (large)
  - Accuracy percentage
- **Styling by Rank:**
  - Rank 1: Yellow/gold borders & background
  - Rank 2: Gray/silver
  - Rank 3: Orange/bronze
  - Rank 4-5: Purple/dark

**Props:**
- None

**State:**
- `leaderboard` - Array of player objects
- `loading` - Fetch state

---

## 🎯 Navigation Component

**Behavior:**
- Fixed at top (z-index: 50)
- Hidden if not authenticated
- Shows on desktop: Full navigation
- Shows on mobile: Hamburger menu

**Elements:**
- Logo + FEEDSHIFT title (click → `/dashboard`)
- Desktop nav: Dashboard, Leaderboard links
- User info: Level + Name
- Logout button
- Mobile hamburger menu (toggle)

---

## 🎨 UI Components & Patterns

### **Cards**
Standard card styling:
```jsx
<div className="bg-slate-800/30 border border-purple-500/20 rounded-lg 
                hover:border-purple-500/50 transition p-4">
  {/* Content */}
</div>
```

### **Buttons**
- **Primary (Purple):** `bg-purple-600 hover:bg-purple-700`
- **Secondary (Outlined):** `border border-purple-500/20 hover:border-purple-500/50`
- **Danger (Red):** `text-red-400 hover:bg-red-500/20`

### **Icons**
All from Lucide React. Key icons:
- `Brain` - Logo
- `Zap` - Level/Power
- `TrendingUp` - Progress
- `Target` - Cases/Goals
- `Award` - Leaderboard
- `Search` - Investigation
- `CheckCircle2` - Verified/Correct
- `XCircle` - Wrong verdict
- `AlertCircle` - Warning/Misleading
- `HelpCircle` - Unverified

### **Animations (Framer Motion)**
- **Entrance:** `initial={{ opacity: 0, y: 20 }}` → `animate={{ opacity: 1, y: 0 }}`
- **Scale:** `initial={{ scale: 0.9 }}` → `animate={{ scale: 1 }}`
- **Rotate (Loading):** `animate={{ rotate: 360 }}` with `repeat: Infinity`
- **Tab Switch:** AnimatePresence + motion.div for smooth transitions
- **Stagger:** Using `transition={{ delay: i * 0.1 }}`

---

## 🔄 Data Flow

### **Authentication Flow**
```
User Input (email/password)
    ↓
AuthProvider.login() / register()
    ↓
Mock: Simulate delay + generate mock user
    ↓
Store in state + localStorage
    ↓
useAuth() hook available to all components
    ↓
ProtectedRoute checks user existence
```

### **Investigation Flow**
```
Dashboard Case Click
    ↓
Navigation to /investigate/:caseId
    ↓
Investigation component loads case via apiService.getCase()
    ↓
Display Case → Evidence → Verdict (tabs)
    ↓
User selects verdict
    ↓
Submit → apiService.submitVerdict()
    ↓
ResultsPage displays result + XP
    ↓
User navigates to next case or leaderboard
```

### **API Service Architecture**
```
apiService = {
  getCases: () → [cases],
  getCase: (id) → case object,
  submitVerdict: (caseId, verdict) → { correct, xpGained, explanation },
  getLeaderboard: () → [players]
}
```

Each method:
1. Makes HTTP request (mocked or real)
2. Returns Promise
3. Called with await in components
4. Wrapped in try-catch for error handling

---

## 🚀 Performance Considerations

### **Optimization Applied**
- **Code Splitting:** React Router handles route-based splitting
- **Lazy Loading:** Cases loaded on dashboard mount
- **Animation Performance:** GPU-accelerated with Framer Motion
- **Image Optimization:** Using unsplash URLs (CDN-served)
- **Context API:** Minimal re-renders with proper scoping

### **Potential Improvements**
- Add React.memo() for card components
- Implement virtual scrolling for large leaderboards
- Cache API responses (React Query / SWR)
- Image optimization (next/image or similar)

---

## 🧪 Testing Hooks

### **useAuth() Hook**
Available in any component:
```javascript
const { user, token, login, register, logout, loading } = useAuth();
```

### **useNavigate() Hook**
For programmatic navigation:
```javascript
const navigate = useNavigate();
navigate('/dashboard');
```

---

## 📦 Mock Data Structure

### **Case Object**
```javascript
{
  id: 1,
  title: "Scientists reveal shocking discovery!",
  category: "BREAKING",
  image: "https://...",
  virality: 98,
  evidence: [
    {
      id: 1,
      type: "Source",
      content: "Published on ScienceToday.com",
      verified: false
    }
  ],
  correctVerdict: "MISLEADING",
  explanation: "While the discovery is real, the headline is sensationalized."
}
```

### **User Object**
```javascript
{
  id: "1",
  email: "user@email.com",
  name: "Detective",
  level: 5,
  xp: 2400,
  score: 85,
  casesCompleted: 12,
  accuracy: 78
}
```

### **Leaderboard Player**
```javascript
{
  rank: 1,
  name: "Detective Pro",
  score: 2850,
  level: 12,
  accuracy: 94
}
```

---

## 🔌 Environment Variables (For Backend Integration)

Create `.env` file:
```
VITE_API_BASE=http://localhost:8000/api
```

Access in code:
```javascript
const API_BASE = import.meta.env.VITE_API_BASE;
```

---

## 📝 Error Handling Strategy

### **Global Error Boundaries** (Can be added)
```javascript
<ErrorBoundary>
  <App />
</ErrorBoundary>
```

### **Component-Level Try-Catch**
```javascript
try {
  const data = await apiService.getCases();
} catch (error) {
  setError(error.message);
}
```

### **User Feedback**
- Toast notifications (consider react-toastify)
- Error messages in modals
- Fallback UI states

---

## 🎯 Accessibility Features

- Semantic HTML elements
- Icon + text labels on buttons
- Color contrast ratios meet WCAG AA
- Keyboard navigation support (browser default)
- ARIA labels (can be added to enhance)

---

## 🚢 Deployment Checklist

- [ ] Connect to real FastAPI backend
- [ ] Update API_BASE URL for production
- [ ] Enable HTTPS for token storage
- [ ] Set proper CORS headers
- [ ] Test on mobile devices
- [ ] Optimize images
- [ ] Run `npm run build`
- [ ] Deploy `/dist` folder to CDN/hosting

---

This architecture is designed to be:
- **Modular** - Easy to add/remove features
- **Scalable** - Ready for backend integration
- **Maintainable** - Clear component separation
- **User-Friendly** - Smooth animations & intuitive flow
