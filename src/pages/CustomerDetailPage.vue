<template>
  <div class="min-h-screen bg-gray-50">
    <van-nav-bar
      title="客户详情"
      left-arrow
      @click-left="router.back()"
      fixed
      placeholder
    >
      <template #right>
        <van-icon name="edit" size="20" @click="showEditPopup = true" />
      </template>
    </van-nav-bar>

    <!-- Customer Info Card -->
    <div class="bg-white mx-4 mt-4 rounded-2xl shadow-sm p-4">
      <div class="flex items-start justify-between">
        <div class="flex-1">
          <div class="flex items-center gap-2 mb-2">
            <h2 class="text-xl font-bold text-gray-800">{{ customer.name }}</h2>
            <van-tag v-if="customer.level" :color="getLevelColor(customer.level)" size="large">
              {{ customer.level }}级
            </van-tag>
          </div>
          <div class="flex items-center gap-2 mb-1">
            <span class="text-gray-600">{{ maskPhone(customer.phone) }}</span>
            <van-icon name="phone-o" color="#1E40AF" @click="callPhone" />
          </div>
          <p class="text-sm text-gray-500">{{ customer.company }}</p>
        </div>
      </div>
    </div>

    <!-- Tabs -->
    <van-tabs v-model:active="activeTab" class="mt-4">
      <van-tab title="跟进记录">
        <div class="px-4 py-3">
          <van-button type="primary" size="small" round plain @click="showFollowPopup = true" class="mb-3">
            + 添加跟进
          </van-button>
          <div v-if="followUps.length === 0" class="text-center text-gray-400 text-sm py-8">
            暂无跟进记录
          </div>
          <div v-else class="space-y-3">
            <div
              v-for="item in followUps"
              :key="item.id"
              class="flex gap-3"
            >
              <div class="flex flex-col items-center">
                <div class="w-3 h-3 rounded-full mt-1.5" :style="{ backgroundColor: getLevelColor(item.level) }"></div>
                <div class="w-0.5 flex-1 bg-gray-200 mt-1"></div>
              </div>
              <div class="bg-white rounded-xl p-3 shadow-sm flex-1 mb-2">
                <p class="text-gray-800 text-sm">{{ item.content }}</p>
                <div class="flex items-center justify-between mt-2">
                  <van-tag v-if="item.level" :color="getLevelColor(item.level)">
                    {{ item.level }}级
                  </van-tag>
                  <span class="text-xs text-gray-400">{{ item.createdAt }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </van-tab>

      <van-tab title="通话历史">
        <div class="px-4 py-3">
          <div v-if="callRecords.length === 0" class="text-center text-gray-400 text-sm py-8">
            暂无通话记录
          </div>
          <div v-else class="space-y-2">
            <div
              v-for="record in callRecords"
              :key="record.id"
              class="bg-white rounded-xl p-3 shadow-sm cursor-pointer active:bg-gray-50"
              @click="goToCallDetail(record.id)"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <van-icon :name="record.status === 'connected' ? 'phone-o' : 'phone-circle-o'" :color="record.status === 'connected' ? '#10B981' : '#EF4444'" />
                  <div>
                    <p class="text-sm text-gray-800">{{ formatStatus(record.status) }}</p>
                    <p class="text-xs text-gray-400">{{ record.callTime }}</p>
                  </div>
                </div>
                <span class="text-sm text-gray-600">{{ formatDuration(record.duration) }}</span>
              </div>
            </div>
          </div>
        </div>
      </van-tab>

      <van-tab title="基本信息">
        <div class="px-4 py-3">
          <van-cell-group inset>
            <van-cell title="姓名" :value="customer.name" />
            <van-cell title="电话" :value="customer.phone" />
            <van-cell title="公司" :value="customer.company" />
            <van-cell title="标签" :value="customer.tags || '无'" />
            <van-cell title="创建时间" :value="customer.createdAt" />
          </van-cell-group>
        </div>
      </van-tab>
    </van-tabs>

    <!-- Follow-up Popup -->
    <van-popup v-model:show="showFollowPopup" position="bottom" round :style="{ minHeight: '50vh' }">
      <div class="p-4">
        <h3 class="text-lg font-bold mb-4">添加跟进记录</h3>
        <van-field
          v-model="followForm.content"
          type="textarea"
          rows="4"
          placeholder="请输入跟进内容"
          autosize
        />
        <van-field label="客户等级" :border="false">
          <template #input>
            <van-radio-group v-model="followForm.level" direction="horizontal">
              <van-radio name="A">A</van-radio>
              <van-radio name="B">B</van-radio>
              <van-radio name="C">C</van-radio>
              <van-radio name="D">D</van-radio>
            </van-radio-group>
          </template>
        </van-field>
        <van-button type="primary" block round class="mt-4" @click="submitFollow">保存</van-button>
      </div>
    </van-popup>

    <!-- Edit Popup -->
    <van-popup v-model:show="showEditPopup" position="bottom" round :style="{ minHeight: '60vh' }">
      <div class="p-4">
        <h3 class="text-lg font-bold mb-4">编辑客户信息</h3>
        <van-field v-model="editForm.name" label="姓名" placeholder="请输入姓名" />
        <van-field v-model="editForm.phone" label="电话" placeholder="请输入电话" />
        <van-field v-model="editForm.company" label="公司" placeholder="请输入公司" />
        <van-field v-model="editForm.tags" label="标签" placeholder="请输入标签" />
        <van-button type="primary" block round class="mt-4" @click="submitEdit">保存</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import request from '@/utils/request'
import type { Customer, FollowUp, CallRecord } from '@/types'

const route = useRoute()
const router = useRouter()
const customerId = Number(route.params.id)

const activeTab = ref(0)
const customer = ref<Customer>({} as Customer)
const followUps = ref<FollowUp[]>([])
const callRecords = ref<CallRecord[]>([])

const showFollowPopup = ref(false)
const showEditPopup = ref(false)
const followForm = ref({ content: '', level: 'B' })
const editForm = ref({ name: '', phone: '', company: '', tags: '' })

const fetchCustomer = async () => {
  try {
    const res = await request.get(`/customers/${customerId}`)
    customer.value = res.data
    editForm.value = {
      name: res.data.name,
      phone: res.data.phone,
      company: res.data.company,
      tags: res.data.tags,
    }
  } catch (error) {
    console.error(error)
  }
}

const fetchFollowUps = async () => {
  try {
    const res = await request.get(`/customers/${customerId}/follow-ups`)
    followUps.value = res.data.list || []
  } catch (error) {
    console.error(error)
  }
}

const fetchCallRecords = async () => {
  try {
    const res = await request.get(`/customers/${customerId}/calls`)
    callRecords.value = res.data.list || []
  } catch (error) {
    console.error(error)
  }
}

const submitFollow = async () => {
  try {
    await request.post(`/customers/${customerId}/follow-ups`, followForm.value)
    showToast({ message: '跟进记录已保存', type: 'success' })
    showFollowPopup.value = false
    followForm.value = { content: '', level: 'B' }
    fetchFollowUps()
  } catch (error) {
    console.error(error)
  }
}

const submitEdit = async () => {
  try {
    await request.put(`/customers/${customerId}`, editForm.value)
    showToast({ message: '客户信息已更新', type: 'success' })
    showEditPopup.value = false
    fetchCustomer()
  } catch (error) {
    console.error(error)
  }
}

const callPhone = () => {
  showToast('拨号功能开发中')
}

const goToCallDetail = (callId: number) => {
  router.push(`/calls/${callId}`)
}

const getLevelColor = (level: string) => {
  const map: any = { A: '#10B981', B: '#3B82F6', C: '#F59E0B', D: '#EF4444' }
  return map[level] || '#9CA3AF'
}

const maskPhone = (phone: string) => {
  if (!phone || phone.length < 7) return phone
  return phone.slice(0, 3) + '****' + phone.slice(-4)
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
  fetchCustomer()
  fetchFollowUps()
  fetchCallRecords()
})
</script>
