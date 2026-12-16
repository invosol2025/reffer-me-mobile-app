import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createAuthClient, ApiError } from './api-client';
import type { Upload } from './auth-context';

const native = Platform.OS !== 'web';
function baseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (!native) return '/api/v1';
  if (!__DEV__) throw new Error('Set EXPO_PUBLIC_API_URL to your HTTPS API URL before building the app.');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? (Platform.OS === 'android' ? '10.0.2.2' : 'localhost')}:4000/api/v1`;
}
const key = 'refferme.refresh.v1';
export const apiBaseUrl = baseUrl();
export const api = createAuthClient({
  baseUrl: apiBaseUrl, native,
  loadRefresh: () => native ? SecureStore.getItemAsync(key) : Promise.resolve(null),
  saveRefresh: async token => {
    if (!native) return;
    if (token) await SecureStore.setItemAsync(key, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    else await SecureStore.deleteItemAsync(key);
  },
});

export async function uploadDocument(file: Upload, purpose: 'TRADE_LICENSE' | 'EMIRATES_ID' | 'LEAD_ATTACHMENT' | 'PRODUCT_GUIDE' | 'PROFILE_PHOTO', token: string) {
  const mimeType = file.mimeType || (/\.pdf$/i.test(file.name) ? 'application/pdf' : /\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg');
  let blob: Blob | undefined;
  if (!native) blob = await (await fetch(file.uri)).blob();
  const sizeBytes = file.size ?? blob?.size;
  if (!sizeBytes || sizeBytes > 10485760) throw new ApiError('Choose a non-empty PDF, PNG or JPG smaller than 10 MB.');
  const created = await api.request<{ id: number }>('/uploads', api.json('POST', { purpose, originalName: file.name, mimeType, sizeBytes }), token);
  try {
    const form = new FormData();
    if (blob) form.append('file', blob, file.name);
    else form.append('file', { uri: file.uri, name: file.name, type: mimeType } as unknown as Blob);
    await api.request(`/uploads/${created.id}/content`, { method: 'PUT', body: form }, token);
    await api.request(`/uploads/${created.id}/complete`, api.json('POST'), token);
    return created.id;
  } catch (error) {
    await api.request(`/uploads/${created.id}`, { method: 'DELETE' }, token).catch(() => {});
    throw error;
  }
}
