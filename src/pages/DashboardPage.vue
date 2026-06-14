<template>
  <div class="min-h-screen bg-gray-50">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <!-- Greeting -->
      <div class="bg-gradient-to-r from-blue-600 to-blue-700 px-4 pt-6 pb-8 text-white">
        <h2 class="text-xl font-bold mb-1">{{ greeting }}，{{ userName }}</h2>
        <p class="text-blue-100 text-sm">{{ today }}</p>
      </div>

      <!-- Stats Cards -->
      <div class="px-4 -mt-4">
        <div class="bg-white rounded-2xl shadow-sm p-4 grid grid-cols-2 gap-4">
          <div class="text-center">
            <div class="text-2xl font-bold text-blue-600">{{ stats.todayCalls }}</div>
            <div class="text-xs text-gray-500 mt-1">今日拨打</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-green-600">{{ stats.connectRate }}%</div>
            <div class="text-xs text-gray-500 mt-1">接通率</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-orange-600">{{ stats.intentionCount }}</div>
            <div class="text-xs text-gray-500 mt-1">意向客户</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-purple-600">{{ formatDuration(stats.totalDuration) }}</div>
            <div class="text-xs text-gray-500 mt-1">通话时长</div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="px-4 mt-6">
        <h3 class="text-base font-bold text-gray-800 mb-3">快捷操作</h3>
        <div class="bg-white rounded-2xl shadow-sm p-4 grid grid-cols-3 gap-4">
          <div
            v-for="action in quickActions"
            :key="action.label"
            @click="handleAction(action.path)"
            class="flex flex-col items-center cursor-pointer active:opacity-70"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center mb-2" :class="action.bgColor">
              <component :is="action.icon" class="w-6 h-6" :class="action.iconColor" />
            </div>
            <span class="text-xs text-gray-700">{{ action.label }}</span>
          </div>
        </div>
      </div>

      <!-- Today's Tasks -->
      <div class="px-4 mt-6 pb-4">
        <h3 class="text-base font-bold text-gray-800 mb-3">今日任务</h3>
        <div v-if="tasks.length === 0" class="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-400 text-sm">
          暂无进行中的任务
        </div>
        <div v-else class="space-y-3">
          <div
            v-for="task in tasks"
            :key="task.id"
            class="bg-white rounded-2xl shadow-sm p-4 cursor-pointer active:bg-gray-50"
            @click="goToTask(task.id)"
          >
            <div class="flex items-start justify-between mb-2">
              <div class="flex-1">
                <h4 class="font-bold text-gray-800">{{ task.name }}</h4>
                <p class="text-xs text-gray-500 mt-1">{{ task.completedNumbers }}/{{ task.totalNumbers }}</p>
              </div>
              <van-button size="small" type="primary" round>开始</van-button>
            </div>
            <van-progress
              :percentage="getProgress(task)"
              :show-pivot="false"
              stroke-width="6"
              color="#1E40AF"
            />
          </div>
        </div>
      </div>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import request from '@/utils/request'
import { Plus, Phone, Users, FileText, Search, BarChart } from 'lucide-vue-next'

const router = useRouter()
const userStore = useUserStore()

const refreshing = ref(false)
const stats = ref({
  todayCalls: 0,
  connectRate: 0,
  intentionCount: 0,
  totalDuration: 0,
})
const tasks = ref<any[]>([])

const userName = computed(() => userStore.user?.name || '用户')
const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '凌晨好'
  if (hour < 9) return '早上好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

const quickActions = [
  { label: '新建任务', icon: Plus, path: '/tasks/create', bgColor: 'bg-blue-50', iconColor: 'text-blue-600' },
  { label: '导入号码', icon: FileText, path: '/tasks/create', bgColor: 'bg-green-50', iconColor: 'text-green-600' },
  { label: '客户管理', icon: Users, path: '/customers', bgColor: 'bg-purple-50', iconColor: 'text-purple-600' },
  { label: '通话记录', icon: Phone, path: '/calls', bgColor: 'bg-orange-50', iconColor: 'text-orange-600' },
  { label: '号码查询', icon: Search, path: '/customers', bgColor: 'bg-pink-50', iconColor: 'text-pink-600' },
  { label: '数据统计', icon: BarChart, path: '/profile', bgColor: 'bg-indigo-50', iconColor: 'text-indigo-600' },
]

const fetchStats = async () => {
  try {
    const res = await request.get('/statistics/dashboard')
    stats.value = res.data
  } catch (error) {
    console.error(error)
  }
}

const fetchTasks = async () => {
  try {
    const res = await request.get('/tasks', { params: { status: 'running' } })
    tasks.value = res.data.list || []
  } catch (error) {
    console.error(error)
  }
}

const onRefresh = async () => {
  await Promise.all([fetchStats(), fetchTasks()])
  refreshing.value = false
}

const getProgress = (task: any) => {
  if (!task.totalNumbers) return 0
  return Math.round((task.completedNumbers / task.totalNumbers) * 100)
}

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}h${m}m`
  return `${m}m`
}

const handleAction = (path: string) => {
  router.push(path)
}

const goToTask = (taskId: number) => {
  router.push(`/tasks/${taskId}/execute`)
}

onMounted(() => {
  if (!userStore.user) {
    userStore.fetchUser()
  }
  fetchStats()
  fetchTasks()
})
</script>
