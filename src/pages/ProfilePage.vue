<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Profile Header -->
    <div class="bg-gradient-to-br from-blue-600 to-blue-700 px-4 pt-8 pb-6">
      <div class="flex items-center gap-4 mb-4">
        <div class="w-16 h-16 bg-white rounded-full flex items-center justify-center">
          <span class="text-2xl font-bold text-blue-600">{{ avatarText }}</span>
        </div>
        <div class="flex-1">
          <h2 class="text-xl font-bold text-white">{{ user?.name || '用户' }}</h2>
          <van-tag type="primary" size="medium" class="mt-1">
            {{ user?.role === 'admin' ? '管理员' : '销售员' }}
          </van-tag>
        </div>
      </div>

      <!-- Stats Card -->
      <div class="bg-white rounded-2xl p-4 grid grid-cols-3 gap-4">
        <div class="text-center">
          <div class="text-2xl font-bold text-blue-600">{{ weekStats.calls }}</div>
          <div class="text-xs text-gray-500 mt-1">本周拨打</div>
        </div>
        <div class="text-center">
          <div class="text-2xl font-bold text-green-600">{{ weekStats.connected }}</div>
          <div class="text-xs text-gray-500 mt-1">接通</div>
        </div>
        <div class="text-center">
          <div class="text-2xl font-bold text-orange-600">{{ weekStats.intention }}</div>
          <div class="text-xs text-gray-500 mt-1">意向</div>
        </div>
      </div>
    </div>

    <!-- Function List -->
    <div class="px-4 mt-4 space-y-4">
      <van-cell-group inset>
        <van-cell title="个人统计" is-link icon="chart-trending-o" @click="showToast('功能开发中')" />
        <van-cell title="号码标记查询" is-link icon="search" @click="showToast('功能开发中')" />
        <van-cell v-if="user?.role === 'admin'" title="团队管理" is-link icon="friends-o" @click="showToast('功能开发中')" />
        <van-cell title="系统设置" is-link icon="setting-o" @click="showToast('功能开发中')" />
        <van-cell title="关于我们" is-link icon="info-o" @click="showToast('功能开发中')" />
      </van-cell-group>

      <van-cell-group inset>
        <van-cell title="退出登录" is-link icon="revoke" @click="handleLogout" />
      </van-cell-group>
    </div>

    <div class="text-center text-xs text-gray-400 mt-8 pb-4">
      <p>电销CRM v1.0.0</p>
      <p class="mt-1">智能外呼管理系统</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { useUserStore } from '@/stores/user'
import request from '@/utils/request'

const router = useRouter()
const userStore = useUserStore()

const weekStats = ref({
  calls: 0,
  connected: 0,
  intention: 0,
})

const user = computed(() => userStore.user)
const avatarText = computed(() => user.value?.name?.charAt(0) || '用')

const fetchWeekStats = async () => {
  try {
    const res = await request.get('/statistics/week')
    weekStats.value = res.data
  } catch (error) {
    console.error(error)
  }
}

const handleLogout = async () => {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '确定要退出登录吗？',
    })
    userStore.logout()
    router.push('/login')
  } catch (error) {
    console.error(error)
  }
}

onMounted(() => {
  if (!userStore.user) {
    userStore.fetchUser()
  }
  fetchWeekStats()
})
</script>

<style scoped>
:deep(.van-cell-group--inset) {
  margin: 0;
}
</style>
