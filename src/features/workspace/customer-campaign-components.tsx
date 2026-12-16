import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Copy, FieldError } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { Icon, type IconName } from '../auth/components/icon';
import { Badge, Card, Empty, LeadRow, s } from './components';
import { date, label, reward, type Campaign, type Lead, type Payment } from './domain';

export function CampaignAction({ label, onPress, busy = false, secondary = false, danger = false, small = false }: {
  label: string; onPress: () => void; busy?: boolean; secondary?: boolean; danger?: boolean; small?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} accessibilityState={{ disabled: busy, busy }} onPress={onPress} style={({ pressed }) => [cs.action, secondary && cs.secondary, danger && cs.danger, small && { minHeight: 40 }, pressed && s.pressed]}>
    {busy ? <ActivityIndicator color={secondary ? colors.brand : colors.surface} /> : <Copy weight="bold" style={{ fontSize: small || secondary ? 13 : 14, lineHeight: 20, color: secondary ? colors.brand : colors.surface }}>{label}</Copy>}
  </Pressable>;
}
export function CampaignPaymentRow({ payment: p, onPress }: { payment: Payment; onPress: () => void }) {
  const available = p.campaignAvailable !== false;
  return <Card onPress={available ? onPress : undefined} label={`View campaign for ${p.campaignName}`} style={{ gap: 12, padding: 16 }}>
    <View style={s.row}><Copy weight="bold" style={{ fontSize: 15, lineHeight: 22, flex: 1 }}>{p.campaignName}</Copy><Badge>Completed</Badge></View>
    <Copy tone="muted" style={{ fontSize: 13, lineHeight: 20 }}>{label(p.campaignType.toLowerCase())} campaign · {p.paymentMethod === 'CARD_DEMO' ? 'Card (demo)' : 'Demo payment'}</Copy>
    <View style={[s.row, { borderTopWidth: 1, borderTopColor: colors.soft, paddingTop: 12 }]}><Copy tone="muted" style={{ fontSize: 12, lineHeight: 18, flex: 1 }}>{date(p.createdAt)}</Copy><Copy weight="semibold" style={{ fontSize: 12, lineHeight: 18 }}>{available ? 'View campaign' : 'Campaign removed'}</Copy>{available && <Icon name="arrow-right" size={16} />}</View>
  </Card>;
}
export function CampaignDeleteLink({ onPress, busy = false }: { onPress: () => void; busy?: boolean }) {
  return <Button compact smallLabel loading={busy} variant="danger" label="Delete" accessibilityLabel="Delete campaign" onPress={onPress} />;
}
export function CampaignCounts({ children, compact = false }: PropsWithChildren<{ compact?: boolean }>) {
  return <View style={[cs.countPanel, compact && { padding: 12 }]}>{children}</View>;
}
export function CampaignMetric({ label, value, hint, icon }: { label: string; value: number | string; hint?: string; icon: IconName }) {
  return <View style={cs.countMetric}><View style={cs.countFigure}><View style={cs.countIcon}><Icon name={icon} size={18} /></View><Copy weight="bold" style={{ fontSize: 28, lineHeight: 36 }}>{String(value).padStart(2, '0')}</Copy></View><Copy weight="semibold" style={{ fontSize: 12, lineHeight: 18 }}>{label}</Copy>{hint && <Copy tone="muted" style={{ fontSize: 12, lineHeight: 18 }}>{hint}</Copy>}</View>;
}
export function CampaignTabs({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) {
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8 }}>{options.map(option => <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: option.value === value }} aria-selected={option.value === value} hitSlop={{ top: 5, bottom: 5 }} onPress={() => onChange(option.value)} style={[cs.tab, option.value === value && { backgroundColor: colors.brand }]}><Copy weight="bold" style={{ fontSize: 12, lineHeight: 17, color: option.value === value ? colors.surface : colors.brand }}>{option.label}</Copy></Pressable>)}</View>;
}
export function CampaignInformation({ title, children, onPress }: PropsWithChildren<{ title: string; onPress?: () => void }>) {
  return <Card onPress={onPress} style={cs.information}><Copy weight="medium" tone="muted" style={cs.metricLabel}>{title}</Copy><Copy weight="semibold" style={{ fontSize: 14, lineHeight: 20 }}>{children}</Copy></Card>;
}
export function CampaignSummary({ campaign: c, onPress, compact = false }: { campaign: Campaign; onPress: () => void; compact?: boolean }) {
  const draft = c.lifecycle === 'DRAFT';
  const hasReward = c.rewardKind === 'PERCENTAGE' ? Boolean(c.percentageRate) : c.fixedAmount != null;
  if (compact) return <Card onPress={onPress} label={`View ${c.name || 'Untitled campaign'}`} style={{ padding: 16, gap: 10, borderColor: colors.soft }}>
    <View style={cs.row}><Copy weight="semibold" style={[cs.caption, cs.grow, { color: colors.brand }]}>{draft ? 'DRAFT' : c.lifecycle === 'INACTIVE' ? 'PAUSED' : c.lifecycle}</Copy><Copy tone="muted" style={cs.caption}>{draft ? 'Not published' : c.closesAt ? `Closes ${date(c.closesAt)}` : 'No closing date'}</Copy></View>
    <Copy weight="bold" numberOfLines={2} style={{ fontSize: 16, lineHeight: 24 }}>{c.name || 'Untitled campaign'}</Copy>
    <View style={cs.row}><Copy weight="semibold" style={[cs.meta, cs.grow]}>{draft ? 'Continue your draft' : `${c.leadCount ?? 0} leads`}</Copy>{!draft && <Copy tone="muted" style={cs.meta}>{c.wonCount ?? 0} closed</Copy>}<Icon name="arrow-right" size={18} /></View>
  </Card>;
  return <Card onPress={onPress} label={`View ${c.name || 'Untitled campaign'}`} style={cs.summary}>
    <View style={cs.row}><Copy weight="bold" style={[cs.caption, cs.grow, { color: colors.brand }]}>{draft ? 'DRAFT' : `${c.lifecycle === 'INACTIVE' ? 'PAUSED' : c.lifecycle} · ${c.isFeatured ? 'FEATURED' : 'STANDARD'}`}</Copy><Copy weight="medium" tone="muted" style={cs.caption}>{draft ? 'Not published' : c.closesAt ? date(c.closesAt) : 'No closing date'}</Copy></View>
    <Copy weight="bold" style={{ fontSize: 18, lineHeight: 26 }}>{c.name || 'Untitled campaign'}</Copy>
    <Copy weight="medium" tone="muted" style={cs.meta}>{campaignLocation(c, true)}</Copy>
    <View style={cs.row}><Copy weight="bold" style={[cs.meta, cs.grow]}>{draft ? 'No leads yet' : `${c.leadCount ?? 0} leads`}</Copy><Copy weight="medium" tone="muted" style={cs.meta}>{draft ? 'Continue your draft' : `${c.wonCount ?? 0} closed`}</Copy></View>
    <View style={s.progress}><View style={[s.progressFill, { width: `${Math.min(100, Math.max(0, ((c.leadCount ?? 0) / (c.monthlyQualifiedLeadTarget || 1)) * 100))}%` }]} /></View>
    <View style={[cs.row, { alignItems: 'flex-start' }]}><Copy weight="medium" tone="muted" style={[cs.caption, cs.grow]}>{draft ? 'Complete goals & rewards' : `${c.leadCount ?? 0} of ${c.monthlyQualifiedLeadTarget ?? 0} monthly target`}</Copy><Copy weight="bold" style={[cs.caption, { color: colors.brand, flexShrink: 1, textAlign: 'right' }]}>{hasReward ? `${reward(c)} / closed lead` : 'Reward not set'}</Copy></View>
  </Card>;
}
export function campaignLocation(c: Campaign, category = false) {
  const countries = (c.countryCodes ?? []).map(code => code === 'AE' ? 'UAE' : code).join(', ');
  const location = [c.region, countries].filter(Boolean).join(', ');
  return [category ? label(c.category) : '', location].filter(Boolean).join(' · ');
}
export function CampaignEmpty() {
  return <><Empty title="Your first campaign starts here" detail="Write a clear brief, set your referral reward, and let freelancers introduce your next customer." /><CampaignInformation title="A simple start">Campaign details → Goals & rewards → Review → Checkout</CampaignInformation><Copy weight="medium" tone="muted" style={cs.body}>Your drafts and published campaigns will appear here.</Copy></>;
}
export function CampaignLead({ lead, onPress }: { lead: Lead; onPress: () => void }) {
  return <LeadRow lead={lead} customer onPress={onPress} />;
}
export function CampaignConfirmation({ kind, name, busy, error, onClose, onConfirm }: { kind: 'pause' | 'delete' | null; name?: string | null; busy: boolean; error: string; onClose: () => void; onConfirm: () => void }) {
  const deleting = kind === 'delete';
  return <Modal visible={Boolean(kind)} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}><View style={cs.backdrop}><View style={cs.dialog} accessibilityViewIsModal><ScrollView contentContainerStyle={{ gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><Copy accessibilityRole="header" weight="bold" style={{ fontSize: 22, lineHeight: 31 }}>{deleting ? 'Delete this campaign?' : 'Pause this campaign?'}</Copy><Copy weight="medium" tone="muted" style={{ fontSize: 14, lineHeight: 20 }}>{deleting ? `${name} will be removed from your campaign list. Review this action before continuing.` : `New introductions will stop while ${name} is paused. You can activate it again later.`}</Copy><FieldError message={error} /><CampaignAction label={deleting ? 'Delete campaign' : 'Pause campaign'} danger={deleting} busy={busy} onPress={onConfirm} /><CampaignAction label="Cancel" secondary small busy={busy} onPress={onClose} /></ScrollView></View></View></Modal>;
}
export const cs = StyleSheet.create({
  actionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  actionCell: { flex: 1, minWidth: 0 },
  countPanel: { flexDirection: 'row', gap: 16, padding: 16, borderRadius: 20, backgroundColor: colors.soft },
  countMetric: { flex: 1, minWidth: 0, gap: 4, paddingVertical: 4 },
  countFigure: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  countIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, grow: { flex: 1, minWidth: 0 }, body: { fontSize: 14, lineHeight: 22 }, caption: { fontSize: 12, lineHeight: 18 }, meta: { fontSize: 12, lineHeight: 17 },
  metricLabel: { fontSize: 12, lineHeight: 18 },
  tab: { flex: 1, minHeight: 34, borderRadius: 17, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  information: { padding: 16, gap: 4, borderColor: colors.soft }, summary: { padding: 20, gap: 12, borderColor: colors.soft, boxShadow: '0 4px 8px #102F2812' },
  empty: { borderWidth: 0, padding: 24, gap: 16 },
  action: { minHeight: 48, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand }, secondary: { backgroundColor: colors.soft }, danger: { backgroundColor: '#BA3D35' },
  backdrop: { flex: 1, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: '#BFC2C0' }, dialog: { width: '100%', maxWidth: 362, maxHeight: '85%', padding: 24, borderRadius: 20, backgroundColor: colors.surface, transform: [{ translateY: -20 }] },
});
