import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';

import { showSuccess } from '@/store/feedback-store';

function safeFileName(name: string) {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'research.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

export async function downloadPdf(url: string, fileName: string) {
  if (Platform.OS === 'web') {
    await WebBrowser.openBrowserAsync(url);
    showSuccess('Download started.');
    return;
  }

  const destination = new File(Paths.cache, safeFileName(fileName));
  const file = await File.downloadFileAsync(url, destination, { idempotent: true });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Save PDF',
      UTI: 'com.adobe.pdf',
    });
  }
  showSuccess('PDF downloaded. You can save it from the share options.');
}
