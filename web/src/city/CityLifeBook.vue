<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const emit = defineEmits<{ close: [] }>();

interface BookSpread {
  leftChapter: string;
  leftTitle: string;
  leftItems: { head: string; body: string }[];
  rightChapter: string;
  rightTitle: string;
  rightItems: { head: string; body: string }[];
}

const SPREADS: BookSpread[] = [
  {
    leftChapter: '第一章 · 權益與錢包',
    leftTitle: '薪資、勞健保與合約',
    leftItems: [
      { head: '1. 薪資單每個月都要留存', body: '核對底薪、津貼、加班費、勞健保級距與勞退 6%（雇主提撥不該從薪水扣）。' },
      { head: '2. 勞動契約與 Offer 留底', body: '口頭承諾不算數，薪資結構、獎金發放條件、試用期與競業條款都要白紙黑字存檔。' },
      { head: '3. 先存 6 個月緊急預備金', body: '手上有隨時可支應半年的現金，才會有對不合理要求說「不」的底氣。' },
    ],
    rightChapter: '第二章 · 請假與溝通',
    rightTitle: '留紀錄、保護自己',
    rightItems: [
      { head: '4. 重要決議一定要留文字紀錄', body: '口頭討論完需求或排程，補一封簡短訊息或 Email 確認，避免事後各說各話。' },
      { head: '5. 特休與假別看懂再請', body: '連續請假一次拉好區間（不要一天一天分開送，不然人資跟主管會唸），特休沒休完離職要折現。' },
      { head: '6. 問題帶方案回報', body: '遇到卡關早點講，不要拖到死線才爆；回報時附上「現況 + 2 個建議選項」最加分。' },
    ],
  },
  {
    leftChapter: '第三章 · 職場與人際',
    leftTitle: '邊界感與向上管理',
    leftItems: [
      { head: '7. 同事可以友好，但保持專業邊界', body: '別在公司群組或背後隨便吐槽，職場很小，說出口的話遲早會繞一圈傳回去。' },
      { head: '8. 功勞要讓關鍵的人看得到', body: '默默做事很容易被當成理所當然，定期整理成果與數據，對自己和團隊都有幫助。' },
      { head: '9. 學會區分「緊急」與「重要」', body: '別人急不等於你的優先級最高，工作超載時請主管一起排先後順序。' },
    ],
    rightChapter: '第四章 · 身體與心態',
    rightTitle: '走得遠比衝得快重要',
    rightItems: [
      { head: '10. 健康是所有複利的本金', body: '久坐記得起來走動、喝水、定期健檢；沒有任何一份工作值得你把身體搞壞。' },
      { head: '11. 保持履歷與技能更新', body: '每半年把做過的專案成果記下來，就算沒打算換工作，也能隨時掌握自己的市場價值。' },
      { head: '12. 只要心態好，上班峇里島', body: '工作只是人生的一部分，下班後把情緒留在辦公室，好好吃飯、好好睡覺、好好生活。' },
    ],
  },
];

const spreadIdx = ref(0);

function prevPage() {
  if (spreadIdx.value > 0) spreadIdx.value--;
}
function nextPage() {
  if (spreadIdx.value < SPREADS.length - 1) spreadIdx.value++;
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  } else if (e.key === 'ArrowLeft') {
    prevPage();
  } else if (e.key === 'ArrowRight') {
    nextPage();
  }
}

onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="book-backdrop" data-testid="life-book-modal" @click.self="emit('close')">
    <div class="book-frame">
      <div class="book-top-bar">
        <span class="book-title">📖 出社會要注意的大小事</span>
        <div class="book-nav">
          <button type="button" class="book-btn" :disabled="spreadIdx === 0" @click="prevPage">◀ 上一頁</button>
          <span class="book-page-num">第 {{ spreadIdx + 1 }} / {{ SPREADS.length }} 跨頁</span>
          <button type="button" class="book-btn" :disabled="spreadIdx === SPREADS.length - 1" @click="nextPage">下一頁 ▶</button>
          <button type="button" class="book-btn close" @click="emit('close')">✕ 合上書本 (Esc)</button>
        </div>
      </div>

      <div class="open-book">
        <div class="book-page left-page">
          <div class="chapter-tag">{{ SPREADS[spreadIdx]!.leftChapter }}</div>
          <h3 class="page-heading">{{ SPREADS[spreadIdx]!.leftTitle }}</h3>
          <div v-for="item in SPREADS[spreadIdx]!.leftItems" :key="item.head" class="page-entry">
            <div class="entry-head">{{ item.head }}</div>
            <p class="entry-body">{{ item.body }}</p>
          </div>
          <div class="page-folio">{{ spreadIdx * 2 + 1 }}</div>
        </div>

        <div class="book-spine" aria-hidden="true" />

        <div class="book-page right-page">
          <div class="chapter-tag">{{ SPREADS[spreadIdx]!.rightChapter }}</div>
          <h3 class="page-heading">{{ SPREADS[spreadIdx]!.rightTitle }}</h3>
          <div v-for="item in SPREADS[spreadIdx]!.rightItems" :key="item.head" class="page-entry">
            <div class="entry-head">{{ item.head }}</div>
            <p class="entry-body">{{ item.body }}</p>
          </div>
          <div class="page-folio">{{ spreadIdx * 2 + 2 }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.book-backdrop {
  position: fixed;
  inset: 0;
  z-index: 62;
  background: rgba(12, 9, 6, 0.78);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.book-frame {
  width: min(920px, 96vw);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.book-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  color: #fef3c7;
}
.book-title {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
}
.book-nav {
  display: flex;
  align-items: center;
  gap: 8px;
}
.book-page-num {
  font-size: 13px;
  color: #fde68a;
}
.book-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.45);
  background: rgba(69, 42, 20, 0.85);
  color: #fef3c7;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.book-btn:hover:not(:disabled) {
  background: rgba(120, 74, 34, 0.92);
}
.book-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.book-btn.close {
  border-color: rgba(248, 113, 113, 0.55);
  color: #fecaca;
}

.open-book {
  display: grid;
  grid-template-columns: 1fr 18px 1fr;
  background: #5c3a21;
  padding: 14px;
  border-radius: 14px;
  border: 3px solid #3e2412;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), inset 0 0 0 2px rgba(255, 226, 168, 0.25);
  min-height: 460px;
  max-height: 76vh;
}
.book-page {
  position: relative;
  background: linear-gradient(180deg, #fcf5e5 0%, #f5e8cc 100%);
  color: #362213;
  padding: 24px 26px 38px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.left-page {
  border-radius: 6px 2px 2px 6px;
  box-shadow: inset -14px 0 22px -12px rgba(72, 44, 18, 0.35);
}
.right-page {
  border-radius: 2px 6px 6px 2px;
  box-shadow: inset 14px 0 22px -12px rgba(72, 44, 18, 0.35);
}
.book-spine {
  background: linear-gradient(90deg, #4b2d17 0%, #2a170a 50%, #4b2d17 100%);
  box-shadow: inset 0 0 8px rgba(0, 0, 0, 0.6);
}
.chapter-tag {
  font-size: 11.5px;
  font-weight: 700;
  color: #9a5b1e;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.page-heading {
  margin: 0 0 4px;
  padding-bottom: 8px;
  font-size: 18px;
  font-weight: 800;
  color: #3b200e;
  border-bottom: 1.5px dashed #c8a26a;
}
.page-entry {
  background: rgba(255, 252, 244, 0.68);
  border-left: 3px solid #c68634;
  border-radius: 0 6px 6px 0;
  padding: 9px 12px;
}
.entry-head {
  font-size: 14px;
  font-weight: 700;
  color: #4a2810;
  margin-bottom: 4px;
}
.entry-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: #543722;
}
.page-folio {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 12px;
  color: #8c6b45;
  font-weight: 700;
}

@media (max-width: 720px) {
  .open-book {
    grid-template-columns: 1fr;
    overflow-y: auto;
  }
  .book-spine {
    height: 8px;
  }
}
</style>
