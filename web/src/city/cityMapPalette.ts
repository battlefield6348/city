import * as THREE from 'three';
import type { IssueType } from '@/api/issues';

// 配色：SimCity 的分區色（住宅綠、商業藍、公共紫、工業琥珀）對應單的類型；其餘都是安靜的中性色
export const TYPE_COLORS: Record<'story' | 'task' | 'feature' | 'bug', string> = {
  story: '#57B26A',
  task: '#3F8FD8',
  feature: '#8A6FD1',
  bug: '#E39B2E'
};

export const BLUEPRINT = '#2F6FD0';

export const SCAFFOLD = '#A9A08C';

export const CRANE = '#F2C230';

export const FLAG = '#EF6F5E';

export const typeColor = (t: IssueType) => new THREE.Color(TYPE_COLORS[t as keyof typeof TYPE_COLORS] ?? '#999999');

// 空地地基：類型色往白混 35%（圖例用 Story 的）
export const lotColor = (t: IssueType) => typeColor(t).lerp(new THREE.Color('#ffffff'), 0.35);

export const LOT_COLOR = '#' + lotColor('story').getHexString();
