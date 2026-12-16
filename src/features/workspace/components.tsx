import { LocalizedView } from '@/i18n/localized-view';
import { useWorkspaceFormat } from './use-workspace-format';
import { useCopy } from '@/i18n/provider';
import { LanguageSelector } from '@/i18n/language-selector';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Children, useId, useState, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Button, Copy, FieldError, RequiredLabel } from '../auth/components/ui';
import { Icon, type IconName } from '../auth/components/icon';
import { BackButton } from '../auth/components/back-button';
import { StatusDialog } from '../auth/components/status-dialog';
import { colors, fonts, screenLayout } from '../auth/theme';
import { ProfileMenu } from './profile-menu';
import { activityLabel, initials, label, stageLabel, type Activity, type Campaign, type Lead, type Role } from './domain';

export const go = (path: string) => router.navigate(path as Href);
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
export function Glyph({ name, active = true, size = 24, color, tintColor }: { name: WorkspaceIcon; active?: boolean; size?: number; color?: string; tintColor?: string }) {
  return <Image source={icons[name]} tintColor={color ?? tintColor ?? (active ? colors.brand : colors.muted)} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
}
export function ActionIcon({ children, label: name, onPress, style }: PropsWithChildren<{ label: string; onPress: () => void; style?: StyleProp<ViewStyle> }>) {
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => [s.iconButton, style, pressed && s.pressed]}>{children}</Pressable>;
}
export function ActionRow({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  return <View testID={testID} style={{ flexDirection: 'row', gap: 8, alignItems: 'stretch' }}>{Children.toArray(children).map((child, index) => <View key={index} style={{ flex: 1, minWidth: 0 }}>{child}</View>)}</View>;
}
export function ContactActions({ onCall, onWhatsApp }: { onCall: () => void; onWhatsApp: () => void }) {
  const t = useCopy();
  return <View style={{ flexDirection: 'row', gap: 4 }}>{([{ icon: 'phone', label: t("Call"), onPress: onCall }, { icon: 'whatsapp', label: t("WhatsApp"), onPress: onWhatsApp }] as const).map(action => <Pressable key={action.icon} accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} style={({ pressed }) => [s.contactAction, pressed && s.pressed]}><View style={s.contactActionSurface}><Icon name={action.icon} size={20} /></View></Pressable>)}</View>;
}
export function AddAction({ onPress, label = 'Add', accessibilityLabel }: { onPress: () => void; label?: string; accessibilityLabel: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [s.addAction, pressed && s.pressed]}><Icon name="plus" size={16} /><Copy weight="semibold" style={{ fontSize: 13, lineHeight: 20 }}>{label}</Copy></Pressable>;
}
export function Workspace({ role, title, greeting = false, active, children, footer, footerDivider = true, action, refreshing = false, onRefresh, onBack, campaignLayout = false, scrollRef }: PropsWithChildren<{
  role: Role; title: string; greeting?: boolean; active: string; footer?: ReactNode; footerDivider?: boolean; action?: ReactNode;
  refreshing?: boolean; onRefresh?: () => void; onBack?: () => void; campaignLayout?: boolean; scrollRef?: Ref<ScrollViewInstance>;
}>) {
  const t = useCopy();
  const insets = useSafeAreaInsets();
  const navigationBottomPadding = Math.max(insets.bottom, 14);
  const [measuredNavigationHeight, setNavigationHeight] = useState(0);
  const navigationHeight = Math.max(measuredNavigationHeight, s.navigationDock.paddingTop + s.tabs.minHeight + navigationBottomPadding);
  const tabs: { key: string; text: string; path: string; icon: WorkspaceIcon }[] = role === 'freelancer'
    ? [{ key: 'discover', text: t("Discover"), path: 'discover', icon: 'discover' }, { key: 'saved', text: t("Saved"), path: 'campaigns', icon: 'saved' }, { key: 'leads', text: t("Leads"), path: 'leads', icon: 'leads' }, { key: 'wallet', text: t("Wallet"), path: 'earnings', icon: 'wallet' }, { key: 'settings', text: t("Settings"), path: 'settings', icon: 'settings' }]
    : [{ key: 'overview', text: t("Overview"), path: 'overview', icon: 'overview' }, { key: 'campaigns', text: t("Campaigns"), path: 'campaigns', icon: 'campaigns' }, { key: 'leads', text: t("Leads"), path: 'leads', icon: 'pipeline' }, { key: 'payments', text: t("Payments"), path: 'payments', icon: 'wallet' }];
  return <View style={s.screen}><View style={[s.shell, { paddingTop: campaignLayout ? Math.max(insets.top + 10, 72) : Math.max(insets.top, 62) }]}>
    <View style={[s.header, campaignLayout && { minHeight: 44, marginBottom: 16 }]}>
      {!greeting && <BackButton onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.replace(`/${role}/${role === 'freelancer' ? 'discover' : 'overview'}` as Href))} />}
      <Copy weight="bold" accessibilityRole="header" style={[s.headerTitle, greeting && { fontSize: role === 'freelancer' ? 30 : 22, lineHeight: role === 'freelancer' ? 40 : 30 }]}>{title}</Copy>
      {action}
      <LanguageSelector />
      <ProfileMenu role={role} />
    </View>
    <KeyboardAvoidingView style={[s.flex, s.scrollViewport, Boolean(footer) && { paddingBottom: navigationHeight }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView testID="workspace-content-scroll" ref={scrollRef} style={s.flex} contentContainerStyle={[s.content, campaignLayout && { paddingTop: 0, gap: 16 }, { paddingBottom: s.content.paddingBottom + (footer ? 0 : navigationHeight) }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} /> : undefined}>{children}</ScrollView>
    {footer && <View testID="workspace-fixed-actions" pointerEvents="box-none" style={[s.footer, footerDivider && s.footerDivider]}>{footer}</View>}
    </KeyboardAvoidingView>
    <View testID="workspace-navigation" onLayout={event => setNavigationHeight(current => Math.abs(current - event.nativeEvent.layout.height) > 0.5 ? event.nativeEvent.layout.height : current)} pointerEvents="box-none" style={[s.navigationDock, { paddingBottom: navigationBottomPadding }]}>
    <View style={s.tabs} accessibilityRole="tablist" accessibilityLabel={t("{value1} navigation", { value1: role })}>
      {tabs.map(tab => <Pressable key={tab.key} accessibilityRole="tab" accessibilityLabel={tab.text} accessibilityState={{ selected: active === tab.key }} aria-selected={active === tab.key} onPress={() => router.replace(`/${role}/${tab.path}` as Href)} style={({ pressed }) => [s.tab, pressed && s.pressed]}>
        <Glyph name={tab.icon} size={20} color={active === tab.key ? colors.accent : colors.soft} /><Copy weight={active === tab.key ? 'bold' : 'medium'} style={[s.tabLabel, { color: active === tab.key ? colors.accent : colors.soft }]}>{tab.text}</Copy>
      </Pressable>)}
    </View>
    </View>
  </View></View>;
}
export function WorkspaceBanner({ eyebrow, title, subtitle, accentLastLine = false, action, children, footerAction, onSubtitlePress, subtitleActionLabel, compact = false }: PropsWithChildren<{ eyebrow: string; title: string; subtitle?: string; accentLastLine?: boolean; action?: ReactNode; footerAction?: ReactNode; onSubtitlePress?: () => void; subtitleActionLabel?: string; compact?: boolean }>) {
  const id = useId().replace(/:/g, '');
  const titleStyle = s.heroTitle;
  const split = title.indexOf('\n');
  const heading = <Copy weight="bold" style={[titleStyle, Boolean(action) && { flex: 1, minWidth: 0 }]}>{accentLastLine && split >= 0 ? <>{title.slice(0, split)}<Copy weight="bold" style={[titleStyle, { color: colors.accent }]}>{title.slice(split)}</Copy></> : title}</Copy>;
  return <View testID="workspace-banner" style={[s.hero, compact && { minHeight: 0 }]}>
    {/* Resolve SVG percentages against an unpadded layer so the glow reaches every edge on Android. */}
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Svg width="100%" height="100%"><Defs><RadialGradient id={id} cx="88%" cy="16%" rx="48%" ry="105%"><Stop offset="0" stopColor="#D8F36A" stopOpacity={0.12} /><Stop offset="1" stopColor="#102F28" stopOpacity="0" /></RadialGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>
    <Image source={icons.referral} tintColor={colors.accent} style={[s.discoveryMark, compact && { width: 132, height: 110 }]} contentFit="contain" accessible={false} />
    <Copy weight="bold" style={s.eyebrow}>{eyebrow}</Copy>
    {action ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{heading}{action}</View> : heading}
    {subtitle && (onSubtitlePress ? <Pressable accessibilityRole="button" accessibilityLabel={subtitleActionLabel ?? subtitle} onPress={onSubtitlePress} hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6 }, pressed && s.pressed]}><Copy weight="medium" style={[s.heroSubtitle, { flexShrink: 1, textDecorationLine: 'underline' }]}>{subtitle}</Copy><Icon name="arrow-right" size={14} color={colors.soft} /></Pressable> : <Copy weight="medium" style={s.heroSubtitle}>{subtitle}</Copy>)}
    {children}
    {footerAction}
  </View>;
}
export function Section({ title, action, children, compact = false }: PropsWithChildren<{ title: string; action?: ReactNode; compact?: boolean }>) {
  return <View style={[s.section, compact && { gap: 12 }]}><View style={s.row}><Copy weight="bold" accessibilityRole="header" style={[s.sectionTitle, compact && { fontSize: 14, lineHeight: 20 }]}>{title}</Copy>{action}</View>{children}</View>;
}
export function Card({ children, style, onPress, label: accessibilityLabel }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }>) {
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [s.card, style, pressed && s.pressed]}>{children}</Pressable> : <View style={[s.card, style]}>{children}</View>;
}
export function ContentSection({ title, children }: PropsWithChildren<{ title: string }>) {
  return <View style={s.contentSection}><View style={s.contentSectionHeading}><Copy accessibilityRole="header" weight="bold" style={s.contentSectionTitle}>{title}</Copy><View style={s.sectionAccent} aria-hidden /></View>{children}</View>;
}
export function ActivityEntry({ activity }: { activity: Activity }) {
  const { date } = useWorkspaceFormat();
  const t = useCopy();
  return <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.soft }}><View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name={/APPROVED|CREDITED/.test(activity.eventType) ? 'check' : 'clock'} size={16} /></View><View style={{ flex: 1, minWidth: 0, gap: 4 }}><Copy weight="semibold" style={{ fontSize: 14, lineHeight: 20 }}>{t(activityLabel(activity.eventType))}</Copy>{activity.note && <Copy tone="muted" style={{ fontSize: 13, lineHeight: 20 }}>{activity.note}</Copy>}<Copy tone="muted" style={{ fontSize: 12, lineHeight: 18 }}>{date(activity.createdAt)}</Copy>{activity.followUpAt && <Copy tone="muted" style={{ fontSize: 12, lineHeight: 18 }}>{t("Next follow-up · ")}{date(activity.followUpAt)}</Copy>}</View></View>;
}
export function Badge({ children, featured = false, style }: PropsWithChildren<{ featured?: boolean; style?: StyleProp<ViewStyle> }>) { return <View style={[s.badge, featured && { backgroundColor: colors.accent }, style]}><Copy weight="semibold" style={s.badgeText}>{children}</Copy></View>; }
export function Muted({ children }: PropsWithChildren) { return <Copy tone="muted" weight="medium" style={s.small}>{children}</Copy>; }
export function TextLink({ children, onPress, inverse = false, icon }: PropsWithChildren<{ onPress: () => void; inverse?: boolean; icon?: IconName }>) { return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={[s.textLink, Boolean(icon) && { flexDirection: 'row', alignItems: 'center', gap: 5 }]}><Copy tone={inverse ? 'soft' : 'ink'} weight="bold" style={s.small}>{children}</Copy>{icon && <Icon name={icon} size={14} color={inverse ? colors.soft : colors.ink} />}</Pressable>; }
export function Detail({ title, children, onPress }: PropsWithChildren<{ title: string; onPress?: () => void }>) { return <Card onPress={onPress}><Muted>{title}</Muted><Copy weight="semibold" style={{ fontSize: 14, lineHeight: 21 }}>{children}</Copy></Card>; }
export function DetailRow({ label: name, children, action }: PropsWithChildren<{ label: string; action?: ReactNode }>) {
  return <View style={{ gap: 4 }}><Muted>{name}</Muted><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Copy weight="medium" style={{ flex: 1, fontSize: 14, lineHeight: 22 }}>{children}</Copy>{action}</View></View>;
}
export function Metric({ label: name, value, hint, plain = false, inverse = false, prominent = false, unit, accent = false, valueFirst = false, unitBefore = false, compact = false }: { label: string; value: string | number; hint?: string; plain?: boolean; inverse?: boolean; prominent?: boolean; unit?: string; accent?: boolean; valueFirst?: boolean; unitBefore?: boolean; compact?: boolean }) {
  const valueText = <Copy tone={inverse ? 'surface' : 'ink'} weight="bold" style={[s.metricValue, plain && { fontSize: compact ? 26 : prominent ? valueFirst ? 30 : 28 : 22, lineHeight: compact ? 32 : prominent ? valueFirst ? 38 : 36 : 30 }]}>{value}</Copy>;
  const unitText = unit && <Copy tone={inverse ? 'soft' : 'muted'} style={{ fontSize: 12, lineHeight: 18 }}>{unit}</Copy>;
  const figure = unit ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>{unitBefore && unitText}{valueText}{!unitBefore && unitText}</View> : valueText;
  const caption = <Copy tone={inverse ? 'soft' : 'muted'} style={{ fontSize: 12, lineHeight: 18 }}>{name}</Copy>;
  const content = <>{valueFirst ? figure : caption}{valueFirst ? caption : figure}{hint && <Copy tone={inverse ? 'soft' : 'muted'} style={{ fontSize: 12, lineHeight: 18 }}>{hint}</Copy>}</>;
  return plain || accent ? <View style={[{ flex: 1, minWidth: 0, gap: compact ? 2 : 4 }, accent && { backgroundColor: 'transparent', borderLeftWidth: 3, borderLeftColor: colors.brand, paddingLeft: 12, paddingVertical: 4 }]}>{content}</View> : <Card style={s.metric}>{content}</Card>;
}
export function MetricSkeleton({ compact = false }: { compact?: boolean }) {
  const t = useCopy();
  return <View accessibilityLabel={t("Loading monthly figure")} style={{ flex: 1, minWidth: 0, gap: compact ? 2 : 4 }}><View style={[s.skeleton, { height: compact ? 32 : 38, width: '55%', backgroundColor: 'rgba(255,255,255,0.14)' }]} /><View style={[s.skeleton, { height: 18, width: '90%', backgroundColor: 'rgba(255,255,255,0.10)' }]} /><View style={[s.skeleton, { height: 18, width: '80%', backgroundColor: 'rgba(255,255,255,0.10)' }]} /></View>;
}
export function BannerActionSkeleton() {
  const t = useCopy();
  return <View accessibilityLabel={t("Loading lead summary")} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' }}><View style={[s.skeleton, { width: 90, height: 20, backgroundColor: 'rgba(255,255,255,0.14)' }]} /><View style={[s.skeleton, { width: 80, height: 18, backgroundColor: 'rgba(255,255,255,0.10)' }]} /></View>;
}
export function BannerAction({ title, label: name, accessibilityLabel, onPress }: { title: string; label: string; accessibilityLabel?: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? name} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8, minHeight: 32 }, pressed && s.pressed]}><Copy tone="surface" weight="semibold" style={{ flex: 1, fontSize: 13, lineHeight: 20 }}>{title}</Copy><Copy tone="soft" weight="bold" style={{ fontSize: 12, lineHeight: 18 }}>{name}</Copy><Icon name="arrow-right" size={16} color={colors.accent} /></Pressable>;
}
export function Search({ value = '', onChange, placeholder, onFilter, onPress }: { value?: string; onChange?: (value: string) => void; placeholder: string; onFilter?: () => void; onPress?: () => void }) {
  const t = useCopy();
  if (onPress) return <Pressable accessibilityRole="button" accessibilityLabel={placeholder} onPress={onPress} style={({ pressed }) => [s.search, { height: 48 }, pressed && s.pressed]}><Glyph name="search" size={20} /><Copy tone="muted" style={{ flex: 1, fontSize: 13, lineHeight: 20 }}>{placeholder}</Copy><Icon name="arrow-right" size={16} color={colors.muted} /></Pressable>;
  return <View style={s.search}><Glyph name="search" size={23} /><TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={colors.muted} value={value} onChangeText={onChange} style={s.searchInput} />{onFilter && <ActionIcon label={t("Filter campaigns")} onPress={onFilter}><Glyph name="filter" size={20} /></ActionIcon>}</View>;
}
export function Tabs({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) { return <View style={s.segmented} accessibilityRole="tablist">{options.map(option => <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: value === option.value }} aria-selected={value === option.value} onPress={() => onChange(option.value)} style={[s.segment, value === option.value && { backgroundColor: colors.brand }]}><Copy weight="bold" style={{ fontSize: 12, color: value === option.value ? colors.surface : colors.brand }}>{option.label}</Copy></Pressable>)}</View>; }
export function Tag({ label: name, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: selected }} aria-checked={selected} onPress={onPress} style={[s.tag, selected && { backgroundColor: colors.brand }]}><Copy weight="bold" style={{ fontSize: 12, color: selected ? colors.surface : colors.brand }}>{name}</Copy>{selected ? <Icon name="check" size={17} color={colors.surface} /> : <Copy weight="bold" style={{ fontSize: 22, lineHeight: 22 }}>+</Copy>}</Pressable>; }
export function Check({ label: name, checked, onChange }: { label: string; checked: boolean; onChange: (next: boolean) => void }) { return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} onPress={() => onChange(!checked)} style={s.checkRow}><View style={[s.checkbox, checked && { backgroundColor: colors.brand }]}>{checked && <Icon name="check" size={14} color={colors.surface} />}</View><Copy style={{ fontSize: 13, flex: 1 }}><RequiredLabel label={name} /></Copy></Pressable>; }
export function CampaignCard({ campaign: c, customer = false, onFavourite, onPress }: { campaign: Campaign; customer?: boolean; onFavourite?: () => void; onPress: () => void }) {
  const { date, reward } = useWorkspaceFormat();
  const t = useCopy();
  return <Card style={[s.campaignCard, customer && { gap: 10 }]}>
    {!customer && <View style={s.row}><View style={s.companyLogo}><Copy weight="bold" style={{ fontSize: 14 }}>{initials(c.companyName)}</Copy></View><View style={s.flex}><Copy weight="bold" style={{ fontSize: 14 }}>{c.companyName}</Copy><View style={{ alignSelf: 'flex-start' }}><Badge>{label(c.category)}</Badge></View></View><ActionIcon label={c.isFavourite ? t("Unsave campaign") : t("Save campaign")} onPress={onFavourite ?? onPress}><Glyph name={c.isFavourite ? 'bookmark-filled' : 'saved'} active={Boolean(c.isFavourite)} size={22} /></ActionIcon></View>}
    <View style={[s.row, !customer && s.campaignMeta]}><Copy tone="muted" weight="medium" style={customer ? { fontSize: 12, lineHeight: 18 } : s.campaignMetaText}>{customer ? `${c.lifecycle}${c.isFeatured ? ' · FEATURED' : c.lifecycle === 'ACTIVE' ? ' · STANDARD' : ''}` : t("Closes {value1}", { value1: date(c.closesAt) })}</Copy>{customer ? <Copy tone="muted" style={{ fontSize: 12, lineHeight: 18 }}>{c.lifecycle === 'DRAFT' ? t("Not published") : date(c.closesAt)}</Copy> : c.isFeatured ? <Badge featured style={s.campaignFeatured}>{t("Featured")}</Badge> : null}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={t("View {value1}", { value1: c.name || 'Untitled campaign' })} onPress={onPress} style={{ gap: customer ? 8 : 10 }}><Copy weight="bold" style={[s.campaignTitle, customer && { fontSize: 18, lineHeight: 25 }]}>{c.name || t("Untitled campaign")}</Copy><Copy tone="muted" weight="medium" style={{ fontSize: customer ? 12 : 14, lineHeight: customer ? 18 : 20 }}>{customer ? `${label(c.category)} · ${c.region || (c.countryCodes ?? []).join(', ')}` : c.productBrief}</Copy></Pressable>
    {customer && <><View style={s.row}><Copy weight="bold" style={s.small}>{c.leadCount ?? 0} {t(" leads")}</Copy><Muted>{c.wonCount ?? 0} {t(" closed")}</Muted></View><View style={s.progress}><View style={[s.progressFill, { width: `${Math.min(100, ((c.leadCount ?? 0) / (c.monthlyQualifiedLeadTarget || 1)) * 100)}%` }]} /></View></>}
    <View style={[s.row, s.cardBottom, customer && { borderTopWidth: 0, paddingTop: 6 }]}>{customer ? <><Muted>{c.lifecycle === 'DRAFT' ? t("Continue your draft") : t("{value1} of {value2} monthly target", { value1: c.leadCount ?? 0, value2: c.monthlyQualifiedLeadTarget ?? 0 })}</Muted><Copy weight="bold" style={[s.small, { flexShrink: 1 }]}>{c.fixedAmount ? t("{value1} / closed lead", { value1: reward(c) }) : t("Reward not set")}</Copy></> : <><Copy weight="bold" style={{ fontSize: 22, color: colors.brand }}>{reward(c)}</Copy><Muted>{t("Per qualified referral")}</Muted></>}</View>
  </Card>;
}
export function LeadRow({ lead, customer = false, onPress }: { lead: Lead; customer?: boolean; onPress: () => void }) {
  const { date } = useWorkspaceFormat();
  const t = useCopy();
  const created = lead.createdAt && !Number.isNaN(Date.parse(lead.createdAt)) ? date(lead.createdAt) : '';
  return <Pressable accessibilityRole="button" accessibilityLabel={t("View {value1}", { value1: lead.fullName })} onPress={onPress} style={({ pressed }) => [s.leadRow, pressed && s.pressed]}>
    <View style={s.leadHeading}><View style={s.leadAvatar}><Copy weight="bold" style={{ fontSize: 13 }}>{initials(lead.fullName)}</Copy></View><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Copy weight="semibold" numberOfLines={2} style={s.leadName}>{lead.fullName}</Copy><Copy tone="muted" numberOfLines={2} style={s.leadCampaign}>{lead.campaignName || t("Campaign unavailable")}</Copy></View><Icon name="arrow-right" size={16} color={colors.muted} /></View>
    {customer && <Copy tone="muted" style={s.leadContact}>{lead.email || lead.phone}</Copy>}
    <View style={[s.row, { marginLeft: 46 }]}><Badge style={s.leadStatus}>{lead.stage === 'CLOSED' && lead.reward?.status === 'APPROVED' ? t("Wallet credited") : t(stageLabel(lead.stage))}</Badge>{Boolean(created) && <Copy tone="muted" style={s.small}>{created}</Copy>}</View>
  </Pressable>;
}
export function Empty({ title, detail }: { title: string; detail?: string }) { return <View style={s.empty}><Copy tone="muted" style={s.emptyTitle}>{title}</Copy>{detail && <Copy tone="muted" style={s.emptyDetail}>{detail}</Copy>}</View>; }
export function Notice({ title, children }: PropsWithChildren<{ title: string }>) { return <View style={s.notice}><Copy weight="bold" style={{ fontSize: 14 }}>{title}</Copy><Muted>{children}</Muted></View>; }
export function Skeleton({ cards = 3 }: { cards?: number }) {
  const t = useCopy(); return <View accessibilityRole="progressbar" accessibilityLabel={t("Loading content")} style={{ gap: 16 }}><View style={[s.skeleton, { height: 150 }]} />{Array.from({ length: cards }, (_, i) => <View key={i} style={[s.card, { gap: 12 }]}><View style={[s.skeleton, { width: '68%', height: 18 }]} /><View style={[s.skeleton, { width: '90%', height: 12 }]} /><View style={[s.skeleton, { width: '48%', height: 12 }]} /></View>)}</View>; }
export function RequestError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const t = useCopy(); return message ? <View style={{ gap: 8 }}><FieldError message={message} />{onRetry && <TextLink onPress={onRetry}>{t("Reload")}</TextLink>}</View> : null; }
export function Dialog({ visible, title, children, onClose, footer, customer = false }: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void; footer?: ReactNode; customer?: boolean }>) {
  const t = useCopy(); return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}><LocalizedView style={[s.backdrop, customer && s.customerBackdrop]}><View style={[s.dialog, customer && s.customerDialog]} accessibilityViewIsModal><View style={s.row}><Copy weight="bold" accessibilityRole="header" style={{ fontSize: customer ? 22 : 21, lineHeight: customer ? 31 : 29, flex: 1 }}>{title}</Copy>{!customer && <ActionIcon label={t("Close dialog")} onPress={onClose}><Icon name="close" size={19} /></ActionIcon>}</View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>{footer}</View></LocalizedView></Modal>; }
export function Success({ title, message, visible, onClose, action = 'Done', customer = false, secondaryAction, onSecondary }: { title: string; message: string; visible: boolean; onClose: () => void; action?: string; customer?: boolean; secondaryAction?: string; onSecondary?: () => void }) { return customer ? <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}><LocalizedView style={s.customerBackdrop}><View style={s.customerSuccess} accessibilityViewIsModal><Image source={require('../../../assets/workspace/payment-check.svg')} style={{ width: 24, height: 24, marginBottom: 4 }} accessible={false} /><Copy weight="bold" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 31 }}>{title}</Copy><Copy weight="medium" tone="muted" style={{ fontSize: 14, lineHeight: 20 }}>{message}</Copy><Button compact variant="brand" label={action} onPress={onClose} />{secondaryAction && onSecondary && <Button compact variant="secondary" label={secondaryAction} onPress={onSecondary} />}</View></LocalizedView></Modal> : <StatusDialog title={title} message={message} visible={visible} action={action} onAction={onClose} onClose={onClose} />; }
export const s = StyleSheet.create({
  flex: { flex: 1 }, scrollViewport: { overflow: 'hidden' }, screen: { flex: 1, backgroundColor: colors.background }, shell: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  addAction: { minHeight: 44, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  header: { paddingHorizontal: screenLayout.horizontalPadding, minHeight: 56, flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }, headerTitle: { fontSize: 22, lineHeight: 30, flex: 1 }, avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  content: { paddingHorizontal: screenLayout.horizontalPadding, paddingTop: 14, gap: 18, paddingBottom: 24 }, metricsRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12, backgroundColor: 'transparent' }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  contactAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, contactActionSurface: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: '#E5EEEA', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }, pressed: { opacity: 0.65 }, footer: { flexShrink: 0, zIndex: 1, paddingHorizontal: screenLayout.horizontalPadding, paddingVertical: 8, backgroundColor: 'transparent', gap: 6 },
  footerDivider: { borderTopWidth: 1, borderTopColor: '#E8F0E9' },
  navigationDock: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 1, backgroundColor: 'transparent', paddingHorizontal: 16, paddingTop: 6 },
  tabs: { minHeight: 56, flexDirection: 'row', backgroundColor: colors.brand, borderRadius: 26, padding: 6, gap: 4, boxShadow: '0 6px 20px rgba(16,47,40,0.14)' },
  tab: { flex: 1, minWidth: 0, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 20 }, tabLabel: { fontSize: 12, lineHeight: 16, textAlign: 'center', alignSelf: 'stretch' },
  hero: { backgroundColor: colors.brand, minHeight: 136, borderRadius: 20, padding: 16, gap: 6, overflow: 'hidden', justifyContent: 'flex-start' }, eyebrow: { color: colors.accent, fontSize: 12, lineHeight: 18, letterSpacing: 1.1 }, heroTitle: { color: colors.surface, fontSize: 24, lineHeight: 32, maxWidth: 260 }, heroSubtitle: { color: colors.soft, fontSize: 12, lineHeight: 18 },
  discoveryMark: { position: 'absolute', width: 160, height: 134, right: -24, bottom: -18, opacity: 0.12, transform: [{ rotate: '-12deg' }] },
  campaignMeta: { minHeight: 24 }, campaignMetaText: { fontSize: 12, lineHeight: 18, includeFontPadding: false, flexShrink: 1 }, campaignFeatured: { alignSelf: 'center' },
  detailSections: { gap: 24 }, contentSection: { gap: 8 }, contentSectionHeading: { alignSelf: 'flex-start', maxWidth: '100%', gap: 6 }, contentSectionTitle: { fontSize: 16, lineHeight: 22 }, sectionAccent: { alignSelf: 'stretch', height: 3, borderRadius: 2, backgroundColor: colors.accent }, contentSectionBody: { fontSize: 14, lineHeight: 22 },
  empty: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 20, gap: 6 }, emptyTitle: { fontSize: 14, lineHeight: 20, textAlign: 'center' }, emptyDetail: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  leadRow: { paddingVertical: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: '#E5EEEA' }, leadStatus: { alignSelf: 'center', borderWidth: 1, borderColor: '#D8E7DE', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }, leadHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 }, leadAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }, leadName: { fontSize: 16, lineHeight: 22 }, leadCampaign: { fontSize: 12, lineHeight: 18 }, leadContact: { marginLeft: 46, fontSize: 12, lineHeight: 18 },
  section: { gap: 16 }, sectionTitle: { fontSize: 19, lineHeight: 27, flexShrink: 1 }, small: { fontSize: 12, lineHeight: 18 }, card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#E5EEEA', gap: 7 }, campaignCard: { padding: 20, gap: 16, boxShadow: '0 4px 14px rgba(16,47,40,0.07)' }, campaignTitle: { fontSize: 20, lineHeight: 28 },
  companyLogo: { width: 38, height: 38, backgroundColor: colors.soft, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, badge: { backgroundColor: colors.soft, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' }, badgeText: { fontSize: 12, lineHeight: 18, color: colors.brand }, cardBottom: { borderTopWidth: 1, borderTopColor: '#EDF2EF', paddingTop: 14 }, progress: { height: 4, borderRadius: 3, backgroundColor: colors.soft }, progressFill: { height: 4, borderRadius: 3, backgroundColor: colors.brand },
  metric: { flex: 1, minWidth: 0, padding: 16, gap: 4, minHeight: 104 }, metricValue: { fontSize: 26, lineHeight: 37 }, textLink: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }, search: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: '#E5EEEA', minHeight: 48, gap: 8 }, searchInput: { flex: 1, minWidth: 0, paddingVertical: 12, fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  segmented: { flexDirection: 'row', gap: 8 }, segment: { flex: 1, minHeight: 36, borderRadius: 20, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }, tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.soft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 8 }, tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, checkRow: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 40 }, checkbox: { width: 19, height: 19, borderRadius: 5, borderWidth: 1, borderColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  customerBackdrop: { flex: 1, backgroundColor: '#BFC2C0', paddingHorizontal: screenLayout.horizontalPadding, alignItems: 'center', justifyContent: 'center' }, customerDialog: { maxWidth: 362, borderRadius: 20, gap: 16 }, customerSuccess: { width: '100%', maxWidth: 362, backgroundColor: colors.surface, padding: 24, borderRadius: 20, gap: 16 },
  notice: { padding: 16, backgroundColor: colors.soft, borderRadius: 20, gap: 8 }, skeleton: { backgroundColor: colors.soft, borderRadius: 12 }, backdrop: { flex: 1, backgroundColor: '#10231DEB', padding: 24, paddingHorizontal: screenLayout.horizontalPadding, alignItems: 'center', justifyContent: 'center' }, dialog: { backgroundColor: colors.surface, borderRadius: 24, padding: 24, width: '100%', maxWidth: 402, maxHeight: '90%', gap: 20 }, successIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
