<script setup lang="ts">
// 導覽列的標記鈴鐺（S240）：列出最近被標記的工單、未讀數；有人新標記自己時跳一則通知。
// 伺服器的 mention 事件只說「有變」，這裡自己重抓；比對上一次看過的 id 才知道哪些是新的（第一次載入不跳）。
import { h, onBeforeUnmount, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NBadge, NButton, NEmpty, NPopover, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { onMention } from '@/realtime';
import { usePeopleStore } from '@/stores/people';

interface Mention {
  id: number;
  issue_key: string;
  issue_summary: string;
  comment_id: number | null;
  author_id: number | null;
  created_at: string;
  read_at: string | null;
}

const router = useRouter();
const message = useMessage();
const people = usePeopleStore();
people.ensure().catch(() => {});
const items = ref<Mention[]>([]);
const unread = ref(0);
const show = ref(false);
let seen: Set<number> | null = null;
// 標已讀後的重抓和伺服器推回的事件會同時在跑：只採用最後一次，舊回應不能蓋掉新的（否則 seen 變少會重複跳通知）
let seq = 0;

const describe = (m: Mention) => `${m.author_id === null ? '有人' : people.nameOf(m.author_id)} 在${m.comment_id ? '留言' : '描述'}標記了你`;

async function load() {
  const mine = ++seq;
  try {
    const r = await api<{ unread: number; items: Mention[] }>('GET', '/me/mentions');
    if (mine !== seq) return;
    const fresh = seen ? r.items.filter((m) => !m.read_at && !seen!.has(m.id)) : [];
    seen = new Set(r.items.map((m) => m.id));
    items.value = r.items;
    unread.value = r.unread;
    for (const m of fresh) {
      const msg = message.info(
        () =>
          h('span', { 'data-testid': 'mention-toast' }, [
            `${describe(m)}：${m.issue_key} ${m.issue_summary} `,
            h(NButton, { size: 'tiny', type: 'primary', onClick: () => { msg.destroy(); open(m); } }, () => '查看')
          ]),
        { duration: 10000, closable: true }
      );
    }
  } catch {
    // 載不到就等下一次事件；鈴鐺不該擋住整頁
  }
}
load();
const off = onMention(load);
onBeforeUnmount(off);

async function markRead(ids?: number[]) {
  try {
    await api('POST', '/me/mentions/read', ids ? { ids } : {});
  } catch (e) {
    message.error((e as Error).message);
  }
  await load();
}

function open(m: Mention) {
  show.value = false;
  if (!m.read_at) markRead([m.id]);
  router.push({ name: 'issue', params: { key: m.issue_key } });
}

const fmt = (s: string) => new Date(s).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <n-popover v-model:show="show" trigger="click" placement="bottom-end" :width="340" style="padding: 0">
    <template #trigger>
      <n-button quaternary circle aria-label="標記我的工單" data-testid="mention-bell">
        <n-badge :value="unread" :max="99" :show="unread > 0">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        </n-badge>
      </n-button>
    </template>
    <div class="mention-head">
      <strong>標記我的</strong>
      <n-button v-if="unread > 0" size="tiny" quaternary @click="markRead()">全部已讀</n-button>
    </div>
    <n-empty v-if="!items.length" description="還沒有人標記你" size="small" style="padding: 16px 0" />
    <ul v-else class="mention-list">
      <li v-for="m in items" :key="m.id" :class="{ unread: !m.read_at }" data-testid="mention-item" @click="open(m)">
        <div>{{ describe(m) }}</div>
        <div class="mention-issue">{{ m.issue_key }} {{ m.issue_summary }}</div>
        <div class="mention-time">{{ fmt(m.created_at) }}</div>
      </li>
    </ul>
  </n-popover>
</template>

<style scoped>
.mention-head { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--iini-border); }
.mention-list { list-style: none; margin: 0; padding: 0; max-height: 420px; overflow-y: auto; }
.mention-list li { padding: 8px 12px; cursor: pointer; border-bottom: 1px solid var(--iini-border); font-size: 13px; }
.mention-list li:hover { background: var(--iini-sunken); }
.mention-list li.unread { border-left: 3px solid var(--iini-accent); }
.mention-issue { color: var(--iini-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mention-time { color: var(--iini-text-muted); font-size: 12px; }
</style>
