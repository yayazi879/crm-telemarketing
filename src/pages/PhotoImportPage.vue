<template>
  <div class="min-h-screen bg-gray-50">
    <van-nav-bar title="拍照导入" left-arrow @click-left="router.back()" fixed placeholder />

    <div class="p-4">
      <!-- 拍照/选择图片区域 -->
      <div v-if="!imageUrl" class="bg-white rounded-xl p-6 shadow-sm">
        <div class="mb-4 text-center">
          <van-icon name="photograph" size="48" color="#1989fa" />
          <h3 class="text-lg font-medium text-gray-800 mt-2">拍照或选择图片</h3>
          <p class="text-sm text-gray-500 mt-1">支持识别名片、文件、截图中的电话号码</p>
        </div>

        <!-- 使用 Vant Uploader 组件 -->
        <van-uploader
          :after-read="onFileRead"
          accept="image/*"
          :max-count="1"
          :preview-image="false"
          :preview-full-image="false"
          class="upload-area"
        >
          <van-button type="primary" block round size="large">
            <van-icon name="photograph" class="mr-2" />
            选择图片
          </van-button>
        </van-uploader>
        
        <p class="text-center text-xs text-gray-400 mt-2">
          点击按钮选择图片，支持拍照或从相册选择
        </p>

        <!-- 使用说明 -->
        <div class="mt-6 bg-blue-50 rounded-xl p-4">
          <h4 class="text-sm font-medium text-blue-900 mb-2">使用说明</h4>
          <ul class="text-xs text-blue-700 space-y-1">
            <li>• 支持名片、文件、截图等包含电话号码的图片</li>
            <li>• 系统会自动识别并提取 11 位手机号码</li>
            <li>• 识别后可手动编辑修正号码</li>
            <li>• 支持选择部分号码导入</li>
          </ul>
        </div>
      </div>

      <!-- 图片预览和识别结果 -->
      <div v-else class="space-y-4">
        <!-- 图片预览 -->
        <div class="bg-white rounded-xl overflow-hidden shadow-sm">
          <img :src="imageUrl" alt="识别图片" class="w-full" />
          <div class="p-3 flex gap-2">
            <van-button size="small" plain type="default" block @click="resetImage">
              重新选择
            </van-button>
            <van-button size="small" type="primary" block @click="startOCR" :loading="ocrLoading">
              {{ ocrLoading ? '识别中...' : '重新识别' }}
            </van-button>
          </div>
        </div>

        <!-- OCR 进度 -->
        <div v-if="ocrLoading" class="bg-white rounded-xl p-4 shadow-sm">
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm text-gray-700">正在识别...</span>
            <span class="text-sm text-blue-500">{{ ocrProgress }}%</span>
          </div>
          <van-progress :percentage="ocrProgress" :show-pivot="false" />
        </div>

        <!-- 识别结果 -->
        <div v-if="recognizedNumbers.length > 0 && !ocrLoading" class="bg-white rounded-xl p-4 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <h4 class="font-medium text-gray-800">识别结果</h4>
            <van-tag type="success">{{ recognizedNumbers.length }} 个号码</van-tag>
          </div>

          <div class="space-y-2 max-h-64 overflow-y-auto">
            <div
              v-for="(num, index) in recognizedNumbers"
              :key="index"
              class="flex items-center gap-2"
            >
              <van-checkbox v-model="selectedNumbers[index]" />
              <van-field
                v-model="recognizedNumbers[index]"
                placeholder="号码"
                class="flex-1"
                :class="{ 'opacity-50': !selectedNumbers[index] }"
              />
            </div>
          </div>

          <div class="mt-4 flex gap-2">
            <van-button size="small" plain @click="selectAll">全选</van-button>
            <van-button size="small" plain @click="deselectAll">取消全选</van-button>
          </div>
        </div>

        <!-- 导入按钮 -->
        <div v-if="recognizedNumbers.length > 0 && !ocrLoading" class="safe-area-bottom">
          <van-button
            type="primary"
            block
            round
            :disabled="selectedCount === 0"
            @click="importNumbers"
            :loading="importing"
          >
            导入 {{ selectedCount }} 个号码
          </van-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { createWorker } from 'tesseract.js'
import request from '@/utils/request'

const router = useRouter()
const route = useRoute()

const imageUrl = ref('')
const recognizedNumbers = ref<string[]>([])
const selectedNumbers = ref<boolean[]>([])
const ocrLoading = ref(false)
const ocrProgress = ref(0)
const importing = ref(false)

const selectedCount = computed(() => selectedNumbers.value.filter(Boolean).length)

// Vant Uploader 的 after-read 回调
const onFileRead = (file: any) => {
  const fileItem = Array.isArray(file) ? file[0] : file
  const rawFile = fileItem.file
  if (!rawFile) return

  const reader = new FileReader()
  reader.onload = (e) => {
    imageUrl.value = e.target?.result as string
    startOCR()
  }
  reader.readAsDataURL(rawFile)
}

// 开始 OCR 识别
const startOCR = async () => {
  if (!imageUrl.value) return

  ocrLoading.value = true
  ocrProgress.value = 0
  recognizedNumbers.value = []
  selectedNumbers.value = []

  try {
    const worker = await createWorker('chi_sim+eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          ocrProgress.value = Math.round(m.progress * 100)
        }
      },
    })

    const { data } = await worker.recognize(imageUrl.value)
    await worker.terminate()

    // 提取电话号码
    const phones = extractPhoneNumbers(data.text)
    recognizedNumbers.value = phones
    selectedNumbers.value = new Array(phones.length).fill(true)

    if (phones.length === 0) {
      showToast('未识别到电话号码，请尝试更清晰的图片')
    } else {
      showToast({ message: `识别到 ${phones.length} 个号码`, type: 'success' })
    }
  } catch (error) {
    console.error('OCR error:', error)
    showToast('识别失败，请重试')
  } finally {
    ocrLoading.value = false
  }
}

// 从文本中提取电话号码
const extractPhoneNumbers = (text: string): string[] => {
  // 匹配中国大陆手机号（1开头，第二位3-9，共11位）
  const phoneRegex = /1[3-9]\d{9}/g
  const matches = text.match(phoneRegex) || []

  // 去重
  const unique = [...new Set(matches)]
  return unique
}

// 重置图片
const resetImage = () => {
  imageUrl.value = ''
  recognizedNumbers.value = []
  selectedNumbers.value = []
}

// 全选
const selectAll = () => {
  selectedNumbers.value = new Array(recognizedNumbers.value.length).fill(true)
}

// 取消全选
const deselectAll = () => {
  selectedNumbers.value = new Array(recognizedNumbers.value.length).fill(false)
}

// 导入号码
const importNumbers = async () => {
  const numbers = recognizedNumbers.value.filter((_, index) => selectedNumbers.value[index])

  if (numbers.length === 0) {
    showToast('请选择要导入的号码')
    return
  }

  importing.value = true

  try {
    // 检查是否有任务ID参数
    const taskId = route.query.taskId as string

    if (taskId) {
      // 导入到现有任务
      await request.post(`/tasks/${taskId}/numbers`, { numbers })
      showToast({ message: `成功导入 ${numbers.length} 个号码`, type: 'success' })
      router.back()
    } else {
      // 创建新任务
      const result = await showConfirmDialog({
        title: '创建新任务',
        message: `是否创建新任务并导入 ${numbers.length} 个号码？`,
      })

      if (result === 'confirm') {
        const taskName = `拍照导入任务_${new Date().toLocaleString('zh-CN')}`
        const taskRes = await request.post('/tasks', {
          name: taskName,
          description: '通过拍照识别导入的号码',
          strategy: JSON.stringify({ maxRetry: 3, retryInterval: 5 }),
        })

        const newTaskId = taskRes.data.id
        await request.post(`/tasks/${newTaskId}/numbers`, { numbers })

        showToast({ message: `任务创建成功，已导入 ${numbers.length} 个号码`, type: 'success' })
        router.push('/tasks')
      }
    }
  } catch (error) {
    console.error('Import error:', error)
    showToast('导入失败，请重试')
  } finally {
    importing.value = false
  }
}
</script>

<style scoped>
:deep(.van-progress) {
  border-radius: 4px;
}

.upload-area {
  width: 100%;
}

.upload-area :deep(.van-uploader__upload) {
  width: 100%;
  margin: 0;
}

.upload-area :deep(.van-uploader__preview) {
  display: none;
}

.upload-area :deep(.van-uploader__upload-text) {
  display: none;
}

.upload-area :deep(.van-uploader__upload-icon) {
  display: none;
}
</style>
