<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { BookOpen, ChevronRight, Folder, Search, X } from 'lucide-vue-next'

const props = defineProps({
  nodes: { type: Array, default: () => [] },
  activeId: { type: String, default: '' },
  activePathIds: { type: Array, default: () => [] },
})
const emit = defineEmits(['select'])

const expandedIds = reactive(new Set())
const searchText = ref('')

watch(
  () => props.activePathIds,
  (ids) => {
    for (const id of ids || []) expandedIds.add(String(id))
  },
  { immediate: true, deep: true },
)

const keyword = computed(() => searchText.value.trim().toLowerCase())

const filteredNodes = computed(() => {
  if (!keyword.value) return props.nodes
  function filter(list) {
    const result = []
    for (const node of list || []) {
      const children = filter(node.children || [])
      const matched = String(node.title || '').toLowerCase().includes(keyword.value)
      if (matched || children.length) result.push({ ...node, children })
    }
    return result
  }
  return filter(props.nodes)
})

const rows = computed(() => {
  const result = []
  function walk(list, depth) {
    for (const node of list || []) {
      const hasChildren = Boolean(node.children?.length)
      result.push({ node, depth, hasChildren })
      if (hasChildren && (keyword.value || expandedIds.has(String(node.id)))) {
        walk(node.children, depth + 1)
      }
    }
  }
  walk(filteredNodes.value, 0)
  return result
})

function toggle(id) {
  const key = String(id)
  if (expandedIds.has(key)) expandedIds.delete(key)
  else expandedIds.add(key)
}

function selectNode() {
  emit('select')
}
</script>

<template>
  <div class="knowledge-tree-component">
    <div class="tree-search">
      <Search :size="15" />
      <input v-model="searchText" type="search" placeholder="筛选目录标题…" aria-label="筛选知识库目录" />
      <button v-if="searchText" type="button" aria-label="清除目录搜索" @click="searchText = ''">
        <X :size="14" />
      </button>
    </div>

    <div v-if="!rows.length" class="tree-empty">没有找到相关目录，换个关键词试试。</div>
    <nav v-else class="knowledge-tree" aria-label="AI 知识库目录">
      <div
        v-for="row in rows"
        :key="row.node.id"
        class="tree-row"
        :class="{ active: row.node.id === activeId, 'in-path': activePathIds.includes(row.node.id) }"
        :style="{ '--tree-depth': row.depth }"
      >
        <button
          v-if="row.hasChildren"
          type="button"
          class="tree-arrow"
          :class="{ open: keyword || expandedIds.has(String(row.node.id)) }"
          :aria-label="`${expandedIds.has(String(row.node.id)) ? '收起' : '展开'}${row.node.title}`"
          :aria-expanded="Boolean(expandedIds.has(String(row.node.id)))"
          @click="toggle(row.node.id)"
        >
          <ChevronRight :size="14" />
        </button>
        <span v-else class="tree-arrow-placeholder"></span>

        <RouterLink
          v-if="row.node.articleSlug"
          :to="`/ai-knowledge/${row.node.articleSlug}`"
          class="tree-label"
          :class="{ current: row.node.id === activeId }"
          :aria-current="row.node.id === activeId ? 'page' : undefined"
          @click="selectNode"
        >
          <BookOpen :size="14" />
          <span>{{ row.node.title }}</span>
        </RouterLink>
        <button
          v-else
          type="button"
          class="tree-label tree-folder"
          @click="toggle(row.node.id)"
        >
          <Folder :size="14" />
          <span>{{ row.node.title }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>

<style scoped>
.knowledge-tree-component {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.tree-search {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 2px 12px;
  padding: 0 9px;
  height: 36px;
  border: 1px solid rgba(31, 43, 37, 0.09);
  border-radius: 10px;
  background: #f5f8f6;
  color: #8a9b93;
}

.tree-search:focus-within {
  border-color: rgba(30, 107, 89, 0.42);
  background: #fff;
  box-shadow: 0 0 0 3px rgba(30, 107, 89, 0.05);
}

.tree-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: #29433a;
  font-size: 11.5px;
}

.tree-search input::-webkit-search-cancel-button {
  display: none;
}

.tree-search button {
  display: grid;
  place-items: center;
  width: 21px;
  height: 21px;
  border: 0;
  border-radius: 50%;
  background: #e4ece8;
  color: #73877e;
}

.knowledge-tree {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding-right: 2px;
  gap: 1px;
  scrollbar-width: thin;
}

.tree-row {
  display: flex;
  align-items: flex-start;
  gap: 1px;
  padding-left: calc(3px + var(--tree-depth) * 13px);
  border-radius: 10px;
}

.tree-row:hover {
  background: #f3f8f5;
}

.tree-row.active {
  background: #e6f3ed;
}

.tree-arrow,
.tree-arrow-placeholder {
  flex: 0 0 auto;
  width: 22px;
  height: 31px;
}

.tree-arrow {
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #93a49c;
  transition: color 0.18s ease, background 0.18s ease;
}

.tree-arrow:hover {
  background: rgba(30, 107, 89, 0.08);
  color: var(--green);
}

.tree-arrow svg {
  transition: transform 0.18s ease;
}

.tree-arrow.open svg {
  transform: rotate(90deg);
}

.tree-label {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 5px 6px 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #53645c;
  font-size: 11.5px;
  line-height: 1.5;
  text-align: left;
  transition: color 0.18s ease;
}

.tree-label svg {
  flex: 0 0 auto;
  margin-top: 2px;
  color: #90a39a;
}

.tree-label span {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  word-break: break-word;
}

.tree-label:hover,
.tree-row:hover .tree-label {
  color: var(--green);
}

.tree-label:hover svg,
.tree-row:hover .tree-label svg {
  color: var(--green);
}

.tree-row.in-path:not(.active) .tree-label {
  color: #346357;
}

.tree-row.active .tree-label.current {
  color: var(--green);
  font-weight: 700;
}

.tree-row.active .tree-label.current svg {
  color: var(--green);
}

.tree-label.tree-folder {
  cursor: pointer;
}

.tree-empty {
  margin: 4px 2px;
  padding: 19px 10px;
  border-radius: 11px;
  background: #f7f8f5;
  color: #8b9891;
  font-size: 11.5px;
  line-height: 1.7;
  text-align: center;
}
</style>
