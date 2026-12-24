import axios from 'axios';

const apiUrl = (import.meta.env.VITE_API_URL?.trim() || 'http://localhost:5000/api').replace(/\/+$/, '');
const API_BASE_URL = apiUrl.endsWith('/api') ? apiUrl : `${apiUrl}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('groupsync_token') || localStorage.getItem('groupsync_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const isAuthRoute = error?.config?.url?.includes('/auth/login') || error?.config?.url?.includes('/auth/register');

    if (status === 401 && !isAuthRoute) {
      localStorage.removeItem('groupsync_token');
      sessionStorage.removeItem('groupsync_token');
      window.dispatchEvent(new Event('groupsync:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

export const studentAPI = {
  getDashboard: () => api.get('/students/dashboard'),
  search: (q) => api.get('/students/search', { params: { q } }),
  list: (params) => api.get('/students', { params }),
  getById: (id) => api.get(`/students/${id}`),
};

export const groupAPI = {
  create: (data) => api.post('/groups', data),
  getMyGroup: () => api.get('/groups/my-group'),
  list: (params) => api.get('/groups', { params }),
  getById: (id) => api.get(`/groups/${id}`),
  addMember: (groupId, data) => api.post(`/groups/${groupId}/members`, data),
  removeMember: (groupId, userId) => api.delete(`/groups/${groupId}/members/${userId}`),
};

export const courseAPI = {
  list: () => api.get('/courses'),
  getById: (id) => api.get(`/courses/${id}`),
  getAssignments: (id) => api.get(`/courses/${id}/assignments`),
  create: (data) => api.post('/courses', data),
  enroll: (id, data) => api.post(`/courses/${id}/enroll`, data),
};

export const assignmentAPI = {
  list: (params) => api.get('/assignments', { params }),
  getById: (id) => api.get(`/assignments/${id}`),
  create: (data) => api.post('/assignments', data),
  update: (id, data) => api.put(`/assignments/${id}`, data),
  remove: (id) => api.delete(`/assignments/${id}`),
};

export const submissionAPI = {
  submit: (assignmentId, submissionContent = '') =>
    api.post('/submissions', { assignmentId, submissionContent }),
  confirm: (assignmentId, submissionContent = '') =>
    api.post('/submissions/confirm', { assignmentId, submissionContent }),
  getById: (id) => api.get(`/submissions/${id}`),
  acknowledge: (id) => api.put(`/submissions/${id}/acknowledge`),
  getMyGroup: () => api.get('/submissions/my-group'),
  listAll: (params) => api.get('/submissions', { params }),
  getByAssignment: (assignmentId) => api.get(`/submissions/assignment/${assignmentId}`),
};

export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getAnalytics: () => api.get('/admin/analytics'),
  getAssignmentProgress: (assignmentId) => api.get(`/admin/assignments/${assignmentId}/progress`),
  getGroupsOverview: () => api.get('/admin/groups'),
  getStudentsOverview: (params) => api.get('/admin/students', { params }),
};

export default api;
