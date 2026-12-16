import { useCopy } from '@/i18n/provider';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { apiBaseUrl } from '../auth/api';
import { useAuth } from '../auth/auth-context';
import { Copy } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { initials } from './domain';

export function ProfilePhoto({ name, fileId, size = 88 }: { name: string; fileId?: number | null; size?: number }) {
  const { session } = useAuth();
  const t = useCopy();
  const [failedId, setFailedId] = useState<number>();
  return <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft, overflow: 'hidden' }}>
    {fileId && failedId !== fileId && session ? <Image accessibilityLabel={t("Profile photo")} source={{ uri: `${apiBaseUrl}/files/${fileId}/download`, headers: { Authorization: `Bearer ${session.accessToken}` } }} cachePolicy="none" style={{ width: size, height: size }} contentFit="cover" onError={() => setFailedId(fileId)} /> : <Copy weight="bold" style={{ fontSize: size / 3 }}>{initials(name)}</Copy>}
  </View>;
}
