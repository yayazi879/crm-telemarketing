<template>
  <div class="min-h-screen bg-gray-50">
    <van-nav-bar title="通话详情" left-arrow @click-left="router.back()" fixed placeholder />

    <!-- Call Info Card -->
    <div class="bg-white mx-4 mt-4 rounded-2xl shadow-sm p-4">
      <div class="flex items-center gap-3 mb-4">
        <div
          class="w-14 h-14 rounded-full flex items-center justify-center"
          :class="getStatusBg(callRecord.status)"
        >
          <Phone class="w-7 h-7 text-white" v-if="callRecord.status === 'connected'" />
          <PhoneOff class="w-7 h-7 text-white" v-else />
        </div>
        <div class="flex-1">
          <h2 class="text-xl font-bold text-gray-800">{{ callRecord.phoneNumber }}</h2>
          <p class="text-sm text-gray-500">{{ formatStatus(callRecord.status) }}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p class="text-gray-500 mb-1">通话时长</p>
          <p class="font-medium text-gray-800">{{ formatDuration(callRecord.duration) }}</p>
        </div>
        <div>
          <p class="text-gray-500 mb-1">通话时间</p>
          <p class="font-medium text-gray-800">{{ callRecord.callTime }}</p>
        </div>
      </div>
    </div>

    <!-- Audio Player Placeholder -->
    <div class="bg-white mx-4 mt-4 rounded-2xl shadow-sm p-4">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center">
          <Play class="w-6 h-6 text-blue-600" />
        </div>
        <div class="flex-1">
          <p class="font-medium text-gray-800">通话录音</p>
          <p class="text-xs text-gray-500">点击播放录音</p>
        </div>
        <van-icon name="play-circle-o" size="24" color="#1E40AF" />
      </div>
    </div>

    <!-- Note Section -->
    <div class="bg-white mx-4 mt-4 rounded-2xl shadow-sm p-4">
      <h3 class="font-bold text-gray-800 mb-3">通话备注</h3>
      <van-field
        v-model="note"
        type="textarea"
        rows="4"
        placeholder="请输入通话备注"
        autosize
      />
      <van-button type="primary" block round class="mt-3" @click="saveNote">保存备注</van-button>
    </div>

    <!-- Related Customer -->
    <div v-if="customer" class="bg-white mx-4 mt-4 mb-4 rounded-2xl shadow-sm p-4">
      <h3 class="font-bold text-gray-800 mb-3">关联客户</h3>
      <div class="flex items-center justify-between cursor-pointer" @click="goToCustomer">
        <div>
          <p class="font-medium text-gray-800">{{ customer.name }}</p>
          <p class="text-sm text-gray-500">{{ customer.company }}</p>
        </div>
        <van-icon name="arrow" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import { Phone, PhoneOff, Play } from 'lucide-vue-next'
import request from '@/utils/request'
import type { CallRecord, Customer } from '@/types'

const route = useRoute()
const router = useRouter()
const callId = Number(route.params.id)

const callRecord = ref<CallRecord>({} as CallRecord)
const customer = ref<Customer | null>(null)
const note = ref('')

const fetchCallRecord = async () => {
  try {
    const res = await request.get(`/calls/${callId}`)
    callRecord.value = res.data
    note.value = res.data.note || ''

    if (res.data.customerId) {
      const customerRes = await request.get(`/customers/${res.data.customerId}`)
      customer.value = customerRes.data
    }
  } catch (error) {
    console.error(error)
  }
}

const saveNote = async () => {
  try {
    await request.put(`/calls/${callId}`, { note: note.value })
    showToast({ message: '备注已保存', type: 'success' })
  } catch (error) {
    console.error(error)
  }
}

const goToCustomer = () => {
  if (customer.value) {
    router.push(`/customers/${customer.value.id}`)
  }
}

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

onMounted(() => {
  fetchCallRecord()
})
</script>
