# FEEDSHIFT API Integration Guide

This guide shows you exactly how to connect the frontend to your FastAPI backend.

---

## 🔗 Quick Integration (Copy & Paste)

### **Step 1: Replace apiService in feedshift-frontend.jsx**

Find this section (around line 150):
```javascript
const apiService = {
  getCases: () => Promise.resolve(mockCases),
  getCase: (id) => Promise.resolve(mockCases.find(c => c.id === id)),
  submitVerdict: (caseId, verdict) => Promise.resolve({...}),
  getLeaderboard: () => Promise.resolve([...])
};
```

Replace with:
```javascript
const API_BASE = 'http://localhost:8000/api'; // Change to your backend URL

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

const apiService = {
  getCases: async () => {
    try {
      const response = await axios.get(`${API_BASE}/cases`, {
        headers: getAuthHeaders()
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching cases:', error);
      throw error;
    }
  },

  getCase: async (id) => {
    try {
      const response = await axios.get(`${API_BASE}/cases/${id}`, {
        headers: getAuthHeaders()
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching case:', error);
      throw error;
    }
  },

  submitVerdict: async (caseId, verdict) => {
    try {
      const response = await axios.post(
        `${API_BASE}/cases/${caseId}/verdict`,
        { verdict },
        { headers: getAuthHeaders() }
      );
      return response.data;
    } catch (error) {
      console.error('Error submitting verdict:', error);
      throw error;
    }
  },

  getLeaderboard: async () => {
    try {
      const response = await axios.get(`${API_BASE}/leaderboard`, {
        headers: getAuthHeaders()
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      throw error;
    }
  }
};
```

---

### **Step 2: Update Auth Methods in AuthProvider**

Find the `login` function (around line 30):
```javascript
const login = async (email, password) => {
  setLoading(true);
  // Mock auth - replace with API call
  await new Promise(r => setTimeout(r, 1000));
  const mockUser = {...};
  // ... rest of mock code
};
```

Replace with:
```javascript
const login = async (email, password) => {
  setLoading(true);
  try {
    const response = await axios.post(`${API_BASE}/auth/login`, {
      email,
      password
    });

    const { access_token, user } = response.data;

    setUser(user);
    setToken(access_token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', access_token);

    return user;
  } catch (error) {
    console.error('Login failed:', error);
    throw new Error(error.response?.data?.detail || 'Login failed');
  } finally {
    setLoading(false);
  }
};
```

Do the same for `register`:
```javascript
const register = async (email, password, name) => {
  setLoading(true);
  try {
    const response = await axios.post(`${API_BASE}/auth/register`, {
      email,
      password,
      name
    });

    const { access_token, user } = response.data;

    setUser(user);
    setToken(access_token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', access_token);

    return user;
  } catch (error) {
    console.error('Registration failed:', error);
    throw new Error(error.response?.data?.detail || 'Registration failed');
  } finally {
    setLoading(false);
  }
};
```

---

## 📊 Expected API Endpoints

Your FastAPI backend should provide these endpoints:

### **Authentication**

#### `POST /api/auth/login`
**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response (200 OK):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user-123",
    "email": "user@example.com",
    "name": "Detective Name",
    "level": 1,
    "xp": 0,
    "score": 0,
    "casesCompleted": 0,
    "accuracy": 0
  }
}
```

#### `POST /api/auth/register`
**Request:**
```json
{
  "email": "newuser@example.com",
  "password": "password123",
  "name": "Detective Name"
}
```

**Response (201 Created):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user-456",
    "email": "newuser@example.com",
    "name": "Detective Name",
    "level": 1,
    "xp": 0,
    "score": 0,
    "casesCompleted": 0,
    "accuracy": 0
  }
}
```

---

### **Cases**

#### `GET /api/cases`
**Headers:** `Authorization: Bearer {token}`

**Response (200 OK):**
```json
[
  {
    "id": 1,
    "title": "Scientists reveal shocking discovery!",
    "category": "BREAKING",
    "image": "https://images.unsplash.com/...",
    "virality": 98,
    "evidence": [
      {
        "id": 1,
        "type": "Source",
        "content": "Published on ScienceToday.com",
        "verified": false
      },
      {
        "id": 2,
        "type": "Date",
        "content": "Posted 2 hours ago",
        "verified": false
      }
    ],
    "correctVerdict": "MISLEADING",
    "explanation": "While the discovery is real, the headline is sensationalized..."
  },
  {
    "id": 2,
    "title": "Local team wins in final over!",
    "category": "SPORTS",
    "image": "https://images.unsplash.com/...",
    "virality": 64,
    "evidence": [...],
    "correctVerdict": "TRUE",
    "explanation": "..."
  }
]
```

---

#### `GET /api/cases/{id}`
**Headers:** `Authorization: Bearer {token}`

**Response (200 OK):**
```json
{
  "id": 1,
  "title": "Scientists reveal shocking discovery!",
  "category": "BREAKING",
  "image": "https://images.unsplash.com/...",
  "virality": 98,
  "evidence": [
    {
      "id": 1,
      "type": "Source",
      "content": "Published on ScienceToday.com",
      "verified": false
    },
    {
      "id": 2,
      "type": "Date",
      "content": "Posted 2 hours ago",
      "verified": false
    },
    {
      "id": 3,
      "type": "Author",
      "content": "Unknown author, no credentials",
      "verified": false
    },
    {
      "id": 4,
      "type": "Context",
      "content": "Similar claims debunked by NASA last year",
      "verified": false
    }
  ],
  "correctVerdict": "MISLEADING",
  "explanation": "While the discovery is real, the headline is sensationalized. The actual research shows incremental progress, not groundbreaking findings."
}
```

---

#### `POST /api/cases/{id}/verdict`
**Headers:** `Authorization: Bearer {token}`

**Request:**
```json
{
  "verdict": "MISLEADING"
}
```

**Response (200 OK):**
```json
{
  "correct": true,
  "xpGained": 150,
  "explanation": "While the discovery is real, the headline is sensationalized..."
}
```

---

### **Leaderboard**

#### `GET /api/leaderboard`
**Headers:** `Authorization: Bearer {token}`

**Response (200 OK):**
```json
[
  {
    "rank": 1,
    "name": "Detective Pro",
    "score": 2850,
    "level": 12,
    "accuracy": 94
  },
  {
    "rank": 2,
    "name": "Truth Seeker",
    "score": 2620,
    "level": 11,
    "accuracy": 91
  },
  {
    "rank": 3,
    "name": "Fact Finder",
    "score": 2445,
    "level": 10,
    "accuracy": 88
  },
  {
    "rank": 4,
    "name": "Media Critic",
    "score": 2200,
    "level": 9,
    "accuracy": 85
  },
  {
    "rank": 5,
    "name": "Shield Mind",
    "score": 1950,
    "level": 8,
    "accuracy": 82
  }
]
```

---

## 🚨 Error Handling

### **Common Error Responses**

#### `401 Unauthorized`
```json
{
  "detail": "Invalid credentials"
}
```

#### `404 Not Found`
```json
{
  "detail": "Case not found"
}
```

#### `422 Unprocessable Entity`
```json
{
  "detail": [
    {
      "loc": ["body", "email"],
      "msg": "invalid email format",
      "type": "value_error.email"
    }
  ]
}
```

---

## ⚙️ FastAPI Backend Setup (CORS Example)

In your FastAPI `main.py`:

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# CORS configuration for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # Vite dev server
        "http://localhost:3000",  # Alternative dev port
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

# Your API routes here...
@app.post("/api/auth/login")
async def login(email: str, password: str):
    # Your login logic
    pass

@app.get("/api/cases")
async def get_cases(current_user = Depends(get_current_user)):
    # Your cases logic
    pass
```

---

## 🔐 JWT Token Handling

The frontend automatically:
1. Stores token in `localStorage.token` after login
2. Reads token in `getAuthHeaders()` for every API call
3. Sends token in `Authorization: Bearer {token}` header
4. Clears token on logout

Your backend should:
1. Verify JWT token signature
2. Extract user info from token payload
3. Validate token expiration
4. Return 401 if invalid/expired

---

## 🧪 Testing the Integration

### **Using Postman**

1. **Test Login**
   - Method: POST
   - URL: `http://localhost:8000/api/auth/login`
   - Body (JSON):
     ```json
     {
       "email": "test@example.com",
       "password": "password123"
     }
     ```
   - Expected: 200 OK with access_token

2. **Test Get Cases**
   - Method: GET
   - URL: `http://localhost:8000/api/cases`
   - Headers:
     ```
     Authorization: Bearer {access_token from login}
     ```
   - Expected: 200 OK with cases array

3. **Test Submit Verdict**
   - Method: POST
   - URL: `http://localhost:8000/api/cases/1/verdict`
   - Headers:
     ```
     Authorization: Bearer {access_token from login}
     ```
   - Body (JSON):
     ```json
     {
       "verdict": "TRUE"
     }
     ```
   - Expected: 200 OK with result

---

## 🚀 Environment Configuration

### **Development**
```
VITE_API_BASE=http://localhost:8000/api
```

### **Production**
```
VITE_API_BASE=https://api.feedshift.com
```

Access in code:
```javascript
const API_BASE = import.meta.env.VITE_API_BASE;
```

Create `.env.local` file in project root:
```
VITE_API_BASE=http://localhost:8000/api
```

---

## 🔄 Request/Response Flow Example

### **User completes investigation:**

1. **Frontend submits verdict**
   ```javascript
   // In Investigation component
   const res = await apiService.submitVerdict(1, 'TRUE');
   ```

2. **Backend receives POST request**
   ```
   POST /api/cases/1/verdict
   Authorization: Bearer eyJhbGc...
   {
     "verdict": "TRUE"
   }
   ```

3. **Backend processes:**
   - Validates JWT token
   - Finds case #1
   - Checks if verdict matches correctVerdict
   - Calculates XP (based on speed, accuracy, etc.)
   - Updates user stats in database
   - Returns result

4. **Frontend displays results**
   ```javascript
   {
     "correct": true,
     "xpGained": 150,
     "explanation": "..."
   }
   ```

5. **User sees results page with animated XP counter**

---

## 📝 Debugging Tips

### **Network Tab in DevTools**
1. Open browser DevTools (F12)
2. Go to Network tab
3. Make a request (login, submit verdict, etc.)
4. Click the request to see:
   - Request headers (Authorization)
   - Request body
   - Response status
   - Response body

### **Console Errors**
Frontend will log errors:
```
Error fetching cases: Error: Request failed with status code 401
```

This means:
- Token is invalid/expired
- User needs to log in again

### **Testing without Backend**
Keep mock data enabled:
```javascript
// Comment out apiService replacement, use original mock version
// const apiService = { getCases: ... }
```

---

## ✅ Integration Checklist

- [ ] FastAPI backend running on localhost:8000
- [ ] CORS configured to allow localhost:5173
- [ ] JWT token generation working
- [ ] /api/auth/login endpoint returns access_token and user
- [ ] /api/auth/register endpoint creates new users
- [ ] /api/cases endpoint returns cases array
- [ ] /api/cases/{id} endpoint returns single case
- [ ] /api/cases/{id}/verdict endpoint accepts verdicts
- [ ] /api/leaderboard endpoint returns player rankings
- [ ] Frontend apiService calls replaced with real endpoints
- [ ] Frontend auth methods replaced with real auth calls
- [ ] Test login → dashboard → investigation → results flow
- [ ] Verify XP is calculated and stored
- [ ] Verify leaderboard updates after submissions

---

## 🎯 Next Steps

1. **Copy the API integration code** from Step 1-2 above
2. **Update API_BASE** to your backend URL
3. **Ensure your FastAPI backend** returns the response formats shown
4. **Test each endpoint** with Postman first
5. **Test full flow** in frontend (login → dashboard → investigate)
6. **Monitor browser console** for errors
7. **Check Network tab** to verify request/response

---

**Questions?** Check the SETUP_AND_INTEGRATION.md file or ARCHITECTURE.md for more details.
