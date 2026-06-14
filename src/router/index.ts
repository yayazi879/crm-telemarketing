import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import LoginPage from '@/pages/LoginPage.vue'
import LayoutPage from '@/pages/LayoutPage.vue'
import DashboardPage from '@/pages/DashboardPage.vue'
import TaskListPage from '@/pages/TaskListPage.vue'
import TaskCreatePage from '@/pages/TaskCreatePage.vue'
import TaskExecutePage from '@/pages/TaskExecutePage.vue'
import CustomerListPage from '@/pages/CustomerListPage.vue'
import CustomerDetailPage from '@/pages/CustomerDetailPage.vue'
import CallListPage from '@/pages/CallListPage.vue'
import CallDetailPage from '@/pages/CallDetailPage.vue'
import ProfilePage from '@/pages/ProfilePage.vue'
import PhotoImportPage from '@/pages/PhotoImportPage.vue'

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: LoginPage },
  {
    path: '/',
    component: LayoutPage,
    children: [
      { path: '', name: 'dashboard', component: DashboardPage },
      { path: 'tasks', name: 'tasks', component: TaskListPage },
      { path: 'customers', name: 'customers', component: CustomerListPage },
      { path: 'calls', name: 'calls', component: CallListPage },
      { path: 'profile', name: 'profile', component: ProfilePage },
    ],
  },
  { path: '/tasks/create', name: 'taskCreate', component: TaskCreatePage },
  { path: '/tasks/photo-import', name: 'photoImport', component: PhotoImportPage },
  { path: '/tasks/:id/execute', name: 'taskExecute', component: TaskExecutePage },
  { path: '/customers/:id', name: 'customerDetail', component: CustomerDetailPage },
  { path: '/calls/:id', name: 'callDetail', component: CallDetailPage },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('token')
  if (to.path !== '/login' && !token) {
    next('/login')
  } else {
    next()
  }
})

export default router
