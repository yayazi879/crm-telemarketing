<template>
  <div class="min-h-screen bg-gray-900 flex flex-col">
    <!-- Top Status Bar -->
    <div class="bg-gray-800 px-4 py-3 flex items-center justify-between text-white">
      <div class="flex items-center gap-2">
        <van-icon name="arrow-left" size="20" @click="router.back()" />
        <span class="text-sm font-medium">{{ taskName }}</span>
      </div>
      <div class="flex items-center gap-3">
        <van-switch v-model="autoMode" size="20px" active-text="自动" inactive-text="手动" />
        <span class="text-sm text-blue-300">{{ currentIndex }}/{{ totalNumbers }}</span>
      </div>
    </div>

    <!-- Statistics Panel -->
    <div class="bg-gray-800 px-4 py-3 grid grid-cols-3 gap-2 text-center">
      <div>
        <div class="text-2xl font-bold text-green-400">{{ stats.called }}</div>
        <div class="text-xs text-gray-400">已拨打</div>
      </div>
      <div>
        <div class="text-2xl font-bold text-blue-400">{{ stats.remaining }}</div>
        <div class="text-xs text-gray-400">剩余</div>
      </div>
      <div>
        <div class="text-2xl font-bold text-yellow-400">{{ stats.connected }}</div>
        <div class="text-xs text-gray-400">接通数</div>
      </div>
    </div>

    <!-- Progress Bar -->
    <van-progress
      :percentage="progress"
      :show-pivot="false"
      stroke-width="3"
      color="#3B82F6"
      track-color="#374151"
    />

    <!-- Center Content -->
    <div class="flex-1 flex flex-col items-center justify-center px-4">
      <!-- Phone Number -->
      <div class="text-center mb-8">
        <a :href="`tel:${currentNumber}`" class="text-4xl font-bold text-white tracking-wider mb-2 block" @click="startCall">
          {{ currentNumber || '---' }}
        </a>
        <div v-if="customerName" class="text-lg text-gray-300">{{ customerName }}</div>
        <div v-if="companyName" class="text-sm text-gray-500 mt-1">{{ companyName }}</div>
      </div>

      <!-- Call Status -->
      <div class="flex flex-col items-center mb-8">
        <div
          class="w-20 h-20 rounded-full flex items-center justify-center mb-3"
          :class="statusBgClass"
        >
          <Phone class="w-8 h-8 text-white" v-if="callStatus === 'dialing'" />
          <Phone class="w-8 h-8 text-white animate-pulse" v-else-if="callStatus === 'connected'" />
          <PhoneOff class="w-8 h-8 text-white" v-else />
        </div>
        <div class="text-white text-lg font-medium">{{ statusText }}</div>
        <div v-if="callStatus === 'connected'" class="text-green-400 text-2xl font-mono mt-2">
          {{ formatTimer(timerSeconds) }}
        </div>
      </div>
    </div>

    <!-- Bottom Action Area -->
    <div class="bg-gray-800 px-4 pt-4 pb-6 safe-area-bottom">
      <!-- Intention Level Buttons -->
      <div class="grid grid-cols-4 gap-2 mb-4">
        <button
          v-for="level in levels"
          :key="level.value"
          class="h-12 rounded-xl text-white text-sm font-bold active:opacity-80"
          :class="level.bgClass"
          :disabled="callStatus !== 'connected'"
          @click="markLevel(level.value)"
        >
          {{ level.label }}
        </button>
      </div>

      <!-- Action Buttons -->
      <div class="grid grid-cols-3 gap-3">
        <button
          class="h-12 rounded-xl bg-gray-700 text-white text-sm flex items-center justify-center gap-1 active:opacity-80"
          @click="showNotePopup = true"
        >
          <FileText class="w-4 h-4" />
          备注
        </button>
        <button
          class="h-12 rounded-xl bg-gray-700 text-white text-sm flex items-center justify-center gap-1 active:opacity-80"
          :disabled="callStatus === 'finished'"
          @click="skipNumber"
        >
          <SkipForward class="w-4 h-4" />
          跳过
        </button>
        <button
          class="h-12 rounded-xl bg-red-600 text-white text-sm flex items-center justify-center gap-1 active:opacity-80"
          :disabled="callStatus === 'finished'"
          @click="hangUp"
        >
          <PhoneOff class="w-4 h-4" />
          挂断
        </button>
      </div>
    </div>

    <!-- Note Popup -->
    <van-popup v-model:show="showNotePopup" position="bottom" round :style="{ minHeight: '40vh' }">
      <div class="p-4">
        <h3 class="text-lg font-bold mb-4">通话备注</h3>
        <van-field
          v-model="noteContent"
          type="textarea"
          rows="4"
          placeholder="请输入备注内容"
          autosize
        />
        <van-button type="primary" block round class="mt-4" @click="saveNote">保存</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { Phone, PhoneOff, FileText, SkipForward } from 'lucide-vue-next'
import request from '@/utils/request'

const route = useRoute()
const router = useRouter()
const taskId = Number(route.params.id)

const taskName = ref('')
const currentNumber = ref('')
const currentNumberId = ref(0) // 保存当前号码的ID
const customerName = ref('')
const companyName = ref('')
const currentIndex = ref(0)
const totalNumbers = ref(0)
const callStatus = ref<'dialing' | 'connected' | 'finished'>('dialing')
const timerSeconds = ref(0)
const showNotePopup = ref(false)
const noteContent = ref('')
const selectedLevel = ref('')

// 自动轮拨模式
const autoMode = ref(true)

// 统计数据
const stats = ref({
  called: 0,      // 已拨打数量
  remaining: 0,   // 剩余数量
  connected: 0,   // 接通数
})

let timer: ReturnType<typeof setInterval> | null = null

const levels = [
  { label: 'A 高意向', value: 'A', bgClass: 'bg-green-600' },
  { label: 'B 中意向', value: 'B', bgClass: 'bg-blue-600' },
  { label: 'C 低意向', value: 'C', bgClass: 'bg-orange-500' },
  { label: 'D 无效', value: 'D', bgClass: 'bg-red-600' },
]

const progress = computed(() => {
  if (!totalNumbers.value) return 0
  return Math.round((currentIndex.value / totalNumbers.value) * 100)
})

const statusText = computed(() => {
  const map = { dialing: '拨号中...', connected: '通话中', finished: '已结束' }
  return map[callStatus.value]
})

const statusBgClass = computed(() => {
  const map = {
    dialing: 'bg-yellow-500',
    connected: 'bg-green-500',
    finished: 'bg-gray-600',
  }
  return map[callStatus.value]
})

const formatTimer = (seconds: number) => {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

const startTimer = () => {
  timerSeconds.value = 0
  timer = setInterval(() => {
    timerSeconds.value++
  }, 1000)
}

const stopTimer = () => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

const updateStats = (data: any) => {
  stats.value.called = data.called || 0
  stats.value.remaining = data.remaining || 0
  stats.value.connected = data.connected || 0
}

const startCall = () => {
  // 点击号码时开始计时
  if (callStatus.value === 'dialing') {
    callStatus.value = 'connected'
    startTimer()
  }
}

const fetchCurrentNumber = async () => {
  try {
    const res = await request.get(`/tasks/${taskId}/current`)
    const data = res.data
    
    // 如果没有更多号码，显示完成提示
    if (!data.phoneNumber) {
      showToast({ message: '所有号码已拨打完毕', type: 'success' })
      setTimeout(() => {
        router.back()
      }, 2000)
      return
    }
    
    currentNumberId.value = data.numberId || 0
    currentNumber.value = data.phoneNumber || ''
    customerName.value = data.customerName || ''
    companyName.value = data.companyName || ''
    currentIndex.value = data.currentIndex || 0
    totalNumbers.value = data.totalNumbers || 0
    taskName.value = data.taskName || '任务执行'
    
    // 更新统计数据
    updateStats(data.stats || {
      called: currentIndex.value,
      remaining: totalNumbers.value - currentIndex.value,
      connected: data.connectedCount || 0,
    })
    
    callStatus.value = 'dialing'
    noteContent.value = ''
    selectedLevel.value = ''

    // Simulate dialing
    setTimeout(() => {
      callStatus.value = 'connected'
      startTimer()
    }, 2000)
  } catch (error) {
    console.error(error)
    showToast('获取号码失败')
  }
}

const submitResult = async (level: string) => {
  stopTimer()
  callStatus.value = 'finished'
  try {
    await request.post(`/tasks/${taskId}/result`, {
      numberId: currentNumberId.value,
      phoneNumber: currentNumber.value,
      status: 'connected',
      duration: timerSeconds.value,
      level,
      note: noteContent.value,
    })
  } catch (error) {
    console.error(error)
  }
}

const markLevel = async (level: string) => {
  selectedLevel.value = level
  await submitResult(level)
  
  // 自动轮拨模式：自动获取下一个号码
  if (autoMode.value) {
    setTimeout(() => {
      fetchCurrentNumber()
    }, 500)
  }
}

const skipNumber = async () => {
  stopTimer()
  callStatus.value = 'finished'
  try {
    await request.post(`/tasks/${taskId}/result`, {
      numberId: currentNumberId.value,
      phoneNumber: currentNumber.value,
      status: 'failed',
      duration: 0,
      level: '',
      note: '',
    })
  } catch (error) {
    console.error(error)
  }
  
  // 自动轮拨模式：自动获取下一个号码
  if (autoMode.value) {
    setTimeout(() => {
      fetchCurrentNumber()
    }, 500)
  }
}

const hangUp = async () => {
  await submitResult(selectedLevel.value || 'C')
  
  // 自动轮拨模式：自动获取下一个号码
  if (autoMode.value) {
    setTimeout(() => {
      fetchCurrentNumber()
    }, 500)
  }
}

const saveNote = () => {
  showNotePopup.value = false
  showToast({ message: '备注已保存', type: 'success' })
}

onMounted(() => {
  fetchCurrentNumber()
})

onUnmounted(() => {
  stopTimer()
})
</script>
