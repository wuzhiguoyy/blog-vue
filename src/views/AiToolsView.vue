<script setup>
import { ArrowUpRight, Sparkles } from 'lucide-vue-next'

const groups = [
  {
    title: '对话与写作',
    description: '问答、资料整理、写作与日常灵感。',
    tools: [
      { name: 'ChatGPT', url: 'https://chatgpt.com/', note: '通用对话与多模态助手' },
      { name: 'Claude', url: 'https://claude.ai/', note: '长文写作与代码协作' },
      { name: 'Gemini', url: 'https://gemini.google.com/', note: 'Google 多模态 AI 助手' },
      { name: 'DeepSeek', url: 'https://chat.deepseek.com/', note: '深度推理与编程问答' },
      { name: '通义千问', url: 'https://tongyi.aliyun.com/', note: '阿里云通用 AI 助手' },
    ],
  },
  {
    title: '图像创作',
    description: '从文生图、图片编辑到本地工作流。',
    tools: [
      { name: 'Midjourney', url: 'https://www.midjourney.com/', note: '高质量艺术图像生成' },
      { name: '即梦', url: 'https://jimeng.jianying.com/', note: '图像与视频生成创作' },
      { name: 'ComfyUI', url: 'https://www.comfy.org/', note: '节点式图像生成工作流' },
      { name: 'LiblibAI', url: 'https://www.liblib.art/', note: '模型分享与在线生图' },
      { name: '通义万相', url: 'https://tongyi.aliyun.com/wanxiang/', note: '阿里图像与视频生成' },
    ],
  },
  {
    title: '视频生成',
    description: '用文字或图片生成短视频与分镜。',
    tools: [
      { name: '可灵 AI', url: 'https://klingai.kuaishou.com/', note: '快手 AI 视频创作平台' },
      { name: 'Runway', url: 'https://runwayml.com/', note: '视频生成与编辑工作台' },
      { name: 'Luma Dream Machine', url: 'https://lumalabs.ai/dream-machine', note: '图像与视频生成' },
      { name: '海螺 AI', url: 'https://hailuoai.com/', note: 'MiniMax 对话与视频生成' },
    ],
  },
  {
    title: '编程开发',
    description: '代码补全、代码对话和项目级辅助开发。',
    tools: [
      { name: 'GitHub Copilot', url: 'https://github.com/features/copilot', note: 'GitHub 的 AI 编程助手' },
      { name: 'Cursor', url: 'https://cursor.com/', note: 'AI 原生代码编辑器' },
      { name: 'Windsurf', url: 'https://windsurf.com/', note: 'AI 编程编辑器' },
      { name: 'Trae', url: 'https://www.trae.ai/', note: 'AI 编程与协作工具' },
    ],
  },
  {
    title: '音乐与语音',
    description: '音乐生成、配音、语音合成与音频处理。',
    tools: [
      { name: 'Suno', url: 'https://suno.com/', note: '文字生成歌曲与音乐' },
      { name: 'ElevenLabs', url: 'https://elevenlabs.io/', note: '语音合成与声音克隆' },
      { name: 'Udio', url: 'https://www.udio.com/', note: 'AI 音乐生成' },
      { name: '通义听悟', url: 'https://tingwu.aliyun.com/', note: '会议记录与音视频转写' },
    ],
  },
  {
    title: '本地部署',
    description: '在自己的电脑上运行模型的常用工具。',
    tools: [
      { name: 'Ollama', url: 'https://ollama.com/', note: '一键运行本地大模型' },
      { name: 'LM Studio', url: 'https://lmstudio.ai/', note: '桌面端本地模型运行环境' },
      { name: 'Open WebUI', url: 'https://openwebui.com/', note: '自托管 AI 对话界面' },
      { name: 'llama.cpp', url: 'https://github.com/ggml-org/llama.cpp', note: '本地大模型推理框架' },
    ],
  },
]
</script>

<template>
  <div class="container page ai-tools-page">
    <header class="page-heading">
      <span class="eyebrow">AI TOOLS</span>
      <h1 class="page-title">AI工具</h1>
      <p class="page-lead">按使用场景整理的 AI 工具清单。先选对类别，再找到适合自己的工具。</p>
    </header>

    <div class="tool-grid">
      <section v-for="(group, index) in groups" :key="group.title" class="tool-group">
        <header class="tool-group-head">
          <span class="tool-no">{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <h2>{{ group.title }}</h2>
            <p>{{ group.description }}</p>
          </div>
        </header>
        <ul class="tool-list">
          <li v-for="tool in group.tools" :key="tool.name">
            <a :href="tool.url" target="_blank" rel="noopener noreferrer">
              <span class="tool-name">{{ tool.name }}</span>
              <span class="tool-arrow"><ArrowUpRight :size="16" /></span>
              <span class="tool-note">{{ tool.note }}</span>
            </a>
          </li>
        </ul>
      </section>
    </div>

    <aside class="tool-footnote">
      <Sparkles :size="19" />
      <p>工具入口均指向各自官网，功能、价格与可用地区以官网最新说明为准。重要内容请核对来源，不要向第三方泄露账号、密钥或隐私数据。</p>
    </aside>
  </div>
</template>

<style scoped>
.tool-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.tool-group {
  padding: 24px 24px 22px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: rgba(255, 253, 248, 0.7);
}
.tool-group-head {
  display: flex;
  gap: 16px;
  margin-bottom: 17px;
}
.tool-no {
  flex-shrink: 0;
  color: var(--accent);
  font-family: Georgia, serif;
  font-size: 27px;
  line-height: 1.1;
}
.tool-group h2 {
  margin: 0 0 5px;
  font-family: var(--serif);
  font-size: 23px;
}
.tool-group-head p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.7;
}
.tool-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tool-list a {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  height: 100%;
  padding: 11px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.55);
  transition: all 0.2s ease;
}
.tool-list a:hover {
  border-color: rgba(30, 77, 69, 0.3);
  background: #fff;
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}
.tool-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.tool-arrow {
  display: inline-flex;
  color: var(--green);
  opacity: 0.55;
}
.tool-note {
  flex-basis: 100%;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.55;
}
.tool-footnote {
  display: flex;
  gap: 12px;
  margin-top: 20px;
  padding: 18px 21px;
  border: 1px solid rgba(226, 105, 69, 0.2);
  border-radius: 14px;
  background: var(--warm);
  color: var(--ink-soft);
}
.tool-footnote svg {
  flex-shrink: 0;
  margin-top: 3px;
  color: var(--accent-dark);
}
.tool-footnote p {
  margin: 0;
  font-size: 12px;
  line-height: 1.8;
}
@media (max-width: 880px) {
  .tool-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 560px) {
  .tool-list {
    grid-template-columns: 1fr;
  }
  .tool-group {
    padding: 20px 18px 18px;
  }
}
</style>
