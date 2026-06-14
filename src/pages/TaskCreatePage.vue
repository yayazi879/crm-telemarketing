<template>
  <div class="min-h-screen bg-gray-50">
    <van-nav-bar title="新建任务" left-arrow @click-left="router.back()" fixed placeholder />

    <van-form @submit="onSubmit" class="mt-4">
      <van-cell-group inset title="基本信息">
        <van-field
          v-model="form.name"
          label="任务名称"
          placeholder="请输入任务名称"
          :rules="[{ required: true, message: '请输入任务名称' }]"
        />
        <van-field
          v-model="form.description"
          type="textarea"
          label="任务描述"
          placeholder="请输入任务描述"
          rows="3"
          autosize
        />
      </van-cell-group>

      <van-cell-group inset title="号码导入" class="mt-4">
        <van-field
          v-model="form.numbers"
          type="textarea"
          label="号码列表"
          placeholder="每行一个号码"
          rows="6"
          autosize
          :rules="[{ required: true, message: '请输入号码' }]"
        />
        <div class="px-4 py-2 text-xs text-gray-400">
          已输入 {{ numberCount }} 个号码
        </div>
        <div class="px-4 pb-3">
          <van-button
            plain
            type="primary"
            size="small"
            icon="photograph"
            @click="router.push('/tasks/photo-import')"
          >
            拍照识别导入
          </van-button>
        </div>
      </van-cell-group>

      <van-cell-group inset title="外呼策略" class="mt-4">
        <van-field label="最大重试次数" :border="false">
          <template #input>
            <van-stepper v-model="form.maxRetry" :min="0" :max="5" />
          </template>
        </van-field>
        <van-field label="重试间隔(分钟)" :border="false">
          <template #input>
            <van-stepper v-model="form.retryInterval" :min="1" :max="60" />
          </template>
        </van-field>
      </van-cell-group>

      <div class="px-4 mt-6 mb-8 safe-area-bottom">
        <van-button
          round
          block
          type="primary"
          native-type="submit"
          :loading="submitting"
          loading-text="创建中..."
        >
          创建任务
        </van-button>
      </div>
    </van-form>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import request from '@/utils/request'

const router = useRouter()
const submitting = ref(false)

const form = ref({
  name: '',
  description: '',
  numbers: '',
  maxRetry: 3,
  retryInterval: 5,
})

const numberCount = computed(() => {
  return form.value.numbers.split('\n').filter((n: string) => n.trim()).length
})

const onSubmit = async () => {
  submitting.value = true
  try {
    const taskRes = await request.post('/tasks', {
      name: form.value.name,
      description: form.value.description,
      strategy: JSON.stringify({
        maxRetry: form.value.maxRetry,
        retryInterval: form.value.retryInterval,
      }),
    })

    const taskId = taskRes.data.id
    const numbers = form.value.numbers
      .split('\n')
      .map((n: string) => n.trim())
      .filter((n: string) => n)

    await request.post(`/tasks/${taskId}/numbers`, { numbers })

    showToast({ message: '任务创建成功', type: 'success' })
    router.push('/tasks')
  } catch (error) {
    console.error(error)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
:deep(.van-cell-group__title) {
  padding-bottom: 4px;
}
</style>
