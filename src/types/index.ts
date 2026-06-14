export interface User {
  id: number
  username: string
  name: string
  role: 'admin' | 'sales'
  phone: string
}

export interface Task {
  id: number
  name: string
  description: string
  status: 'pending' | 'running' | 'paused' | 'completed'
  strategy: string
  totalNumbers: number
  completedNumbers: number
  createdBy: number
  startTime: string
  endTime: string
  createdAt: string
}

export interface TaskNumber {
  id: number
  taskId: number
  phoneNumber: string
  status: 'pending' | 'calling' | 'connected' | 'failed' | 'invalid'
  retryCount: number
  lastCallTime: string
  customerId: number
}

export interface Customer {
  id: number
  name: string
  phone: string
  company: string
  level: 'A' | 'B' | 'C' | 'D' | ''
  tags: string
  ownerId: number
  lastFollowTime: string
  nextFollowTime: string
  createdAt: string
}

export interface CallRecord {
  id: number
  taskId: number
  userId: number
  customerId: number
  phoneNumber: string
  status: 'connected' | 'no_answer' | 'busy' | 'invalid' | 'failed'
  duration: number
  recordingUrl: string
  note: string
  callTime: string
}

export interface FollowUp {
  id: number
  customerId: number
  userId: number
  content: string
  level: string
  nextFollowTime: string
  createdAt: string
}

export interface DashboardData {
  todayCalls: number
  todayConnected: number
  connectRate: number
  intentionCount: number
  totalDuration: number
  todayNewCustomers: number
}

export interface ApiResponse<T> {
  code: number
  data: T
  message: string
}

export interface ListResponse<T> {
  list: T[]
  total: number
}
