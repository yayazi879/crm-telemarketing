<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Date Filter -->
    <div class="bg-white px-4 py-3 flex items-center gap-2">
      <van-button size="small" plain :type="dateFilter === 'today' ? 'primary' : 'default'" @click="setDateFilter('today')">今天</van-button>
      <van-button size="small" plain :type="dateFilter === 'yesterday' ? 'primary' : 'default'" @click="setDateFilter('yesterday')">昨天</van-button>
      <van-button size="small" plain :type="dateFilter === 'week' ? 'primary' : 'default'" @click="setDateFilter('week')">本周</van-button>
      <van-button size="small" plain :type="dateFilter === 'all' ? 'primary' : 'default'" @click="setDateFilter('all')">全部</van-button>
    </div>

    <!-- Call List -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="onLoad"
      >
        <div class="px-4 py-3 space-y-4">
          <div v-for="group in groupedCalls" :key="group.label">
            <div class="text-sm text-gray-500 mb-2">{{ group.label }}</div>
            <div class="space-y-2">
              <div
                v-for="call in group.calls"
                :key="call.id"
                class="bg-white rounded-2xl shadow-sm p-4 cursor-pointer active:bg-gray-50"
                @click="goToDetail(call.id)"
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-3 flex-1">
                    <div
                      class="w-10 h-10 rounded-full flex items-center justify-center"
                      :class="getStatusBg(call.status)"
                    >
                      <Phone class="w-5 h-5 text-white" v-if="call.status === 'connected'" />
                      <PhoneOff class="w-5 h-5 text-white" v-else />
                    </div>
                    <div class="flex-1">
                      <p class="text-base font-medium text-gray-800">{{ call.phoneNumber }}</p>
                      <p class="text-xs text-gray-500">{{ call.callTime }}</p>
                    </div>
                  </div>
                  <div class="text-right">
                    <p class="text-sm text-gray-600">{{ formatDuration(call.duration) }}</p>
                    <p class="text-xs text-gray-400">{{ formatStatus(call.status) }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Phone, PhoneOff } from 'lucide-vue-next'
import request from '@/utils/request'
import type { CallRecord } from '@/types'

const router = useRouter()

const dateFilter = ref('all')
const calls = ref<CallRecord[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const page = ref(1)
const pageSize = 50

interface CallGroup {
  label: string
  calls: CallRecord[]
}

const fetchCalls = async () => {
  loading.value = true
  try {
    const params: any = { page: page.value, pageSize }
    if (dateFilter.value !== 'all') {
      params.dateFilter = dateFilter.value
    }
    const res = await request.get('/calls', { params })
    const list = res.data.list || []
    if (page.value === 1) {
      calls.value = list
    } else {
      calls.value.push(...list)
    }
    finished.value = calls.value.length >= res.data.total
  } catch (error) {
    console.error(error)
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onLoad = () => {
  if (!refreshing.value && page.value === 1) page.value = 1
  fetchCalls()
  page.value++
}

const onRefresh = () => {
  finished.value = false
  page.value = 1
  refreshing.value = true
  fetchCalls()
}

const setDateFilter = (filter: string) => {
  dateFilter.value = filter
  page.value = 1
  calls.value = []
  finished.value = false
  fetchCalls()
}

const groupedCalls = computed<CallGroup[]>(() => {
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const groups: Record<string, CallGroup> = {}

  calls.value.forEach((call) => {
    const callDate = new Date(call.callTime)
    let label = '更早'

    if (callDate.toDateString() === today.toDateString()) {
      label = '今天'
    } else if (callDate.toDateString() === yesterday.toDateString()) {
      label = '昨天'
    }

    if (!groups[label]) {
      groups[label] = { label, calls: [] }
    }
    groups[label].calls.push(call)
  })

  return Object.values(groups)
})

const getStatusBg = (status: string) => {
  if (status === 'connected') return 'bg-green-500'
  if (status === 'no_answer') return 'bg-red-500'
  return 'bg-gray-400'
}

const formatStatus = (status: string) => {
  const map: any = { connected: '已接通', no_answer: '未接听', busy: '占线', invalid: '无效', failed: '失败' }
  return map[status] || status
}

const formatDuration = (seconds: number) => {
  if (!seconds) return '0s'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m${s}s` : `${s}s`
}

const goToDetail = (id: number) => {
  router.push(`/calls/${id}`)
}
</script>
