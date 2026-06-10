import api from './client'
export const register = (data) => api.post('/auth/register/', data)
export const login = (email, password) => api.post('/auth/login/', { email, password })
export const getProfile = () => api.get('/auth/profile/')
export const updateProfile = (data) => api.patch('/auth/profile/', data)