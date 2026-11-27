/** 音效名稱與角色叫聲的命名（模擬器也會用，所以跟播放的 `audio.ts` 分開，不碰任何瀏覽器 API）。 */
import variants from './sfx.json';

export { variants };

export type SfxName = keyof typeof variants;
export type VoiceId = 'f1' | 'f2' | 'f3' | 'm' | 'mlo' | 'mhi';
export type VoiceLine = 'attack' | 'hurt' | 'ko' | 'fire' | 'ice' | 'wind';

/** 角色叫聲的音效名稱；這個聲線沒有該句台詞時改用出招聲。 */
export function voice(v: VoiceId, line: VoiceLine): SfxName {
  const name = `vo-${v}-${line}`;
  return (name in variants ? name : `vo-${v}-attack`) as SfxName;
}
