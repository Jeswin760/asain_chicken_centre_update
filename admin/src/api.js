import axios from 'axios';
export const apiBaseUrl = import.meta.env.VITE_API_URL || '/api';
const api = axios.create({
  baseURL: apiBaseUrl
});
api.interceptors.request.use(c => {
  const t = localStorage.getItem('acc-token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
export default api;
