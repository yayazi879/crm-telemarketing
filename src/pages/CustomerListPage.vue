<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Search Bar -->
    <van-search
      v-model="searchText"
      placeholder="搜索客户名称/电话"
      shape="round"
      background="#fff"
      @search="onSearch"
    >
      <template #action>
        <van-icon name="filter-o" size="20" @click="showFilter = true" />
      </template>
    </van-search>

    <!-- Customer List -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="onLoad"
      >
        <div class="px-4 py-3 space-y-3">
          <div
            v-for="customer in customers"
            :key="customer.id"
            class="bg-white rounded-2xl shadow-sm p-4 cursor-pointer active:bg-gray-50"
            @click="goToDetail(customer.id)"
          >
            <div class="flex items-start justify-between mb-2">
              <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <h4 class="font-bold text-gray-800">{{ customer.name }}</h4>
                  <van-tag
                    v-if="customer.level"
                    :color="getLevelColor(customer.level)"
                    size="medium"
                  >
                    {{ customer.level }}级
                  </van-tag>
                </div>
                <p class="text-sm text-gray-600">{{ maskPhone(customer.phone) }}</p>
                <p class="text-xs text-gray-400 mt-1">{{ customer.company }}</p>
              </div>
              <div class="text-right">
                <p class="text-xs text-gray-400">最后跟进</p>
                <p class="text-xs text-gray-500">{{ formatTime(customer.lastFollowTime) }}</p>
              </div>
            </div>
          </div>
        </div>
      </van-list>
    </van-pull-refresh>

    <!-- Filter Popup -->
    <van-popup v-model:show="showFilter" position="right" :style="{ width: '70%', height: '100%' }">
      <div class="p-4">
        <h3 class="text-lg font-bold mb-4">筛选条件</h3>
        <van-cell title="客户等级" :value="filterLevel || '全部'" is-link @click="showLevelPicker = true" />
        <van-button type="primary" block round class="mt-6" @click="applyFilter">确定</van-button>
      </div>
    </van-popup>

    <!-- Level Picker -->
    <van-popup v-model:show="showLevelPicker" position="bottom" round>
      <van-picker
        :columns="levelColumns"
        @confirm="onLevelConfirm"
        @cancel="showLevelPicker = false"
      />
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import request from '@/utils/request'
import type { Customer } from '@/types'

const router = useRouter()

const searchText = ref('')
const customers = ref<Customer[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const page = ref(1)
const pageSize = 20

const showFilter = ref(false)
const showLevelPicker = ref(false)
const filterLevel = ref('')

const levelColumns = [
  { text: 'A', value: 'A' },
  { text: 'B', value: 'B' },
  { text: 'C', value: 'C' },
  { text: 'D', value: 'D' },
]

const fetchCustomers = async () => {
  loading.value = true
  try {
    const params: any = { page: page.value, pageSize }
    if (searchText.value) params.keyword = searchText.value
    if (filterLevel.value) params.level = filterLevel.value
    const res = await request.get('/customers', { params })
    const list = res.data.list || []
    if (page.value === 1) {
      customers.value = list
    } else {
      customers.value.push(...list)
    }
    finished.value = customers.value.length >= res.data.total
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
  fetchCustomers()
  page.value++
}

const onRefresh = () => {
  finished.value = false
  page.value = 1
  refreshing.value = true
  fetchCustomers()
}

const onSearch = () => {
  page.value = 1
  customers.value = []
  finished.value = false
  fetchCustomers()
}

const onLevelConfirm = ({ selectedOptions }: any) => {
  filterLevel.value = selectedOptions[0]?.text || ''
  showLevelPicker.value = false
}

const applyFilter = () => {
  showFilter.value = false
  page.value = 1
  customers.value = []
  finished.value = false
  fetchCustomers()
}

const getLevelColor = (level: string) => {
  const map: any = { A: '#10B981', B: '#3B82F6', C: '#F59E0B', D: '#EF4444' }
  return map[level] || '#9CA3AF'
}

const maskPhone = (phone: string) => {
  if (!phone || phone.length < 7) return phone
  return phone.slice(0, 3) + '****' + phone.slice(-4)
}

const formatTime = (time: string) => {
  if (!time) return '无'
  const d = new Date(time)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  if (days === 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days}天前`
  return time.slice(0, 10)
}

const goToDetail = (id: number) => {
  router.push(`/customers/${id}`)
}
</script>
