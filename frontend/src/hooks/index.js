import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getDestinations, getDestination } from '../api/destinations'
import { getGoals, getGoal, createGoal, updateGoal, logContribution, generatePlan, sendChat } from '../api/goals'
import { getAlerts, markRead, markAllRead } from '../api/alerts'

// ── Destinations ─────────────────────────────────────────────────────────────
export function useDestinations(params = {}) {
  return useQuery({
    queryKey: ['destinations', params],
    queryFn: () => getDestinations(params),
    select: (res) => res.data?.results ?? res.data ?? [],
  })
}

export function useDestination(id) {
  return useQuery({
    queryKey: ['destination', id],
    queryFn: () => getDestination(id),
    enabled: !!id,
    select: (res) => res.data,
  })
}

// ── Goals ────────────────────────────────────────────────────────────────────
export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: getGoals,
    select: (res) => res.data?.results ?? res.data ?? [],
  })
}

export function useGoal(id) {
  return useQuery({
    queryKey: ['goal', id],
    queryFn: () => getGoal(id),
    enabled: !!id,
    select: (res) => res.data,
  })
}

export function useCreateGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  })
}

export function useUpdateGoal(id) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => updateGoal(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      qc.invalidateQueries({ queryKey: ['goal', id] })
    },
  })
}

export function useLogContribution(goalId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => logContribution(goalId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      qc.invalidateQueries({ queryKey: ['goal', goalId] })
    },
  })
}

export function useGeneratePlan() {
  return useMutation({ mutationFn: (data) => generatePlan(data) })
}

export function useChat() {
  return useMutation({
    mutationFn: ({ message, context }) => sendChat(message, context),
  })
}

// ── Alerts ───────────────────────────────────────────────────────────────────
export function useAlerts(unreadOnly = false) {
  return useQuery({
    queryKey: ['alerts', { unreadOnly }],
    queryFn: () => getAlerts(unreadOnly),
    select: (res) => res.data?.results ?? res.data ?? [],
    refetchInterval: unreadOnly ? 60_000 : false,
  })
}

export function useMarkAlertRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  })
}

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  })
}