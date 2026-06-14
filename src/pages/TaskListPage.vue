<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Search Bar -->
    <van-search
      v-model="searchText"
      placeholder="搜索任务名称"
      shape="round"
      background="#fff"
      @search="onSearch"
    />

    <!-- Tabs -->
    <van-tabs v-model:active="activeTab" sticky @change="onTabChange">
      <van-tab title="全部" name="all" />
      <van-tab title="进行中" name="running" />
      <van-tab title="待开始" name="pending" />
      <van-tab title="已完成" name="completed" />
    </van-tabs>

    <!-- Task List -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="onLoad"
      >
        <div class="px-4 py-3 space-y-3">
          <div
            v-for="task in tasks"
            :key="task.id"
            class="bg-white rounded-2xl shadow-sm p-4 cursor-pointer active:bg-gray-50"
            @click="goToTask(task)"
          >
            <div class="flex items-start justify-between mb-2">
              <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <h4 class="font-bold text-gray-800">{{ task.name }}</h4>
                  <van-tag :type="getStatusType(task.status)" size="medium">
                    {{ getStatusText(task.status) }}
                  </van-tag>
                </div>
                <p class="text-xs text-gray-500">{{ task.createdAt }}</p>
              </div>
            </div>
            <div class="flex items-center justify-between text-sm">
              <span class="text-gray-600">{{ task.completedNumbers }}/{{ task.totalNumbers }}</span>
              <van-button v-if="task.status === 'running'" size="small" type="primary" round>执行</van-button>
            </div>
          </div>
        </div>
      </van-list>
    </van-pull-refresh>

    <!-- FAB -->
    <div
      class="fixed bottom-20 right-4 w-14 h-14 bg-blue-600 rounded-full shadow-lg flex items-center justify-center cursor-pointer active:opacity-80 z-50"
      @click="goToCreate"
    >
      <Plus class="w-7 h-7 text-white" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'
import request from '@/utils/request'
import type { Task } from '@/types'

const router = useRouter()

const searchText = ref('')
const activeTab = ref('all')
const tasks = ref<Task[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const page = ref(1)
const pageSize = 20

const fetchTasks = async () => {
  loading.value = true
  try {
    const params: any = { page: page.value, pageSize }
    if (activeTab.value !== 'all') {
      params.status = activeTab.value
    }
    if (searchText.value) {
      params.keyword = searchText.value
    }
    const res = await request.get('/tasks', { params })
    const list = res.data.list || []
    if (page.value === 1) {
      tasks.value = list
    } else {
      tasks.value.push(...list)
    }
    finished.value = tasks.value.length >= res.data.total
  } catch (error) {
    console.error(error)
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onLoad = () => {
  if (!refreshing.value && page.value === 1) {
    page.value = 1
  }
  fetchTasks()
  page.value++
}

const onRefresh = () => {
  finished.value = false
  page.value = 1
  refreshing.value = true
  fetchTasks()
}

const onTabChange = () => {
  page.value = 1
  tasks.value = []
  finished.value = false
  fetchTasks()
}

const onSearch = () => {
  page.value = 1
  tasks.value = []
  finished.value = false
  fetchTasks()
}

const getStatusType = (status: string) => {
  const map: any = {
    pending: 'default',
    running: 'primary',
    paused: 'warning',
    completed: 'success',
  }
  return map[status] || 'default'
}

const getStatusText = (status: string) => {
  const map: any = {
    pending: '待开始',
    running: '进行中',
    paused: '已暂停',
    completed: '已完成',
  }
  return map[status] || status
}

const goToTask = (task: Task) => {
  if (task.status === 'running') {
    router.push(`/tasks/${task.id}/execute`)
  }
}

const goToCreate = () => {
  router.push('/tasks/create')
}
</script>
