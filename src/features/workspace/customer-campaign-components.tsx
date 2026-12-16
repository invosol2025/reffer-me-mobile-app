import { LocalizedView } from '@/i18n/localized-view';
import { useWorkspaceFormat } from './use-workspace-format';
import { useCopy } from '@/i18n/provider';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Copy, FieldError } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { Card, Empty, LeadRow, s } from './components';
import { label, type Campaign, type Lead } from './domain';

export function CampaignAction({ label, onPress, busy = false, secondary = false, danger = false, small = false }: {
  label: string; onPress: () => void; busy?: boolean; secondary?: boolean; danger?: boolean; small?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} accessibilityState={{ disabled: busy, busy }} onPress={onPress} style={({ pressed }) => [cs.action, secondary && cs.secondary, danger && cs.danger, small && { minHeight: 40 }, pressed && s.pressed]}>
    {busy ? <ActivityIndicator color={secondary ? colors.brand : colors.surface} /> : <Copy weight="bold" style={{ fontSize: small || secondary ? 13 : 14, lineHeight: 20, color: secondary ? colors.brand : colors.surface }}>{label}</Copy>}
  </Pressable>;
}
export function CampaignDeleteLink({ onPress }: { onPress: () => void }) {
  const t = useCopy();
  return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={{ top: 12, bottom: 12 }} style={{ alignSelf: 'flex-start', minHeight: 24, justifyContent: 'center' }}><Copy weight="bold" style={{ fontSize: 12, lineHeight: 17, color: '#BA3D35' }}>{t("Delete campaign")}</Copy></Pressable>;
}
export function CampaignMetric({ label, value, hint }: { label: string; value: number; hint: string }) {
  return <Card style={cs.metric}><Copy weight="medium" tone="muted" style={cs.metricLabel}>{label}</Copy><Copy weight="bold" style={cs.metricValue}>{String(value).padStart(2, '0')}</Copy><Copy weight="medium" tone="muted" style={cs.caption}>{hint}</Copy></Card>;
}
export function CampaignTabs({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) {
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8 }}>{options.map(option => <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: option.value === value }} aria-selected={option.value === value} hitSlop={{ top: 5, bottom: 5 }} onPress={() => onChange(option.value)} style={[cs.tab, option.value === value && { backgroundColor: colors.brand }]}><Copy weight="bold" style={{ fontSize: 12, lineHeight: 17, color: option.value === value ? colors.surface : colors.brand }}>{option.label}</Copy></Pressable>)}</View>;
}
export function CampaignInformation({ title, children, onPress }: PropsWithChildren<{ title: string; onPress?: () => void }>) {
  return <Card onPress={onPress} style={cs.information}><Copy weight="medium" tone="muted" style={cs.metricLabel}>{title}</Copy><Copy weight="semibold" style={{ fontSize: 14, lineHeight: 20 }}>{children}</Copy></Card>;
}
export function CampaignSummary({ campaign: c, onPress }: { campaign: Campaign; onPress: () => void }) {
  const { date, reward } = useWorkspaceFormat();
  const t = useCopy();
  const draft = c.lifecycle === 'DRAFT';
  const hasReward = c.rewardKind === 'PERCENTAGE' ? Boolean(c.percentageRate) : c.fixedAmount != null;
  return <Card onPress={onPress} label={t("View {value1}", { value1: c.name || 'Untitled campaign' })} style={cs.summary}>
    <View style={cs.row}><Copy weight="bold" style={[cs.caption, cs.grow, { color: colors.brand }]}>{draft ? t("DRAFT") : `${t(c.lifecycle === 'INACTIVE' ? 'PAUSED' : c.lifecycle)} · ${t(c.isFeatured ? 'FEATURED' : 'STANDARD')}`}</Copy><Copy weight="medium" tone="muted" style={cs.caption}>{draft ? t("Not published") : c.closesAt ? date(c.closesAt) : t("No closing date")}</Copy></View>
    <Copy weight="bold" style={{ fontSize: 18, lineHeight: 26 }}>{c.name || t("Untitled campaign")}</Copy>
    <Copy weight="medium" tone="muted" style={cs.meta}>{campaignLocation(c, true)}</Copy>
    <View style={cs.row}><Copy weight="bold" style={[cs.meta, cs.grow]}>{draft ? t("No leads yet") : t("{value1} leads", { value1: c.leadCount ?? 0 })}</Copy><Copy weight="medium" tone="muted" style={cs.meta}>{draft ? t("Continue your draft") : t("{value1} closed", { value1: c.wonCount ?? 0 })}</Copy></View>
    <View style={s.progress}><View style={[s.progressFill, { width: `${Math.min(100, Math.max(0, ((c.leadCount ?? 0) / (c.monthlyQualifiedLeadTarget || 1)) * 100))}%` }]} /></View>
    <View style={[cs.row, { alignItems: 'flex-start' }]}><Copy weight="medium" tone="muted" style={[cs.caption, cs.grow]}>{draft ? t("Complete goals & rewards") : t("{value1} of {value2} monthly target", { value1: c.leadCount ?? 0, value2: c.monthlyQualifiedLeadTarget ?? 0 })}</Copy><Copy weight="bold" style={[cs.caption, { color: colors.brand, flexShrink: 1, textAlign: 'right' }]}>{hasReward ? t("{value1} / closed lead", { value1: reward(c) }) : t("Reward not set")}</Copy></View>
  </Card>;
}
export function campaignLocation(c: Campaign, category = false) {
  const countries = (c.countryCodes ?? []).map(code => code === 'AE' ? 'UAE' : code).join(', ');
  const location = [c.region, countries].filter(Boolean).join(', ');
  return [category ? label(c.category) : '', location].filter(Boolean).join(' · ');
}
export function CampaignEmpty() {
  const t = useCopy();
  return <><Empty title={t("Your first campaign starts here")} detail={t("Write a clear brief, set your referral reward, and let freelancers introduce your next customer.")} /><CampaignInformation title={t("A simple start")}>{['Campaign details', 'Goals & rewards', 'Review', 'Checkout'].map(step => t(step)).join(' → ')}</CampaignInformation><Copy weight="medium" tone="muted" style={cs.body}>{t("Your drafts and published campaigns will appear here.")}</Copy></>;
}
export function CampaignLead({ lead, onPress }: { lead: Lead; onPress: () => void }) {
  return <LeadRow lead={lead} customer onPress={onPress} />;
}
export function CampaignConfirmation({ kind, name, busy, error, onClose, onConfirm }: { kind: 'pause' | 'delete' | null; name?: string | null; busy: boolean; error: string; onClose: () => void; onConfirm: () => void }) {
  const t = useCopy();
  const deleting = kind === 'delete';
  return <Modal visible={Boolean(kind)} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}><LocalizedView style={cs.backdrop}><View style={cs.dialog} accessibilityViewIsModal><ScrollView contentContainerStyle={{ gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><Copy accessibilityRole="header" weight="bold" style={{ fontSize: 22, lineHeight: 31 }}>{deleting ? t("Delete this campaign?") : t("Pause this campaign?")}</Copy><Copy weight="medium" tone="muted" style={{ fontSize: 14, lineHeight: 20 }}>{deleting ? t("{value1} will be removed from your campaign list. Review this action before continuing.", { value1: name }) : t("New introductions will stop while {value1} is paused. You can activate it again later.", { value1: name })}</Copy><FieldError message={error} /><CampaignAction label={deleting ? t("Delete campaign") : t("Pause campaign")} danger={deleting} busy={busy} onPress={onConfirm} /><CampaignAction label={t("Cancel")} secondary small busy={busy} onPress={onClose} /></ScrollView></View></LocalizedView></Modal>;
}
export const cs = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, grow: { flex: 1, minWidth: 0 }, body: { fontSize: 13, lineHeight: 18 }, caption: { fontSize: 10, lineHeight: 14 }, meta: { fontSize: 12, lineHeight: 17 },
  metric: { flex: 1, minWidth: 0, padding: 16, gap: 4, minHeight: 104, paddingBottom: 11, borderColor: colors.soft }, metricLabel: { fontSize: 11, lineHeight: 16 }, metricValue: { fontSize: 26, lineHeight: 37 },
  tab: { flex: 1, minHeight: 34, borderRadius: 17, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  information: { padding: 16, gap: 4, borderColor: colors.soft }, summary: { padding: 20, gap: 12, borderColor: colors.soft, boxShadow: '0 4px 8px #102F2812' },
  empty: { borderWidth: 0, padding: 24, gap: 16 }, hero: { minHeight: 160, backgroundColor: colors.dark, padding: 24, gap: 8, borderRadius: 20 },
  action: { minHeight: 48, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand }, secondary: { backgroundColor: colors.soft }, danger: { backgroundColor: '#BA3D35' },
  backdrop: { flex: 1, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: '#BFC2C0' }, dialog: { width: '100%', maxWidth: 362, maxHeight: '85%', padding: 24, borderRadius: 20, backgroundColor: colors.surface, transform: [{ translateY: -20 }] },
});
