<script setup>
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown } from 'lucide-vue-next'
import AppHeader from './components/AppHeader.vue'
import AppFooter from './components/AppFooter.vue'
import SliderCaptcha from './components/SliderCaptcha.vue'
import { auth, refreshMe } from './stores/auth'

const route = useRoute()
const router = useRouter()

onMounted(() => {
  refreshMe().catch(() => {})
})

watch(
  () => auth.token,
  (token) => {
    if (!token && route.meta.requiresAuth) {
      router.replace({ path: '/login', query: { redirect: route.fullPath } })
    }
  },
)
</script>

<template>
  <div class="app-shell">
    <AppHeader />
    <main class="app-main">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter />
    <SliderCaptcha />
  </div>
</template>
