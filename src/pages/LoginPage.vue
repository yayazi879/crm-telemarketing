<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex flex-col">
    <!-- Logo Area -->
    <div class="flex-1 flex flex-col items-center justify-center px-8">
      <div class="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mb-6 shadow-2xl">
        <span class="text-4xl font-bold text-blue-600">电</span>
      </div>
      <h1 class="text-3xl font-bold text-white mb-2">电销CRM</h1>
      <p class="text-blue-100 text-sm">智能外呼管理系统</p>
    </div>

    <!-- Login Form -->
    <div class="bg-white rounded-t-3xl px-8 pt-8 pb-12 safe-area-bottom">
      <van-cell-group inset>
        <van-field
          v-model="username"
          label="账号"
          placeholder="请输入用户名"
          clearable
        />
        <van-field
          v-model="password"
          type="password"
          label="密码"
          placeholder="请输入密码"
          clearable
        />
      </van-cell-group>

      <div class="mx-4 mt-6">
        <van-button
          round
          block
          type="primary"
          :loading="loading"
          loading-text="登录中..."
          @click="handleLogin"
        >
          登录
        </van-button>
      </div>

      <div class="mt-6 text-center text-xs text-gray-400">
        <p>演示账号: admin / admin123</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

const username = ref('admin')
const password = ref('admin123')
const loading = ref(false)

const handleLogin = async () => {
  if (!username.value || !password.value) {
    showToast('请输入账号和密码')
    return
  }
  
  loading.value = true
  try {
    await userStore.login(username.value, password.value)
    showToast({ message: '登录成功', type: 'success' })
    router.push('/')
  } catch (error) {
    console.error(error)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
:deep(.van-cell-group--inset) {
  margin: 0;
}
</style>
