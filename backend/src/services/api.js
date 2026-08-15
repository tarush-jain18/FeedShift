import axios from "axios";

const API_BASE = "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const authAPI = {
  register: async (username, email, password) => {
    const response = await api.post("/auth/register", null, {
      params: {
        username,
        email,
        password,
      },
    });

    return response.data;
  },

  login: async (email, password) => {
    const formData = new URLSearchParams();

    formData.append("username", email);
    formData.append("password", password);

    const response = await api.post("/auth/login", formData, {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    return response.data;
  },
};

export const casesAPI = {
  getCases: async () => {
    const response = await api.get("/cases/");
    return response.data;
  },

  getCase: async (id) => {
    const response = await api.get(`/cases/${id}`);
    return response.data;
  },
};

export const investigationAPI = {
  start: async (caseId) => {
    const response = await api.post("/investigation/start", null, {
      params: {
        case_id: caseId,
      },
    });

    return response.data;
  },

  action: async (investigationId, actionType, evidenceId) => {
    const response = await api.post("/investigation/action", null, {
      params: {
        investigation_id: investigationId,
        action_type: actionType,
        evidence_id: evidenceId,
      },
    });

    return response.data;
  },

  get: async (investigationId) => {
    const response = await api.get(
      `/investigation/${investigationId}`
    );

    return response.data;
  },

  verdict: async (investigationId, verdict) => {
    const response = await api.post(
      `/investigation/${investigationId}/verdict`,
      null,
      {
        params: {
          verdict,
        },
      }
    );

    return response.data;
  },
};

export const profileAPI = {
  get: async () => {
    const response = await api.get("/profile/");
    return response.data;
  },
};

export const leaderboardAPI = {
  get: async () => {
    const response = await api.get("/leaderboard/");
    return response.data;
  },
};

export default api;