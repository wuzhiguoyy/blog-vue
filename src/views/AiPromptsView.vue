<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { Check, Copy, Sparkles } from 'lucide-vue-next'

const categories = ['全部', '写作', '总结', '编程', '分析', '图像', '视频', '学习']
const activeCategory = ref('全部')
const copiedId = ref('')
const copyError = ref('')
let resetTimer

const prompts = [
  {
    id: 'article-outline',
    category: '写作',
    title: '文章结构规划',
    scene: '长文写作前先理清观点、结构和论证顺序。',
    prompt: [
      '你是一名经验丰富的内容编辑。请围绕【主题】给【目标读者】写一份文章大纲。',
      '',
      '要求：',
      '1. 开头用一个具体场景或问题引出主题；',
      '2. 正文分成 4–6 个部分，每部分列出核心观点与例子；',
      '3. 区分“事实”“观点”和“待核实信息”；',
      '4. 最后给出一个可执行的总结。',
      '先用一句话说明文章核心观点，再输出大纲。',
    ].join('\n'),
  },
  {
    id: 'concise-summary',
    category: '总结',
    title: '长文浓缩',
    scene: '把长文、报告或资料整理成可快速浏览的要点。',
    prompt: [
      '请阅读下面的内容，用【字数】字以内总结：',
      '【粘贴内容】',
      '',
      '输出格式：',
      '- 一句话核心结论',
      '- 3 条关键要点',
      '- 1 个值得继续追问的问题',
      '不要添加材料中没有的事实。',
    ].join('\n'),
  },
  {
    id: 'code-review',
    category: '编程',
    title: '代码审查',
    scene: '让 AI 按正确性、安全性和可维护性逐项检查代码。',
    prompt: [
      '你是一名资深软件工程师。请审查下面的【语言】代码，重点关注：正确性、边界条件、安全性、性能和可读性。',
      '【粘贴代码】',
      '',
      '按“严重问题 / 建议改进 / 可选优化”分组，指出问题所在行或函数，并给出修复后的示例。不要重写无关部分。',
    ].join('\n'),
  },
  {
    id: 'decision-matrix',
    category: '分析',
    title: '方案对比决策',
    scene: '在多个方案之间做有依据、有前提的比较。',
    prompt: [
      '我有两个方案：【方案A】和【方案B】，目标是【目标】，约束是【时间/预算/其他约束】。',
      '请用表格从【维度1】【维度2】【维度3】比较；明确说明不确定信息；最后按适用的前提条件给出推荐，而不是只给一个绝对答案。',
    ].join('\n'),
  },
  {
    id: 'poster-prompt',
    category: '图像',
    title: '海报图像提示词',
    scene: '把模糊的画面想法拆成主体、构图、色彩和风格。',
    prompt: [
      '设计一张【主题】的横版海报，比例【16:9】。',
      '画面主体是【主体】，背景是【环境/气氛】，主色为【颜色】。',
      '风格：干净、现代、有高级感，留出标题空白区域。',
      '避免水印、标志、乱码文字和多余肢体。',
    ].join('\n'),
  },
  {
    id: 'short-video-storyboard',
    category: '视频',
    title: '短视频分镜',
    scene: '把一个主题拆成有时长、有镜头、有节奏的分镜表。',
    prompt: [
      '请把【主题】策划成一条【时长】秒的短视频。',
      '输出表格字段：镜号、景别、画面内容、人物动作、字幕、旁白。',
      '前 3 秒必须给出强吸引点，结尾给出明确行动号召。整体风格【风格】，不要低俗噱头。',
    ].join('\n'),
  },
  {
    id: 'learning-plan',
    category: '学习',
    title: '30 天学习计划',
    scene: '为一项新技能安排可执行、可验证的短周期计划。',
    prompt: [
      '我想在【时长】内学会【技能】，目前基础是【现有基础】，每天可投入【时间】。',
      '请制定一个循序渐进的计划，每周有明确目标、一个动手练习和一次复盘。',
      '内容要具体到每天做什么，并标注可用于检验成果的作品。',
    ].join('\n'),
  },
  {
    id: 'meeting-notes',
    category: '总结',
    title: '会议纪要',
    scene: '将零散会议记录整理成结论、待办和待确认问题。',
    prompt: [
      '请把下面的会议记录整理成会议纪要：',
      '【粘贴记录】',
      '',
      '需包含：会议主题、关键结论、决策、争议点、待办事项（负责人、截止时间）、待确认问题。',
      '没有提到的负责人或日期请写“未确定”，不要自行补全。',
    ].join('\n'),
  },
  {
    id: 'tone-rewrite',
    category: '写作',
    title: '语气改写',
    scene: '保留原意和事实，把同一段话改成不同表达风格。',
    prompt: [
      '请将下面这段话改写为【目标语气：简洁/正式/口语/温和】，保留原意和关键信息，不编造新事实。',
      '原句：【粘贴原句】',
      '',
      '先给一个简短版本，再给一个适合社交平台发布的版本。',
    ].join('\n'),
  },
]

const visiblePrompts = computed(() =>
  activeCategory.value === '全部' ? prompts : prompts.filter((item) => item.category === activeCategory.value),
)

async function copyPrompt(item) {
  copyError.value = ''
  try {
    await navigator.clipboard.writeText(item.prompt)
    copiedId.value = item.id
    clearTimeout(resetTimer)
    resetTimer = setTimeout(() => {
      if (copiedId.value === item.id) copiedId.value = ''
    }, 1800)
  } catch (err) {
    copyError.value = '当前浏览器没有允许自动复制，请手动选中提示词复制。'
  }
}

onBeforeUnmount(() => clearTimeout(resetTimer))
</script>

<template>
  <div class="container page ai-prompts-page">
    <header class="page-heading">
      <span class="eyebrow">AI PROMPTS</span>
      <h1 class="page-title">AI提示词</h1>
      <p class="page-lead">可直接复制的 Prompt 模板。把【方括号】里的内容换成自己的信息，再发给 AI。</p>
    </header>

    <div class="prompt-toolbar">
      <div class="prompt-tabs" role="tablist" aria-label="提示词分类">
        <button
          v-for="category in categories"
          :key="category"
          type="button"
          class="prompt-tab"
          :class="{ active: activeCategory === category }"
          role="tab"
          :aria-selected="activeCategory === category"
          @click="activeCategory = category"
        >
          {{ category }}
        </button>
      </div>
      <span class="prompt-hint"><Sparkles :size="15" /> 替换方括号内容后使用</span>
    </div>

    <p v-if="copyError" class="copy-error" role="alert">{{ copyError }}</p>

    <div class="prompt-grid">
      <article v-for="item in visiblePrompts" :key="item.id" class="prompt-card">
        <header class="prompt-head">
          <span class="prompt-category">{{ item.category }}</span>
          <h2>{{ item.title }}</h2>
          <p>{{ item.scene }}</p>
        </header>
        <pre class="prompt-text">{{ item.prompt }}</pre>
        <button type="button" class="copy-btn" :class="{ copied: copiedId === item.id }" @click="copyPrompt(item)">
          <Check v-if="copiedId === item.id" :size="16" />
          <Copy v-else :size="16" />
          {{ copiedId === item.id ? '已复制' : '复制提示词' }}
        </button>
      </article>
    </div>

    <aside class="prompt-footnote">
      <Sparkles :size="19" />
      <p>提示词是起点，不是保证。对事实、数字和代码输出仍需核对；涉及隐私、账号或密钥的内容不要直接粘贴到在线服务。</p>
    </aside>
  </div>
</template>

<style scoped>
.prompt-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 19px;
}
.prompt-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.prompt-tab {
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.45);
  color: var(--ink-soft);
  font-size: 12px;
  transition: all 0.2s ease;
}
.prompt-tab:hover {
  border-color: rgba(30, 107, 89, 0.28);
  color: var(--green);
}
.prompt-tab.active {
  border-color: var(--green);
  background: var(--green);
  color: #fbf7ef;
  font-weight: 700;
}
.prompt-hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--muted);
  font-size: 12px;
}
.prompt-hint svg {
  color: var(--accent-dark);
}
.copy-error {
  margin: 0 0 15px;
  padding: 10px 14px;
  border-radius: 9px;
  background: #fff1e7;
  color: var(--danger);
  font-size: 12px;
}
.prompt-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.prompt-card {
  display: flex;
  flex-direction: column;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: rgba(255, 253, 248, 0.7);
}
.prompt-head {
  margin-bottom: 13px;
}
.prompt-category {
  display: inline-block;
  padding: 3px 9px;
  margin-bottom: 9px;
  border-radius: 999px;
  background: var(--green-soft);
  color: var(--green);
  font-size: 11px;
  font-weight: 700;
}
.prompt-head h2 {
  margin: 0 0 5px;
  font-family: var(--serif);
  font-size: 21px;
}
.prompt-head p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.7;
}
.prompt-text {
  flex: 1;
  margin: 0 0 14px;
  padding: 15px 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(30, 77, 69, 0.035);
  color: var(--ink);
  font-family: var(--sans);
  font-size: 12px;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.copy-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border: 1px solid rgba(30, 107, 89, 0.25);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.55);
  color: var(--green);
  font-size: 12px;
  font-weight: 650;
  transition: all 0.2s ease;
}
.copy-btn:hover {
  background: var(--green);
  color: #fbf7ef;
}
.copy-btn.copied {
  border-color: var(--green);
  background: var(--green);
  color: #fbf7ef;
}
.prompt-footnote {
  display: flex;
  gap: 12px;
  margin-top: 20px;
  padding: 18px 21px;
  border: 1px solid rgba(226, 105, 69, 0.2);
  border-radius: 14px;
  background: var(--warm);
  color: var(--ink-soft);
}
.prompt-footnote svg {
  flex-shrink: 0;
  margin-top: 3px;
  color: var(--accent-dark);
}
.prompt-footnote p {
  margin: 0;
  font-size: 12px;
  line-height: 1.8;
}
@media (max-width: 850px) {
  .prompt-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 560px) {
  .prompt-card {
    padding: 19px 17px;
  }
  .prompt-hint {
    width: 100%;
  }
}
</style>
