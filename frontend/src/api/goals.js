import api from './client'
export const generatePlan   = (data)            => api.post('/goals/ai-plan/', data)
export const sendChat       = (message, context) => api.post('/goals/ai-chat/', { message, context })
export const getGoals       = ()                 => api.get('/goals/')
export const getGoal        = (id)               => api.get(`/goals/${id}/`)
export const createGoal     = (data)             => api.post('/goals/', data)
export const updateGoal     = (id, data)         => api.patch(`/goals/${id}/`, data)
export const logContribution = (goalId, data)    => api.post(`/goals/${goalId}/contributions/`, data)
export const getContributions = (goalId)         => api.get('/goals/contributions/', { params: { goal: goalId } })