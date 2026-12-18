import { createRouter, createWebHistory } from 'vue-router';

// The page has one address. The selection (comparison, split, seed, status, item) is in its query,
// so a reload, the back button or a shared link opens the same view.
const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', name: 'dashboard', component: () => import('@/views/dashboard/DashboardPage.vue') }]
});

export default router;
