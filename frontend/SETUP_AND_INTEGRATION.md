# FEEDSHIFT Frontend - Setup & Integration Guide

## 📦 Quick Start (5 minutes)

### 1. **Install Dependencies**
```bash
npm install
```

### 2. **Start Development Server**
```bash
npm run dev
```

The app will open at `http://localhost:5173`

### 3. **Login Credentials (Demo Mode)**
- **Email:** `detective@feedshift.com`
- **Password:** `password`
- Or create a new account with any credentials

---

## 🏗️ Project Structure

```
feedshift-frontend/
├── feedshift-frontend.jsx    # Main React app (all components)
├── src/
│   ├── main.jsx             # Entry point
│   └── index.css            # Global styles
├── index.html               # HTML template
├── package.json             # Dependencies
├── vite.config.js           # Vite config
├── tailwind.config.js       # Tailwind config
├── postcss.config.js        # PostCSS config
└── SETUP_AND_INTEGRATION.md # This file
```

---

## 🔌 Backend Integration (FastAPI)

### **Current State: Mock Data**
The frontend is fully functional with mock data. All API calls are simulated in `apiService`.

### **To Connect to Your FastAPI Backend:**

#### 1. **Update API Service (in `feedshift-frontend.jsx`)**

Replace the mock `apiService` with real API calls:

```javascript
// Replace this section:
const apiService = {
  getCases: () => Promise.resolve(mockCases),
  getCase: (id) => Promise.resolve(mockCases.find(c => c.id === id)),
  submitVerdict: (caseId, verdict) => Promise.resolve({...}),
  getLeaderboard: () => Promise.resolve([...])
};

// With this:
const API_BASE = 'http://localhost:8000/api'; // Your FastAPI server

const apiService = {
  getCases: async () => {
    const res = await axios.get(`${API_BASE}/cases`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    return res.data;
  },

  getCase: async (id) => {
    const res = await axios.get(`${API_BASE}/cases/${id}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    return res.data;
  },

  submitVerdict: async (caseId, verdict) => {
    const res = await axios.post(`${API_BASE}/cases/${caseId}/verdict`, 
      { verdict },
      { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
    );
    return res.data;
  },

  getLeaderboard: async () => {
    const res = await axios.get(`${API_BASE}/leaderboard`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    return res.data;
  }
};
```

#### 2. **Update Auth Service (in `AuthProvider`)**

Replace mock auth with FastAPI endpoints:

```javascript
const login = async (email, password) => {
  setLoading(true);
  try {
    const res = await axios.post(`${API_BASE}/auth/login`, { email, password });
    const { access_token, user } = res.data;
    
    setUser(user);
    setToken(access_token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', access_token);
    
    return user;
  } catch (error) {
    throw error;
  } finally {
    setLoading(false);
  }
};

const register = async (email, password, name) => {
  setLoading(true);
  try {
    const res = await axios.post(`${API_BASE}/auth/register`, { 
      email, 
      password, 
      name 
    });
    const { access_token, user } = res.data;
    
    setUser(user);
    setToken(access_token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', access_token);
    
    return user;
  } catch (error) {
    throw error;
  } finally {
    setLoading(false);
  }
};
```

#### 3. **Set CORS in FastAPI Backend**

In your FastAPI `main.py`:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],  # Dev URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 🎮 Game Flow Architecture

### **Page Navigation**
```
Login/Register
     ↓
Dashboard (Stats + Case List)
     ├→ Leaderboard (View Rankings)
     └→ Investigation (Start Game)
         ├→ Case Tab (Overview)
         ├→ Evidence Tab (Check facts)
         └→ Verdict Tab (Make decision)
             ↓
         Results (Score + XP)
             ↓
         Next Case / Leaderboard / Dashboard
```

### **State Management**
- **Auth:** Context API (`AuthContext`, `useAuth`)
- **Cases:** Local state with `useState`
- **Animations:** Framer Motion for smooth transitions

---

## 🎨 Design System (Tailwind)

### **Color Palette**
- **Primary:** Purple (`#a855f7` / `purple-500`)
- **Dark Background:** Slate (`#0f172a` / `slate-950`)
- **Success:** Green (`#22c55e`)
- **Error:** Red (`#ef4444`)
- **Warning:** Yellow (`#eab308`)

### **Key Classes Used**
- `bg-gradient-to-br` - Gradient backgrounds
- `backdrop-blur-sm` - Frosted glass effect
- `border-purple-500/20` - Transparent borders
- `hover:border-purple-500/50` - Interactive borders

---

## 🚀 Features Implemented

### ✅ Authentication
- Login / Register with mock JWT
- Persistent login (localStorage)
- User profile in navbar

### ✅ Dashboard
- Stats cards (Level, XP, Cases, Accuracy)
- Available cases grid
- Quick start to investigation
- Leaderboard shortcut

### ✅ Investigation Flow
- **Case Tab:** Overview with virality meter
- **Evidence Tab:** Checkable evidence items with verification status
- **Verdict Tab:** 4-verdict system (TRUE/FALSE/MISLEADING/UNVERIFIED)
- Tab navigation with Framer Motion

### ✅ Results Page
- Instant feedback (Correct/Incorrect)
- XP animation
- Explanation display
- Next case / Leaderboard options

### ✅ Leaderboard
- Top 5 players ranked
- Level, Score, Accuracy metrics
- Medal badges for top 3

### ✅ UI/UX
- Smooth animations (Framer Motion)
- Lucide React icons
- Responsive design (Mobile-first)
- Dark mode optimized
- Loading states

---

## 📱 Responsive Design

The frontend is fully mobile-responsive:
- **Mobile:** Stack layout, hidden nav items, expandable menu
- **Tablet:** 2-column grids
- **Desktop:** 3-4 column grids, full nav

---

## 🔧 Available Scripts

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

---

## 🐛 Troubleshooting

### **Port 5173 Already in Use**
Vite will auto-increment to 5174, 5175, etc.

### **Module Not Found Errors**
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install
```

### **Tailwind Styles Not Loading**
Ensure `src/index.css` is imported in `src/main.jsx`:
```javascript
import './index.css'
```

### **CORS Errors When Connecting Backend**
Add this to FastAPI:
```python
from fastapi.middleware.cors import CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Or specify localhost URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 📊 Expected API Responses

### **POST /auth/login**
```json
{
  "access_token": "eyJ0eXAi...",
  "user": {
    "id": "1",
    "email": "user@email.com",
    "name": "Detective",
    "level": 5,
    "xp": 2400,
    "score": 85,
    "casesCompleted": 12,
    "accuracy": 78
  }
}
```

### **GET /cases**
```json
[
  {
    "id": 1,
    "title": "Scientists reveal shocking discovery!",
    "category": "BREAKING",
    "image": "https://...",
    "virality": 98,
    "evidence": [
      {
        "id": 1,
        "type": "Source",
        "content": "Published on ScienceToday.com",
        "verified": false
      }
    ],
    "correctVerdict": "MISLEADING",
    "explanation": "While the discovery is real, the headline is sensationalized."
  }
]
```

### **POST /cases/{id}/verdict**
```json
{
  "correct": true,
  "xpGained": 150,
  "explanation": "All facts check out..."
}
```

### **GET /leaderboard**
```json
[
  {
    "rank": 1,
    "name": "Detective Pro",
    "score": 2850,
    "level": 12,
    "accuracy": 94
  }
]
```

---

## 🎯 Next Steps

1. **Connect to Backend:** Follow integration guide above
2. **Test API Endpoints:** Use Postman or similar tool
3. **Add Error Handling:** Expand try-catch blocks
4. **Deploy:** Build with `npm run build`, serve `/dist` folder

---

## 📚 Tech Stack Summary

- **React 18.2** - UI framework
- **Vite 5.0** - Build tool (ultra-fast)
- **Tailwind CSS 3.4** - Styling
- **Framer Motion 10.16** - Animations
- **React Router 6.20** - Navigation
- **Lucide React** - Icons
- **Axios** - HTTP client (for backend integration)

---

## ✨ Custom Modifications

### **Change Color Scheme**
Edit Tailwind colors in `tailwind.config.js`:
```javascript
theme: {
  extend: {
    colors: {
      primary: '#your-color',
    }
  }
}
```

### **Add New Pages**
1. Create component function in `feedshift-frontend.jsx`
2. Add route in `<Routes>`:
```javascript
<Route path="/new-page" element={<NewPage />} />
```

### **Adjust Animation Speed**
Framer Motion defaults in component props:
```javascript
<motion.div
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  transition={{ duration: 0.5 }}  // Change this
>
```

---

**Happy investigating! 🔍**
