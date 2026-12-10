import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useId, type PropsWithChildren, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useAuth } from '../auth/auth-context';
import { Copy, FieldError } from '../auth/components/ui';
import { Icon } from '../auth/components/icon';
import { StatusDialog } from '../auth/components/status-dialog';
import { colors, fonts } from '../auth/theme';
import { date, initials, label, reward, stageLabel, type Campaign, type Lead, type Role } from './domain';

export const go = (path: string) => router.push(path as Href);
const icons = {
  discover: require('../../../assets/workspace/compass.svg'), saved: require('../../../assets/workspace/bookmark.svg'),
  leads: require('../../../assets/workspace/users.svg'), wallet: require('../../../assets/workspace/wallet.svg'),
  settings: require('../../../assets/workspace/settings.svg'), overview: require('../../../assets/workspace/grid.svg'),
  campaigns: require('../../../assets/workspace/campaign.svg'), pipeline: require('../../../assets/workspace/pipeline.svg'),
  bell: require('../../../assets/workspace/bell.svg'), search: require('../../../assets/workspace/search.svg'),
  referral: require('../../../assets/workspace/hero-link.svg'),
  filter: require('../../../assets/workspace/filter.svg'),
  'bookmark-filled': require('../../../assets/workspace/bookmark-filled.svg'),
};
export type WorkspaceIcon = keyof typeof icons;
export function Glyph({ name, active = true, size = 24 }: { name: WorkspaceIcon; active?: boolean; size?: number }) {
  return <Image source={icons[name]} tintColor={active ? colors.brand : colors.muted} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
}
export function ActionIcon({ children, label: name, onPress }: PropsWithChildren<{ label: string; onPress: () => void }>) {
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => [s.iconButton, pressed && s.pressed]}>{children}</Pressable>;
}
export function Workspace({ role, title, greeting = false, active, children, footer, action, refreshing = false, onRefresh, onBack }: PropsWithChildren<{
  role: Role; title: string; greeting?: boolean; active: string; footer?: ReactNode; action?: ReactNode;
  refreshing?: boolean; onRefresh?: () => void; onBack?: () => void;
}>) {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const tabs: { key: string; text: string; path: string; icon: WorkspaceIcon }[] = role === 'freelancer'
    ? [{ key: 'discover', text: 'Discover', path: 'discover', icon: 'discover' }, { key: 'saved', text: 'Saved', path: 'campaigns', icon: 'saved' }, { key: 'leads', text: 'Leads', path: 'leads', icon: 'leads' }, { key: 'wallet', text: 'Wallet', path: 'earnings', icon: 'wallet' }, { key: 'settings', text: 'Settings', path: 'settings', icon: 'settings' }]
    : [{ key: 'overview', text: 'Overview', path: 'overview', icon: 'overview' }, { key: 'campaigns', text: 'Campaigns', path: 'campaigns', icon: 'campaigns' }, { key: 'leads', text: 'Leads', path: 'leads', icon: 'pipeline' }, { key: 'payments', text: 'Payments', path: 'payments', icon: 'wallet' }];
  return <View style={s.screen}><View style={[s.shell, { paddingTop: Math.max(insets.top, 62) }]}>
    <View style={s.header}>
      {!greeting && <ActionIcon label="Go back" onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.replace(`/${role}/${role === 'freelancer' ? 'discover' : 'overview'}` as Href))}><Icon name="arrow-left" size={18} /></ActionIcon>}
      <Copy weight="bold" accessibilityRole="header" style={[s.headerTitle, greeting && { fontSize: role === 'freelancer' ? 30 : 22, lineHeight: role === 'freelancer' ? 40 : 30 }]}>{title}</Copy>
      {action ?? <>{role === 'customer' && <ActionIcon label="Notifications" onPress={() => go('/customer/notifications')}><Glyph name="bell" size={20} active={false} /></ActionIcon>}{(role === 'customer' || greeting) && <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => go(`/${role}/profile`)} style={s.avatar}><Copy weight="bold" style={{ fontSize: 14 }}>{initials(session?.profile.fullName)}</Copy></Pressable>}</>}
    </View>
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView style={s.flex} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} /> : undefined}>{children}</ScrollView>
    {footer && <View style={s.footer}>{footer}</View>}
    </KeyboardAvoidingView>
    <View style={[s.tabs, role === 'freelancer' && s.freelancerTabs, { paddingBottom: Math.max(insets.bottom, 18) }]} accessibilityRole="tablist" accessibilityLabel={`${role} navigation`}>
      {tabs.map(tab => <Pressable key={tab.key} accessibilityRole="tab" accessibilityLabel={tab.text} accessibilityState={{ selected: active === tab.key }} aria-selected={active === tab.key} onPress={() => router.replace(`/${role}/${tab.path}` as Href)} style={s.tab}>
        <View style={[s.indicator, active === tab.key && { backgroundColor: colors.brand }]} /><Glyph name={tab.icon} active={active === tab.key} /><Copy weight={active === tab.key ? 'bold' : 'medium'} style={{ fontSize: 12, lineHeight: 17, color: active === tab.key ? colors.brand : colors.muted }}>{tab.text}</Copy>
      </Pressable>)}
    </View>
  </View></View>;
}
export function Hero({ eyebrow, title, subtitle, link = true, compact = false }: { eyebrow: string; title: string; subtitle?: string; link?: boolean; compact?: boolean }) {
  const id = useId().replace(/:/g, '');
  return <View style={[s.hero, title.includes('\n') && link === false && eyebrow === 'EXPLORE CAMPAIGNS' && { minHeight: 184 }]}>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} aria-hidden><Defs><RadialGradient id={id} cx="88%" cy="16%" rx="48%" ry="105%"><Stop offset="0" stopColor="#D8F36A" stopOpacity="0.25" /><Stop offset="1" stopColor="#102F28" stopOpacity="0" /></RadialGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    <Copy weight="bold" style={s.eyebrow}>{eyebrow}</Copy><Copy weight="bold" style={[s.heroTitle, compact && { fontSize: 22, lineHeight: 30 }]}>{title}</Copy>{subtitle && <Copy weight="medium" style={s.heroSubtitle}>{subtitle}</Copy>}{link && <View style={s.heroLink}><Image source={icons.referral} tintColor={colors.accent} style={{ width: 24, height: 20 }} contentFit="contain" accessible={false} /></View>}
  </View>;
}
export function Section({ title, action, children, compact = false }: PropsWithChildren<{ title: string; action?: ReactNode; compact?: boolean }>) {
  return <View style={[s.section, compact && { gap: 12 }]}><View style={s.row}><Copy weight="bold" accessibilityRole="header" style={[s.sectionTitle, compact && { fontSize: 14, lineHeight: 20 }]}>{title}</Copy>{action}</View>{children}</View>;
}
export function Card({ children, style, onPress, label: accessibilityLabel }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }>) {
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [s.card, style, pressed && s.pressed]}>{children}</Pressable> : <View style={[s.card, style]}>{children}</View>;
}
export function Badge({ children, featured = false }: PropsWithChildren<{ featured?: boolean }>) { return <View style={[s.badge, featured && { backgroundColor: colors.accent }]}><Copy weight="semibold" style={s.badgeText}>{children}</Copy></View>; }
export function Muted({ children }: PropsWithChildren) { return <Copy tone="muted" weight="medium" style={s.small}>{children}</Copy>; }
export function TextLink({ children, onPress }: PropsWithChildren<{ onPress: () => void }>) { return <Pressable accessibilityRole="button" onPress={onPress} style={s.textLink}><Copy weight="bold" style={s.small}>{children}</Copy></Pressable>; }
export function Detail({ title, children, onPress }: PropsWithChildren<{ title: string; onPress?: () => void }>) { return <Card onPress={onPress}><Muted>{title}</Muted><Copy weight="semibold" style={{ fontSize: 14, lineHeight: 21 }}>{children}</Copy></Card>; }
export function Metric({ label: name, value, hint }: { label: string; value: string | number; hint: string }) { return <Card style={s.metric}><Copy tone="muted" style={{ fontSize: 11, lineHeight: 16 }}>{name}</Copy><Copy weight="bold" style={s.metricValue}>{value}</Copy><Copy tone="muted" style={{ fontSize: 11, lineHeight: 16 }}>{hint}</Copy></Card>; }
export function Search({ value, onChange, placeholder, onFilter }: { value: string; onChange: (value: string) => void; placeholder: string; onFilter?: () => void }) { return <View style={s.search}><Glyph name="search" size={23} /><TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={colors.muted} value={value} onChangeText={onChange} style={s.searchInput} />{onFilter && <ActionIcon label="Filter campaigns" onPress={onFilter}><Glyph name="filter" size={20} /></ActionIcon>}</View>; }
export function Tabs({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) { return <View style={s.segmented} accessibilityRole="tablist">{options.map(option => <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: value === option.value }} aria-selected={value === option.value} onPress={() => onChange(option.value)} style={[s.segment, value === option.value && { backgroundColor: colors.brand }]}><Copy weight="bold" style={{ fontSize: 12, color: value === option.value ? colors.surface : colors.brand }}>{option.label}</Copy></Pressable>)}</View>; }
export function Tag({ label: name, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: selected }} aria-checked={selected} onPress={onPress} style={[s.tag, selected && { backgroundColor: colors.brand }]}><Copy weight="bold" style={{ fontSize: 12, color: selected ? colors.surface : colors.brand }}>{name}</Copy>{selected ? <Icon name="check" size={17} color={colors.surface} /> : <Copy weight="bold" style={{ fontSize: 22, lineHeight: 22 }}>+</Copy>}</Pressable>; }
export function Check({ label: name, checked, onChange }: { label: string; checked: boolean; onChange: (next: boolean) => void }) { return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} onPress={() => onChange(!checked)} style={s.checkRow}><View style={[s.checkbox, checked && { backgroundColor: colors.brand }]}>{checked && <Icon name="check" size={14} color={colors.surface} />}</View><Copy style={{ fontSize: 13, flex: 1 }}>{name}</Copy></Pressable>; }
export function CampaignCard({ campaign: c, customer = false, onFavourite, onPress }: { campaign: Campaign; customer?: boolean; onFavourite?: () => void; onPress: () => void }) {
  return <Card style={[s.campaignCard, customer && { gap: 10 }]}>
    {!customer && <View style={s.row}><View style={s.companyLogo}><Copy weight="bold" style={{ fontSize: 14 }}>{initials(c.companyName)}</Copy></View><View style={s.flex}><Copy weight="bold" style={{ fontSize: 14 }}>{c.companyName}</Copy><View style={{ alignSelf: 'flex-start' }}><Badge>{label(c.category)}</Badge></View></View><ActionIcon label={c.isFavourite ? 'Unsave campaign' : 'Save campaign'} onPress={onFavourite ?? onPress}><Glyph name={c.isFavourite ? 'bookmark-filled' : 'saved'} active={Boolean(c.isFavourite)} size={22} /></ActionIcon></View>}
    <View style={s.row}><Copy tone="muted" weight="medium" style={{ fontSize: customer ? 10 : 12, lineHeight: customer ? 14 : 18 }}>{customer ? `${c.lifecycle}${c.isFeatured ? ' · FEATURED' : c.lifecycle === 'ACTIVE' ? ' · STANDARD' : ''}` : `Closes ${date(c.closesAt)}`}</Copy>{customer ? <Copy tone="muted" style={{ fontSize: 10, lineHeight: 14 }}>{c.lifecycle === 'DRAFT' ? 'Not published' : date(c.closesAt)}</Copy> : c.isFeatured ? <Badge featured>Featured</Badge> : null}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={`View ${c.name || 'Untitled campaign'}`} onPress={onPress} style={{ gap: customer ? 8 : 10 }}><Copy weight="bold" style={[s.campaignTitle, customer && { fontSize: 18, lineHeight: 25 }]}>{c.name || 'Untitled campaign'}</Copy><Copy tone="muted" weight="medium" style={{ fontSize: customer ? 12 : 14, lineHeight: customer ? 18 : 20 }}>{customer ? `${label(c.category)} · ${c.region || (c.countryCodes ?? []).join(', ')}` : c.productBrief}</Copy></Pressable>
    {customer && <><View style={s.row}><Copy weight="bold" style={s.small}>{c.leadCount ?? 0} leads</Copy><Muted>{c.wonCount ?? 0} closed</Muted></View><View style={s.progress}><View style={[s.progressFill, { width: `${Math.min(100, ((c.leadCount ?? 0) / (c.monthlyQualifiedLeadTarget || 1)) * 100)}%` }]} /></View></>}
    <View style={[s.row, s.cardBottom, customer && { borderTopWidth: 0, paddingTop: 6 }]}>{customer ? <><Muted>{c.lifecycle === 'DRAFT' ? 'Continue your draft' : `${c.leadCount ?? 0} of ${c.monthlyQualifiedLeadTarget ?? 0} monthly target`}</Muted><Copy weight="bold" style={[s.small, { flexShrink: 1 }]}>{c.fixedAmount ? `${reward(c)} / closed lead` : 'Reward not set'}</Copy></> : <><Copy weight="bold" style={{ fontSize: 22, color: colors.brand }}>{reward(c)}</Copy><Muted>Per qualified referral</Muted></>}</View>
  </Card>;
}
export function LeadCard({ lead, customer = false, onPress }: { lead: Lead; customer?: boolean; onPress: () => void }) { return <Card onPress={onPress} label={`View ${lead.fullName}`}><View style={s.row}><Copy weight="bold" style={{ fontSize: 16, flex: 1 }}>{lead.fullName}</Copy>{customer && <Copy style={{ fontSize: 10 }}>{stageLabel(lead.stage)}</Copy>}</View>{customer ? <><Muted>{lead.email || lead.phone}</Muted><Copy style={s.small}>{lead.campaignName}</Copy><Muted>Introduced {date(lead.createdAt)}</Muted></> : <Muted>{stageLabel(lead.stage)} · {lead.campaignName}</Muted>}</Card>; }
export function Empty({ title, detail }: { title: string; detail?: string }) { return <Card><Copy weight="semibold">{title}</Copy>{detail && <Muted>{detail}</Muted>}</Card>; }
export function Notice({ title, children }: PropsWithChildren<{ title: string }>) { return <View style={s.notice}><Copy weight="bold" style={{ fontSize: 14 }}>{title}</Copy><Muted>{children}</Muted></View>; }
export function Skeleton({ cards = 3 }: { cards?: number }) { return <View accessibilityRole="progressbar" accessibilityLabel="Loading content" style={{ gap: 16 }}><View style={[s.skeleton, { height: 150 }]} />{Array.from({ length: cards }, (_, i) => <View key={i} style={[s.card, { gap: 12 }]}><View style={[s.skeleton, { width: '68%', height: 18 }]} /><View style={[s.skeleton, { width: '90%', height: 12 }]} /><View style={[s.skeleton, { width: '48%', height: 12 }]} /></View>)}</View>; }
export function RequestError({ message, onRetry }: { message?: string; onRetry?: () => void }) { return message ? <View style={{ gap: 8 }}><FieldError message={message} />{onRetry && <TextLink onPress={onRetry}>Try again</TextLink>}</View> : null; }
export function Dialog({ visible, title, children, onClose, footer }: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void; footer?: ReactNode }>) { return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}><View style={s.backdrop}><View style={s.dialog} accessibilityViewIsModal><View style={s.row}><Copy weight="bold" accessibilityRole="header" style={{ fontSize: 21, flex: 1 }}>{title}</Copy><ActionIcon label="Close dialog" onPress={onClose}><Icon name="close" size={19} /></ActionIcon></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>{footer}</View></View></Modal>; }
export function Success({ title, message, visible, onClose, action = 'Done' }: { title: string; message: string; visible: boolean; onClose: () => void; action?: string }) { return <StatusDialog title={title} message={message} visible={visible} action={action} onAction={onClose} onClose={onClose} />; }
export const s = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: colors.background }, shell: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: { paddingHorizontal: 24, height: 56, flexDirection: 'row', alignItems: 'center', gap: 10 }, headerTitle: { fontSize: 22, lineHeight: 30, flex: 1 }, avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  content: { padding: 24, paddingTop: 14, gap: 18, paddingBottom: 24 }, metricsRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  iconButton: { minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' }, pressed: { opacity: 0.65 }, footer: { paddingHorizontal: 24, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#E8F0E9', backgroundColor: colors.background, gap: 8 },
  tabs: { minHeight: 84, flexDirection: 'row', backgroundColor: colors.soft, paddingTop: 5 }, freelancerTabs: { borderTopLeftRadius: 24, borderTopRightRadius: 24 }, tab: { flex: 1, alignItems: 'center', gap: 3, paddingTop: 6 }, indicator: { position: 'absolute', top: 0, height: 3, width: 37, borderRadius: 3 },
  hero: { backgroundColor: colors.dark, minHeight: 160, borderRadius: 20, padding: 24, paddingRight: 42, gap: 9, overflow: 'hidden', justifyContent: 'center' }, eyebrow: { color: colors.accent, fontSize: 11, lineHeight: 16 }, heroTitle: { color: colors.surface, fontSize: 26, lineHeight: 34 }, heroSubtitle: { color: colors.surface, fontSize: 12, lineHeight: 18 }, heroLink: { position: 'absolute', top: 24, right: 24 },
  section: { gap: 16 }, sectionTitle: { fontSize: 19, lineHeight: 27, flexShrink: 1 }, small: { fontSize: 12, lineHeight: 18 }, card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#E5EEEA', gap: 7 }, campaignCard: { padding: 20, gap: 16, boxShadow: '0 4px 14px rgba(16,47,40,0.07)' }, campaignTitle: { fontSize: 20, lineHeight: 28 },
  companyLogo: { width: 38, height: 38, backgroundColor: colors.soft, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, badge: { backgroundColor: colors.soft, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' }, badgeText: { fontSize: 11, lineHeight: 16, color: colors.brand }, cardBottom: { borderTopWidth: 1, borderTopColor: '#EDF2EF', paddingTop: 14 }, progress: { height: 4, borderRadius: 3, backgroundColor: colors.soft }, progressFill: { height: 4, borderRadius: 3, backgroundColor: colors.brand },
  metric: { flex: 1, minWidth: 0, padding: 14, gap: 4 }, metricValue: { fontSize: 26, lineHeight: 34 }, textLink: { minHeight: 30, justifyContent: 'center', alignSelf: 'flex-start' }, search: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: '#E5EEEA', minHeight: 48, gap: 10 }, searchInput: { flex: 1, minWidth: 0, paddingVertical: 12, fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  segmented: { flexDirection: 'row', gap: 8 }, segment: { flex: 1, minHeight: 36, borderRadius: 20, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }, tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.soft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 8 }, tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, checkRow: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 40 }, checkbox: { width: 19, height: 19, borderRadius: 5, borderWidth: 1, borderColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  notice: { padding: 16, backgroundColor: colors.soft, borderRadius: 20, gap: 8 }, skeleton: { backgroundColor: colors.soft, borderRadius: 12 }, backdrop: { flex: 1, backgroundColor: '#10231DEB', padding: 24, alignItems: 'center', justifyContent: 'center' }, dialog: { backgroundColor: colors.surface, borderRadius: 24, padding: 24, width: '100%', maxWidth: 402, maxHeight: '90%', gap: 20 }, successIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
