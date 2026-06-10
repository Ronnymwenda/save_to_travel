import api from './client'
export const getAlerts    = (unreadOnly = false) => api.get('/alerts/', { params: unreadOnly ? { unread_only: 'true' } : {} })
export const markRead     = (id)                 => api.patch(`/alerts/${id}/read/`, {})
export const markAllRead  = ()                   => api.post('/alerts/mark-all-read/')