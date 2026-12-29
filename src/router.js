import { createRouter, createWebHistory } from 'vue-router'
import { DEFAULT_DESCRIPTION, SITE_URL, setPageSeo } from './utils/seo'

const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('./views/HomeView.vue'),
    meta: {
      title: '吴哥博客 - 记录思考、分享成长的技术与生活博客',
      description: DEFAULT_DESCRIPTION,
    },
  },
  {
    path: '/articles',
    name: 'articles',
    component: () => import('./views/ArticleListView.vue'),
    meta: {
      title: '全部文章 - 吴哥博客 | AI 工具、编程开发与个人成长',
      description:
        '浏览吴哥博客的全部原创文章，按分类、标签或关键词查找 AI 视频、AI 工具、本地部署、编程开发、技术实践与个人成长内容。',
    },
  },
  {
    path: '/articles/:slug',
    name: 'article-detail',
    component: () => import('./views/ArticleDetailView.vue'),
    meta: {
      title: '文章详情 - 吴哥博客 | AI 工具、本地部署与编程教程',
      description:
        '阅读吴哥博客的原创文章，内容涵盖 AI 视频、AI 工具、本地部署、编程开发、技术实践与个人成长。文章按发布时间展示，配有清晰标题、摘要和标签，帮助你高效获取可复用的实践经验与工具教程。',
      type: 'article',
    },
  },
  {
    path: '/categories',
    name: 'categories',
    component: () => import('./views/TaxonomyView.vue'),
    props: { kind: 'categories' },
    meta: {
      title: '全部分类 - 吴哥博客 | 按主题浏览原创文章',
      description:
        '按分类浏览吴哥博客的全部内容，快速找到 AI 视频、编程开发、工具教程、读书思考与个人成长等主题的原创文章。从入门教程到实践经验，帮助你高效发现感兴趣的内容，持续更新原创文章与完整阅读路径。',
    },
  },
  {
    path: '/tags',
    name: 'tags',
    component: () => import('./views/TaxonomyView.vue'),
    props: { kind: 'tags' },
    meta: {
      title: '全部标签 - 吴哥博客 | 按话题发现文章',
      description:
        '按标签发现吴哥博客的文章，从 AI 工具、本地部署、编程开发、技术实践到个人成长，快速找到感兴趣的话题。所有文章按主题归集，适合按兴趣连续阅读，也方便查找同一话题下的教程、实测与经验分享。',
    },
  },
  {
    path: '/membership',
    name: 'membership',
    component: () => import('./views/MembershipView.vue'),
    meta: {
      title: '会员计划 - 吴哥博客 | 解锁会员专属内容',
      description:
        '了解吴哥博客的会员计划、权益与加入方式，解锁会员专属文章、AI 实战教程和持续更新的本地部署内容。会员可阅读高价值深度内容，并获得后续持续更新。',
    },
  },
  {
    path: '/consultations',
    name: 'consultations',
    component: () => import('./views/ConsultationsView.vue'),
    meta: {
      requiresAuth: true,
      noindex: true,
      title: '我的咨询 - 吴哥博客 | 咨询记录与回复',
      description: '查看和管理你在吴哥博客提交的咨询，浏览管理员回复、咨询状态和历史记录。',
    },
  },
  {
    path: '/account',
    name: 'account',
    component: () => import('./views/AccountView.vue'),
    meta: {
      requiresAuth: true,
      noindex: true,
      title: '个人中心 - 吴哥博客 | 账户与收藏管理',
      description: '查看和管理吴哥博客的个人资料、收藏文章、评论记录、会员权益与账户安全设置。',
    },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('./views/AuthView.vue'),
    props: { mode: 'login' },
    meta: {
      noindex: true,
      title: '登录 - 吴哥博客 | 读者账号登录',
      description: '登录吴哥博客，管理你的账户、评论、收藏和会员权益，继续阅读 AI 工具、编程开发与个人成长内容。',
    },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('./views/AuthView.vue'),
    props: { mode: 'register' },
    meta: {
      noindex: true,
      title: '注册 - 吴哥博客 | 加入读者社区',
      description: '注册吴哥博客账号，加入读者社区，收藏喜欢的文章、参与评论并管理你的会员权益与个人资料。',
    },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('./views/NotFoundView.vue'),
    meta: {
      noindex: true,
      title: '页面不存在 - 吴哥博客 | 返回首页继续阅读',
      description: '你访问的页面不存在或已被移动，返回吴哥博客首页继续阅读 AI 工具、编程开发与个人成长内容。',
    },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !localStorage.getItem('wuge_blog_token')) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

router.afterEach((to) => {
  const meta = to.meta || {}
  setPageSeo({
    title: meta.title || '吴哥博客 - 记录思考、分享成长的技术与生活博客',
    description: meta.description || DEFAULT_DESCRIPTION,
    path: to.path,
    type: meta.type || 'website',
    noindex: Boolean(meta.noindex),
    jsonLd:
      to.name === 'home'
        ? {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: '吴哥博客',
            url: `${SITE_URL}/`,
            description: DEFAULT_DESCRIPTION,
            inLanguage: 'zh-CN',
          }
        : null,
  })
})

export default router
