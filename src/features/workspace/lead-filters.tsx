import { useCopy } from '@/i18n/provider';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../auth/components/icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Copy, FieldLabel, SelectField } from '../auth/components/ui';
import { SelectionSheet } from '../auth/components/selection-sheet';
import { colors } from '../auth/theme';
import { ActionIcon, Glyph, RequestError } from './components';
import { stages, type Lead } from './domain';

export type FilterOption = { value: string; label: string };
export function filterStage(value: unknown) { return typeof value === 'string' && stages.some(s => s.value === value) ? value : ''; }
export function filterCampaign(value: unknown) { return typeof value === 'string' && /^\d+$/.test(value) ? value : ''; }
export function leadFilterHref(path: '/freelancer/leads' | '/freelancer/leads/filters', stage: string, campaign: string) {
  return { pathname: path, params: { stage, campaign } };
}
export function campaignChoices(leads: Lead[]): FilterOption[] {
  return Array.from(new Map(leads.filter(l => !l.deletedAt).map(l => [l.campaignId, { value: String(l.campaignId), label: l.campaignName || `Campaign ${l.campaignId}` }])).values());
}
export function FilterChoices({ label, options, value, onChange, rows = false }: { label: string; options: FilterOption[]; value: string; onChange: (value: string) => void; rows?: boolean }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.choices, rows && styles.list]}>{options.map(option => {
    const selected = value === option.value;
    return <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => onChange(option.value)} style={({ pressed }) => [styles.choice, rows && styles.rowChoice, selected && (rows ? styles.selectedRow : styles.selected), pressed && { opacity: 0.7 }]}>{selected && !rows && <Icon name="check" size={16} color={colors.surface} />}<Copy weight={selected ? 'semibold' : 'regular'} style={[styles.choiceLabel, rows && { flex: 1 }, selected && !rows && { color: colors.surface }]}>{option.label}</Copy>{rows && <View style={[styles.radio, selected && { borderColor: colors.brand, backgroundColor: colors.brand }]}>{selected && <View style={styles.radioDot} />}</View>}</Pressable>;
  })}</View>;
}
export function LeadFilters({ stage, campaign, campaigns, onApply, initiallyOpen = false, onClose, loading = false, error, onRetry }: { stage: string; campaign: string; campaigns: FilterOption[]; onApply: (stage: string, campaign: string) => void; initiallyOpen?: boolean; onClose?: () => void; loading?: boolean; error?: string; onRetry?: () => void }) {
  const t = useCopy();
  const [open, setOpen] = useState(initiallyOpen);
  const [sessionKey, setSessionKey] = useState(0);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [bodyHeight, setBodyHeight] = useState(0);
  const sheetHeight = Math.min(height * 0.75, Math.max(260, bodyHeight + 182 + insets.bottom));
  const [draftStage, setDraftStage] = useState(stage);
  const [draftCampaign, setDraftCampaign] = useState(campaign);
  const count = Number(Boolean(stage)) + Number(Boolean(campaign));
  function close() { setOpen(false); onClose?.(); }
  return <>
    <View style={styles.header}><Copy accessibilityRole="header" weight="bold" style={styles.heading}>{t("Your submitted leads")}</Copy><Pressable accessibilityRole="button" accessibilityLabel={t("Filters")} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => { setDraftStage(stage); setDraftCampaign(campaign); setSessionKey(key => key + 1); setOpen(true); }} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.7 }]}><Glyph name="filter" size={18} /><Copy weight="semibold" style={{ fontSize: 13 }}>{t("Filters")}{count ? ` · ${count}` : ''}</Copy></Pressable></View>
    <SelectionSheet visible={open} onClose={close} sheetHeight={sheetHeight}>
      <View style={styles.sheetHeader}><Copy accessibilityRole="header" weight="bold" style={{ flex: 1, fontSize: 22, lineHeight: 30 }}>{t("Filters")}</Copy><ActionIcon label={t("Close filters")} onPress={close}><Icon name="close" size={22} /></ActionIcon></View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} onContentSizeChange={(_, height) => setBodyHeight(Math.ceil(height))} contentContainerStyle={{ gap: 18 }}>
        <RequestError message={error} onRetry={onRetry} />
        <View style={{ gap: 12 }}><FieldLabel label={t("Status")} /><FilterChoices label={t("Status")} options={[{ value: '', label: t("All statuses") }, ...stages.map(stage => ({ ...stage, label: t(stage.label) }))]} value={draftStage} onChange={setDraftStage} /></View>
        <View style={{ gap: 6 }}><FieldLabel label={t("Campaign")} /><SelectField compact key={sessionKey} label={t("Campaign")} hideLabel value={draftCampaign} options={[{ value: '', label: t("All campaigns") }, ...campaigns]} onChange={setDraftCampaign} presentation="inline" searchable={campaigns.length > 5} disabled={loading} /></View>
      </ScrollView>
      <View style={styles.sheetActions}><View style={{ width: 100 }}><Button label={t("Reset")} accessibilityLabel={t("Reset filters")} compact variant="secondary" onPress={() => { setDraftStage(''); setDraftCampaign(''); setSessionKey(key => key + 1); }} /></View><View style={{ flex: 1 }}><Button label={t("Show results")} compact variant="primary" disabled={loading || Boolean(error)} onPress={() => { onApply(draftStage, draftCampaign); close(); }} /></View></View>
    </SelectionSheet>
  </>;
}
const styles = StyleSheet.create({
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heading: { flex: 1, fontSize: 16, lineHeight: 22 },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 10 },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { minHeight: 44, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.soft },
  list: { flexDirection: 'column', gap: 0, borderTopWidth: 1, borderTopColor: colors.border },
  rowChoice: { width: '100%', minHeight: 52, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: 'transparent', justifyContent: 'space-between' },
  selectedRow: { backgroundColor: colors.soft },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.surface },
  choiceLabel: { fontSize: 13, lineHeight: 20, flexShrink: 1 },
});
