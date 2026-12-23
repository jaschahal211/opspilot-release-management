import api from './api';

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return data.data;
  },
  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data.data;
  },
  async logout() {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  async me() {
    const { data } = await api.get('/auth/me');
    return data.data.user;
  },
  async updateProfile(payload) {
    const { data } = await api.put('/auth/profile', payload);
    return data.data.user;
  },
  async changePassword(payload) {
    const { data } = await api.put('/auth/password', payload);
    return data;
  },
};

export const userService = {
  async getAssignable() {
    const { data } = await api.get('/users/assignable');
    return data.data;
  },
  async list(params) {
    const { data } = await api.get('/users', { params });
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/users/${id}`, payload);
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/users/${id}`);
    return data.data;
  },
};

export const projectService = {
  async list(params) {
    const { data } = await api.get('/projects', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/projects/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/projects', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/projects/${id}`, payload);
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/projects/${id}`);
    return data.data;
  },
};

export const releaseService = {
  async list(params) {
    const { data } = await api.get('/releases', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/releases/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/releases', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/releases/${id}`, payload);
    return data.data;
  },
  async updateChecklist(id, items) {
    const { data } = await api.patch(`/releases/${id}/checklist`, { items });
    return data.data;
  },
  async submitForApproval(id, comment = '') {
    const { data } = await api.post(`/releases/${id}/submit`, { comment });
    return data.data;
  },
  async approve(id, comment = '') {
    const { data } = await api.post(`/releases/${id}/approve`, { comment });
    return data.data;
  },
  async reject(id, comment) {
    const { data } = await api.post(`/releases/${id}/reject`, { comment });
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/releases/${id}`);
    return data.data;
  },
};

export const deploymentService = {
  async list(params) {
    const { data } = await api.get('/deployments', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/deployments/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/deployments', payload);
    return data.data;
  },
  async updateStatus(id, payload) {
    const { data } = await api.patch(`/deployments/${id}/status`, payload);
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/deployments/${id}`);
    return data.data;
  },
};

export const incidentService = {
  async list(params) {
    const { data } = await api.get('/incidents', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/incidents/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/incidents', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/incidents/${id}`, payload);
    return data.data;
  },
  async addNote(id, note) {
    const { data } = await api.post(`/incidents/${id}/notes`, { note });
    return data.data;
  },
  async resolve(id, resolutionNotes) {
    const { data } = await api.post(`/incidents/${id}/resolve`, { resolutionNotes });
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/incidents/${id}`);
    return data.data;
  },
};

export const dashboardService = {
  async getSummary() {
    const { data } = await api.get('/dashboard/summary');
    return data.data;
  },
};

export const auditService = {
  async list(params) {
    const { data } = await api.get('/audit-logs', { params });
    return data;
  },
};

export const analyticsService = {
  async getOverview(params) {
    const { data } = await api.get('/analytics/overview', { params });
    return data.data;
  },
  async exportCsv(params) {
    const response = await api.get('/analytics/export', {
      params,
      responseType: 'blob',
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : `opspilot-${params.type || 'report'}.csv`;
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return filename;
  },
};
