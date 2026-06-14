<template>
  <div class="h-full flex flex-col">
    <div class="flex-1 overflow-auto pb-[50px] safe-area-bottom">
      <router-view />
    </div>
    <van-tabbar v-model="active" route class="safe-area-bottom">
      <van-tabbar-item to="/" icon="home-o">工作台</van-tabbar-item>
      <van-tabbar-item to="/tasks" icon="todo-list-o">任务</van-tabbar-item>
      <van-tabbar-item to="/customers" icon="friends-o">客户</van-tabbar-item>
      <van-tabbar-item to="/calls" icon="phone-o">通话</van-tabbar-item>
      <van-tabbar-item to="/profile" icon="user-o">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const active = ref(0)
</script>

<style scoped>
:deep(.van-tabbar) {
  background: white;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.05);
}
</style>
