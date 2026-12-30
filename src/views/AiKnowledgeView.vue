<script setup>
import { ArrowRight, Lightbulb } from 'lucide-vue-next'

const tracks = [
  {
    title: '基础概念',
    summary: '先弄清楚大模型能做什么、为什么会产生错误。',
    terms: [
      { term: '大语言模型（LLM）', description: '通过大规模文本训练，理解和生成自然语言的模型。' },
      { term: 'Token', description: '模型处理文本的基本单位，上下文长度、价格和速度常与它有关。' },
      { term: '上下文窗口', description: '模型一次请求中能看到的输入与输出范围，不是长期记忆。' },
      { term: '幻觉', description: '模型生成看似合理但缺乏事实依据的内容，重要信息需要交叉核对。' },
    ],
  },
  {
    title: '提示词与工作流',
    summary: '把任务说清楚，让输出稳定、可复用。',
    terms: [
      { term: 'Prompt', description: '给模型的任务说明，通常包括目标、背景、输入和输出要求。' },
      { term: 'Few-shot', description: '在提示中给出少量示例，让模型参照格式或判断标准完成任务。' },
      { term: '分步思考', description: '把复杂任务拆成中间步骤，并要求模型按步骤检查，提升复杂问题的可靠性。' },
      { term: '结构化输出', description: '指定 JSON、表格或固定字段，让结果方便程序处理和后续校验。' },
    ],
  },
  {
    title: '进阶技术',
    summary: '让模型接触外部知识、使用工具，并适配具体任务。',
    terms: [
      { term: 'RAG', description: '检索增强生成：先检索相关资料，再让模型基于资料回答，减少凭空编造。' },
      { term: 'Embedding', description: '把文本转换成向量，用于语义搜索、聚类、推荐和 RAG 检索。' },
      { term: '微调 / LoRA', description: '用任务数据继续训练模型或低秩适配器，让模型更适合特定场景。' },
      { term: 'Agent', description: '让模型围绕目标规划步骤、调用工具、观察结果并继续执行。' },
    ],
  },
  {
    title: '本地部署',
    summary: '在自己的设备上运行模型，关注显存、速度和隐私边界。',
    terms: [
      { term: '模型量化', description: '用更低精度表示权重，减少显存占用和计算量，通常会在质量上有所取舍。' },
      { term: '显存', description: '本地推理时模型权重、上下文缓存等都需要占用显存，模型越大需求越高。' },
      { term: 'Ollama / llama.cpp', description: '常见的本地大模型运行工具，方便下载、管理和运行量化模型。' },
      { term: '多模态', description: '模型同时处理文字、图片、音频或视频等不同形式的输入与输出。' },
    ],
  },
]
</script>

<template>
  <div class="container page ai-knowledge-page">
    <header class="page-heading">
      <span class="eyebrow">AI KNOWLEDGE</span>
      <h1 class="page-title">AI知识库</h1>
      <p class="page-lead">从基础概念到本地部署，用一条清晰的学习路径，搭建属于自己的 AI 知识框架。</p>
    </header>

    <section class="learning-banner">
      <span class="banner-icon"><Lightbulb :size="21" /></span>
      <div>
        <strong>怎样使用这份知识库</strong>
        <p>先读“基础概念”，再带着一个实际任务进入提示词、RAG 或本地部署。概念不需要一次背完，能解释清楚并动手验证才算真正掌握。</p>
      </div>
    </section>

    <div class="knowledge-grid">
      <section v-for="(track, index) in tracks" :key="track.title" class="knowledge-card">
        <header class="knowledge-head">
          <span class="knowledge-no">{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <h2>{{ track.title }}</h2>
            <p>{{ track.summary }}</p>
          </div>
        </header>
        <dl class="term-list">
          <div v-for="item in track.terms" :key="item.term" class="term-row">
            <dt>{{ item.term }}</dt>
            <dd>{{ item.description }}</dd>
          </div>
        </dl>
      </section>
    </div>

    <footer class="knowledge-footer">
      <RouterLink to="/ai-tools" class="btn btn-outline">查看 AI 工具 <ArrowRight :size="15" /></RouterLink>
      <RouterLink to="/ai-prompts" class="btn btn-primary">复制 AI 提示词 <ArrowRight :size="15" /></RouterLink>
      <RouterLink to="/articles?keyword=AI" class="text-link">阅读站内 AI 文章 <ArrowRight :size="14" /></RouterLink>
    </footer>
  </div>
</template>

<style scoped>
.learning-banner {
  display: flex;
  gap: 14px;
  margin-bottom: 20px;
  padding: 19px 22px;
  border: 1px solid rgba(30, 107, 89, 0.16);
  border-radius: 16px;
  background: var(--green-soft);
}
.banner-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  color: var(--green);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.6);
}
.learning-banner strong {
  display: block;
  margin: 1px 0 4px;
  font-size: 14px;
  color: var(--green);
}
.learning-banner p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.8;
}
.knowledge-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.knowledge-card {
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: rgba(255, 253, 248, 0.7);
}
.knowledge-head {
  display: flex;
  gap: 15px;
  margin-bottom: 12px;
}
.knowledge-no {
  flex-shrink: 0;
  color: var(--accent);
  font-family: Georgia, serif;
  font-size: 26px;
  line-height: 1.1;
}
.knowledge-head h2 {
  margin: 0 0 5px;
  font-family: var(--serif);
  font-size: 23px;
}
.knowledge-head p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.7;
}
.term-list {
  margin: 0;
}
.term-row {
  padding: 12px 0;
  border-top: 1px solid var(--line);
}
.term-row dt {
  margin-bottom: 3px;
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
}
.term-row dd {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.75;
}
.knowledge-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 22px;
}
.knowledge-footer .text-link {
  margin-left: auto;
}
@media (max-width: 800px) {
  .knowledge-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 600px) {
  .knowledge-card {
    padding: 20px 18px;
  }
  .knowledge-footer .text-link {
    margin-left: 0;
  }
}
</style>
